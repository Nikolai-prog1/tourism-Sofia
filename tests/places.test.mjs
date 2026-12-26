// Тестове на places.js: кои записи получават 3D модел.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register('./support/three-hooks.mjs', import.meta.url);
const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
globalThis.fetch = async (url) => ({ ok: true, json: async () => read(String(url)) });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#123456' });
// Надписът на Народния театър се рисува на платно; в Node то е заглушка.
const noop = new Proxy(function () {}, {
  get: (_, name) => (name === 'measureText' ? () => ({ width: 10 }) : noop), apply: () => noop, set: () => true,
});
globalThis.document ??= { documentElement: {}, createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => noop }) };

const THREE = await import('three');
const { loadThemes } = await import('../web/js/layers.js');
const { createPlaces } = await import('../web/js/places.js');
const { metresFrom } = await import('../web/js/frame.js');
const themes = await loadThemes();
const atlas = read('data/city/manifest.json');

test('избраните обекти със снимки остават без 3D модел', () => {
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => null);
  for (const [layerId, ids] of [
    ['arheologia', [1, 2, 3]],
  ]) {
    const layer = themes.byId[layerId];
    const { features } = read(`data/layers/${layer.file}`);
    for (const id of ids) {
      modelSet.addRecord(layer, features.find((feature) => feature.id === id), atlas);
      assert.equal(modelSet.modelOf(`${layerId}:${id}`), null);
    }
  }
});

test('паметникът влиза, щом скулптурата му е готова, и преди това не остава записан', () => {
  let ready = false;
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => ready && new THREE.Group());
  const layer = themes.byId.pametnici;
  const { features } = read(`data/layers/${layer.file}`);
  modelSet.addLayer({ ...layer, data: { features } }, atlas);
  assert.equal(modelSet.buildings().length, 0);
  ready = true;
  for (const feature of features) {
    assert.ok(modelSet.addRecord(layer, feature, atlas), `pametnici:${feature.id}`);
    assert.ok(modelSet.modelOf(`pametnici:${feature.id}`));
  }
  // Без контур моделът стои на маркера от `sites`, ако има такъв: Атанасов е изнесен пред стената.
  const { marker } = themes.catalog.sites.find((site) => site.features.includes('pametnici:16'));
  const [x, y] = metresFrom([23.3225, 42.6965])(marker);
  assert.deepEqual(modelSet.modelOf('pametnici:16').position.toArray(), [x, y, 0]);
});
