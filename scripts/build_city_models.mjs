// Прави компактните плочки, от които сайтът строи обикновените сгради и дърветата в 3D (web/js/city/).
//
//   node scripts/build_city_models.mjs
//
// Стадионите от scripts/stadiums.json (scripts/build_stadiums.mjs) заместват кадастралните си трибуни.
// Пусни го след scripts/build_city.py и scripts/build_procedural.py. Дърветата са от scripts/trees.json
// (scripts/build_trees.mjs), а храмовете от scripts/temples.json (scripts/build_temples.mjs). Чете процедурните данни
// (web/data/city/procedural/, вж. FORMAT.md там) и записва web/data/city/models-<хеш>/15/x/y.bin и
// web/data/city/models.json; форматът е в web/js/city/format.js. Тук контурите се изглаждат
// (web/js/city/outline.js): чупките под метър, които покривът прескача, отпадат, а стените се
// изправят по оста на сградата. Повторното пускане дава същите файлове.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { COURT, encode, FORMAT, OPEN, order, PARTY, STREET, UNITS } from '../web/js/city/format.js';
import { insideRing } from '../web/js/city/inside.js';
import { outline } from '../web/js/city/outline.js';
import { area } from '../web/js/city/skeleton.js';
import { wallOf } from '../web/js/city/temple.js';

const CITY = fileURLToPath(new URL('../web/data/city/', import.meta.url));
const WALLS = { s: STREET, o: OPEN, p: PARTY, c: COURT };
const EARTH = 40075016.686;
const MIN_AREA = 8;         // м²: по-малките са будки, шахти и навеси, които на картата са точки
const PARTY_SHARE = 0.55;   // съсед, стигащ под толкова от височината, не прави стената калкан

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Дърветата от trees.json, подредени като сградите: [x, y, look]. */
function treesOf(base64 = '') {
  const bytes = Buffer.from(base64, 'base64');
  return Array.from({ length: bytes.length / 4 }, (_, i) => {
    const value = bytes.readUInt32LE(4 * i);
    return [value & 4095, value >>> 12 & 4095, value >>> 24];
  }).sort((a, b) => order(4 * a[0], 4 * a[1]) - order(4 * b[0], 4 * b[1]) || a[0] - b[0] || a[1] - b[1]);
}

/** Подлезите и подземните обеми, които кадастърът води като сгради: списъкът е в build_city.py. */
export function undergroundIds() {
  const source = readFileSync(new URL('./build_city.py', import.meta.url), 'utf8');
  const block = /UNDERGROUND_CADASTRE = \{([^}]*)\}/.exec(source)?.[1] ?? '';
  const ids = new Set([...block.matchAll(/"([\d.]+)"/g)].map((match) => match[1]));
  if (!ids.size) throw new Error('Списъкът с подземните обеми в build_city.py не се чете');
  return ids;
}

/** Точките в кадастралните части, които стоят под подробен модел, но нямат неговия номер (partPoints в атласа). */
const modeledParts = () => Object.entries(json(join(CITY, 'manifest.json')).footprints)
  .flatMap(([id, { partPoints = [] }]) => partPoints.map(([lon, lat]) => ({ id: Number(id), lon, lat })));
const covers = ({ at: [lon, lat], rings: [flat] }, part) => insideRing((part.lon - lon) * 1e7, (part.lat - lat) * 1e7,
  Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]));

/** 16 бита от кадастралния номер; частите на една сграда (#1, #2) са еднакви. */
function seedOf(id, lon, lat) {
  const text = id ? id.replace(/#.*$/, '') : `${lon},${lat}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  hash = Math.imul(hash ^ hash >>> 15, 2246822519) >>> 0;
  return (hash ^ hash >>> 13) & 0xffff;
}

/** Външният контур, свързан с дворовете с по един прорез; стените на прореза са калкани без лице. */
function joinHoles(rings, walls, blind, height) {
  let outer = rings[0].map((p, i) => ({ p, wall: walls[0][i], blind: blind[0][i] }));
  for (let h = 1; h < rings.length; h++) {
    const hole = rings[h].map((p, i) => ({ p, wall: walls[h][i], blind: blind[h][i] }));
    let best = Infinity, at = 0, from = 0;
    outer.forEach(({ p }, i) => hole.forEach(({ p: q }, j) => {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < best) { best = d; at = i; from = j; }
    }));
    const cut = { wall: 'p', blind: height };
    const inside = [...hole.slice(from), ...hole.slice(0, from)];
    outer = [...outer.slice(0, at), { p: outer[at].p, ...cut }, ...inside, { p: hole[from].p, ...cut }, ...outer.slice(at)];
  }
  return outer;
}

function tileOf(key, source, { underground, parts, temples, trees, stadiums }) {
  const [zoom, tileX, tileY] = key.split('/').map(Number);
  const n = 2 ** zoom;
  const mercatorY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
  const stats = { all: 0, stadiums: 0, underground: 0, small: 0, rough: 0, corners: 0, temples: 0 };
  const buildings = [];
  /** Точка в градуси към единици на плочката. */
  const place = (lon, lat) => [Math.round(((lon + 180) / 360 * n - tileX) * UNITS), Math.round((tileY + 1 - mercatorY(lat) * n) * UNITS)];
  const grounds = [];
  for (const s of stadiums) {
    const [lon, lat] = s.at, k = 111320 * Math.cos(lat * Math.PI / 180);
    const cells = (points) => points.map(([x, y]) => place(lon + x / k, lat + y / 111320));
    const ring = cells(s.ring), [x, y] = place(lon, lat);
    grounds.push(ring);
    if (x < 0 || y < 0 || x >= UNITS || y >= UNITS) continue;
    // Първата точка казва в кой квадрат на плочката е сградата, затова е от вътрешните.
    const first = ring.reduce((best, p, i) => (Math.hypot(p[0] - UNITS / 2, p[1] - UNITS / 2) < Math.hypot(ring[best][0] - UNITS / 2, ring[best][1] - UNITS / 2) ? i : best), 0);
    buildings.push({
      ring: [...ring.slice(first), ...ring.slice(0, first)], walls: ring.map(() => OPEN), blind: ring.map(() => 0), h: s.h, floors: 1, kind: 'stadium',
      seed: seedOf(null, lon, lat), model: s.model ?? 0, shapes: s.shapes.map((shape) => ({ ...shape, points: cells(shape.points) })),
    });
    stats.stadiums++;
  }
  const replaced = new Set(stadiums.flatMap((s) => s.replaces));
  const planted = treesOf(trees).filter(([x, y]) => !grounds.some((ring) => insideRing(4 * x + 2, 4 * y + 2, ring)));
  for (const b of source.buildings) {
    stats.all++;
    if (replaced.has(b.id?.replace(/#.*$/, ''))) continue;
    if (underground.has(b.id?.replace(/#.*$/, ''))) { stats.underground++; continue; }
    const [lon, lat] = b.at;
    const metre = EARTH * Math.cos(lat * Math.PI / 180);
    // Метри около точката на сградата, в проекцията на картата.
    const toMetres = ([dx, dy]) => [dx * 1e-7 / 360 * metre, (mercatorY(lat) - mercatorY(lat + dy * 1e-7)) * metre];
    const rings = b.rings.map((flat) => Array.from({ length: flat.length / 2 }, (_, i) => toMetres([flat[2 * i], flat[2 * i + 1]])));
    const points = joinHoles(rings, b.walls.map((w) => [...w]), b.blind, b.h);
    let ring = points.map(({ p }) => p);
    if (!(area(ring) >= MIN_AREA)) { stats.small++; continue; }
    const party = points.map((p) => p.wall === 'p' && p.blind >= PARTY_SHARE * b.h);
    const clean = rings.length === 1 ? outline(ring, party) : null;
    if (!clean) stats.rough++;

    // Стената на изгладения контур взима вида и съседа от най-дългата стара стена до нея.
    const old = points.map((p, i) => ({ ...p, end: points[(i + 1) % points.length].p }));
    const shape = clean?.ring ?? ring;
    const walls = [], blind = [];
    shape.forEach(([ax, ay], i) => {
      const [bx, by] = shape[(i + 1) % shape.length];
      if (!clean) { walls.push(WALLS[old[i].wall]); blind.push(party[i] ? old[i].blind : 0); return; }
      const length = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / length, uy = (by - ay) / length;
      const share = new Map();
      let neighbour = 0;
      for (const { p, end, wall, blind: high } of old) {
        const [s, t] = [p, end].map(([x, y]) => (x - ax) * ux + (y - ay) * uy);
        const off = Math.abs(-(p[0] + end[0] - 2 * ax) * uy + (p[1] + end[1] - 2 * ay) * ux) / 2;
        const common = Math.min(length, t) - Math.max(0, s);
        if (common <= 0 || off > 1.5 || t - s < 0.8 * Math.hypot(end[0] - p[0], end[1] - p[1])) continue;
        share.set(wall, (share.get(wall) ?? 0) + common);
        if (wall === 'p') neighbour = Math.max(neighbour, high);
      }
      share.delete('p');
      const free = [...share].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 'o';
      walls.push(clean.party[i] ? PARTY : WALLS[free]);
      blind.push(clean.party[i] ? neighbour : 0);
    });

    // В единици на плочката, от югозападния ѝ ъгъл; точките, които съвпаднат, отпадат.
    const originX = (lon + 180) / 360 * n - tileX, originY = tileY + 1 - mercatorY(lat) * n;
    const scale = n / metre;
    const cell = shape.map(([x, y]) => [Math.round((originX + x * scale) * UNITS), Math.round((originY + y * scale) * UNITS)]);
    const keep = cell.map(([x, y], i) => { const [u, v] = cell[(i + 1) % cell.length]; return x !== u || y !== v; });
    ring = cell.filter((_, i) => keep[i]);
    if (ring.length < 3 || area(ring) <= 0) { stats.small++; continue; }
    stats.corners += ring.length;
    const temple = temples[b.id];
    if (temple) stats.temples++;
    buildings.push({
      ring, walls: walls.filter((_, i) => keep[i]), blind: blind.filter((_, i) => keep[i]),
      h: temple ? wallOf(shape) : b.h, floors: temple ? 1 : b.floors, kind: temple ?? b.class, seed: seedOf(b.id, lon, lat),
      model: b.model ?? parts.find((part) => covers(b, part))?.id ?? 0,
    });
  }
  buildings.sort(({ ring: [p] }, { ring: [q] }) => order(...p) - order(...q) || p[0] - q[0] || p[1] - q[1]);
  return { data: encode(buildings, planted), stats: { ...stats, kept: buildings.length, trees: planted.length } };
}

if (!isMainThread) {
  const { folder, keys } = workerData, trees = json(new URL('./trees.json', import.meta.url)).tiles;
  const known = { underground: undergroundIds(), parts: modeledParts(), temples: json(new URL('./temples.json', import.meta.url)).buildings, stadiums: json(new URL('./stadiums.json', import.meta.url)).stadiums };
  for (const key of keys) parentPort.postMessage({ key, ...tileOf(key, json(join(folder, `${key}.json`)), { ...known, trees: trees[key] }) });
} else {
  const source = json(join(CITY, 'procedural/manifest.json'));
  const folder = join(CITY, 'procedural', source.directory);
  const threads = Math.max(1, Math.min(6, availableParallelism() - 2));
  const files = new Map(), total = { all: 0, stadiums: 0, trees: 0, temples: 0, kept: 0, underground: 0, small: 0, rough: 0, corners: 0 };
  await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { folder, keys: source.tiles.filter((_, i) => i % threads === t) } });
    worker.on('message', ({ key, data, stats }) => {
      for (const name in total) total[name] += stats[name];
      if (stats.kept || stats.trees) files.set(key, data);
    });
    worker.on('error', reject);
    worker.on('exit', resolve);
  })));

  const keys = [...files.keys()].sort();
  const digest = createHash('sha256');
  for (const key of keys) digest.update(key).update(files.get(key));
  const directory = `models-${digest.digest('hex').slice(0, 12)}`;
  for (const key of keys) {
    const path = join(CITY, directory, `${key}.bin`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, files.get(key));
  }
  const columns = {};
  for (const key of keys) {
    const [, x, y] = key.split('/').map(Number);
    (columns[x] ??= []).push(y);
  }
  writeFileSync(join(CITY, 'models.json'), JSON.stringify({ format: FORMAT, zoom: source.zoom, directory, buildings: total.kept, tiles: columns }) + '\n');
  for (const name of readdirSync(CITY)) if (/^models-[0-9a-f]{12}$/.test(name) && name !== directory) rmSync(join(CITY, name), { recursive: true });
  const bytes = keys.reduce((sum, key) => sum + files.get(key).length, 0);
  console.log(`${directory}: ${keys.length} плочки, ${(bytes / 1e6).toFixed(1)} MB (най-голямата ${(Math.max(...keys.map((k) => files.get(k).length)) / 1000).toFixed(0)} KB)`);
  console.log(`Дървета: ${total.trees}; храмове: ${total.temples}; стадиони: ${total.stadiums}; сгради: ${total.kept} от ${total.all}; подземни: ${total.underground}; под ${MIN_AREA} м²: ${total.small}; без изглаждане: ${total.rough}; ъгли средно: ${(total.corners / total.kept).toFixed(1)}`);
}
