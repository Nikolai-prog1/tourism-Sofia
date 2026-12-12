// Тестове на finder.js: кои обекти влизат в списъците и търсенето, с какъв надпис и в какъв ред.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// layers.js чете каталога с fetch и цветовете от CSS; в Node и двете са от диска / празни.
const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
globalThis.fetch = async (url) => ({ ok: true, json: async () => read(String(url)) });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#123456' });
globalThis.document ??= { documentElement: {} };

const { loadThemes, norm } = await import('../web/js/layers.js');
const { createFinder, placesLabel, within } = await import('../web/js/finder.js');
const themes = await loadThemes();
const index = read('data/search.json');
const opened = [];
const finder = createFinder({
  themes,
  colors: { faith: { orthodox: 'o', catholic: 'c', islam: 'i', jewish: 'j' }, scan: 's' },
  photoOf: (key) => (key === 't:2276' ? 'photo.jpg' : undefined),
  open: { temple: (id) => opened.push(['t', id]), scan: (id) => opened.push(['s', id]), poi: (l, f) => opened.push([l.id, f.id]) },
});

test('храмовете на едно вероизповедание са по азбучен ред, с цвят и снимка', () => {
  const items = finder.temples(index, 'orthodox');
  assert.ok(items.length > 10);
  const names = items.map((it) => it.text);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'bg')));
  const nevski = items.find((it) => it.key === 't:2276');
  assert.equal(nevski.photo, 'photo.jpg');
  assert.equal(nevski.color, 'o');
  nevski.pick();
  assert.deepEqual(opened.at(-1), ['t', 2276]);
});

test('спирките на маршрут: по маршрут и номер, с надпис „Спирка N · маршрут“', () => {
  const l = themes.byId.marshruti;
  const items = finder.layer(index, l);
  const item = items.find((it) => it.subtitle.startsWith('Спирка'));
  const f = index.layers.marshruti.find((x) => `marshruti:${x.id}` === item.key);
  assert.equal(item.subtitle, `Спирка ${f.properties.n} · ${f.properties.route_name}`);
  themes.route = f.properties.route_name;
  const one = finder.layer(index, l);
  themes.route = '';
  assert.ok(one.length < items.length);
  const numbers = one.map((it) => index.layers.marshruti.find((x) => `marshruti:${x.id}` === it.key).properties.n);
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
});

test('подземен обект се надписва така', () => {
  const site = themes.catalog.sites.find((s) => s.underground);
  const [layerId, id] = site.features[0].split(':');
  const f = index.layers[layerId].find((x) => String(x.id) === id);
  assert.equal(finder.poi(themes.byId[layerId], f).subtitle, 'Подземен обект');
});

test('статуята на София е първа в списъка и в резултатите за паметници', () => {
  const layer = themes.byId.pametnici;
  assert.equal(finder.layer(index, layer)[0].key, 'pametnici:14');
  const section = finder.sections(index, norm(layer.title)).find((s) => s.layer === layer);
  assert.equal(section.items[0].key, 'pametnici:14');
});

test('търсенето: само групи с намерено, храмовете първи', () => {
  const sections = finder.sections(index, norm('Боян'));
  assert.ok(sections.length > 0);
  assert.ok(sections.every((s) => s.items.length));
  assert.ok(sections.some((s) => s.items.some((it) => it.key === 't:1311')), 'Боянската църква');
  assert.equal(sections[0].icon, 'orthodox');
  assert.deepEqual(finder.sections(index, norm('zzzz')), []);
});

test('търсенето намира и по слой, и по 3D сканиране', () => {
  assert.ok(finder.sections(index, norm('3d сканиране')).some((s) => s.icon === 'scan'));
  const museums = finder.sections(index, norm(themes.byId.muzei.title)).find((s) => s.layer?.id === 'muzei');
  assert.equal(museums.items.length, index.layers.muzei.length);
});

test('въведението: темата и търсенето се пресичат в един списък', () => {
  const group = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  const hits = [{ key: 'c' }, { key: 'x' }, { key: 'a' }];
  assert.deepEqual(within(group, hits).map((it) => it.key), ['c', 'a']);
  assert.equal(within(group, null), group);
  assert.equal(within(null, hits), hits);
  assert.deepEqual(within(null, null), []);
});

test('въведението: броят на местата над списъка', () => {
  assert.equal(placesLabel(0), 'Няма такива места.');
  assert.equal(placesLabel(1), '1 място');
  assert.equal(placesLabel(12), '12 места');
});
