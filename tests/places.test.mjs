// Тестове на невидимите обеми за клик (places.hitAreas): по един върху всяко място,
// чийто модел се вижда винаги, с височината на модела.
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
const { ALWAYS_LAYERS, createPlaces } = await import('../web/js/places.js');
const { metresFrom } = await import('../web/js/frame.js');
const themes = await loadThemes();
const atlas = read('data/city/manifest.json');
const layers = [...ALWAYS_LAYERS].map((id) => themes.byId[id]);
for (const l of layers) l.data = read(`data/layers/${l.file}`);
// Без подробните модели: всяко място получава параметричния обем от places.js.
const places = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => null);
for (const l of layers) places.addLayer(l, atlas);
const areas = places.hitAreas(layers, atlas);

test('по един обем на място, без подземните', () => {
  assert.ok(areas.length > 20);
  const refs = areas.map(({ properties: p }) => placeOf(atlas, themes.byId[p.layer], { id: p.id }).ref).filter((r) => r != null);
  assert.equal(new Set(refs).size, refs.length, 'два обема върху един контур');
  for (const { properties: p } of areas) {
    const site = themes.sites.site(`${p.layer}:${p.id}`);
    assert.ok(!site?.underground, `${p.layer}:${p.id} е подземен`);
  }
});

test('всеки обем е затворен полигон с височина', () => {
  for (const { geometry, properties: p } of areas) {
    const ring = geometry.coordinates[0];
    assert.ok(ring.length >= 4, `${p.layer}:${p.id}`);
    assert.deepEqual(ring[0], ring.at(-1), `${p.layer}:${p.id} не е затворен`);
    assert.ok(p.h > 0, `${p.layer}:${p.id} височина ${p.h}`);
  }
});

test('място с контур в кадастъра се цели по контура, ако моделът не излиза много извън него', () => {
  const l = themes.byId.arhitektura;
  const f = l.data.features.find((x) => placeOf(atlas, l, x).footprint?.rings);
  const area = areas.find(({ properties: p }) => p.layer === 'arhitektura' && p.id === f.id);
  assert.deepEqual(area.geometry.coordinates, placeOf(atlas, l, f).footprint.rings);
});

test('избраните обекти със снимки и спирките им остават без 3D модел', () => {
  const modelSet = createPlaces(themes, metresFrom([23.3225, 42.6965]), () => null);
  for (const [layerId, ids] of [
    ['koncertni_zali', [0]], ['arheologia', [1, 2, 3]], ['marshruti', [39, 43, 46]],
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
