import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('Министерският съвет: проходите са открити, портикът е пред фасадата, нищо не липсва по стените', async () => {
  const place = createSites(read('layers')).place('arhitektura:31', read('city/manifest'));
  const job = jobOf(place, place.marker);
  assert.equal(job.key, 'arhitektura:31');
  const { build } = await recipeFor(job);
  // x е по южната фасада на изток, y е на север; осите на арките и прозорците са по снимки.
  const turned = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 0, 1), -12.3 * Math.PI / 180);
  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(build(job.footprint), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= (merge ? 4 : 24));
    let triangles = 0;
    copy.traverse(o => { if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
    assert.ok(triangles < 260000, `${triangles} триъгълника`);
    const cast = (from, way) => new Raycaster(from, way).intersectObject(copy)[0];
    const height = (x, y) => cast(turned(x, y, 60), new Vector3(0, 0, -1))?.point.z ?? 0;
    /** Къде по y среща сградата човек, който гледа на север от площада. */
    const north = (x, z) => { const hit = cast(turned(x, -90, z), turned(0, 1, 0)); return hit ? hit.distance - 90 : Infinity; };

    const arch = i => -13.5 - 6.88 * 1.0029 * i;
    for (const i of [10, 11]) assert.ok(north(arch(i), 3) > -45, `проход ${i} към двора`);
    for (const i of [0, 4, 9]) assert.ok(north(arch(i), 3) > -55 && north(arch(i), 3) < -52, `галерия зад арка ${i}`);
    for (const i of [0, 4]) assert.ok(north(arch(i) - 3.44, 3) < -58, `стълб до арка ${i}`);

    assert.ok(north(-0.74, 28.9) < -61.4, 'релефът е пред полето на фронтона');
    for (const x of [-8.17, 1.19, 6.69]) for (const z of [15, 25]) assert.ok(north(x, z) < -60.5, `колона при ${x}, ${z} м`);
    assert.ok(north(-2.4, 9.96 + 0.2) < -61, 'базата на пиластъра е върху портика, а не на земята');
    // Всеки прозорец има стъкло в стената, а между прозорците е камък.
    for (let i = 0; i < 24; i++) for (const z of [11.3, 15.7, 19.7, 23.6, 26.7]) {
      const at = north(-11.58 - 3.44 * i - 0.3, z);
      assert.ok(at > -58.6 && at < -56.6, `прозорец ${i} на ${z} м: ${at}`);
    }
    assert.ok(Math.abs(north(-13.3, 13.5) + 58.6) < 0.4, 'стена между прозорците');

    // Към ЦУМ сградата е затворена от двата калкана, а дворът между тях остава отворен.
    const east = (y, z) => { const hit = cast(turned(-130, y, z), turned(1, 0, 0)); return hit ? hit.distance - 130 : Infinity; };
    for (const y of [-57, -52, -47.5, 22.5, 26]) for (const z of [3, 15, 29]) assert.ok(Math.abs(east(y, z) + 92.3) < 0.5, `калкан при ${y}, ${z} м: ${east(y, z)}`);
    assert.ok(east(-12, 15) > -20, 'дворът към ЦУМ');

    assert.ok(height(-45, -12) < 1, 'дворът е открит');
    assert.ok(Math.abs(height(-45, -59.2) - 31.1) < 0.3, 'главен корниз');
    assert.ok(Math.abs(height(-0.74, -61.6) - 33.6) < 0.3, 'връх на фронтона');
    assert.ok(height(0, -15) < 12, 'светлик между крилата');
  }
});
