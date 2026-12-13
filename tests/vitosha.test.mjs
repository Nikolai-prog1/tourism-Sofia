// Слоят „Витоша“ (scripts/build_vitosha.py) и 3D лифтовете (web/js/lifts.js).
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register('./support/three-hooks.mjs', import.meta.url);
const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
const { liftPlan, LIFTS_LAYER } = await import('../web/js/lifts.js');

const catalog = read('data/layers.json');
const group = catalog.groups.find((g) => g.id === 'vitosha');

test('Витоша е една група с хижи, писти, маршрути и лифтове', () => {
  assert.ok(group);
  assert.deepEqual(group.layers.map((l) => l.id), ['vitosha_hizhi', 'vitosha_pisti', 'vitosha_marshruti', LIFTS_LAYER]);
  for (const l of group.layers) {
    const fc = read(`data/layers/${l.file}`);
    assert.ok(fc.features.length > 0, l.id);
    for (const f of fc.features) assert.ok(f.properties.name, `${l.id}:${f.id} без име`);
  }
});

test('всеки лифт, който носи хора, има стълбове по трасето си', () => {
  const lifts = read(`data/layers/${LIFTS_LAYER}.geojson`).features.filter((f) => ['gondola', 'chair_lift'].includes(f.properties.lift));
  assert.ok(lifts.length >= 6);
  for (const f of lifts) {
    assert.ok(f.properties.pylons?.length >= 2, f.properties.name);
    const [a, b] = [f.geometry.coordinates[0], f.geometry.coordinates.at(-1)];
    // Стълбовете са между двете станции (в правоъгълника им с малък запас).
    for (const [x, y] of f.properties.pylons) {
      assert.ok(x >= Math.min(a[0], b[0]) - 0.002 && x <= Math.max(a[0], b[0]) + 0.002, f.properties.name);
      assert.ok(y >= Math.min(a[1], b[1]) - 0.002 && y <= Math.max(a[1], b[1]) + 0.002, f.properties.name);
    }
  }
});

test('въжетата висят между стълбовете и са от двете страни на трасето', () => {
  const type = { tower: 10, gauge: 2 };
  const { rope, sides } = liftPlan([[0, 0], [100, 0], [200, 0]], [0, 20, 40], type);
  assert.deepEqual(rope, [6, 30, 46]);
  const [up, down] = sides;
  assert.ok(up.every((p) => Math.abs(p[1] + 2) < 1e-9) && down.every((p) => Math.abs(p[1] - 2) < 1e-9));
  const mid = up.find((p) => p[0] === 50);
  assert.ok(mid[2] < (6 + 30) / 2, 'провисване в средата на отвора');
  assert.equal(down[0][0], 200, 'обратното въже тръгва от горната станция');
});
