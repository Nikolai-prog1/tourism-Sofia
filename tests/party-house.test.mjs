import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

// Надписът се рисува на платно; тук стига празно.
const noop = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : noop), apply: () => noop, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => noop }) };

const read = file => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('Партийният дом има открит портик, кула над него и симетрични входове', async () => {
  const place = createSites(read('layers')).place('arhitektura:20', read('city/manifest'));
  const job = jobOf(place, place.marker);
  const { build } = await recipeFor(job);
  // Ос на сградата: +x към Ларгото, портикът и кулата са върху y = −12,9.
  const up = new Vector3(0, 0, 1), turned = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(up, 167.6 * Math.PI / 180);
  const inward = turned(-1, 0, 0), mid = -12.9;
  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(build(job.footprint), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= 24);
    const hit = (from, way) => new Raycaster(from, way).intersectObject(copy)[0];
    const front = (y, z) => 60 - (hit(turned(60, y, z), inward)?.distance ?? Infinity);
    const height = (x, y) => hit(turned(x, y, 90), new Vector3(0, 0, -1))?.point.z ?? 0;

    // Шестте колони са пред стената, а между тях се вижда тя.
    for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) assert.ok(front(mid + k * 4.42, 16) > 39.9, `колона ${k}`);
    for (const k of [-2, -1, 0, 1, 2]) assert.ok(front(mid + k * 4.42, 17.6) < 37.6, `междуколоние ${k}`);
    // Трите входа са дълбоки арки в гранитния цокъл.
    for (const y of [-5, 0, 5]) assert.ok(front(mid + y, 3) < 40, `вход ${y}`);
    for (const y of [-2.5, 2.5]) assert.ok(front(mid + y, 2.5) > 40.5, `цокъл ${y}`);
    // Кулата е върху блока зад портика, а не по-назад върху крилата.
    assert.ok(Math.abs(height(29.8, mid) - 69.9) < 0.6, 'пилонът е в центъра на кулата');
    for (const [x, y] of [[23, -6.2], [23, 6.2], [36.6, -6.2], [36.6, 6.2]]) assert.ok(height(x, mid + y) > 42, `ъгъл на кулата ${x}, ${y}`);
    assert.ok(height(13, mid + 9) < 31, 'покривът зад блока е нисък');
    assert.ok(height(-3, mid) < 24.5, 'стъклото на залата е под покривите');
    assert.ok(height(-40, mid) < 1, 'дворът е открит');
  }
});
