// Подробните модели се строят в отделна нишка (model-worker.js): сградата е до половин милион триъгълника и
// строежът ѝ на страницата спираше картата за 100–200 мс.
//
//   requestModel(job, { order, urgent })  → обещание: моделът е построен или не може да се построи
//   takeModel(job)                        → групата от three.js; false, докато не е готова; null при грешка
//   viewOf(job)                           → обещание за погледа към сградата (view в нейния файл) или null
//
// job е от model-recipes.js. По-малкият order минава пръв (разстоянието до центъра на картата); urgent е
// избраният обект и минава пред всички. На компютър частите на модела са слети (model-pack.js); в лекия режим
// (phone.js) lod.js прави своите варианти от отделните. Без нишка или при грешка в нея моделът се строи тук,
// както преди.
//
// В лекия режим готовите модели не се трупат в паметта: наведнъж се строят най-много AHEAD, а следващият тръгва,
// щом lod.js каже, че пълната геометрия на някой вече може да се махне (model.settled). model.rebuild() строи
// същия модел още веднъж, когато тя пак потрябва.
import { fitChurchTerrain } from './buildings/boyana-ground.js?v=5b881977';
import { packModel, unpackModel } from './model-pack.js?v=5b881977';
import { recipeFor } from './model-recipes.js?v=5b881977';
import { light, saving } from './phone.js?v=5b881977';

const IDLE = light ? 4_000 : 30_000; // мс без работа, след които нишката се затваря и паметта ѝ се освобождава
const URGENT = -1;
const AHEAD = saving ? 1 : light ? 4 : Infinity;
const HELD = 10_000; // мс, след които взет или невзет модел вече не задържа следващите
const entries = new Map(); // задача → { id, job, order, model, done, view }
const held = new Set(); // задачите, които заемат място от AHEAD
let worker = null, broken = false, resting = 0, nextId = 0;

const nameOf = ({ kind, key }) => `${kind} ${key}`;
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function letGo(entry) {
  if (held.delete(entry)) send();
}
/** Праща на нишката чакащите задачи, за които има място; избраният обект не чака. */
function send() {
  const queued = [...entries.values()].filter((entry) => entry.queued).sort((a, b) => a.order - b.order);
  for (const entry of queued) {
    if (held.size >= AHEAD && entry.order !== URGENT) return;
    entry.queued = false;
    held.add(entry);
    worker.postMessage({ id: entry.id, job: entry.job, order: entry.order, merge: !light });
  }
}

function finish(entry, model) {
  entry.model = model;
  entry.building = false;
  entry.view.resolve(null); // ако нишката не го е казала, поглед няма
  entry.done.resolve();
  if (!model) letGo(entry);
  else if (AHEAD < Infinity) setTimeout(letGo, HELD, entry);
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
  entry.queued = false;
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
    worker = new Worker(new URL('./model-worker.js?v=5b881977', import.meta.url), { type: 'module', name: light ? 'light' : '' });
    worker.onmessage = receive;
    worker.onerror = stop;
  } catch (error) {
    stop(error);
  }
  return worker;
}

export const requestModel = (job, { order = 0, urgent = false } = {}) => request(nameOf(job), job, urgent ? URGENT : order);

function request(name, job, rank) {
  let entry = entries.get(name);
  if (!entry) {
    const thread = open();
    entry = { id: nextId++, job, order: rank, building: true, queued: Boolean(thread), model: false, done: deferred(), view: deferred() };
    entries.set(name, entry);
    clearTimeout(resting);
    if (thread) send();
    else buildHere(entry);
  } else if (entry.building && rank < entry.order) {
    entry.order = rank;
    if (entry.queued) send();
    else worker?.postMessage({ id: entry.id, order: rank });
  }
  return entry.done.promise;
}

export function takeModel(job) {
  const entry = entries.get(nameOf(job));
  if (!entry) return false;
  const model = portable(entry.model);
  if (!model) return model;
  entry.model = false; // групата влиза в сцената веднъж
  if (model.isObject3D) {
    letGo(entry); // остава цял
    return model;
  }
  const group = unpacked(model);
  if (light) Object.assign(group, { settled: () => letGo(entry), rebuild: () => rebuild(job) });
  return group;
}

/** В лекия режим и построеният на страницата модел става като от нишката, за да може да се освобождава (lod.js). */
function portable(model) {
  if (!light || !model?.isObject3D) return model;
  try {
    return packModel(model).packed;
  } catch (error) {
    console.warn('Модел без повторен строеж:', error);
    return model;
  }
}

function unpacked(model) {
  const group = unpackModel(model), { ground } = group.userData;
  if (ground) fitChurchTerrain(group, ground.outline, ground.entrance);
  return group;
}

/** Същият модел още веднъж. Записът в entries остава за първия: задачата е отделна и не чака реда на останалите. */
async function rebuild(job) {
  const name = `${nameOf(job)} отново`;
  await request(name, job, URGENT);
  const entry = entries.get(name), model = portable(entry.model);
  entries.delete(name);
  letGo(entry);
  return model && !model.isObject3D ? unpacked(model) : null;
}

export async function viewOf(job) {
  requestModel(job, { urgent: true });
  return entries.get(nameOf(job)).view.promise;
}
