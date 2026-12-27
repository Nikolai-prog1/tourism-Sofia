import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../web/vendor/three/three.module.js';
import { createSites } from '../web/js/sites.js';
import { jobOf, recipeFor } from '../web/js/model-recipes.js';
import { packModel, unpackModel } from '../web/js/model-pack.js';

const read = (file) => JSON.parse(readFileSync(new URL('../web/data/' + file + '.json', import.meta.url), 'utf8'));

test('НДК е осмоъгълник с четири диагонални кули и стъпаловидни ребра', async () => {
  const place = createSites(read('layers')).place('arhitektura:19', read('city/manifest'));
  const job = jobOf(place, place.marker);
  const { build } = await recipeFor(job);
  // u е на изток, v на север от средата на корпуса, както в ndk.js.
  const up = new Vector3(0, 0, 1);
  const turned = (x, y, z) => new Vector3(x, y, z).applyAxisAngle(up, -7.4 * Math.PI / 180);
  const local = (u, v, z) => turned(u - 3.79, v + 26.52, z);
  for (const merge of [true, false]) {
    const { packed, buffers } = packModel(build(job.footprint), { merge });
    const copy = unpackModel(structuredClone(packed, { transfer: buffers }));
    copy.updateMatrixWorld(true);
    assert.ok(copy.children.length <= (merge ? 2 : 24));
    const hit = (from, way) => new Raycaster(from, way).intersectObject(copy)[0];
    const height = (u, v) => hit(local(u, v, 70), new Vector3(0, 0, -1))?.point.z ?? 0;
    // Отстояние на лицето от средата по посока [du, dv], изместено напреко с side.
    const face = ([du, dv], side, z) => 100 - hit(local(100 * du - side * dv, 100 * dv + side * du, z), turned(-du, -dv, 0)).distance;

    const d = Math.SQRT1_2;
    for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const way = [su * d, sv * d];
      assert.ok(Math.abs(height(36.5 * su, 36.5 * sv) - 36.2) < 0.4, 'кулата е на диагонала');
      assert.ok(face(way, 5, 25) > 51.5 && face(way, -5, 25) > 51.5, 'пилоните са издадени');
      assert.ok(face(way, 0, 25) < 52.2, 'между пилоните има остъклен процеп');
      assert.ok(height(20 * su, 20 * sv) > 40, 'главата на кулата е над покрива');
    }
    assert.ok(height(0, 0) > 41 && height(0, 25) < 40, 'централният покрив се качва към средата');
    for (const way of [[0, 1], [1, 0], [0, -1], [-1, 0]]) assert.ok(Math.abs(face(way, 9.4, 21) - 56.3) < 0.6, 'права стъклена стена');
    // Плочата със „Слънцето“ е пред стъклото, а под нея се вижда фасадата.
    assert.ok(face([0, 1], 4.4, 24) > 57 && face([0, 1], 4.4, 16) < 56.8, 'плоча на север');
    // На запад долният ръб на ребрата се качва на три стъпала към ъгъла.
    const rib = (v, z) => face([-1, 0], v, z);
    for (const [i, edge] of [[1, 18.5], [3, 14.3], [5, 10.2]]) {
      const v = -(11.38 + 2.8 * i + 1);
      assert.ok(rib(v, edge + 0.8) > rib(v, edge - 0.8) + 0.05, `ребро ${i} свършва на ${edge} м`);
    }
    assert.ok(height(0, -70) > 11 && height(0, -70) < 13.5, 'южно крило');
  }
});
