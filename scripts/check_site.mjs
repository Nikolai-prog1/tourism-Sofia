// Проверява готовото издание преди качване или вече публикувания сайт.
//
//   node scripts/check_site.mjs _site 57413ae8                                  # папка и очаквана версия
//   node scripts/check_site.mjs https://nikolai-prog1.github.io/tourism-Sofia/  # сайтът отвън
//
// Папката се проверява цялата: двата HTML входа, една версия на всички модули, данните, всички
// плочки, сканиранията и лицензите. Отвън се взимат само няколко файла и по една плочка от всеки вид.
// Връща код 1 и списък с проблемите. scripts/release.mjs и .github/workflows/ го викат.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED = ['data/layers.json', 'data/hramove.json', 'data/place_photos.json', 'data/scans.json',
  'data/transport/network.json', 'data/transport/bus.json', 'data/transport/tram.json',
  'data/transport/trolley.json', 'data/transport/metro.json', 'js/main.js', 'css/app.css', 'style/osm-liberty.json',
  'vendor/maplibre/LICENSE.txt', 'vendor/three/LICENSE', 'vendor/fonts/OFL-Prata.txt', 'vendor/fonts/OFL-Manrope.txt'];

/** Версията, с която страницата зарежда intro.js, или undefined. */
export const pageVersion = (html) => html.match(/src="js\/intro\.js\?v=([\w-]+)"/)?.[1];

/** Плочките със сградите и дърветата в 3D (scripts/build_city_models.mjs). */
const modelTiles = ({ directory, zoom, tiles = {} } = {}) =>
  Object.entries(tiles).flatMap(([x, rows]) => rows.map((y) => `data/city/${directory}/${zoom}/${x}/${y}.bin`));

function checkContent({ pages, start, search, manifest, models }, version, problem) {
  const versions = Object.entries(pages).map(([name, html]) => [name, pageVersion(html)]);
  for (const [name, found] of versions) {
    if (!found) problem(`${name}: intro.js е без версия`);
    else if (version && found !== version) problem(`${name}: версия ${found} вместо ${version}`);
  }
  if (new Set(versions.map(([, found]) => found)).size > 1) problem('двете страници са с различни версии');
  if (start && !(start.temples?.length && start.theatre && start.atlas?.refs)) problem('start.json: липсват началните обекти');
  if (search) {
    if (!search.temples?.length || !Object.keys(search.layers ?? {}).length) problem('search.json: празна търсачка');
    for (const [id, rows] of Object.entries(search.layers ?? {})) if (!rows.length) problem(`search.json: празен слой ${id}`);
  }
  if (manifest) {
    if (!manifest.tiles?.length || !manifest.directory) problem('city/manifest.json: няма плочки');
    for (const [key, id] of Object.entries(manifest.refs ?? {})) {
      if (!manifest.footprints?.[id]) problem(`city/manifest.json: ${key} сочи липсващ контур ${id}`);
    }
  }
  if (models && !modelTiles(models).length) problem('city/models.json: няма плочки');
}

/** Проблемите в подготвена папка. */
export function checkFolder(dir, version) {
  const problems = [];
  const problem = (text) => problems.push(text);
  const text = (path) => {
    try {
      const value = readFileSync(join(dir, path), 'utf8');
      if (value) return value;
      problem(`${path}: празен файл`);
    } catch { problem(`${path}: липсва`); }
    return '';
  };
  const json = (path) => {
    const value = text(path);
    try { return value ? JSON.parse(value) : undefined; } catch { problem(`${path}: невалиден JSON`); }
  };
  const filled = (path) => existsSync(join(dir, path)) && statSync(join(dir, path)).size > 0;

  const manifest = json('data/city/manifest.json'), models = json('data/city/models.json');
  checkContent({
    pages: { 'index.html': text('index.html'), 'en.html': text('en.html') },
    start: json('data/start.json'), search: json('data/search.json'), manifest, models,
  }, version, problem);
  for (const path of REQUIRED) if (path.endsWith('.json')) json(path); else text(path);
  for (const key of manifest?.tiles ?? []) {
    if (!filled(`data/city/${manifest.directory}/${key}.pbf`)) problem(`плочка ${key}: липсва или е празна`);
  }
  for (const path of modelTiles(models)) if (!filled(path)) problem(`${path}: липсва или е празна`);
  for (const layer of (json('data/layers.json')?.groups ?? []).flatMap((group) => group.layers)) {
    if (!json(`data/layers/${layer.file}`)?.features?.length) problem(`слой ${layer.id}: няма обекти`);
  }
  for (const scan of json('data/scans.json')?.scans ?? []) if (!filled(scan.file)) problem(`${scan.file}: липсва или е празен`);
  if (existsSync(join(dir, 'dev'))) problem('dev/ не се публикува');

  const expected = version ?? pageVersion(text('index.html'));
  const walk = (folder) => readdirSync(join(dir, folder), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(`${folder}/${entry.name}`) : entry.name.endsWith('.js') ? [`${folder}/${entry.name}`] : []);
  for (const path of existsSync(join(dir, 'js')) ? walk('js') : []) {
    for (const [, url] of readFileSync(join(dir, path), 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.\.?\/[^'"]+\.js[^'"]*)['"]/g)) {
      if (!url.includes('/vendor/') && !url.endsWith(`?v=${expected}`)) problem(`${path}: импорт без версията на изданието: ${url}`);
    }
  }
  return [...new Set(problems)];
}

/** Проблемите на публикувания сайт, гледан отвън. */
export async function checkUrl(base, version, load = fetch) {
  const problems = [];
  const problem = (text) => problems.push(text);
  const get = async (path, kind) => {
    try {
      const response = await load(new URL(path, base), { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response[kind]();
    } catch (error) { problem(`${path}: ${error.message}`); }
  };
  const [index, en] = await Promise.all([get('index.html', 'text'), get('en.html', 'text')]);
  const found = version ?? pageVersion(index ?? '');
  const query = found ? `?v=${found}` : '';
  const [start, search, manifest, models] = await Promise.all([get('data/start.json' + query, 'json'), get('data/search.json' + query, 'json'),
    get('data/city/manifest.json', 'json'), get('data/city/models.json', 'json'), get('js/intro.js' + query, 'text')]);
  checkContent({ pages: { 'index.html': index ?? '', 'en.html': en ?? '' }, start, search, manifest, models }, version, problem);
  if (manifest?.tiles?.length) {
    const key = manifest.tiles[Math.floor(manifest.tiles.length / 2)];
    const path = `data/city/${manifest.directory}/${key}.pbf${manifest.version ? `?v=${manifest.version}` : ''}`;
    if ((await get(path, 'arrayBuffer'))?.byteLength === 0) problem(`${path}: празна плочка`);
  }
  const built = modelTiles(models), path = built[built.length >> 1];
  if (path && (await get(path, 'arrayBuffer'))?.byteLength === 0) problem(`${path}: празна плочка`);
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [target, version] = process.argv.slice(2);
  if (!target) {
    console.error('node scripts/check_site.mjs <папка или адрес> [версия]');
    process.exit(1);
  }
  const problems = /^https?:/.test(target) ? await checkUrl(target.replace(/\/?$/, '/'), version) : checkFolder(target, version);
  for (const text of problems) console.error('ГРЕШКА:', text);
  if (!problems.length) console.log(`${target}: изданието е наред.`);
  process.exitCode = problems.length ? 1 : 0;
}
