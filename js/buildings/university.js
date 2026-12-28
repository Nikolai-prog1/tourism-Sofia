// Ректорат на Софийския университет „Св. Климент Охридски“.
// Планът е от кадастъра. Височините и покривните профили са оценени по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, band, bays, lathe, localPlan, outline, spread } from './kit.js?v=a4b34140';
import { capital, cartouche, festoon, stroke } from '../theatre-sculpture.js?v=a4b34140';

const AXIS = -14.7;
const DEG = Math.PI / 180;
const EAVE = 21.1;
// Средният корпус е симетричен около оста на входа. Началото е по средата между краищата на двете
// улични крила; u е навън към булеварда, v е надясно за човек пред входа. Издатината отпред
// в кадастъра е стълбището: по въздушната снимка корнизът е на около 4 м зад нея.
const FACE = 203.4;
const ORIGIN = [-20, -9.75];
const RADIUS = 40;
export const view = { bearing: 73, pitch: 61, maxZoom: 17.9 };

const palette = {
  wall: '#dfd9cf', ivory: '#f0e9da', stone: '#cfc6b6', shade: '#9e9385', base: '#b5aa9a',
  roof: '#76877e', copper: { color: '#81aea8', roughness: 0.62, metalness: 0.14 },
  seam: '#406563', patina: '#96bcb3', aged: '#71978d', glass: '#485866', sash: '#d1ccc1',
  door: '#42302a', metal: '#211f20', brass: '#b59652', reflection: '#748999',
  flagWhite: '#f0efea', flagGreen: '#337454', flagRed: '#af393b',
  granite: '#938a81', flashing: '#3a4248', skylight: '#526575',
};

const baluster = lathe([
  [0.09, 0], [0.09, 0.045], [0.055, 0.08], [0.075, 0.15], [0.072, 0.21],
  [0.038, 0.32], [0.043, 0.38], [0.075, 0.44], [0.075, 0.48],
], 7);
const polar = (centre, angle, r) => [centre[0] + r * Math.cos(angle * DEG), centre[1] + r * Math.sin(angle * DEG)];
const site = (u, v) => {
  const [c, s] = [Math.cos(FACE * DEG), Math.sin(FACE * DEG)];
  return [ORIGIN[0] + u * c - v * s, ORIGIN[1] + u * s + v * c];
};
const CENTRE = site(3.6 - RADIUS, 0);
const at = (angle, r) => polar(CENTRE, angle, r);

function tangent(P, centre, angle, radius, width) {
  const [x, y] = polar(centre, angle, radius);
  const dx = Math.sin(angle * DEG) * width / 2, dy = Math.cos(angle * DEG) * width / 2;
  return P.wall([x + dx, y - dy], [x - dx, y + dy]);
}

function curvedBand(P, material, from, to, inner, outer, z, height) {
  // Четири независими лица с остри ръбове в сечението на корниза.
  const xyz = [], idx = [], n = Math.ceil((to - from) / 2.7);
  const section = [[outer, z], [outer, z + height], [inner, z + height], [inner, z]];
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i <= n; i++) {
      const a = from + (to - from) * i / n, k = xyz.length / 3;
      for (const [radius, h] of [section[j], section[(j + 1) % 4]]) xyz.push(...at(a, radius), h);
      if (i) idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  for (const a of [from, to]) {
    const k = xyz.length / 3;
    for (const [radius, h] of section) xyz.push(...at(a, radius), h);
    const end = [k, k + 1, k + 2, k, k + 2, k + 3];
    idx.push(...(a === from ? end : end.reverse()));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  P.own(material, geo, new THREE.Matrix4());
}

function balcony(f, u, z, width) {
  f.box('stone', u, 0.55, z, width + 0.45, 1.18, 0.15);
  f.box('ivory', u, 0.57, z + 0.15, width + 0.54, 1.24, 0.12);
  railing(f, u, 1.05, z + 0.23, width, 11);
  for (const s of [-1, 1]) {
    f.box('stone', u + s * width * 0.36, 0.55, z - 0.36, 0.31, 0.78, 0.38);
    f.box('ivory', u + s * width / 2, 0.57, z + 0.26, 0.18, 1.08, 0.54);
  }
}

function railing(f, u, o, z, w, count) {
  f.box('stone', u, o, z, w + 0.1, 0.21, 0.07);
  f.box('ivory', u, o, z + 0.52, w + 0.18, 0.24, 0.10);
  for (const x of spread(u - w / 2 + 0.16, u + w / 2 - 0.16, count)) {
    f.shape('ivory', baluster, x, o, z + 0.055);
  }
}

// Равнинни лица и едно обръщане навътре. Тънките деления на дограмата
// не изискват отделна кутия за всяка летва.
function opening(u, z, w, h, arch = false, depth = 0.32) {
  const r = w / 2;
  const top = arch ? spread(0, Math.PI, 15).map(t =>
    [u + r * Math.cos(t), z + h - r + r * Math.sin(t)]) : [[u + r, z + h], [u - r, z + h]];
  return { u, z, w, h, depth, ring: [[u - r, z], [u + r, z], ...top] };
}

function surface(f, mat, ring, o, holes = []) {
  const path = pts => pts.map(([u, z]) => new THREE.Vector2(u, -z));
  const shape = new THREE.Shape(path(ring));
  shape.holes = holes.map(c => new THREE.Path(path(c.ring)));
  const face = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  f.parts.own(mat, face, f.matrix(0, o, 0));
}

function patch(f, mat, coords, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  f.parts.own(mat, g, f.matrix(0, 0, 0));
}

function wallFace(f, h, holes, mat = 'wall') {
  if (!holes.length) {
    plate(f, mat, f.length / 2, 0, 0, f.length, h);
    return;
  }
  surface(f, mat, [[0, 0], [f.length, 0], [f.length, h], [0, h]], 0, holes);
  const xyz = [], idx = [];
  for (const { ring, depth } of holes) {
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i], [u, top] = ring[(i + 1) % ring.length], k = xyz.length / 3;
      xyz.push(x, 0, z, u, 0, top, u, -depth, top, x, -depth, z);
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  }
  patch(f, 'stone', xyz, idx);
}

function joints(f, cuts, min, max, step) {
  for (let z = min; z < max; z += step) {
    let edge = 0;
    for (const { u, w, h, z: low } of cuts) {
      if (z < low - 0.07 || z > low + h + 0.10) continue;
      const end = u - w / 2 - 0.08;
      if (end > edge) plate(f, 'shade', (edge + end) / 2, 0.008, z, end - edge, 0.023);
      edge = u + w / 2 + 0.08;
    }
    if (f.length > edge) plate(f, 'shade', (edge + f.length) / 2, 0.008, z, f.length - edge, 0.023);
  }
}

// Стъпаловиден архиволт и радиални фуги над всеки висок прозорец.
function archRim(f, u, z, w, h) {
  const r = w / 2, spring = z + h - r;
  const profile = [[0, 0], [0, 0.15], [0.09, 0.21], [0.16, 0.14], [0.31, 0.14],
    [0.37, 0.27], [0.45, 0.21], [0.45, 0]];
  const xyz = [], idx = [], n = profile.length;
  for (let i = 0; i <= 20; i++) {
    const t = Math.PI * i / 20;
    for (const [d, o] of profile) xyz.push(u + (r + d) * Math.cos(t), o, spring + (r + d) * Math.sin(t));
    if (i === 20) break;
    for (let k = i * n; k < (i + 1) * n - 1; k++) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    if (i % 2 === 1) {
      const p = (a, v) => [u + (r + v) * Math.cos(a), spring + (r + v) * Math.sin(a)];
      surface(f, 'shade', [p(t, 0.01), p(t, 0.65), p(t + 0.008, 0.65), p(t + 0.008, 0.01)], 0.274);
    }
  }
  patch(f, 'ivory', xyz, idx);
  for (const s of sides) {
    f.box('stone', u + s * (r + 0.20), 0.038, z, 0.40, 0.12, h - r);
    f.box('ivory', u + s * (r + 0.082), 0.09, z, 0.16, 0.18, h - r);
    f.box('ivory', u + s * (r + 0.27), 0.18, spring - 0.16, 0.57, 0.39, 0.21);
  }
  f.panel('stone', [[u - 0.19, z + h - 0.1], [u + 0.19, z + h - 0.1],
    [u + 0.30, z + h + 0.71], [u - 0.30, z + h + 0.71]], 0.03, 0.36);
  f.box('ivory', u, 0.32, z + h + 0.61, 0.63, 0.22, 0.14);
}

function tallWindow(f, cut) {
  const { u, z, w, h, depth } = cut;
  const r = w / 2, spring = z + h - r, o = -depth + 0.03;
  surface(f, 'metal', cut.ring, o);
  surface(f, 'glass', opening(u, z + 0.09, w - 0.22, h - 0.20, true).ring, o + 0.02);
  const inner = r - 0.11, panel = (h - r) / 3;
  for (const i of [0, 1, 2]) {
    const y = z + i * panel;
    if (i === 2) plate(f, 'reflection', u, o + 0.04, y, w - 0.22, panel);
    for (const t of [0.25, 0.50, 0.75]) plate(f, 'metal', u, o + 0.07, y + t * panel, w - 0.21, 0.029);
    plate(f, 'metal', u, o + 0.08, y + panel - 0.09, w, 0.17);
  }
  for (let i = -5; i <= 5; i++) {
    plate(f, 'metal', u + i * inner / 6, o + 0.086, z + 0.07, i % 2 ? 0.03 : 0.104, h - r - 0.07);
  }
  for (const t of spread(0, Math.PI, 8)) {
    stroke(f, 'metal', [inner * 0.45, inner].map(d =>
      [u + d * Math.cos(t), o + 0.092, spring + d * Math.sin(t), 0.05]), 4);
  }
  for (const rad of [inner * 0.45, inner * 0.87]) {
    stroke(f, 'metal', spread(0, Math.PI, 15).map(t =>
      [u + rad * Math.cos(t), o + 0.094, spring + rad * Math.sin(t), 0.052]), 5);
  }
  plate(f, 'metal', u, o + 0.09, spring, 0.098, inner * 0.46);
  archRim(f, u, z, w, h);
}

function scroll(f, u, o, z, r, sign) {
  const coil = spread(0, 2.45 * Math.PI, 23).map(t => {
    const d = (1 - 0.11 * t) * r;
    return [u + sign * d * Math.sin(t), o + 0.014 * t, z + d * Math.cos(t), r * 0.15];
  });
  stroke(f, 'ivory', coil, 6);
  f.shape('stone', bead, u, o + 0.04, z, [r * 0.94, r * 0.28, r * 0.94]);
}

function relief(f, u, z) {
  f.box('stone', u, 0.058, z, 3.04, 0.15, 2.36);
  f.shape('shade', lens, u, 0.162, z + 1.05, [1.32, 1, 0.93]);
  cartouche(f, u, 0.40, z + 1.03, 0.87);
  f.shape('ivory', oval, u, 0.64, z + 1, [0.41, 0.54, 0.66]);
  for (const s of sides) {
    scroll(f, u + s * 0.29, 0.72, z + 1.92, 0.26, s);
    scroll(f, u + s * 1.22, 0.52, z + 1.37, 0.22, s);
    festoon(f, 'ivory', u + s * 0.93, 0.41, z + 1.28, 1.03, 0.46, 0.11);
    stroke(f, 'stone', [[u + s * 1.30, 0.36, z + 1.43, 0.14],
      [u + s * 1.49, 0.38, z + 0.67, 0.12], [u + s * 1.36, 0.40, z + 0.24, 0.037]], 6, 3);
    f.box('stone', u + s * 1.43, 0.41, z + 1.74, 0.33, 0.75, 0.57);
    f.box('ivory', u + s * 1.43, 0.46, z + 1.93, 0.45, 0.86, 0.32);
  }
  f.shape('ivory', bead, u, 0.63, z + 0.16, [0.24, 0.21, 0.23]);
}

function portal(f, cut) {
  const { u, z, w, h } = cut;
  plate(f, 'door', u, -0.75, z, w, h);
  for (const s of sides) {
    const a = u + s * (w / 2 + 0.19);
    f.box('ivory', a, 0.09, z, 0.38, 0.21, h + 0.27);
    f.box('stone', a - s * 0.14, 0.158, z, 0.07, 0.19, h);
    for (const level of spread(z + 0.18, z + h - 0.08, 26)) {
      plate(f, 'shade', a, 0.20, level, 0.11, 0.085);
    }
    const leaf = u + s * 0.53;
    for (let i = 0; i < 3; i++) {
      const bottom = z + 0.18 + i * 1.04;
      f.box('metal', leaf, -0.69, bottom, 0.78, 0.11, 0.91);
      f.box('door', leaf, -0.617, bottom + 0.056, 0.67, 0.054, 0.78);
      f.shape('brass', bead, leaf, -0.576, bottom + 0.45, [0.061, 0.044, 0.067]);
    }
    f.box('brass', u + s * 0.12, -0.58, z + 1.16, 0.062, 0.11, 0.37);
  }
  f.box('metal', u, -0.69, z, 0.042, 0.062, 3.46);
  plate(f, 'glass', u, -0.66, z + 3.44, w - 0.15, h - 3.56);
  for (const a of spread(u - 0.9, u + 0.9, 9)) plate(f, 'metal', a, -0.59, z + 3.41, 0.046, h - 3.46);
  for (const level of spread(z + 3.41, z + h - 0.06, 4)) plate(f, 'metal', u, -0.58, level, w, 0.054);
  f.box('ivory', u, 0.15, z + h, w + 0.82, 0.37, 0.24);
  f.box('stone', u, 0.18, z + h + 0.23, w + 1.02, 0.47, 0.13);
  relief(f, u, 6.76);
}

const shaft = lathe([[0.97, 0], [0.98, 0.14], [0.89, 0.21], [0.92, 0.31], [0.81, 0.46],
  [0.78, 0.57], [0.68, 11.46], [0.74, 11.50], [0.75, 11.61], [0.82, 11.88]], 24);
const jointRing = lathe([[0.99, 0], [0.99, 0.019]], 24);

function pedestal(f, u, width) {
  f.box('stone', u, 0.42, 0.01, width - 0.09, 2.32, 6.12);
  for (let i = 0; i < 6; i++) {
    f.box('wall', u, 1.34, 1.95 + i * 0.641, width, 0.89, 0.586);
  }
  for (const [mat, z, w, h] of [['granite', 0, 0.12, 1.73], ['base', 1.73, 0.19, 0.22],
    ['stone', 5.79, 0.14, 0.16], ['ivory', 5.95, 0.25, 0.24], ['flashing', 6.19, 0.27, 0.052]]) {
    f.box(mat, u, 0.68, z, width + w, 2.16 + w, h);
  }
}

function entranceColumn(f, u) {
  f.shape('ivory', shaft, u, 0.91, 6.23);
  for (const t of spread(0.08, 0.96, 11)) {
    const r = 0.79 - 0.10 * t;
    f.shape('stone', jointRing, u, 0.91, 6.8 + 10.88 * t, [r, r, 1]);
  }
  f.box('stone', u, 0.92, 18.06, 1.41, 1.32, 0.42);
  f.box('ivory', u, 0.94, 18.46, 1.89, 1.75, 0.26);
  for (const s of sides) {
    scroll(f, u + s * 0.60, 1.71, 18.22, 0.351, s);
    for (const dx of [0.16, 0.36]) {
      f.shape('ivory', bead, u + s * dx, 1.53, 17.99, [0.115, 0.14, 0.247]);
    }
  }
  f.shape('ivory', bead, u, 1.62, 18.39, [0.146, 0.16, 0.28]);
}

function entrance(P) {
  const half = 23.4, from = FACE - half, to = FACE + half, r = RADIUS - 1.12;
  // Трите отвора стъпват върху допирателни към дъгата. Каменните
  // сектори между тях носят двете единични и двете двойки колони.
  const plain = (a, b) => {
    const f = P.wall(a, b);
    wallFace(f, 23.65, []);
    joints(f, [], 2.07, 18.56, 0.59);
  };
  let start = at(from, r);
  plain(site(-1.9, -16.7), start);
  for (const offset of [-10.8, 0, 10.8]) {
    const f = tangent(P, CENTRE, FACE + offset, r, 5.15);
    const u = f.length / 2;
    const door = opening(u, 1.62, 2.28, 4.81, false, 0.78);
    const light = opening(u, 10.02, 3.32, 7.01, true, 0.59);
    plain(start, f.origin);
    wallFace(f, 23.65, [door, light]);
    joints(f, [door, light], 1.86, 18.57, 0.59);
    portal(f, door);
    balcony(f, u, 9.02, 3.86);
    tallWindow(f, light);
    start = f.point(f.length, 0);
  }
  plain(start, at(to, r));
  plain(at(to, r), site(-1.9, 16.7));
  // Стълбите са между двата паметника и стигат до кадастралната издатина.
  for (let i = 0; i < 10; i++) {
    const depth = RADIUS + 6 - i * 0.37, wide = 14.5;
    curvedBand(P, 'granite', FACE - wide, FACE + wide, RADIUS - 2, depth, i * 0.162, 0.162);
    curvedBand(P, 'base', FACE - wide, FACE + wide, depth - 0.13, depth + 0.02,
      i * 0.162 + 0.12, 0.041);
  }
  curvedBand(P, 'granite', FACE - 22, FACE + 22, RADIUS - 2, RADIUS + 2.3, 0, 1.6);
  for (const [material, z, height, outer] of [
    ['stone', 18.71, 0.22, 0.96], ['ivory', 18.93, 0.27, 1.38],
    ['wall', 19.2, 1.11, 1.04], ['ivory', 20.31, 0.19, 1.36],
    ['shade', 20.50, 0.52, 1.33], ['ivory', 21.02, 0.19, 1.84],
    ['stone', 21.21, 0.22, 1.66], ['ivory', 21.43, 0.24, 1.97],
    ['wall', 21.67, 1.23, 1.03], ['stone', 22.9, 0.14, 1.24],
    ['flashing', 23.04, 0.67, 1.15], ['flashing', 23.71, 0.16, 1.34],
  ]) curvedBand(P, material, from, to, RADIUS - 3.61, RADIUS + outer, z, height);
  curvedBand(P, 'roof', from, to, RADIUS - 12, RADIUS + 1.15, 23.87, 0.084);
  for (const a of spread(from, to, 41)) {
    const [x, y] = at(a, RADIUS + 1.04), [u, v] = at(a, RADIUS - 8.6);
    P.rod('flashing', [x, y, 23.96], [u, v, 23.96], 0.046);
  }
  for (const a of spread(from + 1, to - 1, 13)) {
    const f = tangent(P, CENTRE, a, RADIUS + 1.03, 0.39);
    f.box('ivory', 0.18, 0.09, 21.68, 0.42, 0.22, 1.25);
    f.box('roof', 0.18, 0.09, 23.05, 0.17, 0.18, 0.66);
  }
  for (const a of spread(from, to, 42)) {
    const f = tangent(P, CENTRE, a, RADIUS + 1.38, 0.34);
    f.box('ivory', 0.17, 0.08, 20.59, 0.31, 0.59, 0.44);
    f.box('stone', 0.17, 0.19, 20.61, 0.21, 0.47, 0.18);
  }
  for (const [offset, width] of [[-17.65, 4.7], [-5.9, 3.1], [5.9, 3.1], [17.65, 4.7]]) {
    pedestal(tangent(P, CENTRE, FACE + offset, RADIUS - 0.65, 2), 1, width);
  }
  for (const offset of [-19.25, -16.05, -5.9, 5.9, 16.05, 19.25]) {
    entranceColumn(tangent(P, CENTRE, FACE + offset, RADIUS - 0.65, 2), 1);
  }
}

const oval = new THREE.TorusGeometry(1, 0.115, 6, 20).rotateX(Math.PI / 2);
const lens = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const bead = new THREE.SphereGeometry(1, 7, 5);
const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
const plate = (f, mat, u, o, z, w, h) => f.shape(mat, plane, u, o, z + h / 2, [w, 1, h]);
const sides = [-1, 1];

// Овалният прозорец има дълбока обшивка, две рамки и извита козирка.
// Локалният размер е радиусът по хоризонтала.
function dormer(f, u, bottom, size) {
  const z = bottom + 1.52 * size;
  f.arch('seam', u, bottom - 0.28 * size, size * 2.38, size * 3.28, -1.72 * size, 1.79 * size);
  f.shape('metal', lens, u, 0.10 * size, z, [size, 1, 1.30 * size]);
  f.shape('glass', lens, u, 0.13 * size, z, [size * 0.87, 1, size * 1.16]);
  f.shape('patina', oval, u, 0.14 * size, z, [size, size, size * 1.29]);
  f.shape('seam', oval, u, 0.17 * size, z, [size * 0.85, size, size * 1.14]);
  for (const i of [-1, 0, 1]) {
    const h = size * (i ? 1.94 : 2.28);
    plate(f, 'metal', u + i * size * 0.40, size * 0.18, z - h / 2, size * 0.079, h);
  }
  for (const s of sides) {
    plate(f, 'metal', u, size * 0.19, z + s * 0.39 * size, size * 1.68, 0.106 * size);
    f.box('copper', u + s * size * 0.99, 0.08 * size, bottom, 0.55 * size, 0.42 * size, 0.48 * size);
    f.shape('patina', bead, u + s * 1.1 * size, 0.27 * size, z + 0.55 * size, size * 0.16);
  }
  stroke(f, 'patina', spread(0.13, Math.PI - 0.13, 11).map(t =>
    [u + size * Math.cos(t) * 1.17, 0.27 * size, z + size * (0.32 + Math.sin(t) * 1.26), size * 0.10]), 5);
  f.box('patina', u, 0.25 * size, z + size * 1.33, size * 0.37, size * 0.35, size * 0.43);
  f.shape('copper', bead, u, size * 0.22, bottom + size * 0.14, size * 0.21);
}

const CYLINDER = [[0, 0], [1, 0], [1, 1], [0, 1]];

function centralRoof(P) {
  // Дългата ос на покрива е напречно на залата. Горният венец е изнесен
  // над барабана, а металните платна се стесняват към него.
  const centre = site(-8, 0), angle = (FACE - 180) * DEG;
  const [x, y] = centre, rx = 9.3, ry = 15.7, z = 24.62;
  const point = (a, r) => {
    const u = rx * r * Math.cos(a), v = ry * r * Math.sin(a);
    return [x + u * Math.cos(angle) - v * Math.sin(angle), y + u * Math.sin(angle) + v * Math.cos(angle)];
  };
  const frame = (a, r) => {
    const [u, v] = point(a, r);
    const t = Math.atan2(Math.sin(a) / ry, Math.cos(a) / rx) + angle;
    return tangent(P, [u, v], t / DEG, 0, 2);
  };
  const disk = (mat, level, r, h) => {
    const geo = lathe(CYLINDER, 80).scale(r * rx, r * ry, h).rotateZ(angle);
    P.own(mat, geo, new THREE.Matrix4().makeTranslation(x, y, level));
  };
  disk('roof', EAVE + 0.11, 0.995, z - EAVE - 0.1);
  disk('flashing', z, 1.017, 0.32);
  const course = [[1, 0.28], [0.994, 1.20], [0.972, 2.53], [0.927, 3.86],
    [0.864, 5.08], [0.806, 5.92], [0.775, 6.37]];
  const panels = 88;
  const world = P.wall([0, 0], [1, 0]);
  for (let i = 0; i < panels; i++) {
    const a = i * 2 * Math.PI / panels, b = (i + 1) * 2 * Math.PI / panels;
    const pos = [], idx = [];
    for (const [r, h] of course) {
      const k = pos.length / 3;
      pos.push(...point(a, r), z + h, ...point(b, r), z + h);
      if (k) idx.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    const panel = new THREE.BufferGeometry();
    panel.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    panel.setIndex(idx);
    panel.computeVertexNormals();
    P.own(i % 11 === 1 || i % 7 === 5 ? 'patina' : i % 9 === 6 ? 'aged' : 'copper', panel, new THREE.Matrix4());
    stroke(world, 'seam', course.map(([r, h]) => {
      const [u, v] = point(a, r + 0.001);
      return [u, -v, z + h, i % 11 === 0 ? 0.088 : 0.038];
    }), 4);
  }
  for (const [mat, h, r, depth] of [
    ['seam', 6.25, 0.801, 0.28], ['patina', 6.53, 0.814, 0.18], ['aged', 6.71, 0.784, 0.76],
    ['seam', 7.47, 0.82, 0.19], ['patina', 7.66, 0.828, 0.16], ['roof', 7.82, 0.782, 0.09],
  ]) disk(mat, z + h, r, depth);
  for (let i = 0; i < 24; i++) {
    const f = frame(i * Math.PI / 12, 0.79);
    f.box('patina', 1, 0, z + 6.62, 0.51, 0.62, 0.91);
    f.box('seam', 1, 0.19, z + 7.25, 0.65, 0.48, 0.16);
  }
  for (const a of [-26, 0, 26, 80, 128, 180, 232, 280]) {
    dormer(frame(Math.PI + a * DEG, 0.976), 1, z + 1.78, 1.19);
  }
  for (const i of spread(-0.88, 0.88, 19)) {
    const len = Math.sqrt(1 - i * i) * 1.56;
    P.turned('flashing', x + i * 0.78 * rx * Math.cos(angle), y + i * 0.78 * rx * Math.sin(angle),
      z + 7.91, 0.057, ry * len, 0.055, angle);
  }
  P.turned('seam', x, y, z + 7.91, 2.44, 2.67, 0.31, angle);
  P.rod('metal', [x, y, 32.52], [x, y, 37.35], 0.057);
  for (const s of sides) {
    const [a, b] = point(s * Math.PI / 2, 0.71);
    P.rod('metal', [a, b, 32.44], [a, b, 36.88], 0.033);
  }
  const flag = P.wall([x, y], [x + 0.9, y - 3.1]);
  const wave = spread(0, flag.length, 13).map(u => [u, 0.23 * Math.sin(u * 3.06), -0.22 * u]);
  ['flagRed', 'flagGreen', 'flagWhite'].forEach((mat, i) => {
    const level = 35.46 + i * 0.56;
    for (let j = 1; j < wave.length; j++) {
      const [[a, da, za], [b, db, zb]] = wave.slice(j - 1, j + 1), w = Math.hypot(b - a, db - da);
      flag.wall(a, da, b, db).panel(mat, [[0, level + za], [w, level + zb],
        [w, level + zb + 0.56], [0, level + za + 0.56]], -0.009, 0.018);
    }
  });
}

function shoulder(P, a, b, [x, y]) {
  // Двата ниски медни покрива до главния купол са четирискатни и с плоско теме.
  const f = P.wall(a, b);
  const u = f.length / 2;
  const high = opening(u, 10.02, 2.44, 6.56, true, 0.43);
  const low = opening(u, 2.61, 1.64, 2.55);
  const middle = opening(u, 6.42, 1.82, 2.41);
  wallFace(f, 22.88, [low, middle, high]);
  joints(f, [low, middle, high], 1.27, 18.42, 0.55);
  for (const [mat, z, depth, h] of [
    ['granite', 0, 0.22, 1.15], ['ivory', 5.59, 0.59, 0.30], ['shade', 18.56, 0.43, 0.34],
    ['ivory', 18.90, 0.66, 0.48], ['stone', 20.48, 0.42, 0.21], ['ivory', 21.05, 0.82, 0.40],
    ['stone', 21.45, 0.46, 1.14], ['flashing', 22.59, 0.66, 0.31],
  ]) band(f, mat, z, h, depth);
  for (const k of bays(f.length, 0.72, 0.24)) f.box('stone', k, 0.35, 20.72, 0.32, 0.55, 0.33);
  for (const s of sides) {
    const d = u + s * (u - 0.36);
    f.box('stone', d, 0.066, 1.17, 0.68, 0.19, 17.39);
    for (let i = 0; i < 30; i++) f.box('wall', d, 0.165, 1.18 + i * 0.58, 0.65, 0.18, 0.548);
  }
  for (const cut of [low, middle]) {
    const { z, w, h } = cut;
    plate(f, 'glass', u, -0.27, z, w, h);
    for (let d = -2; d <= 2; d++) plate(f, 'metal', u + d * 0.27, -0.14, z, 0.067, h);
    plate(f, 'metal', u, -0.13, z + h * 0.72, w, 0.09);
    f.box('ivory', u, 0.13, z - 0.13, w + 0.55, 0.49, 0.14);
  }
  balcony(f, u, 9.10, 3.13);
  tallWindow(f, high);
  const turn = Math.atan2(f.t[1], f.t[0]);
  const block = f.point(u, -5.2);
  P.turned('stone', ...block, EAVE, f.length, 10.3, 1.77, turn);
  P.turned('flashing', ...block, 22.87, f.length + 0.4, 10.9, 0.3, turn);
  P.hip('copper', x, y, 23.17, 8, 8, 3.15, 6.1, 6.1, turn);
  P.turned('seam', x, y, 26.32, 6.38, 6.38, 0.24, turn);
  P.turned('aged', x, y, 26.56, 6.2, 6.2, 0.76, turn);
  P.turned('patina', x, y, 27.32, 6.64, 6.64, 0.21, turn);
  P.hip('seam', x, y, 27.53, 6.48, 6.48, 0.59, 0.45, 0.41, turn);
  for (const d of [-2.57, 0, 2.57]) {
    const [a, b] = [x + 2.95 * f.n[0] + d * f.t[0], y + 2.95 * f.n[1] + d * f.t[1]];
    P.turned('patina', a, b, 26.56, 0.42, 0.43, 0.77, turn);
  }
  for (const sign of [-1, 1]) {
    for (const u of spread(-3.9, 3.9, 18)) {
      const point = (a, b, z) => [x + a * f.t[0] + b * f.n[0], y + a * f.t[1] + b * f.n[1], z];
      P.rod('seam', point(u, sign * 4, 23.21), point(u * 0.76, sign * 3.05, 26.33), 0.025);
    }
  }
  const front = tangent(P, [x, y], Math.atan2(f.n[1], f.n[0]) / DEG, 3.65, 2);
  dormer(front, 1, 23.68, 0.74);
}

function corner(P, f, x, y, radius, direction) {
  const u = f.length / 2;
  f.box('wall', u, -0.75, 0, f.length, 1.56, 20.25);
  band(f, 'granite', 0, 1.36, 0.39);
  for (const [z, h, out] of [[1.36, 0.17, 0.54], [5.50, 0.37, 0.61], [19.10, 0.31, 0.96],
    [19.41, 0.18, 1.21], [19.59, 0.44, 1.05], [20.03, 0.31, 1.35]]) band(f, 'stone', z, h, out);
  const front = f.wall(0, 0.68, f.length, 0.68);
  for (const s of sides) {
    for (const d of [3.19, 4.65]) {
      const a = u + s * d;
      f.box('base', a, 0.34, 1.53, 1.32, 1.15, 4.38);
      for (let j = 0; j < 7; j++) f.box('wall', a, 0.61, 1.56 + j * 0.55, 1.31, 0.84, 0.51);
      f.box('ivory', a, 0.53, 5.62, 1.51, 1.45, 0.34);
      f.column('stone', a, 0.78, 5.96, 0.67, 0.32);
      f.column('ivory', a, 0.78, 6.28, 0.545, 12.06, 'fluted');
      capital(f, a, 1.17, 18.59, 1.18);
      f.box('ivory', a, 0.69, 18.82, 1.36, 1.46, 0.29);
    }
    const a = u + s * 5.74;
    f.box('stone', a, 0.04, 5.95, 0.36, 0.19, 13.13);
  }
  tallWindow(front, opening(u, 6.82, 4.03, 11.16, true, 0.47));
  balcony(front, u, 5.87, 4.62);
  f.arch('metal', u, 0.16, 2.88, 4.88, 0.038, 0.13);
  f.arch('glass', u, 0.32, 2.55, 4.54, 0.18, 0.09);
  f.archFrame('ivory', u, 0.16, 2.88, 4.88, 0.24, 0.12, 0.43);
  f.box('door', u, 0.29, 0.14, 2.70, 0.13, 3.46);
  for (const s of sides) {
    for (const h of [0.42, 1.44, 2.46]) plate(f, 'metal', u + s * 0.63, 0.37, h, 0.92, 0.77);
    f.box('brass', u + s * 0.13, 0.38, 1.22, 0.05, 0.09, 0.34);
  }
  f.box('stone', u, 0.38, 0, 3.42, 1.59, 0.17);
  f.gable('flashing', u, 20.34, 12.51, 3.27, -2.31, 3.44);
  f.gable('ivory', u, 20.34, 12.37, 3.14, 0.18, 1.24);
  f.gable('stone', u, 20.56, 10.37, 2.37, 1.43, 0.09);
  f.gable('wall', u, 20.75, 8.44, 1.84, 1.53, 0.09);
  cartouche(f, u, 1.64, 21.59, 0.63);
  for (const s of sides) festoon(f, 'ivory', u + s * 1.66, 1.63, 21.48, 1.96, 0.34, 0.099);
  cornerRoof(P, x, y, radius, direction);
}

function cornerRoof(P, x, y, radius, direction) {
  const angle = direction * DEG, turn = angle - Math.PI / 2;
  const rim = radius * 0.44, z = EAVE + 0.67, height = 6.38;
  const profile = [[1, 0], [1, 0.14], [0.958, 0.36], [0.852, 0.59], [0.718, 0.80], [0.49, 1]];
  const zRoof = (h) => z + h * height;
  const sections = 56;
  const planPoint = (a, r) => {
    const power = (n) => Math.sign(n) * Math.abs(n) ** 0.70;
    const u = radius * r * power(Math.cos(a)), v = radius * r * 0.875 * power(Math.sin(a));
    return [x + Math.cos(turn) * u - Math.sin(turn) * v, y + Math.sin(turn) * u + Math.cos(turn) * v];
  };
  P.turned('flashing', x, y, EAVE + 0.05, radius * 2.05, radius * 1.82, 0.64, turn);
  const vertices = [], indices = [];
  for (const [r, h] of profile) {
    for (let i = 0; i < sections; i++) vertices.push(...planPoint(i * 2 * Math.PI / sections, r), zRoof(h));
  }
  for (let row = 1; row < profile.length; row++) {
    for (let i = 0; i < sections; i++) {
      const a = (row - 1) * sections + i, b = (row - 1) * sections + (i + 1) % sections;
      indices.push(a, b, a + sections, b, b + sections, a + sections);
    }
  }
  const copper = new THREE.BufferGeometry();
  copper.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  copper.setIndex(indices);
  copper.computeVertexNormals();
  P.own('copper', copper, new THREE.Matrix4());
  const capZ = z + height;
  P.turned('seam', x, y, capZ, rim * 2.44, rim * 2.14, 0.25, turn);
  P.turned('copper', x, y, capZ + 0.25, rim * 2.52, rim * 2.22, 0.18, turn);
  const world = P.wall([0, 0], [1, 0]);
  // В рамката +o сочи на юг, затова координатите Y на фалцовете сменят знак.
  for (let i = 0; i < sections; i += 2) {
    stroke(world, 'seam', profile.map(([r, h]) => {
      const [u, v] = planPoint(i * 2 * Math.PI / sections, r + 0.003);
      return [u, -v, zRoof(h), 0.028];
    }), 4);
  }
  for (let a = 0; a < 360; a += 90) {
    const depth = radius * (a % 180 === 0 ? 0.875 : 1);
    dormer(tangent(P, [x, y], direction + a, depth * 0.926, 2), 1, z + height * 0.31, 0.68);
  }
  P.hip('aged', x, y, capZ + 0.43, rim * 2.37, rim * 2.10, 0.89, 0.29, 0.28, turn);
  P.rod('metal', [x, y, capZ + 1.26], [x, y, capZ + 2.67], 0.039);
}

function wingBands(f, street) {
  for (const [material, z, height, out] of [
    ['granite', 0, 1.36, 0.13], ['base', 1.36, 0.17, 0.20],
    ['stone', 5.38, 0.18, 0.21], ['ivory', 5.56, 0.34, 0.37],
    ['stone', 18.59, 0.16, 0.21], ['ivory', 19.10, 0.14, 0.26],
    ['shade', 19.25, 0.38, 0.41], ['ivory', 19.63, 0.24, 0.69],
    ['stone', 19.87, 0.26, 0.53], ['ivory', 20.13, 0.22, 0.66],
  ]) band(f, material, z, height, out, -0.024, f.length + 0.024);
  if (!street) return;
  for (const u of bays(f.length, 0.79, 0.31)) f.box('stone', u, 0.37, 19.28, 0.24, 0.38, 0.36);
}

// Парапетът се чете и срещу небето. Силуетът на всеки балюстър е
// изрязан само от лицевата страна на ниския зид към ската.
const shortBaluster = new THREE.ShapeGeometry(new THREE.Shape([
  [-0.071, 0], [0.071, 0], [0.051, -0.10], [0.097, -0.21], [0.043, -0.32], [0.071, -0.52],
  [-0.071, -0.52], [-0.043, -0.32], [-0.097, -0.21], [-0.051, -0.10],
].map(([u, z]) => new THREE.Vector2(u, z)))).rotateX(-Math.PI / 2);

function ledge(f, u, step) {
  const x = u + step / 2;
  f.box('wall', x, 0.16, 20.35, 0.96, 0.53, 0.68);
  f.box('stone', x, 0.27, 20.38, 0.81, 0.35, 0.56);
  f.box('ivory', u, 0.16, 20.94, step + 0.02, 0.61, 0.16);
  f.box('flashing', u, 0.16, 21.10, step + 0.02, 0.66, 0.057);
  for (const a of spread(u - step / 2 + 0.63, x - 0.63, 8)) {
    f.shape('ivory', shortBaluster, a, 0.36, 20.35, [1.01, 1, 1.16]);
  }
  f.box('stone', x, 0.04, 5.91, 0.65, 0.16, 12.77);
  f.box('wall', x, 0.112, 6.03, 0.51, 0.14, 12.42);
  f.box('ivory', x, 0.18, 18.34, 0.76, 0.37, 0.24);
}

function glazing(f, { u, z, w, h }, street, ground) {
  const dark = ground && street, mat = dark ? 'metal' : 'sash';
  plate(f, mat, u, -0.284, z, w, h);
  plate(f, 'glass', u, -0.26, z + 0.08, w - 0.18, h - 0.16);
  plate(f, 'reflection', u, -0.24, z + h * 0.69, w - 0.18, h * 0.31 - 0.08);
  const count = dark ? 5 : 2;
  for (const x of spread(u - 0.16 * w, u + 0.16 * w, count)) {
    plate(f, mat, x, -0.19, z + 0.06, 0.071, h * 0.68);
  }
  plate(f, mat, u, -0.18, z + h * 0.68, w - 0.13, 0.097);
  if (!street) return;
  for (const s of sides) {
    plate(f, 'stone', u + s * (w / 2 + 0.092), 0.014, z, 0.18, h);
    plate(f, 'ivory', u + s * (w / 2 + 0.139), 0.019, z, 0.055, h);
  }
  f.box('flashing', u, 0.053, z - 0.10, w + 0.38, 0.32, 0.106);
  f.box('ivory', u, 0.047, z + h, w + 0.45, 0.29, 0.124);
}

function baysOnWall(f, centres, street) {
  const cuts = [];
  for (const u of centres) {
    const cap = Math.min(1.86, 2 * Math.min(u, f.length - u) - 0.19);
    if (cap < 0.76) continue;
    for (const [z, w, h] of [[2.19, 1.45, 2.53], [6.65, 1.83, 2.84], [11.02, 1.76, 2.75], [15.30, 1.67, 2.74]]) {
      const cut = opening(u, z, Math.min(cap, w), h);
      cuts.push(cut);
      glazing(f, cut, street, z < 5);
    }
    if (street) {
      plate(f, 'metal', u, 0.139, 0.26, 1.05, 0.69);
      for (let d = -2; d <= 2; d++) plate(f, 'base', u + d * 0.19, 0.16, 0.26, 0.043, 0.69);
    }
  }
  if (street) joints(f, cuts, 1.69, 5.33, 0.51);
  wallFace(f, EAVE, cuts);
}

// Прозоречните оси следват цялото крило. Началата и краищата са чупки от кадастъра.
const WING_FACADES = [
  [[-9.4, -34.3], [29.5, -67.6], 15, true],
  [[50.1, -78], [57.9, -66.7], 4, true],
  [[57.1, -63.6], [69.8, -45], 7, true],
  [[52.3, 85.1], [-12.8, 85.8], 19, true],
  [[-31.7, 65.8], [-30.6, 14.8], 15, true],
  [[38.8, -49.7], [6.6, -22.6], 12, false],
  [[-11.2, 18.5], [-12, 63], 12, false],
  [[-12, 63], [53.5, 62.5], 18, false],
  [[33.9, 0.6], [22.6, 26], 7, false],
];

function wingFacades(P, ring) {
  const nearest = ([x, y]) => ring.reduce((best, p, i) => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    return d < best.distance ? { i, distance: d } : best;
  }, { distance: Infinity }).i;
  const covered = new Set();
  for (const [start, end, count, street] of WING_FACADES) {
    const first = nearest(start), last = nearest(end);
    const walls = [];
    let length = 0;
    for (let i = first; i < last; i++) {
      const f = P.wall(ring[i], ring[i + 1]);
      covered.add(i);
      walls.push({ f, start: length });
      length += f.length;
      wingBands(f, street);
    }
    // Целият прозорец лежи в една равнина дори при чупка в кадастъра.
    // Деленето върху полилинията запазва равномерен ритъм на отворите.
    function sample(d) {
      const wall = walls.find(({ f, start }) => d <= start + f.length) ?? walls.at(-1);
      return wall.f.point(d - wall.start, 0);
    }
    const step = length / count;
    for (let i = 0; i < count; i++) {
      const f = P.wall(sample(i * step), sample((i + 1) * step));
      baysOnWall(f, [f.length / 2], street);
      if (street) ledge(f, f.length / 2, f.length);
    }
  }
  // Средният корпус има собствени стени между двата края на раменете.
  const front = nearest(site(-2.7, -24.6)), end = nearest(site(-2.7, 24.6));
  for (let i = 0; i < ring.length - 1; i++) {
    if (covered.has(i) || (i >= front && i < end)) continue;
    const f = P.wall(ring[i], ring[i + 1]);
    const [x, y] = f.point(f.length / 2, 0);
    const pavilion = (x < -32.5 && y > 67.5 && y < 82) || (x > 37 && x < 48 && y < -76)
      || (x > 75 && y > 66 && y < 81);
    if (pavilion || f.length < 0.48) {
      wallFace(f, EAVE, []);
      continue;
    }
    wingBands(f, false);
    baysOnWall(f, bays(f.length, 3.5, 1.30), false);
  }
}

function wingRoof(P, x, y, width, depth, angle, height, material = 'roof') {
  const turn = angle * DEG, ridge = width / 2 - 3.5, z = EAVE + 0.14;
  const f = P.wall([x, y], [x + Math.cos(turn), y + Math.sin(turn)]);
  P.hip(material, x, y, z, width, depth, height, 2 * ridge, 0.18, turn);
  const seamed = width - 1.8;
  for (const s of [-1, 1]) {
    for (const station of bays(seamed, 1.03, 0.35)) {
      const u = station - seamed / 2;
      const top = THREE.MathUtils.clamp(u, -ridge, ridge);
      stroke(f, 'seam', [[u, s * depth / 2, z + 0.035, 0.027], [top, s * 0.09, z + height + 0.035, 0.027]], 4);
    }
  }
  stroke(f, 'seam', [[-ridge, 0, z + height, 0.11], [ridge, 0, z + height, 0.11]], 5);
}

function roofHatch(P, x, y, z, w, d, angle, panes) {
  const t = angle * DEG, f = P.wall([x, y], [x + Math.cos(t), y + Math.sin(t)]);
  P.turned('roof', x, y, z - 1.17, w + 0.12, d + 0.14, 1.49, t);
  P.turned('flashing', x, y, z + 0.32, w + 0.29, d + 0.30, 0.06, t);
  P.hip('skylight', x, y, z + 0.37, w, d, 0.49, w - 0.28, 0.20, t);
  for (const u of spread(-w * 0.46, w * 0.46, panes + 1)) {
    stroke(f, 'flashing', [[u, -d / 2, z + 0.40, 0.037], [u, 0, z + 0.88, 0.037], [u, d / 2, z + 0.40, 0.037]], 4);
  }
  f.box('flashing', 0, 0, z + 0.86, w, 0.18, 0.065);
}

// Местна ос на средното крило, от фоайето към дъното на двора.
const hallAngle = 24 * DEG;
function hall(u, v) {
  return [-10.4 + u * Math.cos(hallAngle) - v * Math.sin(hallAngle),
    -5.9 + u * Math.sin(hallAngle) + v * Math.cos(hallAngle)];
}
const well = [[6, -13], [22, -11.9], [35, -8.7], [35, 9.1], [22, 11.6], [6, 13], [6, -13]]
  .map(([u, v]) => hall(u, v));

function auditorium(P) {
  // Светъл двор от трите страни на залата, с две напречни връзки.
  for (const f of outline(P, well, 0, true)) {
    band(f, 'stone', EAVE - 0.46, 0.46, 0.32);
    for (const u of bays(f.length, 3.04, 1.33)) {
      for (const z of [2.4, 6.61, 10.97, 15.57]) {
        plate(f, 'glass', u, 0.024, z, 1.17, 2.77);
        plate(f, 'sash', u, 0.04, z, 0.076, 2.77);
      }
    }
  }
  const main = (mat, u, v, z, w, d, h) => P.turned(mat, ...hall(u, v), z, w, d, h, hallAngle);
  main('base', 17.30, 0, 0, 21.97, 9.90, 18.6);
  for (const s of sides) {
    main('stone', 19.8, 8.44 * s, 0, 4.12, 8.19, 16.97);
    P.hip('copper', ...hall(19.8, 8.44 * s), 16.97, 4.62, 8.55, 1.39, 0.12, 6.73, hallAngle);
    const f = P.wall(hall(17.2 + s * 10.1, s * 5), hall(17.2 - s * 10.1, s * 5));
    for (const u of spread(1.47, 18.73, 7)) {
      plate(f, 'glass', u, 0.01, 7.66, 1.48, 7.64);
      f.box('stone', u, 0.05, 15.27, 1.76, 0.26, 0.24);
    }
  }
  main('flashing', 17.1, 0, 18.57, 22.97, 10.54, 0.54);
  // Извита обшивка и надлъжно остъкляване над аулата.
  const end = P.wall(hall(28.53, -5.3), hall(28.53, 5.3));
  end.segment('roof', 5.3, 19.08, 10.58, 2.83, 2.71, -22.8, 22.83);
  for (const u of spread(7.1, 28.56, 20)) {
    const f = P.wall(hall(u, -5.3), hall(u, 5.3));
    stroke(f, 'flashing', spread(-1.06, 1.06, 11).map(t =>
      [5.3 + 6.08 * Math.sin(t), 0.06, 15.86 + 6.08 * Math.cos(t), 0.052]), 4);
  }
  roofHatch(P, ...hall(17.74, 0), 21.46, 18.83, 3.94, 24, 18);
  for (const s of sides) {
    const a = hall(6, s * 17.14), b = hall(40.0, s * 12.22);
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    wingRoof(P, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 35, 7.76, angle / DEG, 2.18, 'copper');
  }
  wingRoof(P, ...hall(39.2, 0), 26.19, 8.24, 114, 2.19, 'copper');
}

// Скатовете се огъват с кривата на двете улични фасади. По билото
// на всяко крило минава остъклена ивица.
function curvedRoof(P, stations) {
  const pos = [], indices = [];
  for (const [ax, ay, bx, by] of stations) {
    const i = pos.length / 3;
    pos.push(ax, ay, EAVE + 0.14, (ax + bx) / 2, (ay + by) / 2, EAVE + 3.36, bx, by, EAVE + 0.14);
    if (i) for (const a of [i, i + 1]) indices.push(a - 3, a, a - 2, a - 2, a, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  P.own('roof', geo, new THREE.Matrix4());
  // Челата затварят скатовете при връзките с по-високите павилиони.
  for (const [i, direction] of [[0, 1], [stations.length - 1, -1]]) {
    const [a, b, x, y] = stations[i];
    const f = direction === 1 ? P.wall([x, y], [a, b]) : P.wall([a, b], [x, y]);
    f.gable('roof', f.length / 2, EAVE + 0.12, f.length, 3.26, -0.11, 0.13);
  }
  const world = P.wall([0, 0], [1, 0]);
  for (let i = 1; i < stations.length; i++) {
    const [a, b, c, d] = stations[i - 1], [x, y, u, v] = stations[i];
    const count = Math.max(2, Math.round(Math.hypot(x - a, y - b) / 1.23));
    for (let j = 0; j < count; j++) {
      const t = j / count, ax = a + t * (x - a), ay = b + t * (y - b);
      const bx = c + t * (u - c), by = d + t * (v - d);
      stroke(world, 'seam', [[ax, -ay, EAVE + 0.17, 0.035],
        [(ax + bx) / 2, -(ay + by) / 2, EAVE + 3.40, 0.039], [bx, -by, EAVE + 0.17, 0.035]], 4);
    }
    const mid = [(a + c) / 2, (b + d) / 2], tip = [(x + u) / 2, (y + v) / 2];
    roofHatch(P, (mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2,
      EAVE + 3.02, Math.hypot(tip[0] - mid[0], tip[1] - mid[1]), 6.56,
      Math.atan2(tip[1] - mid[1], tip[0] - mid[0]) / DEG, count);
  }
}

// Кадастърът отпред следва стълбището. Покривната плоча стига само до стената.
function withoutSteps(ring) {
  const near = ([x, y]) => ring.reduce((best, p, i) =>
    (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(ring[best][0] - x, ring[best][1] - y) ? i : best), 0);
  const wall = spread(-23, 23, 13).map(a => at(FACE + a, RADIUS - 1.2));
  return [...ring.slice(0, near(site(-2.7, -24.6)) + 1), site(-1.9, -16.7), ...wall,
    site(-1.9, 16.7), ...ring.slice(near(site(-2.7, 24.6)))];
}

function wings(P, [ring, ...holes]) {
  const plan = [withoutSteps(ring), ...holes];
  plan.push(well);
  for (const f of outline(P, well, 0, true)) wallFace(f, EAVE, []);
  P.prism('roof', plan, EAVE, 0.14);
  wingFacades(P, ring);
  curvedRoof(P, [[-9.08, -33.01, 6.43, -22.73], [-2.57, -41.46, 12.68, -29.36],
    [5.82, -49.45, 19.68, -35.35], [16.88, -57.44, 27.77, -41.46],
    [32.1, -67.7, 40.1, -51.71]]);
  curvedRoof(P, [[-31.26, 67, -12.56, 67], [-31.74, 35, -12.41, 35],
    [-31.43, 26, -12.46, 26], [-30.30, 16, -11.93, 18.43]]);
  wingRoof(P, 52.4, -54.4, 44, 16.98, 55, 3.24);
  wingRoof(P, 20.3, 73.75, 82, 21.64, -0.5, 3.07);
  wingRoof(P, 63.2, 73.2, 22, 16.8, 90, 2.15);
  auditorium(P);
  roofHatch(P, 54.5, -46.65, 22.50, 6.9, 2.5, 55, 6);
  for (const x of spread(-10.40, 50.93, 13)) {
    const y = 73.87 - 0.009 * x;
    P.box('stone', x, y, 23.64, 0.76, 0.88, 1.16);
    P.box('flashing', x, y, 24.79, 0.98, 1.04, 0.13);
  }
  corner(P, P.wall([-33.94, 81.15], [-34.02, 67.95]), -23.8, 76.0, 7.63, 180);
  corner(P, P.wall([29.68, -71.12], [40.91, -78.88]), 42.12, -66.52, 7.08, -124.65);
  corner(P, P.wall([76.35, 67.85], [76.40, 80.35]), 65.5, 74.4, 7.61, 0);
}

function inscription(group) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 57px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#37332a';
  ctx.letterSpacing = '6px';
  ctx.fillText('СОФИЙСКИ УНИВЕРСИТЕТ · СВ. КЛИМЕНТ ОХРИДСКИ ·', 1024, 49, 2000);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // Текстът следва каменния фриз по дъга, с непрекъснато разстояние между буквите.
  const geometry = new THREE.PlaneGeometry(1, 0.99, 40, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = at(FACE + position.getX(i) * 34, RADIUS + 1.061);
    position.setXYZ(i, x, y, 19.77 + position.getY(i));
  }
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry,
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })));
}

export function build(footprint) {
  const P = new Parts(palette);
  wings(P, localPlan(footprint, AXIS));
  shoulder(P, site(-2.75, -25.1), site(-1.6, -16.6), site(-8.7, -20));
  shoulder(P, site(-1.6, 16.6), site(-2.75, 25.1), site(-8.7, 20));
  entrance(P);
  centralRoof(P);
  const body = P.build({ indexed: true });
  if (typeof document !== 'undefined') inscription(body);
  const group = new THREE.Group();
  body.rotation.z = AXIS * DEG;
  group.add(body);
  return group;
}
