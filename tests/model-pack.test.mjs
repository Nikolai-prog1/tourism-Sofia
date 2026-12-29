// Опаковането на подробните модели (web/js/model-pack.js): след пренасяне и сливане моделът е същият.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./support/three-hooks.mjs', import.meta.url);
const THREE = await import('three');
const { BLOCK, Unpackable, halved, packModel, unpackModel } = await import('../web/js/model-pack.js');
const { painted, weather, WORN } = await import('../web/js/surface.js');

/** Моделът, както пристига на страницата: копие през structuredClone с прехвърлени буфери. */
function carried(root, options) {
  const { packed, buffers } = packModel(root, options);
  return unpackModel(structuredClone(packed, { transfer: buffers }));
}
const meshesOf = (root) => {
  const list = [];
  root.traverse((o) => { if (o.isMesh || o.isLineSegments) list.push(o); });
  return list;
};

/** Всеки триъгълник като текст: къде са върховете му в модела, накъде гледат и каква е повърхността. */
function faces(root) {
  root.updateMatrixWorld(true);
  const list = [];
  for (const { geometry: g, material: m, matrixWorld } of meshesOf(root)) {
    const { position, normal, paint, rough, color, uv } = g.attributes, count = (g.index ?? position).count;
    const v = new THREE.Vector3(), c = new THREE.Color(), corner = [];
    for (let i = 0; i < count; i++) {
      const at = g.index ? g.index.getX(i) : i;
      if (paint) c.setRGB(paint.getX(at), paint.getY(at), paint.getZ(at), THREE.SRGBColorSpace);
      else c.copy(m.color);
      const code = paint && Math.round(paint.getW(at) * 255);
      const place = v.fromBufferAttribute(position, at).applyMatrix4(matrixWorld).toArray().map((x) => x.toFixed(4));
      const facing = normal && m.isMeshStandardMaterial
        ? [normal.getX(at), normal.getY(at), normal.getZ(at)].map((x) => Math.round(x * 5000)) : [];
      corner.push([place, facing, c.getHexString(),
        m.isMeshStandardMaterial ? [(rough ? rough.getX(at) : m.roughness).toFixed(3), (paint ? (code % WORN) / 100 : m.metalness).toFixed(3),
          paint ? code >= WORN : m.userData.weathered === true, m.side, m.flatShading] : [],
        color && m.vertexColors ? [color.getX(at), color.getY(at), color.getZ(at)] : [], uv && m.map ? [uv.getX(at), uv.getY(at)] : []].join());
    }
    for (let i = 0; i < count; i += 3) list.push(corner.slice(i, i + 3).join(' | '));
  }
  return list.sort();
}

function building() {
  const model = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = 0.4;
  body.position.set(3, -2, 0);
  model.add(body);
  const add = (geometry, material, parent = body) => {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };
  const stone = (options) => weather(new THREE.MeshStandardMaterial({ roughness: 0.82, ...options }));
  add(new THREE.BoxGeometry(4, 6, 8).toNonIndexed(), stone({ color: '#d8c7a4' }));
  add(new THREE.SphereGeometry(2, 12, 8).translate(0, 0, 6), stone({ color: '#c9a155', metalness: 0.72, roughness: 0.31 }));
  add(new THREE.CylinderGeometry(1, 1, 5, 9), stone({ color: '#30353a', roughness: 0.55 }));
  add(new THREE.PlaneGeometry(3, 3), stone({ color: '#8a5a44', side: THREE.DoubleSide }));
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#445566', flatShading: true }));
  return { model, body, add, stone };
}

test('обикновените повърхности в една рамка стават една част, а триъгълниците са същите', () => {
  const { model } = building();
  const before = faces(model), after = carried(model, { merge: true });
  assert.deepEqual(faces(after), before);
  assert.equal(meshesOf(after).length, 3, 'едностранни, двустранни и с плоски лица');
  const again = carried(building().model, { merge: true });
  const materials = (root) => meshesOf(root).map(({ material }) => material);
  assert.deepEqual(materials(again), materials(after), 'материалите са общи за всички модели');
});

test('без сливане всяка част остава със своя материал', () => {
  const { model } = building();
  const before = faces(model), after = carried(model);
  assert.deepEqual(faces(after), before);
  assert.deepEqual(meshesOf(after).map(({ material }) => material.color.getHexString()),
    ['d8c7a4', 'c9a155', '30353a', '8a5a44', '445566']);
  const [wall, gold] = meshesOf(after).map(({ material }) => material);
  assert.equal(wall.customProgramCacheKey(), 'weather-0.09-0.22-2.5');
  assert.ok(wall.userData.weathered && !gold.userData.weathered, 'металът не се износва');
  assert.equal(wall.normalScale.x, 1);
});

test('еднаквите върхове са един, а триъгълниците без лице отпадат', () => {
  const model = new THREE.Group();
  const cone = new THREE.ConeGeometry(1, 2, 8, 1, true).toNonIndexed(); // горният ред е сляпа ивица
  model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), new THREE.MeshStandardMaterial()));
  model.add(new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })));
  const [box] = meshesOf(carried(model, { merge: true }));
  assert.equal(box.geometry.attributes.position.count, 24);
  assert.equal(box.geometry.index.count, 36);
  assert.ok(box.geometry.index.array instanceof Uint16Array);
});

test('частите в различни рамки не се сливат: износването чете собствените им координати', () => {
  const { model, add, stone } = building();
  const wing = new THREE.Group();
  wing.position.set(10, 0, 0);
  wing.scale.set(-1, 1, 1);
  model.add(wing);
  add(new THREE.BoxGeometry(2, 2, 2), stone({ color: '#d8c7a4' }), wing);
  const before = faces(model), after = carried(model, { merge: true });
  assert.equal(meshesOf(after).length, 4);
  assert.deepEqual(faces(after), before);
  assert.ok(meshesOf(after).some(({ matrixWorld }) => matrixWorld.determinant() < 0), 'огледалната рамка остава огледална');
});

test('свой шейдър, текстура, цвят по върховете, прозрачност и линии се пренасят отделно', () => {
  const { model, add, stone } = building();
  const brick = stone({ color: '#a05a40' }), wear = brick.onBeforeCompile;
  brick.onBeforeCompile = (shader, renderer) => {
    wear.call(brick, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n// фуги');
  };
  brick.customProgramCacheKey = () => 'weather-тухла';
  add(new THREE.BoxGeometry(1, 2, 3), brick);
  const pixels = new THREE.DataTexture(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 2, 1);
  Object.assign(pixels, { colorSpace: THREE.SRGBColorSpace, flipY: true, anisotropy: 4, wrapS: THREE.RepeatWrapping });
  pixels.repeat.set(2, 3);
  const sign = add(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: pixels, transparent: true, depthWrite: false }));
  Object.assign(sign, { renderOrder: 2, name: 'надпис' });
  const cast = new THREE.IcosahedronGeometry(1, 1);
  cast.setAttribute('color', new THREE.Float32BufferAttribute(cast.attributes.position.array.map(Math.abs), 3));
  Object.assign(add(cast, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })), { castShadow: true, userData: { shadowMarked: true } });
  add(new THREE.BoxGeometry(1, 1, 2), new THREE.MeshStandardMaterial({ color: '#123456', polygonOffset: true, polygonOffsetFactor: -1 }));
  add(new THREE.BoxGeometry(1, 3, 1), new THREE.MeshStandardMaterial({ emissive: '#ffcc88', emissiveIntensity: 0.4 }));
  model.children[0].add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#111111' })));
  const before = faces(model), after = carried(model, { merge: true });
  assert.deepEqual(faces(after), before);
  assert.equal(meshesOf(after).length, 3 + 6);

  const by = (test) => meshesOf(after).find(({ material }) => test(material)).material;
  const shader = { vertexShader: '', fragmentShader: '' };
  const courses = by((m) => m.customProgramCacheKey() === 'weather-тухла');
  courses.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /wNoise[\s\S]*\/\/ фуги/, 'текстът на шейдъра е готов, с износването в него');
  const { map } = by((m) => m.map);
  assert.deepEqual([...map.image.data], [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([map.flipY, map.anisotropy, map.wrapS, map.colorSpace, map.repeat.y, map.version],
    [true, 4, THREE.RepeatWrapping, THREE.SRGBColorSpace, 3, 1]);
  assert.equal(by((m) => m.polygonOffset).polygonOffsetFactor, -1);
  assert.equal(by((m) => m.emissiveIntensity === 0.4).emissive.getHexString(), 'ffcc88');
  const [lettering] = meshesOf(after).filter(({ name }) => name === 'надпис');
  assert.deepEqual([lettering.renderOrder, lettering.material.transparent, lettering.material.depthWrite], [2, true, false]);
  assert.ok(meshesOf(after).some((m) => m.castShadow && m.userData.shadowMarked), 'собствените настройки за сенките остават');
});

test('редът на рисуване е редът на материалите', () => {
  const { model } = building();
  const [first, second] = [new THREE.MeshStandardMaterial({ color: '#010203', emissive: '#111111' }), new THREE.MeshStandardMaterial({ color: '#040506', emissive: '#111111' })];
  model.children[0].add(new THREE.Mesh(new THREE.BoxGeometry(), second), new THREE.Mesh(new THREE.BoxGeometry(), first));
  const own = meshesOf(carried(model, { merge: true })).map(({ material }) => material).filter((m) => m.emissive.getHex());
  assert.deepEqual(own.map(({ color }) => color.getHexString()), ['010203', '040506']);
  assert.ok(own[0].id < own[1].id);
});

test('рамката и данните на модела се запазват, а частите не се смятат наново', () => {
  const { model } = building();
  model.rotation.z = 0.7;
  Object.assign(model.userData, { height: 47, ground: { outline: [[0, 1]] } });
  const before = faces(model), after = carried(model, { merge: true });
  assert.equal(after.rotation.z, 0.7);
  assert.deepEqual(after.userData, { height: 47, ground: { outline: [[0, 1]] } });
  assert.deepEqual(faces(after), before);
  assert.ok(after.matrixAutoUpdate && meshesOf(after).every(({ matrixAutoUpdate }) => !matrixAutoUpdate));
});

test('габаритите са готови: на частта и на всеки блок триъгълници', () => {
  const model = new THREE.Group();
  model.add(new THREE.Mesh(new THREE.SphereGeometry(3, 40, 30).translate(1, 2, 3), new THREE.MeshStandardMaterial()));
  const [{ geometry }] = meshesOf(carried(model, { merge: true }));
  const { boundingBox, boundingSphere, index, attributes: { position }, userData: { blocks } } = geometry;
  assert.equal(blocks.length, 6 * Math.ceil(index.count / 3 / BLOCK));
  const box = boundingBox.clone(), sphere = boundingSphere.clone();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  assert.ok(box.equals(geometry.boundingBox) && sphere.center.equals(geometry.boundingSphere.center));
  assert.ok(Math.abs(sphere.radius - geometry.boundingSphere.radius) < 1e-9);
  for (let i = 0; i < index.count; i++) {
    const b = 6 * Math.floor(i / 3 / BLOCK), at = [0, 1, 2].map((k) => position.array[3 * index.getX(i) + k]);
    assert.ok(at.every((x, k) => x >= blocks[b + k] && x <= blocks[b + 3 + k]));
  }
});

test('каквото не може да се пренесе, се казва ясно', () => {
  const pack = (object) => () => packModel(new THREE.Group().add(object));
  const box = new THREE.BoxGeometry();
  assert.throws(pack(new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(), 2)), Unpackable);
  assert.throws(pack(new THREE.Mesh(box, [new THREE.MeshStandardMaterial()])), Unpackable);
  assert.throws(pack(new THREE.Mesh(box, new THREE.ShaderMaterial())), Unpackable);
  const live = new THREE.MeshStandardMaterial();
  live.onBeforeCompile = (shader) => { shader.uniforms.time = { value: 0 }; };
  assert.throws(pack(new THREE.Mesh(box, live)), Unpackable);
});

test('общият материал чете повърхността от върховете и износва само каменните части', () => {
  const material = painted(new THREE.MeshStandardMaterial()), shader = { ...THREE.ShaderLib.physical };
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /attribute vec4 paint;[\s\S]*vSurface = position;/);
  for (const text of ['diffuseColor.rgb *= vPaint;', 'roughnessFactor = vFinish.x;', 'metalnessFactor = vFinish.y;', '1.0 - vFinish.z * 0.090']) {
    assert.ok(shader.fragmentShader.includes(text), text);
  }
});

test('В пестеливия режим картината на модела е наполовина: всеки пиксел е средното от четири', () => {
  const data = Uint8Array.from([0, 0, 0, 255, 100, 0, 0, 255, 8, 8, 8, 255, 8, 8, 8, 255,
    100, 0, 0, 255, 200, 40, 0, 255, 8, 8, 8, 255, 8, 8, 8, 255]);
  assert.deepEqual(halved({ data, width: 4, height: 2 }), { data: Uint8Array.from([100, 10, 0, 255, 8, 8, 8, 255]), width: 2, height: 1 });
  assert.deepEqual(halved({ data: Uint8Array.from([10, 20, 30, 40]), width: 2, height: 2 }).data, Uint8Array.from([25]), 'един канал');
});
