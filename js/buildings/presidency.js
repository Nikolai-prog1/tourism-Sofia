// Източното крило на южната сграда на Ларгото. Планът оставя двора на Ротондата отворен.
//
// Височините са измерени с общо решение за седем снимки от Commons заедно с хотел „Балкан“. Нулата е
// тротоарът при хотела: гранит до 8,2 м, среден корниз на 21 м, стреха на 29,2 м, връх на фронтона
// на 32,1 м и кула до 33,8 м. Към портика тротоарът слиза с 1,2 м, а теренът на картата е равен,
// затова цокълът там е по-нисък от истинския. По преценка са котите към двора.
// Колонадата на портика към Ларгото още не е моделирана.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, band, bays, inscription, localPlan, outline, spread, window } from './kit.js?v=87f05883';
import { arcBand, archPoints } from './nevsky-domes.js?v=87f05883';
import { flag, masonry, pane } from './party-house-parts.js?v=87f05883';

const AXIS = -12.8;
const BASE = 8.2;
const ORDER = 20.83;
const EAVE = 29;
const TOWER = 33.6;
const RIDGE = 31.15;
const PEDIMENT = 32.1;
const RECESS = 2.2;
// Кулата на ъгъла към пл. „Атанас Буров“. Блокът пред нея и портикът са до стрехата на крилата.
const TOWER_PLAN = [[2.55, 12.15], [11.153, 12.283], [11.028, 21.216], [2.55, 21.127], [2.55, 12.15]];
const PORTICO = { west: -12.55, east: 3.88, front: 28.1 };

export const view = { bearing: 237, pitch: 53, maxZoom: 18.45 };

const palette = {
  limestone: '#d9d3c4', trim: '#e5deca', shade: '#c4b8a0',
  granite: '#8f7e71', joint: '#675c54', jamb: '#aa9783', opening: '#382f2b',
  glass: { color: '#445560', roughness: 0.39 },
  wood: '#503333', iron: '#393636', gold: { color: '#af924a', metalness: 0.66, roughness: 0.38 },
  roof: '#868c8c', seam: '#686e6f', copper: '#626d64',
  white: { color: '#efece3', side: THREE.DoubleSide },
  green: { color: '#39805b', side: THREE.DoubleSide },
  red: { color: '#aa3945', side: THREE.DoubleSide },
};

// Премахва късите кадастрални чупки под 22 см между колинеарните отсечки на фасадите.
function corners(ring) {
  const points = ring.slice(0, -1);
  for (let i = points.length - 1; i >= 0; i--) {
    const [ax, ay] = points[(i + points.length - 1) % points.length];
    const [bx, by] = points[(i + 1) % points.length];
    const [x, y] = points[i];
    if (Math.hypot(x - ax, y - ay) < 0.10 || Math.hypot(x - bx, y - by) < 0.10) {
      points.splice(i, 1);
      continue;
    }
    const dx = bx - ax, dy = by - ay;
    const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
    if (t > 0 && t < 1 && Math.hypot(x - ax - t * dx, y - ay - t * dy) < 0.22) points.splice(i, 1);
  }
  return [...points, points[0]];
}

const roofBox = new THREE.BoxGeometry(1, 1, 1);
const vertex = (x, y, z = EAVE) => new THREE.Vector3(x, y, z);

/** Скат с фалцове и капандури. При valley долният край след eaveB върви по улама до ridgeB. */
function roofSlope(P, eaveA, eaveB, ridgeA, ridgeB, valley = false) {
  const normal = new THREE.Vector3().subVectors(eaveB, eaveA)
    .cross(new THREE.Vector3().subVectors(ridgeA, eaveA)).normalize();
  const points = normal.z > 0 ? [eaveA, eaveB, ridgeB] : [eaveA, ridgeB, eaveB];
  if (ridgeA !== ridgeB) points.push(...(normal.z > 0 ? [eaveA, ridgeB, ridgeA] : [eaveA, ridgeA, ridgeB]));
  if (normal.z < 0) normal.negate();
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.computeVertexNormals();
  P.own('roof', g, new THREE.Matrix4());

  if (ridgeA === ridgeB) return;
  const u = new THREE.Vector3().subVectors(eaveB, eaveA).normalize();
  const v = normal.clone().cross(u).normalize();
  const length = eaveA.distanceTo(eaveB);
  const a = u.dot(ridgeA) - u.dot(eaveA);
  const b = u.dot(ridgeB) - u.dot(eaveA);
  let i = 0;
  for (let s = Math.max(a, 0) + 0.62; s < (valley ? b : Math.min(b, length)) - 0.40; s += 1.15, i++) {
    const low = s < length ? eaveA.clone().lerp(eaveB, s / length) : eaveB.clone().lerp(ridgeB, (s - length) / (b - length));
    const high = ridgeA.clone().lerp(ridgeB, (s - a) / (b - a));
    P.rod('seam', low.addScaledVector(normal, 0.018).toArray(), high.addScaledVector(normal, 0.018).toArray(), 0.022);
    if (valley || i % 3 !== 2) continue;
    const at = low.clone().lerp(high, 0.42);
    if (at.y > 17 && at.x > PORTICO.west - 0.8) continue; // под покрива на портика
    for (const [mat, size, offset] of [['seam', [1.32, 1.08, 0.13], 0.06], ['glass', [1.10, 0.86, 0.08], 0.14]]) {
      const m = new THREE.Matrix4().makeBasis(u, v, normal).setPosition(at.clone().addScaledVector(normal, offset));
      P.add(mat, roofBox, m.scale(new THREE.Vector3(...size)));
    }
  }
}

function roofs(P) {
  // Двете крила имат общо било при завоя и открита улама откъм двора.
  const nw = vertex(-100.9, 25.75), ne = vertex(9.03, 26.13), se = vertex(9.30, -42.22);
  const sw = vertex(-9.85, -42.21), court = vertex(-10.02, 7.78), west = vertex(-100.5, 6.46);
  const r1 = vertex(-96.4, 16.20, RIDGE), r2 = vertex(-0.2, 16.84, RIDGE), r3 = vertex(-0.18, -38.45, RIDGE + 0.2);
  for (const [a, b, c, d] of [
    [nw, ne, r1, r2], [ne, se, r2, r3], [se, sw, r3, r3],
    [sw, court, r3, r2], [court, west, r2, r1], [west, nw, r1, r1],
  ]) roofSlope(P, a, b, c, d);
  for (const [a, b] of [[r1, r2], [r2, r3]]) P.rod('seam', a.toArray(), b.toArray(), 0.06);
  P.hip('roof', 5.93, -44.62, EAVE, 28.4, 4.65, 1.2, 25.0, 0.1, -0.07);
  P.hip('copper', 6.82, 16.74, TOWER + 0.19, 10.2, 10.5, 0.92, 5.2, 5.4);
  // Двускатният покрив на портика слиза от върха на фронтона до билото на крилото.
  const mid = (PORTICO.west + PORTICO.east) / 2, front = PORTICO.front + 0.8;
  const apex = vertex(mid, front, PEDIMENT), back = vertex(mid, 16.82, RIDGE + 0.02);
  for (const x of [PORTICO.west - 0.82, PORTICO.east + 0.82]) {
    const valley = vertex(x, 25.25, EAVE + 0.21); // тук скатът на крилото стига стрехата на портика
    roofSlope(P, vertex(x, front, EAVE + 0.18), valley, apex, back, true);
    P.rod('seam', valley.toArray(), back.toArray(), 0.05);
  }
  for (const [x, y] of [[-90, 16.2], [-64, 16.36], [-29.8, 16.65], [-1.4, -26.15], [1.35, 4.35]]) {
    P.box('limestone', x, y, RIDGE - 0.44, 1.35, 0.87, 0.93);
    P.box('seam', x, y, RIDGE + 0.49, 1.47, 1.00, 0.11);
  }
}

function shell(P, plan, podium) {
  P.prism('granite', podium, 0, BASE);
  P.prism('limestone', plan, BASE, EAVE - BASE);
  P.prism('limestone', [TOWER_PLAN], EAVE, TOWER - EAVE);
  P.prism('copper', [TOWER_PLAN], TOWER, 0.21);
  for (const f of outline(P, TOWER_PLAN)) cornice(f, TOWER, true);
  roofs(P);
}

const disk = new THREE.CylinderGeometry(1, 1, 1, 12);
const volute = new THREE.TorusGeometry(1, 0.22, 4, 10).rotateX(Math.PI / 2);

function rosette(f, mat, u, z, r, o) {
  f.shape(mat, disk, u, o, z, [r, 0.075, r]);
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    f.shape(mat, disk, u + 0.68 * r * Math.cos(a), o + 0.066, z + 0.68 * r * Math.sin(a), [0.19 * r, 0.06, 0.19 * r]);
  }
  f.shape(mat, disk, u, o + 0.071, z, [0.42 * r, 0.073, 0.42 * r]);
}

function cornice(f, top, carved) {
  band(f, 'shade', top - 1.21, 0.29, 0.46);
  band(f, 'trim', top - 0.87, 0.18, 0.53);
  band(f, 'shade', top - 0.21, 0.18, 0.70);
  band(f, 'trim', top - 0.03, 0.21, 0.81);
  if (!carved) return;
  for (const u of bays(f.length, 0.82, 0.44)) {
    f.box('trim', u, 0.40, top - 0.69, 0.30, 0.53, 0.49);
    f.box('shade', u, 0.66, top - 0.60, 0.16, 0.10, 0.31);
    f.box('trim', u + 0.36, 0.38, top - 0.99, 0.13, 0.17, 0.13);
  }
}

function pilaster(f, u, z, h) {
  f.box('shade', u, 0.23, z, 0.85, 0.46, 0.18);
  f.box('trim', u, 0.22, z + 0.18, 0.60, 0.44, h - 0.82);
  f.box('trim', u, 0.25, z + h - 0.64, 0.71, 0.51, 0.59);
  f.box('shade', u, 0.32, z + h - 0.20, 0.93, 0.64, 0.20);
  for (const at of [u - 0.30, u + 0.30]) f.shape('trim', volute, at, 0.55, z + h - 0.40, [0.14, 0.085, 0.16]);
}

/** Фронтонът на портика: стената до върха и наклоненият корниз. */
function pediment(f) {
  const mid = f.length / 2, over = 0.81, lip = EAVE + 0.18;
  const rake = (drop) => [[-over, lip - drop], [mid, PEDIMENT - drop], [f.length + over, lip - drop]];
  const strip = (mat, drop, h, o, depth) => f.panel(mat, [...rake(drop), ...rake(drop + h).reverse()], o, depth);
  f.panel('limestone', [[0, EAVE - 0.05], [f.length, EAVE - 0.05], [mid, PEDIMENT - 0.3]], -0.3, 0.3);
  strip('trim', 0.02, 0.21, 0, over);
  strip('shade', 0.23, 0.17, 0, 0.70);
  strip('trim', 0.86, 0.18, 0, 0.30);
  for (const t of spread(0.05, 0.95, 20)) f.box('trim', t * f.length, 0.33, lip - 0.86 + (1 - Math.abs(2 * t - 1)) * (PEDIMENT - lip), 0.30, 0.53, 0.46);
}

function upperFacade(f, positions, kind) {
  const street = kind === 'street';
  band(f, 'shade', BASE, 0.29, 0.41);
  band(f, 'trim', BASE + 0.29, 0.11, 0.48);
  band(f, 'shade', ORDER - 0.37, 0.37, 0.33);
  band(f, 'trim', ORDER, 0.15, 0.53);
  if (kind === 'gable') pediment(f);
  else cornice(f, EAVE, street || kind === 'court');

  const step = positions[1] - positions[0];
  for (const u of positions) {
    pane(f, u, 9.37, 1.32, 2.34, { top: 'cornice', frame: 'shade' });
    f.box('trim', u, 0.095, 8.90, 1.39, 0.18, 0.46);
    if (street) {
      f.shape('shade', disk, u, 0.196, 9.13, [0.12, 0.045, 0.11]);
      for (const sign of [-1, 1]) f.shape('shade', volute, u + sign * 0.34, 0.19, 9.13, [0.15, 0.035, 0.082]);
    }
    pane(f, u, 13.72, 1.27, 1.89);
    pane(f, u, 17.42, 1.28, 1.93);
    if (street) {
      f.box('shade', u, 0.04, ORDER + 0.20, 1.63, 0.08, EAVE - ORDER - 1.58);
      pane(f, u, 21.26, 1.20, 1.45, { o: 0.084 });
      pane(f, u, 24.32, 1.20, 1.54, { o: 0.084 });
      f.box('trim', u, 0.14, 22.96, 1.49, 0.21, 1.02);
      f.shape('shade', disk, u, 0.27, 23.47, [0.22, 0.08, 0.22]);
      if (u + step / 2 < f.length - 0.38) pilaster(f, u + step / 2, ORDER + 0.15, EAVE - ORDER - 1.39);
    } else if (kind === 'court') {
      f.archFrame('trim', u, 21.21, 1.91, 6.15, 0.18, 0.12, 0.20);
      f.arch('shade', u, 21.21, 1.91, 6.15, 0.035, 0.095);
      pane(f, u, 21.47, 1.21, 1.75, { o: 0.13 });
      pane(f, u, 24.32, 1.22, 2.0, { o: 0.13, top: 'arch' });
    } else {
      pane(f, u, 21.32, 1.16, 1.55);
      pane(f, u, 24.32, 1.14, 1.60);
    }
  }
}

function rustication(f, holes = []) {
  masonry(f, 0, f.length, 0.40, BASE - 0.40, holes,
    { course: 0.68, block: 1.48, o: 0.038, out: 0.115, joint: false });
  band(f, 'jamb', BASE - 0.43, 0.26, 0.31);
  band(f, 'shade', BASE - 0.17, 0.19, 0.41);
}

function basementWindow(f, u, z, w) {
  pane(f, u, z, w, 1.58, { frame: 'jamb', o: 0.15 });
  if (z > 2.5) return;
  for (const x of spread(u - w * 0.37, u + w * 0.37, 5)) f.box('iron', x, 0.26, z + 0.05, 0.035, 0.044, 1.43);
  f.box('iron', u, 0.26, z + 0.46, w, 0.044, 0.042);
  f.box('iron', u, 0.26, z + 1.18, w, 0.044, 0.042);
}

function ordinaryPodium(f, positions) {
  rustication(f);
  band(f, 'jamb', 0, 0.39, 0.25);
  for (const u of positions) {
    basementWindow(f, u, 1.10, 1.07);
    basementWindow(f, u, 4.85, 1.12);
  }
}

function podiumArcade(f, portals, windows) {
  const holes = portals.map(({ u, r, spring }) => archPoints(u, 0.14, r * 2, spring + r - 0.14, 20));
  f.panel('joint', [[0, 0], [f.length, 0], [f.length, BASE], [0, BASE]], -0.32, 0.37, 0, holes);
  f.box('jamb', f.length / 2, -RECESS / 2, 0, f.length, RECESS, 0.14);
  for (const u of [0.11, f.length - 0.11]) f.box('granite', u, -RECESS / 2, 0, 0.22, RECESS, BASE);
  rustication(f, portals.map(({ u, r, spring }) => ({ u, w: 2 * r + 0.91, z0: 0, z1: spring + r + 0.60, spring, r: r + 0.59 })));
  for (const { u, r, spring } of portals) {
    const h = spring + r - 0.14;
    f.archFrame('jamb', u, 0.14, 2 * r, h, 0.17, -0.34, 0.62);
    arcBand(f, 'trim', u, spring, r, r + 0.12, 0.28, 0.075);
    arcBand(f, 'granite', u, spring, r + 0.12, r + 0.69, 0.044, 0.064, 0, Math.PI, 20);
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI / 15 + 0.006, b = (i + 1) * Math.PI / 15 - 0.006;
      const key = i === 7;
      arcBand(f, 'granite', u, spring, r + 0.14, r + (key ? 0.74 : 0.65), 0.084, key ? 0.16 : 0.10, a, b, 2);
    }
    for (const sign of [-1, 1]) {
      const jamb = u + sign * (r + 0.33);
      f.box('jamb', jamb, 0.24, 0.12, 0.66, 0.49, spring - 0.12);
      f.box('trim', jamb, 0.30, spring - 0.16, 0.80, 0.50, 0.18);
      f.box('jamb', jamb, 0.26, 0.14, 0.79, 0.64, 0.28);
    }
  }
  for (const u of windows) {
    basementWindow(f, u, 1.35, 1.04);
    basementWindow(f, u, 4.95, 1.11);
  }
}

function fanlight(f, u, o, spring, r, width) {
  const radius = r * 0.42;
  arcBand(f, 'wood', u, spring, radius - 0.045, radius + 0.045, o, 0.07, 0, Math.PI, 10);
  for (const a of [Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) {
    const end = r - 0.06;
    f.panel('wood', [[u + radius * Math.cos(a) - 0.05, spring + radius * Math.sin(a)],
      [u + end * Math.cos(a) - 0.05, spring + end * Math.sin(a)],
      [u + end * Math.cos(a) + 0.05, spring + end * Math.sin(a)],
      [u + radius * Math.cos(a) + 0.05, spring + radius * Math.sin(a)]], o, 0.07);
  }
  f.box('wood', u, o + 0.04, spring - 0.055, width, 0.10, 0.13);
}

function portalGlazing(f, { u, r, spring }, o, door) {
  f.arch('glass', u, 0.24, 2 * r - 0.18, spring + r - 0.36, o, 0.07);
  fanlight(f, u, o + 0.10, spring, r, 2 * r - 0.13);
  f.box('wood', u, o + 0.13, 0.24, 2 * r - 0.12, 0.14, 0.38);
  f.box('wood', u, o + 0.13, 1.02, 2 * r - 0.14, 0.10, 0.10);
  for (const x of spread(u - r + 0.14, u + r - 0.14, 5)) f.box('wood', x, o + 0.13, 0.24, 0.10, 0.14, spring - 0.23);
  if (door) f.box('wood', u, o + 0.24, spring - 0.43, 2 * r - 0.14, 0.22, 0.70);
}

function grille(f, { u, r, spring }, o) {
  for (const x of spread(u - r + 0.10, u + r - 0.10, 24)) f.box('iron', x, o, 0.19, 0.047, 0.065, spring - 0.50);
  for (const z of [0.22, 1.13, 2.12, spring - 0.32]) f.box('iron', u, o + 0.03, z, 2 * r - 0.12, 0.08, 0.08);
  for (const x of bays(2 * r, 0.30, 0.30)) f.shape('jamb', disk, u - r + x, o + 0.065, 1.62, [0.09, 0.04, 0.12]);
}

function coatOfArms(f, u, o, z) {
  const shield = [[-0.34, 0.40], [-0.28, -0.05], [0, -0.32], [0.28, -0.05], [0.34, 0.40], [0, 0.52]];
  f.panel('gold', shield.map(([x, y]) => [x, z + y]), o, 0.07, u);
  f.panel('red', shield.map(([x, y]) => [x * 0.79, z + y * 0.80 + 0.05]), o + 0.073, 0.026, u);
  const lion = [[0.38, -0.23], [0.60, -0.06], [0.54, 0.10], [0.39, 0.16], [0.39, 0.27],
    [0.57, 0.24], [0.53, 0.40], [0.63, 0.54], [0.78, 0.47], [0.73, 0.31], [0.79, 0.17],
    [0.91, 0.34], [0.90, 0.53], [1.01, 0.58], [1.00, 0.31], [0.87, 0.05], [0.73, 0.04],
    [0.77, -0.23], [0.63, -0.29], [0.58, -0.20], [0.47, -0.28]];
  for (const sign of [-1, 1]) f.panel('gold', lion.map(([x, y]) => [sign * x, z + y]), o, 0.075, u);
  f.panel('gold', lion.map(([x, y]) => [(x - 0.69) * 0.58, z + y * 0.60]), o + 0.105, 0.03, u);
  f.panel('gold', [[-0.36, z + 0.56], [0.36, z + 0.56], [0.30, z + 0.74], [0.16, z + 0.69],
    [0, z + 0.84], [-0.16, z + 0.69], [-0.30, z + 0.74]], o, 0.10, u);
  f.box('gold', u, o + 0.06, z + 0.79, 0.07, 0.05, 0.30);
  f.box('gold', u, o + 0.06, z + 0.96, 0.22, 0.05, 0.05);
  f.panel('gold', [[-0.93, z - 0.31], [-0.47, z - 0.44], [0, z - 0.40], [0.47, z - 0.44],
    [0.93, z - 0.31], [0.76, z - 0.47], [0, z - 0.56], [-0.76, z - 0.47]], o, 0.07, u);
}

function ceremony(f, portals) {
  portals.forEach((portal, i) => {
    const { u, r, spring } = portal;
    if (i < 2) {
      f.arch('opening', u, 0.15, 2 * r, spring + r - 0.15, -RECESS + 0.02, 0.12);
      grille(f, portal, i === 0 ? -1.02 : -0.48);
      if (i === 1) fanlight(f, u, -0.56, spring, r, 2 * r - 0.15);
    } else {
      portalGlazing(f, portal, -0.58, i === 2);
    }
    if (i > 0) rosette(f, 'jamb', (u + portals[i - 1].u) / 2, 6.75, 0.39, 0.19);
  });

  const { u, spring } = portals[2];
  coatOfArms(f, u, -0.33, spring + 0.78);
  for (const at of [u - 3.32, u + 3.32]) {
    f.box('iron', at, 0.67, 0.05, 1.00, 1.02, 0.13);
    f.arch('wood', at, 0.18, 0.79, 2.17, 0.21, 0.16);
    f.archFrame('iron', at, 0.16, 0.80, 2.20, 0.083, 0.24, 0.86);
    f.archFrame('jamb', at, 0.16, 0.80, 2.20, 0.041, 1.11, 0.025);
  }
  for (const at of [f.length - 11.0, f.length - 8.6, f.length - 6.2]) {
    f.column('white', at, 1.32, 0.17, 0.044, 7.05);
    f.box('jamb', at, 1.32, 0, 0.39, 0.39, 0.18);
  }
  const [x, y] = f.point(f.length - 11.0, 1.33);
  flag(f.parts, x, y, 5.61, 2.10, 1.56, 2.04);

  return (body) => {
    inscription(body, f, 'РЕПУБЛИКА БЪЛГАРИЯ', u, -0.21, spring + 0.05, 4.08, 0.36, '#d6bb79');
    inscription(body, f, 'ПРЕЗИДЕНТ', u, -0.21, spring - 0.22, 2.10, 0.32, '#d6bb79');
  };
}

function cornerFacade(f) {
  const mid = f.length / 2;
  ordinaryPodium(f, []);
  for (const z of [1.01, 6.85]) {
    f.archFrame('jamb', mid, z, 1.40, 2.77, 0.22, 0.13, 0.22);
    f.arch('glass', mid, z, 1.40, 2.77, 0.17, 0.05);
    f.box('trim', mid, 0.27, z, 0.10, 0.12, 2.49);
  }
  for (const z of [11.11, 15.42, 19.10, 22.68]) pane(f, mid, z, 1.69, 2.38, { frame: 'shade' });
  for (const u of spread(mid - 0.84, mid + 0.84, 3)) {
    window(f, u, 26.06, 0.59, 2.02, { top: 'arch', sill: false, frame: 'shade' });
    f.box('opening', u, 0.01, 29.60, 0.24, 0.05, 1.20);
  }
}

export function build(footprint) {
  const plan = localPlan(footprint, AXIS);
  const P = new Parts(palette);
  const ring = corners(plan[0]);
  const walls = outline(P, ring);
  const east = walls.find((f) => f.n[0] > 0.95 && f.length > 50);
  const north = walls.find((f) => f.n[1] > 0.95 && f.length > 80);
  const arcade = new Set([east, north]);
  const cut = walls.flatMap((f) => arcade.has(f)
    ? [f.origin, f.point(0, -RECESS), f.point(f.length, -RECESS)] : [f.origin]);
  shell(P, [ring, ...plan.slice(1)], [[...cut, cut[0]], ...plan.slice(1)]);

  const portals = [34.4, 27.25, 20.10, 12.95].map((d) => ({ u: east.length - d, r: 2.57, spring: 3.52 }));
  let decorate;
  for (const f of walls) {
    if (f.length < 1.4 || (f.mid[0] < -99 && f.n[0] < -0.9)) continue;
    const positions = bays(f.length, 3.48, 1.48);
    if (f === east) {
      const windows = [3.8, 8.3, 12.8, 16.3, ...[8.9, 5.6, 2.30].map((d) => f.length - d)];
      podiumArcade(f, portals, windows);
      decorate = ceremony(f, portals);
      upperFacade(f, positions, 'street');
    } else if (f === north) {
      const arches = bays(f.length, 5.92, 3.08).map((u) => ({ u, r: 1.78, spring: 3.87 }));
      podiumArcade(f, arches, []);
      for (const { u, r, spring } of arches) f.arch('opening', u, 0.18, r * 2, spring + r - 0.18, -1.70, 0.095);
      upperFacade(f, positions, 'street');
    } else {
      const courtyard = (f.n[1] < -0.9 && f.mid[1] > 5 && f.mid[0] < -10)
        || (f.n[0] < -0.9 && Math.abs(f.mid[0] + 10) < 1.55 && f.mid[1] < 8);
      const tower = f.mid[0] > 9.5 && f.mid[1] > 12 && f.mid[1] < 22;
      if (tower && f.n[0] > 0.8) {
        cornerFacade(f);
      } else if (tower) {
        ordinaryPodium(f, []); // късите страни на кулата са гладки до нейния корниз
      } else if (f.n[1] > 0.9 && f.mid[1] > 27) {
        ordinaryPodium(f, positions);
        upperFacade(f, positions, 'gable');
      } else {
        ordinaryPodium(f, positions);
        upperFacade(f, positions, courtyard ? 'court' : 'side');
      }
    }
  }
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  decorate?.(body);
  const model = new THREE.Group();
  model.add(body);
  return model;
}
