// Обхватът на картата (REGION в web/js/terrain.js) е и граница на камерата, и обхват на релефа.
// Обект извън него не се вижда: камерата спира на ръба, а под него няма релеф.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { REGION } from '../web/js/terrain.js';

const data = new URL('../web/data/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
const MARGIN_M = 3000;

function points() {
  const out = [];
  const add = (where, [lon, lat]) => out.push({ where, lon, lat });
  const walk = (where, coordinates) => {
    if (typeof coordinates[0] === 'number') add(where, coordinates);
    else for (const c of coordinates) walk(where, c);
  };
  for (const name of readdirSync(new URL('layers/', data))) {
    for (const f of read(`layers/${name}`).features) {
      if (f.geometry) walk(`${name}:${f.id}`, f.geometry.coordinates);
    }
  }
  for (const name of readdirSync(new URL('temples/', data))) {
    for (const t of read(`temples/${name}`)) add(`${name}:${t.id}`, [t.lon, t.lat]);
  }
  for (const s of read('scans.json').scans) add(`scans:${s.id}`, [s.lon, s.lat]);
  return out;
}

test('всички обекти са в обхвата на картата, на поне 3 км от ръба', () => {
  const [[west, south], [east, north]] = REGION;
  const far = [];
  for (const { where, lon, lat } of points()) {
    const mx = 111320 * Math.cos(lat * Math.PI / 180), my = 110574;
    const edge = Math.min((lon - west) * mx, (east - lon) * mx, (lat - south) * my, (north - lat) * my);
    if (edge < MARGIN_M) far.push(`${where} (${lon}, ${lat}): ${Math.round(edge)} м`);
  }
  assert.deepEqual(far, []);
});

test('Земенският манастир е в обхвата', () => {
  const zemen = read('layers/manastiri.geojson').features.find((f) => f.properties.name.startsWith('Земенски'));
  const [lon, lat] = zemen.geometry.coordinates;
  const [[west, south], [east, north]] = REGION;
  assert.ok(lon > west && lon < east && lat > south && lat < north);
});
