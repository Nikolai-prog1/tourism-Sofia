// Решава къде растат дърветата в 3D изгледа на града и записва scripts/trees.json.
//
//   node scripts/build_trees.mjs <папка>     // папка извън хранилището за свалените файлове
//   node scripts/build_city_models.mjs       // после: слага дърветата в плочките на сградите
//
// Картираните в OpenStreetMap дървета и редове от дървета са на истинското си място. Останалите са
// разпръснати там, където картата показва зеленина: гъсто в горите, на групи в парковете, по-рядко между
// блоковете и в дворовете. Покрай част от улиците са на редове, ако до сградите има място. Дърво няма
// върху път, вода, игрище, сграда, площад и близо до обектите на картата. Мястото зависи само от номера на клетката, затова повторното пускане със
// същите файлове дава същия резултат. Зеленината и пътищата са от плочките на OpenFreeMap: точно
// каквото се вижда под дърветата. Данните са © сътрудниците на OpenStreetMap, ODbL.
//
// trees.json: { source, tiles: { '15/x/y': base64 } }; по 4 байта на дърво: 12 бита x и 12 бита y от
// югозападния ъгъл на плочката и вид (вж. treeLook в web/js/city/format.js).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { BLOSSOM, CONIFER, OVAL, ROUND, treeLook } from '../web/js/city/format.js';
import { decodeTile, featureRings, properties } from './mvt.mjs';

const WEB = fileURLToPath(new URL('../web/data/', import.meta.url));
const OUT = fileURLToPath(new URL('./trees.json', import.meta.url));
const EARTH = 40075016.686, ZOOM = 15, N = 2 ** ZOOM;
const MARGIN = 14;      // м около плочката: сгради и пътища от съседните
const STEP = 9;         // м: страната на клетката, в която има най-много едно дърво
const TREES = 'https://overpass-api.de/api/interpreter', MAP = 'https://tiles.openfreemap.org/planet';

// Какво има на мястото и колко вероятно е дърво в клетка от STEP метра.
const YARD = 1, LAWN = 2, PARK = 3, WOOD = 4, GRAVES = 5, WILD = 6, STREET = 7, NONE = 8;
const CHANCE = { [YARD]: 0.22, [LAWN]: 0.2, [PARK]: 0.42, [WOOD]: 0.5, [GRAVES]: 0.2, [WILD]: 0.04 };
const HEIGHT = { [YARD]: [5, 9], [LAWN]: [6, 10], [PARK]: [8, 13], [WOOD]: [11, 16], [GRAVES]: [6, 10], [WILD]: [5, 10] };
const CONIFERS = { [YARD]: 0.1, [LAWN]: 0.08, [PARK]: 0.16, [WOOD]: 0.2, [GRAVES]: 0.4, [WILD]: 0.1 };
// Гората край града е огромна: там дърветата в една плочка са най-много толкова, а в центъра са по-гъсти.
const FOREST = { near: 3500, far: 1100, centre: [23.3225, 42.6965], radius: 5000 };
const NAMES = ['картирани', 'дворове', 'тревни площи', 'паркове', 'гори', 'гробища', 'пущинак', 'улици'];
// Половината широчина на пътя в метри.
const ROADS = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, minor: 3.8, busway: 3.5, service: 2.4, track: 1.6, path: 1.2, rail: 3, transit: 2.6, pier: 2 };
// Улиците с редове: дърво през ROW метра, на толкова от края на платното.
const AVENUES = new Set(['primary', 'secondary', 'tertiary', 'minor']), ROW = 10.5, KERB = 1.9;
const HOMES = new Set(['panel', 'urban', 'block', 'house']);
const BUILT = new Set(['commercial', 'industrial', 'retail', 'railway', 'military', 'quarry', 'garages', 'bus_station', 'stadium']);
const FIELDS = new Set(['pitch', 'playground', 'track', 'stadium', 'dam']);

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const worldX = (lon) => (lon + 180) / 360 * N;
const worldY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N;
const latOf = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N))) * 180 / Math.PI;

/** 0–1 от две цели числа и номер на въпроса. */
function chance(x, y, question) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(question + 1, 0xc2b2ae35);
  h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d);
  h = Math.imul(h ^ h >>> 12, 0x297a2d39);
  return ((h ^ h >>> 15) >>> 0) / 4294967296;
}
/** Плавен шум 0–1 със стъпка step: събира дърветата на групи. */
function groves(x, y, step) {
  const u = x / step, v = y / step, i = Math.floor(u), j = Math.floor(v);
  const smooth = (t) => t * t * (3 - 2 * t), fu = smooth(u - i), fv = smooth(v - j);
  const at = (a, b) => chance(a, b, 99);
  return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
}

/** Растер с клетка 1 м: многоъгълници и линии с широчина. */
class Field {
  constructor(size) { this.size = size; this.cells = new Uint8Array(size * size); }
  fill(rings, value) {
    let top = Infinity, bottom = -Infinity;
    for (const ring of rings) for (const [, y] of ring) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    for (let row = Math.max(0, Math.floor(top)); row <= Math.min(this.size - 1, bottom); row++) {
      const y = row + 0.5, hits = [];
      for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j], [bx, by] = ring[i];
        if ((ay > y) !== (by > y)) hits.push(ax + (y - ay) / (by - ay) * (bx - ax));
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const from = Math.max(0, Math.round(hits[i])), to = Math.min(this.size, Math.round(hits[i + 1]));
        if (to > from) this.cells.fill(value, row * this.size + from, row * this.size + to);
      }
    }
  }
  line(points, radius, value, closed = false) {
    for (let i = closed ? 0 : 1; i < points.length; i++) {
      const [ax, ay] = points[(i || points.length) - 1], [bx, by] = points[i];
      const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - radius)), x1 = Math.min(this.size - 1, Math.ceil(Math.max(ax, bx) + radius));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - radius)), y1 = Math.min(this.size - 1, Math.ceil(Math.max(ay, by) + radius));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = length ? Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / length)) : 0;
        if (Math.hypot(x + 0.5 - ax - t * dx, y + 0.5 - ay - t * dy) < radius) this.cells[y * this.size + x] = value;
      }
    }
  }
  at(x, y) { return this.cells[Math.floor(y) * this.size + Math.floor(x)]; }
}

/* ---------- изходните данни ---------- */

async function download(folder, keys) {
  mkdirSync(folder, { recursive: true });
  const trees = join(folder, 'trees.json');
  if (!existsSync(trees)) {
    const box = '42.58,23.18,42.80,23.52';
    const query = `[out:json][timeout:60];(node["natural"="tree"](${box});way["natural"="tree_row"](${box}););out geom;`;
    const response = await fetch(TREES, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'tree-map/1.0' } });
    if (!response.ok) throw new Error(`Дърветата от OpenStreetMap: HTTP ${response.status}`);
    writeFileSync(trees, await response.text());
  }
  const wanted = [...new Set(keys.map((key) => { const [, x, y] = key.split('/'); return `14/${x >> 1}/${y >> 1}`; }))];
  const missing = wanted.filter((key) => !existsSync(join(folder, `${key}.pbf`)));
  if (!missing.length) return;
  const [template] = (await (await fetch(MAP)).json()).tiles;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (missing.length) {
      const key = missing.pop(), [z, x, y] = key.split('/');
      const response = await fetch(template.replace('{z}', z).replace('{x}', x).replace('{y}', y));
      if (!response.ok) throw new Error(`Плочка ${key}: HTTP ${response.status}`);
      const path = join(folder, `${key}.pbf`);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, Buffer.from(await response.arrayBuffer()));
    }
  }));
}

/** Обектите на сайта: около тях не растат дървета, за да се виждат. */
function sitePoints() {
  const points = [];
  const add = ({ features }) => {
    for (const { geometry } of features) if (geometry?.type === 'Point') points.push([worldX(geometry.coordinates[0]), worldY(geometry.coordinates[1])]);
  };
  for (const name of readdirSync(join(WEB, 'layers'))) if (name.endsWith('.geojson') && name !== 'parkove_vhodove.geojson') add(json(join(WEB, 'layers', name)));
  add(json(join(WEB, 'hramove.json')));
  return points;
}

/** [x, y, височина в м или 0, вид] на картираните дървета, в координати на света при ZOOM. */
function mappedTrees(folder) {
  const out = [];
  for (const { type, lon, lat, geometry, tags = {} } of json(join(folder, 'trees.json')).elements) {
    const conifer = tags.leaf_type === 'needleleaved';
    if (type === 'node') { out.push([worldX(lon), worldY(lat), parseFloat(tags.height) || 0, conifer]); continue; }
    // Ред от дървета: през 8 м.
    let left = 0;
    for (let i = 1; i < geometry.length; i++) {
      const [ax, ay, bx, by] = [worldX(geometry[i - 1].lon), worldY(geometry[i - 1].lat), worldX(geometry[i].lon), worldY(geometry[i].lat)];
      const length = Math.hypot(bx - ax, by - ay) * EARTH * Math.cos(lat0(ay)) / N;
      let s = left;
      for (; s < length; s += 8) out.push([ax + (bx - ax) * s / length, ay + (by - ay) * s / length, 8, conifer]);
      left = s - length;
    }
  }
  return out;
}
const lat0 = (y) => latOf(y) * Math.PI / 180;

/* ---------- една плочка ---------- */

function treesOf(key, { folder, buildingsOf, points, mapped }) {
  const [, tileX, tileY] = key.split('/').map(Number);
  const size = EARTH * Math.cos(lat0(tileY + 0.5)) / N, span = Math.ceil(size) + 2 * MARGIN;
  // Метри от северозападния ъгъл на растера; y расте на юг, както в плочките.
  const local = ([x, y]) => [(x - tileX) * size + MARGIN, (y - tileY) * size + MARGIN];
  const zone = new Field(span), taken = new Field(span);

  // Базовата карта: четирите плочки 14, които покриват растера с полето му, са същата и съседните.
  const layers = [];
  const from = [Math.floor((tileX - 0.02) / 2), Math.floor((tileY - 0.02) / 2)], to = [Math.floor((tileX + 1.02) / 2), Math.floor((tileY + 1.02) / 2)];
  for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) {
    const path = join(folder, `14/${x}/${y}.pbf`);
    if (!existsSync(path)) continue;
    for (const layer of decodeTile(readFileSync(path))) {
      layers.push({ name: layer.name, features: layer.features.map((f) => ({
        type: f.type, tags: properties(layer, f),
        rings: featureRings(f.geometry).map((ring) => ring.map(([px, py]) => local([2 * (x + px / layer.extent), 2 * (y + py / layer.extent)]))),
      })) });
    }
  }
  const each = (name, use) => { for (const layer of layers) if (layer.name === name) layer.features.forEach(use); };

  // Дворовете: до 30 м от жилищна сграда, на едра мрежа от 8 м.
  const near = [];
  for (let x = tileX - 1; x <= tileX + 1; x++) for (let y = tileY - 1; y <= tileY + 1; y++) near.push(...buildingsOf(`${ZOOM}/${x}/${y}`));
  const buildings = near.map((b) => ({ ...b, ring: b.ring.map(local) })).filter(({ ring }) => ring.some(([x, y]) => x > -40 && y > -40 && x < span + 40 && y < span + 40));
  for (const { ring, kind } of buildings) {
    if (!HOMES.has(kind)) continue;
    const xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), reach = kind === 'house' ? 14 : 28;
    const [x0, y0, x1, y1] = [Math.min(...xs) - reach, Math.min(...ys) - reach, Math.max(...xs) + reach, Math.max(...ys) + reach];
    zone.fill([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], YARD);
  }
  each('landuse', ({ tags, rings, type }) => { if (type === 3 && BUILT.has(tags.class)) zone.fill(rings, NONE); });
  each('landcover', ({ tags, rings }) => {
    const kind = tags.class === 'wood' ? WOOD : tags.class === 'grass' ? (['park', 'garden', 'recreation_ground'].includes(tags.subclass) ? PARK
      : ['flowerbed', 'shrubbery', 'golf_course'].includes(tags.subclass) ? NONE : tags.subclass === 'grass' ? LAWN : WILD) : tags.subclass === 'orchard' ? LAWN : NONE;
    zone.fill(rings, kind);
  });
  each('landuse', ({ tags, rings, type }) => { if (type === 3 && tags.class === 'cemetery') zone.fill(rings, GRAVES); });

  // Заетото за редовете по улиците: там пътеката не пречи, а сградата може да е малко по-близо.
  const lanes = new Field(span), town = new Field(span);
  const halfOf = (tags) => ROADS[tags.class?.replace('_construction', '')] ?? 3;
  const block = (rings, around) => { taken.fill(rings, 1); if (around) for (const ring of rings) taken.line(ring, around, 1, true); };
  each('landuse', ({ tags, rings, type }) => { if (type === 3 && FIELDS.has(tags.class)) { block(rings, 1.5); lanes.fill(rings, 1); } });
  each('water', ({ rings }) => { block(rings, 2); lanes.fill(rings, 1); });
  each('waterway', ({ tags, rings }) => { if (tags.brunnel !== 'tunnel') for (const line of rings) taken.line(line, tags.class === 'river' ? 5 : 3, 1); });
  each('transportation', ({ tags, rings, type }) => {
    if (tags.brunnel === 'tunnel') return;
    if (type === 3) { block(rings, 0); lanes.fill(rings, 1); return; }
    for (const line of rings) {
      taken.line(line, halfOf(tags) + (tags.class === 'path' ? 1.4 : 2.2), 1);
      if (tags.class !== 'path') lanes.line(line, halfOf(tags) + 0.8, 1);
    }
  });
  for (const { ring, model, kind } of buildings) {
    block([ring], model ? 7 : 2.6);
    lanes.fill([ring], 1);
    lanes.line(ring, model ? 8 : 2.3, 1, true);
    if (kind !== 'annex' && kind !== 'industrial') town.line(ring, 24, 1, true);
  }
  each('poi', ({ rings, type }) => { if (type === 1) for (const [p] of rings) { taken.line([p, p], 4.5, 1); lanes.line([p, p], 3.5, 1); } });
  for (const point of points) for (const field of [taken, lanes]) field.line([local(point), local(point)], 10, 1);

  const out = [], zones = new Array(NAMES.length).fill(0);
  /** Дървото в единици от югозападния ъгъл; извън плочката е на съседната. */
  const plant = (from, x, y, height, kind, hue) => {
    const u = (x - MARGIN) / size, v = 1 - (y - MARGIN) / size;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return;
    out.push([Math.floor(u * 4096), Math.floor(v * 4096), treeLook(height, kind, hue)]);
    zones[from]++;
  };
  // Картираните са на истинското си място, стига да не са в сграда.
  const solid = new Field(span);
  for (const { ring, model } of buildings) { solid.fill([ring], 1); solid.line(ring, model ? 3 : 1.2, 1, true); }
  const own = [];
  for (const [x, y, height, conifer] of mapped) {
    if (x < tileX - 0.02 || y < tileY - 0.02 || x > tileX + 1.02 || y > tileY + 1.02) continue;
    const [px, py] = local([x, y]);
    if (px < 0 || py < 0 || px >= span || py >= span || solid.at(px, py)) continue;
    own.push([px, py]);
    const id = [Math.round(x * 1e6), Math.round(y * 1e6)], dice = chance(...id, 1);
    plant(0, px, py, height || 6 + 4.5 * chance(...id, 2), conifer ? CONIFER : dice < 0.2 ? OVAL : dice < 0.24 ? BLOSSOM : ROUND, Math.floor(4 * chance(...id, 3)));
  }
  for (const point of own) { taken.line([point, point], 4.5, 1); lanes.line([point, point], 6, 1); }

  const cells = Math.round(1 / STEP * size), baseX = tileX * cells, baseY = tileY * cells, step = size / cells;
  const cellAt = (x, y) => [baseX + Math.floor((x - MARGIN) / step), baseY + Math.floor((y - MARGIN) / step)];
  // Редовете по улиците. Кои улици имат и какви са дърветата им, решава едър шум: цялата улица е еднаква.
  each('transportation', ({ tags, rings, type }) => {
    if (type !== 2 || tags.brunnel || !AVENUES.has(tags.class)) return;
    for (const line of rings) {
      let next = 0.5 * ROW;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], [bx, by] = line[i], length = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / length, uy = (by - ay) / length;
        for (; next < length; next += ROW) for (const side of [-1, 1]) {
          const out = side * (halfOf(tags) + KERB), x = ax + ux * next - uy * out, y = ay + uy * next + ux * out;
          if (x < 0 || y < 0 || x >= span || y >= span || lanes.at(x, y) || !town.at(x, y) || zone.at(x, y) === WOOD) continue;
          const [gx, gy] = cellAt(x, y);
          if (groves(gx, gy, 20) < 0.44 || chance(gx, gy, 7) > 0.86) continue;
          plant(STREET, x, y, 6 + 2.6 * chance(gx, gy, 8), groves(gx, gy, 27) > 0.52 ? OVAL : ROUND, Math.floor(4 * groves(gx + 99, gy, 23)));
          taken.line([[x, y], [x, y]], 4.5, 1);
          lanes.line([[x, y], [x, y]], 7, 1);
        }
        next -= length;
      }
    }
  });

  // Останалите: по едно на клетка от общата за града мрежа.
  const away = Math.hypot(tileX + 0.5 - worldX(FOREST.centre[0]), tileY + 0.5 - worldY(FOREST.centre[1])) * size;
  const forest = zone.cells.reduce((sum, value, i) => sum + (value === WOOD && !taken.cells[i]), 0) / STEP ** 2 * CHANCE[WOOD];
  const thin = Math.min(1, (away < FOREST.radius ? FOREST.near : FOREST.far) / Math.max(1, forest));
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const gx = baseX + i, gy = baseY + j;
    const x = MARGIN + (i + 0.1 + 0.8 * chance(gx, gy, 1)) * step, y = MARGIN + (j + 0.1 + 0.8 * chance(gx, gy, 2)) * step;
    const here = zone.at(x, y);
    if (!here || here === NONE || taken.at(x, y)) continue;
    const grove = here === WOOD ? thin : here === PARK ? Math.max(0, 2.6 * (groves(gx, gy, 7) - 0.28)) : 0.4 + 1.2 * groves(gx, gy, 5);
    if (chance(gx, gy, 3) > CHANCE[here] * grove) continue;
    const [low, high] = HEIGHT[here], dice = chance(gx, gy, 5);
    const kind = dice < CONIFERS[here] ? CONIFER : dice < CONIFERS[here] + 0.18 ? OVAL : dice > 0.965 && here !== WOOD ? BLOSSOM : ROUND;
    plant(here, x, y, low + (high - low) * chance(gx, gy, 4), kind, Math.floor(4 * chance(gx, gy, 6)));
  }
  const bytes = Buffer.alloc(4 * out.length);
  out.forEach(([x, y, look], i) => bytes.writeUInt32LE((x | y << 12) + look * 2 ** 24, 4 * i));
  return { data: bytes.toString('base64'), zones, count: out.length };
}

if (!isMainThread) {
  const { folder, keys, procedural, points } = workerData;
  const cache = new Map();
  const buildingsOf = (key) => {
    if (!cache.has(key)) {
      if (cache.size > 40) cache.delete(cache.keys().next().value);
      const path = join(procedural, `${key}.json`);
      cache.set(key, existsSync(path) ? json(path).buildings.map(({ at: [lon, lat], rings: [flat], class: kind, model }) => ({
        kind, model, ring: Array.from({ length: flat.length / 2 }, (_, i) => [worldX(lon + flat[2 * i] * 1e-7), worldY(lat + flat[2 * i + 1] * 1e-7)]),
      })) : []);
    }
    return cache.get(key);
  };
  const mapped = mappedTrees(folder);
  for (const key of keys) parentPort.postMessage({ key, ...treesOf(key, { folder, buildingsOf, points, mapped }) });
} else {
  const [folder] = process.argv.slice(2);
  if (!folder) throw new Error('Подай папка за свалените файлове: node scripts/build_trees.mjs <папка>');
  const source = json(join(WEB, 'city/procedural/manifest.json'));
  await download(folder, source.tiles);
  const keys = [...source.tiles].sort(), threads = Math.max(1, Math.min(6, availableParallelism() - 2));
  const tiles = {}, total = { count: 0, most: 0, zones: NAMES.map(() => 0) };
  await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((resolve, reject) => {
    const own = keys.slice(Math.floor(t * keys.length / threads), Math.floor((t + 1) * keys.length / threads));
    const worker = new Worker(new URL(import.meta.url), { workerData: { folder, keys: own, points: sitePoints(), procedural: join(WEB, 'city/procedural', source.directory) } });
    worker.on('message', ({ key, data, count, zones }) => {
      if (count) tiles[key] = data;
      total.count += count; total.most = Math.max(total.most, count);
      zones.forEach((n, i) => { total.zones[i] += n; });
    });
    worker.on('error', reject);
    worker.on('exit', resolve);
  })));
  const sorted = Object.fromEntries(Object.entries(tiles).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(OUT, JSON.stringify({ source: '© сътрудниците на OpenStreetMap, ODbL', tiles: sorted }, null, 0).replaceAll('","', '",\n"') + '\n');
  console.log(`Дървета: ${total.count} в ${Object.keys(tiles).length} плочки, най-много ${total.most} в плочка: ${NAMES.map((name, i) => `${name} ${total.zones[i]}`).join(', ')}`);
}
