// Олекотяването за телефон (web/js/phone.js, sun.js): редът на плоските слоеве, резолюцията и сенките.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { drapedMoves, lightPool, lowerRatio, phone } from '../web/js/phone.js';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const { createSun } = await import('../web/js/sun.js');

const DRAPED = ['background', 'fill', 'line', 'hillshade'];
const layer = (id, type, visible = true) => ({ id, type, visible });

/** Прилага преместванията както map.moveLayer и връща новия ред. */
function applied(layers) {
  const order = [...layers];
  for (const [id, before] of drapedMoves(order)) {
    const [moved] = order.splice(order.findIndex((l) => l.id === id), 1);
    order.splice(order.findIndex((l) => l.id === before), 0, moved);
  }
  return order;
}
const ids = (layers) => layers.map(({ id }) => id);

test('плоските слоеве стават една група и всички пазят реда си', () => {
  const order = applied([
    layer('background', 'background'), layer('road', 'line'), layer('arrow', 'symbol'), layer('bridge', 'line'),
    layer('label', 'symbol'), layer('tram', 'line'), layer('context', 'fill-extrusion'),
    layer('temple-hit', 'fill', false), layer('temples-outline', 'line'), layer('models-3d', 'custom'),
    layer('th-selected-line', 'line'), layer('th-selected-pt', 'circle'),
  ]);
  assert.deepEqual(ids(order), ['background', 'road', 'bridge', 'tram', 'temples-outline', 'th-selected-line',
    'arrow', 'label', 'context', 'temple-hit', 'models-3d', 'th-selected-pt']);
  assert.deepEqual(drapedMoves(order), [], 'подреденият стил не се пипа повече');
});

test('слой, включен по-късно, застава под контура на избраното', () => {
  const order = applied([
    layer('road', 'line'), layer('temples-outline', 'line'), layer('label', 'symbol'),
    layer('park', 'fill'), layer('park-relief', 'fill-extrusion'), layer('hidden', 'line', false),
  ]);
  assert.deepEqual(ids(order), ['road', 'park', 'temples-outline', 'label', 'park-relief', 'hidden']);
  const shown = order.filter((l) => l.visible);
  const flags = shown.map((l) => DRAPED.includes(l.type));
  assert.equal(flags.lastIndexOf(true) + 1, flags.filter(Boolean).length);
});

test('резолюцията пада само когато бави видеокартата', () => {
  const frames = (ms) => Array(60).fill(ms);
  assert.equal(lowerRatio(2, frames(16.7), frames(8)), null);
  assert.equal(lowerRatio(2, frames(50), frames(9)), 1.5);
  assert.equal(lowerRatio(1.5, frames(50), frames(9)), null, 'под 1,5 не слиза');
  assert.equal(lowerRatio(2, frames(34), frames(22)), null, 'бави процесорът');
  assert.equal(lowerRatio(2, Array(10).fill(80), Array(10).fill(5)), null, 'твърде малко кадри');
});

test('извън браузър и на компютър олекотяването е изключено', () => {
  assert.equal(phone, false);
});

function shadows(quality) {
  const renderer = { shadowMap: {} };
  const light = new THREE.DirectionalLight();
  light.position.set(-0.72, -0.26, 0.64);
  const sun = createSun(new THREE.Scene(), renderer, light, { quality });
  let now = 0;
  const draws = (center, zoom = 17, wait = 1000) => {
    renderer.shadowMap.needsUpdate = false;
    now += wait;
    const waits = sun.update({ center, ground: 500, zoom, metresPerPixel: 0.44, width: 412, height: 915, now });
    const drawn = Boolean(renderer.shadowMap.autoUpdate || renderer.shadowMap.needsUpdate);
    return waits ? 'чака' : drawn;
  };
  return { sun, draws };
}

for (const quality of ['low', 'high']) test(`сенките се рисуват при промяна, а не във всеки кадър (${quality})`, () => {
  const { sun, draws } = shadows(quality);
  assert.equal(draws([0, 0]), true);
  assert.equal(draws([0, 0]), false);
  assert.equal(draws([40, 20]), false, 'изгледът още е в нарисуваното');
  assert.equal(draws([400, 0]), true, 'изгледът излезе от него');
  sun.refresh();
  assert.equal(draws([400, 0]), true, 'нов модел');
  sun.refresh();
  assert.equal(draws([400, 0], 17, 16), 'чака', 'докато сградите растат, не във всеки кадър');
  assert.equal(draws([400, 0], 17, 120), true, 'последната промяна не се губи');
  assert.equal(draws([400, 0], 17, 16), false);
  assert.equal(draws([400, 0], 14), true, 'под прага картата на сенките се изчиства веднъж');
  assert.equal(draws([400, 0], 14), false);
  assert.equal(draws([400, 0], 17), true);
});

test('текстурите за земята са с общ буфер за дълбочина', () => {
  let made = 0;
  class Context { createRenderbuffer(...size) { return { number: ++made, size }; } }
  class Pool {
    constructor() { Object.assign(this, { _context: new Context(), _tileSize: 2048, _objects: [] }); }
    _createObject(id) { return { id, depth: this._context.createRenderbuffer('формат', this._tileSize, this._tileSize) }; }
  }
  const pool = new Pool(), map = { painter: { renderToTexture: { pool } } };
  lightPool(map);
  lightPool(map); // втори път нищо не се сменя
  const [a, b] = [pool._createObject(0), pool._createObject(1)];
  assert.equal(a.depth, b.depth);
  assert.deepEqual(a.depth.size, ['формат', 1536, 1536]);
  assert.notEqual(pool._context.createRenderbuffer(), a.depth, 'останалите буфери са си отделни');
  assert.doesNotThrow(() => lightPool({ painter: {} }));
});

test('методите на MapLibre, които lightPool замества, съществуват', () => {
  const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');
  for (const name of ['_createObject(', 'createRenderbuffer(']) assert.ok(library.includes(name), name);
});
