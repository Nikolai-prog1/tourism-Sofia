// Тестове на pick.js: коя сграда е под курсора и кой запис се отваря.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const { nearest, obstacles, preferredKey, screenRay, shell, solidsOf } = await import('../web/js/pick.js');
const { metresFrom } = await import('../web/js/frame.js');
const { packModel, unpackModel } = await import('../web/js/model-pack.js');

// Камера на 100 м южно и 60 м над земята, насочена към началото на сцената.
const size = { width: 800, height: 600 };
const camera = new THREE.PerspectiveCamera(40, size.width / size.height, 1, 1000);
camera.up.set(0, 0, 1);
camera.position.set(0, -100, 60);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
const screen = (x, y, z) => {
  const p = new THREE.Vector3(x, y, z).applyMatrix4(matrix);
  return { x: (p.x + 1) / 2 * size.width, y: (1 - p.y) / 2 * size.height };
};
const at = (x, y, z) => screenRay(matrix, screen(x, y, z), size);
const block = (x, y, h, material = new THREE.MeshStandardMaterial()) => {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, h), material);
  mesh.position.set(x, y, h / 2);
  group.add(mesh);
  group.updateMatrixWorld(true);
  return group;
};

test('лъчът минава през точката, върху която е курсорът', () => {
  assert.ok(at(12, 7, 5).distanceToPoint(new THREE.Vector3(12, 7, 5)) < 1e-6);
});

test('покривът се цели, макар че на екрана е над контура на земята', () => {
  const tower = { object: block(0, 0, 40), keys: ['arhitektura:1'] };
  assert.equal(nearest(at(0, 0, 40), [tower])?.keys[0], 'arhitektura:1');
  assert.equal(nearest(at(30, 0, 0), [tower]), null);
});

test('избира се по-близката от две сгради една зад друга', () => {
  const front = { object: block(0, -20, 20), keys: ['a:1'] }, back = { object: block(0, 20, 20), keys: ['b:1'] };
  assert.deepEqual(nearest(at(0, -25, 10), [back, front]).keys, ['a:1']);
  assert.deepEqual(nearest(at(0, 20, 20), [back, front]).keys, ['b:1']);
});

test('търсенето по блокове намира същото като обхождането на всички триъгълници', () => {
  const source = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial(), glass = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  source.add(new THREE.Mesh(new THREE.TorusKnotGeometry(14, 4, 160, 24), stone));
  source.add(new THREE.Mesh(new THREE.SphereGeometry(9, 60, 40).translate(-22, 8, 6), stone));
  source.add(new THREE.Mesh(new THREE.PlaneGeometry(40, 40, 30, 30), glass));
  const model = unpackModel(packModel(source, { merge: true }).packed);
  model.position.set(5, -3, 12);
  model.rotation.z = 0.7;
  model.scale.setScalar(1.3);
  model.updateMatrixWorld(true);
  const all = model.clone();
  all.traverse((part) => {
    if (part.isMesh) part.geometry = Object.assign(part.geometry.clone(), { userData: {} });
  });
  assert.ok(solidsOf(model).every(({ geometry }) => geometry.userData.blocks.length > 6));
  let hits = 0;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 30; j++) {
    const ray = screenRay(matrix, { x: 20 * i + 7, y: 20 * j + 3 }, size);
    const quick = nearest(ray, [{ object: model }]), full = nearest(ray, [{ object: all }]);
    assert.equal(quick?.distance, full?.distance, `${i}, ${j}`);
    hits += Boolean(quick);
  }
  assert.ok(hits > 200, `само ${hits} попадения`);
  for (const { geometry } of solidsOf(model)) assert.deepEqual(geometry.drawRange, { start: 0, count: Infinity });
});

test('надписите, меките сенки и скритите части не се целят', () => {
  const model = block(0, 0, 10);
  model.add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ transparent: true })));
  const hidden = block(30, 0, 10).children[0];
  hidden.visible = false;
  model.add(hidden);
  model.updateMatrixWorld(true);
  assert.equal(solidsOf(model).length, 1);
  assert.equal(nearest(at(30, 0, 5), [{ object: model }]), null);
});

test('обемът по контура има двор и височината на сградата', () => {
  const origin = [23.32, 42.69];
  const project = metresFrom(origin);
  const ring = (r) => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]]
    .map(([x, y]) => [origin[0] + x * 1.2e-5, origin[1] + y * 9e-6]);
  const object = shell({ at: origin, rings: [ring(20), ring(8)], height: 12 }, project);
  object.updateMatrixWorld();
  const top = new THREE.Box3().setFromObject(object).max.z;
  assert.equal(top, 12);
  const down = (x) => new THREE.Ray(new THREE.Vector3(x, 0, 100), new THREE.Vector3(0, 0, -1));
  assert.equal(nearest(down(14), [{ object }]).distance, 88);
  assert.equal(nearest(down(0), [{ object }]), null);
});

test('обикновена сграда отпред закрива обекта, а встрани, зад него и под лъча не пречи', () => {
  const origin = [23.32, 42.69];
  const project = metresFrom(origin);
  const building = (x, y, height) => ({ height, rings: [[[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]]
    .map(([dx, dy]) => [origin[0] + (x + dx) / 81800, origin[1] + (y + dy) / 111300])] });
  const ground = 3;
  const ray = at(0, 20, 10);
  const along = (...buildings) => obstacles(buildings, project, () => ground)(ray);
  const landmark = nearest(ray, [{ object: block(0, 20, 20), keys: ['a:1'] }]);

  const front = nearest(ray, along(building(0, -20, 30)));
  assert.ok(front.distance < landmark.distance);
  assert.equal(front.object.position.z, ground);
  assert.ok(nearest(ray, along(building(0, 34, 30))).distance > landmark.distance);
  assert.equal(along(building(25, -20, 30), building(0, -20, 6)).length, 0);
  assert.equal(obstacles([building(0, -20, 30)], project, () => null)(ray).length, 0);
});

test('от записите на едно място се отваря този от включен слой', () => {
  const always = (key) => key.startsWith('arhitektura:');
  const choose = (keys, on = []) => preferredKey(keys, { isOn: (key) => on.includes(key), isAlways: always });
  assert.equal(choose(['galerii:5', 'arhitektura:3']), 'arhitektura:3');
  assert.equal(choose(['arhitektura:3', 'galerii:5'], ['galerii:5']), 'galerii:5');
  assert.equal(choose(['arhitektura:0', 't:2679']), 't:2679');
  assert.equal(choose(['t:2679', 'arhitektura:0'], ['arhitektura:0']), 'arhitektura:0');
});
