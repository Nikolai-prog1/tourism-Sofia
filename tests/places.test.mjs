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

const { loadThemes } = await import('../web/js/layers.js');
const { createPlaces } = await import('../web/js/places.js');
const { metresFrom } = await import('../web/js/frame.js');
const themes = await loadThemes();
const atlas = read('data/city/manifest.json');

test('избраните обекти със снимки и спирките им остават без 3D модел', () => {
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => null);
  for (const [layerId, ids] of [
    ['koncertni_zali', [0]], ['arheologia', [1, 2, 3]],
    ['pametnici', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17]],
  ]) {
    const layer = themes.byId[layerId];
    const { features } = read(`data/layers/${layer.file}`);
    for (const id of ids) {
      modelSet.addRecord(layer, features.find((feature) => feature.id === id), atlas);
      assert.equal(modelSet.modelOf(`${layerId}:${id}`), null);
    }
  }
  const layer = themes.byId.pametnici;
  const statue = read(`data/layers/${layer.file}`).features.find((feature) => feature.id === 14);
  modelSet.addRecord(layer, statue, atlas);
  assert.ok(modelSet.modelOf('pametnici:14'));
});
