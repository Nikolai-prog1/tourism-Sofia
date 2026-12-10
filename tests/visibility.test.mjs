// Тестове на visibility.js: кои 3D модели се виждат.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleModels } from '../web/js/visibility.js';

const entry = (key, extra = {}) => ({ key, layer: key.split(':')[0], always: false, ...extra });
const base = {
  show: true, zoom: 17, minZoom: 15.5, themesOn: new Set(), route: '', selected: '', featured: '',
  temples: [], scans: [], buildings: [],
};
const run = (state) => visibleModels({ ...base, ...state });

test('винаги видимите сгради се показват и заемат контура си', () => {
  const r = run({ buildings: [{ key: 'ref:5', ref: 5, entries: [entry('arhitektura:6', { always: true })] }] });
  assert.deepEqual([...r.shown], ['ref:5']);
  assert.deepEqual([...r.occupied], [5]);
});

test('храмът има предимство пред сграда в същия контур', () => {
  const r = run({
    temples: [{ key: 'temple:2679', ref: 29, on: true }],
    buildings: [{ key: 'ref:29', ref: 29, entries: [entry('arhitektura:0', { always: true })] }],
  });
  assert.deepEqual([...r.shown], ['temple:2679']);
});

test('заредено сканиране заема контура и скрива модела на слоя', () => {
  const r = run({
    scans: [{ ref: 7 }],
    buildings: [{ key: 'ref:7', ref: 7, entries: [entry('arhitektura:1', { always: true })] }],
  });
  assert.equal(r.shown.size, 0);
  assert.ok(r.occupied.has(7));
});

test('изключените храмове не заемат контура', () => {
  const r = run({
    temples: [{ key: 'temple:1', ref: 3, on: false }],
    buildings: [{ key: 'ref:3', ref: 3, entries: [entry('arhitektura:9', { always: true })] }],
  });
  assert.deepEqual([...r.shown], ['ref:3']);
});

test('слой се вижда при приближаване, ако е включен', () => {
  const buildings = [{ key: 'ref:1', ref: 1, entries: [entry('muzei:4')] }];
  assert.equal(run({ buildings }).shown.size, 0, 'слоят е изключен');
  assert.equal(run({ buildings, themesOn: new Set(['muzei']), zoom: 14 }).shown.size, 0, 'отдалечено');
  assert.equal(run({ buildings, themesOn: new Set(['muzei']) }).shown.size, 1);
});

test('избраният запис и акцентът се виждат и отдалечено', () => {
  const buildings = [{ key: 'ref:1', ref: 1, entries: [entry('teatri:1')] }];
  assert.equal(run({ buildings, zoom: 12, selected: 'teatri:1' }).shown.size, 1);
  assert.equal(run({ buildings, zoom: 12, featured: 'teatri:1' }).shown.size, 1);
});

test('спирка от друг маршрут не се вижда', () => {
  const buildings = [{ key: 'ref:1', ref: 1, entries: [entry('marshruti:3', { route: 'А' })] }];
  const on = { buildings, themesOn: new Set(['marshruti']) };
  assert.equal(run({ ...on, route: 'Б' }).shown.size, 0);
  assert.equal(run({ ...on, route: 'А' }).shown.size, 1);
  assert.equal(run({ ...on, route: '' }).shown.size, 1);
});

test('без слоя „3D модели“ нищо не се вижда, но сканиранията пак заемат контура', () => {
  const r = run({
    show: false, scans: [{ ref: 2 }],
    temples: [{ key: 'temple:1', ref: 3, on: true }],
    buildings: [{ key: 'ref:4', ref: 4, entries: [entry('arhitektura:6', { always: true })] }],
  });
  assert.equal(r.shown.size, 0);
  assert.deepEqual([...r.occupied], [2]);
});

test('сграда без контур не заема нищо', () => {
  const r = run({ buildings: [{ key: 'manastiri:3', ref: undefined, entries: [entry('manastiri:3', { always: true })] }] });
  assert.deepEqual([...r.shown], ['manastiri:3']);
  assert.equal(r.occupied.size, 0);
});
