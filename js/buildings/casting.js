// Отливките на паметниците: скулптурата се моделира в отделна нишка (casting-worker.js), защото сметката е
// около секунда, а картата трябва да се движи. Файлът с формата е в clay/ и изнася sculpt(detail).
//
//   const bronze = casting(new URL('./clay/opalchenets.js?v=5b881977', import.meta.url));
//   export const prepare = bronze.prepare;             // вика се преди build
//   export function build() { ... body.add(bronze.mesh('figure')); }
//
// Без нишка (в Node при тестовете или при грешка в нея) формата се смята на място.
import * as THREE from '../../vendor/three/three.module.js';
import { light } from '../phone.js?v=5b881977';

// В лекия режим стъпката на мрежата е по-едра: около 2,5 пъти по-малко триъгълници.
const DETAIL = light ? 1.6 : 1;

const queue = [];
let worker = null, busy = null;

function next() {
  if (busy || !queue.length) return;
  busy = queue.shift();
  worker.postMessage({ url: busy.url, detail: DETAIL });
}

function openWorker() {
  if (worker !== null || typeof Worker !== 'function') return;
  const fail = (error) => {
    console.warn('Паметниците се моделират в основната нишка:', error?.message ?? error);
    if (worker) worker.terminate();
    worker = false;
    for (const job of [busy, ...queue.splice(0)]) if (job) job.resolve(here(job.url));
    busy = null;
  };
  try {
    worker = new Worker(new URL('./casting-worker.js?v=5b881977', import.meta.url), { type: 'module' });
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      busy.resolve(data.casts);
      busy = null;
      next();
    };
  } catch (error) {
    fail(error);
  }
}

const here = async (url) => (await import(url)).sculpt(DETAIL);

/** urgent: избраният паметник минава пред останалите от слоя. */
function run(url, urgent) {
  openWorker();
  if (!worker) return here(url);
  return new Promise((resolve) => {
    queue[urgent ? 'unshift' : 'push']({ url, resolve });
    next();
  });
}

export function casting(url) {
  let promise = null, casts = null;
  return {
    prepare({ urgent = false } = {}) {
      if (urgent) {
        const i = queue.findIndex((job) => job.url === url.href);
        if (i > 0) queue.unshift(...queue.splice(i, 1));
      }
      return (promise ??= run(url.href, urgent).then((result) => { casts = result; }));
    },
    /** Мрежата на отливката name, с цвета по върхове от Cast.arrays. */
    mesh(name = 'figure') {
      if (!casts) throw new Error('prepare() не е изпълнена');
      const { position, normal, color, index, roughness, metalness } = casts[name];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
      g.setIndex(new THREE.BufferAttribute(index, 1));
      return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }));
    },
  };
}
