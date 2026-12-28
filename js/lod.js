// Олекотени 3D модели за телефон: детайлите, които отдалеч са под един пиксел, не се рисуват.
//
//   const lod = createLod({ onReady, prepare });
//   lod.add(модел)                       // при добавяне в сцената
//   lod.update(матрица, ширина, движи се) // преди всеки кадър; true, ако се е появил нов модел
//
// За всеки модел се смята колко метра е един пиксел при най-близката му точка и се рисува най-едрият
// вариант, чието опростяване не се вижда. Отблизо моделът е пълен. Отдалеч (от MERGED нагоре) и
// частите с еднаква повърхност са слети в една, с цвета във върховете: десетина обекта вместо двайсет
// на модел, с общи материали. Вариантите се смятат при нужда в отделна нишка, един по един и само
// когато картата стои, за да не пречат на жеста; prepare(обект) подготвя шейдърите им. Моделът не се
// показва, докато първият му вариант не е готов: пълната геометрия на всички модели е стотици
// мегабайти видеопамет. Излезлият от употреба вариант освобождава видеопаметта си.
//
// На компютър не се ползва (scene.js, phone.js). Тестове: tests/lod.test.mjs.
import * as THREE from 'three';
import { inPieces, makeVariant } from './lod-index.js?v=62aba3a5';

/** Страна на кубчето в метри по варианти; нулата е пълният модел. */
export const CELLS = [0, 0.1, 0.2, 0.4, 0.8, 1.6];
const MERGED = 3; // от този вариант нагоре частите са слети
const PIXELS = 0.45; // най-голямото кубче в CSS пиксели
const SLACK = 1.15; // връщане към по-едрия вариант чак при толкова запас, за да не прескача на границата
const MIN_TRIANGLES = 300; // по-малките части не се опростяват поотделно
const PORTION_MS = 4; // толкова наведнъж се праща на нишката, преди страницата да поеме пръста и кадъра

/** Метри в един CSS пиксел при най-близката точка на кълбо с център at и радиус radius; 0 = до камерата. */
export function metresPerPixel({ elements: m }, at, radius, width) {
  const w = m[3] * at.x + m[7] * at.y + m[11] * at.z + m[15] - radius * Math.hypot(m[3], m[7], m[11]);
  return w <= 0 ? 0 : w / (Math.hypot(m[0], m[4], m[8]) * width / 2);
}

export function levelFor(size, current) {
  let level = 0;
  for (let i = 1; i < CELLS.length; i++) {
    if (CELLS[i] * (i > current ? SLACK : 1) <= size * PIXELS) level = i;
  }
  return level;
}

const MAPS = ['map', 'normalMap', 'bumpMap', 'alphaMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'];

/** Повърхността без цвета: частите с еднакъв ключ могат да се слеят. Празно, ако не може. */
function surfaceOf(m) {
  if (!m.isMeshStandardMaterial || m.transparent || m.vertexColors || MAPS.some((name) => m[name])) return '';
  return [m.side, m.flatShading, m.emissive.getHex(), m.userData.weathered ? m.customProgramCacheKey() : '',
    Math.round(m.roughness * 5), Math.round(m.metalness * 5)].join();
}

/** Неподвижните части на модела. Цокълът и теренът се местят по релефа и остават, каквито са. */
function partsOf(model) {
  const parts = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)
      || mesh === model.terrainFoundation?.base) return;
    const { attributes, index, morphAttributes } = mesh.geometry;
    const { position } = attributes;
    if (!position || Object.keys(morphAttributes).length || position.usage !== THREE.StaticDrawUsage
      || Object.values(attributes).some((a) => a.isInterleavedBufferAttribute)) return;
    const surface = attributes.normal ? surfaceOf(mesh.material) : '';
    const large = (index?.count ?? position.count) / 3 >= MIN_TRIANGLES;
    if (surface || large) parts.push({ mesh, full: mesh.geometry, surface, large, levels: [] });
  });
  return parts;
}

function geometryOf({ attributes, index }, like = {}) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, array] of Object.entries(attributes)) {
    const { itemSize = 3, normalized = false } = like[name] ?? {};
    geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
  }
  return geometry.setIndex(new THREE.BufferAttribute(index, 1));
}

/** Общият материал за слетите части с една повърхност: бял, цветът идва от върховете. */
const merged = new Map();
function mergedMaterial(surface, example) {
  if (!merged.has(surface)) {
    const material = example.clone();
    material.onBeforeCompile = example.onBeforeCompile; // износването от surface.js; clone() го изпуска
    material.customProgramCacheKey = example.customProgramCacheKey;
    material.color.set('#ffffff');
    material.vertexColors = true;
    merged.set(surface, material);
  }
  return merged.get(surface);
}

/** Как частта влиза в общата геометрия на модела. */
function joinedPart(toModel, { mesh, surface }) {
  const matrix = toModel.clone().multiply(mesh.matrixWorld);
  return { surface, matrix: matrix.elements, normalMatrix: new THREE.Matrix3().getNormalMatrix(matrix).elements,
    color: mesh.material.color.toArray(), mirrored: matrix.determinant() < 0 };
}

/** Смята вариант в отделна нишка; без нишка или при грешка в нея смята на място. pause() дели пращането на порции. */
function createRunner() {
  const pending = new Map();
  let worker, nextId = 0;
  function fallBack(error) {
    console.warn('Моделите се опростяват в основната нишка:', error?.message ?? error);
    worker?.terminate();
    worker = null;
    for (const { job, resolve } of pending.values()) resolve(Promise.resolve(job).then(makeVariant));
    pending.clear();
  }
  if (typeof Worker === 'function') {
    try {
      worker = new Worker(new URL('./lod-worker.js?v=62aba3a5', import.meta.url), { type: 'module' });
      worker.onerror = fallBack;
      worker.onmessage = ({ data: { id, result, error } }) => {
        const request = pending.get(id);
        pending.delete(id);
        if (error) request?.reject(new Error(error));
        else request?.resolve(result);
      };
    } catch (error) {
      fallBack(error);
    }
  }
  return async (job, pause) => {
    if (!worker) return makeVariant(job);
    const id = ++nextId;
    const answer = new Promise((resolve, reject) => { pending.set(id, { job, resolve, reject }); });
    let until = performance.now() + PORTION_MS;
    for (const message of inPieces(job)) {
      if (performance.now() > until) {
        await pause();
        until = performance.now() + PORTION_MS;
      }
      if (!pending.has(id)) break; // нишката е спряла и задачата вече се смята тук
      worker.postMessage({ id, ...message }, message.piece ? [message.piece.buffer] : []);
    }
    return answer;
  };
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function createLod({ onReady = () => {}, prepare = async () => {}, run = createRunner() } = {}) {
  const entries = new Map();
  let busy = false, resting = true;
  /** Пуска другите задачи на страницата, а докато картата се движи, изчаква я да спре. */
  async function pause() {
    do await wait(resting ? 0 : 50); while (!resting);
  }

  function show(model, entry, level) {
    const far = entry.merged[level];
    for (const { mesh, full, surface, levels } of entry.parts) {
      const geometry = levels[level] ?? full;
      if (mesh.geometry !== geometry || (far && surface)) mesh.geometry.dispose(); // само видеопаметта
      mesh.geometry = geometry;
      mesh.layers.mask = (far && surface) || geometry.index?.count === 0 ? 0 : 1;
    }
    if (entry.far) {
      model.remove(entry.far);
      for (const { geometry } of entry.far.children) geometry.dispose();
    }
    if (far) model.add(far);
    const appeared = entry.level === null;
    Object.assign(entry, { level, far });
    // Пълният модел е източник за нови варианти. Пазим и съседите за плавна смяна на мащаба.
    for (const old of entry.ready) {
      if (!old || Math.abs(old - level) <= 1) continue;
      entry.ready.delete(old);
      delete entry.merged[old];
      for (const part of entry.parts) delete part.levels[old];
    }
    return appeared;
  }

  async function make(model, entry, level) {
    const whole = level >= MERGED;
    const parts = entry.parts.filter(({ large, surface }) => large || (whole && surface));
    model.updateWorldMatrix(true, true);
    const toModel = model.matrixWorld.clone().invert();
    const { single, joined } = await run({ cell: CELLS[level], parts: parts.map((part) => ({
      attributes: Object.fromEntries(Object.entries(part.full.attributes)
        .map(([name, { array, itemSize }]) => [name, { array, itemSize }])),
      index: part.full.index?.array,
      joined: whole && part.surface ? joinedPart(toModel, part) : null,
    })) }, pause);
    const far = new THREE.Group();
    for (const geometry of joined) {
      const example = parts.find(({ surface }) => surface === geometry.surface).mesh.material;
      const mesh = new THREE.Mesh(geometryOf(geometry), mergedMaterial(geometry.surface, example));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.shadowMarked = true;
      far.add(mesh);
    }
    if (joined.length) await prepare(far);
    single.forEach((geometry, i) => {
      if (geometry) parts[i].levels[level] = geometryOf(geometry, parts[i].full.attributes);
    });
    if (whole) entry.merged[level] = far;
  }

  async function request(model, entry, level) {
    busy = true;
    try {
      await make(model, entry, level);
    } catch (error) {
      // Остава пълната геометрия: по-тежка, но вярна.
      console.warn('Опростяване на модел:', error);
    }
    entry.ready.add(level);
    busy = false;
    onReady();
  }

  return {
    add(model) {
      if (entries.has(model)) return;
      const parts = partsOf(model);
      if (!parts.some(({ large }) => large)) return;
      model.updateWorldMatrix(true, true);
      const box = new THREE.Box3();
      for (const { mesh, full } of parts) {
        if (!full.boundingBox) full.computeBoundingBox();
        box.union(full.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
        mesh.matrixAutoUpdate = false; // частите не се местят в модела
        mesh.layers.mask = 0;
      }
      const { center, radius } = box.getBoundingSphere(new THREE.Sphere());
      // Центърът се помни спрямо модела, защото terrain.js го мести по височина.
      entries.set(model, { parts, centre: center.sub(model.position), radius,
        level: null, far: null, merged: [], ready: new Set([0]) });
    },

    update(matrix, width, moving = false) {
      resting = !moving;
      let appeared = false, next = null;
      const at = new THREE.Vector3();
      for (const [model, entry] of entries) {
        if (!model.visible || !model.parent?.visible) continue;
        at.copy(model.position).add(entry.centre);
        const size = metresPerPixel(matrix, at, entry.radius, width);
        const wanted = levelFor(size, entry.level ?? 0);
        if (wanted === entry.level) continue;
        if (!entry.ready.has(wanted)) {
          if (!next || size < next.size) next = { model, entry, wanted, size };
        } else if (!moving || wanted >= MERGED || entry.level === null) {
          // Подробен вариант е мегабайти за качване във видеопаметта: докато картата се движи, чака.
          appeared = show(model, entry, wanted) || appeared;
        }
      }
      if (next && !busy && !moving) request(next.model, next.entry, next.wanted);
      return appeared;
    },
  };
}
