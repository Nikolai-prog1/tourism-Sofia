// Олекотяване на картата. Земята се рисува по-пестеливо навсякъде, останалото е само за телефон и таблет.
//
//   phone                       // основният показалец е пръст или браузърът е мобилен
//   phoneView()                 // настройки за new maplibregl.Map
//   tuneMap(map)                // след като релефът и слоевете са добавени
//   await rest()                // rest = restAfterTouch(платното): пръстът не е на екрана
//
// Другите разлики за телефон: lod.js (по-прости модели отдалеч), sun.js (сенките се рисуват само
// при промяна) и редът за строене на моделите в main.js. Тестове: tests/phone.test.mjs.

import { DRAPED, calmGround } from './ground-textures.js?v=9d1bca7c';
import { calmLabels } from './labels.js?v=9d1bca7c';
import { rememberLookups } from './map-memory.js?v=9d1bca7c';

export const phone = Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches || globalThis.navigator?.userAgentData?.mobile);

// Над 2 физически пиксела на CSS пиксел разликата не се вижда, а работата расте с квадрата.
const RATIOS = [2, 1.5];
const SLOW_FRAME_MS = 25; // под 40 кадъра в секунда
const FRAMES = 45;
const REFRESH_MS = 1000 / 60;

// Плочките извън изгледа се пазят за два мащаба вместо за пет; при връщане идват от кеша на браузъра.
export const phoneView = () => (phone
  ? { pixelRatio: Math.min(RATIOS[0], globalThis.devicePixelRatio || 1), maxTileCacheZoomLevels: 2 } : {});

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

/**
 * Следващата по-ниска резолюция или null. intervals са времената между кадрите, work е колко от всеки
 * кадър е работил процесорът (мс). Пада само ако бави видеокартата: ако бави процесорът, по-ниската
 * резолюция би развалила картината, без да помогне.
 */
export function lowerRatio(ratio, intervals, work) {
  if (intervals.length < FRAMES) return null;
  const interval = middle(intervals);
  const expected = Math.ceil(middle(work) / REFRESH_MS) * REFRESH_MS;
  if (interval < SLOW_FRAME_MS || interval < expected + REFRESH_MS / 2) return null;
  return RATIOS.find((r) => r < ratio) ?? null;
}

/** Ако телефонът не смогва, резолюцията на картата пада с една степен, след като движението спре. */
function watchSpeed(map) {
  let last = 0, intervals = [], work = [];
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
    if (intervals.length < FRAMES) return;
    const next = lowerRatio(map.getPixelRatio(), intervals, work);
    intervals = [];
    work = [];
    if (next) map.setPixelRatio(next);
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
  if (!phone) return;
  lightPool(map);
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
  pool._tileSize = Math.round(pool._tileSize * 0.75);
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
