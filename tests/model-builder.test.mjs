// Тестове на model-builder.js и model-worker.js: строеж на подробните модели в отделна нишка.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const { packModel } = await import('../web/js/model-pack.js');
const { detailed } = await import('../web/js/buildings/registry.js');

// Измислени сгради: истинските ги строи tests/buildings.test.mjs.
const job = (key) => ({ kind: 'detailed', key, footprint: { at: [23.32, 42.69], rings: null } });
function cube(height) {
  const root = new THREE.Group();
  root.userData.height = height;
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, height), new THREE.MeshStandardMaterial()));
  return root;
}
let cast;
const casting = new Promise((resolve) => { cast = resolve; });
Object.assign(detailed, {
  'proba:1': async () => ({ view: { bearing: 40 }, build: () => cube(10) }),
  'proba:2': async () => ({ build: () => cube(20) }),
  'proba:cast': async () => ({ prepare: () => casting, build: () => cube(30) }),
  'proba:build': async () => ({ view: { bearing: 1 }, build() { throw new Error('проба'); } }),
  'proba:import': async () => { throw new Error('проба'); },
});
const [first, second] = ['proba:1', 'proba:2'].map(job);

const quiet = async (run) => {
  const { warn } = console, said = [];
  console.warn = (...words) => said.push(words.join(' '));
  try { await run(said); } finally { console.warn = warn; }
};
/** Нов екземпляр на модула с нишка, която само записва съобщенията. */
async function withWorker(name) {
  const workers = [];
  globalThis.Worker = class {
    constructor(url, options) { Object.assign(this, { url: String(url), options, sent: [] }); workers.push(this); }
    postMessage(message) { this.sent.push(message); }
    terminate() { this.closed = true; }
  };
  return { workers, builder: await import(`../web/js/model-builder.js?${name}`) };
}

// Картата с импорти на страницата (three → vendor) не важи в нишка: там голо име спира зареждането на модела.
const IMPORTS = /^(?:import|export)\s+[\w$*{},\s]*?\bfrom\s+'([^']+)'|^import\s+'([^']+)'|\bimport\(\s*'([^']+)'|\bnew URL\(\s*'([^']+)'/gm;
test('всичко, което нишката зарежда, е с относителен адрес', () => {
  const seen = new Set(), waiting = [new URL('../web/js/model-worker.js', import.meta.url).href];
  while (waiting.length) {
    const url = waiting.pop();
    if (seen.has(url) || url.includes('/vendor/')) continue;
    seen.add(url);
    for (const found of readFileSync(new URL(url), 'utf8').matchAll(IMPORTS)) {
      const specifier = found.slice(1).find(Boolean);
      assert.match(specifier, /^\.\.?\//, `${url.split('/web/')[1]}: ${specifier}`);
      waiting.push(new URL(specifier, url).href);
    }
  }
  assert.ok(seen.size > 80, `само ${seen.size} файла`); // сградите, частите им, храмовете, театърът, глината
});

test('без нишка моделът се строи на страницата и влиза в сцената веднъж', async () => {
  delete globalThis.Worker;
  const { requestModel, takeModel, viewOf } = await import('../web/js/model-builder.js?here');
  assert.equal(takeModel(first), false);
  const ready = requestModel(first);
  assert.equal(takeModel(first), false);
  assert.equal(requestModel(first), ready); // един и същ строеж
  await ready;
  assert.equal(takeModel(first).userData.height, 10);
  assert.equal(takeModel(first), false);
  assert.deepEqual(await viewOf(first), { bearing: 40 });
  assert.equal(await viewOf(second), null); // файлът няма свой поглед
});

test('модел, който не може да се построи, дава null, за да влезе параметричният', () => quiet(async (said) => {
  delete globalThis.Worker;
  const { requestModel, takeModel, viewOf } = await import('../web/js/model-builder.js?failing');
  for (const key of ['proba:build', 'proba:import']) {
    await requestModel(job(key));
    assert.equal(takeModel(job(key)), null);
  }
  assert.deepEqual(await viewOf(job('proba:build')), { bearing: 1 });
  assert.equal(await viewOf(job('proba:import')), null);
  assert.equal(said.length, 2);
}));

test('нишката получава задачата веднъж, а избраният обект минава напред', async () => {
  const { workers, builder: { requestModel, takeModel, viewOf } } = await withWorker('orders');
  const ready = requestModel(first, { order: 300 });
  requestModel(second, { order: 200 });
  requestModel(first, { order: 500 }); // по-далеч: нищо ново
  const view = viewOf(first);
  const [{ sent, url }] = workers;
  assert.equal(workers.length, 1);
  assert.match(url, /\/web\/js\/model-worker\.js$/);
  assert.deepEqual(sent, [
    { id: 0, job: first, order: 300, merge: true }, { id: 1, job: second, order: 200, merge: true }, { id: 0, order: -1 },
  ]);

  workers[0].onmessage({ data: { id: 0, view: { bearing: 7 } } });
  assert.deepEqual(await view, { bearing: 7 }); // погледът се знае преди модела
  assert.equal(takeModel(first), false);
  workers[0].onmessage({ data: { id: 0, packed: packModel(cube(12), { merge: true }).packed } });
  await ready;
  assert.equal(takeModel(first).userData.height, 12);
  // Останалият модел още се строи, затова нишката не се затваря.
  assert.ok(!workers[0].closed);
});

test('при грешка в нишката моделът се строи на страницата, а при спряла нишка и останалите', () => quiet(async (said) => {
  const { workers, builder: { requestModel, takeModel } } = await withWorker('broken');
  const one = requestModel(first), two = requestModel(second);
  workers[0].onmessage({ data: { id: 0, error: 'проба' } });
  await one;
  assert.equal(takeModel(first).userData.height, 10);
  assert.equal(takeModel(second), false);
  workers[0].onerror({ message: 'спря' });
  assert.ok(workers[0].closed);
  await two;
  assert.equal(takeModel(second).userData.height, 20);
  assert.equal(said.length, 2);
  const third = job('proba:build');
  await requestModel(third); // нова нишка не се отваря
  assert.equal(workers.length, 1);
}));

test('нишката казва погледа, щом зареди файла, и строи първо най-близкия', async () => {
  delete globalThis.Worker;
  const sent = [];
  globalThis.self = { name: '', postMessage: (message, buffers) => sent.push({ ...message, buffers }) };
  await import('../web/js/model-worker.js');
  const until = async (done) => {
    for (let i = 0; !done(); i++) {
      assert.ok(i < 600, JSON.stringify(sent.map(({ id, error }) => [id, error])));
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
  };
  const built = () => sent.filter(({ packed }) => packed);
  // Третият чака отливката си и затова е последен, макар да е по-близо от първия.
  const keys = ['proba:1', 'proba:2', 'proba:cast'];
  [900, 100, 500].forEach((order, id) => self.onmessage({ data: { id, job: job(keys[id]), order, merge: true } }));
  self.onmessage({ data: { id: 3, job: job('proba:build'), order: 1, merge: true } });
  await until(() => built().length === 2 && sent.some(({ error }) => error));
  cast();
  await until(() => built().length === 3);
  assert.deepEqual(built().map(({ id }) => id), [1, 0, 2]);
  assert.match(sent.find(({ error }) => error).error, /проба/);
  for (const id of [0, 1, 2]) {
    assert.ok(sent.findIndex((m) => m.id === id && 'view' in m) < sent.findIndex((m) => m.id === id && m.packed));
  }
  const { packed: { parts }, buffers } = built()[0];
  assert.ok(parts.length && buffers.length && buffers.every((buffer) => buffer instanceof ArrayBuffer));
  delete globalThis.self;
});

test('на телефон чакат най-много четири модела, а освободен модел се строи пак', async () => {
  // phone.js е общ за процеса и вече е решил, че екранът е на компютър: тук се зарежда в отделна нишка.
  const { Worker: Thread } = await import('node:worker_threads');
  const code = `
    import { register } from 'node:module';
    import { parentPort } from 'node:worker_threads';
    register(${JSON.stringify(new URL('./support/three-hooks.mjs', import.meta.url).href)});
    globalThis.matchMedia = () => ({ matches: true });
    const sent = [];
    let answer;
    globalThis.Worker = class { constructor() { answer = (data) => this.onmessage({ data }); } postMessage(m) { sent.push(m); } terminate() {} };
    const base = ${JSON.stringify(new URL('../web/js/', import.meta.url).href)};
    const THREE = await import('three');
    const { packModel } = await import(base + 'model-pack.js');
    const { requestModel, takeModel } = await import(base + 'model-builder.js');
    const job = (i) => ({ kind: 'detailed', key: 'proba:' + i });
    const packed = () => packModel(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshStandardMaterial()))).packed;
    const log = [];
    const ids = () => log.push(sent.filter((m) => m.job).map((m) => m.id));
    for (let i = 0; i < 6; i++) requestModel(job(i), { order: 100 - i });
    ids();
    requestModel(job(0), { urgent: true });
    requestModel(job(5), { urgent: true });
    ids();
    answer({ id: 1, packed: packed() });
    const model = takeModel(job(1));
    for (const id of [0, 2, 3, 5]) { answer({ id, packed: packed() }); takeModel(job(id)).settled(); }
    ids();
    const again = model.rebuild();
    const last = sent.at(-1);
    answer({ id: last.id, packed: packed() });
    log.push([last.job.key, last.order, (await again).children.length, takeModel(job(1))]);
    // Без OffscreenCanvas (по-стар iPhone) нишката отказва и моделът се строи на страницата: и той може пак.
    console.warn = () => {};
    const { detailed } = await import(base + 'buildings/registry.js');
    detailed['proba:4'] = async () => ({ build: () => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshStandardMaterial())) });
    answer({ id: 4, error: 'без платно' });
    await requestModel(job(4));
    const here = takeModel(job(4)), rebuilt = here.rebuild();
    answer({ id: sent.at(-1).id, error: 'без платно' });
    log.push([here.children.length, (await rebuilt).children[0].geometry.index.count]);
    parentPort.postMessage(log);
    process.exit();
  `;
  const thread = new Thread(new URL(`data:text/javascript,${encodeURIComponent(code)}`));
  const log = await new Promise((resolve, reject) => { thread.on('message', resolve); thread.on('error', reject); });
  assert.deepEqual(log, [[0, 1, 2, 3], [0, 1, 2, 3, 5], [0, 1, 2, 3, 5, 4], ['proba:1', -1, 1, false], [1, 36]]);
});
