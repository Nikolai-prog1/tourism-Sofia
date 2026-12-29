// Текстурите на земята (web/js/ground-textures.js): без напразно прерисуване в движение, без остарели в покой.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUDGET, HOOKS, STALE, calmGround, drawnIn, renew } from '../web/js/ground-textures.js';

const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');

test('вградената библиотека е тази, за която са кукичките', () => {
  assert.match(library.slice(0, 400), /v5\.24\.1\b/,
    'новата версия на MapLibre трябва да се сравни с web/js/ground-textures.js: същите методи и същият смисъл');
  for (const name of [...Object.values(HOOKS).flat(), 'getObjectForId', 'getTileByID', 'getSource', 'getState']) {
    assert.match(library, new RegExp(`[;{}]${name}\\(`), name);
  }
  for (const name of ['_renderableLayerIds', '_coordsAscending', 'tileManagers', 'rttFingerprint', 'checkFramebufferStatus', '_crossFadingFactor']) {
    assert.match(library, new RegExp(`\\b${name}\\b`), name);
  }
});

test('плочка без плоски слоеве не променя земята', () => {
  const layers = { park: { type: 'fill' }, name: { type: 'symbol' }, hill: { type: 'hillshade' } }, buckets = { park: {}, name: {} };
  assert.equal(drawnIn(undefined, layers), 0);
  assert.equal(drawnIn({ buckets: {} }, layers), 0, 'празна');
  assert.equal(drawnIn({ buckets: { name: {} } }, layers), 0, 'само надписи');
  const first = drawnIn({ buckets }, layers);
  assert.ok(first > 0);
  assert.equal(drawnIn({ buckets }, layers), first);
  assert.notEqual(drawnIn({ buckets: { park: {} } }, layers), first, 'презаредена');
  assert.ok(drawnIn({ dem: {} }, layers) > 0, 'релеф за сенките по склоновете');
  const dem = {}, old = drawnIn({ dem }, layers);
  renew(dem);
  assert.notEqual(drawnIn({ dem }, layers), old, 'сменен на място');
});

/* ---------- картата с тези части от MapLibre, които се закачат ---------- */

/** Плочките са низове: „0“ е върху „0a“ и „0b“. Източникът roads има плоски слоеве, names само надписи. */
const over = (a, b) => a.startsWith(b) || b.startsWith(a);
const id = (key) => ({ key });

function createMap({ calm = true, size = 30 } = {}) {
  class Manager {
    tiles = new Map();
    revision = 0;
    constructor(type) { this.type = type; }
    getTileByID(key) { return this.tiles.get(key); }
    getState() { return { revision: this.revision }; }
    getSource() { return { type: this.type }; }
    getVisibleCoordinates() { return [...this.tiles.values()].map(({ tileID }) => tileID); }
  }
  class Ground {
    tiles = [];
    getRenderableTiles() { return this.tiles; }
    freeRtt(tileID) { for (const tile of this.tiles) if (!tileID || over(tile.tileID.key, tileID.key)) tile.rtt = []; }
  }
  // Преписано от RenderToTexture: отпечатъкът е от плочките и номера на източника. Рисува се в size обекта, които
  // се ползват повторно; показаното се записва, преди обектът да мине към друга плочка.
  class Textures {
    objects = [];
    recent = [];
    pool = { getObjectForId: (i) => this.objects[i] };
    drawn = [];
    shown = new Map();
    zooms = new Map();
    show(tiles) {
      for (const { tileID: { key }, rtt: [{ id: i }] } of tiles.splice(0)) {
        this.shown.set(key, this.objects[i].picture);
        this.zooms.set(key, this.objects[i].zoom);
      }
      for (const object of this.objects) object.inUse = false;
    }
    use(i) {
      this.objects[i].inUse = true;
      this.recent = [...this.recent.filter((other) => other !== i), i];
    }
    constructor(terrain) { this.terrain = terrain; }
    prepareForRender(style) {
      this._renderableLayerIds = style._order.filter((layer) => !style._layers[layer].hidden);
      this._coordsAscending = {};
      for (const [source, manager] of Object.entries(style.tileManagers)) {
        const found = this._coordsAscending[source] = {};
        for (const tileID of manager.getVisibleCoordinates()) {
          for (const { tileID: { key } } of this.terrain.tileManager.tiles) if (over(key, tileID.key)) (found[key] ??= []).push(id(tileID.key));
        }
      }
      for (const tile of this.terrain.tileManager.tiles) {
        const print = `${this._coordsAscending.roads[tile.tileID.key]?.map(({ key }) => key).sort()}#${style.tileManagers.roads.revision}`;
        if (print !== tile.print) tile.rtt = [];
        tile.nextPrint = print;
      }
    }
    render(style, zoom) {
      this.prepareForRender(style, zoom);
      this.drawn = [];
      const waiting = [];
      for (const tile of this.terrain.tileManager.tiles) {
        if (this.objects.length === size && this.objects.every(({ inUse }) => inUse)) this.show(waiting);
        waiting.push(tile);
        if (tile.rtt[0] && this.objects[tile.rtt[0].id].stamp === tile.rtt[0].stamp) {
          this.use(tile.rtt[0].id);
          continue;
        }
        const i = this.recent.find((k) => !this.objects[k].inUse) ?? this.objects.push({}) - 1;
        this.use(i);
        Object.assign(this.objects[i], { stamp: ++stamps, picture: picture(style, tile), zoom });
        tile.rtt = [{ id: i, stamp: stamps }];
        tile.print = tile.nextPrint;
        this.drawn.push(tile.tileID.key);
      }
      this.show(waiting);
    }
  }
  /** Какво би се видяло в текстурата, ако се нарисува сега. */
  const picture = ({ _order, _layers, tileManagers: { roads } }, { tileID: { key } }) => [roads.revision,
    ..._order.filter((layer) => !_layers[layer].hidden),
    ...[...roads.tiles.values()].filter(({ tileID, buckets }) => buckets.road && over(tileID.key, key)).map(({ buckets }) => buckets.road).sort()].join();

  const style = { _order: ['park', 'road', 'name'],
    _layers: { park: { type: 'fill', source: 'roads' }, road: { type: 'line', source: 'roads' }, name: { type: 'symbol', source: 'names' } },
    tileManagers: { roads: new Manager('vector'), names: new Manager('vector'), photo: new Manager('raster') } };
  const terrain = { tileManager: new Ground() }, textures = new Textures(terrain);
  const gl = { FRAMEBUFFER_COMPLETE: 1, FRAMEBUFFER_UNSUPPORTED: 2, lost: false, isContextLost() { return this.lost; } };
  const map = { style, terrain, gl, moving: true, repaints: 0, painter: { renderToTexture: textures, context: { gl } },
    isMoving() { return this.moving; }, triggerRepaint() { this.repaints++; } };
  if (calm) calmGround(map);
  let version = 0, stamps = 0;
  return Object.assign(map, {
    ground(...keys) { terrain.tileManager.tiles = keys.map((key) => terrain.tileManager.tiles.find((t) => t.tileID.key === key) ?? { tileID: id(key), rtt: [] }); },
    /** Плочката идва и MapLibre съобщава за нея. */
    load(source, key, buckets = { [source === 'roads' ? 'road' : 'name']: `${key}/${++version}` }) {
      const tile = { tileID: id(key), buckets };
      style.tileManagers[source].tiles.set(key, tile);
      terrain.tileManager.freeRtt(tile.tileID);
    },
    frame(zoom = 15) {
      map.repaints = 0;
      textures.render(style, zoom);
      return textures.drawn;
    },
    shown: () => terrain.tileManager.tiles.map(({ tileID }) => textures.shown.get(tileID.key)),
    /** За кой мащаб са нарисувани показаните улици. */
    zooms: () => terrain.tileManager.tiles.map(({ tileID }) => textures.zooms.get(tileID.key)),
    stale: () => terrain.tileManager.tiles.filter((tile) => textures.shown.get(tile.tileID.key) !== picture(style, tile)).map(({ tileID }) => tileID.key),
  });
}

test('в движение плочка без нищо за земята не прерисува текстурите, в покой е както в библиотеката', () => {
  const map = createMap();
  map.ground('0a', '0b', '1a', '1b');
  map.load('roads', '0');
  assert.deepEqual(map.frame(), ['0a', '0b', '1a', '1b'], 'новите плочки от земята се рисуват веднага');
  map.load('names', '0');
  map.load('roads', '1', {});
  assert.deepEqual(map.frame(), [], 'надписи и празна плочка');
  map.load('roads', '0');
  assert.deepEqual(map.frame(), ['0a', '0b'], 'нови улици');
  assert.deepEqual(map.stale(), []);
  map.load('photo', '1');
  assert.deepEqual(map.frame(), ['1a', '1b'], 'растерът сменя пикселите си на място');
  map.moving = false;
  map.load('names', '0');
  assert.deepEqual(map.frame(), ['0a', '0b']);
});

test('промененото се прерисува на порции, а при спиране наведнъж', () => {
  const map = createMap(), keys = Array.from('abcdefgh', (c) => `0${c}`);
  map.ground(...keys);
  map.load('roads', '0');
  map.frame();
  map.load('roads', '0');
  assert.deepEqual(map.frame(), keys.slice(0, BUDGET));
  assert.equal(map.stale().length, keys.length - BUDGET, 'останалите са със старата текстура');
  assert.equal(map.repaints, 1, 'и искат още един кадър');
  map.ground(...keys, '1a', '1b');
  assert.deepEqual(map.frame().sort(), ['0d', '1a', '1b'], 'новата земя не чака и влиза в сметката');
  map.frame();
  assert.deepEqual([map.frame(), map.stale(), map.repaints], [['0h'], [], 0]);

  map.load('roads', '0');
  map.moving = false;
  assert.deepEqual(map.frame(), keys);
  assert.deepEqual([map.stale(), map.repaints], [[], 0]);
});

test('дебелината на улиците следва мащаба: в движение само при видима разлика, в покой навсякъде', () => {
  const map = createMap(), keys = Array.from('abcdefg', (c) => `0${c}`);
  map.ground('0a', '0b');
  map.load('roads', '0a');
  map.load('roads', '0b');
  map.frame(15);
  map.ground(...keys);
  map.frame(15.25);
  assert.deepEqual(map.frame(15 + STALE), [], 'дотук старите улици стават');
  assert.equal(map.repaints, 0);

  map.load('roads', '0g');
  assert.deepEqual(map.frame(15.8).sort(), ['0a', '0b', '0g'], 'първо новото, после най-отдалеченото по мащаб');
  assert.equal(map.repaints, 1);
  assert.deepEqual(map.zooms(), [15.8, 15.8, 15.25, 15.25, 15.25, 15.25, 15.8]);
  assert.deepEqual(map.frame(15.8), ['0c', '0d', '0e']);
  assert.deepEqual([map.frame(15.8), map.repaints], [['0f'], 0]);

  assert.deepEqual(map.frame(15.9), []);
  map.moving = false;
  map.load('roads', '0', {});
  map.load('roads', '0');
  assert.deepEqual([map.frame(15.9), map.stale(), map.repaints], [keys, [], 0], 'новото в покой е наведнъж');
  assert.deepEqual([map.frame(15.905), map.repaints], [[], 0], 'разлика, която никой не вижда');
  let frames = 1;
  for (assert.equal(map.frame(16).length, BUDGET); map.repaints; frames++) map.frame(16);
  assert.deepEqual([frames, map.zooms()], [Math.ceil(keys.length / BUDGET), keys.map(() => 16)], 'на порции, докато всички станат точни');
  assert.deepEqual(map.frame(16), []);
});

test('пунктирите, рисувани насред преливането между два мащаба, се дорисуват в покой, след като то свърши', () => {
  const map = createMap(), keys = Array.from('abcde', (c) => `0${c}`);
  map.ground(...keys);
  map.load('roads', '0');
  map._crossFadingFactor = 0.4;
  map.frame(16);
  map.moving = false;
  map._crossFadingFactor = 0.8;
  assert.deepEqual(map.frame(16), [], 'докато прелива, не се рисува във всеки кадър');
  map._crossFadingFactor = 1;
  map.moving = true;
  assert.deepEqual(map.frame(16), [], 'и в движение не си струва');
  map.moving = false;
  assert.deepEqual([map.frame(16), map.repaints], [keys.slice(0, BUDGET), 1]);
  assert.deepEqual([map.frame(16), map.repaints], [keys.slice(BUDGET), 0]);
  assert.deepEqual(map.frame(16), []);
});

test('смяна на стила изхвърля всички текстури и в движение, а слой, скрит от мащаба, на порции', () => {
  const map = createMap();
  map.ground('0a', '0b', '0c', '0d', '0e');
  map.load('roads', '0');
  map.frame();
  map.terrain.tileManager.freeRtt();
  assert.equal(map.frame().length, 5);
  map.style._layers.park.hidden = true;
  assert.equal(map.frame().length, BUDGET);
});

test('след спиране земята е същата като в библиотеката, а прерисуванията са по-малко', () => {
  let seed = 5;
  const upTo = (n) => Math.floor((seed = (seed * 16807) % 2147483647) / 2147483647 * n);
  const calm = createMap(), plain = createMap({ calm: false }), maps = [plain, calm], count = [0, 0];
  const keys = [...'01'].flatMap((a) => [...'abcd'].map((b) => a + b));
  for (let step = 0; step < 500; step++) {
    const moving = step % 20 !== 19, from = upTo(5), shown = keys.slice(from, from + 4);
    const loads = Array.from({ length: upTo(3) }, () => [['roads', 'names'][upTo(2)], ['0', '1', ...keys][upTo(10)], upTo(4) ? undefined : {}]);
    maps.forEach((map, i) => {
      map.moving = moving;
      if (step % 5 === 0) map.ground(...shown);
      for (const [source, key, empty] of loads) map.load(source, key, empty);
      if (step % 60 === 30) map.style.tileManagers.roads.revision++;
      count[i] += map.frame().length;
    });
    if (!moving) assert.deepEqual([calm.stale(), calm.shown()], [[], plain.shown()], `стъпка ${step}`);
  }
  assert.ok(count[1] < 0.75 * count[0], `${count[1]} срещу ${count[0]} прерисувания`);
});

test('при повече плочки, отколкото са текстурите, никоя не показва чужда картина', () => {
  const calm = createMap({ size: 3 }), plain = createMap({ size: 3, calm: false });
  for (const map of [calm, plain]) {
    map.ground('0a', '0b', '1a', '1b');
    for (const key of ['0a', '0b', '1a', '1b']) map.load('roads', key);
    map.frame();
  }
  for (let i = 0; i < 6; i++) {
    assert.deepEqual(calm.frame(), plain.frame());
    assert.deepEqual(calm.stale(), []);
  }
  calm.ground('0a');
  assert.deepEqual(calm.frame(15 + 0.8 * STALE), ['0a'], 'текстурата ѝ вече е на друга');
  assert.deepEqual(calm.frame(15 + 1.6 * STALE), [], 'и мащабът се брои от новото рисуване');
});

test('готовността на текстурата не се пита от видеокартата, освен при загубен контекст', () => {
  const { gl } = createMap();
  assert.equal(gl.checkFramebufferStatus(), gl.FRAMEBUFFER_COMPLETE);
  gl.lost = true;
  assert.equal(gl.checkFramebufferStatus(), gl.FRAMEBUFFER_UNSUPPORTED);
});

test('без релеф или без тези методи картата остава недокосната', () => {
  assert.doesNotThrow(() => calmGround({ painter: { renderToTexture: null }, terrain: null }));
  const other = { painter: { renderToTexture: {}, context: { gl: {} } }, terrain: { tileManager: {} } };
  calmGround(other);
  assert.deepEqual(other.painter.context.gl, {});
});
