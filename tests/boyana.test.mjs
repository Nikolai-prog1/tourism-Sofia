import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
import { metresFrom } from '../web/js/frame.js';
import { createSites } from '../web/js/sites.js';

register('./support/three-hooks.mjs', import.meta.url);
const { Box3, Vector3 } = await import('three');
const { build } = await import('../web/js/buildings/boyana.js');
const { buildTemple } = await import('../web/js/temple.js');
const read = (file) => JSON.parse(readFileSync(new URL(`../web/data/${file}.json`, import.meta.url), 'utf8'));

test('Боянската църква пази една кота при входа и слиза до склона през двата конструктора', () => {
  const sites = createSites(read('layers'));
  const atlas = read('city/manifest');
  const { footprint, ref } = sites.place('t:1311', atlas);
  for (const key of ['muzei:2']) {
    const alias = sites.place(key, atlas);
    assert.equal(alias.ref, ref);
    assert.equal(alias.model.key, 't:1311');
  }
  const temple = read('hramove').features.find(({ id }) => id === 1311);
  const project = metresFrom(footprint.at);
  const model = build(footprint);
  const templeModel = buildTemple(temple.building.rings[0].map(metresFrom(temple.building.centroid)), temple);
  templeModel.position.set(...project(temple.building.centroid), 0);

  const ground = (x, y) => 853 - x * 0.18 - y * 0.11;
  for (const church of [model, templeModel]) {
    const body = church.children[0];
    const before = body.rotation.clone();
    const { x, y } = church.position;
    const sample = (dx, dy) => ground(x + dx, y + dy);
    church.position.z = church.fitTerrain(sample, sample(0, 0));
    const approach = body.localToWorld(new Vector3(-9.73, -0.30, 0.96));
    assert.ok(Math.abs(approach.z - ground(approach.x, approach.y)) < 0.002, 'долното стъпало е на алеята');
    assert.ok(body.rotation.equals(before), 'релефът не накланя сградата');

    const plinth = church.getObjectByName('Каменен цокъл по релефа');
    const earth = church.getObjectByName('Терен край зидовете');
    assert.ok(plinth.visible && earth.visible);
    const base = plinth.geometry.attributes.position;
    for (let i = 0; i < base.count; i += 5) {
      const z = earth.geometry.attributes.position.getZ(i / 5 * 4);
      assert.ok(base.getZ(i) <= z + 0.001, 'цокълът стига под терена по целия контур');
      assert.ok(Math.abs(base.getZ(i + 4) - 0.045) < 0.001, 'горният ръб остава при зида');
    }

    const height = church.position.z;
    assert.ok(Math.abs(church.fitTerrain((dx, dy) => sample(dx, dy) + 2, sample(0, 0) + 2) - height - 2) < 0.001);
    assert.equal(church.getObjectByName(plinth.name), plinth, 'новата плочка обновява същата мрежа');
    assert.equal(church.fitTerrain(() => 0, 0), 0);
    assert.ok(!plinth.visible && !earth.visible);
  }
  const bodyBox = new Box3().setFromObject(model.children[0], true);
  const templeBox = new Box3().setFromObject(templeModel.children[0], true);
  assert.ok(bodyBox.min.distanceTo(templeBox.min) < 0.002);
  assert.ok(bodyBox.max.distanceTo(templeBox.max) < 0.002);
});
