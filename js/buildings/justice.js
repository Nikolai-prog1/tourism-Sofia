// Съдебна палата. +X гледа към бул. „Витоша“, +Y към ул. „Позитано“.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, band, bays, inscription, lathe, localPlan, outline, spread } from './kit.js?v=62aba3a5';

const AXIS = -11.4;
const PODIUM = 2.75;
const CAPITAL = 14.95;
const ATTIC = 17.68;
const EAVES = 21.35;
const COURT_EAVES = 20.48;
const PORTICO_DEPTH = 2.55;

export const view = { bearing: 271, pitch: 65, maxZoom: 18.4 };

const palette = {
  limestone: '#ded8c9', moulding: '#ebe4d4', joint: '#bbb3a5', surround: '#cfc6b4',
  granite: '#777571', graniteEdge: '#a29b90', blackStone: '#474643',
  sash: '#d8d2c2', glass: { color: '#526779', roughness: 0.35 },
  iron: '#393630', bronze: { color: '#2e302a', metalness: 0.48, roughness: 0.52 },
  roof: '#829788', copper: '#677f72', zinc: '#858a82', court: '#c4bcb0',
};

// Късите кадастрални отсечки по една и съща стена се събират, а ризалитите се запазват.
function cleanRing(ring) {
  const points = ring.slice(0, -1).filter(([x, y], i) =>
    Math.hypot(x - ring[i + 1][0], y - ring[i + 1][1]) > 0.12);
  let i = points.length - 1;
  while (i >= 0) {
    const [x, y] = points[i];
    const [ax, ay] = points[(i + points.length - 1) % points.length];
    const [bx, by] = points[(i + 1) % points.length];
    const dx = bx - ax, dy = by - ay;
    const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
    if (t > 0 && t < 1 && Math.abs(dx * (y - ay) - dy * (x - ax)) / Math.hypot(dx, dy) < 0.16) {
      points.splice(i, 1);
    }
    i--;
  }
  return [...points, points[0]];
}

function wallPoint(f, u, o, z) {
  return [...f.point(u, o), z];
}

function distanceToRim(x, y, edges) {
  let closest = Infinity;
  for (const [ax, ay, dx, dy, inverseLengthSquared] of edges) {
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) * inverseLengthSquared));
    const px = x - ax - t * dx, py = y - ay - t * dy;
    closest = Math.min(closest, px * px + py * py);
  }
  return Math.sqrt(closest);
}

function rimEdges(rings) {
  return rings.flatMap((ring) => ring.slice(0, -1).map(([x, y], i) => {
    const dx = ring[i + 1][0] - x, dy = ring[i + 1][1] - y;
    return [x, y, dx, dy, 1 / (dx * dx + dy * dy)];
  }));
}

function clipRoof(points, axis, line, sign) {
  const clipped = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const da = (a[axis] - line) * sign, db = (b[axis] - line) * sign;
    if (da >= 0) clipped.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return clipped;
}

// Металните скатове следват външната стреха и се спускат към по-ниските стрехи на дворовете.
// Триангулацията на пръстените оставя всеки двор отворен по действителния му контур.
function roofs(P, rings) {
  const [outside, ...courts] = rings;
  const perimeter = rimEdges([outside]), wells = rimEdges(courts);
  const contours = rings.map((ring) => ring.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y)));
  const triangles = THREE.ShapeUtils.triangulateShape(contours[0], contours.slice(1));
  const vertices = contours.flat();
  const positions = [], index = [], samples = new Map();
  const height = (x, y) => Math.min(
    EAVES + 0.255 * distanceToRim(x, y, perimeter),
    COURT_EAVES + 0.43 * distanceToRim(x, y, wells),
    23.48,
  );
  const vertexAt = (x, y) => {
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)}`;
    if (samples.has(key)) return samples.get(key);
    const id = positions.length / 3;
    positions.push(x, y, height(x, y));
    samples.set(key, id);
    return id;
  };
  // Равномерните клетки пазят билата от артефакти по дългите кадастрални триъгълници.
  const cell = 1.65;
  for (const triangle of triangles) {
    const shape = triangle.map((i) => vertices[i].toArray());
    const bounds = shape.map(([x]) => x);
    const minX = Math.floor(Math.min(...bounds) / cell), maxX = Math.ceil(Math.max(...bounds) / cell);
    for (let i = minX; i < maxX; i++) {
      const strip = clipRoof(clipRoof(shape, 0, i * cell, 1), 0, (i + 1) * cell, -1);
      if (strip.length < 3) continue;
      const ordinates = strip.map(([, y]) => y);
      const minY = Math.floor(Math.min(...ordinates) / cell), maxY = Math.ceil(Math.max(...ordinates) / cell);
      for (let j = minY; j < maxY; j++) {
        const face = clipRoof(clipRoof(strip, 1, j * cell, 1), 1, (j + 1) * cell, -1);
        const ids = face.map(([x, y]) => vertexAt(x, y));
        for (let k = 1; k < ids.length - 1; k++) {
          if (ids[0] !== ids[k] && ids[0] !== ids[k + 1] && ids[k] !== ids[k + 1]) index.push(ids[0], ids[k], ids[k + 1]);
        }
      }
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skin.setIndex(index);
  skin.computeVertexNormals();
  P.own('roof', skin, new THREE.Matrix4());

  // Фалцове по най-видимите скатове. Лентите следват наклона на покривната повърхност.
  const seams = [];
  for (const f of outline(P, outside, 7)) {
    for (const u of bays(f.length, 1.15, 1.77)) {
      for (let i = 0; i < 4; i++) {
        const near = 0.13 + i * 0.98, far = near + 0.98;
        const points = [f.point(u - 0.022, -near), f.point(u + 0.022, -near),
          f.point(u + 0.022, -far), f.point(u - 0.022, -far)];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const [x, y] = points[j];
          seams.push(x, y, height(x, y) + 0.047);
        }
      }
    }
  }
  const folds = new THREE.BufferGeometry();
  folds.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  folds.computeVertexNormals();
  P.own('copper', folds, new THREE.Matrix4());

  // Отделният скатен покрив на централното крило и светлинникът по билото.
  P.box('zinc', 8, 0.9, 20.48, 55.8, 16.9, 3.02);
  P.hip('zinc', 8, 0.9, 23.50, 55.8, 16.9, 0.54, 45.8, 4.75);
  for (const x of spread(-14.6, 30.6, 40)) {
    for (const side of [-1, 1]) {
      P.rod('copper', [x, 0.9 + side * 8.44, 23.53], [x, 0.9 + side * 2.37, 24.07], 0.027);
    }
  }
  P.box('glass', 8.0, 0.9, 23.99, 43.0, 4.55, 0.48);
  for (const x of spread(-13.55, 29.55, 27)) P.box('copper', x, 0.9, 23.97, 0.11, 4.74, 0.56);
  P.gableRoof('zinc', 8.0, 0.9, 24.47, 43.8, 5.03, 0.45);

  // Вторият, къс светлинник е в напречното крило непосредствено зад входа.
  P.box('zinc', 44.6, -2.0, 22.5, 2.9, 20.5, 1.1);
  P.box('glass', 44.6, -2.0, 23.58, 2.7, 20.2, 0.56);
  for (const y of spread(-12.1, 8.1, 13)) P.box('copper', 44.6, y, 23.54, 2.9, 0.10, 0.66);
  P.gableRoof('zinc', 44.6, -2.0, 24.11, 20.7, 3.2, 0.32, Math.PI / 2);

  for (const [x, y] of [[-43, -4], [-36, -4], [-21, -19], [-20, 19], [-4, -39], [-1, 35],
    [6, -1], [18, 5], [28, 21], [28, -25], [47, -38], [49, 7], [47, 32]]) {
    P.box('surround', x, y, 22.0, 0.82, 0.78, 1.64);
    P.box('copper', x, y, 23.64, 0.94, 0.89, 0.15);
  }
}

function slab(f, name, z, height, depth = 0.48) {
  f.box(name, f.length / 2, -depth / 2, z, f.length, depth, height);
}

function rectangle(a, z, b, top) {
  return [[a, z], [b, z], [b, top], [a, top]];
}

function opening(u, z, w, h, arc = false) {
  return { u, z, w, h, arc };
}

function contour({ u, z, w, h, arc }) {
  if (!arc) return rectangle(u - w / 2, z, u + w / 2, z + h);
  const radius = w / 2, rise = z + h - radius;
  return [[u - radius, z], [u + radius, z], ...Array.from({ length: 13 }, (_, i) => {
    const theta = i * Math.PI / 12;
    return [u + radius * Math.cos(theta), rise + radius * Math.sin(theta)];
  })];
}

function skin(f, material, z, top, openings, depth = 0.44) {
  if (!openings.length) {
    slab(f, material, z, top - z, depth);
    return;
  }
  f.panel(material, rectangle(0, z, f.length, top), -depth, depth, 0, openings.map(contour));
}

// Фугите са тънки ленти; прекъсват се по ръба на всяка ниша.
const facePlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function plane(f, material, u, o, z, w, h) {
  f.shape(material, facePlane, u, o, z, [w, 1, h]);
}

function joint(f, a, b, z, h) {
  plane(f, 'joint', (a + b) / 2, 0.012, z, b - a, h);
}

function courses(f, low, top, openings, headJoints = false) {
  for (let z = low + 0.48, row = 0; z < top - 0.06; z += 0.56, row++) {
    const gaps = openings.filter((a) => z > a.z - 0.15 && z < a.z + a.h + 0.14)
      .sort((a, b) => a.u - b.u);
    let left = 0;
    for (const { u, w } of gaps) {
      if (u - w / 2 - 0.09 > left + 0.04) joint(f, left, u - w / 2 - 0.09, z, 0.015);
      left = Math.max(left, u + w / 2 + 0.09);
    }
    if (f.length - left > 0.04) joint(f, left, f.length, z, 0.015);
    if (!headJoints) continue;
    for (let u = (row % 2 ? 0.8 : 1.5); u < f.length - 0.04; u += 1.55) {
      const intersects = openings.some((a) => z > a.z - 0.08 && z < a.z + a.h + 0.65 && Math.abs(u - a.u) < a.w / 2 + 0.13);
      if (!intersects) joint(f, u, u + 0.017, z - 0.28, 0.56);
    }
  }
}

function balusters(f, u, o, z, w) {
  f.box('moulding', u, o, z, w, 0.32, 0.07);
  f.box('moulding', u, o, z + 0.43, w, 0.32, 0.09);
  for (const pos of spread(u - w / 2 + 0.12, u + w / 2 - 0.12, 8)) {
    f.shape('moulding', baluster, pos, o, z + 0.06);
  }
}

const baluster = lathe([[0.075, 0], [0.045, 0.10], [0.061, 0.18], [0.041, 0.29], [0.07, 0.38]], 8);

function glazing(f, a, { depth = 0.34, trim = true, balcony = false, pane = 'glass', center = true } = {}) {
  const { u, z, w, h, arc } = a;
  if (arc) {
    f.arch(pane, u, z, w, h, -depth, 0.04);
    if (trim) f.archFrame('surround', u, z, w, h, 0.13, -0.03, 0.17);
    f.archFrame('sash', u, z + 0.07, w - 0.14, h - 0.13, 0.063, -depth + 0.034, 0.045);
  } else {
    plane(f, pane, u, -depth + 0.041, z + h / 2, w, h);
    for (const sign of [-1, 1]) {
      if (trim) f.box('surround', u + sign * (w / 2 + 0.064), 0.047, z - 0.045, 0.128, 0.14, h + 0.09);
      plane(f, 'sash', u + sign * (w / 2 - 0.043), -depth + 0.070, z + h / 2, 0.086, h);
    }
    if (trim) f.box('moulding', u, 0.065, z + h, w + 0.26, 0.16, 0.105);
    plane(f, 'sash', u, -depth + 0.071, z + h - 0.047, w, 0.095);
  }
  if (center) plane(f, 'sash', u, -depth + 0.070, z + (h - 0.04) / 2, 0.083, h - 0.04);
  plane(f, 'sash', u, -depth + 0.072, z + h * 0.57, w, 0.076);
  plane(f, 'sash', u, -depth + 0.071, z + 0.04, w, 0.08);
  if (trim) f.box('moulding', u, 0.095, z - 0.14, w + 0.35, 0.32, 0.14);
  if (balcony) balusters(f, u, 0.13, z + 0.05, w + 0.06);
}

function cornice(f, front = false) {
  const projection = front ? 1.0 : 0.72;
  band(f, 'surround', 16.59, 0.13, projection * 0.44);
  band(f, 'moulding', 16.72, 0.14, projection * 0.59);
  band(f, 'moulding', 17.12, 0.17, projection * 0.88);
  band(f, 'surround', 17.29, 0.14, projection);
  band(f, 'moulding', 17.43, 0.25, projection * 1.13);
  for (const u of bays(f.length, 0.83, 0.29)) {
    f.box('moulding', u, projection * 0.39, 16.86, 0.35, projection * 0.47, 0.29);
    f.box('surround', u, projection * 0.26, 16.80, 0.21, projection * 0.38, 0.10);
  }
  band(f, 'surround', EAVES - 0.23, 0.12, 0.19);
  band(f, 'copper', EAVES - 0.105, 0.115, 0.24);
}

function plinth(f, positions) {
  const grilles = positions.map((u) => opening(u, 0.56, 1.08, 1.46));
  skin(f, 'granite', 0, PODIUM, grilles);
  for (const { u, z, w, h } of grilles) {
    f.box('blackStone', u, -0.30, z, w, 0.06, h);
    f.box('graniteEdge', u, 0.03, z - 0.06, w + 0.13, 0.16, 0.08);
    for (const x of spread(u - 0.41, u + 0.41, 6)) f.box('iron', x, -0.04, z, 0.037, 0.045, h);
    f.box('iron', u, -0.04, z + h * 0.63, w, 0.05, 0.037);
  }
}

function sidePortal(f, figures) {
  const u = f.length / 2;
  const gate = opening(u, 0.18, 2.65, 4.12);
  const attic = [-3.6, 0, 3.6].map((x) => opening(u + x, 18.52, 1.4, 1.6));
  const windows = [-3.6, 3.6].flatMap((x) => [
    opening(u + x, 4.9, 1.46, 2.6), opening(u + x, 9.3, 1.52, 2.72),
    opening(u + x, 13.82, 1.64, 1.5),
  ]);
  skin(f, 'limestone', 0, EAVES, [gate, ...windows, ...attic]);
  const stoneWidth = (f.length - gate.w) / 2;
  for (const sign of [-1, 1]) {
    f.box('granite', u + sign * (f.length / 2 - stoneWidth / 2), 0.022, 0, stoneWidth, 0.12, PODIUM);
    f.box('blackStone', u + sign * 1.54, 0.085, 0.18, 0.43, 0.36, 4.42);
  }
  f.box('graniteEdge', u, 0.32, 0, 3.18, 0.9, 0.17);
  f.box('blackStone', u, 0.10, 4.30, 3.52, 0.39, 0.45);
  f.box('iron', u, -0.38, 0.18, gate.w, 0.10, gate.h);
  for (const x of spread(u - 1.13, u + 1.13, 13)) f.box('iron', x, -0.17, 0.19, 0.035, 0.055, 4.07);
  f.box('blackStone', u, -0.10, 2.98, 2.53, 0.08, 0.16);
  f.box('moulding', u, 0.21, 5.26, 5.90, 0.78, 0.32);
  for (const x of spread(u - 2.15, u + 2.15, 4)) {
    f.box('surround', x, 0.18, 5.55, 1.12, 0.54, 2.53);
    if (figures && x > u) reliefFigure(f, x, 5.68);
  }
  f.box('moulding', u, 0.24, 8.19, 6.1, 0.63, 0.19);
  windows.forEach((a) => glazing(f, a));
  attic.forEach((a) => glazing(f, a, { trim: false }));
  courses(f, PODIUM, 16.6, [gate, ...windows], true);
  cornice(f);
}

function reliefFigure(f, u, z) {
  f.box('moulding', u, 0.42, z, 0.78, 0.39, 0.13);
  f.sphere('moulding', u, 0.52, z + 1.73, 0.34, 0.22, 0.47);
  f.sphere('moulding', u, 0.54, z + 2.23, 0.16, 0.18, 0.20);
  f.panel('moulding', [[-0.31, z + 1.62], [0.29, z + 1.62], [0.24, z + 0.16], [-0.29, z + 0.16]],
    0.37, 0.23, u);
  for (const side of [-1, 1]) {
    f.sphere('moulding', u + side * 0.25, 0.58, z + 1.38, 0.11, 0.12, 0.42);
    f.box('surround', u + side * 0.10, 0.62, z + 0.28, 0.035, 0.09, 0.83);
  }
}

function streetWall(f) {
  const corner = f.mid[0] > 51;
  const axes = f.length < 3.35 ? [] : bays(f.length, corner ? 4.85 : 4.52, corner ? 1.8 : 2.03);
  const windows = axes.flatMap((u) => corner ? [
    opening(u, 3.23, 1.66, 3.04), opening(u, 7.30, 1.69, 2.79), opening(u, 11.30, 1.96, 3.87, true),
  ] : [
    opening(u, 3.27, 1.63, 2.84), opening(u, 7.47, 1.74, 4.18, true), opening(u, 13.26, 2.05, 1.83),
  ]);
  const attic = axes.map((u) => opening(u, 18.24, corner ? 1.43 : 1.63, corner ? 2.33 : 1.63, corner));
  plinth(f, axes);
  skin(f, 'limestone', PODIUM, EAVES, [...windows, ...attic]);
  windows.forEach((a) => glazing(f, a, { balcony: a.arc && !corner }));
  attic.forEach((a) => glazing(f, a, { trim: a.arc }));
  band(f, 'graniteEdge', PODIUM - 0.11, 0.11, 0.15);
  if (corner) {
    band(f, 'surround', 10.77, 0.14, 0.16);
  } else {
    band(f, 'moulding', 7.03, 0.24, 0.3);
  }
  courses(f, PODIUM, 16.6, windows, corner);
  courses(f, ATTIC, EAVES, attic, corner);
  cornice(f);
}

const shaft = lathe([
  [0.94, 0], [0.94, 0.18], [0.88, 0.24], [0.88, 0.31], [0.85, 0.37], [0.85, 0.48],
  // Тесни вдлъбнати фуги между каменните барабани.
  ...Array.from({ length: 17 }, (_, i) => {
    const z = 0.93 + i * 0.59;
    const r = 0.85 - i * 0.0065;
    return [[r, z - 0.014], [r - 0.012, z], [r, z + 0.014]];
  }).flat(),
  [0.725, 11.18], [0.768, 11.21], [0.768, 11.34],
], 24);

const capitalBell = lathe([[0.72, 0], [0.75, 0.10], [0.78, 0.40], [0.84, 0.63], [0.97, 0.81]], 24);

// Един и същ лист се завърта в два венеца около коринтския капител.
const acanthus = (() => {
  const p = [], index = [];
  const shape = [[0.10, 0, 0], [0.21, 0.07, 0.13], [0.19, 0.14, 0.29],
    [0.16, 0.24, 0.48], [0.085, 0.34, 0.61], [0.019, 0.38, 0.64]];
  shape.forEach(([w, reach, z], i) => {
    p.push(-w, reach * 0.72, z - 0.018, 0, reach + 0.065, z, w, reach * 0.72, z - 0.018);
    const a = i * 3;
    if (i) index.push(a - 3, a, a - 2, a - 2, a, a + 1, a - 2, a + 1, a - 1, a - 1, a + 1, a + 2);
  });
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  return mesh;
})();

function tube(points, radius, lengthSegments = 12, radialSegments = 7) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path, lengthSegments, radius, radialSegments);
}

const volute = tube(Array.from({ length: 13 }, (_, i) => {
  const t = i / 12, angle = t * Math.PI * 2.15, r = 0.29 - t * 0.25;
  return [0.12 + Math.sin(angle) * r, 0.31 + t * 0.09, 0.58 + Math.cos(angle) * r];
}), 0.065);

function column(P, f, u) {
  const o = -0.77;
  f.box('moulding', u, o, PODIUM, 2.00, 1.97, 0.18);
  f.shape('moulding', shaft, u, o, PODIUM + 0.17, [1, 1, 0.995]);
  const z = CAPITAL - 0.98;
  f.shape('surround', capitalBell, u, o, z);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    P.add('moulding', acanthus, f.matrix(u, o, z + 0.02).multiply(
      new THREE.Matrix4().makeRotationZ(a)).multiply(
      new THREE.Matrix4().makeTranslation(0, 0.68, 0)).scale(new THREE.Vector3(1, 0.72, 0.72)));
    P.add('moulding', acanthus, f.matrix(u, o, z + 0.30).multiply(
      new THREE.Matrix4().makeRotationZ(a + Math.PI / 8)).multiply(
      new THREE.Matrix4().makeTranslation(0, 0.75, 0)).scale(new THREE.Vector3(0.82, 0.7, 0.73)));
  }
  for (let i = 0; i < 4; i++) {
    const turn = new THREE.Matrix4().makeRotationZ(Math.PI / 4 + i * Math.PI / 2);
    P.add('moulding', volute, f.matrix(u, o, z + 0.02).multiply(turn)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.52, 0)));
  }
  f.box('moulding', u, o, CAPITAL - 0.18, 2.04, 2.04, 0.18);
}

function portal(f, door) {
  const { u, z, w, h } = door;
  const spring = z + h - w / 2;
  f.arch('iron', u, z, w, h, -0.46, 0.09);
  f.archFrame('moulding', u, z, w, h, 0.27, -0.045, 0.29);
  f.archFrame('surround', u, z + 0.06, w - 0.14, h - 0.11, 0.068, 0.01, 0.19);
  f.arch('glass', u, spring + 0.13, w - 0.47, w / 2 - 0.18, -0.35, 0.025);
  f.box('blackStone', u, -0.28, spring - 0.01, w - 0.09, 0.08, 0.12);
  f.box('blackStone', u, -0.27, z, 0.09, 0.08, spring - z + 0.09);
  for (const x of spread(u - w * 0.37, u + w * 0.37, 4)) {
    for (const height of spread(z + 0.28, spring - 0.26, 6)) {
      f.shape('bronze', rosette, x, -0.26, height, [0.51, 0.46, 0.51]);
    }
  }
  for (const x of [u - w / 2 - 0.16, u + w / 2 + 0.16]) {
    for (const height of bays(spring - z, 0.30, 0.16)) {
      f.shape('surround', rosette, x, 0.25, z + height, [0.25, 0.42, 0.25]);
    }
  }
  for (const a of spread(0.07, Math.PI - 0.07, 13)) {
    const r = w / 2 + 0.17;
    f.shape('surround', rosette, u + r * Math.cos(a), 0.248, spring + r * Math.sin(a), [0.245, 0.40, 0.245]);
  }
  const pediment = [[-1.79, 0], [1.79, 0], [1.79, 0.35], [1.25, 0.42],
    [0.97, 0.48], [0.80, 0.62], [-0.80, 0.62], [-0.97, 0.48], [-1.25, 0.42], [-1.79, 0.35]];
  const top = z + h + 0.47;
  f.panel('surround', pediment.map(([x, y]) => [x, y + top]), 0, 0.22, u);
  f.panel('moulding', pediment.slice(2).map(([x, y]) => [x, y + top])
    .concat(pediment.slice(2).reverse().map(([x, y]) => [x, y + top + 0.10])), 0.14, 0.18, u);
  for (const x of spread(u - 1.53, u + 1.53, 9)) f.box('moulding', x, 0.19, top - 0.24, 0.16, 0.26, 0.23);
}

const rosette = (() => {
  const profile = new THREE.Shape();
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, r = 0.46 - 0.11 * (1 - Math.cos(a * 6));
    profile[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  profile.closePath();
  return new THREE.ExtrudeGeometry(profile, { depth: 0.12, bevelEnabled: false }).rotateX(Math.PI / 2)
    .translate(0, 0.12, 0);
})();

function bronzeLion(P, f, u, o, turn) {
  const [x, y] = f.point(u, o);
  const yaw = Math.atan2(f.n[1], f.n[0]) + turn * 0.23;
  const lion = P.wall([x, y], [x + Math.cos(yaw), y + Math.sin(yaw)]);
  const base = 2.96;
  lion.box('granite', -0.07, 0, 0, 4.50, 2.15, base - 0.27);
  lion.box('graniteEdge', -0.07, 0, base - 0.27, 4.67, 2.26, 0.12);
  lion.box('granite', -0.07, 0, base - 0.15, 4.62, 2.22, 0.15);
  lion.box('bronze', 0, 0, base, 3.77, 1.22, 0.087);

  const body = (q, r, h, a, b, c) => lion.sphere('bronze', q, r, base + h, a, b, c);
  body(-0.40, 0, 1.45, 1.12, 0.53, 0.55);
  body(-1.04, 0, 1.47, 0.61, 0.52, 0.57);
  body(0.52, 0, 1.51, 0.67, 0.55, 0.67);
  body(0.96, 0.02, 1.92, 0.59, 0.57, 0.75);
  body(1.34, -0.07 * turn, 2.28, 0.49, 0.40, 0.46);
  body(1.72, -0.08 * turn, 2.14, 0.32, 0.29, 0.22);
  body(1.92, -0.08 * turn, 2.20, 0.14, 0.18, 0.085);
  body(1.65, -0.08 * turn, 1.98, 0.28, 0.21, 0.12);

  for (const side of [-1, 1]) {
    body(1.11, side * 0.30, 2.58, 0.12, 0.14, 0.15);
    body(1.54, side * 0.335, 2.35, 0.18, 0.073, 0.081);
    body(1.56, side * 0.378, 2.29, 0.061, 0.030, 0.038);
    for (let i = 0; i < 9; i++) {
      const a = i / 8 * Math.PI;
      body(0.96 + 0.43 * Math.cos(a), side * (0.36 + 0.12 * Math.sin(a)),
        1.92 - 0.44 * Math.cos(a), 0.22, 0.14, 0.32);
    }

    // Левият и десният лъв са в различна крачка.
    const gait = side * turn;
    body(0.53, side * 0.31, 1.18, 0.28, 0.23, 0.52);
    body(0.64 + gait * 0.12, side * 0.34, 0.64, 0.15, 0.14, 0.51);
    body(0.81 + gait * 0.18, side * 0.36, 0.21, 0.26, 0.18, 0.13);
    body(-1.03, side * 0.31, 1.14, 0.34, 0.25, 0.52);
    body(-1.16 - gait * 0.17, side * 0.36, 0.55, 0.18, 0.14, 0.44);
    body(-0.99 - gait * 0.30, side * 0.37, 0.205, 0.24, 0.17, 0.12);
    for (const offset of [-0.09, 0, 0.09]) {
      body(0.98 + gait * 0.18, side * 0.36 + offset, 0.17, 0.11, 0.048, 0.074);
      body(-0.82 - gait * 0.30, side * 0.37 + offset, 0.166, 0.11, 0.047, 0.072);
    }
  }
  const tail = [[-1.46, 0, 1.61], [-1.87, turn * 0.15, 1.36], [-1.96, turn * 0.30, 0.91],
    [-1.66, turn * 0.42, 0.69], [-1.43, turn * 0.53, 0.91], [-1.48, turn * 0.50, 1.13]];
  P.own('bronze', tube(tail, 0.075, 19), lion.matrix(0, 0, base));
  body(-1.48, turn * 0.50, 1.12, 0.115, 0.10, 0.21);
}

function stairs(P, f, u) {
  const width = 25.55;
  const rise = PODIUM / 15;
  for (let step = 0; step < 15; step++) {
    const nosing = 5.3 - step * 0.33;
    f.box('granite', u, (nosing - 0.12) / 2, step * rise, width, nosing + 0.12, rise);
    f.box('graniteEdge', u, nosing - 0.022, (step + 1) * rise - 0.037, width, 0.085, 0.037);
  }
  f.box('graniteEdge', u, -0.30, PODIUM - 0.11, width, 1.7, 0.11);
  for (const x of [u - 12.35, u - 7.72, u - 2.59, u + 2.59, u + 7.72, u + 12.35]) {
    P.rod('iron', wallPoint(f, x, 5.15, 1.13), wallPoint(f, x, 0.74, PODIUM + 0.96), 0.040);
    for (const o of [5.08, 3.63, 2.18, 0.75]) {
      const z = rise * (1 + Math.floor((5.3 - o) / 0.33));
      f.box('iron', x, o, z - 0.044, 0.055, 0.055, 1.01);
    }
  }
  for (const sign of [-1, 1]) {
    bronzeLion(P, f, u + sign * 14.42, 4.60, sign);
    const a = u + sign * 16.0, b = u + sign * 19.7;
    f.box('iron', (a + b) / 2, 0.41, PODIUM + 0.90, 3.83, 0.07, 0.055);
    for (const x of spread(a, b, 13)) f.box('iron', x, 0.41, PODIUM, 0.035, 0.043, 0.95);
  }
}

function portico(P, f) {
  const back = f.wall(0, -PORTICO_DEPTH, f.length, -PORTICO_DEPTH);
  const columns = spread(3.29, f.length - 3.29, 12);
  const axes = columns.slice(1).map((u, i) => (u + columns[i]) / 2);
  const ground = axes.map((u, i) => i >= 3 && i <= 7
    ? opening(u, PODIUM + 0.025, 2.21, 3.96, true)
    : opening(u, 3.15, 1.96, 3.51, true));
  const upper = axes.flatMap((u) => [opening(u, 7.54, 2.05, 2.29), opening(u, 10.97, 2.02, 3.18)]);
  const attic = axes.map((u) => opening(u, 18.22, 1.68, 2.43, true));
  skin(back, 'limestone', PODIUM, CAPITAL, [...ground, ...upper], 0.57);
  skin(f, 'limestone', CAPITAL, EAVES, attic, PORTICO_DEPTH + 0.55);
  slab(f, 'granite', 0, PODIUM, PORTICO_DEPTH + 0.62);
  for (const u of [0, f.length]) f.box('limestone', u, -PORTICO_DEPTH / 2, PODIUM,
    0.30, PORTICO_DEPTH, CAPITAL - PODIUM);
  ground.forEach((a, i) => {
    if (i >= 3 && i <= 7) portal(back, a);
    else glazing(back, a, { balcony: true });
  });
  upper.forEach((a) => glazing(back, a));
  attic.forEach((a) => glazing(f, a));
  courses(back, PODIUM, CAPITAL, [...ground, ...upper], true);
  courses(f, CAPITAL, 16.6, [], true);
  courses(f, ATTIC, EAVES, attic, true);
  for (const u of [0.98, ...columns, f.length - 0.98]) column(P, f, u);
  band(f, 'moulding', CAPITAL, 0.14, 0.32);
  band(f, 'graniteEdge', PODIUM - 0.12, 0.12, 0.28);
  cornice(f, true);
  stairs(P, f, f.length / 2);
}

function courtyard(P, ring) {
  // Дворовете остават отворени. Дограмата и страничните водосточни тръби са видими отгоре.
  for (const f of outline(P, ring, 0, true)) {
    const windows = bays(f.length, 3.07, 1.42).flatMap((u) => [1.01, 4.08, 8.19, 12.09, 16.32]
      .map((z, i) => opening(u, z, 1.40, i < 2 ? 1.65 : 2.08)));
    skin(f, 'court', 0, COURT_EAVES, windows, 0.29);
    windows.forEach((a) => glazing(f, a, { depth: 0.23, trim: false }));
    band(f, 'surround', COURT_EAVES - 0.25, 0.25, 0.18);
    band(f, 'copper', COURT_EAVES, 0.09, 0.22);
    if (f.length > 10) {
      P.rod('copper', wallPoint(f, 0.40, 0.10, 0.22), wallPoint(f, 0.40, 0.10, COURT_EAVES), 0.055);
    }
  }
  P.prism('graniteEdge', [ring], 0, 0.045);
}

export function build(footprint) {
  const P = new Parts(palette);
  const rings = localPlan(footprint, AXIS).map(cleanRing);
  const exterior = outline(P, rings[0]);
  const front = exterior.find((f) => f.mid[0] > 59 && f.length > 50);
  for (const f of exterior) {
    const side = Math.abs(f.mid[1]) > 37;
    const risalit = side && f.length > 10 && f.length < 13 && Math.abs(f.mid[0]) < 40;
    if (f === front) portico(P, f);
    else if (risalit) sidePortal(f, f.mid[1] > 0 && f.mid[0] > 0);
    else streetWall(f);
    if (f.length > 0.2 && f.length < 2.2 && Math.abs(f.mid[0]) < 61) {
      P.rod('copper', wallPoint(f, f.length / 2, 0.12, 0.22),
        wallPoint(f, f.length / 2, 0.12, EAVES - 0.08), 0.085);
    }
  }
  for (const ring of rings.slice(1)) courtyard(P, ring);
  roofs(P, rings);

  const group = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  inscription(body, front, '●   С Ъ Д Е Б Н А   П А Л А Т А   ●', front.length / 2, 0.018, 15.92, 39, 2.04, '#343330');
  group.add(body);
  return group;
}
