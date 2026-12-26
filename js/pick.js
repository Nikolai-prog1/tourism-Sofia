// Коя сграда е под курсора: лъч от камерата към самите 3D модели, а не към контурите им на земята.
// queryRenderedFeatures на MapLibre не отчита релефа при екструзиите и пропуска част от сградите.
//
//   const ray = screenRay(camera.projectionMatrix, point, { width, height });
//   nearest(ray, [{ object, … }])     → най-близкият посочен запис от списъка с distance или null
//   shell({ rings, at, height }, project) → обем по контура за сграда, която няма свой модел
//   obstacles(сгради, project, heightAt)(ray) → обемите на обикновените сгради по пътя на лъча
//   preferredKey(keys, { isOn, isAlways }) → кой от записите на едно място се отваря
//
// Тестовете са в tests/pick.test.mjs.
import * as THREE from 'three';
import { ringsAround } from './frame.js?v=34edf107';
import { boundsOf } from './geom.js?v=34edf107';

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

const raycaster = new THREE.Raycaster();
export function nearest(ray, targets) {
  raycaster.ray.copy(ray);
  let best = null;
  for (const target of targets) {
    const hit = raycaster.intersectObjects(solidsOf(target.object), false)[0];
    if (hit && (!best || hit.distance < best.distance)) best = { ...target, distance: hit.distance };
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
  const blocks = buildings.map((building) => {
    const [southWest, northEast] = boundsOf(building.rings[0]);
    const box = new THREE.Box3(
      new THREE.Vector3(...project(southWest), -Infinity), new THREE.Vector3(...project(northEast), Infinity));
    return { building, box, object: null };
  });
  const solid = new THREE.Box3();
  return (ray) => blocks.filter((block) => {
    if (!ray.intersectsBox(block.box)) return false;
    const { rings, height } = block.building;
    const { min, max } = block.box;
    const ground = heightAt((min.x + max.x) / 2, (min.y + max.y) / 2);
    if (ground === null) return false;
    solid.copy(block.box);
    solid.min.z = ground;
    solid.max.z = ground + height;
    if (!ray.intersectsBox(solid)) return false;
    block.object ??= shell({ rings, at: rings[0][0], height }, project);
    block.object.position.z = ground;
    block.object.updateMatrixWorld();
    return true;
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
