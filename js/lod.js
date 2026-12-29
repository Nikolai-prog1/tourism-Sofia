// Олекотени 3D модели за телефон и слаб компютър: детайлите, които отдалеч са под един пиксел, не се рисуват.
//
//   const lod = createLod({ onReady, prepare });
//   lod.add(модел)                       // при добавяне в сцената
//   lod.update(матрица, ширина, движи се) // преди всеки кадър; true, ако се е появил нов модел
//
// За всеки модел се смята колко метра е един пиксел при най-близката му точка. Отблизо моделът е пълен,
// а щом опростяването вече не се вижда, се рисува олекотеният вариант (MERGED). В него и
// частите с еднаква повърхност са слети в една, с цвета във върховете: десетина обекта вместо двайсет
// на модел, с общи материали. Вариантът се смята в отделна нишка, един по един и само
// когато картата стои, за да не пречат на жеста; prepare(обект) подготвя шейдърите им. Моделът не се
// показва, докато първият му вариант не е готов: пълната геометрия на всички модели е стотици
// мегабайти видеопамет. Излезлият от употреба вариант освобождава видеопаметта си.
//
// Телефонът затваря страница, която държи твърде много памет, и я зарежда отначало. Затова за всеки
// модел постоянно остава само слятият вариант (MERGED), а пълната геометрия се пази за най-близките,
// докато се събере в SOURCES байта. За останалите и за тези извън изгледа се маха и при нужда се строи пак:
//   model.rebuild()   // обещание за същия модел, построен наново (model-builder.js); без него нищо не се маха
//   model.settled()   // вика се, щом пълната геометрия вече може да се махне
//
// saving е пестеливият режим (phone.js): пълна е само геометрията, която се вижда отблизо, а слетият вариант е
// с два пъти по-едри кубчета, тоест детайлите под пиксел отпадат.
//
// Ползва се само в лекия режим (scene.js, phone.js). Тестове: tests/lod.test.mjs.
import * as THREE from '../vendor/three/three.module.js';
import { inPieces, makeVariant } from './lod-index.js?v=5b881977';

/** Страна на кубчето в метри по варианти; нулата е пълният модел. */
export const CELLS = [0, 0.2];
export const MERGED = 1; // слят вариант. По-едрите спестяват малко, а всеки в повече иска пълния модел, за да се сметне
const SOURCES = 40e6;
const RETRY_MS = 10_000; // толкова след неуспешен повторен строеж моделът остава с варианта, който има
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

/** Слятата геометрия (join в lod-index.js): по четири числа на връх за нормалата и цвета, четвъртото е за подравняване. */
function mergedGeometry({ attributes: { position, normal, color }, index }) {
  const geometry = geometryOf({ attributes: { position }, index });
  for (const [name, array] of [['normal', normal], ['color', color]]) {
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(array, 4), 3, 0, true));
  }
  return geometry;
}

const sizeOf = ({ attributes, index }) => Object.values(attributes)
  .reduce((sum, { array }) => sum + array.byteLength, index?.array.byteLength ?? 0);
const shapeOf = ({ attributes, index }) => `${attributes.position.count}/${index?.count}`;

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
      worker = new Worker(new URL('./lod-worker.js?v=5b881977', import.meta.url), { type: 'module' });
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

export function createLod({ onReady = () => {}, prepare = async () => {}, run = createRunner(), saving = false } = {}) {
  const sources = saving ? 0 : SOURCES, coarser = saving ? 2 : 1;
  const entries = new Map();
  const large = (entry) => entry.parts.filter((part) => part.large);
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
    return appeared;
  }

  /** Маха пълната геометрия на едрите части. Обектите остават: частите сочат към тях и докато са скрити. */
  function release(entry) {
    for (const part of large(entry)) {
      part.shape = shapeOf(part.full);
      part.full.dispose(); // преди масивите: three.js намира буферите във видеопаметта по тях
      part.full.attributes = {};
      part.full.index = null;
    }
    entry.ready.delete(0);
  }

  /** Строи модела наново и връща геометрията му на мястото ѝ. */
  async function restore(model, entry) {
    const fresh = await model.rebuild();
    const parts = large(entry), again = fresh ? partsOf(fresh).filter((part) => part.large) : [];
    if (parts.length !== again.length || parts.some(({ shape }, i) => shape !== shapeOf(again[i].full))) {
      throw new Error('повторният строеж е различен');
    }
    parts.forEach(({ full }, i) => {
      full.attributes = again[i].full.attributes;
      full.index = again[i].full.index;
    });
    entry.ready.add(0);
  }

  /** Освобождава пълната геометрия над SOURCES, като започва от най-далечните и скритите модели. */
  function trim() {
    const whole = [...entries].filter(([, entry]) => entry.ready.has(0)).sort(([, a], [, b]) => a.size - b.size);
    let total = 0;
    for (const [model, entry] of whole) {
      const needed = entry.level === 0 && entry.size < Infinity;
      total += entry.bytes;
      if (total > sources && !needed && !entry.waits && entry.spare && entry.ready.has(MERGED)) {
        total -= entry.bytes;
        if (entry.level === 0) show(model, entry, MERGED);
        release(entry);
      }
    }
  }

  async function make(model, entry, level) {
    const whole = level >= MERGED;
    const parts = entry.parts.filter(({ large, surface }) => large || (whole && surface));
    model.updateWorldMatrix(true, true);
    const toModel = model.matrixWorld.clone().invert();
    const { single, joined } = await run({ cell: CELLS[level] * coarser, parts: parts.map((part) => ({
      attributes: Object.fromEntries(Object.entries(part.full.attributes)
        .map(([name, { array, itemSize }]) => [name, { array, itemSize }])),
      index: part.full.index?.array,
      joined: whole && part.surface ? joinedPart(toModel, part) : null,
    })) }, pause);
    const far = new THREE.Group();
    for (const geometry of joined) {
      const example = parts.find(({ surface }) => surface === geometry.surface).mesh.material;
      const mesh = new THREE.Mesh(mergedGeometry(geometry), mergedMaterial(geometry.surface, example));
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
      if (!entry.ready.has(0)) await restore(model, entry);
      try {
        if (level) await make(model, entry, level);
      } catch (error) {
        // Остава пълната геометрия: по-тежка, но вярна.
        console.warn('Опростяване на модел:', error);
        entry.spare = false;
      }
      entry.ready.add(level);
    } catch (error) {
      console.warn('Повторен строеж на модел:', error);
      entry.retryAt = performance.now() + RETRY_MS;
      setTimeout(onReady, RETRY_MS);
    }
    if (level === MERGED) model.settled?.();
    busy = false;
    onReady();
  }

  return {
    add(model) {
      if (entries.has(model)) return;
      const parts = partsOf(model);
      if (!parts.some((part) => part.large)) {
        model.settled?.();
        return;
      }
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
        level: null, far: null, merged: [], ready: new Set([0]), size: Infinity, waits: false, retryAt: 0,
        spare: Boolean(model.rebuild), bytes: parts.reduce((sum, part) => sum + (part.large ? sizeOf(part.full) : 0), 0) });
    },

    update(matrix, width, moving = false) {
      resting = !moving;
      let appeared = false, next = null, later = null;
      const now = performance.now();
      const at = new THREE.Vector3(), sphere = new THREE.Sphere();
      const view = new THREE.Frustum().setFromProjectionMatrix(matrix);
      for (const [model, entry] of entries) {
        // Всеки модел получава слятия си вариант, за да може пълният да се махне, но след нужното сега.
        if (entry.spare && !entry.ready.has(MERGED)) later ??= { model, entry, wanted: MERGED };
        if (!model.visible || !model.parent?.visible) {
          entry.size = Infinity;
          entry.waits = false;
          continue;
        }
        at.copy(model.position).add(entry.centre);
        // Сграда зад камерата или встрани от нея е близо, но не се вижда: стига ѝ това, което има.
        const seen = view.intersectsSphere(sphere.set(at, entry.radius * 1.1));
        const size = seen ? metresPerPixel(matrix, at, entry.radius, width) : Infinity;
        entry.size = size;
        const wanted = seen ? levelFor(size, entry.level ?? 0) : entry.level ?? MERGED;
        entry.waits = !entry.ready.has(wanted);
        if (wanted === entry.level) continue;
        let level = wanted;
        if (entry.waits) {
          if ((!next || size < next.size) && entry.retryAt <= now) next = { model, entry, wanted, size };
          if (entry.level !== null || !entry.ready.has(MERGED)) continue;
          level = MERGED; // дотогава стои олекотеният
        }
        // Подробен вариант е мегабайти за качване във видеопаметта: докато картата се движи, чака.
        if (!moving || level >= MERGED || entry.level === null) appeared = show(model, entry, level) || appeared;
      }
      if (busy || moving) return appeared;
      trim();
      next ??= later;
      if (next) request(next.model, next.entry, next.wanted);
      return appeared;
    },
  };
}
