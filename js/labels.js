// Надписите на картата, без да спират кадъра.
//
//   calmLabels(map)   // веднъж, след като слоевете са добавени (tuneMap в phone.js)
//
// MapLibre 5.24.1 мести надписите на два пъти: подрежда ги (Placement) по малко на кадър, после наведнъж
// записва кои се виждат. Две неща там спират кадъра за 10–20 мс, когато идват плочки с хиляди надписи, а третото
// е излишна работа във всеки кадър:
//
//   1. При всяка нова плочка и на всеки 0,3 с видимостта се записва наново за всички надписи, а почти винаги е
//      същата. Тук се преглеждат само плочките, за които нещо се е сменило, и се записват само сменените надписи.
//   2. Подредбата трябва да спира след 2 мс, но проверява времето чак след цяла плочка. Тук върви на порции.
//   3. Имената по улиците се нареждат буква по буква при всяко рисуване. Почти всички са скрити и буквите им само
//      се пращат извън екрана. Тук това става веднъж, а не във всеки кадър.
//
// Резултатът е същият, както без този файл (tests/labels.test.mjs). Кукичките са по имената на методите във
// вградената библиотека; ако нова версия ги няма, картата работи без тях, а тестът казва да се проверят.
import { classOf, replace } from './map-memory.js?v=5b881977';

export const HOOKS = {
  placement: ['updateLayerOpacities', 'updateBucketOpacities', 'getBucketParts', 'placeLayerBucketPart'],
  painter: ['renderLayer'],
};
const PORTION = 200; // надписи: под половин милисекунда

/** Имат ли обща точка две плочки от различен мащаб. Само такива могат да имат един и същ надпис. */
export function touch({ tileID: a }, { tileID: b }) {
  if (a.wrap !== b.wrap || a.overscaledZ === b.overscaledZ) return false;
  const [far, near] = a.canonical.z < b.canonical.z ? [a.canonical, b.canonical] : [b.canonical, a.canonical];
  const k = 2 ** (near.z - far.z);
  return near.x + 1 >= far.x * k && near.x <= (far.x + 1) * k && near.y + 1 >= far.y * k && near.y <= (far.y + 1) * k;
}

const equal = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

/** Как изглежда текстът или иконата на надпис: 0 е скрит, над 1 се рисува. При същото число и записът е същият. */
const look = ({ opacity, placed }) => (opacity || placed ? 1 + 2 * Math.floor(opacity * 127) + (placed ? 1 : 0) : 0);
const lookOf = ({ text, icon }) => look(text) << 9 | look(icon);

/** Надписите на плочка: номерата им, къде в записа започват буквите и иконата на всеки и как изглеждат сега. */
function contentOf({ symbolInstances: all }) {
  const n = all.length, ids = new Uint32Array(n), texts = new Uint32Array(n + 1), icons = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) {
    const label = all.get(i);
    ids[i] = label.crossTileID;
    texts[i + 1] = texts[i] + (label.numHorizontalGlyphVertices + label.numVerticalGlyphVertices) / 4;
    icons[i + 1] = icons[i] + (label.numIconVertices + label.numVerticalIconVertices) / 4;
  }
  return { ids, texts, icons, looks: null };
}

/** Дали видът на надписите зависи само от числото горе: без подредба по екрана, избор на страна и вертикален текст. */
const isPlain = (bucket) => !bucket.sortFeaturesByY && !bucket.allowVerticalPlacement && !bucket.hasDebugData()
  && !['text-variable-anchor', 'text-variable-anchor-offset'].some((name) => bucket.layers[0]._unevaluatedLayout.hasValue(name));

function hideAll({ opacityVertexArray: written, placedSymbolArray: all }, count) {
  written.clear();
  written.resize(count);
  written.uint32.fill(0, 0, count);
  for (let i = 0; i < all.length; i++) all.get(i).hidden = 1;
}

/**
 * Записва само надписите, които вече изглеждат различно. Записва ги самата библиотека (updateBucketOpacities):
 * подава ѝ се плочката само с тях, а числата отиват на истинските си места. Новата плочка започва цялата скрита.
 */
function writeChanged(placement, bucket, content, seen, tile) {
  const { ids, texts, icons } = content, { opacities } = placement, fresh = !content.looks, changed = [];
  const looks = content.looks ??= new Uint32Array(ids.length);
  const parts = [[bucket.text, texts, 9], [bucket.icon, icons, 0]];
  if (fresh) for (const [part, starts] of parts) hideAll(part, starts[ids.length]);

  const write = (labels) => {
    const next = [0, 0];
    const [text, icon] = parts.map(([part], k) => Object.create(part, {
      // Дължината остава тази на цялата плочка: накрая библиотеката я сверява с броя на буквите.
      opacityVertexArray: { value: Object.create(part.opacityVertexArray, {
        clear: { value() {} },
        emplaceBack: { value: (opacity) => part.opacityVertexArray.emplace(next[k]++, opacity) },
      }) },
      opacityVertexBuffer: { value: null }, // праща се веднъж, накрая
    }));
    const get = (i) => {
      next[0] = texts[labels[i]];
      next[1] = icons[labels[i]];
      return bucket.symbolInstances.get(labels[i]);
    };
    const some = { text: { value: text }, icon: { value: icon }, symbolInstances: { value: { length: labels.length, get } } };
    placement.updateBucketOpacities(Object.create(bucket, some), tile.tileID, seen, tile.collisionBoxArray);
  };

  let unplaced; // каквото библиотеката дава на надпис, който още не е подреждан: едно и също за всички в плочката
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    let now = 0; // повторен надпис е скрит
    if (!seen[id]) {
      if (!opacities[id] && !unplaced) {
        write([i]);
        unplaced = opacities[id];
        looks[i] = lookOf(unplaced);
        continue;
      }
      now = lookOf(opacities[id] ??= unplaced);
    }
    if (now === looks[i]) continue;
    looks[i] = now;
    changed.push(i);
  }
  if (changed.length) write(changed);
  for (const [part, starts, shift] of parts) {
    part.hasVisibleVertices = looks.some((value, i) => (value >> shift & 511) > 1 && starts[i + 1] > starts[i]);
    part.opacityVertexBuffer?.updateData(part.opacityVertexArray);
  }
}

/**
 * Дали надпис се вижда зависи от разположението и от това дали същият надпис (crossTileID) е и в по-предна плочка:
 * тогава е повторен и се скрива. Докато разположението и повторените са същите, и резултатът е същият.
 */
function skipSettled(prototype, lastNumber) {
  const settled = new WeakMap(); // слой → надписите му в показаните плочки: за кое разположение са сметнати
  let list, earlier; // слоевете на един източник питат един след друг с един и същ списък плочки
  let seen, visited = new Set(); // номерата от по-предните плочки; различни слоеве нямат общи
  replace(prototype, 'updateLayerOpacities', () => function (layer, tiles) {
    if (list !== tiles) {
      list = tiles;
      earlier = tiles.map((tile, i) => tiles.slice(0, i).filter((other) => touch(tile, other)));
    }
    if (visited.has(layer)) {
      visited = new Set();
      seen = null;
    }
    visited.add(layer);
    const before = settled.get(layer), now = new Map(), marked = new Set();
    tiles.forEach((tile, i) => {
      const labels = tile.getBucket(layer);
      if (!labels || !tile.latestFeatureIndex || labels.layerIds[0] !== layer.id) return;
      const known = before?.get(labels), same = known?.placement === this;
      const others = earlier[i].map((other) => other.getBucket(layer)).filter((other) => now.has(other));
      const state = { placement: this, others, content: known?.content ?? contentOf(labels), twins: known?.twins };
      now.set(labels, state);
      if (same && equal(known.others, others)) return;
      seen ??= new Array(lastNumber() + 1); // с готов размер: обектът на MapLibre се преоразмерява през цялото време
      for (const other of others) if (!marked.has(other)) {
        marked.add(other);
        for (const id of now.get(other).content.ids) seen[id] = true;
      }
      state.twins = state.content.ids.filter((id) => seen[id]);
      if (same && equal(known.twins, state.twins)) return;
      if (isPlain(labels)) writeChanged(this, labels, state.content, seen, tile);
      else this.updateBucketOpacities(labels, tile.tileID, seen, tile.collisionBoxArray);
    });
    settled.set(layer, now); // плочка, която се е скрила и пак се е показала, се смята наново
  });
}

/** Разопакова рамките само на надписите от start до end; deserializeCollisionBoxes го прави за цялата плочка. */
function unpackBoxes(bucket, collisionBoxArray, start, end) {
  const { symbolInstances: all } = bucket, boxes = bucket.collisionArrays ??= new Array(all.length);
  while (start < end && boxes[start]) start++;
  if (start >= end) return;
  const some = Object.create(bucket, {
    symbolInstances: { value: { length: end - start, get: (i) => all.get(start + i) } },
    collisionArrays: { value: null, writable: true },
  });
  some.deserializeCollisionBoxes(collisionBoxArray);
  some.collisionArrays.forEach((box, i) => { boxes[start + i] = box; });
}

/** Плочка с 6000 надписа се подрежда за 10 мс. На порции подредбата е същата, но спира навреме. */
function placeInPortions(prototype) {
  replace(prototype, 'getBucketParts', (original) => function (parts, ...args) {
    const from = parts.length;
    original.call(this, parts, ...args);
    for (const part of parts.splice(from)) {
      const { symbolInstanceStart: start, symbolInstanceEnd: end, parameters: { bucket, layout } } = part;
      const whole = bucket.justReloaded || layout.get('symbol-z-order') === 'viewport-y', step = whole ? Infinity : PORTION;
      for (let i = start; i === start || i < end; i += step) {
        parts.push({ ...part, symbolInstanceStart: i, symbolInstanceEnd: Math.min(i + step, end) });
      }
    }
  });
  replace(prototype, 'placeLayerBucketPart', (original) => function (part, ...args) {
    const { bucket, collisionBoxArray } = part.parameters;
    if (collisionBoxArray) unpackBoxes(bucket, collisionBoxArray, part.symbolInstanceStart, part.symbolInstanceEnd);
    return original.call(this, part, ...args);
  });
}

const SKIPPED = { hidden: true, numGlyphs: 0 };

/** Имената в плочка, както ги чете рисуването: скрито, чиито букви вече са извън екрана, се прескача. */
function drawnLabels({ placedSymbolArray: all, dynamicLayoutVertexArray: written }) {
  const away = new Uint8Array(all.length);
  return { length: all.length, get(i) {
    const label = all.get(i);
    if (label.hidden && away[i]) {
      written.length += 4 * label.numGlyphs; // мястото му в записа остава, каквото е
      return SKIPPED;
    }
    away[i] = label.hidden;
    return label;
  } };
}

function skipHidden(prototype) {
  const drawn = new WeakMap();
  replace(prototype, 'renderLayer', (original) => function (painter, tiles, layer, coords, ...args) {
    const along = coords && layer.type === 'symbol' && layer.layout.get('symbol-placement') !== 'point';
    const parts = (along ? coords : []).map((id) => tiles.getTile(id).getBucket(layer)).filter(Boolean)
      .flatMap(({ text, icon }) => [text, icon]);
    const all = parts.map((part) => part.placedSymbolArray);
    for (const part of parts) {
      if (!drawn.has(part)) drawn.set(part, drawnLabels(part));
      part.placedSymbolArray = drawn.get(part);
    }
    try {
      return original.call(this, painter, tiles, layer, coords, ...args);
    } finally {
      parts.forEach((part, i) => { part.placedSymbolArray = all[i]; });
    }
  });
}

export function calmLabels(map) {
  const painter = classOf(map.painter, HOOKS.painter);
  if (painter) skipHidden(painter);
  // Първото разположение, а с него и класът, идва чак с първия кадър.
  map.once('render', () => {
    const placement = classOf(map.style?.placement, HOOKS.placement);
    if (!placement) return;
    skipSettled(placement, () => map.style?.crossTileSymbolIndex?.crossTileIDs?.maxCrossTileID ?? 0);
    placeInPortions(placement);
  });
}
