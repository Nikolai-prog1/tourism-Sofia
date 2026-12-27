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
const { Parts } = await import(new URL('js/buildings/kit.js', web));
const { packModel } = await import(new URL('js/model-pack.js', web));
const { buildNationalTheatre } = await import(new URL('js/theatre.js', web));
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

/** Моделът се строи в отделна нишка: частите му трябва да могат да се пренесат, а слети да са по-малко. */
function assertPortable(model, meshes) {
  const { parts } = packModel(model, { merge: true }).packed;
  assert.ok(parts.length > 0 && parts.length <= meshes, `${parts.length} от ${meshes} части`);
}

test('индексите запазват лицата и нормалите при завъртане и огледално разполагане', () => {
  const assemble = (indexed) => {
    const parts = new Parts({ stone: '#eeeeee' });
    parts.box('stone', 0, 0, 0, 1, 2, 3);
    const wall = parts.wall([1, 2], [4, 6]);
    wall.box('stone', 2, 0.1, 1, 2.4, 0.35, 0.8);
    wall.gable('stone', 2, 1.8, 2.4, 0.73, 0, 0.42);
    return parts.build({ indexed }).children[0].geometry;
  };
  const flat = assemble(false);
  const compact = assemble(true);
  assert.ok(compact.attributes.position.count < flat.attributes.position.count);
  assert.equal(compact.index.count, flat.attributes.position.count);
  const expanded = compact.toNonIndexed();
  for (const attr of ['position', 'normal']) {
    assert.deepEqual(expanded.attributes[attr].array, flat.attributes[attr].array);
  }
});

test('Народният театър е на своя контур, с валидна геометрия и общ модел за трите записа', () => {
  const place = sites.place('teatri:1', atlas);
  for (const key of ['teatri:1', 'arhitektura:4']) {
    assert.deepEqual(sites.place(key, atlas).model, { kind: 'national-theatre', key: 'teatri:1' });
    assert.equal(sites.place(key, atlas).ref, place.ref);
  }
  const { footprint } = place;
  const model = buildNationalTheatre(footprint, metresFrom([23.3225, 42.6965]));
  let meshes = 0;
  model.traverse(({ isMesh, geometry }) => {
    if (!isMesh) return;
    meshes++;
    const { position, normal } = geometry.attributes;
    assert.equal(position.count, normal.count);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    if (geometry.index) {
      assert.equal(geometry.index.count % 3, 0);
      assert.ok(geometry.index.array.every((i) => i < position.count));
    }
  });
  assert.ok(meshes > 0 && meshes <= MAX_MESHES);
  const box = new THREE.Box3().setFromObject(model, true);
  assert.ok(box.min.z >= -0.001 && box.max.z > 30 && box.max.z < 45);
  assert.ok(shareOnFootprint(model, footprint.rings[0].map(metresFrom(footprint.at))) > MIN_ON_FOOTPRINT);
  assertPortable(model, meshes);
});

test('Света София заема едно и също място по центроида на храма и по началото на атласа', async () => {
  const place = sites.place('t:1323', atlas);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 1323);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed['t:1323']();
  const { footprint } = place;
  const project = metresFrom(footprint.at);
  const { centroid, rings } = temple.building;
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(footprint, project), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.001);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.001);
  assert.equal(onMap.userData.height, 22);
});

test('Руската църква заема едно и също място в слоя с храмовете и по началото на атласа', async () => {
  const { footprint } = sites.place('t:2758', atlas);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2758);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed['t:2758']();
  const project = metresFrom(footprint.at);
  const { centroid, rings } = temple.building;
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(footprint, project), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.01, `разлика ${mapBox.min.distanceTo(atlasBox.min)}`);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.01, `разлика ${mapBox.max.distanceTo(atlasBox.max)}`);
  assert.ok(onMap.userData.height > 30);
});

test('„Св. Петка Самарджийска“ има същия модел по центроида на храма и по началото на атласа', async () => {
  const { footprint } = sites.place('t:2760', atlas);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2760);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed['t:2760']();
  const { centroid, rings } = temple.building;
  const project = metresFrom(footprint.at);
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(footprint), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.001);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.001);
  assert.ok(Math.abs(onMap.userData.height - mapBox.max.z) < 0.001);
});

test('Катедралата „Св. Неделя“ заема едно и също място в слоя с храмовете и по началото на атласа', async () => {
  const { footprint } = sites.place('t:2678', atlas);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2678);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed['t:2678']();
  const project = metresFrom(footprint.at);
  const { centroid, rings } = temple.building;
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(footprint, project), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.01, `разлика ${mapBox.min.distanceTo(atlasBox.min)}`);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.01, `разлика ${mapBox.max.distanceTo(atlasBox.max)}`);
  assert.ok(onMap.userData.height > 30);
});

test('„Св. Седмочисленици“ има общ модел и положение за двата записа', async () => {
  const place = sites.place('t:2757', atlas);
  const landmark = sites.place('arhitektura:10', atlas);
  assert.equal(landmark.ref, place.ref);
  assert.equal(landmark.model.key, 't:2757');
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2757);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed[landmark.model.key]();
  const project = metresFrom(place.footprint.at);
  const { centroid, rings } = temple.building;
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(landmark.footprint), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.01);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.01);
  assert.ok(mapBox.max.z > 23 && mapBox.max.z < 24.5);
  assert.ok(Math.abs(onMap.userData.height - mapBox.max.z) < 0.03);
});

test('Баня Баши заема едно и също място през храма и архитектурата', async () => {
  const templePlace = sites.place('t:2679', atlas);
  const landmark = sites.place('arhitektura:0', atlas);
  assert.equal(landmark.ref, templePlace.ref);
  assert.deepEqual(landmark.model, templePlace.model);
  assert.deepEqual(landmark.model.fallback, { kind: 'temple', key: 't:2679' });

  const { build } = await detailed[landmark.model.key]();
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2679);
  const { centroid, rings } = temple.building;
  const project = metresFrom(landmark.footprint.at);
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const atlasBox = new THREE.Box3().setFromObject(build(landmark.footprint), true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.01);
  assert.ok(mapBox.max.distanceTo(atlasBox.max) < 0.01);
  assert.ok(mapBox.max.z > 30 && mapBox.max.z < 34);
  assert.ok(Math.abs(onMap.userData.height - mapBox.max.z) < 0.01);
});

test('Ротондата е на едно и също място през храма и археологията', async () => {
  const place = sites.place('t:2759', atlas);
  for (const key of ['arheologia:7']) {
    const alias = sites.place(key, atlas);
    assert.equal(alias.ref, place.ref);
    assert.deepEqual(alias.model, place.model);
  }
  const { build } = await detailed['t:2759']();
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2759);
  const { centroid, rings } = temple.building;
  const project = metresFrom(place.footprint.at);
  const atlasModel = build(place.footprint, project);
  const templeModel = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  templeModel.position.set(...project(centroid), 0);
  const mapBox = new THREE.Box3().setFromObject(templeModel, true);
  const atlasBox = new THREE.Box3().setFromObject(atlasModel, true);
  assert.ok(mapBox.min.distanceTo(atlasBox.min) < 0.001 && mapBox.max.distanceTo(atlasBox.max) < 0.001);
  assert.equal(atlasBox.min.z, 0);
  assert.ok(Math.abs(atlasBox.max.z - templeModel.userData.height) < 0.001);
  atlasModel.traverse(({ isMesh, geometry }) => {
    if (!isMesh) return;
    const { position, normal } = geometry.attributes;
    assert.equal(position.count, normal.count);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    assert.equal(geometry.index.count % 3, 0);
    assert.ok(geometry.index.array.every((i) => i < position.count));
  });
});

test('Софийската синагога има една геометрия от записа за храма и записа за сградата', async () => {
  const place = sites.place('t:1322', atlas);
  const landmark = sites.place('arhitektura:22', atlas);
  assert.equal(landmark.ref, place.ref);
  assert.deepEqual(landmark.model, place.model);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 1322);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed[landmark.model.key]();
  const { centroid, rings } = temple.building;
  const project = metresFrom(place.footprint.at);
  const templeModel = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  templeModel.position.set(...project(centroid), 0);
  const landmarkModel = build(landmark.footprint, project);
  const templeBox = new THREE.Box3().setFromObject(templeModel, true);
  const landmarkBox = new THREE.Box3().setFromObject(landmarkModel, true);
  assert.ok(templeBox.min.distanceTo(landmarkBox.min) < 0.001);
  assert.ok(templeBox.max.distanceTo(landmarkBox.max) < 0.001);
  assert.equal(templeBox.min.z, 0);
  assert.ok(Math.abs(templeBox.max.z - templeModel.userData.height) < 0.01);
});

test('Св. Йосиф запазва мястото и височината на камбанарията през двата входа', async () => {
  const { footprint } = sites.place('t:1315', atlas);
  const { build } = await detailed['t:1315']();
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 1315);
  const { centroid, rings } = temple.building;
  const project = metresFrom(footprint.at);
  const templeModel = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  templeModel.position.set(...project(centroid), 0);

  const preview = new THREE.Box3().setFromObject(build(footprint, project), true);
  const onMap = new THREE.Box3().setFromObject(templeModel, true);
  assert.ok(preview.min.distanceTo(onMap.min) < 0.001);
  assert.ok(preview.max.distanceTo(onMap.max) < 0.001);
  assert.equal(onMap.min.z, 0);
  assert.ok(Math.abs(onMap.max.z - 33) < 0.001);
  assert.equal(templeModel.userData.height, 33);
});

test('„Св. Параскева“ стъпва на същото място през слоя с храмовете и регистъра', async () => {
  const place = sites.place('t:2321', atlas);
  const temple = read('data/hramove.json').features.find((entry) => entry.id === 2321);
  const { buildTemple } = await import(new URL('js/temple.js', web));
  const { build } = await detailed['t:2321']();
  const { centroid, rings } = temple.building;
  const project = metresFrom(place.footprint.at);
  const onMap = buildTemple(rings[0].map(metresFrom(centroid)), temple);
  onMap.position.set(...project(centroid), 0);
  const registered = build(place.footprint, project);
  const mapBox = new THREE.Box3().setFromObject(onMap, true);
  const registeredBox = new THREE.Box3().setFromObject(registered, true);
  assert.ok(mapBox.min.distanceTo(registeredBox.min) < 0.02);
  assert.ok(mapBox.max.distanceTo(registeredBox.max) < 0.02);
  assert.equal(mapBox.min.z, 0);
  assert.ok(Math.abs(mapBox.max.z - onMap.userData.height) < 0.01);
  onMap.traverse(({ isMesh, geometry }) => {
    if (!isMesh) return;
    const { position, normal } = geometry.attributes;
    assert.equal(position.count, normal.count);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    assert.equal(geometry.index.count % 3, 0);
    assert.ok(geometry.index.array.every((i) => i < position.count));
  });
});

for (const [key, load] of Object.entries(detailed)) {
  test(`подробен модел ${key}`, async () => {
    const place = sites.place(key, atlas);
    assert.deepEqual([place.model?.kind, place.model?.key], ['detailed', key], 'записът не води до този модел');

    const module = await load();
    assert.equal(typeof module.build, 'function', 'няма build');
    if (module.view) {
      const { bearing, pitch, maxZoom = module.view.zoom } = module.view; // без контур мащабът е zoom
      assert.ok(bearing >= 0 && bearing < 360, `view.bearing ${bearing}`);
      assert.ok(pitch >= 0 && pitch <= 85, `view.pitch ${pitch}`);
      assert.ok(maxZoom >= 15 && maxZoom <= 22, `view.maxZoom ${maxZoom}`);
    }

    const footprint = place.footprint ?? { at: [23.32, 42.69], rings: null };
    await module.prepare?.();
    const model = module.build(footprint, metresFrom(footprint.at));
    assert.ok(model?.isObject3D, 'build не върна група');
    let meshes = 0;
    model.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 0 && meshes <= MAX_MESHES, `${meshes} меша`);
    const box = new THREE.Box3().setFromObject(model);
    assert.ok(box.max.z > (key === 'pametnici:3' ? 1.3 : 2), `височина ${box.max.z}`); // Славейкови са на пейка

    assertPortable(model, meshes);

    // Моделът трябва да стои върху контура си: при сбъркана ос или място части от него излизат.
    if (!footprint.rings) return;
    const share = shareOnFootprint(model, footprint.rings[0].map(metresFrom(footprint.at)));
    assert.ok(share > MIN_ON_FOOTPRINT, `само ${(share * 100).toFixed(0)} % от модела е върху контура`);
  });
}
