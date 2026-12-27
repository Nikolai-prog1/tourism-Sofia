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

const { loadThemes, placeOf } = await import('../web/js/layers.js');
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

test('подробният модел влиза, щом е построен, и преди това записът не остава без модел', async () => {
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => null);
  const layer = themes.byId.pametnici;
  const { features } = read(`data/layers/${layer.file}`);
  for (const feature of features) assert.equal(placeOf(atlas, layer, feature).model?.kind, 'detailed', `pametnici:${feature.id}`);
  modelSet.addLayer({ ...layer, data: { features } }, atlas);
  assert.equal(modelSet.buildings().length, 0);

  const atanasov = features.find(({ id }) => id === 16);
  const ready = modelSet.prepare(layer, atanasov, atlas);
  assert.equal(modelSet.addRecord(layer, atanasov, atlas), undefined);
  assert.equal(modelSet.modelOf('pametnici:16'), null);
  await ready;
  const model = modelSet.addRecord(layer, atanasov, atlas);
  assert.ok(model);
  assert.equal(modelSet.modelOf('pametnici:16'), model);
  assert.equal(modelSet.prepare(layer, atanasov, atlas), null); // няма какво повече да се чака
  // Без контур моделът стои на маркера от `sites`, ако има такъв: Атанасов е изнесен пред стената.
  const { marker } = themes.catalog.sites.find((site) => site.features.includes('pametnici:16'));
  const [x, y] = metresFrom([23.3225, 42.6965])(marker);
  assert.deepEqual(model.position.toArray(), [x, y, 0]);
});

test('на място с храм стои само моделът на храма: втори не се строи', async () => {
  const layer = themes.byId.arhitektura;
  const { features } = read(`data/layers/${layer.file}`);
  const temples = read('data/hramove.json').features;
  const ref = atlas.refs['t:2276'], nevsky = features.find((f) => placeOf(atlas, layer, f).ref === ref);
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => assert.fail('строи се втори модел'),
    (at) => (at === ref ? temples.find(({ id }) => id === 2276) : null));
  assert.equal(modelSet.prepare(layer, nevsky, atlas), null);
  assert.equal(modelSet.addRecord(layer, nevsky, atlas), undefined);
  // Погледът на камерата е този от файла на храма.
  const { view } = await import('../web/js/buildings/nevsky.js');
  assert.deepEqual(await modelSet.viewOf(layer, nevsky, atlas), view);
});
