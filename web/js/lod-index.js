// Опростяване на модел за изглед отдалеч: върховете в едно кубче със страна cell (метри) стават един,
// а триъгълниците, които се свиват до линия или точка, отпадат. Без three.js и DOM, защото работи и в
// отделна нишка (lod-worker.js). Тестове: tests/lod.test.mjs.

const MIN_AREA = 0.7; // дял от лицето на частта, който остава след опростяването
const FINEST = 0.1; // под това кубче вече не се смалява

/** Хеш таблица с отворено адресиране: за нов ключ помни подадения номер, за познат връща първия. */
function createTable(size) {
  let capacity = 16;
  while (capacity < size * 2) capacity *= 2;
  const slots = new Int32Array(capacity);
  const keys = new Float64Array(capacity);
  function lookup(key, value) {
    let at = Math.imul(key % 4294967296 | 0, 0x9e3779b1) ^ Math.imul(key / 4294967296 | 0, 0x85ebca6b);
    at = (at ^ (at >>> 15)) & (capacity - 1);
    while (slots[at] !== -1) {
      if (keys[at] === key) return slots[at];
      at = (at + 1) & (capacity - 1);
    }
    keys[at] = key;
    return (slots[at] = value);
  }
  return { lookup, clear: () => slots.fill(-1) };
}

/** Удвоеното лице на триъгълника. */
function area(p, a, b, c) {
  a *= 3; b *= 3; c *= 3;
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
  const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

/**
 * position и normal са масиви по три числа на връх, index може да липсва.
 * Връща:
 *   source[i] от кой стар връх е новият връх i. Върховете от едно кубче с различна посока на нормалата
 *             остават отделни: ръбовете са остри, а стъклото, което е на сантиметри пред стената, не
 *             потъва в нея
 *   index     триъгълниците
 *   kept      делът на лицето, който е останал
 */
function cluster({ position, normal, index }, cell, scratch) {
  const count = position.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const axis = i % 3;
    if (position[i] < min[axis]) min[axis] = position[i];
    if (position[i] > max[axis]) max[axis] = position[i];
  }
  const width = Math.floor((max[0] - min[0]) / cell) + 1;
  const depth = Math.floor((max[1] - min[1]) / cell) + 1;
  // Двете обхождания ползват една таблица. След първото всички
  // номера на кубчета са в cells и старите ключове вече не трябват.
  const { table, cells, corners, triangles, renumbered } = scratch;
  table.clear();
  for (let i = 0, o = 0; i < count; i++, o += 3) {
    cells[i] = table.lookup(Math.floor((position[o] - min[0]) / cell)
      + width * (Math.floor((position[o + 1] - min[1]) / cell)
        + depth * Math.floor((position[o + 2] - min[2]) / cell)), i);
  }
  table.clear();
  for (let i = 0, o = 0; i < count; i++, o += 3) {
    corners[i] = normal ? table.lookup(cells[i] * 27 + Math.round(normal[o]) + 1
      + 3 * (Math.round(normal[o + 1]) + 1) + 9 * (Math.round(normal[o + 2]) + 1), i) : cells[i];
  }

  const total = index ? index.length : count;
  renumbered.fill(-1);
  const source = [];
  let length = 0, before = 0, after = 0;
  for (let i = 0; i + 2 < total; i += 3) {
    const a = index ? index[i] : i, b = index ? index[i + 1] : i + 1, c = index ? index[i + 2] : i + 2;
    before += area(position, a, b, c);
    if (cells[a] === cells[b] || cells[b] === cells[c] || cells[c] === cells[a]) continue;
    after += area(position, corners[a], corners[b], corners[c]);
    for (const old of [a, b, c]) {
      const corner = corners[old];
      if (renumbered[corner] < 0) {
        renumbered[corner] = source.length;
        source.push(corner);
      }
      triangles[length++] = renumbered[corner];
    }
  }
  return {
    source: Uint32Array.from(source),
    index: source.length < 65536 ? Uint16Array.from(triangles.subarray(0, length)) : triangles.slice(0, length),
    kept: before ? after / before : 1,
  };
}

/**
 * Опростява частта с кубче cell. Ако така се губи много от лицето ѝ (тухлени ивици, рамки на прозорци),
 * сградата би сменила цвета си отдалеч: тогава кубчето се смалява наполовина, докато лицето остане.
 */
export function simplify(part, cell) {
  // При повторен опит с по-малко кубче размерът на входа остава същият.
  const count = part.position.length / 3;
  const scratch = {
    table: createTable(count), cells: new Uint32Array(count), corners: new Uint32Array(count),
    triangles: new Uint32Array(part.index?.length ?? count), renumbered: new Int32Array(count),
  };
  let result = cluster(part, cell, scratch);
  while (result.kept < MIN_AREA && cell > FINEST) {
    cell /= 2;
    result = cluster(part, cell, scratch);
  }
  return result;
}

const pick = ({ array, itemSize }, from) => {
  const out = new array.constructor(from.length * itemSize);
  for (let i = 0; i < from.length; i++) {
    for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = array[from[i] * itemSize + k];
  }
  return out;
};

/** Частите с една повърхност в една геометрия, в координатите на модела, с цвета във върховете. */
function join(surface, members) {
  const vertices = members.reduce((sum, { source }) => sum + source.length, 0);
  // По четири числа на връх, за да са подравнени; четвъртото не се ползва.
  const position = new Float32Array(vertices * 3), normal = new Int8Array(vertices * 4), color = new Uint16Array(vertices * 4);
  const index = new (vertices < 65536 ? Uint16Array : Uint32Array)(members.reduce((sum, m) => sum + m.index.length, 0));
  let first = 0, next = 0;
  for (const { attributes, source, index: triangles, joined: { matrix: m, normalMatrix: n, color: tint, mirrored } } of members) {
    const p = attributes.position.array, q = attributes.normal.array;
    for (let i = 0; i < source.length; i++) {
      const o = (first + i) * 3, u = (first + i) * 4, a = source[i] * 3, turned = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        position[o + k] = m[k] * p[a] + m[k + 4] * p[a + 1] + m[k + 8] * p[a + 2] + m[k + 12];
        turned[k] = n[k] * q[a] + n[k + 3] * q[a + 1] + n[k + 6] * q[a + 2];
        color[u + k] = Math.round(Math.min(1, Math.max(0, tint[k])) * 65535);
      }
      const length = Math.hypot(...turned) || 1;
      for (let k = 0; k < 3; k++) normal[u + k] = Math.round(turned[k] / length * 127);
    }
    // При огледална част three.js обръща лицата; в общата геометрия това става с реда на върховете.
    for (let i = 0; i < triangles.length; i += 3) {
      index[next++] = first + triangles[i];
      index[next++] = first + triangles[mirrored ? i + 2 : i + 1];
      index[next++] = first + triangles[mirrored ? i + 1 : i + 2];
    }
    first += source.length;
  }
  return { surface, attributes: { position, normal, color }, index };
}

/**
 * Един вариант на модел. parts = [{ attributes: { име: { array, itemSize } }, index, joined }];
 * joined = { surface, matrix, normalMatrix, color, mirrored } е за частите, които се сливат.
 * Връща single (по една геометрия за останалите части, на същите места) и joined (слетите).
 */
export function makeVariant({ cell, parts }) {
  const groups = new Map();
  const single = parts.map((part) => {
    const { attributes, index, joined } = part;
    const result = simplify({ position: attributes.position.array, normal: attributes.normal?.array, index }, cell);
    if (!joined) {
      return { index: result.index, attributes: Object.fromEntries(Object.entries(attributes)
        .map(([name, attribute]) => [name, pick(attribute, result.source)])) };
    }
    if (!groups.has(joined.surface)) groups.set(joined.surface, []);
    if (result.index.length) groups.get(joined.surface).push({ ...part, ...result });
    return null;
  });
  return { single, joined: [...groups].filter(([, members]) => members.length).map(([surface, members]) => join(surface, members)) };
}

const PIECE = 1 << 18; // числа в едно парче: 1 MB

/** Същата задача с map(масив) на мястото на всеки масив. */
const mapArrays = ({ cell, parts }, map) => ({ cell, parts: parts.map(({ attributes, index, joined }) => ({
  joined, index: map(index),
  attributes: Object.fromEntries(Object.entries(attributes).map(([name, { array, itemSize }]) => [name, { array: map(array), itemSize }])),
})) });

/**
 * Задачата за makeVariant като малки съобщения към нишката. Моделът е до 20 MB и копирането му наведнъж
 * спира телефона за десетки милисекунди.
 */
export function* inPieces(job) {
  const arrays = [];
  const bare = mapArrays(job, (array) => array && arrays.push(array) - 1);
  for (const [number, array] of arrays.entries()) {
    for (let at = 0; !at || at < array.length; at += PIECE) yield { number, at, length: array.length, piece: array.slice(at, at + PIECE) };
  }
  yield { bare };
}

/** Другият край: връща цялата задача с последното съобщение, а дотогава null. */
export function collector() {
  let arrays = [];
  return ({ number, at, length, piece, bare }) => {
    if (piece) {
      arrays[number] ??= new piece.constructor(length);
      arrays[number].set(piece, at);
      return null;
    }
    const whole = arrays;
    arrays = [];
    return mapArrays(bare, (i) => whole[i]);
  };
}
