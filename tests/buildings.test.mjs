// Договорът на подробните модели (web/js/buildings/registry.js), проверен на всеки модел:
// записът води до своя модел, build връща група с малко мешове, а моделът стои върху контура си.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register('./support/three-hooks.mjs', import.meta.url);
// Надписите се рисуват на платно; в Node то е заглушка, а текстурите не се проверяват.
const noop = new Proxy(function () {}, {
  get: (_, name) => (name === 'measureText' ? () => ({ width: 10 }) : noop), apply: () => noop, set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => noop }) };

const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
const THREE = await import('three');
const { detailed } = await import(new URL('js/buildings/registry.js', web));
const { createSites } = await import(new URL('js/sites.js', web));
const { metresFrom } = await import(new URL('js/frame.js', web));
const { insideRing } = await import(new URL('js/geom.js', web));
const atlas = read('data/city/manifest.json');
const sites = createSites(read('data/layers.json'));

const MAX_MESHES = 24; // геометрията се събира по материали от палитрата
const MIN_ON_FOOTPRINT = 0.85; // верните модели са 0,88–1; ос, сбъркана със 7°, дава около 0,75

/** Делът на върховете на модела в контура или на до 2 м от него. */
function shareOnFootprint(model, ring) {
  const near = (x, y) => {
    if (insideRing(x, y, ring)) return true;
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1], dx = ring[i][0] - ax, dy = ring[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < 2) return true;
    }
    return false;
  };
  model.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let all = 0, on = 0;
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 7) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      all++;
      if (near(v.x, v.y)) on++;
    }
  });
  return on / all;
}

for (const [key, load] of Object.entries(detailed)) {
  test(`подробен модел ${key}`, async () => {
    const place = sites.place(key, atlas);
    assert.deepEqual([place.model?.kind, place.model?.key], ['detailed', key], 'записът не води до този модел');

    const module = await load();
    assert.equal(typeof module.build, 'function', 'няма build');
    if (module.view) {
      const { bearing, pitch, maxZoom } = module.view;
      assert.ok(bearing >= 0 && bearing < 360, `view.bearing ${bearing}`);
      assert.ok(pitch >= 0 && pitch <= 85, `view.pitch ${pitch}`);
      assert.ok(maxZoom >= 15 && maxZoom <= 22, `view.maxZoom ${maxZoom}`);
    }

    const footprint = place.footprint ?? { at: [23.32, 42.69], rings: null };
    const model = module.build(footprint, metresFrom(footprint.at));
    assert.ok(model?.isObject3D, 'build не върна група');
    let meshes = 0;
    model.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 0 && meshes <= MAX_MESHES, `${meshes} меша`);
    const box = new THREE.Box3().setFromObject(model);
    assert.ok(box.max.z > 2, `височина ${box.max.z}`);

    // Моделът трябва да стои върху контура си: при сбъркана ос или място части от него излизат.
    // Манастирите са цял комплекс, а контурът им е само църквата.
    if (!footprint.rings || key.startsWith('manastiri:')) return;
    const share = shareOnFootprint(model, footprint.rings[0].map(metresFrom(footprint.at)));
    assert.ok(share > MIN_ON_FOOTPRINT, `само ${(share * 100).toFixed(0)} % от модела е върху контура`);
  });
}

// „view“ от registry.js важи и когато записът е храм: при избор на Боянската църква камерата
// гледа както при музея в нея, а не с общия изглед за храмове; същото е при Ротондата.
test('изгледът към храм идва и от подробния му модел', async () => {
  const { templeView } = await import(new URL('js/landmarks.js', web));
  const { templeViews } = await import(new URL('js/models.js', web));
  for (const id of [1311, 2759]) {
    const { view } = await detailed[`t:${id}`]();
    assert.deepEqual(templeView(id), view);
  }
  // изгледът към Ротондата е известен и преди моделите да се заредят (директен линк)
  assert.deepEqual(templeView(2759), templeViews[2759]);
  assert.equal(templeView(2276), null);
});
