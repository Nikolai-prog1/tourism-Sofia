// Кои плочки на града се зареждат, къде стъпват и кога се крият (web/js/city/layer.js с истинската нишка).
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const web = new URL('../web/', import.meta.url);

// Нишката върви в същия процес: съобщенията минават през същите onmessage и postMessage.
const threads = new Set();
globalThis.self = { postMessage: (data) => threads.forEach((thread) => thread.onmessage({ data })) };
await import('../web/js/city/city-worker.js');
globalThis.Worker = class {
  constructor() { threads.add(this); }
  postMessage(data) { queueMicrotask(() => self.onmessage({ data })); }
};
globalThis.document = { baseURI: web.href };
// Изчакването до следващия опит за паднала плочка не задържа края на теста.
const wait = globalThis.setTimeout;
globalThis.setTimeout = (run, ms, ...args) => {
  const timer = wait(run, ms, ...args);
  return ms < 10000 ? timer : timer.unref();
};
let broken = false;
globalThis.fetch = async (url) => {
  const { pathname, href } = new URL(url, web);
  if (broken && pathname.endsWith('.bin')) return new Response(null, { status: 503 });
  return new Response(await readFile(new URL(href)));
};
const { createCity } = await import('../web/js/city/layer.js');
const { cityMaterial } = await import('../web/js/city/shader.js');

const ORIGIN = [23.3225, 42.6965];
const origin = {
  x: (ORIGIN[0] + 180) / 360, y: (1 - Math.asinh(Math.tan(ORIGIN[1] * Math.PI / 180)) / Math.PI) / 2,
  meterInMercatorCoordinateUnits: () => 1 / (40075016.686 * Math.cos(ORIGIN[1] * Math.PI / 180)),
};
const WIDTH = 1200, GROUND = 550;

function setup(options) {
  threads.clear();
  const terrain = { arrivals: 1, height: GROUND, heightNow() { return this.height; } };
  const city = createCity({ map: { triggerRepaint() {} }, origin, terrain, still: true, ...options });
  let now = 0;
  const camera = new THREE.PerspectiveCamera(37, 1.5, 1, 20000);
  camera.up.set(0, 1, 0);
  return {
    city, terrain, width: WIDTH,
    frame() { return city.update({ matrix: this.matrix, width: this.width, metresPerPixel: this.metres, now: now += 16 }); },
    /** Гледа отвесно към точката; един пиксел в средата е metres метра. */
    look(x, y, metres) {
      this.metres = metres;
      const height = metres * WIDTH / 1.5 / 2 / Math.tan(37 * Math.PI / 360);
      camera.position.set(x, y, GROUND + height);
      camera.lookAt(x, y, GROUND);
      camera.updateMatrixWorld();
      this.matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
    },
    async settle() {
      for (let i = 0; i < 400; i++) {
        this.frame();
        await new Promise((resolve) => setTimeout(resolve, 2));
        if (i > 3 && city.settled()) { this.frame(); return; }
      }
      throw new Error('Градът не се зареди');
    },
  };
}
const seen = (city) => city.group.children.filter((tile) => tile.visible);
const meshes = (city) => seen(city).flatMap((tile) => tile.children);
const details = (city) => meshes(city).filter((mesh) => mesh.name === 'details');
/** Шейдърът на материала, както го получава three.js, и униформите на плочката. */
function shaderOf(material, { vertexShader, fragmentShader } = THREE.ShaderLib.lambert) {
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
}
const stateOf = (tile) => shaderOf(tile.children[0].material).uniforms.uState.value.image.data;

test('зареждат се само плочките в изгледа и сградите стъпват на релефа', async () => {
  const view = setup();
  await view.city.open();
  view.look(0, 0, 0.5);
  assert.deepEqual(view.frame(), { built: false, shaded: false }, 'докато е скрит, градът не тегли нищо');
  view.city.show(true);
  await view.settle();
  const near = seen(view.city).length;
  assert.ok(near >= 1 && near <= 6, `${near} плочки`);
  for (const tile of seen(view.city)) assert.equal(stateOf(tile)[0], GROUND);

  view.terrain.height = 600;
  view.terrain.arrivals++;
  for (let i = 0; i < 10; i++) view.frame(); // наместването е по няколко милисекунди на кадър
  for (const tile of seen(view.city)) assert.equal(stateOf(tile)[0], 600, 'новата плочка на релефа мести и сградите');
  const { center } = meshes(view.city)[0].geometry.boundingSphere;
  assert.ok(center.z > 600 && center.z < 640);
});

test('на тесен телефон градът стига толкова далеч, колкото на iPhone 15', async () => {
  const tiles = async (width, metres) => {
    const view = setup({ light: true });
    view.width = width;
    await view.city.open();
    view.city.show(true);
    view.look(0, 0, metres);
    await view.settle();
    return seen(view.city).length;
  };
  const wanted = await tiles(393, 1.17);
  assert.ok(wanted > 0);
  assert.equal(await tiles(320, 1.17), wanted);
  assert.equal(await tiles(320, 1.4), 0, 'и там има край');
});

test('детайлите идват отблизо и си отиват отдалеч', async () => {
  const view = setup();
  await view.city.open();
  view.city.show(true);
  view.look(0, 0, 1.6);
  await view.settle();
  assert.equal(details(view.city).length, 0);
  view.look(0, 0, 0.3);
  await view.settle();
  const fine = details(view.city);
  assert.ok(fine.length > 2 && fine.every((mesh) => mesh.visible && mesh.castShadow), `${fine.length} квадрата с детайли`);
  assert.ok(fine.every((mesh) => !mesh.material.defines?.CITY_DETAIL), 'съвсем близките не се разреждат');
  view.look(0, 0, 1.6);
  view.frame();
  assert.ok(details(view.city).every((mesh) => !mesh.visible && !mesh.castShadow));
  assert.equal(view.city.settled(), true);
});

test('под подробния модел обикновената сграда се скрива и не пречи на посочването', async () => {
  const atlas = JSON.parse(await readFile(new URL('data/city/manifest.json', web), 'utf8'));
  const [id, { at }] = Object.entries(atlas.footprints).find(([, { partPoints }]) => partPoints);
  const x = (at[0] - ORIGIN[0]) * 81900, y = (at[1] - ORIGIN[1]) * 111300;
  const view = setup();
  await view.city.open();
  view.city.show(true);
  view.look(x, y, 0.3);
  await view.settle();
  const hiddenNow = () => seen(view.city).reduce((sum, tile) => {
    const state = stateOf(tile);
    let zeros = 0;
    for (let i = 0; i < state.length; i += 4) if (state[i] && !state[i + 1]) zeros++;
    return sum + zeros;
  }, 0);
  const all = view.city.plain().length, before = hiddenNow();
  view.city.omit([Number(id)]);
  const gone = all - view.city.plain().length;
  assert.ok(gone >= 6, `скрити са ${gone} части`);
  assert.equal(hiddenNow() - before, gone);
  view.city.omit([]);
  assert.equal(view.city.plain().length, all);
});

test('отдалечените плочки и детайли се освобождават, а загубеният контекст зарежда всичко наново', async () => {
  const view = setup({ light: true });
  await view.city.open();
  view.city.show(true);
  for (let i = 0; i < 12; i++) {
    view.look(-4000 + 700 * i, 0, 1.4);
    await view.settle();
  }
  const tiles = view.city.group.children.length;
  assert.ok(tiles > 20 && tiles <= 40, `${tiles} плочки в паметта`);
  for (let i = 0; i < 6; i++) {
    view.look(-1500 + 500 * i, 0, 0.4);
    await view.settle();
    for (let k = 0; k < 70; k++) view.frame(); // над секунда
  }
  const fine = view.city.group.children.flatMap((tile) => tile.children).filter((mesh) => mesh.name === 'details').length;
  assert.ok(fine > 6 && fine <= 24, `${fine} квадрата с детайли в паметта`);
  // Близките плочки встрани от изгледа още хвърлят сенки в него, но plain() брои само видимите сгради.
  const inView = view.city.plain().length;
  assert.ok(inView > 100, `${inView} сгради в изгледа`);
  view.city.reset();
  assert.equal(view.city.group.children.length, 0);
  await view.settle();
  assert.equal(view.city.plain().length, inView);
});

test('шейдърът на града се закача за местата си в three.js', () => {
  const { material, depth } = cityMaterial({}, {});
  const { vertexShader, fragmentShader } = shaderOf(material);
  assert.match(vertexShader, /vec3 transformed = cityPosition\(vPlace\.w\)/);
  assert.doesNotMatch(vertexShader + fragmentShader, /\bflat\b/, 'в Chrome на Windows flat е три пъти по-бавен');
  for (const part of ['glass', 'uHazeAt.z', 'cFloors']) assert.ok(fragmentShader.includes(part), part);
  for (const text of ['#include <color_fragment>', '#include <begin_vertex>']) assert.ok(!(vertexShader + fragmentShader).includes(text), text);
  assert.match(shaderOf(depth, THREE.ShaderLib.depth).vertexShader, /vec3 transformed = cityPosition\(mpp\)/);
});

test('липсваща плочка не спира картата и се иска отново по-късно', async (t) => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const view = setup();
  await view.city.open();
  view.city.show(true);
  view.look(0, 0, 0.5);
  broken = true;
  await view.settle();
  broken = false;
  assert.ok(warnings.mock.callCount() > 0);
  assert.equal(view.city.group.children.length, 0);
  assert.deepEqual(view.city.plain(), []);
  await view.settle();
  assert.equal(view.city.group.children.length, 0, 'не веднага');
  for (let k = 0; k < 640; k++) view.frame(); // над 10 секунди
  await view.settle();
  assert.ok(view.city.plain().length > 100);
});

test('ако нишката не тръгне, опитва още една, а после остават сивите сгради', async (t) => {
  const real = globalThis.Worker;
  t.after(() => { globalThis.Worker = real; });
  let started = 0, good = Infinity;
  globalThis.Worker = class extends real {
    constructor(...args) { super(...args); this.number = ++started; }
    terminate() {}
    postMessage(message) {
      if (this.number >= good) super.postMessage(message);
      else queueMicrotask(() => this.onerror({ message: 'файлът не дойде', preventDefault() {} }));
    }
  };
  await assert.rejects(setup().city.open(), /файлът не дойде/);
  assert.equal(started, 2);
  good = 4;
  await setup().city.open();
  assert.equal(started, 4);
});
