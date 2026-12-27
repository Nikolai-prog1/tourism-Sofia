import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

// Единствената текстура е надписът. За проверката на преноса стига празно платно.
globalThis.document ??= { createElement: () => ({
  getContext: () => ({ fillText() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }),
}) };

test('Библиотеката запазва четирите двора, хранилището и портика след пренос към картата', async () => {
  const place = createSites(read('layers')).place('arhitektura:11', read('city/manifest'));
  const { build } = await recipeFor(jobOf(place, place.marker));
  const model = build();
  const axis = new Vector3(0, 0, 1);
  const rotate = v => v.applyAxisAngle(axis, -101.8 * Math.PI / 180);
  const position = (x, y, z) => rotate(new Vector3(x - 0.4, y, z));

  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(model, { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    // Бюджетът за части е като преди доработката, включително надписа.
    assert.ok(copy.children.length <= (merge ? 2 : 12));
    const height = (x, y) => new Raycaster(position(x, y, 35), new Vector3(0, 0, -1))
      .intersectObject(copy)[0].point.z;
    for (const x of [-17, 17]) {
      for (const y of [-11, 16]) assert.ok(height(x, y) < 1, 'отворен двор');
    }
    const hall = height(0, 2.8), wing = height(32, 0);
    assert.ok(hall > 8 && hall < wing && wing < height(0, 27), 'читалня, крило, книгохранилище');

    // Лъчите в междините достигат стената зад колоните.
    const depth = x => new Raycaster(position(x, -30, 8), rotate(new Vector3(0, 1, 0)))
      .intersectObject(copy)[0].distance;
    for (let x = -22; x <= 22; x += 4) {
      assert.ok(depth(x) < 3.5, 'колона при ' + x);
      assert.ok(depth(x + 2) > 4, 'ниша след ' + x);
    }
  }
});
