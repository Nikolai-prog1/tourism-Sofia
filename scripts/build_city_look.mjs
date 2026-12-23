// Записва в кадастралните плочки вида, цветовия тон и площта на всяка сграда за градския изглед.
//
//   node scripts/build_city_look.mjs
//
// Пусни го след scripts/build_city.py и scripts/build_procedural.py: видът (`kind`) и площта
// (`area`, м² на контура, закръглена на 10) идват от процедурните данни (web/data/city/procedural/,
// вж. FORMAT.md там), а тонът (`tone`, 0–4) е от кадастралния номер, затова частите на една сграда
// са в един цвят. Плочките се презаписват
// на място; геометрията и останалите свойства (`h`, `model`) не се пипат. Повторното пускане
// дава същия резултат. Накрая записва хеша на плочките като `version` в manifest.json. tests/city-look.test.mjs проверява, че плочките имат двете свойства.
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CITY = fileURLToPath(new URL('../web/data/city/', import.meta.url));
export const TONES = 5;
const KEYS = new Set(['kind', 'tone', 'area']);

// --- Protobuf: само колкото е нужно за Mapbox Vector Tile 2.1.

class Reader {
  constructor(buf) { this.buf = buf; this.pos = 0; }
  done() { return this.pos >= this.buf.length; }
  varint() {
    let result = 0, shift = 0, byte;
    do {
      byte = this.buf[this.pos++];
      result += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return result;
  }
  field() {
    const key = this.varint();
    return [Math.floor(key / 8), key % 8];
  }
  bytes() {
    const length = this.varint();
    const start = this.pos;
    this.pos += length;
    return this.buf.subarray(start, this.pos);
  }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) this.bytes();
    else if (wire === 5) this.pos += 4;
    else throw new Error(`Непознат вид поле ${wire}`);
  }
}

function varint(n) {
  const out = [];
  while (n >= 0x80) {
    out.push((n % 0x80) | 0x80);
    n = Math.floor(n / 0x80);
  }
  out.push(n);
  return Buffer.from(out);
}
const numberField = (field, n) => Buffer.concat([varint(field * 8), varint(n)]);
const bytesField = (field, buf) => Buffer.concat([varint(field * 8 + 2), varint(buf.length), buf]);

function decodeFeature(buf) {
  const r = new Reader(buf);
  const feature = { id: undefined, tags: [], type: 0, geometry: Buffer.alloc(0) };
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 1) feature.id = r.varint();
    else if (field === 2 && wire === 2) {
      const packed = new Reader(r.bytes());
      while (!packed.done()) feature.tags.push(packed.varint());
    } else if (field === 2) feature.tags.push(r.varint());
    else if (field === 3) feature.type = r.varint();
    else if (field === 4) feature.geometry = Buffer.from(r.bytes());
    else r.skip(wire);
  }
  return feature;
}

function decodeLayer(buf) {
  const r = new Reader(buf);
  const layer = { version: 1, name: '', extent: 4096, keys: [], values: [], features: [] };
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 15) layer.version = r.varint();
    else if (field === 1) layer.name = Buffer.from(r.bytes()).toString('utf8');
    else if (field === 2) layer.features.push(decodeFeature(r.bytes()));
    else if (field === 3) layer.keys.push(Buffer.from(r.bytes()).toString('utf8'));
    else if (field === 4) layer.values.push(Buffer.from(r.bytes()));
    else if (field === 5) layer.extent = r.varint();
    else r.skip(wire);
  }
  return layer;
}

/** Слоевете на плочката; всеки с keys, values (суровите съобщения Value) и features. */
export function decodeTile(buf) {
  const r = new Reader(buf);
  const layers = [];
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 3) layers.push(decodeLayer(r.bytes()));
    else r.skip(wire);
  }
  return layers;
}

function encodeFeature(f) {
  return Buffer.concat([
    ...(f.id === undefined ? [] : [numberField(1, f.id)]),
    bytesField(2, Buffer.concat(f.tags.map(varint))),
    numberField(3, f.type),
    bytesField(4, f.geometry),
  ]);
}

export function encodeTile(layers) {
  return Buffer.concat(layers.map((layer) => bytesField(3, Buffer.concat([
    numberField(15, layer.version),
    bytesField(1, Buffer.from(layer.name, 'utf8')),
    ...layer.features.map((f) => bytesField(2, encodeFeature(f))),
    ...layer.keys.map((k) => bytesField(3, Buffer.from(k, 'utf8'))),
    ...layer.values.map((v) => bytesField(4, v)),
    numberField(5, layer.extent),
  ]))));
}

/** Стойността на свойство като число или текст (Value от MVT). */
export function readValue(buf) {
  const r = new Reader(buf);
  const [field, wire] = r.field();
  if (field === 1) return Buffer.from(r.bytes()).toString('utf8');
  if (field === 2) return buf.readFloatLE(r.pos);
  if (field === 3) return buf.readDoubleLE(r.pos);
  const n = r.varint();
  if (field === 6) return n % 2 ? -(n + 1) / 2 : n / 2;
  if (wire === 0 && field === 4 && n >= 2 ** 63) return n - 2 ** 64;
  return n;
}

/** Свойствата на обект от слоя: { име: стойност }. */
export function properties(layer, feature) {
  const out = {};
  for (let i = 0; i + 1 < feature.tags.length; i += 2) {
    out[layer.keys[feature.tags[i]]] = readValue(layer.values[feature.tags[i + 1]]);
  }
  return out;
}

// --- Геометрия на плочката

/** Пръстените на обекта в координати на плочката. */
export function featureRings(geometry) {
  const r = new Reader(geometry);
  const rings = [];
  let x = 0, y = 0, ring = null;
  while (!r.done()) {
    const command = r.varint();
    const id = command & 7, count = command >> 3;
    if (id === 7) continue;
    for (let i = 0; i < count; i++) {
      const dx = r.varint(), dy = r.varint();
      x += dx % 2 ? -(dx + 1) / 2 : dx / 2;
      y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
      if (id === 1) rings.push(ring = []);
      ring.push([x, y]);
    }
  }
  return rings;
}

const area = (ring) => ring.reduce((sum, [x, y], i) => {
  const [nx, ny] = ring[(i + 1) % ring.length];
  return sum + x * ny - nx * y;
}, 0) / 2;

/** Многоъгълниците на обекта: [външен, ...дворове]. Външният е с положително лице (MVT 2.1). */
function polygonsOf(rings) {
  const polygons = [];
  for (const ring of rings) {
    if (ring.length < 3) continue;
    if (area(ring) > 0 || !polygons.length) polygons.push([ring]);
    else polygons.at(-1).push(ring);
  }
  return polygons;
}

/** Точки вътре в многоъгълника: средите на най-широките отсечки по няколко хоризонтали. */
function interiorPoints(polygon) {
  const ys = polygon[0].map(([, y]) => y);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const found = [];
  for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) {
    const y = top + (bottom - top) * t + 0.0137;
    const xs = [];
    for (const ring of polygon) {
      ring.forEach(([ax, ay], i) => {
        const [bx, by] = ring[(i + 1) % ring.length];
        if ((ay > y) !== (by > y)) xs.push(ax + (y - ay) * (bx - ax) / (by - ay));
      });
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) found.push({ width: xs[i + 1] - xs[i], x: (xs[i] + xs[i + 1]) / 2, y });
  }
  return found.sort((a, b) => b.width - a.width);
}

function toLonLat(z, x, y, extent, px, py) {
  const n = 2 ** z;
  const lon = (x + px / extent) / n * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / extent) / n))) * 180 / Math.PI;
  return [lon, lat];
}

function insideRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// --- Процедурните данни: вид и номер на всяка сграда

const CELL = 0.0005;

/** Еднакъв тон за частите на една сграда („номер#1“, „номер#2“). */
export function toneOf(id) {
  let hash = 0x811c9dc5;
  for (const c of id.replace(/#\d+$/, '')) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193);
  return (hash >>> 0) % TONES;
}

/** Площта на контура в м², без дворовете. rings: [lon, lat, lon, lat, …]. */
export function areaOf(rings) {
  const lat = rings[0][1] * Math.PI / 180;
  const sx = 111320 * Math.cos(lat), sy = 110540;
  return Math.abs(rings.reduce((sum, ring, r) => {
    let a = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    return sum + (r === 0 ? 1 : -1) * Math.abs(a / 2);
  }, 0) * sx * sy);
}

/** Решетка за търсене на сграда по точка. buildings: [{ id, class, at, rings }] от FORMAT.md. */
export function createIndex(buildings) {
  const cells = new Map();
  for (const b of buildings) {
    const rings = b.rings.map((ring) => Float64Array.from(ring, (v, i) => b.at[i % 2] + v * 1e-7));
    const outer = rings[0];
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (let i = 0; i < outer.length; i += 2) {
      west = Math.min(west, outer[i]); east = Math.max(east, outer[i]);
      south = Math.min(south, outer[i + 1]); north = Math.max(north, outer[i + 1]);
    }
    const entry = { kind: b.class, tone: toneOf(b.id), area: Math.round(areaOf(rings) / 10) * 10, rings, box: [west, south, east, north] };
    for (let cx = Math.floor(west / CELL); cx <= Math.floor(east / CELL); cx++) {
      for (let cy = Math.floor(south / CELL); cy <= Math.floor(north / CELL); cy++) {
        const key = cx + ',' + cy;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(entry);
      }
    }
  }
  return ([lon, lat]) => (cells.get(Math.floor(lon / CELL) + ',' + Math.floor(lat / CELL)) ?? []).find(({ box, rings }) =>
    lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3]
    && insideRing(lon, lat, rings[0]) && !rings.slice(1).some((hole) => insideRing(lon, lat, hole)));
}

/** Плочката с `kind`, `tone` и `area` на всяка намерена сграда. Връща { buffer, total, matched }. */
export function lookTile(buf, [z, x, y], find) {
  const layers = decodeTile(buf);
  let total = 0, matched = 0;
  for (const layer of layers) {
    const keys = [], keyIndex = new Map(), values = [], valueIndex = new Map();
    const intern = (list, index, item, id) => {
      if (!index.has(id)) { index.set(id, list.length); list.push(item); }
      return index.get(id);
    };
    const key = (name) => intern(keys, keyIndex, name, name);
    const value = (raw) => intern(values, valueIndex, raw, raw.toString('base64'));
    for (const feature of layer.features) {
      const tags = [];
      for (let i = 0; i + 1 < feature.tags.length; i += 2) {
        const name = layer.keys[feature.tags[i]];
        if (!KEYS.has(name)) tags.push(key(name), value(layer.values[feature.tags[i + 1]]));
      }
      total++;
      const building = polygonsOf(featureRings(feature.geometry))
        .sort((a, b) => area(b[0]) - area(a[0]))
        .flatMap(interiorPoints)
        .map(({ x: px, y: py }) => find(toLonLat(z, x, y, layer.extent, px, py)))
        .find(Boolean);
      if (building) {
        matched++;
        tags.push(key('kind'), value(bytesField(1, Buffer.from(building.kind, 'utf8'))));
        tags.push(key('tone'), value(numberField(5, building.tone)));
        tags.push(key('area'), value(numberField(5, building.area)));
      }
      feature.tags = tags;
    }
    layer.keys = keys;
    layer.values = values;
  }
  return { buffer: encodeTile(layers), total, matched };
}

/** Хеш на готовите плочки. Влиза в адреса им, за да не се смесват стари и нови байтове от кеша. */
export function tilesVersion(folder, keys) {
  const hash = createHash('sha256');
  for (const key of keys) hash.update(key).update(readFileSync(join(folder, key + '.pbf')));
  return hash.digest('hex').slice(0, 12);
}

function main() {
  const read = (path) => JSON.parse(readFileSync(join(CITY, path), 'utf8'));
  const manifest = read('manifest.json');
  const procedural = read('procedural/manifest.json');
  if (procedural.cityDirectory !== manifest.directory) {
    throw new Error(`Процедурните данни са за ${procedural.cityDirectory}, а плочките са ${manifest.directory}. `
      + 'Пусни първо scripts/build_procedural.py.');
  }
  console.log(`Процедурни данни: ${procedural.tiles.length} плочки…`);
  const buildings = procedural.tiles.flatMap((key) => read(`procedural/${procedural.directory}/${key}.json`).buildings);
  const find = createIndex(buildings);
  let total = 0, matched = 0, changed = 0;
  const kinds = {};
  for (const key of manifest.tiles) {
    const file = join(CITY, manifest.directory, key + '.pbf');
    const before = readFileSync(file);
    const result = lookTile(before, key.split('/').map(Number), find);
    total += result.total;
    matched += result.matched;
    if (!result.buffer.equals(before)) {
      writeFileSync(file, result.buffer);
      changed++;
    }
  }
  manifest.version = tilesVersion(join(CITY, manifest.directory), manifest.tiles);
  writeFileSync(join(CITY, 'manifest.json.tmp'), JSON.stringify(manifest));
  renameSync(join(CITY, 'manifest.json.tmp'), join(CITY, 'manifest.json'));
  for (const b of buildings) kinds[b.class] = (kinds[b.class] ?? 0) + 1;
  console.log(`${buildings.length} сгради по вид:`, kinds);
  console.log(`${manifest.tiles.length} плочки, ${changed} променени; ${matched} от ${total} обекта с вид `
    + `(${(100 * matched / total).toFixed(1)} %).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
