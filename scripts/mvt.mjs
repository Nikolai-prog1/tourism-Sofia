// Четене на векторни плочки (Mapbox Vector Tile 2.1), само колкото е нужно на build_trees.mjs.
//
//   decodeTile(buf)               слоевете: { name, extent, keys, values, features }
//   properties(layer, feature)    свойствата на обекта: { име: стойност }
//   featureRings(geometry)        пръстените или линиите му в координати на плочката

class Reader {
  constructor(buf) { this.buf = buf; this.pos = 0; }
  done() { return this.pos >= this.buf.length; }
  varint() {
    let result = 0, shift = 0, byte;
    do {
      byte = this.buf[this.pos++];
      result += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return result;
  }
  field() {
    const key = this.varint();
    return [Math.floor(key / 8), key % 8];
  }
  bytes() {
    const length = this.varint();
    const start = this.pos;
    this.pos += length;
    return this.buf.subarray(start, this.pos);
  }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) this.bytes();
    else if (wire === 5) this.pos += 4;
    else throw new Error(`Непознат вид поле ${wire}`);
  }
}

function decodeFeature(buf) {
  const r = new Reader(buf);
  const feature = { id: undefined, tags: [], type: 0, geometry: Buffer.alloc(0) };
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 1) feature.id = r.varint();
    else if (field === 2 && wire === 2) {
      const packed = new Reader(r.bytes());
      while (!packed.done()) feature.tags.push(packed.varint());
    } else if (field === 2) feature.tags.push(r.varint());
    else if (field === 3) feature.type = r.varint();
    else if (field === 4) feature.geometry = Buffer.from(r.bytes());
    else r.skip(wire);
  }
  return feature;
}

function decodeLayer(buf) {
  const r = new Reader(buf);
  const layer = { version: 1, name: '', extent: 4096, keys: [], values: [], features: [] };
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 15) layer.version = r.varint();
    else if (field === 1) layer.name = Buffer.from(r.bytes()).toString('utf8');
    else if (field === 2) layer.features.push(decodeFeature(r.bytes()));
    else if (field === 3) layer.keys.push(Buffer.from(r.bytes()).toString('utf8'));
    else if (field === 4) layer.values.push(Buffer.from(r.bytes()));
    else if (field === 5) layer.extent = r.varint();
    else r.skip(wire);
  }
  return layer;
}

/** Слоевете на плочката; всеки с keys, values (суровите съобщения Value) и features. */
export function decodeTile(buf) {
  const r = new Reader(buf);
  const layers = [];
  while (!r.done()) {
    const [field, wire] = r.field();
    if (field === 3) layers.push(decodeLayer(r.bytes()));
    else r.skip(wire);
  }
  return layers;
}

/** Стойността на свойство като число или текст (Value от MVT). */
function readValue(buf) {
  const r = new Reader(buf);
  const [field, wire] = r.field();
  if (field === 1) return Buffer.from(r.bytes()).toString('utf8');
  if (field === 2) return buf.readFloatLE(r.pos);
  if (field === 3) return buf.readDoubleLE(r.pos);
  const n = r.varint();
  if (field === 6) return n % 2 ? -(n + 1) / 2 : n / 2;
  if (wire === 0 && field === 4 && n >= 2 ** 63) return n - 2 ** 64;
  return n;
}

/** Свойствата на обект от слоя: { име: стойност }. */
export function properties(layer, feature) {
  const out = {};
  for (let i = 0; i + 1 < feature.tags.length; i += 2) {
    out[layer.keys[feature.tags[i]]] = readValue(layer.values[feature.tags[i + 1]]);
  }
  return out;
}

/** Пръстените на обекта в координати на плочката. */
export function featureRings(geometry) {
  const r = new Reader(geometry);
  const rings = [];
  let x = 0, y = 0, ring = null;
  while (!r.done()) {
    const command = r.varint();
    const id = command & 7, count = command >> 3;
    if (id === 7) continue;
    for (let i = 0; i < count; i++) {
      const dx = r.varint(), dy = r.varint();
      x += dx % 2 ? -(dx + 1) / 2 : dx / 2;
      y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
      if (id === 1) rings.push(ring = []);
      ring.push([x, y]);
    }
  }
  return rings;
}
