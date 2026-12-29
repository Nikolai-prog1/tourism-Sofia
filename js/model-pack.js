// Подробен модел като прости масиви: за пренасяне от отделната нишка (model-worker.js) и с по-малко части.
//
//   const { packed, buffers } = packModel(група, { merge: true });   // в нишката; buffers се прехвърлят
//   const group = unpackModel(packed);                                // на страницата
//
// Моделът има по една част на материал, 15–25 на сграда, и всяка е отделно извикване на видеокартата.
// При merge частите с обикновена повърхност в една и съща рамка стават една: цветът, грапавостта и
// металността им минават във върховете и общият материал (painted от surface.js) ги чете оттам. Местата са
// същите числа, затова видът не се сменя. Части със свой шейдър, текстура, прозрачност или цвят по
// върховете остават отделни; функциите не се пренасят, затова от свой шейдър се взима готовият текст.
//
// Еднаквите върхове стават един, а триъгълниците са на блокове по BLOCK с габарит (userData.blocks), за да
// не минава лъчът на мишката през всички (pick.js). Модел, който не може да се пренесе, дава грешка Unpackable
// и се строи на страницата. Тестове: tests/model-pack.test.mjs.
import * as THREE from '../vendor/three/three.module.js';
import { saving } from './phone.js?v=5b881977';
import { hidesPixels } from './pixels.js?v=5b881977';
import { isUsual, painted, WORN } from './surface.js?v=5b881977';

export const BLOCK = 256; // триъгълника
export class Unpackable extends Error {}

/* ---------- материали и текстури ---------- */

const SHADERS = { MeshStandardMaterial: 'physical', MeshBasicMaterial: 'basic', LineBasicMaterial: 'basic' };
const usual = Object.fromEntries(Object.keys(SHADERS).map((type) => [type, new THREE[type]()]));
const OWN = new Set(['uuid', 'version', 'userData', 'onBeforeCompile', 'customProgramCacheKey', '_listeners']);

/** Свойствата, различни от подразбиращите се, като прости данни. */
function describeMaterial(material, textureOf) {
  const { type, userData } = material, base = usual[type];
  if (!base) throw new Unpackable(`материал ${type}`);
  const values = {};
  for (const [name, value] of Object.entries(material)) {
    if (OWN.has(name) || value === base[name]) continue;
    if (value?.isTexture) values[name] = { texture: textureOf(value) };
    else if (value?.isColor || value?.isVector2) { if (!base[name] || !value.equals(base[name])) values[name] = { numbers: value.toArray() }; }
    else if (value === null || typeof value !== 'object') values[name] = value;
    else if (JSON.stringify(value) !== JSON.stringify(base[name])) throw new Unpackable(`свойство ${name} на ${type}`);
  }
  return { type, values, weathered: userData.weathered === true, shader: describeShader(material) };
}

function describeShader(material) {
  if (!Object.hasOwn(material, 'onBeforeCompile')) return null;
  const { vertexShader, fragmentShader } = THREE.ShaderLib[SHADERS[material.type]];
  const shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  if (Object.keys(shader.uniforms).length || shader.defines) throw new Unpackable('шейдър със свои променливи');
  return { key: material.customProgramCacheKey(), vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader };
}

function makeMaterial({ type, values, weathered, shader }, textures) {
  const material = new THREE[type]();
  for (const [name, value] of Object.entries(values)) {
    if (value?.numbers) material[name].fromArray(value.numbers);
    else if (value?.texture !== undefined) material[name] = textures[value.texture];
    else material[name] = value;
  }
  if (weathered) material.userData.weathered = true;
  if (shader) {
    material.onBeforeCompile = (target) => {
      target.vertexShader = shader.vertexShader;
      target.fragmentShader = shader.fragmentShader;
    };
    material.customProgramCacheKey = () => shader.key;
  }
  return material;
}

const TEXTURE = ['name', 'mapping', 'channel', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'format', 'internalFormat',
  'type', 'colorSpace', 'generateMipmaps', 'premultiplyAlpha', 'flipY', 'unpackAlignment', 'rotation'];

let hidden; // браузърът крие пикселите: моделът се строи на страницата, където платното отива цяло на видеокартата

/** Пикселите и настройките. Платното се чете в RGBA, а готовите данни остават в своя вид. */
function describeTexture(texture) {
  const { image, offset, repeat, center } = texture;
  const canvas = image?.getContext?.('2d');
  if (canvas && (hidden ??= hidesPixels((size) => new OffscreenCanvas(size, size)))) throw new Unpackable('скрити пиксели');
  const data = canvas ? new Uint8Array(canvas.getImageData(0, 0, image.width, image.height).data) : image?.data?.slice?.();
  if (!data || texture.mipmaps?.length) throw new Unpackable('текстура без пиксели');
  return { data, width: image.width, height: image.height, offset: offset.toArray(), repeat: repeat.toArray(), center: center.toArray(),
    settings: Object.fromEntries(TEXTURE.map((name) => [name, texture[name]])) };
}

/** Същата картина наполовина: всеки пиксел е средното от четири. */
export function halved({ data, width, height }) {
  const channels = data.length / (width * height), out = new data.constructor(data.length / 4), row = width * channels;
  for (let y = 0, to = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      for (let k = 0, at = y * row + x * channels; k < channels; k++, at++, to++) {
        out[to] = (data[at] + data[at + channels] + data[at + row] + data[at + row + channels]) / 4;
      }
    }
  }
  return { data: out, width: width / 2, height: height / 2 };
}

function makeTexture({ offset, repeat, center, settings, ...image }) {
  // В пестеливия режим големите картини са наполовина: четири пъти по-малко памет и на страницата, и на видеокартата.
  if (saving && image.width * image.height >= 256 ** 2 && !(image.width % 2 || image.height % 2)) image = halved(image);
  const texture = Object.assign(new THREE.DataTexture(image.data, image.width, image.height), settings);
  texture.offset.fromArray(offset);
  texture.repeat.fromArray(repeat);
  texture.center.fromArray(center);
  texture.needsUpdate = true;
  return texture;
}

/* ---------- геометрия ---------- */

const wordsOf = (array) => new Uint32Array((array instanceof Float32Array ? array.slice() : Float32Array.from(array)).buffer);

/** Еднаквите върхове стават един. words е по stride думи на връх; връща новия номер на всеки и кои остават. */
function weld(words, stride) {
  const count = words.length / stride;
  let size = 1024;
  while (size < count * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), renamed = new Uint32Array(count), kept = new Uint32Array(count);
  let unique = 0;
  for (let i = 0, at = 0; i < count; i++, at += stride) {
    let hash = 0;
    for (let k = 0; k < stride; k++) {
      hash = Math.imul(hash ^ words[at + k], 0x9e3779b1);
      hash ^= hash >>> 15;
    }
    for (hash &= size - 1; ; hash = (hash + 1) & (size - 1)) {
      const found = table[hash];
      if (found < 0) {
        table[hash] = renamed[i] = unique;
        kept[unique++] = i;
        break;
      }
      const other = kept[found] * stride;
      let k = 0;
      while (k < stride && words[other + k] === words[at + k]) k++;
      if (k === stride) {
        renamed[i] = found;
        break;
      }
    }
  }
  return { renamed, kept: kept.subarray(0, unique) };
}

/** Индексът на триъгълниците с новите номера, без тези със сляти върхове: те нямат лице. */
function triangles(index, unique) {
  let n = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    if (a === b || b === c || a === c) continue;
    index[n++] = a;
    index[n++] = b;
    index[n++] = c;
  }
  return unique > 65535 ? index.slice(0, n) : Uint16Array.from(index.subarray(0, n));
}

/** Габаритът и сферата, както ги смята three.js, и габаритите на блоковете. */
function boundsOf(position, index) {
  const box = new THREE.Box3().setFromArray(position), center = box.getCenter(new THREE.Vector3());
  let far = 0;
  for (let i = 0; i < position.length; i += 3) {
    far = Math.max(far, (position[i] - center.x) ** 2 + (position[i + 1] - center.y) ** 2 + (position[i + 2] - center.z) ** 2);
  }
  const blocks = new Float32Array(6 * Math.ceil(index.length / (3 * BLOCK)));
  for (let b = 0; b < blocks.length; b += 6) {
    blocks.fill(Infinity, b, b + 3).fill(-Infinity, b + 3, b + 6);
    const from = b / 6 * 3 * BLOCK, to = Math.min(index.length, from + 3 * BLOCK);
    for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) {
      const value = position[3 * index[i] + k];
      if (value < blocks[b + k]) blocks[b + k] = value;
      if (value > blocks[b + 3 + k]) blocks[b + 3 + k] = value;
    }
  }
  return { box: [...box.min.toArray(), ...box.max.toArray()], sphere: [...center.toArray(), Math.sqrt(far)], blocks };
}

/** Върховете kept от масива. */
function pickRows(array, itemSize, kept) {
  const out = new array.constructor(kept.length * itemSize);
  for (let i = 0; i < kept.length; i++) {
    for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = array[kept[i] * itemSize + k];
  }
  return out;
}

/** Отделна част: своите атрибути, без тези, които материалът не чете. */
function describeGeometry({ attributes, index, morphAttributes }, material, lines) {
  const textured = Object.values(material).some((value) => value?.isTexture);
  const unused = { normal: !material.isMeshStandardMaterial, uv: !textured, color: !material.vertexColors };
  const names = Object.keys(attributes).filter((name) => !unused[name]);
  const { count } = attributes.position;
  if (Object.keys(morphAttributes).length || names.some((name) => !attributes[name].array || attributes[name].isInterleavedBufferAttribute)) {
    throw new Unpackable('вид геометрия');
  }
  const stride = names.reduce((sum, name) => sum + attributes[name].itemSize, 0);
  const words = new Uint32Array(count * stride);
  let offset = 0;
  for (const name of names) {
    const { array, itemSize } = attributes[name], from = wordsOf(array);
    for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) words[i * stride + offset + k] = from[i * itemSize + k];
    offset += itemSize;
  }
  const { renamed, kept } = weld(words, stride);
  const order = index ? Uint32Array.from(index.array, (i) => renamed[i]) : renamed;
  const streams = Object.fromEntries(names.map((name) => {
    const { array, itemSize, normalized } = attributes[name];
    return [name, { array: pickRows(array, itemSize, kept), itemSize, normalized }];
  }));
  const at = streams.position.array;
  if (!(at instanceof Float32Array)) throw new Unpackable('вид на местата');
  const corners = lines ? order.slice() : triangles(order.slice(), kept.length);
  return { streams, index: corners, ...boundsOf(at, corners) };
}

/** Слети части: finish е нормалата и грапавостта, paint е цветът и кодът за металност и износване. */
function mergeGeometry(parts) {
  const count = parts.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const corners = parts.reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count, 0);
  const position = new Float32Array(3 * count), finish = new Int16Array(4 * count), paint = new Uint8Array(4 * count);
  const order = new Uint32Array(corners);
  let base = 0, filled = 0;
  for (const { geometry: { attributes, index }, material } of parts) {
    const n = attributes.position.count, normal = attributes.normal.array;
    const hex = material.color.getHex(), rough = Math.round(material.roughness * 32767);
    const code = Math.round(material.metalness * 100) + (material.userData.weathered ? WORN : 0);
    position.set(attributes.position.array, 3 * base);
    for (let i = 0; i < n; i++) {
      const at = 4 * (base + i);
      for (let k = 0; k < 3; k++) finish[at + k] = Math.round(THREE.MathUtils.clamp(normal[3 * i + k], -1, 1) * 32767);
      finish[at + 3] = rough;
      paint[at] = hex >> 16;
      paint[at + 1] = hex >> 8 & 255;
      paint[at + 2] = hex & 255;
      paint[at + 3] = code;
    }
    for (let i = 0; i < (index ? index.count : n); i++) order[filled++] = base + (index ? index.array[i] : i);
    base += n;
  }
  const words = new Uint32Array(6 * count), at = new Uint32Array(position.buffer), smooth = new Uint32Array(finish.buffer);
  const shades = new Uint32Array(paint.buffer);
  for (let i = 0; i < count; i++) {
    words.set([at[3 * i], at[3 * i + 1], at[3 * i + 2], smooth[2 * i], smooth[2 * i + 1], shades[i]], 6 * i);
  }
  const { renamed, kept } = weld(words, 6);
  for (let i = 0; i < corners; i++) order[i] = renamed[order[i]];
  const places = pickRows(position, 3, kept), index = triangles(order, kept.length);
  return { position: places, finish: pickRows(finish, 4, kept), paint: pickRows(paint, 4, kept), index, ...boundsOf(places, index) };
}

function makeGeometry({ streams, position, finish, paint, index, box, sphere, blocks }) {
  const geometry = new THREE.BufferGeometry();
  if (streams) {
    for (const [name, { array, itemSize, normalized }] of Object.entries(streams)) {
      geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
    }
  } else {
    const smooth = new THREE.InterleavedBuffer(finish, 4);
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    // Четири числа, макар шейдърът да чете три: D3D няма формат с три по 16 бита и би преобразувал всеки модел.
    geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(smooth, 4, 0, true));
    geometry.setAttribute('rough', new THREE.InterleavedBufferAttribute(smooth, 1, 3, true));
    geometry.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true));
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...box), new THREE.Vector3(...box.slice(3)));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...sphere), sphere[3]);
  geometry.userData.blocks = blocks;
  return geometry;
}

/* ---------- модел ---------- */

const PLAIN = new Set(['name', 'color', 'roughness', 'metalness', 'side', 'flatShading']);

/** Може ли частта да се слее: обикновена повърхност, чиито свойства се побират във върховете. */
function mergeable({ geometry: { attributes }, material }, { values }) {
  const { color, roughness, metalness } = material, fits = (value) => value >= 0 && value <= 1;
  return material.isMeshStandardMaterial && isUsual(material) && Object.keys(values).every((name) => PLAIN.has(name))
    && [...color.toArray(), roughness, metalness].every(fits) && Math.abs(metalness * 100 - Math.round(metalness * 100)) < 0.01
    && [attributes.position, attributes.normal].every((a) => a?.isBufferAttribute && a.array instanceof Float32Array);
}

export function packModel(root, { merge = false } = {}) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const materials = [], textures = [], known = new Map(), parts = [], groups = new Map();
  const numbered = (list, thing, describe) => {
    if (!known.has(thing)) {
      known.set(thing, list.length);
      list.push(describe(thing));
    }
    return known.get(thing);
  };
  const materialOf = (material) => numbered(materials, material,
    (m) => describeMaterial(m, (texture) => numbered(textures, texture, describeTexture)));
  const found = [];
  root.traverse((part) => {
    if (part.isGroup || part.type === 'Object3D') return;
    if ((!part.isMesh && !part.isLineSegments) || part.isInstancedMesh || part.isSkinnedMesh || Array.isArray(part.material)) {
      throw new Unpackable(`част ${part.type}`);
    }
    found.push(part);
  });
  // three.js рисува плътните части по реда на материалите им: при лица в една равнина той има значение.
  found.sort((a, b) => a.material.id - b.material.id);
  for (const part of found) {
    const { geometry, material, visible, castShadow, receiveShadow, frustumCulled, renderOrder, userData, name } = part;
    const matrix = toRoot.clone().multiply(part.matrixWorld).toArray();
    const settings = { visible, castShadow, receiveShadow, frustumCulled, renderOrder, userData };
    const number = materialOf(material);
    if (merge && part.isMesh && mergeable(part, materials[number])) {
      const surface = { side: material.side, flatShading: material.flatShading };
      const key = JSON.stringify([matrix, settings, surface]);
      if (!groups.has(key)) {
        groups.set(key, { matrix, settings, surface, members: [] });
        parts.push(groups.get(key));
      }
      groups.get(key).members.push({ geometry, material });
    } else {
      const lines = part.isLineSegments === true;
      parts.push({ matrix, settings, name, lines, material: number, geometry: describeGeometry(geometry, material, lines) });
    }
  }
  for (const group of groups.values()) {
    group.geometry = mergeGeometry(group.members);
    delete group.members;
  }
  const drawn = parts.filter(({ geometry }) => geometry.index.length);
  const used = new Set(drawn.map(({ material }) => material));
  const packed = { rotation: root.rotation.toArray(), scale: root.scale.toArray(), userData: root.userData, textures, parts: drawn,
    materials: materials.map((material, i) => (used.has(i) ? material : null)) };
  return { packed, buffers: buffersOf(packed) };
}

function buffersOf({ parts, textures }) {
  const arrays = parts.flatMap(({ geometry: { streams, position, finish, paint, index, blocks } }) =>
    [...(streams ? Object.values(streams).map(({ array }) => array) : [position, finish, paint]), index, blocks]);
  return [...new Set([...arrays, ...textures.map(({ data }) => data)].map(({ buffer }) => buffer))];
}

const surfaces = new Map();
/** Един и същ материал за всички модели: three.js сменя настройките на видеокартата само при нов материал. */
function surfaceOf({ side, flatShading }) {
  const key = `${side}${flatShading}`;
  if (!surfaces.has(key)) surfaces.set(key, painted(new THREE.MeshStandardMaterial({ side, flatShading })));
  return surfaces.get(key);
}

export function unpackModel({ rotation, scale, userData, textures, materials, parts }) {
  const root = new THREE.Group();
  root.rotation.fromArray(rotation);
  root.scale.fromArray(scale);
  root.userData = userData;
  const maps = textures.map(makeTexture);
  const own = materials.map((material) => material && makeMaterial(material, maps));
  for (const { matrix, settings, name = '', surface, lines, material, geometry } of parts) {
    const part = new THREE[lines ? 'LineSegments' : 'Mesh'](makeGeometry(geometry), surface ? surfaceOf(surface) : own[material]);
    Object.assign(part, settings, { name });
    // Частите не се местят спрямо модела: матрицата им не се смята наново във всеки кадър.
    part.matrix.fromArray(matrix).decompose(part.position, part.quaternion, part.scale);
    part.matrixAutoUpdate = false;
    root.add(part);
  }
  return root;
}
