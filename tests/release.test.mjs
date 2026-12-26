// Проверката на изданието, наблюдението и целостта на данните, които се публикуват.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFolder, checkUrl } from '../scripts/check_site.mjs';
import { feedProblems } from '../scripts/check_live.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => JSON.parse(readFileSync(join(root, 'web/data', path), 'utf8'));

const page = '<script type="module" src="js/intro.js?v=abc"></script>';
const manifest = { directory: 'tiles-1', version: 'f00', tiles: ['14/1/2'], refs: { 't:1': 1 }, footprints: { 1: {} } };
const start = { temples: [{}], theatre: {}, atlas: { refs: {} } };
const search = { layers: { muzei: [{}] }, temples: [{}] };
const FILES = {
  'index.html': page, 'en.html': page, 'js/intro.js': "import './main.js?v=abc';", 'js/main.js': 'export {};', 'css/app.css': 'a{}',
  'style/osm-liberty.json': '{}', 'data/start.json': JSON.stringify(start), 'data/search.json': JSON.stringify(search),
  'data/city/manifest.json': JSON.stringify(manifest), 'data/city/tiles-1/14/1/2.pbf': 'x',
  'data/city/models.json': JSON.stringify({ directory: 'models-1', zoom: 15, tiles: { 3: [4] } }), 'data/city/models-1/15/3/4.bin': 'x',
  'data/layers.json': JSON.stringify({ groups: [{ layers: [{ id: 'muzei', file: 'muzei.geojson' }] }] }),
  'data/layers/muzei.geojson': '{"features":[{}]}', 'data/hramove.json': '{}', 'data/place_photos.json': '[]',
  'data/scans.json': '{"scans":[{"file":"data/scans/a.glb"}]}', 'data/scans/a.glb': 'x',
  ...Object.fromEntries(['network', 'bus', 'tram', 'trolley', 'metro'].map((name) => [`data/transport/${name}.json`, '{}'])),
  ...Object.fromEntries(['maplibre/LICENSE.txt', 'three/LICENSE', 'fonts/OFL-Prata.txt', 'fonts/OFL-Manrope.txt'].map((name) => [`vendor/${name}`, 'x'])),
};

function problemsWith(changes, version = 'abc') {
  const dir = mkdtempSync(join(tmpdir(), 'sofia-site-'));
  try {
    for (const [path, text] of Object.entries({ ...FILES, ...changes })) {
      if (text === null) continue;
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    return checkFolder(dir, version);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('пълното издание минава, а липсващ или сбъркан файл го спира', () => {
  assert.deepEqual(problemsWith({}), []);
  for (const [changes, expected] of [
    [{ 'data/start.json': null }, /start\.json: липсва/],
    [{ 'data/search.json': '{' }, /search\.json: невалиден JSON/],
    [{ 'data/city/tiles-1/14/1/2.pbf': '' }, /плочка 14\/1\/2/],
    [{ 'data/city/models-1/15/3/4.bin': null }, /models-1\/15\/3\/4\.bin: липсва/],
    [{ 'data/city/models.json': '{}' }, /models\.json: няма плочки/],
    [{ 'en.html': page.replace('abc', 'old') }, /en\.html: версия old/],
    [{ 'js/intro.js': "import './main.js';" }, /импорт без версията/],
    [{ 'data/layers/muzei.geojson': '{"features":[]}' }, /слой muzei: няма обекти/],
    [{ 'data/scans/a.glb': null }, /a\.glb/],
    [{ 'vendor/fonts/OFL-Prata.txt': null }, /OFL-Prata/],
    [{ 'dev/model.html': 'x' }, /dev\//],
  ]) assert.match(problemsWith(changes).join('\n'), expected);
  assert.match(problemsWith({}, 'new').join('\n'), /index\.html: версия abc вместо new/);
});

test('проверката отвън намира липсващ файл на публикувания сайт', async () => {
  const site = (missing) => async (url) => {
    const path = url.pathname.slice(1);
    return path in FILES && path !== missing ? new Response(FILES[path]) : new Response(null, { status: 404 });
  };
  assert.deepEqual(await checkUrl('https://example.test/', 'abc', site()), []);
  assert.match((await checkUrl('https://example.test/', undefined, site('data/start.json'))).join(), /start\.json.*404/);
  assert.match((await checkUrl('https://example.test/', undefined, site('data/city/tiles-1/14/1/2.pbf'))).join(), /pbf.*404/);
  assert.match((await checkUrl('https://example.test/', undefined, site('data/city/models-1/15/3/4.bin'))).join(), /bin.*404/);
});

test('наблюдението различава остарял пакет, нови линии и изтичащо разписание', () => {
  const network = { routes: { A1: {} }, until: '20271207' };
  const now = Date.UTC(2026, 11, 23) / 1000;
  const cars = (route, n) => Array.from({ length: n }, () => ({ route }));
  const check = (feed, options, net = network) => feedProblems({ time: now, vehicles: cars('A1', 50), ...feed }, net, { now, cors: true, ...options }).join();
  assert.equal(check({}), '');
  assert.equal(check({ vehicles: [...cars('A1', 50), ...cars('X', 2)] }), '');
  assert.match(check({ time: now - 3600 }), /остарял/);
  assert.match(check({ time: 0 }), /остарял/);
  assert.match(check({ vehicles: [...cars('A1', 20), ...cars('X', 9)] }), /непозната линия/);
  assert.match(check({}, { cors: false }), /CORS/);
  assert.match(check({}, {}, { ...network, until: '20261230' }), /разписанието/);
});

test('адресите на плочките и сканирането носят хеша на съдържанието', () => {
  // Името на папката с плочки е хеш на съдържанието ѝ. Сегашните са допълнени след build_city.py и затова имат и version;
  // новите от скрипта нямат нужда от него.
  const atlas = read('city/manifest.json'), tiles = createHash('sha256');
  for (const key of atlas.tiles) tiles.update(key).update(readFileSync(join(root, 'web/data/city', atlas.directory, `${key}.pbf`)));
  if (atlas.version) assert.equal(atlas.version, tiles.digest('hex').slice(0, 12), 'version в city/manifest.json');
  for (const scan of read('scans.json').scans) {
    const hash = createHash('sha256').update(readFileSync(join(root, 'web', scan.file))).digest('hex').slice(0, 12);
    assert.equal(scan.version, hash, `${scan.id}: version в scans.json`);
  }
});

test('броячите в hramove.json и връзките към обектите са верни', () => {
  const { meta, features } = read('hramove.json');
  assert.equal(meta.count, features.length);
  assert.equal(meta.matched, features.filter((f) => f.building).length);

  const active = new Set([...features.map((f) => `t:${f.id}`), ...read('scans.json').scans.map((s) => `s:${s.id}`)]);
  for (const { layers } of read('layers.json').groups) for (const layer of layers) {
    for (const f of read(`layers/${layer.file}`).features) active.add(`${layer.id}:${f.id}`);
  }
  const orphans = (keys) => [...new Set(keys)].filter((key) => !active.has(key)).sort();
  // Известните архивни ключове: махнати обекти и слоеве (вж. AUDIT-BACKEND.md, B06). Нов ключ тук
  // значи, че номер на обект е сменен; поправи връзката, вместо да допълваш списъка.
  const known = JSON.parse(readFileSync(new URL('support/orphan-keys.json', import.meta.url), 'utf8'));
  assert.deepEqual(orphans(Object.keys(read('city/manifest.json').refs)), known.refs);
  assert.deepEqual(orphans(read('place_photos.json').flatMap((photo) => photo.features)), known.photos);
});

test('действията в GitHub са с пълен номер, а право за публикуване има само deploy', () => {
  const dir = join(root, '.github/workflows');
  for (const name of readdirSync(dir)) {
    const text = readFileSync(join(dir, name), 'utf8');
    for (const [, uses] of text.matchAll(/uses:\s*(\S+)/g)) assert.match(uses, /@[0-9a-f]{40}$/, `${name}: ${uses}`);
    const [before] = text.split(/^ {2}deploy:$/m);
    assert.doesNotMatch(before, /:\s*write\b/, name);
  }
});
