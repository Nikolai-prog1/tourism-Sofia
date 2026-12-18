// Тестове на frame.js: метри около сграда, оста ѝ и контурът в нея.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { axisOf, localPlan, metresFrom, ringsAround, toAxis } from '../web/js/frame.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) < eps, `${msg ?? ''} ${a} ≠ ${b}`);
const atlas = JSON.parse(readFileSync(new URL('../web/data/city/manifest.json', import.meta.url), 'utf8'));

test('метри около точка: 0,001° на изток и на север в София', () => {
  const m = metresFrom([23.32, 42.69]);
  const [east] = m([23.321, 42.69]);
  const [, north] = m([23.32, 42.691]);
  near(east, 81.8, 0.1, 'изток');
  near(north, 111.3, 0.1, 'север');
});

test('завъртане в оста: ръб по оста става хоризонтален', () => {
  const [x, y] = toAxis([Math.cos(Math.PI / 6) * 10, Math.sin(Math.PI / 6) * 10], 30);
  near(x, 10, 1e-9); near(y, 0, 1e-9);
});

test('оста на завъртян правоъгълник', () => {
  for (const angle of [0, 12, -30, 44]) {
    const rect = [[0, 0], [40, 0], [40, 15], [0, 15], [0, 0]].map((p) => toAxis(p, -angle));
    near(axisOf(rect), angle, 1e-6, `${angle}°`);
  }
});

test('localPlan е ringsAround в метри', () => {
  const fp = atlas.footprints[atlas.refs['arhitektura:30']];
  const a = localPlan(fp, 4.3), b = ringsAround(fp.rings, fp.at, metresFrom(fp.at), 4.3);
  assert.deepEqual(a, b);
  assert.equal(localPlan({ at: [0, 0], rings: null }, 0), null);
});

test('през проекцията на сцената разликата с метрите е под 0,2 %', () => {
  // Меркатор около центъра на картата, както geom.makeProjector
  const ORIGIN = [23.3225, 42.6965];
  const merc = ([lon, lat]) => [lon / 360, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI)];
  const o = merc(ORIGIN), unit = 1 / (40075016.68557849 * Math.cos(ORIGIN[1] * Math.PI / 180));
  const project = (p) => { const m = merc(p); return [(m[0] - o[0]) / unit, (m[1] - o[1]) / unit]; };
  for (const key of ['arhitektura:30', 'arhitektura:31', 't:2276']) {
    const fp = atlas.footprints[atlas.refs[key]];
    const scene = ringsAround(fp.rings, fp.at, project)[0], metres = ringsAround(fp.rings, fp.at)[0];
    const size = Math.max(...metres.map(([x, y]) => Math.hypot(x, y)));
    const worst = Math.max(...scene.map(([x, y], i) => Math.hypot(x - metres[i][0], y - metres[i][1])));
    assert.ok(worst / size < 0.002, `${key}: ${worst.toFixed(3)} м на ${size.toFixed(0)} м`);
  }
});
