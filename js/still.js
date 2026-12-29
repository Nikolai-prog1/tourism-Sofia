// Докато картата стои, надписите ѝ не се подреждат отново.
//
//   restLabels(map)   // веднъж, след като слоевете са добавени (tuneMap в phone.js)
//
// MapLibre 5.24.1 подрежда надписите на всеки 0,3 с и дотогава сам си иска кадър след кадър. Спира, когато подреждане
// не смени нищо, но всеки друг кадър го пуска отново. Моделите на автобусите искат 15–30 кадъра в секунда
// (transport.js), а заради това се рисуваха 60, половината от тях същата картина: телефонът грее, хаби батерия и след
// няколко минути забавя. Тук подреждане, което не е сменило нищо, важи, докато камерата, плочките и стилът са същите.
//
// Кукичките са по имената във вградената библиотека. Ако нова версия ги няма, картата работи, както без този файл.
// Тестове: tests/still.test.mjs.
import { classOf, replace } from './map-memory.js?v=5b881977';

export const HOOKS = { placement: ['setStale', 'stillRecent', 'hasTransitions'] };

const begun = new WeakMap(); // подреждане → { changes, camera, now() }: от какво е тръгнало и какво е то сега

/** Следващото подреждане ще е същото: това е от същата камера и плочки и вече не е сменило нищо. */
function settled(placement) {
  const start = begun.get(placement);
  if (!start || !(placement.lastPlacementChangeTime < placement.commitTime)) return false;
  const { changes, camera } = start.now();
  return changes === start.changes && camera.every((value, i) => value === start.camera[i]);
}

function keepSettled(prototype) {
  replace(prototype, 'setStale', (original) => function () {
    if (!settled(this)) original.call(this);
  });
  replace(prototype, 'stillRecent', (original) => function (...args) {
    return original.apply(this, args) || settled(this);
  });
}

export function restLabels(map) {
  if (typeof map._render !== 'function' || !map.transform?.modelViewProjectionMatrix) return;
  const render = map._render;
  let changes = 0, latest = null;
  const now = () => ({ changes, camera: map.transform.modelViewProjectionMatrix });
  map._render = function (...args) {
    // Нова плочка, надпис, слой или релеф: библиотеката отбелязва всяка промяна с едно от двете.
    if (this._sourcesDirty || this._styleDirty) changes++;
    const result = render.apply(this, args);
    const pass = this.style?.pauseablePlacement;
    if (pass && pass !== latest) {
      // Първото подреждане, а с него и класът, идва чак с първия кадър.
      const prototype = latest ? null : classOf(pass.placement, HOOKS.placement);
      if (prototype) keepSettled(prototype);
      latest = pass;
      begun.set(pass.placement, { changes, camera: [...map.transform.modelViewProjectionMatrix], now });
    }
    return result;
  };
}
