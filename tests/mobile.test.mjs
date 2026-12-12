// Листовете отдолу на телефон и гъстотата на пикселите на картата (web/js/mobile.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapPixelRatio, settle } from '../web/js/mobile.js';

const sizes = { peek: 300, full: 700 };

test('бавно плъзгане оставя листа при по-близката височина', () => {
  assert.equal(settle({ from: 'peek', height: 320, ...sizes }), 'peek');
  assert.equal(settle({ from: 'peek', height: 560, ...sizes }), 'full');
  assert.equal(settle({ from: 'full', height: 450, ...sizes }), 'peek');
});

test('бързо движение решава посоката', () => {
  assert.equal(settle({ from: 'peek', height: 310, velocity: 1, ...sizes }), 'full');
  assert.equal(settle({ from: 'full', height: 600, velocity: -1, ...sizes }), 'peek');
  assert.equal(settle({ from: 'peek', height: 280, velocity: -1, ...sizes }), 'close');
});

test('свит лист, свален под 60 %, се затваря', () => {
  assert.equal(settle({ from: 'peek', height: 150, ...sizes }), 'close');
  assert.equal(settle({ from: 'full', height: 150, ...sizes }), 'close');
});

test('на сензорен екран картата рисува с най-много 2 пиксела на точка', () => {
  assert.equal(mapPixelRatio(3, true), 2);
  assert.equal(mapPixelRatio(1.5, true), 1.5);
  assert.equal(mapPixelRatio(3, false), 3);
});
