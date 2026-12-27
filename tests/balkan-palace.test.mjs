import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('Хотел „Балкан“: арките на казиното, порталът с герба, дълбоките лоджии и дъгата над еркерите', async () => {
  const place = createSites(read('layers')).place('arhitektura:30', read('city/manifest'));
  const job = jobOf(place, place.marker);
  assert.equal(job.key, 'arhitektura:30');
  const { build } = await recipeFor(job);
  // x е на изток, а y на север в оста на сградата.
  const turned = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 0, 1), -12.8 * Math.PI / 180);
  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(build(job.footprint), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= (merge ? 8 : 24), `${copy.children.length} меша`);
    const hit = (from, way) => new Raycaster(turned(...from), turned(...way)).intersectObject(copy)[0];
    const west = (y, z) => hit([-60, y, z], [1, 0, 0])?.distance ?? Infinity;
    const north = (x, z) => hit([x, 80, z], [0, -1, 0])?.distance ?? Infinity;
    const height = (x, y) => hit([x, y, 80], [0, 0, -1])?.point.z ?? 0;

    // Казиното: петте отвора са под сенниците, а стъклата са навътре от гранита.
    for (const x of [15.6, 8.9, -8.55, -15.1]) assert.ok(north(x, 2.6) - north(x + 2.3, 2.6) > 0.5, `арка при ${x} м`);
    assert.ok(north(0.2, 4) < north(5.4, 3) - 0.8, 'сенникът на входа излиза напред');
    // Порталът в северния край: дълбок отвор, а над петата гранит.
    assert.ok(west(36.6, 3) - west(33.9, 3) > 0.5, 'порталът е отворен');
    assert.ok(west(36.6, 6.4) < west(36.6, 3) - 0.6, 'над арката е гранит');
    // Лоджиите са дълбоки над метър спрямо колоните; еркерите излизат пред стената.
    const c = 42.3 - 42.7;
    assert.ok(west(c + 0.9, 24.4) - west(c + 3.67 / 2, 22) > 0.6, 'лоджия');
    for (const y of [c + 33.1, c - 33.1]) {
      assert.ok(west(y + 1.9, 22.5) < west(y + 5, 22.4) - 0.5, 'еркер');
      assert.ok(height(-21.2, y) > height(-20.5, y + 5) + 0.6, 'дъгата е над корниза');
    }
    // Дворът пред залата „Роаял“ е открит, а залата е ниска.
    assert.ok(height(24, 0) < 1, 'двор');
    assert.ok(Math.abs(height(13, -3) - 15.3) < 0.4, 'залата');
    assert.ok(height(-8.5, 12) > 31, 'било');
  }
});
