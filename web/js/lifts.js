// 3D модел на лифтовете на Витоша (слой „Въжени линии и лифтове“): стълбове, станции, въжета
// и седалки или кабини. Влековете остават само линии на картата: те теглят скиорите по земята.
//
//   const lifts = createLifts({ project, terrain });
//   scene.add(lifts.group); lifts.setData(geojson); lifts.group.visible = …
//   lifts.align(now) в render: намества по релефа и движи седалките; връща true, ако иска нов кадър.
//
// Стълбовете са от OSM (aerialway=pylon, вж. scripts/build_vitosha.py), краищата на линията са
// станциите. Височината на земята под всеки стълб е от релефа на картата; докато плочката
// не е заредена, лифтът не се строи. Всичко е в няколко InstancedMesh за всички лифтове.
import * as THREE from 'three';

export const LIFTS_LAYER = 'vitosha_lifti';
// От този мащаб нагоре лифтовете са в 3D; по-отдалеч остават линиите на картата.
export const LIFTS_ZOOM = 12.5;

// Лифтове, които носят хората над земята, и как изглеждат.
const TYPES = {
  chair_lift: { tower: 11, gauge: 2.2, spacing: 24, hang: 2.6, carrier: 'chair', speed: 2.3 },
  gondola: { tower: 17, gauge: 3, spacing: 70, hang: 3, carrier: 'cabin', speed: 5 },
  cable_car: { tower: 24, gauge: 4, spacing: 0, hang: 4, carrier: 'cabin', speed: 8 },
  mixed_lift: { tower: 15, gauge: 3, spacing: 40, hang: 3, carrier: 'cabin', speed: 5 },
};
const STATION_ROPE = 6; // м над земята в станцията
const SAG = 0.012; // провисване в средата на отвора, част от дължината му
const SEGMENTS = 8; // отсечки на въжето в един отвор
const COLORS = {
  steel: '#7d848b', station: '#d9d2c3', roof: '#6d4c3d', rope: '#2b2b2b',
  open: '#d0342c', closed: '#9a9a9a', seat: '#333a40',
};

const unitBox = new THREE.BoxGeometry(1, 1, 1);
// Стълб: колона, която стои върху z = 0 и стига до z = 1 (мащабира се по височина).
const column = new THREE.CylinderGeometry(0.28, 0.5, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: color === COLORS.steel ? 0.4 : 0 });

/** Точка по начупена линия на разстояние s от началото: [x, y, z, посока]. */
function pointAt(path, s) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (s <= len || i === path.length - 1) {
      const t = len ? Math.min(1, s / len) : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    s -= len;
  }
  return [...path[0], 0];
}
const pathLength = (path) => path.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]) : 0, 0);

/** Опора, станции и двете въжета на един лифт в метри на сцената (без релефа: ground[i] е котата). */
export function liftPlan(towers, ground, type) {
  const n = towers.length;
  const heading = towers.map((_, i) => {
    const a = towers[Math.max(0, i - 1)], b = towers[Math.min(n - 1, i + 1)];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  const rope = towers.map((_, i) => ground[i] + (i === 0 || i === n - 1 ? STATION_ROPE : type.tower));
  // Двете страни на въжето: вдясно по посоката нагоре и вляво за слизане.
  const sides = [1, -1].map((side) => {
    const path = [];
    for (let i = 0; i < n - 1; i++) {
      const offset = (k) => [Math.sin(heading[k]) * type.gauge * side, -Math.cos(heading[k]) * type.gauge * side];
      const [ax, ay] = offset(i), [bx, by] = offset(i + 1);
      const a = [towers[i][0] + ax, towers[i][1] + ay, rope[i]];
      const b = [towers[i + 1][0] + bx, towers[i + 1][1] + by, rope[i + 1]];
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let k = i ? 1 : 0; k <= SEGMENTS; k++) {
        const t = k / SEGMENTS;
        path.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t - 4 * SAG * span * t * (1 - t)]);
      }
    }
    return side === 1 ? path : path.reverse();
  });
  return { heading, rope, sides };
}

export function createLifts({ project, terrain }) {
  const group = new THREE.Group();
  group.visible = false;
  group.name = 'lifts';
  const materials = new Map();
  const material = (color) => materials.get(color) ?? materials.set(color, mat(color)).get(color);
  const ropeMaterial = new THREE.LineBasicMaterial({ color: COLORS.rope });
  const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const started = performance.now();
  let lifts = [];

  function setData(fc) {
    if (!fc || lifts.length) return;
    lifts = fc.features.filter((f) => TYPES[f.properties.lift]).map((f) => {
      const line = f.geometry.coordinates;
      const towers = [line[0], ...(f.properties.pylons ?? []), line[line.length - 1]].map((c) => project(c));
      return { towers, type: TYPES[f.properties.lift], open: !!f.properties.open, seats: f.properties.seats ?? 2, ground: null, built: null };
    });
  }

  function dispose(lift) {
    if (!lift.built) return;
    group.remove(lift.built.root);
    lift.built.root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isLineSegments) o.geometry.dispose();
    });
    lift.built = null;
  }

  /** Строи един лифт по котите под стълбовете му (lift.ground). */
  function build(lift) {
    dispose(lift);
    const { towers, ground, type } = lift;
    const plan = liftPlan(towers, ground, type);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const z = new THREE.Vector3(0, 0, 1);
    const parts = { columns: [], arms: [], stations: [], roofs: [] };
    towers.forEach(([x, y], i) => {
      q.setFromAxisAngle(z, plan.heading[i]);
      if (i === 0 || i === towers.length - 1) {
        const w = type.gauge * 2 + 6;
        parts.stations.push(m.compose(p.set(x, y, ground[i] + 3.5), q, s.set(16, w, 7)).clone());
        parts.roofs.push(m.compose(p.set(x, y, ground[i] + 7.4), q, s.set(18, w + 2, 0.8)).clone());
      } else {
        parts.columns.push(m.compose(p.set(x, y, ground[i]), q, s.set(1, 1, type.tower + 0.6)).clone());
        parts.arms.push(m.compose(p.set(x, y, ground[i] + type.tower + 0.3), q, s.set(0.5, type.gauge * 2 + 1.2, 0.5)).clone());
      }
    });
    const root = new THREE.Group();
    const instanced = (geometry, color, matrices) => {
      if (!matrices.length) return null;
      const mesh = new THREE.InstancedMesh(geometry, material(color), matrices.length);
      matrices.forEach((x, i) => mesh.setMatrixAt(i, x));
      mesh.computeBoundingSphere();
      root.add(mesh);
      return mesh;
    };
    instanced(column, COLORS.steel, parts.columns);
    instanced(unitBox, COLORS.steel, parts.arms);
    instanced(unitBox, COLORS.station, parts.stations);
    instanced(unitBox, COLORS.roof, parts.roofs);

    const ropes = [];
    const carriers = [];
    for (const path of plan.sides) {
      for (let i = 1; i < path.length; i++) ropes.push(...path[i - 1], ...path[i]);
      if (!type.spacing) continue;
      const length = pathLength(path);
      const count = Math.max(1, Math.floor(length / type.spacing));
      for (let k = 0; k < count; k++) carriers.push({ path, length, offset: (k * length) / count });
    }
    const ropeGeometry = new THREE.BufferGeometry();
    ropeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3));
    root.add(new THREE.LineSegments(ropeGeometry, ropeMaterial));
    // Седалки и кабини: тяло и окачване; червени, ако лифтът работи, сиви, ако не.
    const bodies = carriers.length ? instanced(unitBox, lift.open ? COLORS.open : COLORS.closed, carriers.map(() => m)) : null;
    const hangers = carriers.length ? instanced(unitBox, COLORS.seat, carriers.map(() => m)) : null;
    lift.built = { root, carriers, bodies, hangers };
    placeCarriers(lift, 0);
    group.add(root);
  }

  function placeCarriers(lift, time) {
    const { carriers, bodies, hangers } = lift.built;
    if (!bodies) return;
    const { type, open, seats } = lift;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const z = new THREE.Vector3(0, 0, 1);
    const cabin = type.carrier === 'cabin';
    const size = cabin ? [2.4, 2, 2.3] : [0.7, 0.55 * seats + 0.3, 0.9];
    carriers.forEach((c, i) => {
      const along = open ? (c.offset + time * type.speed) % c.length : c.offset;
      const [x, y, h, dir] = pointAt(c.path, along);
      q.setFromAxisAngle(z, dir);
      bodies.setMatrixAt(i, m.compose(p.set(x, y, h - type.hang - size[2] / 2), q, s.set(...size)));
      hangers.setMatrixAt(i, m.compose(p.set(x, y, h - type.hang / 2), q, s.set(0.12, 0.12, type.hang)));
    });
    bodies.instanceMatrix.needsUpdate = hangers.instanceMatrix.needsUpdate = true;
    bodies.computeBoundingSphere();
    hangers.computeBoundingSphere();
  }

  /** Наместване по релефа и движение на работещите лифтове; true, ако иска нов кадър. */
  function align(now = performance.now()) {
    if (!group.visible || !lifts.length) return false;
    let waiting = false, moving = false;
    const time = (now - started) / 1000;
    for (const lift of lifts) {
      const ground = lift.towers.map(([x, y]) => terrain.heightAt(x, y));
      // Без плочка лифтът чака; построеният остава, докато плочките се сменят.
      if (ground.some((h) => h === null)) { waiting ||= !lift.built; continue; }
      if (!lift.ground || ground.some((h, i) => Math.abs(h - lift.ground[i]) > 0.3)) {
        lift.ground = ground;
        build(lift);
      }
      if (lift.open && lift.built && !motion?.matches) {
        placeCarriers(lift, time);
        moving = true;
      }
    }
    return moving || waiting;
  }

  return { group, setData, align };
}
