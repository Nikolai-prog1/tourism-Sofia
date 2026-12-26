// Кои обикновени сгради са храмове: записва scripts/temples.json.
//
//   node scripts/build_temples.mjs [файл]    // файл: вече свален отговор на заявката долу
//   node scripts/build_city_models.mjs       // после: храмовете получават купол и камбанария
//
// Кадастърът води почти всяка църква като обществена сграда на един етаж, висока 3 м. Че е храм, знае
// OpenStreetMap, а точният контур е в кадастъра: тук двете се свързват по място, а в temples.json остават
// само кадастралните номера и видът (KINDS в web/js/city/format.js). Молитвен дом в жилищна сграда не
// се брои, нито манастир, отбелязан с една точка за целия имот. Данните са © сътрудниците на
// OpenStreetMap, ODbL.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { insideRing } from '../web/js/city/inside.js';

const CITY = fileURLToPath(new URL('../web/data/city/', import.meta.url));
const OUT = fileURLToPath(new URL('./temples.json', import.meta.url));
const AREA = '42.45,23.05,42.92,23.75', N = 2 ** 15, DEGREE = 111320; // метри в градус ширина
const QUERY = `[out:json][timeout:60];(nwr["amenity"="place_of_worship"](${AREA});nwr["building"~"^(church|chapel|cathedral|mosque|synagogue)$"](${AREA}););out center tags;`;
const NEAR = 6;      // м: толкова може да се разминат двата контура
const FLOORS = 3;    // по-високата сграда е с молитвен дом в нея
const YARD = 40;     // м около храм от каталога: там друг храм няма

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const tileX = (lon) => Math.floor((lon + 180) / 360 * N);
const tileY = (lat) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N);

async function download() {
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': 'tree-map/1.0' },
  });
  if (!response.ok) throw new Error(`Храмовете от OpenStreetMap: HTTP ${response.status}`);
  return response.json();
}

/** Видът на храма или null, ако записът не е за самостоятелна сграда. */
function kindOf({ type, tags = {} }) {
  const { building = '', religion = '', name = '', denomination = '' } = tags;
  if (building === 'mosque' || religion === 'muslim') return 'mosque';
  if (building === 'synagogue' || religion === 'jewish') return 'synagogue';
  if (/^(church|chapel|cathedral)$/.test(building)) return 'church';
  if (religion !== 'christian' || /манастир/i.test(name)) return null;
  return type !== 'node' || /orthodox|catholic|armenian/.test(denomination) ? 'church' : null;
}

const manifest = json(join(CITY, 'procedural/manifest.json')), tiles = new Map();
function buildingsOf(x, y) {
  const key = `15/${x}/${y}`;
  if (!tiles.has(key)) {
    const path = join(CITY, 'procedural', manifest.directory, `${key}.json`);
    tiles.set(key, existsSync(path) ? json(path).buildings : []);
  }
  return tiles.get(key);
}

/** Разстоянието в метри от точката до контура; 0, ако е в него. */
function distance(lon, lat, { at, rings: [flat] }) {
  const k = Math.cos(lat * Math.PI / 180) * DEGREE;
  const ring = Array.from({ length: flat.length / 2 }, (_, i) => [(at[0] + flat[2 * i] * 1e-7 - lon) * k, (at[1] + flat[2 * i + 1] * 1e-7 - lat) * DEGREE]);
  if (insideRing(0, 0, ring)) return 0;
  return Math.min(...ring.map(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + t * dx, ay + t * dy);
  }));
}

// При храмовете от каталога сградата е проверена; точката на OpenStreetMap може да е за целия двор.
const found = new Map(), known = [];
for (const { faith, building } of json(join(CITY, '../hramove.json')).features) {
  if (!building?.cadnum) continue;
  found.set(building.cadnum, { islam: 'mosque', jewish: 'synagogue' }[faith] ?? 'church');
  known.push(building.centroid);
}
const [file] = process.argv.slice(2);
const { elements } = file ? json(file) : await download();
let missing = 0;
for (const element of elements) {
  const kind = kindOf(element), lon = element.lon ?? element.center?.lon, lat = element.lat ?? element.center?.lat;
  if (!kind || lon === undefined) continue;
  if (known.some(([x, y]) => Math.hypot((x - lon) * Math.cos(lat * Math.PI / 180), y - lat) * DEGREE < YARD)) continue;
  const x = tileX(lon), y = tileY(lat);
  let best = null;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const building of buildingsOf(x + i, y + j)) {
    if (!building.id || building.floors > FLOORS) continue;
    const far = distance(lon, lat, building);
    if (far <= (element.type === 'node' ? 0 : NEAR) && (!best || far < best.far)) best = { far, id: building.id };
  }
  if (best) found.set(best.id, kind);
  else if (buildingsOf(x, y).length) missing++;
}

const lines = [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, kind]) => `"${id}":"${kind}"`);
writeFileSync(OUT, `{"source":"© сътрудниците на OpenStreetMap, ODbL","buildings":{\n${lines.join(',\n')}\n}}\n`);
console.log(`Храмове: ${lines.length}; без подходяща сграда: ${missing}`);
