// Паметта на кадъра (web/js/map-memory.js): същите отговори като на MapLibre, без повторно търсене.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOOKS, elevationIn, rememberLookups } from '../web/js/map-memory.js';

const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');

test('вградената библиотека е тази, за която са кукичките', () => {
  assert.match(library.slice(0, 400), /v5\.24\.1\b/,
    'новата версия на MapLibre трябва да се сравни с web/js/map-memory.js: същите методи и същият смисъл');
  for (const name of Object.values(HOOKS).flat()) assert.match(library, new RegExp(`[;{}]${name}\\(`), name);
});

/* ---------- релеф както в библиотеката ---------- */
const EXTENT = 8192;
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** DEMData на MapLibre: get, _idx и unpack са преписани оттам. */
class Dem {
  constructor(dim) {
    this.dim = dim;
    this.stride = dim + 2;
    this.data = new Uint32Array(this.stride ** 2).map(() => random() * 2 ** 32);
    Object.assign(this, { redFactor: 256, greenFactor: 1, blueFactor: 1 / 256, baseShift: 32768 });
  }
  get(x, y) {
    const pixels = new Uint8Array(this.data.buffer), i = ((y + 1) * this.stride + (x + 1)) * 4;
    return pixels[i] * this.redFactor + pixels[i + 1] * this.greenFactor + pixels[i + 2] * this.blueFactor - this.baseShift;
  }
}

class Terrain {
  asked = 0;
  dem = new Dem(16);
  getTerrainData(tileID) {
    this.asked++;
    return { tile: tileID.bare ? null : { dem: this.dem }, u_terrain_matrix: tileID.matrix };
  }
  pointCoordinate() { return 'от видеокартата'; }
  getDEMElevation(tileID, x, y, extent = EXTENT) {
    if (x < 0 || y < 0 || x >= extent || y >= extent) return 'съседната плочка';
    const { tile, u_terrain_matrix: m } = this.getTerrainData(tileID);
    if (!tile?.dem) return 0;
    const { dem } = tile, px = x / extent * EXTENT, py = y / extent * EXTENT;
    const cxf = (m[0] * px + m[4] * py + m[12]) * dem.dim, cyf = (m[1] * px + m[5] * py + m[13]) * dem.dim;
    const cx = Math.floor(cxf), cy = Math.floor(cyf), tx = cxf - cx, ty = cyf - cy;
    return dem.get(cx, cy) * (1 - tx) * (1 - ty) + dem.get(cx + 1, cy) * tx * (1 - ty)
      + dem.get(cx, cy + 1) * (1 - tx) * ty + dem.get(cx + 1, cy + 1) * tx * ty;
  }
}

/** Матрицата от координати в плочката към дял от плочката на релефа; quarter: плочката е нейна четвърт. */
function matrix(quarter = null) {
  const m = new Float64Array(16), [x, y, k] = quarter ? [...quarter, 0.5] : [0, 0, 1];
  m[0] = m[5] = k / EXTENT;
  m[10] = m[15] = 1;
  m[12] = x * k;
  m[13] = y * k;
  return m;
}

/** Картата с точно тези части, които rememberLookups закача. */
function createMap() {
  class Tiles {
    asked = 0;
    _renderableTilesKeys = ['a', 'b'];
    update(next) {
      if (next) this._renderableTilesKeys = next;
      return 'обновено';
    }
    _getTerrainCoordsForRegularTile(tileID) {
      this.asked++;
      return { of: tileID.key, tiles: [...this._renderableTilesKeys] };
    }
  }
  class Painter {
    transform = { zoom: 15 };
    masks = [];
    _renderTileClippingMasks(layer) { this.masks.push(layer.id); }
    maybeDrawDepth() { this.depth = true; }
  }
  class Coverage {
    asked = 0;
    getTileBoundingVolume(tileID, wrap, elevation) {
      this.asked++;
      return { ...tileID, wrap, elevation };
    }
    allowVariableZoom(transform) { return transform.pitch > 0; }
  }
  class Ground extends Terrain {} // нов клас за всеки тест: кукичките се слагат на прототипа
  Object.defineProperties(Ground.prototype, {
    getTerrainData: { value: Terrain.prototype.getTerrainData, writable: true },
    getDEMElevation: { value: Terrain.prototype.getDEMElevation, writable: true },
    pointCoordinate: { value: Terrain.prototype.pointCoordinate, writable: true },
  });
  const coverage = new Coverage(), terrain = new Ground();
  terrain.tileManager = new Tiles();
  const sources = { улици: { id: 'улици' }, сгради: { id: 'сгради' } };
  const map = {
    terrain, painter: new Painter(), coverage, sources, zoomsAsked: 0,
    style: { tileManagers: sources },
    getSource: (id) => sources[id],
    setSourceTileLodParams(levels, ratio, id) {
      sources[id].calculateTileZoom = (...args) => {
        map.zoomsAsked++;
        return [levels, ratio, ...args].join();
      };
    },
    transform: { getCoveringTilesDetailsProvider: () => coverage },
    paint() {},
    _render(...args) { return this.paint(...args); },
  };
  return map;
}
const inFrame = (map, paint) => {
  map.paint = paint;
  return map._render();
};

test('котата е същата до последния бит като в библиотеката', () => {
  const terrain = new Terrain();
  const points = [[0, 0], [8191, 8191], [8191.999, 0], [4096, 4096], [511.5, 512]];
  for (let i = 0; i < 400; i++) points.push([random() * EXTENT, random() * EXTENT]);
  for (const m of [matrix(), matrix([0, 0]), matrix([1, 0]), matrix([1, 1])]) {
    const { dem } = terrain;
    const grid = { m, dim: dem.dim, stride: dem.stride, bytes: new Uint8Array(dem.data.buffer),
      r: dem.redFactor, g: dem.greenFactor, b: dem.blueFactor, shift: dem.baseShift };
    for (const [x, y] of points) {
      assert.ok(Object.is(elevationIn(grid, x, y), terrain.getDEMElevation({ matrix: m }, x, y)), `${x}, ${y}`);
    }
  }
});

test('в един кадър релефът на плочка се търси веднъж, извън кадър всеки път', () => {
  const map = createMap(), { terrain } = map, reference = new Terrain();
  reference.dem = terrain.dem;
  rememberLookups(map);
  const tile = { key: 'т1', matrix: matrix([1, 0]) }, bare = { key: 'т2', bare: true, matrix: matrix() };
  const read = () => {
    for (let i = 0; i < 50; i++) {
      const x = random() * EXTENT, y = random() * EXTENT;
      assert.equal(terrain.getDEMElevation(tile, x, y), reference.getDEMElevation(tile, x, y));
      assert.equal(terrain.getDEMElevation(tile, x / 16, y / 16, 512), reference.getDEMElevation(tile, x / 16, y / 16, 512));
      assert.equal(terrain.getDEMElevation(bare, x, y), 0, 'без данни котата е 0');
      assert.equal(terrain.getTerrainData(tile).tile.dem, terrain.dem);
    }
    assert.equal(terrain.getDEMElevation(tile, -1, 5), 'съседната плочка', 'точка извън плочката остава на библиотеката');
  };
  inFrame(map, read);
  assert.equal(terrain.asked, 2, 'по едно търсене за двете плочки');
  read();
  assert.equal(terrain.asked, 2 + 200, 'извън кадър нищо не се помни');
  inFrame(map, read);
  assert.equal(terrain.asked, 204, 'новият кадър започва начисто');
});

test('точката под пиксела се смята от нарисуваните плочки и се помни до следващия кадър', () => {
  const map = createMap(), { terrain, painter } = map;
  rememberLookups(map);
  // Поглед отвесно надолу: пикселът е мястото в света (100 пиксела), а по-близкото е по-високо.
  const matrix3D = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -0.0001, 0, 0, 0, 0, 1]);
  Object.assign(painter.transform, { _pixelMatrix3D: matrix3D, worldSize: 100, pixelsPerMeter: 1 });
  Object.assign(terrain, { painter, exaggeration: 2 });
  const flat = new Dem(16);
  flat.data.fill(new Uint32Array(Uint8Array.of(130, 38, 0, 255).buffer)[0]); // 256 · 130 + 38 − 32768 = 550 м
  Object.assign(terrain.dem = flat, { min: 550, max: 550 });
  const tileID = { key: 'т', wrap: 0, canonical: { z: 1, x: 1, y: 0 }, matrix: matrix() };
  let asked = 0;
  terrain.tileManager.getRenderableTiles = () => { asked++; return [{ tileID }]; };
  globalThis.window = { maplibregl: { MercatorCoordinate: class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } } } };

  const { x, y, z } = terrain.pointCoordinate({ x: 75, y: 20 });
  assert.ok(Math.hypot(x - 0.75, y - 0.2) < 1e-9 && Math.abs(z - 1100) < 0.01, `${[x, y, z]}`);
  assert.equal(terrain.pointCoordinate({ x: 25, y: 20 }), null, 'без плочка няма точка');
  assert.equal(asked, 1);
  inFrame(map, () => {});
  terrain.pointCoordinate({ x: 75, y: 20 });
  assert.equal(asked, 2, 'новият кадър може да е с други плочки');
  delete globalThis.window;
});

test('нови плочки или нова дълбочина посред кадъра изчистват паметта', () => {
  const map = createMap(), { terrain } = map;
  rememberLookups(map);
  const tile = { key: 'т', matrix: matrix() };
  inFrame(map, () => {
    const before = terrain.getDEMElevation(tile, 100, 100);
    terrain.dem = new Dem(16);
    assert.equal(terrain.getDEMElevation(tile, 100, 100), before);
    assert.equal(terrain.tileManager.update(), 'обновено');
    assert.notEqual(terrain.getDEMElevation(tile, 100, 100), before, 'след update се чете новият релеф');
    const { asked } = terrain;
    terrain.getTerrainData(tile);
    assert.equal(terrain.asked, asked);
    map.painter.maybeDrawDepth();
    terrain.getTerrainData(tile);
    assert.equal(terrain.asked, asked + 1, 'след нова дълбочина данните се вземат наново');
  });
});

test('застъпванията се помнят, докато нарисуваните плочки са същите', () => {
  const map = createMap(), tiles = map.terrain.tileManager;
  rememberLookups(map);
  const ask = () => tiles._getTerrainCoordsForRegularTile({ key: 'т' });
  assert.deepEqual(ask().tiles, ['a', 'b']);
  inFrame(map, () => { tiles.update(); ask(); ask(); });
  inFrame(map, () => { tiles.update(); ask(); });
  assert.equal(tiles.asked, 2, 'един път извън кадър и един път за двата кадъра');
  inFrame(map, () => {
    tiles.update(['b', 'c']);
    assert.deepEqual(ask().tiles, ['b', 'c']);
  });
  assert.equal(tiles.asked, 3);
});

test('височината на плочка зависи от копието на света и от котата на картата', () => {
  const map = createMap(), { coverage } = map, options = { terrain: map.terrain };
  rememberLookups(map);
  const tile = { z: 14, x: 9000, y: 6000 };
  const ask = (wrap, elevation, how = options) => coverage.getTileBoundingVolume(tile, wrap, elevation, how);
  inFrame(map, () => {
    assert.equal(ask(0, 500), ask(0, 500));
    assert.equal(ask(1, 500).wrap, 1);
    assert.equal(ask(0, 600).elevation, 600);
    assert.equal(ask(0, 500).elevation, 500);
    assert.equal(coverage.asked, 4);
    ask(0, 500, {});
    ask(0, 500, null);
    assert.equal(coverage.asked, 6, 'без релеф не се помни');
  });
  inFrame(map, () => ask(0, 500));
  assert.equal(coverage.asked, 7);
});

test('мащабът на плочка се смята веднъж в кадър за всички източници', () => {
  assert.match(library, /=\w+\(9\.314,3\)/, 'числата по подразбиране в библиотеката са същите');
  const map = createMap(), { coverage } = map;
  rememberLookups(map);
  assert.deepEqual(map.sources.улици, { id: 'улици' }, 'източникът, от който е взета функцията, остава както е бил');
  const choose = (centre, distance, height = 5, toCentre = 9) => {
    const options = {};
    assert.equal(coverage.allowVariableZoom({ pitch: 60 }, options), true);
    return options.calculateTileZoom(centre, distance, height, toCentre, 37);
  };
  inFrame(map, () => {
    for (let i = 0; i < 3; i++) for (const distance of [0, 1, 2]) assert.equal(choose(16, distance), `9.314,3,16,${distance},5,9,37`);
    assert.equal(map.zoomsAsked, 3, 'трите източника питат за едни и същи плочки');
    assert.equal(choose(17, 1), '9.314,3,17,1,5,9,37', 'по-едрите плочки на релефа са в друг мащаб');
    assert.equal(choose(16, 1, 6), '9.314,3,16,1,6,9,37', 'камерата се е преместила');
    assert.equal(choose(16, 1, 6, 8), '9.314,3,16,1,6,8,37');
    assert.equal(map.zoomsAsked, 6);
    const own = () => 14, options = { calculateTileZoom: own };
    coverage.allowVariableZoom({ pitch: 60 }, options);
    assert.equal(options.calculateTileZoom, own, 'източник със своя функция си я пази');
  });
  inFrame(map, () => choose(16, 1));
  assert.equal(map.zoomsAsked, 7, 'новият кадър започва начисто');
  const outside = {};
  coverage.allowVariableZoom({ pitch: 60 }, outside);
  assert.deepEqual(outside, {}, 'извън кадър библиотеката смята сама');
});

test('скрит слой не рисува маска', () => {
  const map = createMap();
  rememberLookups(map);
  for (const [id, hidden] of [['улици', false], ['спирки', true]]) {
    map.painter._renderTileClippingMasks({ id, isHidden: (zoom) => hidden && zoom === 15 });
  }
  assert.deepEqual(map.painter.masks, ['улици']);
});

test('грешка при рисуване не оставя паметта включена', () => {
  const map = createMap(), { terrain } = map, tile = { key: 'т', matrix: matrix() };
  rememberLookups(map);
  assert.throws(() => inFrame(map, () => { throw new Error('кадър'); }), /кадър/);
  terrain.getTerrainData(tile);
  terrain.getTerrainData(tile);
  assert.equal(terrain.asked, 2);
});

test('ако методите липсват, картата остава недокосната; второ повикване не ги обвива пак', () => {
  for (const break_ of [(m) => { m.terrain = null; }, (m) => { m.terrain.tileManager = null; },
    (m) => { m.painter = {}; }, (m) => { m.transform = {}; }]) {
    const map = createMap();
    break_(map);
    const { _render } = map;
    rememberLookups(map);
    assert.equal(map._render, _render);
  }
  const map = createMap();
  rememberLookups(map);
  const { getTerrainData } = Object.getPrototypeOf(map.terrain);
  rememberLookups(map);
  assert.equal(Object.getPrototypeOf(map.terrain).getTerrainData, getTerrainData);
});
