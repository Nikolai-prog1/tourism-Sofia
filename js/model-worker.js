// Нишката на model-builder.js: строи подробните модели, докато картата се движи.
//
//   { id, job, order, merge }  → { id, view }, щом файлът на сградата е зареден,
//                              → { id, packed }, щом моделът е построен (model-pack.js)
//   { id, order }              чакаща задача минава напред; по-малкият order е пръв, отрицателният е избраният обект
//
// При грешка отговорът е { id, error } и страницата строи модела сама.

// phone.js пита за вида на екрана, а надписите се рисуват върху платно. Нишката няма нито едното, нито другото.
globalThis.matchMedia ??= () => ({ matches: self.name === 'light' });
globalThis.document ??= { createElement: () => new OffscreenCanvas(1, 1) };

const LOADING = 6; // файла на сгради наведнъж: близките да не чакат кода на всички останали
const tools = Promise.all([import('./model-recipes.js?v=5b881977'), import('./model-pack.js?v=5b881977')]);
const items = new Map(); // id → { id, job, order, merge, recipe }
const waiting = []; // чакат файла си
const ready = []; // заредени и с отлети скулптури, чакат строеж
let loading = 0, next = 0;

function first(list) {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (list[i].order < list[best].order) best = i;
  return best;
}
const fail = ({ id }, error) => self.postMessage({ id, error: error?.stack ?? String(error) });

function load() {
  while (waiting.length) {
    const i = first(waiting);
    if (loading >= LOADING && waiting[i].order >= 0) return;
    const [item] = waiting.splice(i, 1);
    prepare(item).catch((error) => fail(item, error));
  }
}

async function prepare(item) {
  loading++;
  try {
    const [{ recipeFor }] = await tools;
    item.recipe = await recipeFor(item.job);
  } finally {
    loading--;
    load();
  }
  self.postMessage({ id: item.id, view: item.recipe.view ?? null });
  await item.recipe.prepare?.({ urgent: item.order < 0 });
  ready.push(item);
  schedule();
}

/** По един модел наведнъж: между два идват новите съобщения. */
function schedule() {
  if (ready.length) next ||= setTimeout(buildOne);
}

async function buildOne() {
  next = 0;
  const [item] = ready.splice(first(ready), 1);
  schedule();
  try {
    const [, { packModel }] = await tools;
    const { packed, buffers } = packModel(item.recipe.build(), { merge: item.merge });
    self.postMessage({ id: item.id, packed }, buffers);
  } catch (error) {
    fail(item, error);
  }
}

self.onmessage = ({ data: { id, job, order, merge } }) => {
  if (job) {
    const item = { id, job, order, merge };
    items.set(id, item);
    waiting.push(item);
  } else {
    const item = items.get(id);
    item.order = order;
    if (order < 0 && item.recipe && !ready.includes(item)) item.recipe.prepare?.({ urgent: true });
  }
  load();
};
