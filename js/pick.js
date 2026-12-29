// Коя сграда е под курсора: лъч от камерата към самите 3D модели, а не към контурите им на земята.
// queryRenderedFeatures на MapLibre не отчита релефа при екструзиите и пропуска част от сградите.
//
//   const ray = screenRay(camera.projectionMatrix, point, { width, height });
//   nearest(ray, [{ object, … }])     → най-близкият посочен запис от списъка с distance или null
//   shell({ rings, at, height }, project) → обем по контура за сграда, която няма свой модел
//   obstacles(сгради, project, heightAt)(ray) → обемите на обикновените сгради по пътя на лъча
//   preferredKey(keys, { isOn, isAlways }) → кой от записите на едно място се отваря
//
// Моделите имат милиони триъгълници, а обикновените сгради са хиляди. Затова лъчът първо се сравнява с
// габаритите (crossed): на блоковете от триъгълници, които model-pack.js е записал, и на сградите.
// Тестовете са в tests/pick.test.mjs.
import * as THREE from '../vendor/three/three.module.js';
import { ringsAround } from './frame.js?v=5b881977';
import { BLOCK } from './model-pack.js?v=5b881977';

/** Лъч в координатите на сцената през точка от екрана (пиксели от горния ляв ъгъл). */
export function screenRay(matrix, { x, y }, { width, height }) {
  const inverse = matrix.clone().invert();
  const at = (z) => new THREE.Vector3(2 * x / width - 1, 1 - 2 * y / height, z).applyMatrix4(inverse);
  const origin = at(-1);
  return new THREE.Ray(origin, at(1).sub(origin).normalize());
}

/** Видимите плътни части на модела: без надписите и меките сенки на земята. */
export function solidsOf(object) {
  const meshes = [];
  object.traverseVisible((o) => {
    if (o.isMesh && ![o.material].flat().some((m) => m.isMeshBasicMaterial && m.transparent)) meshes.push(o);
  });
  return meshes;
}

/** Номерата на габаритите, през които минава лъчът. boxes: по шест числа, min x, y, z и max x, y, z. */
function crossed({ origin, direction }, boxes) {
  const { x, y, z } = origin, dx = 1 / direction.x, dy = 1 / direction.y, dz = 1 / direction.z, found = [];
  for (let i = 0; i < boxes.length; i += 6) {
    const x0 = (boxes[i] - x) * dx, x1 = (boxes[i + 3] - x) * dx;
    const y0 = (boxes[i + 1] - y) * dy, y1 = (boxes[i + 4] - y) * dy;
    const z0 = (boxes[i + 2] - z) * dz, z1 = (boxes[i + 5] - z) * dz;
    const enters = Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1));
    const leaves = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
    if (enters <= leaves + 1e-6) found.push(i / 6);
  }
  return found;
}

const raycaster = new THREE.Raycaster();
const toLocal = new THREE.Matrix4(), local = new THREE.Ray();

/** Като mesh.raycast, но само в блоковете по пътя на лъча. */
function raycast(mesh, hits) {
  const { geometry } = mesh, { blocks } = geometry.userData;
  if (!blocks) {
    mesh.raycast(raycaster, hits);
    return;
  }
  local.copy(raycaster.ray).applyMatrix4(toLocal.copy(mesh.matrixWorld).invert());
  if (!local.intersectsBox(geometry.boundingBox)) return;
  for (const block of crossed(local, blocks)) {
    geometry.setDrawRange(3 * BLOCK * block, 3 * BLOCK);
    mesh.raycast(raycaster, hits);
  }
  geometry.setDrawRange(0, Infinity);
}

export function nearest(ray, targets) {
  raycaster.ray.copy(ray);
  raycaster.far = Infinity;
  let best = null;
  for (const target of targets) {
    const hits = [];
    for (const mesh of solidsOf(target.object)) if (mesh.layers.test(raycaster.layers)) raycast(mesh, hits);
    for (const { distance } of hits) if (!best || distance < best.distance) best = { ...target, distance };
    if (best) raycaster.far = best.distance; // по-далечните не се смятат
  }
  return best;
}

const shellMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
export function shell({ rings, at, height }, project) {
  const [outer, ...holes] = ringsAround(rings, at, project).map((ring) => ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const shape = new THREE.Shape(outer);
  shape.holes = holes.map((ring) => new THREE.Path(ring));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), shellMaterial);
  mesh.position.set(...project(at), 0);
  return mesh;
}

/**
 * Обикновените сгради са хиляди и ги рисува MapLibre, затова обем се прави само за тези,
 * чийто габарит пресича лъча. buildings: [{ rings, height }]; heightAt(x, y) е котата на земята.
 */
export function obstacles(buildings, project, heightAt) {
  const boxes = new Float64Array(6 * buildings.length); // докато котата не се знае, са без дъно и връх
  buildings.forEach(({ rings: [outer] }, i) => {
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const [x, y] of outer) {
      if (x < west) west = x;
      if (x > east) east = x;
      if (y < south) south = y;
      if (y > north) north = y;
    }
    boxes.set([...project([west, south]), -Infinity, ...project([east, north]), Infinity], 6 * i);
  });
  const objects = new Map();
  return (ray) => crossed(ray, boxes).flatMap((i) => {
    const { rings, height } = buildings[i], [x0, y0, , x1, y1] = boxes.subarray(6 * i, 6 * i + 6);
    const ground = heightAt((x0 + x1) / 2, (y0 + y1) / 2);
    if (ground === null || !crossed(ray, [x0, y0, ground, x1, y1, ground + height]).length) return [];
    if (!objects.has(i)) objects.set(i, shell({ rings, at: rings[0][0], height }, project));
    const object = objects.get(i);
    object.position.z = ground;
    object.updateMatrixWorld();
    return [{ object }];
  });
}

/**
 * Едно място може да има няколко записа. Предимство има записът от включен слой, после храмът,
 * после слоевете, които се виждат винаги. При равенство печели първият.
 */
export function preferredKey(keys, { isOn, isAlways }) {
  const rank = (key) => (isOn(key) ? 0 : key.startsWith('t:') ? 1 : isAlways(key) ? 2 : 3);
  return [...keys].sort((a, b) => rank(a) - rank(b))[0];
}
