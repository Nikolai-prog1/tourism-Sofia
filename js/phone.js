// Олекотяване на картата. Земята се рисува по-пестеливо навсякъде, останалото е за лекия режим.
//
//   phone                       // основният показалец е пръст или браузърът е мобилен
//   light                       // лек режим: телефон, таблет или компютър със слаба видеокарта
//   saving                      // пестелив: лек режим на устройство с малко памет или спирало картата
//   lightView()                 // настройки за new maplibregl.Map
//   tuneMap(map)                // след като релефът и слоевете са добавени
//   await rest()                // rest = restAfterTouch(платното): пръстът не е на екрана
//
// Другите разлики в лекия режим: lod.js (по-прости модели отдалеч), sun.js (по-малка карта на сенките),
// city/layer.js (градът свършва малко по-рано към хоризонта) и по-малко модели в паметта (model-builder.js).
// Отблизо видът е същият. Тестове: tests/phone.test.mjs.

import { DRAPED, calmGround } from './ground-textures.js?v=5b881977';
import { calmLabels } from './labels.js?v=5b881977';
import { rememberLookups } from './map-memory.js?v=5b881977';
import { restLabels } from './still.js?v=5b881977';

export const phone = Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches || globalThis.navigator?.userAgentData?.mobile);

// По сметка вградените и старите видеокарти рисуват пълната сцена с 10–30 кадъра в секунда. Intel Arc е отделна и смогва.
const WEAK = /Intel(?!.*\bArc\b)|Radeon[^,]*Graphics|GeForce (GT |MX|[89]\d\dM)|Mali|Adreno|PowerVR|VideoCore|Basic Render|SwiftShader|llvmpipe/i;
export const weakGraphics = (name) => WEAK.test(name);

/** Името на видеокартата от драйвера. Празно в нишка и без WebGL; Safari казва само „Apple GPU“. */
function graphicsName() {
  try {
    const gl = globalThis.window.document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const plain = gl.getParameter(gl.RENDERER); // Chrome казва само „WebKit WebGL“, а Firefox направо името
    const info = /^WebKit/.test(plain) && gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : plain;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // браузърът позволява малко контексти наведнъж
    return String(name);
  } catch {
    return '';
  }
}

// Видеокарта, която не е в списъка, но картата вече е вървяла бавно с нея (watchSpeed). Помни се за месец.
const SLOW_KEY = 'sofia-slow-graphics', MONTH_MS = 30 * 24 * 3600 * 1000;
function wasSlow(name) {
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(SLOW_KEY));
    return saved?.name === name && Date.now() - saved.time < MONTH_MS;
  } catch {
    return false;
  }
}
function rememberSlow(name) {
  try {
    globalThis.localStorage.setItem(SLOW_KEY, JSON.stringify({ name, time: Date.now() }));
  } catch { /* При забранено съхранение следващото отваряне пак е с пълната сцена. */ }
}

// iPad с мишка или клавиатура се представя за Mac, но единствен от тях има сензорен екран.
const tablet = globalThis.navigator?.maxTouchPoints > 1 && /Mac|iP/.test(globalThis.navigator.platform);
const graphics = phone || tablet ? '' : graphicsName();
export const light = phone || tablet || weakGraphics(graphics) || wasSlow(graphics);

// Пестелив режим: видът е същият, само картината е малко по-мека. Включва се на устройства с 2–3 GB памет
// (Chrome закръгля до 2, а Safari и Firefox не казват) и за седмица, след като браузърът е спрял картата, докато е
// била на екрана (visit.js).
const SMALL_GB = 2;
const SAVING_KEY = 'sofia-saving', WEEK_MS = 7 * 24 * 3600 * 1000;
function wasStopped() {
  try {
    return Date.now() - Number(globalThis.localStorage.getItem(SAVING_KEY)) < WEEK_MS;
  } catch {
    return false;
  }
}
export const saving = light && (globalThis.navigator?.deviceMemory <= SMALL_GB || wasStopped());

// Над 2 физически пиксела на CSS пиксел разликата не се вижда, а работата расте с квадрата. На компютър под 1
// не се слиза: там надписите се размазват.
const RATIOS = saving ? [1.5] : phone ? [2, 1.5] : [2, 1.5, 1];
const SLOW_FRAME_MS = 25; // под 40 кадъра в секунда
const FRAMES = 12, MEASURE_MS = 1100; // толкова движение стига за преценка
const REFRESH_MS = 1000 / 60;
const WEAK_PIXELS = 2.5e6; // малко над 1920 × 1080: с повече слабата видеокарта не смогва

/** Плочките извън изгледа се пазят за два мащаба вместо за пет; при връщане идват от кеша на браузъра. */
export function lightView({ devicePixelRatio: ratio = 1, innerWidth = 0, innerHeight = 0 } = globalThis) {
  if (!light) return {};
  if (phone) return { pixelRatio: Math.min(RATIOS[0], ratio), maxTileCacheZoomLevels: saving ? 0 : 2 };
  const enough = enoughRatio(innerWidth * innerHeight);
  // Без нужда не се задава: така MapLibre следва мащаба на браузъра и преместването на друг екран.
  return { maxTileCacheZoomLevels: 2, ...(enough < ratio && { pixelRatio: enough }) };
}
export const enoughRatio = (area) => Math.max(1, Math.sqrt(WEAK_PIXELS / Math.max(1, area)));

// Контурите на избраното и посоченото остават над другите плоски слоеве.
const OUTLINES = new Set(['temples-outline', 'th-hover-fill', 'th-hover-line', 'th-selected-line']);

/**
 * Кои плоски слоеве да се преместят и пред кой: [[слой, пред кого], …].
 *
 * При релеф MapLibre рисува плоските слоеве в текстура за всяка плочка и я пази за следващия кадър.
 * Групите плоски слоеве, разделени от надписи или сгради, обаче си делят същите текстури: при две и
 * повече групи всяка изтрива предишната и цялата земя се прерисува във всеки кадър, по веднъж за
 * група. Затова видимите плоски слоеве трябва да са един до друг, под първия надпис.
 * layers = [{ id, type, visible }] отдолу нагоре.
 */
export function drapedMoves(layers) {
  const shown = layers.filter((l) => l.visible);
  const first = shown.findIndex((l) => !DRAPED.has(l.type));
  if (first < 0) return [];
  const isOutline = (l) => OUTLINES.has(l.id);
  const late = shown.slice(first).filter((l) => DRAPED.has(l.type));
  const outlines = late.filter(isOutline);
  const top = shown[first].id;
  const edge = [...shown.slice(0, first), ...outlines].find(isOutline)?.id ?? top;
  return [...outlines.map(({ id }) => [id, top]), ...late.filter((l) => !isOutline(l)).map(({ id }) => [id, edge])];
}

function keepDrapedTogether(map) {
  const group = () => {
    const layers = map.getLayersOrder().map((id) => ({
      // Контурите се включват, щом има какво да оградят (main.js): мястото им се пази и докато са скрити.
      id, type: map.getLayer(id).type, visible: OUTLINES.has(id) || map.getLayoutProperty(id, 'visibility') !== 'none',
    }));
    for (const [id, before] of drapedMoves(layers)) map.moveLayer(id, before);
  };
  // Прозрачният слой служи само за място, пред което се добавят другите (main.js): нека не дели групата.
  map.setLayoutProperty('temple-hit', 'visibility', 'none');
  map.on('styledata', group);
  group();
}

const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** Достатъчно ли е движението за преценка. */
const measured = (intervals) => intervals.length >= FRAMES && intervals.reduce((sum, ms) => sum + ms, 0) >= MEASURE_MS;

/**
 * Бави ли видеокартата. intervals са времената между кадрите, work е колко от всеки кадър е работил
 * процесорът (мс). Ако бави процесорът, по-ниската резолюция би развалила картината, без да помогне.
 */
export function slowGraphics(intervals, work) {
  if (!measured(intervals)) return false;
  const interval = middle(intervals);
  const expected = Math.ceil(middle(work) / REFRESH_MS) * REFRESH_MS;
  return interval >= SLOW_FRAME_MS && interval >= expected + REFRESH_MS / 2;
}

/**
 * Решава резолюцията след всяко движение: next(сегашната, intervals, work) → новата или null. Ако по-ниската не е
 * направила движението по-гладко, кадрите ги ограничава друго (телефон в режим за пестене на батерията рисува
 * 30 в секунда) и се връща предишната.
 */
export function ratioSteps(steps = RATIOS) {
  let before = null, settled = false;
  return (ratio, intervals, work) => {
    if (settled || !measured(intervals)) return null;
    const interval = middle(intervals);
    if (before && interval > before.interval * 0.9) {
      settled = true;
      return before.ratio;
    }
    const lower = slowGraphics(intervals, work) ? steps.find((step) => step < ratio - 0.05) : undefined;
    before = lower === undefined ? null : { ratio, interval };
    return lower ?? null;
  };
}

/** Ако видеокартата не смогва, резолюцията на картата пада с една степен, след като движението спре. */
function watchSpeed(map) {
  let last = 0, intervals = [], work = [];
  const next = ratioSteps();
  map.on('movestart', () => { last = 0; });
  map.on('render', () => {
    if (!map.isMoving()) return;
    const now = performance.now();
    if (last) {
      intervals.push(now - last);
      work.push(now - document.timeline.currentTime); // от началото на кадъра
    }
    last = now;
  });
  map.on('idle', () => {
    if (!measured(intervals)) return;
    if (!light && slowGraphics(intervals, work)) rememberSlow(graphics);
    const ratio = next(map.getPixelRatio(), intervals, work);
    intervals = [];
    work = [];
    if (ratio) map.setPixelRatio(ratio);
  });
}

export function tuneMap(map) {
  // Релефът е от данни през 14 м. Мрежа 64 × 64 на плочка ги покрива от мащаб 16 нагоре, а отдалеч
  // разликата е под пиксел; стандартната 128 × 128 е четири пъти повече триъгълници.
  if (map.terrain) map.terrain.meshSize = 64;
  keepDrapedTogether(map);
  rememberLookups(map);
  calmLabels(map);
  calmGround(map);
  restLabels(map);
  if (light) lightPool(map);
  watchSpeed(map);
}

/**
 * Текстурите за земята: 1536 вместо 2048 пиксела на плочка и общ буфер за дълбочина. MapLibre прави по един за
 * всяка текстура, още толкова памет, а рисува в тях една по една и преди всяка изчиства маската. Вика се пак,
 * когато след загубен контекст MapLibre направи нови (scene.js).
 */
export function lightPool(map) {
  const pool = map.painter?.renderToTexture?.pool;
  if (!pool?._createObject || pool._objects.length || Object.hasOwn(pool, '_createObject')) return;
  pool._tileSize = Math.round(pool._tileSize * (saving ? 0.5 : 0.75));
  const context = pool._context, create = pool._createObject, { createRenderbuffer } = context;
  let depth;
  pool._createObject = function (id) {
    context.createRenderbuffer = (...size) => (depth ??= createRenderbuffer.apply(context, size));
    try {
      return create.call(this, id);
    } finally {
      delete context.createRenderbuffer;
    }
  };
}

/** Чака, докато пръстът е на екрана и още малко след това: тежка работа тогава би спряла жеста. */
export function restAfterTouch(element, delay = 350) {
  let fingers = 0, last = -Infinity;
  const note = ({ touches }) => { fingers = touches.length; last = performance.now(); };
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    element.addEventListener(type, note, { passive: true, capture: true });
  }
  return async () => {
    for (;;) {
      const left = fingers ? delay : last + delay - performance.now();
      if (left <= 0) return;
      await new Promise((resolve) => setTimeout(resolve, left));
    }
  };
}
