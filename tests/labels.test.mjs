// Надписите без спиране на кадъра (web/js/labels.js): същият резултат като на MapLibre с по-малко работа.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOOKS, calmLabels, touch } from '../web/js/labels.js';

const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');

test('вградената библиотека е тази, за която са кукичките', () => {
  assert.match(library.slice(0, 400), /v5\.24\.1\b/,
    'новата версия на MapLibre трябва да се сравни с web/js/labels.js: същите методи и същият смисъл');
  for (const name of [...Object.values(HOOKS).flat(), 'deserializeCollisionBoxes', 'hasDebugData', 'emplace', 'emplaceBack']) {
    assert.match(library, new RegExp(`[;{}]${name}\\(`), name);
  }
  for (const name of ['maxCrossTileID', 'symbolInstanceStart', 'symbolInstanceEnd', 'justReloaded', 'latestFeatureIndex',
    'opacityVertexArray', 'opacityVertexBuffer', 'hasVisibleVertices', 'placedSymbolArray', 'dynamicLayoutVertexArray', 'numGlyphs',
    'numHorizontalGlyphVertices', 'numVerticalGlyphVertices', 'numIconVertices', 'numVerticalIconVertices',
    'sortFeaturesByY', 'allowVerticalPlacement', '_unevaluatedLayout']) {
    assert.match(library, new RegExp(`\\b${name}\\b`), name);
  }
});

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const upTo = (n) => Math.floor(random() * n);

const tileID = (z, x, y, wrap = 0, overscaledZ = z) => ({ wrap, overscaledZ, canonical: { z, x, y }, key: [wrap, overscaledZ, x, y].join() });

test('общ надпис могат да имат само плочки от различен мащаб с обща точка', () => {
  const at = (...id) => ({ tileID: tileID(...id) });
  assert.ok(touch(at(14, 1, 1), at(15, 2, 2)), 'дете');
  assert.ok(touch(at(15, 2, 2), at(14, 1, 1)), 'редът няма значение');
  assert.ok(touch(at(14, 1, 1), at(15, 4, 3)), 'надпис на общия ръб е и в двете');
  assert.ok(touch(at(14, 1, 1), at(16, 8, 8)), 'и на общия ъгъл');
  assert.ok(!touch(at(14, 1, 1), at(15, 5, 3)));
  assert.ok(!touch(at(14, 1, 1), at(14, 2, 1)), 'в един мащаб номерата са различни');
  assert.ok(!touch(at(14, 1, 1), at(15, 2, 2, 1)), 'в другото копие на света');
  assert.ok(touch(at(14, 1, 1, 0, 15), at(14, 1, 1)), 'увеличената плочка при смяна на мащаба');
});

/* ---------- Placement, рисуването и плочките с тези части от MapLibre, които се закачат ---------- */

/** Числата за видеокартата, както StructArray: clear мести само края, а паметта расте при нужда и си пази старото. */
class Numbers {
  length = 0;
  uint32 = new Uint32Array(4);
  clear() { this.length = 0; }
  resize(n) {
    const old = this.uint32;
    if (n > old.length) (this.uint32 = new Uint32Array(2 * n)).set(old);
    this.length = n;
  }
  emplace(i, value) { this.uint32[i] = value; }
  emplaceBack(value) {
    this.resize(this.length + 1);
    this.emplace(this.length - 1, value);
  }
  get all() { return [...this.uint32.subarray(0, this.length)]; }
}

class Bucket {
  collisionArrays = null;
  text = { opacityVertexArray: new Numbers(), dynamicLayoutVertexArray: new Numbers(), hasVisibleVertices: false };
  icon = { opacityVertexArray: new Numbers(), dynamicLayoutVertexArray: new Numbers(), hasVisibleVertices: false };
  /** Всеки пети надпис е без текст, всеки трети има икона. free: надписите се виждат и преди да са подредени. */
  constructor(layer, labels) {
    this.layerIds = [layer.id];
    this.labels = labels;
    this.layers = [{ free: layer.free, _unevaluatedLayout: { hasValue: (name) => name === layer.anchor } }];
    const signs = [this.text, this.icon].map((part) => {
      const found = [];
      part.placedSymbolArray = { get length() { return found.length; }, get: (i) => found[i] };
      part.layoutVertexArray = { length: 0 };
      return (numGlyphs) => {
        part.layoutVertexArray.length += 4 * numGlyphs;
        return numGlyphs ? found.push({ hidden: 0, numGlyphs }) - 1 : -1;
      };
    });
    const all = labels.map((crossTileID) => {
      const letters = crossTileID % 5, icon = crossTileID % 3 ? 0 : 1;
      return { crossTileID, box: 10 * crossTileID, textIndex: signs[0](letters), iconIndex: signs[1](icon),
        numHorizontalGlyphVertices: 4 * letters, numVerticalGlyphVertices: 0, numIconVertices: 4 * icon, numVerticalIconVertices: 0 };
    });
    this.symbolInstances = { length: all.length, get: (i) => all[i] };
  }
  hasDebugData() { return Boolean(this.debug); }
  /** Буферите във видеокартата идват след първото смятане; после приемат само запис със същата дължина. */
  upload() {
    for (const part of [this.text, this.icon]) {
      part.opacityVertexBuffer ??= { updates: 0, data: part.opacityVertexArray.all, updateData(written) {
        assert.equal(written.length, this.data.length);
        this.data = written.all;
        this.updates++;
      } };
    }
  }
  /** Това, от което зависи картината. */
  get shown() {
    return [this.text, this.icon].map((part) => ({ written: part.opacityVertexArray.all, uploaded: part.opacityVertexBuffer?.data,
      visible: part.hasVisibleVertices, hidden: Array.from(part.placedSymbolArray, (_, i) => Number(part.placedSymbolArray.get(i).hidden)) }));
  }
  // Преписано от SymbolBucket; рамката на надпис зависи само от него.
  deserializeCollisionBoxes(boxes) {
    this.collisionArrays = [];
    for (let i = 0; i < this.symbolInstances.length; i++) this.collisionArrays.push(boxes[this.symbolInstances.get(i).box]);
  }
}

/** Както packOpacity: 0 е скрит, 1 и подреден е само единици, иначе по седем бита и един за „подреден“ в четири байта. */
function pack({ opacity, placed }) {
  if (opacity === 0 && !placed) return 0;
  if (opacity === 1 && placed) return 0xffffffff;
  return (2 * Math.floor(opacity * 127) + (placed ? 1 : 0)) * 0x01010101;
}

const LOOKS = [[0, false], [1, true], [0, true], [0.001, false], [0.5, true], [0.51, true], [0.5, false]].map(([opacity, placed]) => ({ opacity, placed }));

function makePlacement() {
  return class Placement {
    static computed = 0; // колко надписа е смятала библиотеката
    log = [];
    opacities = {};
    /** Видът на всеки надпис се сменя веднъж на 40 разположения; малко от тях още не са подреждани. */
    constructor(number) {
      for (let label = 0; label < 1000; label++) {
        const k = Math.floor((label * 31 + number) / 40);
        if ((label + number) % 23) this.opacities[label] = { text: LOOKS[k % 7], icon: LOOKS[(k + label) % 7] };
      }
    }
    // Двата цикъла и смятането на един надпис са като в библиотеката.
    updateLayerOpacities(layer, tiles) {
      const seen = {};
      for (const tile of tiles) {
        const bucket = tile.getBucket(layer);
        if (bucket && tile.latestFeatureIndex && layer.id === bucket.layerIds[0]) this.updateBucketOpacities(bucket, tile.tileID, seen, tile.collisionBoxArray);
      }
    }
    updateBucketOpacities({ text, icon, symbolInstances, layers: [{ free }] }, id, seen) {
      Placement.computed += symbolInstances.length;
      for (const part of [text, icon]) {
        part.opacityVertexArray.clear();
        part.hasVisibleVertices = false;
      }
      const twin = { text: LOOKS[0], icon: LOOKS[0] }, unplaced = free ? { text: LOOKS[1], icon: LOOKS[1] } : { text: LOOKS[0], icon: LOOKS[0] };
      for (let i = 0; i < symbolInstances.length; i++) {
        const label = symbolInstances.get(i), number = label.crossTileID;
        const state = seen[number] ? twin : this.opacities[number] ??= unplaced;
        seen[number] = true;
        for (const [part, look, vertices, index] of [[text, state.text, label.numHorizontalGlyphVertices, label.textIndex],
          [icon, state.icon, label.numIconVertices, label.iconIndex]]) {
          if (!vertices) continue;
          for (let k = 0; k < vertices / 4; k++) part.opacityVertexArray.emplaceBack(pack(look));
          part.hasVisibleVertices ||= pack(look) !== 0;
          part.placedSymbolArray.get(index).hidden = look.opacity === 0 && !look.placed ? 1 : 0;
        }
      }
      for (const part of [text, icon]) {
        part.opacityVertexBuffer?.updateData(part.opacityVertexArray);
        if (part.opacityVertexArray.length !== part.layoutVertexArray.length / 4) throw new Error('записът не е колкото буквите');
      }
    }
    getBucketParts(parts, layer, tile) {
      const bucket = tile.getBucket(layer);
      parts.push({ symbolInstanceStart: 0, symbolInstanceEnd: bucket.symbolInstances.length,
        parameters: { bucket, layout: { get: () => layer.order }, collisionBoxArray: tile.collisionBoxArray } });
    }
    placeLayerBucketPart({ symbolInstanceStart, symbolInstanceEnd, parameters: { bucket, collisionBoxArray } }) {
      if (!bucket.collisionArrays && collisionBoxArray) bucket.deserializeCollisionBoxes(collisionBoxArray);
      for (let i = symbolInstanceStart; i < symbolInstanceEnd; i++) this.log.push([bucket.symbolInstances.get(i).crossTileID, bucket.collisionArrays[i]]);
    }
  };
}

/** Карта с класа Placement, закачен от calmLabels, или без кукички. */
function mapWith(Placement, { calm, painter }) {
  const map = { painter, style: { placement: null, crossTileSymbolIndex: { crossTileIDs: { maxCrossTileID: 500 } } },
    once(type, handler) { this[type] = handler; } };
  if (calm) {
    calmLabels(map);
    map.style.placement = new Placement(0); // идва с първия кадър
    map.render();
  }
  return map;
}

/**
 * Надписи с места в една плочка от мащаб 14. Този на общ ръб е само в едната от двете плочки, защото в един мащаб
 * MapLibre дава всеки номер веднъж, но в различните мащаби е ту от едната, ту от другата страна.
 */
const places = Array.from({ length: 160 }, () => [upTo(17) / 16, upTo(17) / 16]);
const everyTile = [14, 15, 16].flatMap((z) => {
  const n = 2 ** (z - 14), tiles = Array.from({ length: n * n }, (_, i) => ({ z, x: i % n, y: Math.floor(i / n), labels: [] }));
  places.forEach(([u, v], label) => {
    const around = tiles.filter(({ x, y }) => u * n >= x && u * n <= x + 1 && v * n >= y && v * n <= y + 1);
    around[(label + z) % around.length].labels.push(label);
  });
  return tiles;
});

/** Същите плочки с отделни кофи за всяка от двете карти. */
function tilesFor(layers) {
  return everyTile.map(({ z, x, y, labels }) => {
    // Два слоя с различни номера: в MapLibre номерът на надпис е само за един слой.
    const buckets = new Map(layers.map((layer, k) => [layer, new Bucket(layer, labels.filter((label) => label % 2 === k))]));
    return { tileID: tileID(z, x, y), latestFeatureIndex: {}, buckets, getBucket: (layer) => buckets.get(layer) };
  });
}

test('кои надписи се виждат е същото като в библиотеката, а се смятат само променените', () => {
  const layers = [{ id: 'улици' }, { id: 'места', free: true }], Plain = makePlacement(), Calm = makePlacement();
  mapWith(Plain, { calm: false });
  mapWith(Calm, { calm: true });
  const plain = tilesFor(layers), calm = tilesFor(layers);
  let shown = new Set([0]), number = 1, a = new Plain(number), b = new Calm(number);
  for (let step = 0; step < 400; step++) {
    if (step % 3 === 0) for (let k = upTo(3); k >= 0; k--) { // идва или си отива плочка
      const i = upTo(everyTile.length);
      if (!shown.delete(i)) shown.add(i);
    }
    if (step % 7 === 0) { a = new Plain(++number); b = new Calm(number); } // ново разположение
    if (step % 50 === 49) { // презаредена плочка: нови кофи
      const i = upTo(everyTile.length);
      for (const tiles of [plain, calm]) for (const layer of layers) tiles[i].buckets.set(layer, new Bucket(layer, tiles[i].getBucket(layer).labels));
    }
    // Както getRenderableIds за надписите: от най-подробните към най-едрите.
    const order = [...shown].sort((i, j) => everyTile[j].z - everyTile[i].z || i - j);
    const [first, second] = [plain, calm].map((tiles) => order.map((i) => tiles[i]));
    for (const layer of layers) {
      a.updateLayerOpacities(layer, first);
      b.updateLayerOpacities(layer, second);
    }
    for (const i of order) for (const layer of layers) {
      const [one, other] = [plain, calm].map((tiles) => tiles[i].getBucket(layer));
      assert.deepEqual(other.shown, one.shown, `стъпка ${step}, плочка ${i}, ${layer.id}`);
      one.upload();
      other.upload();
    }
    assert.deepEqual(b.opacities, a.opacities, 'следващото разположение започва от същото');
  }
  assert.ok(Calm.computed < Plain.computed / 15, `${Calm.computed} от ${Plain.computed} надписа`);
});

test('където видът зависи и от друго, плочката се записва цяла от библиотеката', () => {
  const labels = Array.from({ length: 50 }, (_, i) => i);
  function computed(given, anchor) {
    const Calm = makePlacement(), layer = { id: 'икони', anchor }, bucket = Object.assign(new Bucket(layer, labels), given);
    mapWith(Calm, { calm: true });
    for (const number of [1, 2]) {
      new Calm(number).updateLayerOpacities(layer, [{ tileID: tileID(14, 1, 1), latestFeatureIndex: {}, getBucket: () => bucket }]);
      bucket.upload();
    }
    assert.deepEqual([bucket.text, bucket.icon].map((part) => part.opacityVertexBuffer.updates), [1, 1], 'праща се веднъж');
    return Calm.computed;
  }
  assert.ok(computed({}) < 60, 'иначе втория път се смятат само сменените');
  for (const given of [{ sortFeaturesByY: true }, { allowVerticalPlacement: true }, { debug: true }]) assert.equal(computed(given), 100, Object.keys(given)[0]);
  for (const anchor of ['text-variable-anchor', 'text-variable-anchor-offset']) assert.equal(computed({}, anchor), 100, anchor);
});

test('кадър, докато загубената графика се връща и картата е без стил, не е грешка', () => {
  const Calm = makePlacement(), layer = { id: 'места' }, map = mapWith(Calm, { calm: true });
  const bucket = new Bucket(layer, [0, 1, 2]);
  map.style = null;
  assert.doesNotThrow(() => new Calm(1).updateLayerOpacities(layer, [{ tileID: tileID(14, 1, 1), latestFeatureIndex: {}, getBucket: () => bucket }]));
});

test('подредбата върви на порции в същия ред и със същите рамки', () => {
  const Plain = makePlacement(), Calm = makePlacement(), boxes = Array.from({ length: 10000 }, (_, i) => ({ box: i }));
  mapWith(Calm, { calm: true });
  const labels = Array.from({ length: 950 }, (_, i) => (i * 37) % 950);
  function place(Placement, layer, given = {}) {
    const placement = new Placement(1), parts = [], bucket = Object.assign(new Bucket(layer, labels), given);
    placement.getBucketParts(parts, layer, { getBucket: () => bucket, collisionBoxArray: boxes });
    const unpacked = parts.map((part) => {
      placement.placeLayerBucketPart(part);
      return Object.keys(bucket.collisionArrays).length;
    });
    return { log: placement.log, parts: parts.length, unpacked, boxes: [...bucket.collisionArrays] };
  }
  const layer = { id: 'улици', order: 'auto' }, plain = place(Plain, layer), calm = place(Calm, layer);
  assert.deepEqual([plain.parts, calm.parts], [1, 5]);
  assert.deepEqual(calm.log, plain.log);
  assert.deepEqual(calm.boxes, plain.boxes);
  assert.deepEqual(calm.unpacked, [200, 400, 600, 800, 950], 'рамките се разопаковат според порцията');
  // Тук библиотеката гледа цялата плочка наведнъж: реда на екрана и надписите на презаредена плочка.
  assert.equal(place(Calm, { id: 'икони', order: 'viewport-y' }).parts, 1);
  assert.equal(place(Calm, layer, { justReloaded: true }).parts, 1);
});

/** Рисуването с двата цикъла, които нареждат буквите: updateLineLabels и hideGlyphs. */
function makePainter() {
  return class Painter {
    frame = 0;
    letters = 0; // колко букви е записал
    renderLayer(painter, tiles, layer, coords) {
      for (const id of coords ?? []) {
        const bucket = tiles.getTile(id).getBucket(layer);
        if (!bucket) continue;
        for (const { placedSymbolArray: all, dynamicLayoutVertexArray: written } of [bucket.text, bucket.icon]) {
          written.clear();
          for (let i = 0; i < all.length; i++) {
            const { hidden, numGlyphs } = all.get(i);
            this.letters += numGlyphs;
            for (let k = 0; k < 4 * numGlyphs; k++) written.emplaceBack(hidden ? 0xff800000 : 1000 * this.frame + 10 * i + k);
          }
        }
      }
      if (layer.broken) throw new Error('спря по средата');
      return 'нарисувано';
    }
  };
}

test('буквите на скрито име се записват веднъж, а местата на всички са същите като в библиотеката', () => {
  const layer = { id: 'улици', type: 'symbol', layout: { get: () => 'line' } }, labels = Array.from({ length: 120 }, (_, i) => i);
  const [plain, calm] = [false, true].map((isCalm) => {
    const Painter = makePainter(), painter = new Painter(), bucket = new Bucket(layer, labels);
    if (isCalm) mapWith(makePlacement(), { calm: true, painter });
    const tiles = { getTile: (id) => ({ getBucket: () => (id ? bucket : undefined) }) };
    return { painter, bucket, draw: (coords = [1, 0], given = layer) => painter.renderLayer(painter, tiles, given, coords) };
  });
  const signs = ({ bucket }) => [bucket.text, bucket.icon].map((part) => part.placedSymbolArray), own = signs(calm);
  for (let frame = 0; frame < 60; frame++) {
    for (let k = upTo(4); k > 0; k--) { // име се показва или се скрива
      const part = upTo(2), i = upTo(own[part].length), hidden = upTo(6) ? 1 : 0;
      for (const map of [plain, calm]) signs(map)[part].get(i).hidden = hidden;
    }
    if (!frame) for (const map of [plain, calm]) for (const all of signs(map)) for (let i = 0; i < all.length; i++) all.get(i).hidden = i % 10 ? 1 : 0;
    for (const map of [plain, calm]) {
      map.painter.frame = frame;
      assert.equal(map.draw(), 'нарисувано');
    }
    for (const part of ['text', 'icon']) {
      assert.deepEqual(calm.bucket[part].dynamicLayoutVertexArray.all, plain.bucket[part].dynamicLayoutVertexArray.all, `кадър ${frame}, ${part}`);
    }
  }
  assert.ok(calm.painter.letters < plain.painter.letters / 5, `${calm.painter.letters} от ${plain.painter.letters} букви`);

  assert.throws(() => calm.draw([1], { ...layer, broken: true }), /спря/);
  assert.deepEqual(signs(calm).map((all, i) => all === own[i]), [true, true], 'след рисуването плочката е със своите имена');
  assert.equal(calm.draw(null), 'нарисувано', 'слой без плочки');
  const before = calm.painter.letters, every = own.reduce((sum, all) => sum + Array.from(all, (_, i) => all.get(i).numGlyphs).reduce((a, b) => a + b), 0);
  calm.draw([1], { ...layer, layout: { get: () => 'point' } });
  assert.equal(calm.painter.letters - before, every, 'надписите на точка ги смята видеокартата; там нищо не се пипа');
});

test('имената и стрелките по улиците са през 250 пиксела, както по подразбиране, и се разреждат чак над мащаб 20', () => {
  // Плочките на подложката свършват на мащаб 14. Отблизо MapLibre повтаря всяко име по цялата плочка от 1,8 км, не само в
  // изгледа: с 250 пиксела на мащаб 22 това са 330 000 букви в една плочка.
  const text = readFileSync(new URL('../web/style/osm-liberty.json', import.meta.url), 'utf8'), { layers } = JSON.parse(text);
  const spacing = ['interpolate', ['exponential', 2], ['zoom'], 20, 250, 22, 1000];
  for (const id of ['road_label', 'road_one_way_arrow', 'road_one_way_arrow_opposite']) {
    assert.deepEqual(layers.find((layer) => layer.id === id).layout['symbol-spacing'], spacing, id);
  }
  assert.equal(text.match(/"symbol-spacing": \["interpolate"/g).length, 3, 'по веднъж в слой');
});

test('без тези методи картата остава недокосната', () => {
  class Other { updateLayerOpacities() { return 'старото'; } }
  const { updateLayerOpacities } = Other.prototype;
  const map = mapWith(Other, { calm: true, painter: {} });
  assert.deepEqual(map.painter, {});
  assert.equal(Other.prototype.updateLayerOpacities, updateLayerOpacities);
  map.style = null;
  assert.doesNotThrow(() => map.render());
});
