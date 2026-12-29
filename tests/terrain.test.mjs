import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mercX, mercY, sampleTerrarium, smoothUrbanTile } from '../web/js/terrain-smooth.js';
import { createTerrain } from '../web/js/terrain.js';

test('Terrarium декодира дробни и отрицателни височини и интерполира по двете оси', () => {
  const pixels = [[[128, 0, 128], [128, 2, 0]], [[127, 255, 0], [128, 4, 0]]];
  const at = (x, y) => pixels[y]?.[x] ?? [128, 0, 0];
  assert.equal(sampleTerrarium(0, 0, at), 0.5);
  assert.equal(sampleTerrarium(0, 1, at), -1);
  assert.equal(sampleTerrarium(0.25, 0.75, at), 0.40625);
});

test('изглаждането премахва тесен покрив и до ръба на плочката', () => {
  const size = 8, z = 12;
  const tileX = Math.floor(mercX(23.35) * 2 ** z), tileY = Math.floor(mercY(42.6965) * 2 ** z);
  const neighbours = Array.from({ length: 9 }, () => {
    const tile = new Uint8ClampedArray(size * size * 4);
    for (let at = 0; at < tile.length; at += 4) tile.set([130, 128, 0, 255], at);
    return tile;
  });
  const roof = (3 * size + 7) * 4;
  neighbours[4].set([133, 0, 0, 255], roof);
  const pixels = smoothUrbanTile(neighbours, z, tileX, tileY, size);
  const at = (data) => (x, y) => {
    const offset = (y * size + x) * 4;
    return data.subarray(offset, offset + 4);
  };
  const ground = sampleTerrarium(1, 1, at(pixels));
  const peak = sampleTerrarium(7, 3, at(pixels));
  assert.ok(ground > 567 && ground < 568);
  assert.ok(peak >= ground && peak - ground <= 2);
  assert.equal(sampleTerrarium(7, 3, at(neighbours[4])), 1280);
  assert.deepEqual(smoothUrbanTile(neighbours, z, tileX - 20, tileY, size), neighbours[4]);
});

// Карта-заглушка: x, y в метри на сцената са и координатите на точката; ground(x, y) е земята.
function terrainScene(t) {
  const previousWindow = globalThis.window;
  globalThis.window = { maplibregl: { MercatorCoordinate: class {
    constructor(x, y) { this.x = x; this.y = y; }
    toLngLat() { return { x: this.x, y: -this.y }; }
    meterInMercatorCoordinateUnits() { return 1; }
  } } };
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });

  let onSourceData;
  let ground = () => 0;
  let moving = false;
  let repaints = 0;
  let lookups = 0;
  const map = {
    on(name, listener) { if (name === 'sourcedata') onSourceData = listener; },
    getTerrain: () => ({}),
    isMoving: () => moving,
    triggerRepaint: () => { repaints++; },
    queryTerrainElevation: (at) => { lookups++; return ground(at.x, at.y); },
  };
  const terrain = createTerrain(map, { x: 0, y: 0 }, 1);
  const model = { visible: true, position: { x: 0, y: 0, z: 2 } };
  const temples = { visible: true, children: [model] };
  const places = { visible: true, children: [] };
  const empty = { visible: false, children: [] };
  return {
    model, places,
    setGround: (height) => { ground = typeof height === 'function' ? height : () => height; },
    setMoving: (value) => { moving = value; },
    repaints: () => repaints,
    lookups: () => lookups,
    tile: () => onSourceData({ sourceId: 'mapterhorn-dem', tile: {} }),
    frame: () => terrain.align(temples, places, empty),
  };
}

test('ранният модел е на релефа още в първия кадър със заредената плочка', (t) => {
  const scene = terrainScene(t);
  scene.frame();
  assert.equal(scene.model.position.z, 2);

  scene.setGround(688.5);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 690.5);
});

test('модел, наместен по едра плочка, сяда на земята, когато дойде подробната', (t) => {
  const scene = terrainScene(t);
  scene.setGround(900);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 902);

  // Подробната плочка дава 200 м по-ниско: преди поправката моделът оставаше да виси.
  scene.setGround(700);
  scene.frame();
  assert.equal(scene.model.position.z, 902, 'без нова плочка котата е от кеша');
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 702);
});

test('без плочка моделът остава, където е, и сяда на земята с първата плочка', (t) => {
  const scene = terrainScene(t);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 2);
  scene.setGround(1019.4);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 1021.4);
});

test('липсващата плочка се търси веднъж до следващата плочка, а не във всеки кадър', (t) => {
  const scene = terrainScene(t);
  scene.tile();
  for (let i = 0; i < 5; i++) scene.frame();
  assert.equal(scene.lookups(), 1);
  scene.setGround(700);
  scene.tile();
  scene.frame();
  scene.frame();
  assert.equal(scene.lookups(), 2);
  assert.equal(scene.model.position.z, 702);
});

test('по време на движение моделът следва земята веднага, а цокълът се преизчислява най-много 4 пъти в секунда', (t) => {
  const scene = terrainScene(t);
  const attribute = { array: new Float32Array([10, 0, -1]), needsUpdate: false };
  scene.model.terrainFoundation = { base: { visible: false, geometry: { getAttribute: () => attribute } }, bottoms: [2] };
  scene.setMoving(true);
  scene.setGround(700);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 702);

  scene.setGround((x) => x ? 680 : 690);
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 692, 'моделът не чака: земята вече е нарисувана по новата плочка');
  assert.equal(attribute.array[2], -1, 'цокълът чака');
  assert.ok(scene.repaints() > 0, 'иска нов кадър, за да не забрави плочката');

  scene.setMoving(false);
  scene.frame();
  assert.equal(scene.model.position.z, 692);
  assert.equal(attribute.array[2], -11);
});

test('цокълът стига земята под всеки ъгъл, но не по-дълбоко от 25 м', (t) => {
  const scene = terrainScene(t);
  // Склон: на изток земята пада с 1 м на метър.
  scene.setGround((x) => 800 - x);
  const array = new Float32Array([10, 0, -1, -40, 0, -1, 60, 0, -1]);
  const attribute = { array, needsUpdate: false };
  const base = { visible: false, geometry: { getAttribute: () => attribute } };
  scene.model.terrainFoundation = { base, bottoms: [2, 5, 8] };
  scene.tile();
  scene.frame();
  assert.equal(scene.model.position.z, 802);
  assert.equal(array[2], -11, 'на 10 м на изток земята е 10 м по-ниско, плюс 1 м запас');
  assert.equal(array[5], Math.fround(-0.15), 'нагоре по склона цокълът остава под модела');
  assert.equal(array[8], -25, 'стръмен склон: най-много 25 м');
  assert.ok(base.visible);
});

test('копията се наместват по клетки, а матрицата се праща наново само при нова кота', (t) => {
  const scene = terrainScene(t);
  const values = new Float32Array(32);
  values.set([3, 4, 1.5], 12);
  values.set([200, 4, 2.5], 28);
  const instanceMatrix = { array: values, version: 0, set needsUpdate(value) { if (value) this.version++; } };
  let spheres = 0;
  const mesh = { visible: true, count: 2, instanceMatrix, computeBoundingSphere: () => { spheres++; } };
  scene.places.children.push({ visible: true, userData: { terrainInstances: true }, children: [mesh] });
  scene.setGround((x) => (x > 100 ? 650 : 600));
  scene.tile();
  scene.frame();
  assert.deepEqual([values[14], values[30]], [601.5, 652.5]);
  assert.equal(instanceMatrix.version, 1);

  scene.tile();
  scene.frame();
  assert.equal(instanceMatrix.version, 1, 'същата кота: без ново изпращане');
  assert.equal(spheres, 1);

  scene.setGround(610);
  scene.tile();
  scene.frame();
  assert.deepEqual([values[14], values[30]], [611.5, 612.5]);
  assert.equal(instanceMatrix.version, 2);
});

test('когато на мястото на равната земя дойде истинската, се сменят ръбовете и от двете страни', () => {
  const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');
  for (const name of ['getIds()', 'getTileByID(e)', 'backfillBorder(t,e,n)']) assert.ok(library.includes(name + '{'), name);
  for (const name of ['refreshedUponExpiration=!0', 'neighboringTiles=', 'needsTerrainPrepare=!0', 'needsHillshadePrepare=!0']) {
    assert.ok(library.includes(name), name);
  }
  const listeners = [], mended = [];
  const tileAt = (x, y, near) => {
    const key = `${x}/${y}`;
    return { tileID: { key, canonical: { x, y } }, neighboringTiles: Object.fromEntries(near.map((k) => [k, {}])),
      dem: { key, backfillBorder(from, dx, dy) { mended.push(`${key} взема от ${from.key} (${dx}, ${dy})`); } } };
  };
  const tiles = Object.fromEntries([tileAt(1, 1, ['2/1']), tileAt(2, 1, ['1/1']), tileAt(5, 5, [])].map((tile) => [tile.tileID.key, tile]));
  const manager = { getIds: () => Object.keys(tiles), getTileByID: (key) => tiles[key] };
  createTerrain({ on: (name, listener) => listeners.push(listener), style: { tileManagers: { 'mapterhorn-dem': manager } } }, { x: 0, y: 0 }, 1);
  const arrive = () => listeners.forEach((listener) => listener({ sourceId: 'mapterhorn-dem', tile: tiles['1/1'] }));
  arrive();
  assert.deepEqual(mended, [], 'първия път ръбовете ги взема MapLibre');
  tiles['1/1'].refreshedUponExpiration = true;
  arrive();
  assert.deepEqual(mended, ['2/1 взема от 1/1 (-1, 0)', '1/1 взема от 2/1 (1, 0)']);
  assert.ok(tiles['2/1'].needsTerrainPrepare && tiles['2/1'].needsHillshadePrepare);
});
