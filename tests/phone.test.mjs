// Олекотяването за телефон (web/js/phone.js, sun.js): редът на плоските слоеве, резолюцията и сенките.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { drapedMoves, enoughRatio, light, lightPool, lightView, phone, ratioSteps, slowGraphics, weakGraphics } from '../web/js/phone.js';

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

const frames = (ms, count = 60) => Array(count).fill(ms);

test('бавна е видеокартата, а не процесорът', () => {
  assert.equal(slowGraphics(frames(16.7), frames(8)), false);
  assert.equal(slowGraphics(frames(50), frames(9)), true);
  assert.equal(slowGraphics(frames(34), frames(22)), false, 'бави процесорът');
  assert.equal(slowGraphics(frames(80, 10), frames(5, 10)), false, 'твърде малко кадри');
  assert.equal(slowGraphics(frames(200, 12), frames(9, 12)), true, 'при 5 кадъра в секунда стигат две секунди');
});

test('резолюцията слиза по стъпки, докато помага', () => {
  const next = ratioSteps([2, 1.5, 1]);
  assert.equal(next(2, frames(16.7), frames(8)), null, 'смогва');
  assert.equal(next(2, frames(80), frames(9)), 1.5);
  assert.equal(next(1.5, frames(50), frames(9)), 1);
  assert.equal(next(1, frames(33), frames(9)), null, 'по-ниско не слиза');
  const phoneSteps = ratioSteps([2, 1.5]);
  assert.equal(phoneSteps(2, frames(50), frames(9)), 1.5);
  assert.equal(phoneSteps(1.5, frames(30), frames(9)), null, 'под 1,5 не слиза');
});

test('ако по-ниската резолюция не помага, се връща предишната и не се опитва пак', () => {
  const next = ratioSteps([2, 1.5]); // телефон в режим за пестене на батерията: 30 кадъра в секунда
  assert.equal(next(2, frames(33.3), frames(6)), 1.5);
  assert.equal(next(1.5, frames(16.7, 5), frames(6, 5)), null, 'чака достатъчно кадри');
  assert.equal(next(1.5, frames(33.3), frames(6)), 2);
  assert.equal(next(2, frames(33.3), frames(6)), null);
});

test('лек режим имат вградените и старите видеокарти', () => {
  const names = {
    true: ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel(R) HD Graphics 400, or similar',
      'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon(TM) Vega 8 Graphics',
      'ANGLE (NVIDIA, NVIDIA GeForce GT 710 (0x0000128B) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce MX250', 'NVIDIA GeForce 940M',
      'Mali-G52', 'Adreno (TM) 618', 'ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11)', 'llvmpipe (LLVM 15.0.7)'],
    false: ['ANGLE (AMD, Radeon RX 580 Series (0x000067DF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11)',
      'ANGLE (AMD, Radeon R9 200 Series Direct3D11 vs_5_0 ps_5_0), or similar', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB Direct3D11)',
      'NVIDIA GeForce RTX 3060 Laptop GPU', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11)', 'Apple GPU', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1)', ''],
  };
  for (const [weak, list] of Object.entries(names)) for (const name of list) assert.equal(String(weakGraphics(name)), weak, name);
});

test('на слаба видеокарта голям екран с висока плътност се рисува с около 2,5 млн. пиксела', () => {
  assert.equal(enoughRatio(2560 * 1440), 1);
  assert.ok(enoughRatio(1920 * 1080) > 1 && enoughRatio(1920 * 1080) < 1.2);
  assert.ok(enoughRatio(1366 * 768) > 1.5);
});

test('телефон с малко памет започва в пестелив режим, а останалите не', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const saving = async (gigabytes, mobile = true) => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { deviceMemory: gigabytes, userAgentData: { mobile } } });
    return (await import(`../web/js/phone.js?${gigabytes}-${mobile}`)).saving;
  };
  try {
    assert.deepEqual([await saving(1), await saving(2), await saving(4), await saving(undefined)], [true, true, false, false]);
    assert.equal(await saving(2, false), false, 'компютър с бърза видеокарта не се пипа');
  } finally {
    Object.defineProperty(globalThis, 'navigator', before);
  }
});

test('извън браузър и на компютър олекотяването е изключено', () => {
  assert.equal(phone, false);
  assert.equal(light, false);
  assert.deepEqual(lightView(), {});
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
