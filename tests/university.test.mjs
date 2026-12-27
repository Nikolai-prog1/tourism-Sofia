import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('Ректоратът е симетричен около входа, а аулата е в открит двор', async () => {
  const place = createSites(read('layers')).place('arhitektura:9', read('city/manifest'));
  const job = jobOf(place, place.marker);
  assert.equal(job.key, 'arhitektura:9');
  const { build } = await recipeFor(job);
  // u е от сградата към булеварда, v е надясно за човек пред входа; началото е между двете крила.
  const DEG = Math.PI / 180, face = 203.4 * DEG, up = new Vector3(0, 0, 1);
  const turned = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(up, -14.7 * DEG);
  const local = (u, v, z) => turned(-20 + u * Math.cos(face) - v * Math.sin(face),
    -9.75 + u * Math.sin(face) + v * Math.cos(face), z);
  const inward = turned(-Math.cos(face), -Math.sin(face), 0);
  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(build(job.footprint), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= (merge ? 2 : 24));
    const hit = (from, way) => new Raycaster(from, way).intersectObject(copy)[0];
    const height = (u, v) => hit(local(u, v, 60), new Vector3(0, 0, -1))?.point.z ?? 0;
    const depth = (v, z) => hit(local(20, v, z), inward).distance;

    // Дъгата се отдръпва при крайните колони, затова прагът там е по-нисък.
    for (const [v, least] of [[4.1, 2], [12.5, 0.9]]) {
      for (const side of [-v, v]) assert.ok(depth(0, 4) - depth(side, 4) > least, `цокъл при ${side} м`);
    }
    for (const v of [-7.3, 7.3]) assert.ok(Math.abs(depth(v, 4) - depth(0, 4)) < 1.2, `врата при ${v} м`);
    for (const [u, v] of [[-8.7, 20], [-8, 12], [-8, 6]]) {
      assert.ok(Math.abs(height(u, v) - height(u, -v)) < 0.35, `покрив при ${v} м`);
    }
    assert.ok(height(-8, 3) > height(-8.7, 20) + 3, 'куполът е над страничните покриви');
    assert.ok(height(8.5, 0) < 1.7, 'стълбището е открито');
    for (const v of [-8, 8]) assert.ok(height(-38, v) < 1, 'двор от двете страни на аулата');
    assert.ok(height(-30, 0) > 20, 'аула');
  }
});
