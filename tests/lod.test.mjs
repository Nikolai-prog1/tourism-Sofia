// Олекотените модели за телефон (web/js/lod.js, lod-index.js).
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const { collector, inPieces, makeVariant, simplify } = await import('../web/js/lod-index.js');
const { CELLS, createLod, levelFor, metresPerPixel } = await import('../web/js/lod.js');

const data = (geometry) => ({ position: geometry.attributes.position.array,
  normal: geometry.attributes.normal.array, index: geometry.index?.array });

test('едрата стена остава цяла, а дребните детайли отпадат', () => {
  const wall = new THREE.BoxGeometry(20, 10, 8);
  const { index, source } = simplify(data(wall), 0.5);
  assert.equal(index.length / 3, 12);
  assert.equal(source.length, 24, 'ръбовете пазят отделни нормали');
  assert.ok([...source].every((i) => i < 24));

  const detail = new THREE.SphereGeometry(0.05, 12, 8).translate(3.25, 5.25, 0.25);
  const position = new Float32Array([...wall.attributes.position.array, ...detail.attributes.position.array]);
  const normal = new Float32Array([...wall.attributes.normal.array, ...detail.attributes.normal.array]);
  const both = new Uint32Array([...wall.index.array, ...[...detail.index.array].map((i) => i + 24)]);
  assert.equal(simplify({ position, normal, index: both }, 0.5).index.length / 3, 12);
});

test('стъклото на сантиметри пред стената остава пред нея', () => {
  // Една част с рамка на x = 0 и стъкло на x = 0,06, в едно кубче по дебелина.
  const quad = (x, size) => [x, 0, 0, x, size, 0, x, size, size, x, 0, 0, x, size, size, x, 0, size];
  const side = [0, 0, 0, 0.06, 0, 0, 0.06, 0, 3, 0, 0, 0, 0.06, 0, 3, 0, 0, 3];
  const position = new Float32Array([...side, ...quad(0.06, 3)]);
  const normal = new Float32Array([...Array(6).fill([0, -1, 0]).flat(), ...Array(6).fill([1, 0, 0]).flat()]);
  const { index, source } = simplify({ position, normal }, 0.4);
  assert.ok(index.length > 0);
  for (const i of index) assert.ok(Math.abs(position[source[i] * 3] - 0.06) < 1e-6);
});

test('част, която би изчезнала, се опростява с по-ситно кубче', () => {
  // Тухлени ивици по 25 см: с кубче 1,6 м от тях не би останало нищо и стената би сменила цвета си.
  const stripes = [];
  for (let i = 0; i < 20; i++) {
    const z = i * 0.5 + 0.03;
    stripes.push(0, 0, z, 10, 0, z, 10, 0, z + 0.25, 0, 0, z, 10, 0, z + 0.25, 0, 0, z + 0.25);
  }
  const { index, kept } = simplify({ position: new Float32Array(stripes) }, 1.6);
  assert.ok(index.length > 0);
  assert.ok(kept > 0.6);
});

test('повторните опити с общи буфери дават същите номера като прякото опростяване', () => {
  const part = data(new THREE.BoxGeometry(0.3, 0.3, 0.3));
  assert.deepEqual(simplify(part, 1.6), simplify(part, 0.2));
});

test('слятата геометрия е в координатите на модела, с цвета и посоката на частите', () => {
  const box = new THREE.BoxGeometry(2, 2, 2);
  const matrix = new THREE.Matrix4().makeScale(-1, 1, 1).setPosition(10, 0, 0);
  const { single, joined } = makeVariant({ cell: 0.1, parts: [{
    attributes: { position: { array: box.attributes.position.array, itemSize: 3 }, normal: { array: box.attributes.normal.array, itemSize: 3 } },
    index: box.index.array,
    joined: { surface: 'a', matrix: matrix.elements, normalMatrix: new THREE.Matrix3().getNormalMatrix(matrix).elements, color: [1, 0.5, 0], mirrored: true },
  }] });
  assert.deepEqual(single, [null]);
  const { position, normal, color } = joined[0].attributes;
  const at = (array, i) => new THREE.Vector3().fromArray(array, i * 3);
  assert.deepEqual([...color.slice(0, 3)], [65535, 32768, 0]);
  assert.equal(normal.length / 4, position.length / 3);
  for (let i = 0; i < joined[0].index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => joined[0].index[i + k]);
    const face = at(position, b).sub(at(position, a)).cross(at(position, c).sub(at(position, a))).normalize();
    assert.ok(Math.abs(at(position, a).x - 10) <= 1.001);
    assert.ok(face.dot(new THREE.Vector3().fromArray(normal, a * 4).divideScalar(127)) > 0.99, 'лицето гледа накъдето нормалата');
  }
});

test('задачата стига до нишката цяла, макар и на парчета до 1 MB', () => {
  const long = (Type, length) => Type.from({ length }, (_, i) => i % 1000);
  const job = { cell: 0.4, parts: [
    { attributes: { position: { array: long(Float32Array, 600000), itemSize: 3 }, normal: { array: long(Float32Array, 12), itemSize: 3 } },
      index: long(Uint32Array, 262144), joined: { surface: 'a', color: [1, 0, 0] } },
    { attributes: { position: { array: new Float32Array(0), itemSize: 3 } }, index: undefined, joined: null },
  ] };
  const messages = [...inPieces(job)].map((message) => structuredClone(message));
  assert.ok(messages.every(({ piece }) => !piece || piece.buffer.byteLength <= 1 << 20));
  const collect = collector(), received = messages.map(collect);
  assert.deepEqual(received.slice(0, -1), Array(messages.length - 1).fill(null));
  assert.deepEqual(received.at(-1), job);
  assert.deepEqual(messages.map(collect).at(-1), job, 'следващата задача не заварва старите масиви');
});

test('вариантът следва размера на пиксела и не прескача на границата', () => {
  assert.equal(levelFor(0.1, 0), 0, 'отблизо моделът е пълен');
  assert.equal(levelFor(100, 0), CELLS.length - 1);
  const edge = CELLS[1] / 0.45;
  assert.equal(levelFor(edge * 1.05, 0), 0, 'към по-едрия чак със запас');
  assert.equal(levelFor(edge * 1.05, 1), 1);
  assert.equal(levelFor(edge * 0.95, 1), 0);
});

test('метрите в пиксел отговарят на перспективата', () => {
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 10000);
  const matrix = camera.projectionMatrix;
  const at = new THREE.Vector3(0, 0, -200);
  assert.ok(Math.abs(metresPerPixel(matrix, at, 0, 400) - 1) < 1e-6);
  assert.ok(metresPerPixel(matrix, at, 50, 400) < 1);
  assert.equal(metresPerPixel(matrix, at, 300, 400), 0, 'камерата е в модела');
});

function scene({ run = async (job) => makeVariant(job), sources } = {}) {
  const model = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: '#cc8844' });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 160, 120), material);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
  model.add(ball, trim);
  new THREE.Group().add(model);
  let ready = 0;
  const lod = createLod({ run, sources, onReady: () => { ready++; } });
  if (sources === undefined) lod.add(model);
  const matrix = (distance) => new THREE.PerspectiveCamera(90, 1, 1, 1e5).projectionMatrix.clone()
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, -distance));
  const drawn = () => { const list = []; model.traverse((o) => { if (o.isMesh && o.layers.mask) list.push(o); }); return list; };
  return { lod, model, ball, matrix, drawn, ready: () => ready };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const triangles = (meshes) => meshes.reduce((sum, { geometry }) => sum + geometry.index.count / 3, 0);

test('отдалеч се показва един опростен обект, отблизо пълният модел', async () => {
  const { lod, ball, matrix, drawn } = scene();
  const full = ball.geometry;
  assert.deepEqual(drawn(), [], 'до първия вариант моделът не се рисува');
  assert.equal(lod.update(matrix(600), 400), false);
  await settle();
  assert.equal(lod.update(matrix(600), 400), true, 'моделът се появи');
  assert.equal(drawn().length, 1);
  assert.ok(triangles(drawn()) < full.index.count / 3);

  assert.equal(lod.update(matrix(30), 400), false);
  assert.equal(drawn().length, 2);
  assert.equal(ball.geometry, full);
});

test('докато картата се движи, не се смята нищо и не се качва пълният модел', async () => {
  let jobs = 0;
  const { lod, ball, matrix, drawn, ready } = scene({ run: async (job) => { jobs++; return makeVariant(job); } });
  lod.update(matrix(600), 400, true);
  await settle();
  assert.equal(jobs, 0);
  lod.update(matrix(600), 400);
  await settle();
  assert.deepEqual([jobs, ready()], [1, 1]);
  lod.update(matrix(600), 400);
  const far = drawn();
  lod.update(matrix(30), 400, true);
  assert.deepEqual(drawn(), far);
  lod.update(matrix(30), 400, false);
  assert.ok(drawn().includes(ball));
});

test('щом картата тръгне, пращането към нишката я изчаква да спре', async () => {
  const steps = [];
  const { lod, matrix } = scene({ run: async (job, pause) => {
    await pause();
    steps.push('първа порция');
    lod.update(matrix(600), 400, true);
    await pause();
    steps.push('втора порция');
    return makeVariant(job);
  } });
  lod.update(matrix(600), 400);
  await new Promise((resolve) => { setTimeout(resolve, 120); });
  assert.deepEqual(steps, ['първа порция']);
  lod.update(matrix(600), 400);
  await new Promise((resolve) => { setTimeout(resolve, 80); });
  assert.deepEqual(steps, ['първа порция', 'втора порция']);
});

test('при грешка в нишката моделът се показва пълен', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { lod, matrix, drawn } = scene({ run: async () => { throw new Error('няма памет'); } });
  lod.update(matrix(600), 400);
  await settle();
  assert.equal(lod.update(matrix(600), 400), true);
  assert.equal(drawn().length, 2);
});

test('слятият вариант остава готов и при приближаване', async () => {
  let jobs = 0;
  const { lod, matrix, drawn, ball } = scene({ run: async (job) => { jobs++; return makeVariant(job); } });
  for (let i = 1; i <= 2; i++) {
    lod.update(matrix(600), 400);
    await settle();
    lod.update(matrix(600), 400);
    assert.equal(jobs, 1);
    assert.equal(drawn().length, 1);
    lod.update(matrix(30), 400);
    assert.ok(drawn().includes(ball));
  }
});

/** Модел, който може да се построи наново; sources: 0 маха всяка пълна геометрия, която не се рисува. */
function rebuilt(change = (group) => group) {
  const made = scene({ sources: 0 }), { model } = made, own = [...model.children];
  const shapes = new Map(own.map((part) => [part, part.geometry.clone()]));
  const copy = () => change(model.clone(false).add(...own.map((part) => {
    const twin = part.clone();
    twin.geometry = shapes.get(part).clone();
    return twin;
  })));
  const calls = { rebuild: 0, settled: 0 };
  Object.assign(model, { settled: () => { calls.settled++; }, rebuild: async () => { calls.rebuild++; return copy(); } });
  made.lod.add(model);
  return { ...made, calls };
}

test('пълната геометрия се маха отдалеч и се връща при приближаване', async () => {
  const { lod, ball, matrix, drawn, calls } = rebuilt();
  const { count } = ball.geometry.index, full = ball.geometry;
  for (let i = 0; i < 3; i++) { lod.update(matrix(600), 400); await settle(); }
  assert.deepEqual(calls, { rebuild: 0, settled: 1 });
  assert.equal(full.index, null, 'масивите са освободени');
  assert.equal(drawn().length, 1);

  lod.update(matrix(30), 400);
  assert.equal(drawn().length, 1, 'дотогава стои слятият вариант');
  await settle();
  lod.update(matrix(30), 400);
  assert.ok(drawn().includes(ball));
  assert.equal(ball.geometry.index.count, count);
  assert.equal(calls.rebuild, 1);

  lod.update(matrix(600), 400);
  assert.equal(full.index, null, 'след отдалечаване пак се освобождава');
  assert.equal(drawn().length, 1);
});

test('скрит модел също освобождава пълната си геометрия и после се показва веднага', async () => {
  const { lod, model, ball, matrix, drawn } = rebuilt();
  const full = ball.geometry;
  model.visible = false;
  for (let i = 0; i < 3; i++) { lod.update(matrix(30), 400); await settle(); }
  assert.equal(full.index, null);
  model.visible = true;
  assert.equal(lod.update(matrix(30), 400), true);
  assert.equal(drawn().length, 1);
});

test('при различен или неуспешен повторен строеж остава слятият вариант', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { setTimeout: wait } = globalThis;
  t.mock.method(globalThis, 'setTimeout', (run, ms) => (ms < 1000 ? wait(run, ms) : 0)); // без чакане за новия опит
  const { lod, matrix, drawn, calls } = rebuilt((group) => { group.children.pop(); group.children.pop(); return group; });
  for (let i = 0; i < 3; i++) { lod.update(matrix(600), 400); await settle(); }
  for (let i = 0; i < 3; i++) { lod.update(matrix(30), 400); await settle(); }
  assert.equal(calls.rebuild, 1, 'следващият опит е след време');
  assert.equal(drawn().length, 1);
});

test('близък модел зад камерата не се строи пълен, а вече пълният се освобождава', async () => {
  const { lod, ball, matrix, drawn, calls } = rebuilt();
  const full = ball.geometry, behind = matrix(-30);
  for (let i = 0; i < 3; i++) { lod.update(behind, 400); await settle(); }
  assert.equal(drawn().length, 1);
  assert.equal(calls.rebuild, 0);
  for (let i = 0; i < 2; i++) { lod.update(matrix(30), 400); await settle(); }
  assert.ok(drawn().includes(ball));
  lod.update(behind, 400);
  assert.equal(full.index, null);
  assert.equal(drawn().length, 1);
});
