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
    stop() {},
    jumps: [],
    jumpTo(view) { this.jumps.push(view.center); },
    getContainer: () => ({ clientWidth: 1200, clientHeight: 800 }),
    getPadding: () => ({}),
    getMaxBounds: () => null,
    getCenterElevation: () => 550,
    queryTerrainElevation: () => 550,
    getCenter: () => [23.32, 42.69],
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

test('полетът изчаква картата да се покаже и се изпълнява само последният', async () => {
  const map = fakeMap();
  let show;
  const shown = new Promise((resolve) => { show = resolve; });
  // С reduced полетът е един jumpTo, който лесно се брои.
  const flight = createFlight(map, { groundAt: async () => 550 }, { reduced: () => true, shown });
  const view = (lon) => ({ center: [lon, 42.69], zoom: 17, pitch: 50, bearing: 0 });
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  flight.to(view(1), { initial: true });
  assert.deepEqual(map.jumps, [[1, 42.69]], 'началният изглед се нагласява и при скрита карта');
  flight.to(view(2));
  flight.to(view(3));
  await settle();
  assert.equal(map.jumps.length, 1, 'картата още е скрита');
  show();
  await settle();
  assert.deepEqual(map.jumps.slice(1), [[3, 42.69]]);

  flight.to(view(4));
  await settle();
  assert.equal(map.jumps.length, 3, 'след показването полетът тръгва веднага');
});

test('спрян полет не тръгва, когато картата се покаже', async () => {
  const map = fakeMap();
  let show;
  const shown = new Promise((resolve) => { show = resolve; });
  const flight = createFlight(map, { groundAt: async () => 550 }, { reduced: () => true, shown });
  flight.to({ center: [2, 42.69], zoom: 17, pitch: 50, bearing: 0 });
  flight.stop();
  show();
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(map.jumps.length, 0);
});
