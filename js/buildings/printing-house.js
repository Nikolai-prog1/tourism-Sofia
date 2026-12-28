// „Квадрат 500“: бившата Държавна печатница на запад, атриумът на север,
// бившият МЕИ към бул. „Васил Левски“ и съществуващата сграда откъм „Оборище“.
// Мерките са в метри от началото на кадастралния контур на печатницата.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, band, lathe, outline, spread } from './kit.js?v=62aba3a5';
import { hip, scales } from '../theatre-roofs.js?v=62aba3a5';
import { cartouche, stroke } from '../theatre-sculpture.js?v=62aba3a5';
import { metresFrom } from '../frame.js?v=62aba3a5';

const AXIS = -10;
const ANCHOR = [23.3342026, 42.6961903];
const LOWER = 7.1, FRIEZE = 13.35, WING = 19.0, END = 21.65, CENTRE = 22.35;
const SIGN = [-1, 1];
export const view = { bearing: 106, pitch: 60, maxZoom: 18.4 };

const palette = {
  stone: '#e1dccf', ivory: '#f1eee4', shade: '#b3aa99', base: '#a29c8c',
  glass: { color: '#475969', roughness: 0.37 }, wood: '#393333', bronze: '#4d584d',
  copper: '#384352', joint: '#687374', edge: '#232b36', roofGlass: { color: '#779399', roughness: 0.33 },
  cladding: '#e3ded2', atrium: '#708996', frame: '#aab4b4', planting: '#738151', leaves: '#415c3c', terra: '#984e35',
  blue: '#18428e', green: '#00876d', red: '#bf382b', brass: '#dab573', warm: '#f6dfb1',
  veil: { color: '#719eae', roughness: 0.22, transparent: true, opacity: 0.29, depthWrite: false },
};

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const walls = (P, ring) => outline(P, ring);
const rectangle = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]];

function arch(u, z, w, h) {
  const r = w / 2;
  const top = Array.from({ length: 13 }, (_, i) => {
    const t = i * Math.PI / 12;
    return [u + r * Math.cos(t), z + h - r + r * Math.sin(t)];
  });
  return [[u - r, z], [u + r, z], ...top];
}

function opening(u, z, w, h, kind = 'rect') {
  return { u, z, w, h, kind, ring: kind === 'rect' ? rectangle(u, z, w, h) : arch(u, z, w, h) };
}

// Едностранни лица за фугите и стъклата. Дълбочина имат самите отвори,
// а не всяка рамка или всяка тънка шпроса поотделно.
const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
const tile = new THREE.PlaneGeometry();
const bud = new THREE.SphereGeometry(1, 7, 5);
const plate = (f, mat, u, o, z, w, h) => f.shape(mat, plane, u, o, z + h / 2, [w, 1, h]);
const path = ring => ring.map(([x, z]) => new THREE.Vector2(x, -z));

function surface(f, mat, ring, o, holes = []) {
  const shape = new THREE.Shape(path(ring));
  shape.holes = holes.map(c => new THREE.Path(path(c.ring)));
  const face = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  f.parts.own(mat, face, f.matrix(0, o, 0));
}

function patch(f, mat, xyz, indices, u = 0, o = 0, z = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  f.parts.own(mat, g, f.matrix(u, o, z));
}

function facing(f, height, cuts, mat = 'stone') {
  surface(f, mat, rectangle(f.length / 2, 0, f.length, height), 0, cuts);
  if (!cuts.length) return;
  const xyz = [], triangles = [];
  for (const { ring, depth = 0.42 } of cuts) {
    for (let i = 0; i < ring.length; i++) {
      const [a, z] = ring[i], [b, h] = ring[(i + 1) % ring.length], k = xyz.length / 3;
      xyz.push(a, 0, z, b, 0, h, b, -depth, h, a, -depth, z);
      triangles.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  }
  patch(f, mat, xyz, triangles);
}

// Общ радиален профил за свода, изпъкналия ръб и скосяването към стената.
function archMoulding(f, o, { u, z, w, h }, width = 0.18, mat = 'ivory') {
  const r = w / 2, spring = z + h - r, xyz = [], triangles = [];
  const profile = [[r, 0], [r, 0.11], [r + width * 0.6, 0.163], [r + width, 0.12], [r + width, 0]];
  for (let i = 0; i <= 12; i++) {
    const t = i * Math.PI / 12;
    for (const [radius, out] of profile) xyz.push(radius * Math.cos(t), out, radius * Math.sin(t));
    if (i === 12) break;
    for (let k = i * 5; k < i * 5 + 4; k++) {
      triangles.push(k, k + 5, k + 1, k + 1, k + 5, k + 6);
    }
  }
  patch(f, mat, xyz, triangles, u, o, spring);
  for (const s of SIGN) {
    f.box(mat, u + s * (r + width / 2), o + 0.059, z, width, 0.125, h - r);
    f.box(mat, u + s * (r + width / 2), o + 0.11, spring - 0.12, width + 0.18, 0.22, 0.15);
  }
  f.panel(mat, [[u - 0.09, z + h - 0.06], [u + 0.09, z + h - 0.06],
    [u + 0.15, z + h + width + 0.12], [u - 0.15, z + h + width + 0.12]], o + 0.04, 0.17);
}

function sash(f, cut, { paired = false, head = false, casing = true } = {}) {
  const { u, z, w, h, kind } = cut;
  const arched = kind !== 'rect', span = paired ? (w - 0.30) / 2 : w;
  const bar = z + h - (arched ? w / 2 : h * 0.37);
  if (arched) surface(f, 'wood', cut.ring, -0.29);
  else plate(f, 'wood', u, -0.29, z, w, h);
  for (const c of paired ? [u - (w + 0.30) / 4, u + (w + 0.30) / 4] : [u]) {
    const width = span - 0.15;
    plate(f, 'glass', c, -0.26, z + 0.09, width, bar - z - 0.09);
    if (arched) surface(f, 'glass', arch(c, bar, width, z + h - bar - 0.09), -0.26);
    else plate(f, 'atrium', c, -0.26, bar, width, z + h - bar - 0.09);
    plate(f, 'wood', c, -0.225, z + 0.08, 0.071, h - 0.15);
    plate(f, 'wood', c, -0.22, bar - 0.066, width, 0.13);
    if (casing) {
      for (let i = 1; i < 4; i++) plate(f, 'wood', c, -0.23, z + (bar - z) * i / 4, width, 0.048);
      if (!arched) plate(f, 'wood', c, -0.23, (bar + z + h) / 2, width, 0.05);
    } else plate(f, 'wood', c, -0.23, (bar + z) / 2, width, 0.052);
  }
  if (paired) {
    f.box('stone', u, -0.11, z, 0.305, 0.36, h);
    f.box('ivory', u, -0.02, z + h - 0.18, 0.47, 0.36, 0.18);
  }
  if (!casing) return;
  if (kind !== 'rect') archMoulding(f, 0, cut);
  else {
    for (const side of SIGN) f.box('ivory', u + side * (w / 2 + 0.077), 0.058, z, 0.155, 0.12, h + 0.13);
    f.box('ivory', u, 0.08, z + h, w + 0.31, 0.16, 0.13);
  }
  f.box('shade', u, 0.115, z - 0.24, w + 0.45, 0.24, 0.13);
  f.box('ivory', u, 0.18, z - 0.12, w + 0.55, 0.37, 0.12);
  if (head) {
    f.box('ivory', u, 0.16, z + h + 0.26, w + 0.66, 0.32, 0.18);
    f.gable('shade', u, z + h + 0.44, w + 0.49, 0.46, 0.026, 0.23);
    const crest = [u, z + h + 0.98];
    f.panel('ivory', [[u - w / 2 - 0.39, z + h + 0.42], crest,
      [u + w / 2 + 0.39, z + h + 0.42], [u + w / 2 + 0.13, z + h + 0.42],
      [u, z + h + 0.84], [u - w / 2 - 0.13, z + h + 0.42]], 0.12, 0.15);
  }
}

// Фугите са прекъснати при отворите. Двата ниски етажа са рустицирани.
function courses(f, cuts, z0, z1, step, mat, margin = 0.22) {
  for (let z = z0; z < z1; z += step) {
    let edge = margin;
    const spans = cuts.filter((c) => c.z - 0.2 < z && z < c.z + c.h + 0.18)
      .map(({ u, w }) => [u - w / 2 - 0.18, u + w / 2 + 0.18]).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of [...spans, [f.length - margin, f.length]]) {
      if (a - edge > 0.08) plate(f, mat, (edge + a) / 2, 0.009, z, a - edge, 0.033);
      edge = Math.max(edge, b);
    }
  }
}

function cornice(f, z, depth, width = f.length) {
  const a = (f.length - width) / 2, b = f.length - a;
  band(f, 'shade', z - 0.39, 0.14, depth * 0.43, a, b);
  band(f, 'stone', z - 0.25, 0.12, depth * 0.71, a, b);
  band(f, 'ivory', z - 0.13, 0.13, depth, a, b);
  band(f, 'edge', z, 0.048, depth * 0.93, a, b);
  band(f, 'ivory', z - 0.52, 0.074, depth * 0.46, a, b);
}

function plinth(f, cuts) {
  band(f, 'base', 0, 0.81, 0.18);
  band(f, 'joint', 0, 0.21, 0.24);
  band(f, 'ivory', 0.81, 0.17, 0.25);
  courses(f, cuts, 1.22, LOWER - 0.35, 0.54, 'shade');
  courses(f, cuts, LOWER + 0.31, FRIEZE - 0.37, 0.60, 'shade');
  cornice(f, LOWER, 0.29);
  cornice(f, FRIEZE, 0.53);
}

function quoin(f, u, z0, z1, w) {
  for (let z = z0, i = 0; z < z1 - 0.07; z += 0.46, i++) {
    f.box('ivory', u, 0.093, z, w * (i % 2 ? 0.78 : 1), 0.19, Math.min(0.419, z1 - z));
  }
}

function pilaster(f, u, z, h, width) {
  f.box('stone', u, 0.015, z + 0.22, width, 0.22, h - 0.46);
  f.box('ivory', u, 0.119, z + 0.29, width * 0.73, 0.08, h - 0.60);
  for (const [at, mat, size, depth] of [[z, 'shade', 1.25, 0.28], [z + 0.11, 'ivory', 1.14, 0.25],
    [z + h - 0.24, 'shade', 1.08, 0.24], [z + h - 0.12, 'ivory', 1.28, 0.38]]) {
    f.box(mat, u, depth / 2, at, width * size, depth, 0.12);
  }
}

const vase = lathe([[0, 0], [0.30, 0], [0.31, 0.10], [0.17, 0.16], [0.13, 0.29],
  [0.19, 0.36], [0.36, 0.47], [0.38, 0.69], [0.27, 0.95], [0.29, 1.14],
  [0.46, 1.24], [0.46, 1.30], [0.37, 1.31], [0.25, 1.19], [0, 1.16]], 12);

function cap(f, u, o, z, w) {
  f.box('stone', u, o, z - w * 0.54, w, 0.41, w * 0.60);
  for (const s of [-1, 0, 1]) {
    f.shape('ivory', bud, u + s * w * 0.43, o + 0.19, z - w * 0.26,
      [0.23 * w, 0.22 * w, w * (s ? 0.28 : 0.46)]);
  }
  f.box('ivory', u, o + 0.025, z, w * 1.52, 0.56, 0.119);
}

function figure(f, mat, u, o, z, h, pose) {
  const s = pose % 2 ? -1 : 1;
  const draw = (points, folds = 0) => stroke(f, mat, points.map(([x, y, v, r]) => [u + s * x * h, o + y * h, z + v * h, r * h]), 8, folds);
  draw([[0, 0, 0.04, 0.11], [-0.022, -0.02, 0.23, 0.12], [0.02, 0, 0.49, 0.105],
    [0.025, 0.016, 0.64, 0.10], [0, 0.0, 0.78, 0.14], [-0.015, 0, 0.84, 0.066]], 5);
  draw([[-0.09, 0, 0.76, 0.061], [-0.15, 0.013, 0.60, 0.047], [-0.09, 0.07, 0.50, 0.033]]);
  draw([[0.10, 0, 0.76, 0.055], [0.16, 0.045, 0.62, 0.042],
    [pose % 3 === 0 ? 0.21 : 0.09, 0.12, pose % 3 === 0 ? 0.78 : 0.54, 0.029]]);
  draw([[0.01, 0, 0.81, 0.061], [-0.018, 0.031, 0.91, 0.039]]);
  draw([[-0.09, 0.08, 0.77, 0.043], [-0.03, 0.12, 0.68, 0.037],
    [0.10, 0.047, 0.58, 0.049], [0.085, 0.08, 0.27, 0.042], [0.11, 0.02, 0.03, 0.031]], 3);
  f.shape(mat, bud, u - s * h * 0.018, o + h * 0.028, z + h * 0.916, [h * 0.058, h * 0.066, h * 0.081]);
  f.shape(mat, bud, u - s * h * 0.029, o - h * 0.004, z + h * 0.949, [h * 0.068, h * 0.061, h * 0.064]);
  f.box(mat, u + s * h * 0.055, o + h * 0.043, z, h * 0.094, h * 0.20, h * 0.062);
}

function niche(f, c, mode, pose = 0) {
  const { u, z, w, h } = c;
  surface(f, 'shade', c.ring, -0.40);
  archMoulding(f, 0.027, c, mode === 'vase' ? 0.11 : 0.19);
  if (mode === 'blank') return;
  f.box('stone', u, 0.01, z + 0.14, w * 0.72, 0.45, 0.31);
  f.box('ivory', u, 0.11, z + 0.43, w * 0.84, 0.53, 0.10);
  if (mode === 'statue') {
    figure(f, 'ivory', u, 0.05, z + 0.53, Math.min(3.21, h - 0.90), pose);
    return;
  }
  f.shape('ivory', vase, u, 0.044, z + 0.53, [0.98, 0.98, 1.14]);
  for (const s of SIGN) {
    stroke(f, 'stone', [[u + s * 0.26, 0.08, z + 1.28, 0.056], [u + s * 0.46, 0.08, z + 1.62, 0.063],
      [u + s * 0.25, 0.08, z + 1.77, 0.043]], 5);
  }
}

function wingFace(f, showFrieze) {
  const axes = spread(1.95, f.length - 1.95, 6);
  const low = axes.map((u) => opening(u, 2.45, 2.30, 2.80));
  const high = axes.map((u) => opening(u, 8.53, 2.58, 3.43));
  const frieze = showFrieze ? axes.map((u) => opening(u, FRIEZE + 0.36, 1.50, 3.29, 'arch')) : [];
  const cuts = [...low, ...high, ...frieze];
  facing(f, WING, cuts);
  plinth(f, cuts);
  cornice(f, WING, 0.47);
  for (const c of [...low, ...high]) sash(f, c, { paired: true });
  frieze.forEach((c, i) => {
    niche(f, c, 'vase', i);
    if (!i) return;
    const end = (c.u + axes[i - 1]) / 2;
    pilaster(f, end, FRIEZE + 0.05, 3.75, 0.41);
    f.box('ivory', end, 0.065, FRIEZE + 2.71, c.u - axes[i - 1] - 1.59, 0.14, 0.15);
  });
  band(f, 'ivory', WING - 1.32, 0.14, 0.22);
}

function pavilionFace(f, decorated) {
  const m = f.length / 2;
  const axes = [m - 4.65, m, m + 4.65];
  const low = axes.map((u) => opening(u, 2.47, 1.28, 3.00));
  const high = axes.map((u, i) => opening(u, 8.22, 1.52, 3.83, i === 1 ? 'arch' : 'rect'));
  const upper = decorated ? axes.map((u, i) => opening(u, 13.99, i === 1 ? 1.94 : 1.31, i === 1 ? 5.92 : 6.43, 'arch')) : [];
  const cuts = [...low, ...high, ...upper];
  facing(f, END, cuts);
  plinth(f, cuts);
  cornice(f, END, 0.60);
  for (const c of [...low, ...high]) sash(f, c);
  upper.forEach((c, i) => {
    niche(f, c, i === 1 ? 'statue' : 'blank', i);
    for (const s of SIGN) {
      const a = c.u + s * (c.w / 2 + 0.14);
      const level = c.z + c.h - c.w / 2;
      f.box('stone', a, 0.155, c.z, 0.29, 0.27, level - c.z - 0.21);
      cap(f, a, 0.15, level, 0.43);
      if (i !== 1) f.box('ivory', a, 0.19, c.z, 0.42, 0.40, 0.36);
    }
  });
  if (decorated) for (const u of [m - 1.66, m + 1.66, 1.20, f.length - 1.20]) {
    pilaster(f, u, FRIEZE + 0.10, END - FRIEZE - 0.52, 0.54);
  }
  for (const u of [0.39, f.length - 0.39]) quoin(f, u, 13.48, END - 0.39, 0.58);
}

// Четирите отвора делят обща лоджия. Зад средните арки са вратите,
// страничните пана са в сянката на свода.
function arcade(f, doors, m) {
  f.box('shade', m, -0.75, 1.92, 9.18, 1.53, 0.09);
  for (const [i, c] of doors.entries()) {
    const { u, z, w, h } = c, door = i === 1 || i === 2;
    surface(f, door ? 'wood' : 'shade', c.ring, -1.42);
    archMoulding(f, 0.05, c, 0.175);
    if (door) {
      for (const s of SIGN) {
        const a = u + s * 0.39;
        plate(f, 'glass', a, -1.38, z + 0.29, 0.69, 2.45);
        f.box('brass', u + s * 0.10, -1.31, z + 0.91, 0.035, 0.075, 0.64);
        plate(f, 'edge', a, -1.35, z + 0.25, 0.69, 0.25);
        plate(f, 'glass', a, -1.38, z + 2.90, 0.69, 0.74);
      }
      surface(f, 'glass', arch(u, z + 3.78, w - 0.21, 0.87), -1.38);
      for (let k = 1; k < 6; k++) {
        const t = Math.PI * k / 6;
        stroke(f, 'wood', [[u, -1.34, z + 3.76, 0.037],
          [u + 0.82 * Math.cos(t), -1.34, z + 3.76 + 0.87 * Math.sin(t), 0.029]], 4);
      }
    } else {
      plate(f, 'edge', u, -1.33, z + 0.83, 0.77, 1.93);
      plate(f, 'glass', u, -1.30, z + 0.91, 0.66, 1.74);
      plate(f, 'base', u, -1.36, z + 3.48, w, 0.11);
    }
  }
  for (const u of spread(m - 4.47, m + 4.47, 5)) {
    f.box('stone', u, 0.09, 2.00, 0.46, 0.51, 3.67);
    for (const [z, w, h] of [[2.00, 0.71, 0.32], [2.32, 0.58, 0.13],
      [5.45, 0.53, 0.12], [5.57, 0.62, 0.20], [5.77, 0.81, 0.13]]) {
      f.box('ivory', u, 0.10, z, w, w, h);
    }
  }
  for (const s of SIGN) {
    for (let i = 0; i < 10; i++) {
      const w = i % 2 ? 1.49 : 1.62;
      f.box('stone', m + s * 5.54, 0.11, 2.02 + i * 0.459, w, 0.27, 0.416);
    }
    const a = m + s * 5.54;
    plate(f, 'bronze', a, 0.27, 3.09, 0.86, 0.64);
    for (const h of [3.28, 3.40, 3.52]) plate(f, 'brass', a, 0.29, h, 0.49, 0.029);
    flag(f, m + s * 0.28, s);
  }
  plate(f, 'edge', m, 0.357, 4.46, 0.37, 0.27);
  plate(f, 'ivory', m, 0.367, 4.58, 0.29, 0.046);
}

const standard = lathe([[0, 0], [0.23, 0], [0.22, 0.12], [0.13, 0.23], [0.115, 0.81],
  [0.16, 0.92], [0.068, 1.02], [0.052, 2.62], [0.12, 2.72], [0.039, 3.42]], 8);
const lamp = lathe([[0.08, 0], [0.21, 0.43]], 4);
const lid = lathe([[0, 0], [0.26, 0], [0.26, 0.04], [0.052, 0.173], [0.017, 0.29]], 4);

function lanternPost(f, u, o) {
  f.shape('edge', standard, u, o, 2.14);
  for (const i of [-1, 0, 1]) {
    const a = u + i * 0.51, z = i ? 5.06 : 5.54;
    if (i) stroke(f, 'edge', [[u, o, 4.21, 0.067], [a, o, 4.77, 0.044], [a, o, z, 0.067]], 6);
    f.shape('warm', lamp, a, o, z);
    f.shape('edge', lid, a, o, z + 0.43);
    for (const s of SIGN) stroke(f, 'edge', [[a + s * 0.08, o, z, 0.021],
      [a + s * 0.21, o, z + 0.43, 0.021]], 4);
  }
}

// Гънки с общ контур от двете страни. Не се добавят текстури или анимационен цикъл.
function flag(f, u, s) {
  stroke(f, 'edge', [[u, 0, 9.31, 0.039], [u + s * 0.61, 2.13, 10.77, 0.026]], 6);
  const point = (t, v) => [u + s * (0.58 - 0.29 * v + 0.62 * t + 0.12 * Math.sin(7 * t + v)),
    2.04 - 1.08 * v + 0.18 * t, 10.71 - 0.74 * v - 1.49 * t + 0.09 * Math.sin(t * 7) * v];
  const colors = s > 0 ? ['ivory', 'green', 'red'] : ['blue'];
  colors.forEach((mat, i) => {
    const xyz = [], triangles = [];
    for (let j = 0; j <= 8; j++) {
      xyz.push(...point(j / 8, i / colors.length), ...point(j / 8, (i + 1) / colors.length));
      const k = 2 * j;
      if (j < 8) triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    patch(f, mat, xyz, triangles);
    patch(f, mat, xyz, triangles.reverse());
  });
  if (s < 0) for (let i = 0; i < 12; i++) {
    const t = i * Math.PI / 6;
    f.shape('brass', bud, ...point(0.52 + 0.15 * Math.cos(t), 0.5 + 0.24 * Math.sin(t)), 0.038);
  }
}

function centreFace(f, front) {
  const m = f.length / 2;
  const ends = [m - 7.85, m + 7.85];
  const sideLow = ends.map((u) => opening(u, 2.38, 1.31, 3.69));
  const sideHigh = ends.map((u) => opening(u, 8.35, 1.64, 3.55));
  const attic = ends.map((u) => opening(u, 13.81, 1.87, 7.13, 'arch'));
  const middle = spread(m - 3.35, m + 3.35, 4);
  const doors = front ? middle.map(u => ({ ...opening(u, 2.00, 1.79, 4.74, 'arch'), depth: 1.45 })) : [];
  const low = front ? [] : middle.map((u) => opening(u, 2.53, 1.46, 3.28));
  const gallery = middle.map((u) => opening(u, 8.42, 1.50, 3.28));
  const blank = middle.map((u) => opening(u, 13.79, 1.81, 5.86));
  const cuts = [...sideLow, ...sideHigh, ...attic, ...doors, ...low, ...gallery, ...blank];
  facing(f, CENTRE, cuts);
  plinth(f, cuts);
  cornice(f, CENTRE, 0.64);
  for (const c of [...sideLow, ...low, ...gallery]) sash(f, c);
  for (const c of sideHigh) sash(f, c, { head: true });
  attic.forEach((c, i) => {
    niche(f, c, front ? 'statue' : 'blank', i + 1);
    for (const s of SIGN) {
      const a = c.u + s * 1.17;
      f.box('stone', a, 0.176, c.z, 0.42, 0.33, 5.79);
      f.box('ivory', a, 0.21, c.z, 0.56, 0.49, 0.42);
      cap(f, a, 0.21, 19.92, 0.57);
    }
  });
  for (const c of blank) {
    f.panel('shade', c.ring, -0.39, 0.12);
    f.box('stone', c.u, -0.23, c.z, c.w - 0.19, 0.16, c.h - 0.20);
    f.box('ivory', c.u, 0.078, c.z + c.h, c.w + 0.20, 0.19, 0.19);
  }
  for (const u of spread(m - 4.47, m + 4.47, 5)) {
    pilaster(f, u, FRIEZE + 0.10, 6.47, 0.55);
    pilaster(f, u, LOWER + 0.14, 4.94, 0.36);
  }
  for (const z of [12.13, 19.90]) {
    f.box('stone', m, 0.088, z, 9.79, 0.23, 0.26);
    f.box('ivory', m, 0.16, z + 0.26, 10.02, 0.39, 0.16);
  }
  for (const u of [0.55, 4.02, f.length - 4.02, f.length - 0.55]) quoin(f, u, 1.02, CENTRE - 0.48, 0.62);
  for (const u of ends) {
    const w = 4.44;
    f.segment('edge', u, CENTRE + 0.012, w + 0.13, 1.23, 0.96, -0.41, 0.74);
    f.segment('ivory', u, CENTRE + 0.012, w, 1.13, 0.94, 0.03, 0.42);
    f.segment('shade', u, CENTRE + 0.036, w * 0.90, 0.92, 0.72, 0.451, 0.05);
    f.segment('stone', u, CENTRE + 0.045, w * 0.81, 0.84, 0.69, 0.51, 0.05);
  }
  if (front) {
    arcade(f, doors, m);
    for (let i = 0; i < 12; i++) {
      const depth = 4.18 - i * 0.28;
      f.box('base', m, depth / 2, i / 6, 16.8, depth, 1 / 6);
      f.box('stone', m, depth - 0.075, (i + 1) / 6 - 0.038, 16.79, 0.17, 0.037);
    }
    for (const u of [m - 8.75, m + 8.75]) {
      f.box('stone', u, 1.41, 0, 0.80, 2.84, 1.97);
      f.box('ivory', u, 1.41, 1.96, 0.98, 3.04, 0.18);
      f.box('edge', u, 2.855, 0.79, 0.56, 0.045, 0.74);
      f.box('shade', u, 1.43, 0, 0.98, 3.04, 0.37);
      lanternPost(f, u, 2.05);
    }
  }
}

// Шпилове с широка глава над централния ризалит. Върху крайните
// павилиони има само по един нисък връх над остъкления фенер.
const roofEye = new THREE.TorusGeometry(1, 0.12, 5, 16).rotateX(Math.PI / 2);
const lens = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const finial = lathe([[0.38, 0], [0.35, 0.12], [0.22, 0.19], [0.105, 0.58], [0.11, 0.91],
  [0.21, 0.98], [0.13, 1.05], [0.13, 1.24], [0.43, 1.39], [0.45, 1.54],
  [0.31, 1.65], [0.091, 1.74], [0.008, 3.35]], 12);
const spike = lathe([[0.18, 0], [0.16, 0.12], [0.078, 0.23], [0.05, 0.29], [0.006, 1.45]], 10);

function eye(f, u, z, r, setback, large = false) {
  const scale = [r, r, r * 1.09];
  const base = z - (large ? 1.87 : 1.22) * r;
  f.arch('edge', u, base, 2.67 * r, z - base + 1.27 * r, setback - 0.9, 0.92);
  f.shape('edge', lens, u, setback + 0.05, z, scale);
  f.shape('joint', roofEye, u, setback + 0.072, z, scale);
  f.shape('copper', roofEye, u, setback + 0.146, z, [r * 0.83, r, r * 0.91]);
  f.shape('edge', spike, u, setback, z + 1.12 * r, large ? 0.89 : 0.45);
  for (const s of SIGN) {
    f.box('copper', u + s * r * 1.14, setback + 0.06, base, r * 0.31, 0.31, z - base);
    f.box('joint', u + s * r * 1.14, setback + 0.13, z - 0.14, r * 0.54, 0.23, 0.14);
  }
  f.box('edge', u, setback, base - 0.09, 3.1 * r, 0.44, 0.14);
}

function skylight(P, x, y, z, w, d, divisions, glass = 'atrium') {
  P.box('edge', x, y, z, w + 0.14, d + 0.14, 0.22);
  P.box(glass, x, y, z + 0.22, w, d, 0.055);
  const ribs = glass === 'roofGlass' ? 'joint' : 'frame';
  for (const u of spread(x - w / 2, x + w / 2, divisions)) P.box(ribs, u, y, z + 0.26, 0.083, d, 0.058);
  for (const v of spread(y - d / 2, y + d / 2, Math.ceil(d / 1.17) + 1)) P.box(ribs, x, v, z + 0.273, w, 0.083, 0.058);
}

function mansard(P, x, y, z, w, d, rise) {
  const inset = 1.95, a = w - 2 * inset, b = d - 2 * inset;
  scales(P, x, y, z, w + 0.37, d + 0.35, 0.31, inset, rise - 0.5, 12);
  for (const [level, extra, height, mat] of [
    [-0.86, 0.86, 0.22, 'edge'], [-0.64, 0.59, 0.69, 'copper'],
    [0.05, 0.91, 0.15, 'edge'], [0.20, 0.79, 0.09, 'joint'],
  ]) P.box(mat, x, y, z + rise + level, a + extra, b + extra, height);
  P.hip('copper', x, y, z + rise + 0.29, a + 0.68, b + 0.68, 0.41, a - 1.8, b - 1.8);
  for (const f of walls(P, rect(x - w / 2, x + w / 2, y - d / 2, y + d / 2))) {
    for (const side of SIGN) {
      const u = f.length / 2 + side * f.length * 0.24;
      const path = spread(0, 1.37, 9).map(t =>
        [u, 0.21 - inset * (1 - Math.cos(t)), z + (rise - 0.49) * Math.sin(t), 0.069]);
      stroke(f, 'edge', path, 5);
    }
  }
}

function historical(P) {
  for (const [lo, hi] of [[-33.55, -10.86], [9.98, 33.35]]) {
    const ring = rect(-8.66, 5.65, lo, hi);
    const [south, east, north, west] = walls(P, ring);
    wingFace(west, true);
    wingFace(east, true);
    for (const f of [south, north]) facing(f, WING, []);
    const x = -1.505, y = (lo + hi) / 2, d = hi - lo;
    hip(P, x, y, WING, 14.56, d + 0.14, 1.38, 12.62, d - 1.15, 'copper');
    skylight(P, x, y, WING + 1.29, 9.40, d - 3.7, 8, 'roofGlass');
  }

  for (const [lo, hi] of [[-48.51, -33.52], [33.32, 47.76]]) {
    const ring = rect(-9.02, 5.71, lo, hi);
    const faces = walls(P, ring);
    faces.forEach((f, i) => pavilionFace(f, i === 3 || i === (lo < 0 ? 0 : 2)));
    const x = -1.655, y = (lo + hi) / 2, d = hi - lo;
    mansard(P, x, y, END, 14.82, d, 4.63);
    for (const f of faces) eye(f, f.length / 2, END + 2.83, 0.68, 0.15);
    skylight(P, x, y, END + 5.32, 7.42, d - 6.65, 8, 'roofGlass');
    P.at('edge', spike, x, y, END + 5.61);
  }

  const ring = rect(-10.33, 10.26, -10.88, 10.00);
  const [south, east, north, west] = walls(P, ring);
  centreFace(west, true);
  centreFace(east, false);
  for (const f of [north, south]) {
    const cuts = [opening(2.50, 8.52, 1.54, 3.05), opening(f.length - 2.50, 8.52, 1.54, 3.05)];
    facing(f, CENTRE, cuts);
    for (const c of cuts) sash(f, c);
    cornice(f, FRIEZE, 0.51);
    cornice(f, CENTRE, 0.59);
  }
  mansard(P, -0.035, -0.44, CENTRE, 20.60, 21.02, 5.13);
  skylight(P, -0.035, -0.44, CENTRE + 5.82, 13.95, 14.85, 16, 'roofGlass');
  for (const f of [west, east]) {
    const u = f.length / 2;
    const atticBase = CENTRE + 0.89;
    f.box('stone', u, -0.87, CENTRE - 0.07, 5.54, 2.18, 4.20);
    f.segment('edge', u, atticBase + 3.12, 6.04, 2.41, 2.08, -1.32, 1.73);
    f.segment('ivory', u, atticBase + 3.12, 5.82, 2.26, 1.99, -1.02, 1.49);
    f.segment('stone', u, atticBase + 3.23, 5.26, 1.86, 1.66, 0.471, 0.06);
    f.box('ivory', u, 0.35, atticBase + 3.11, 5.80, 0.39, 0.22);
    f.box('ivory', u, 0.35, atticBase - 0.14, 5.62, 0.39, 0.18);
    cartouche(f, u, 0.51, atticBase + 4.11, 0.67);
    for (const s of SIGN) {
      f.shape('ivory', bud, u + s * 3.08, 0.42, CENTRE + 1.04, 0.25);
      f.segment('ivory', u + s * 3.57, CENTRE + 0.10, 1.96, 1.58, 1.06, -0.13, 0.42);
      f.segment('stone', u + s * 3.57, CENTRE + 0.18, 1.65, 1.24, 0.92, 0.30, 0.05);
    }
    for (const a of [u - 1.29, u + 1.29]) {
      const c = opening(a, atticBase + 0.48, 1.64, 2.60, 'arch');
      f.arch('shade', a, c.z, c.w, c.h, 0.198, 0.051);
      f.arch('stone', a, c.z + 0.31, c.w - 0.17, c.h - 0.45, 0.25, 0.023);
      archMoulding(f, 0.275, c, 0.11);
    }
    for (const u of [f.length / 2 - 2.34, f.length / 2, f.length / 2 + 2.34]) {
      f.box('ivory', u, 0.26, atticBase + 0.04, 0.31, 0.19, 3.06);
    }
    for (const s of SIGN) {
      const a = u + s * 7.21;
      f.shape('edge', spike, u + s * 9.91, -0.4, CENTRE + 0.27, [1.01, 1.01, 1.73]);
      eye(f, a, CENTRE + 2.44, 0.77, 0.225, true);
      const [x, y] = f.point(a, -1.87);
      P.box('copper', x, y, CENTRE + 3.86, 3.43, 3.67, 1.28);
      P.box('edge', x, y, CENTRE + 5.14, 3.6, 3.8, 0.19);
      P.dome('copper', x, y, CENTRE + 5.33, 1.68, 1.81, null, 16);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const rib = P.wall([x, y], [x + Math.cos(angle), y + Math.sin(angle)]);
        stroke(rib, 'edge', spread(0, Math.PI / 2, 8).map(t =>
          [1.69 * Math.cos(t), 0, CENTRE + 5.33 + 1.82 * Math.sin(t), 0.05]), 4);
      }
      P.at('edge', finial, x, y, CENTRE + 7.1, [1.22, 1.22, 1.81]);
    }
  }
  const lantern = P.wall([1.54, -2.32], [1.54, 1.44]);
  P.box('edge', -0.04, -0.44, CENTRE + 5.83, 3.2, 3.70, 2.22);
  P.box('joint', -0.04, -0.44, CENTRE + 7.97, 3.55, 4.07, 0.15);
  for (const f of [lantern, P.wall([-1.64, 1.44], [-1.64, -2.32])]) {
    f.segment('copper', 1.88, CENTRE + 8.12, 4.14, 1.00, 0.89, -1.59, 1.81);
    f.segment('edge', 1.88, CENTRE + 8.14, 3.84, 0.80, 0.69, 0.23, 0.05);
    const c = opening(1.88, CENTRE + 6.02, 1.20, 1.79, 'arch');
    f.arch('shade', c.u, c.z, c.w, c.h, 0, 0.06);
    f.arch('wood', c.u, c.z + 0.10, c.w - 0.18, c.h - 0.17, 0.065, 0.054);
    archMoulding(f, 0.06, c, 0.10, 'joint');
  }
  P.at('edge', spike, -0.04, -0.44, CENTRE + 9.09, [0.81, 0.81, 1.85]);
}

const northWing = [[5.62, 21.34], [32.65, 21.55], [33.33, 43.12], [5.60, 44.16], [5.62, 21.34]];
const boulevardWing = [[30.98, -30.57], [50.62, -30.70], [50.77, -25.82], [49.73, -25.79],
  [51.26, 20.48], [52.31, 20.47], [52.51, 26.23], [51.72, 26.26], [52.07, 36.68],
  [52.85, 36.66], [53.04, 42.44], [33.33, 43.12], [30.98, -30.57]];
const southWing = [[5.78, -48.52], [63.82, -47.67], [64.19, -33.54], [5.74, -33.70], [5.78, -48.52]];
const southAnnex = [[50.63, -33.62], [64.18, -33.57], [64.22, -30.23], [63.10, -30.20],
  [61.80, -27.85], [59.43, -29.18], [51.58, -29.07], [50.63, -33.62]];

function atrium(P) {
  const eave = 20.08;
  const [court, east, street, west] = walls(P, northWing);
  for (const f of [east, west]) facing(f, eave, [], 'cladding');
  const a = 0.72, b = court.length - 0.72, span = b - a, m = court.length / 2;
  for (const u of [a / 2, b + a / 2]) {
    court.box('cladding', u, -5.9, 0, a, 11.84, eave);
  }

  // Двете галерии са навътре от непрекъснатото остъкляване. Между тях
  // остават видими задната стена, стълбата, осветителите и входовете.
  court.box('warm', m, -11.9, 0, span, 0.32, eave);
  for (const u of spread(a + 0.6, b - 0.6, 8)) {
    court.box('stone', u, -11.61, 0.6, 0.22, 0.34, 18.99);
    for (const z of [1.01, 5.57, 14.96]) {
      plate(court, 'brass', u, -11.40, z, 1.28, 2.46);
      plate(court, 'ivory', u, -11.37, z + 0.11, 1.07, 2.24);
    }
  }
  court.box('shade', m, -6.03, 0, span, 12.18, 1.02);
  for (const [level, depth] of [[5.47, 7.61], [14.37, 8.67]]) {
    court.box('stone', m, -depth - 1.95, level - 0.48, span, 4.12, 0.48);
    court.box('ivory', m, -depth, level - 0.59, span, 0.34, 0.59);
    court.box('frame', m, -depth, level + 0.96, span, 0.075, 0.071);
    for (const u of spread(a, b, 21)) {
      plate(court, 'frame', u, -depth, level, 0.046, 0.97);
      court.box('warm', u, -depth - 0.39, level - 0.53, 0.18, 0.18, 0.06);
    }
  }
  court.box('stone', b - 9.64, -6.79, 5.16, 1.87, 2.71, 0.31);
  for (let i = 0; i < 24; i++) {
    court.box('stone', b - 1.1 - i * 0.34, -6.29, 0.99 + i * 0.186, 0.36, 1.67, 0.20);
  }
  stroke(court, 'frame', [[b - 0.97, -5.57, 2.08, 0.06], [b - 9.18, -5.57, 6.42, 0.06]], 5);
  for (const u of spread(a, b, 15)) {
    court.box('frame', u, -5.72, 19.16, 0.128, 11.69, 0.46);
    for (const o of [-2.64, -6.8, -9.83]) court.box('warm', u, o, 19.07, 0.23, 0.23, 0.10);
  }

  // Финият растер и четирите носещи колони имат различен ритъм.
  plate(court, 'veil', m, 0, 0.93, span, eave - 1.13);
  band(court, 'base', 0, 1.00, 0.14, a, b);
  for (const level of spread(1, 19.74, 10)) band(court, 'frame', level, 0.057, 0.093, a, b);
  for (const u of spread(a, b, 15)) court.box('frame', u, 0.04, 0.99, 0.072, 0.145, 18.83);
  for (const u of [m - 4.79, m + 2.01]) {
    for (const d of [-1.22, 0, 1.22]) court.box('joint', u + d, 0.071, 1.0, 0.097, 0.15, 2.92);
    court.box('joint', u, 0.07, 3.91, 2.54, 0.16, 0.11);
  }
  for (const u of spread(a + 2.81, b - 2.81, 4)) {
    court.column('cladding', u, 0.61, 0.93, 0.29, 19.40);
    court.box('frame', u, 0.61, 19.86, 0.64, 0.69, 0.43);
  }
  const width = span - 3.16;
  court.box('frame', m, 0.57, 19.48, width, 0.57, 0.65);
  for (const u of spread(m - width / 2, m + width / 2, 13)) {
    court.box('joint', u, 2.10, 19.97, 0.097, 4.09, 0.22);
  }
  for (const o of spread(0.18, 4.11, 6)) court.box('frame', m, o, 20.16, width, 0.084, 0.10);
  for (const u of spread(m - width / 2, m + width / 2, 94)) {
    court.box('frame', u, 2.11, 20.26, 0.075, 4.01, 0.078);
  }
  const clerestory = opening(street.length / 2, 15.15, street.length - 3.40, 2.44);
  facing(street, eave, [clerestory], 'cladding');
  plate(street, 'atrium', clerestory.u, -0.22, clerestory.z, clerestory.w, clerestory.h);
  for (const u of spread(1.70, street.length - 1.70, 13)) {
    street.box('frame', u, -0.08, 15.15, 0.11, 0.28, 2.44);
  }
  P.prism('frame', [northWing], eave - 0.35, 0.40);
  P.hip('cladding', 19.15, 32.60, eave + 0.04, 26.72, 22.06, 0.57, 24.00, 19.45);
  for (const u of spread(7.7, 30.63, 23)) P.box('ivory', u, 32.65, eave + 0.61, 0.06, 19.36, 0.07);
  for (const v of spread(23.03, 42.24, 9)) P.box('frame', 19.15, v, eave + 0.61, 23.88, 0.044, 0.043);
  P.box('joint', 18.27, 30.14, eave + 0.66, 1.63, 1.38, 0.37);
}

function boulevardCourtyard(f, height) {
  const axes = spread(3.05, f.length - 2.40, 16);
  const cuts = [];
  for (const [j, u] of axes.entries()) {
    cuts.push(opening(u, 0.74, j % 5 === 2 ? 3.15 : 2.37, 3.11));
    if (j % 4 === 1 || j % 4 === 2) cuts.push(opening(u + 0.23, 5.85, 1.24, 2.69));
    if (j % 5 !== 0) cuts.push(opening(u, 9.53, j % 3 === 0 ? 2.10 : 1.20, 2.95));
    if (j % 4 !== 2) cuts.push(opening(u + 0.51, 14.19, j % 3 === 0 ? 1.95 : 1.12, 2.94));
  }
  facing(f, height, cuts, 'cladding');
  for (const c of cuts) {
    const { u, z, w, h } = c;
    const side = z > 1 && w > 1.82 ? w * 0.42 : 0;
    const a = u + side / 2, d = w - side;
    plate(f, 'joint', u, -0.39, z, w, h);
    if (side) f.box('stone', u - d / 2, -0.22, z, side, 0.22, h);
    plate(f, z < 1 ? 'warm' : 'atrium', a, -0.35, z + 0.12, d - 0.24, h - 0.24);
    if (d > 1.82) plate(f, 'joint', a, -0.31, z + 0.12, 0.082, h - 0.24);
    plate(f, 'joint', a, -0.32, z + h * 0.76, d - 0.12, 0.073);
  }
  courses(f, cuts, 1.13, height - 0.20, 0.72, 'shade');
  for (let z = 1.13, row = 0; z < height - 1; z += 0.72, row++) {
    for (let u = (row % 2 ? 0.46 : 0.94); u < f.length - 0.2; u += 1.85) {
      if (cuts.some((c) => Math.abs(c.u - u) < c.w / 2 + 0.03 && z + 0.72 > c.z && z < c.z + c.h)) continue;
      plate(f, 'shade', u, 0.008, z, 0.019, 0.72);
    }
  }
  band(f, 'frame', height - 0.17, 0.19, 0.24);
}

function boulevardStreet(f, height) {
  const count = Math.floor(f.length / 2.70);
  const cuts = [];
  if (count > 0) {
    for (const u of spread(f.length / count / 2, f.length - f.length / count / 2, count)) {
      for (const [z, h] of [[1.90, 2.77], [6.26, 3.01], [10.80, 3.01], [15.16, 2.62]]) {
        cuts.push(opening(u, z, Math.min(1.38, f.length / count * 0.58), h));
      }
    }
  }
  facing(f, height, cuts);
  band(f, 'base', 0, 0.78, 0.16);
  for (const z of [5.36, 9.96, 14.42]) band(f, 'shade', z, 0.14, 0.16);
  for (const c of cuts) sash(f, c, { casing: false });
  cornice(f, height, 0.35);
}

function boulevard(P) {
  const eave = 20.36;
  const faces = walls(P, boulevardWing);
  for (const f of faces.slice(0, -1)) boulevardStreet(f, eave);
  boulevardCourtyard(faces.at(-1), eave);
  P.prism('frame', [boulevardWing], eave - 0.18, 0.23);
  for (const f of faces) band(f, 'cladding', eave + 0.05, 0.72, 0.19);
  const deck = [[35.35, -11.88], [47.46, -12.02], [48.53, 20.70], [36.45, 21.10], [35.35, -11.88]];
  P.prism('planting', [deck], eave + 0.08, 0.08);
  // Слънцезащитни ламели над източната стена на скулптурния двор.
  const west = faces.at(-1);
  for (const o of [0.12, 2.45]) west.box('joint', 43.85, o, 19.89, 42.54, 0.11, 0.19);
  for (const u of spread(22.64, 65.03, 134)) west.box('terra', u, 1.27, 19.81, 0.139, 2.39, 0.23);
  for (const u of spread(22.60, 65.10, 11)) west.box('frame', u, 1.28, 19.73, 0.11, 2.54, 0.35);
  P.box('shade', 45.4, 28.5, eave + 0.06, 10.4, 12.9, 0.14);
  P.box('cladding', 43.95, 34.35, eave + 0.15, 7.07, 3.69, 0.58);
  P.box('joint', 43.95, 34.35, eave + 0.73, 7.27, 3.89, 0.15);
  skylight(P, 41.07, 27.1, eave + 0.15, 6.99, 8.73, 6);
  skylight(P, 39.5, -17.45, eave + 0.15, 6.18, 4.77, 5);
  for (const [x, y, w, d] of [[39.8, -24.4, 4.8, 5.4], [46.0, -25.3, 2.15, 4.2], [38.8, 18.9, 3.78, 2.4]]) {
    P.box('frame', x, y, eave + 0.08, w, d, 0.76);
    for (const u of spread(x - w * 0.35, x + w * 0.35, 3)) {
      P.box('edge', u, y, eave + 0.847, w / 4.7, d * 0.65, 0.04);
      for (const a of spread(y - d * 0.27, y + d * 0.27, 7)) P.box('frame', u, a, eave + 0.895, w / 4.95, 0.044, 0.02);
    }
  }
}

function south(P) {
  const eave = 11.55;
  const faces = walls(P, southWing);
  for (const [i, f] of faces.entries()) {
    const leaves = Math.round(f.length / (i === 0 ? 4.37 : 5.02));
    const cuts = [];
    for (const u of spread(f.length / leaves / 2, f.length - f.length / leaves / 2, leaves)) {
      cuts.push(opening(u, 2.08, 1.45, 2.76), opening(u, 6.34, 1.45, 3.23));
    }
    facing(f, eave, cuts, i === 0 ? 'stone' : 'cladding');
    for (const c of cuts) sash(f, c, { casing: i === 0 });
    band(f, 'base', 0, 0.75, 0.20);
    band(f, 'shade', 5.62, 0.18, 0.18);
    cornice(f, eave, 0.42);
  }
  hip(P, 35, -41.0, eave, 58.35, 14.67, 3.45, 51.45, 0.12, 'joint');
  P.prism('cladding', [southAnnex], 0, 3.06);
  P.prism('frame', [southAnnex], 3.06, 0.21);
}

const crown = new THREE.IcosahedronGeometry(1, 0);

function courtyard(P) {
  const terrace = [[5.63, -20.76], [30.69, -20.71], [32.64, 21.36], [5.63, 21.36],
    [5.61, 10.00], [10.27, 10.00], [10.27, -10.90], [5.63, -10.90], [5.63, -20.76]];
  const pools = [rect(7.76, 11.6, -19.2, -14.9), rect(20.20, 26.18, -19.2, -14.9)];
  P.prism('shade', [terrace, ...pools], 0, 0.55);
  for (const [x, y, w, d] of [[9.68, -17.05, 3.80, 4.25], [23.19, -17.05, 5.92, 4.25]]) {
    P.box('roofGlass', x, y, 0.31, w, d, 0.045);
    for (const s of SIGN) {
      P.box('base', x + s * (w / 2 + 0.07), y, 0.468, 0.20, d + 0.22, 0.10);
      P.box('base', x, y + s * (d / 2 + 0.07), 0.468, w + 0.28, 0.20, 0.10);
    }
  }
  // Непрекъснати ивици плочи, с разместени фуги и разлика между двата камъка.
  for (let j = 0; j < 31; j++) {
    const y = -20.11 + j * 1.32;
    const west = y > -11.55 && y < 10.63 ? 10.46 : 5.81;
    const east = 30.43 + (y + 20) * 0.043;
    for (let x = west - (j % 2) * 0.65, i = 0; x < east - 0.15; x += 2.02, i++) {
      const a = Math.max(x, west), b = Math.min(east, x + 1.98);
      if (y + 0.64 > -19.32 && y - 0.64 < -14.79
        && ((a < 11.72 && b > 7.62) || (a < 26.28 && b > 20.07))) continue;
      const mat = (i * 7 + j * 3) % 11 < 2 ? 'base' : 'stone';
      P.at(mat, tile, (a + b) / 2, y, 0.568, [b - a, 1.27, 1]);
    }
  }
  // Горно ниво към стъклената зала и стъпала по цялата му ширина.
  P.box('cladding', 18.93, 18.59, 0.56, 26.49, 5.64, 0.46);
  for (let i = 0; i < 3; i++) {
    P.box('base', 18.99, 14.86 + i * 0.367, 0.56, 26.13, 0.377, 0.115 * (i + 1));
  }
  for (const [x, y, w, d, z] of [[17.9, 18.42, 17.82, 1.91, 1.02],
    [28.58, 1.17, 2.26, 26.34, 0.57], [7.28, 12.59, 2.02, 3.99, 0.57]]) {
    P.box('base', x, y, z, w + 0.14, d + 0.14, 0.19);
    P.box('planting', x, y, z + 0.17, w, d, 0.19);
    for (const s of SIGN) {
      const along = w > d;
      P.box('leaves', x + (along ? 0 : s * 0.48), y + (along ? s * 0.48 : 0), z + 0.27,
        along ? w - 0.14 : 0.39, along ? 0.39 : d - 0.14, 0.24);
    }
  }
  for (const [i, [x, y, z]] of [...spread(10.24, 25.71, 6).map(x => [x, 18.4, 1.02]),
    ...spread(-9.85, 13.41, 5).map(y => [28.56, y, 0.57])].entries()) {
    const height = z + 2.45 + 0.23 * Math.cos(i * 5);
    P.rod('wood', [x, y, z + 0.17], [x, y, height + 0.51], 0.071);
    for (let j = 0; j < 17; j++) {
      const t = j * 2.4 + i, r = j < 7 ? 0.44 : 0.73;
      P.at(j % 3 === 0 ? 'planting' : 'leaves', crown, x + r * Math.cos(t), y + r * Math.sin(t),
        height + (j < 7 ? j * 0.178 : 0.39 + 0.64 * Math.cos(j * 3.02 + i)),
        j < 7 ? [0.67, 0.68, 0.71] : [0.37, 0.41, 0.46]);
    }
  }

  // Групи с различни силуети. Позициите и пластиките са схематични.
  P.box('edge', 16.98, 6.93, 0.57, 2.84, 1.84, 0.18);
  for (const [i, [x, y, h, direction]] of [[16.1, 6.76, 2.91, 0.4], [16.95, 7.18, 2.63, -0.4],
    [17.71, 6.81, 2.52, -0.71], [12.4, -5.76, 1.83, 0.25],
    [25.64, 11.92, 1.91, 0.85], [15.07, -12.61, 1.51, 0.9]].entries()) {
    const f = P.wall([x, y], [x + Math.cos(direction), y + Math.sin(direction)]);
    P.turned('bronze', x, y, i < 3 ? 0.75 : 0.57, 0.70, 0.79, 0.17, direction);
    figure(f, 'bronze', 0, 0, i < 3 ? 0.92 : 0.74, h, i);
  }
  const sculpture = P.wall([21.24, -4.4], [22.24, -5.1]);
  sculpture.box('base', 0, 0, 0.57, 1.43, 0.95, 0.52);
  stroke(sculpture, 'bronze', [[-0.18, 0, 1.08, 0.28], [-0.73, 0.02, 1.72, 0.23],
    [-0.67, -0.03, 2.37, 0.34], [0.16, 0.08, 3.51, 0.13], [0.64, 0, 3.82, 0.17],
    [0.76, -0.13, 3.27, 0.25], [0.19, 0, 1.57, 0.31], [-0.18, 0, 1.08, 0.28]], 10);
  const animal = P.wall([23.78, -12.62], [25.01, -12.15]);
  animal.box('base', 0, 0, 0.57, 2.07, 0.95, 0.23);
  stroke(animal, 'bronze', [[-0.95, 0, 0.90, 0.10], [-0.50, 0, 1.20, 0.42],
    [0.36, 0, 1.13, 0.31], [0.81, 0, 1.59, 0.17], [1.01, 0, 1.84, 0.22]], 9);
  for (const s of SIGN) stroke(animal, 'bronze', [[0.98, s * 0.15, 1.89, 0.066],
    [0.91, s * 0.35, 2.16, 0.021]], 6);
  // Участъкът между настилката над депата и съществуващата южна сграда остава открит.
  P.prism('planting', [[[5.77, -33.69], [30.98, -33.69], [30.98, -20.76], [5.77, -20.77], [5.77, -33.69]]], 0, 0.085);
}

export function build(footprint) {
  const P = new Parts(palette);
  historical(P);
  atrium(P);
  boulevard(P);
  south(P);
  courtyard(P);

  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  body.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  model.add(body);
  return model;
}
