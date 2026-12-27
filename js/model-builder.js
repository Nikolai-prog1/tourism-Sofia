// Подробните модели се строят в отделна нишка (model-worker.js): сградата е до половин милион триъгълника и
// строежът ѝ на страницата спираше картата за 100–200 мс.
//
//   requestModel(job, { order, urgent })  → обещание: моделът е построен или не може да се построи
//   takeModel(job)                        → групата от three.js; false, докато не е готова; null при грешка
//   viewOf(job)                           → обещание за погледа към сградата (view в нейния файл) или null
//
// job е от model-recipes.js. По-малкият order минава пръв (разстоянието до центъра на картата); urgent е
// избраният обект и минава пред всички. На компютър частите на модела са слети (model-pack.js); на телефон
// lod.js прави своите варианти от отделните. Без нишка или при грешка в нея моделът се строи тук, както преди.
import { fitChurchTerrain } from './buildings/boyana-ground.js?v=29ba2027';
import { unpackModel } from './model-pack.js?v=29ba2027';
import { recipeFor } from './model-recipes.js?v=29ba2027';
import { phone } from './phone.js?v=29ba2027';

const IDLE = 30_000; // мс без работа, след които нишката се затваря и паметта ѝ се освобождава
const URGENT = -1;
const entries = new Map(); // задача → { id, job, order, model, done, view }
let worker = null, broken = false, resting = 0;

const nameOf = ({ kind, key }) => `${kind} ${key}`;
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function finish(entry, model) {
  entry.model = model;
  entry.building = false;
  entry.view.resolve(null); // ако нишката не го е казала, поглед няма
  entry.done.resolve();
  clearTimeout(resting);
  if (worker && ![...entries.values()].some(({ building }) => building)) resting = setTimeout(close, IDLE);
}
function close() {
  worker?.terminate();
  worker = null;
}

/** Без нишка: един по един, за да има кадри между тях. */
let turn = Promise.resolve();
function buildHere(entry) {
  turn = turn.then(() => new Promise((resolve) => { setTimeout(resolve); })).then(async () => {
    if (!entry.building) return;
    const { view, prepare, build } = await recipeFor(entry.job);
    entry.view.resolve(view ?? null);
    await prepare?.({ urgent: entry.order === URGENT });
    finish(entry, build());
  }).catch((error) => {
    console.warn(`Модел ${entry.job.key}:`, error);
    finish(entry, null);
  });
}

function stop(error) {
  console.warn('Моделите се строят на страницата:', error?.message ?? error);
  broken = true;
  close();
  for (const entry of entries.values()) if (entry.building) buildHere(entry);
}

function receive({ data: { id, view, packed, error } }) {
  const entry = [...entries.values()].find((item) => item.id === id);
  if (!entry?.building) return;
  if (view !== undefined) entry.view.resolve(view);
  if (packed) finish(entry, packed);
  if (error) {
    console.warn(`Модел ${entry.job.key} се строи на страницата:`, error);
    buildHere(entry);
  }
}

function open() {
  if (worker || broken) return worker;
  if (typeof Worker !== 'function') return null;
  try {
    worker = new Worker(new URL('./model-worker.js?v=29ba2027', import.meta.url), { type: 'module', name: phone ? 'phone' : '' });
    worker.onmessage = receive;
    worker.onerror = stop;
  } catch (error) {
    stop(error);
  }
  return worker;
}

export function requestModel(job, { order = 0, urgent = false } = {}) {
  const name = nameOf(job), rank = urgent ? URGENT : order;
  let entry = entries.get(name);
  if (!entry) {
    const thread = open();
    entry = { id: entries.size, job, order: rank, building: true, model: false, done: deferred(), view: deferred() };
    entries.set(name, entry);
    clearTimeout(resting);
    if (thread) thread.postMessage({ id: entry.id, job, order: rank, merge: !phone });
    else buildHere(entry);
  } else if (entry.building && rank < entry.order) {
    entry.order = rank;
    worker?.postMessage({ id: entry.id, order: rank });
  }
  return entry.done.promise;
}

export function takeModel(job) {
  const entry = entries.get(nameOf(job));
  if (!entry) return false;
  const { model } = entry;
  if (!model) return model;
  entry.model = false; // групата влиза в сцената веднъж
  if (model.isObject3D) return model;
  const group = unpackModel(model), { ground } = group.userData;
  if (ground) fitChurchTerrain(group, ground.outline, ground.entrance);
  return group;
}

export async function viewOf(job) {
  requestModel(job, { urgent: true });
  return entries.get(nameOf(job)).view.promise;
}
