import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('„Квадрат 500“ запазва четирите арки, открития двор и атриума през двата входа', async () => {
  const sites = createSites(read('layers')), atlas = read('city/manifest');
  const axis = new Vector3(0, 0, 1);
  const local = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(axis, -10 * Math.PI / 180);
  for (const [key, merge] of [['arhitektura:24', true], ['galerii:5', false]]) {
    const place = sites.place(key, atlas);
    const job = jobOf(place, place.marker);
    assert.equal(job.key, 'arhitektura:24');
    const { build } = await recipeFor(job);
    const { packed, buffers } = packModel(build(), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= (merge ? 2 : 23));
    assert.equal(copy.children.filter(mesh => mesh.material.transparent).length, 1);

    // По средите на арките лъчът стига до дъното на лоджията.
    const depth = y => new Raycaster(local(-15, y - 0.44, 3.78), local(1, 0, 0))
      .intersectObject(copy)[0].distance;
    for (let i = -2; i < 2; i++) {
      assert.ok(depth(i * 2.235) < 4.65, 'каменен стълб');
      assert.ok(depth((i + 0.5) * 2.235) > 5.85, 'проход');
    }
    const height = (x, y) => new Raycaster(local(x, y, 42), local(0, 0, -1))
      .intersectObject(copy)[0].point.z;
    assert.ok(height(20, 2) < 1, 'двор');
    assert.ok(height(20, 30) > 19, 'атриум');
    assert.ok(height(-0.04, -0.44) > height(-1.65, 40.54), 'централен фенер');
  }
});
