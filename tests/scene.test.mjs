// Неподвижните модели в 3D сцената (restWhileStill в web/js/scene.js): същите места, без да се смятат във всеки кадър.
//   node --test "tests/*.test.mjs"
import { register } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

register('./support/three-hooks.mjs', import.meta.url);
const { restWhileStill } = await import('../web/js/scene.js');
const { Group, Mesh, Scene } = await import('three');

/** Сцена с модел от две части, едната вътре в другата. calm: както в scene.js, иначе както си е three.js. */
function sceneWith({ calm }) {
  const scene = new Scene(), group = new Group(), model = new Group(), part = new Mesh(), inner = new Mesh();
  part.position.set(1, 2, 3);
  inner.position.set(0, 0, 5);
  part.add(inner);
  model.add(part);
  model.position.set(100, 200, 0);
  model.rotation.z = 0.7;
  scene.add(group);
  if (calm) {
    scene.matrixAutoUpdate = group.matrixAutoUpdate = false;
    group.addEventListener('childadded', ({ child }) => restWhileStill(child));
  }
  group.add(model);
  let looked = 0;
  const { updateMatrixWorld } = part;
  part.updateMatrixWorld = function (...args) { looked++; updateMatrixWorld.apply(this, args); };
  return { group, model, looked: () => looked, frame() {
    scene.updateMatrixWorld(); // three.js го вика преди всяко рисуване
    const places = [];
    scene.traverse((object) => places.push(object.matrixWorld.toArray()));
    return places;
  } };
}

test('частите на модела са на същите места като в three.js, а докато той стои, не се пресмятат', () => {
  const plain = sceneWith({ calm: false }), calm = sceneWith({ calm: true });
  const same = (what) => assert.deepEqual(calm.frame(), plain.frame(), what);
  same('първият кадър');
  for (let i = 0; i < 5; i++) same('стои');
  assert.deepEqual([plain.looked(), calm.looked()], [6, 1]);

  for (const { model } of [plain, calm]) model.position.z = 550;
  same('релефът го е вдигнал');
  assert.equal(calm.looked(), 2);

  for (const { model } of [plain, calm]) model.add(new Mesh().translateX(7));
  same('опростеният вариант за изглед отдалеч идва по-късно (lod.js)');
  assert.equal(calm.looked(), 3);

  for (const { group } of [plain, calm]) {
    group.position.x = 3;
    group.updateMatrix();
  }
  same('цялата група е преместена');
  assert.equal(calm.looked(), 4);

  // places.boundsOf мери модела в началото и го връща.
  const own = calm.model.updateMatrixWorld;
  for (const { group, model } of [plain, calm]) {
    const at = model.position.clone();
    group.remove(model);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);
    model.position.copy(at);
    group.add(model);
  }
  same('измерен и върнат');
  same('стои');
  assert.equal(calm.looked(), 6);
  assert.equal(calm.model.updateMatrixWorld, own, 'втори път не се закача');
});
