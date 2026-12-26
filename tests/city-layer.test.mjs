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
    city, terrain,
    frame() { return city.update({ matrix: this.matrix, width: WIDTH, now: now += 16 }); },
    /** Гледа отвесно към точката; един пиксел в средата е metres метра. */
    look(x, y, metres) {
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
  assert.equal(view.frame(), false, 'докато е скрит, градът не тегли нищо');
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

test('детайлите идват отблизо и си отиват отдалеч', async () => {
  const view = setup();
  await view.city.open();
  view.city.show(true);
  view.look(0, 0, 1.6);
  await view.settle();
  const base = meshes(view.city).length;
  view.look(0, 0, 0.3);
  await view.settle();
  const fine = meshes(view.city).filter((mesh) => mesh.material !== mesh.parent.children[0].material && mesh.visible);
  assert.ok(fine.length > 2, `${fine.length} квадрата с детайли`);
  view.look(0, 0, 1.6);
  view.frame();
  assert.equal(meshes(view.city).length, base, 'геометрията им е освободена');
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

test('отдалечените плочки се освобождават, а загубеният контекст зарежда всичко наново', async () => {
  const view = setup({ phone: true });
  await view.city.open();
  view.city.show(true);
  for (let i = 0; i < 12; i++) {
    view.look(-4000 + 700 * i, 0, 1);
    await view.settle();
  }
  assert.ok(view.city.group.children.length <= 18, `${view.city.group.children.length} плочки в паметта`);
  const near = seen(view.city).length;
  view.city.reset();
  assert.equal(view.city.group.children.length, 0);
  await view.settle();
  assert.equal(seen(view.city).length, near);
});

test('шейдърът на града се закача за местата си в three.js', () => {
  const { material, depth } = cityMaterial({}, {});
  const { vertexShader, fragmentShader } = shaderOf(material);
  assert.match(vertexShader, /vec3 transformed = cityPosition\(cMpp\)/);
  for (const part of ['glass', 'uHazeAt.z', 'cFloors']) assert.ok(fragmentShader.includes(part), part);
  for (const text of ['#include <color_fragment>', '#include <begin_vertex>']) assert.ok(!(vertexShader + fragmentShader).includes(text), text);
  assert.match(shaderOf(depth, THREE.ShaderLib.depth).vertexShader, /vec3 transformed = cityPosition\(mpp\)/);
});

test('липсваща плочка не спира картата', async (t) => {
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
});
