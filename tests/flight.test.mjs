// Тестове на web/js/flight.js: височината на центъра на камерата след движение.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlight } from '../web/js/flight.js';

// Само частите от MapLibre, които createFlight пипа при създаване и в края на движение.
function fakeMap({ clamped = true } = {}) {
  const listeners = {};
  return {
    _elevationFreeze: false,
    clamped,
    easing: false,
    finalized: 0,
    on(name, listener) { (listeners[name] ??= []).push(listener); },
    off() {},
    fire(name, event = {}) { for (const listener of listeners[name] ?? []) listener(event); },
    isEasing() { return this.easing; },
    getCenterClampedToGround() { return this.clamped; },
    setCenterClampedToGround(value) { this.clamped = value; },
    _finalizeElevation() { this.finalized++; this._elevationFreeze = false; },
  };
}

test('след инерцията на плъзгането центърът отново следва релефа', () => {
  const map = fakeMap();
  createFlight(map, {}, { reduced: () => false });
  // Инерцията е easeTo без freezeElevation: MapLibre оставя височината замразена.
  map._elevationFreeze = true;
  map.fire('moveend');
  assert.equal(map.finalized, 1);
  assert.equal(map._elevationFreeze, false);

  map.fire('moveend');
  assert.equal(map.finalized, 1, 'незамразената височина не се пипа');
});

test('полетът и следващото движение сами водят височината', () => {
  const map = fakeMap({ clamped: false });
  createFlight(map, {}, { reduced: () => false });
  map._elevationFreeze = true;
  map.fire('moveend');
  assert.equal(map.finalized, 0, 'по време на полет центърът не е прилепен към земята');

  map.clamped = true;
  map.easing = true;
  map.fire('moveend');
  assert.equal(map.finalized, 0, 'започнато е ново движение');
});

test('плъзгане по време на полет прилепя центъра към земята', () => {
  const map = fakeMap({ clamped: false });
  createFlight(map, {}, { reduced: () => false });
  map.fire('movestart', {});
  assert.equal(map.clamped, false, 'движението на самия полет не е от потребителя');
  map.fire('movestart', { originalEvent: {} });
  assert.equal(map.clamped, true);
});
