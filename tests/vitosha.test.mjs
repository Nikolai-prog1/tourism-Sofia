// Слоевете за Витоша: върховете, хижите и въжените линии от scripts/build_vitosha.py.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
globalThis.fetch = async (url) => ({ ok: true, json: async () => read(String(url)) });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#123456' });
globalThis.document ??= { documentElement: {} };

const { addThemeLayer, anchorOf, applyThemes, layerOfHit, loadThemes, middleOf } = await import('../web/js/layers.js');
const { createFinder } = await import('../web/js/finder.js');
const { poiCamera, poiCard } = await import('../web/js/details.js');
const themes = await loadThemes();
const { varhove, hizhi, liftove } = themes.byId;
for (const l of [varhove, hizhi, liftove]) await l.load();
const index = read('data/search.json');
const finder = createFinder({ themes, colors: { faith: {}, scan: '' }, photoOf: () => undefined, open: {} });
const card = (l, f) => poiCard(l, f, { fields: themes.catalog.fields, at: anchorOf(f) });
const fact = (c, label) => c.facts.find(([name]) => name === label)?.[1];

test('петнайсетте най-високи върха са подредени от Черни връх надолу', () => {
  const heights = varhove.data.features.map((f) => f.properties.ele);
  assert.equal(heights.length, 15);
  assert.deepEqual(heights, [...heights].sort((a, b) => b - a));
  const items = finder.layer(index, varhove);
  assert.equal(items[0].text, 'Черни връх');
  assert.equal(items[0].subtitle, '2290 м');
  assert.equal(items.length, 15);
});

test('в хижите няма хотели, почивни домове, заслони и повторени записи', () => {
  const names = hizhi.data.features.map((f) => f.properties.name);
  assert.ok(names.includes('Хижа „Алеко“'));
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.match(name, /^Хижа (на|„)/);
  for (const name of names) assert.doesNotMatch(name, /заслон|х-л|п\.д|дом |станция|\d{3}/i);
});

test('приблизителната кота на хижа е отбелязана', () => {
  const of = (approx) => hizhi.data.features.find((f) => !!f.properties.approx === approx);
  assert.match(fact(card(hizhi, of(true)), 'Надморска височина'), /^≈ \d+ м$/);
  assert.match(fact(card(hizhi, of(false)), 'Надморска височина'), /^\d+ м$/);
});

test('всяка въжена линия има вид, дължина и състояние и започва от долната станция', () => {
  for (const f of liftove.data.features) {
    const c = card(liftove, f);
    for (const label of ['Вид', 'Състояние', 'Дължина, прибл.']) assert.ok(fact(c, label), `${f.properties.name}: ${label}`);
    assert.equal(!!f.properties.closed, f.properties.status.startsWith('Не работи'));
  }
  const simeonovo = liftove.data.features[0];
  assert.deepEqual(anchorOf(simeonovo), simeonovo.geometry.coordinates[0]);
  assert.ok(anchorOf(simeonovo)[1] > simeonovo.geometry.coordinates.at(-1)[1], 'Симеоново е на север от Алеко');
});

test('знакът на линията е в средата ѝ и се отваря със същия номер', () => {
  assert.deepEqual(middleOf([[23, 42], [23, 42.01], [23, 42.04]]).map((v) => +v.toFixed(4)), [23, 42.02]);
  const sources = {}, layers = {};
  const map = {
    hasImage: () => true, getSource: (id) => sources[id], addSource: (id, s) => { sources[id] = s; },
    addLayer: (l) => { layers[l.id] = l; }, getLayer: (id) => layers[id],
    setLayoutProperty: (id, key, value) => { layers[id].layout[key] = value; },
  };
  addThemeLayer(map, liftove, { atlas: null, labelColor: '#000', halo: '#fff' });
  const { features } = sources['th-liftove'].data;
  const n = liftove.data.features.length;
  assert.deepEqual(features.slice(n).map((f) => [f.geometry.type, f.id]), liftove.data.features.map((f) => ['Point', f.id]));
  for (const id of Object.keys(layers)) assert.equal(layerOfHit(themes, { layer: { id } }) ?? liftove, liftove);
  themes.on.add('liftove');
  applyThemes(map, themes, true);
  assert.ok(Object.values(layers).every((l) => l.layout.visibility === 'visible'));
  themes.on.delete('liftove');
  applyThemes(map, themes, true);
  assert.ok(Object.values(layers).every((l) => l.layout.visibility === 'none'));
});

test('върхът се гледа отдалеч, дори когато картата е приближена', () => {
  const [f] = varhove.data.features;
  const { fly } = poiCamera({ geometry: f.geometry, at: anchorOf(f), view: varhove.view, zoom: 18, bearing: 0 });
  assert.equal(fly.zoom, varhove.view.zoom);
  assert.equal(poiCamera({ geometry: f.geometry, at: anchorOf(f), zoom: 12, bearing: 0 }).fly.zoom, 18);
});
