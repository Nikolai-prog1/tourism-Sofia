// Тестове на details.js: какво пише панелът за храм и за обект и накъде гледа картата.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { poiCamera, poiCard, templeCamera, templeCard, walkTo } from '../web/js/details.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../web/data/${path}`, import.meta.url), 'utf8'));
const catalog = read('layers.json');
const layer = (id) => ({ ...catalog.groups.flatMap((g) => g.layers).find((l) => l.id === id), data: read(`layers/${id}.geojson`) });
const feature = (l, id) => l.data.features.find((f) => f.id === id);
const labels = (rows) => rows.filter(([, dd]) => dd).map(([dt]) => dt);

const temple = {
  id: 1, faith: 'orthodox', name: 'Храм', address: 'ул. „Х“ 1', description: 'Описание', lon: 23.33, lat: 42.696,
  building: { centroid: [23.33, 42.696], area: 900, floors: 1, cadnum: '68134.100.1' },
  match: { method: 'address', distance: 12.4 },
};

test('храм: вид, век от годината, архитекти и данни от кадастъра', () => {
  const card = templeCard(temple, { built: 1250, architects: ['А', 'Б'], wikipedia: 'https://bg.wikipedia.org/x' }, 18);
  assert.equal(card.kind, 'Православен храм');
  assert.deepEqual(card.facts.slice(0, 2).map(([dt, dd]) => [dt, dd]), [['Основан', 'XIII век'], ['Височина, прибл.', '18 м']]);
  assert.deepEqual(card.facts.find(([dt]) => dt === 'Архитекти')?.[1], 'А, Б');
  assert.deepEqual(card.links, [{ href: 'https://bg.wikipedia.org/x', text: 'Статия в Уикипедия' }]);
  assert.equal(card.data.find(([dt]) => dt === 'Сградата е намерена')[1], 'по адреса, на 12,4 м от точката');
  assert.equal(card.route, walkTo([23.33, 42.696]));
  assert.equal(card.source, '');
});

test('храм: година след 1500, без модел и без сграда в кадастъра', () => {
  const card = templeCard({ ...temple, building: null }, { built: 1882 });
  assert.equal(card.facts[0][1], '1882 г.');
  assert.ok(!labels(card.facts).includes('Височина, прибл.'));
  assert.deepEqual(card.data.map(([dt, dd]) => [dt, dd]), [['Сграда', 'не е намерена в кадастъра']]);
});

test('камерата към храм: по-голяма и по-висока сграда се гледа отдалеч', () => {
  const small = templeCamera({ centroid: [0, 0], area: 100 }, 10, 30);
  const tall = templeCamera({ centroid: [0, 0], area: 100 }, 60, 30);
  assert.equal(small.bearing, 55);
  assert.equal(small.zoom, 18.6);
  assert.ok(tall.zoom < small.zoom);
  assert.equal(templeCamera({ centroid: [0, 0], area: 2500 }).zoom, 19.7 - Math.log2(50 / 14));
});

test('обект: полетата от каталога и контактите', () => {
  const l = layer('koncertni_zali'), f = feature(l, 0);
  const card = poiCard(l, f, { fields: catalog.fields, at: f.geometry.coordinates });
  assert.equal(card.kind, l.one);
  assert.equal(card.name, f.properties.name);
  assert.ok(labels(card.facts).includes(catalog.fields.district));
  assert.equal(labels(card.facts).at(-1), 'От пл. „Св. Неделя“');
  assert.ok(card.links.some(({ href }) => href.startsWith('tel:')));
  assert.ok(card.links.some(({ href }) => href.startsWith('mailto:')));
});

test('маршрут като линия: спирки, дължина и начало; без описание', () => {
  const l = layer('marshruti'), f = feature(l, 100005);
  const stops = l.data.features.filter((x) => !x.properties.line && x.properties.route_id === f.properties.route_id)
    .sort((a, b) => a.properties.n - b.properties.n);
  const card = poiCard(l, f, { stops, at: stops[0].geometry.coordinates });
  assert.equal(card.kind, 'Туристически маршрут');
  assert.equal(card.name, f.properties.route_name);
  assert.deepEqual(labels(card.facts), ['Спирки', 'Дължина по права', 'Начало']);
  assert.equal(card.facts[0][1], String(stops.length));
  assert.equal(card.description, '');
});

test('подземен обект', () => {
  const card = poiCard({ id: 'muzei', one: 'Музей' }, { properties: { name: 'М' } }, { underground: true, at: [23.32, 42.69] });
  assert.equal(card.kind, 'Подземен обект');
  assert.ok(labels(card.facts).includes('Ниво'));
});

test('камерата към обект: точка без контур прелита, контур се побира', () => {
  const point = { type: 'Point', coordinates: [23.3, 42.7] };
  const fly = poiCamera({ geometry: point, at: [23.3, 42.7], view: { bearing: 120 }, zoom: 15, bearing: 10 });
  assert.deepEqual(fly, { fly: { center: [23.3, 42.7], zoom: 18, pitch: 55, bearing: 120 } });
  assert.equal(poiCamera({ geometry: point, at: [0, 0], route: true, zoom: 19, bearing: 10 }).fly.zoom, 19);

  const footprint = { rings: [[[23.30, 42.70], [23.31, 42.70], [23.31, 42.71], [23.30, 42.70]]] };
  const fit = poiCamera({ geometry: point, footprint, at: [0, 0], view: { bearing: 200, maxZoom: 19 }, zoom: 15, bearing: 10 });
  assert.deepEqual(fit.fit, [[23.30, 42.70], [23.31, 42.71]]);
  assert.deepEqual(fit.options, { padding: 22, pitch: 55, bearing: 200, maxZoom: 19 });

  const line = { type: 'LineString', coordinates: [[23.2, 42.6], [23.4, 42.8]] };
  assert.deepEqual(poiCamera({ geometry: line, line: true, at: [0, 0], zoom: 15, bearing: 10 }).options,
    { padding: 22, pitch: 30, bearing: 10, maxZoom: 17 });
});
