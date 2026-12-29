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

// Карта за истински полет: записва какво е поискано от flyTo и easeTo.
function flyingMap({ context = { minzoom: 14 }, visibility = 'visible' } = {}) {
  const map = fakeMap();
  const at = [23.32, 42.69];
  return Object.assign(map, {
    calls: [],
    getCenter: () => ({ lat: at[1], toArray: () => at }),
    getZoom: () => 18,
    getPitch: () => 55,
    getBearing: () => 0,
    getLayer: (id) => (id === 'context' && context) || undefined,
    getLayoutProperty: () => visibility,
    flyTo(options) { this.calls.push(['flyTo', options]); },
    easeTo(options) { this.calls.push(['easeTo', options]); },
  });
}
const toward = (km) => ({ center: [23.32 + km / 81.8, 42.69], zoom: 18, pitch: 55, bearing: 0 });

test('дългият полет не се отдалечава под мащаба на градските сгради', () => {
  for (const km of [5, 12, 25]) {
    const map = flyingMap();
    createFlight(map, { groundAt: () => new Promise(() => {}) }, { reduced: () => false }).to(toward(km));
    const [[method, options]] = map.calls;
    assert.equal(method, 'flyTo');
    assert.ok(options.minZoom >= 14.3, `${km} км: ${options.minZoom}`);
  }
});

test('полет, който и без това остава над градските сгради, е обикновен', () => {
  const cases = [
    [flyingMap(), 2.5],
    [flyingMap({ context: null }), 12],
    [flyingMap({ visibility: 'none' }), 12],
  ];
  for (const [map, km] of cases) {
    createFlight(map, { groundAt: () => new Promise(() => {}) }, { reduced: () => false }).to(toward(km));
    assert.equal(map.calls[0][1].minZoom, undefined, `${km} км`);
  }
});

test('прекъснат от загубена графика полет свършва на мястото си, на земята', () => {
  const map = flyingMap(), target = toward(5);
  const flight = createFlight(map, { groundAt: () => new Promise(() => {}) }, { reduced: () => false });
  const lose = () => {
    map.fire('webglcontextlost');
    map.fire('moveend'); // MapLibre спира движението, докато връща картата
    map.fire('webglcontextrestored');
  };
  flight.to(target);
  assert.equal(map.clamped, false);
  lose();
  assert.deepEqual(map.jumps, [target.center]);
  assert.equal(map.clamped, true, 'иначе камерата остава под земята');
  lose();
  assert.equal(map.jumps.length, 1, 'без полет няма какво да се довършва');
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

test('при намалено движение камерата не чака липсващ релеф', () => {
  const map = fakeMap();
  const flight = createFlight(map, { groundAt: () => new Promise(() => {}) }, { reduced: () => true });
  flight.to({ center: [23.27, 42.64], zoom: 17, pitch: 50, bearing: 0 });
  assert.deepEqual(map.jumps, [[23.27, 42.64]]);
});
