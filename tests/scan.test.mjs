import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register('./support/three-hooks.mjs', import.meta.url);
const { loadScan } = await import('../web/js/scan.js');

test('Сканирането запазва височината и линейните цветове на всички върхове', async t => {
  const { scans } = JSON.parse(readFileSync('web/data/scans.json'));
  const bytes = readFileSync('web/' + scans[0].file);
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  const model = await loadScan(scans[0]);
  const geometry = model.children[0].geometry;
  const sphere = geometry.boundingSphere.clone();
  geometry.computeBoundingSphere();
  assert.deepEqual(sphere, geometry.boundingSphere);
  const { position, color } = geometry.attributes;
  assert.equal(model.userData.height, 13);
  assert.equal(color.count, position.count);
  const end = 20 + bytes.readUInt32LE(12);
  const glb = JSON.parse(bytes.toString('utf8', 20, end));
  const start = end + 8 + glb.bufferViews[1].byteOffset;
  for (let i = 0; i < color.count; i++) {
    for (let k = 0; k < 3; k++) {
      const c = bytes[start + 4 * i + k] * (1 / 255);
      const linear = c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4;
      assert.equal(color.array[3 * i + k], Math.fround(linear));
    }
  }
});
