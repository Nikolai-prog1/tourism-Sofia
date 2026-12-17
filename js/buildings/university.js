// Ректорат на Софийския университет „Св. Климент Охридски“.
// Планът е от кадастъра. Височините и покривните профили са оценени по снимки.
import * as THREE from 'three';
import { Parts, band, bays, lathe, localPlan, outline, spread, window } from './kit.js?v=6785295';
import { capital, cartouche, festoon, stroke } from '../theatre-sculpture.js?v=6785295';

const AXIS = -14.7;
const DEG = Math.PI / 180;
const EAVE = 19;
const CENTRE = [-10.4, -5.9];
const RADIUS = 20.8;
const FACE = 189;
export const view = { bearing: 73, pitch: 61, maxZoom: 17.9 };

const palette = {
  wall: '#dcd4c2', ivory: '#eee8db', stone: '#d0c3ad', shade: '#9a8b76', base: '#b3a38b',
  roof: '#555b59', copper: { color: '#78a79b', roughness: 0.65, metalness: 0.1 },
  seam: '#54786f', glass: '#313636', sash: '#928e81', door: '#483b2e', metal: '#343b39',
  bronze: '#40453c', flagWhite: '#f0efea', flagGreen: '#337454', flagRed: '#af393b',
  granite: '#8a8073', flashing: '#424d49', skylight: '#678381',
};

const baluster = lathe([
  [0.09, 0], [0.09, 0.045], [0.055, 0.08], [0.075, 0.15], [0.072, 0.21],
  [0.038, 0.32], [0.043, 0.38], [0.075, 0.44], [0.075, 0.48],
], 7);
const polar = (centre, angle, r) => [centre[0] + r * Math.cos(angle * DEG), centre[1] + r * Math.sin(angle * DEG)];
const at = (angle, r) => polar(CENTRE, angle, r);

function tangent(P, centre, angle, radius, width) {
  const [x, y] = polar(centre, angle, radius);
  const dx = Math.sin(angle * DEG) * width / 2, dy = Math.cos(angle * DEG) * width / 2;
  return P.wall([x + dx, y - dy], [x - dx, y + dy]);
}

function curvedBand(P, material, from, to, inner, outer, z, height) {
  const arc = (r) => spread(from, to, Math.ceil((to - from) / 2) + 1).map((a) => at(a, r));
  P.prism(material, [[...arc(outer), ...arc(inner).reverse()]], z, height);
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

function tallWindow(f, u, z, width, height, o = 0) {
  const radius = width / 2, spring = height - radius;
  f.arch('glass', u, z, width, height, o, 0.07);
  f.archFrame('stone', u, z, width, height, 0.22, o, 0.32);
  f.archFrame('ivory', u, z - 0.1, width + 0.52, height + 0.38, 0.11, o + 0.18, 0.20);
  f.archFrame('sash', u, z + 0.09, width - 0.17, height - 0.20, 0.067, o + 0.073, 0.06);
  for (const s of [-1, 0, 1]) {
    f.box('metal', u + s * width / 4, o + 0.11, z, s ? 0.085 : 0.12, 0.10, spring + Math.sqrt(radius ** 2 - (s * width / 4) ** 2) - 0.08);
  }
  for (const t of [0.22, 0.47, 0.73, 1]) {
    f.box('metal', u, o + 0.11, z + t * spring, width - 0.05, 0.10, t === 1 ? 0.14 : 0.075);
  }
  for (const a of spread(18, 162, 5)) {
    const points = [0.24, radius - 0.06].map((r) => [u + r * Math.cos(a * DEG), o + 0.13, z + spring + r * Math.sin(a * DEG), 0.034]);
    stroke(f, 'metal', points, 4);
  }
  for (const a of spread(12, 168, 9)) {
    const r = radius + 0.26;
    const p = (t) => [u + r * Math.cos(t * DEG), z + spring + r * Math.sin(t * DEG)];
    const q = (t) => [u + (r + 0.32) * Math.cos(t * DEG), z + spring + (r + 0.32) * Math.sin(t * DEG)];
    f.panel('stone', [p(a - 5), q(a - 5), q(a + 5), p(a + 5)], o + 0.11, 0.06);
  }
  f.box('ivory', u, o + 0.3, z + height + 0.04, 0.31, 0.44, 0.46);
}

function relief(f, u, z) {
  cartouche(f, u, 0.37, z + 0.58, 0.37);
  for (const s of [-1, 1]) {
    festoon(f, 'stone', u + s * 0.74, 0.38, z + 0.77, 0.85, 0.30, 0.08);
    stroke(f, 'ivory', [[u + s * 0.38, 0.44, z + 0.26, 0.06], [u + s * 0.91, 0.44, z + 0.18, 0.10],
      [u + s * 1.16, 0.40, z + 0.46, 0.089], [u + s * 1.00, 0.43, z + 0.66, 0.05]], 7);
    f.box('ivory', u + s * 1.21, 0.42, z + 0.1, 0.21, 0.25, 0.96);
  }
}

function portal(f, u) {
  const z = 1.62, width = 2.45, height = 4;
  f.box('shade', u, 0.08, z, width, 0.17, height);
  f.box('door', u, 0.19, z + 0.05, width - 0.36, 0.10, height - 0.30);
  for (const s of [-1, 1]) {
    f.box('ivory', u + s * (width / 2 + 0.13), 0.42, z, 0.27, 0.65, height);
    for (const h of [0.3, 1.49, 2.68]) {
      f.box('base', u + s * 0.49, 0.256, z + h, 0.73, 0.035, 0.83);
      f.box('door', u + s * 0.49, 0.28, z + h + 0.07, 0.61, 0.04, 0.69);
    }
    f.box('metal', u + s * 0.15, 0.30, z + 1.45, 0.05, 0.08, 0.28);
  }
  f.box('ivory', u, 0.37, z + height, width + 0.62, 0.62, 0.19);
  f.box('stone', u, 0.41, z + height + 0.19, width + 0.76, 0.73, 0.16);
  f.box('stone', u, 0.18, 6.01, 2.68, 0.40, 1.13);
  relief(f, u, 5.96);
}

function entranceColumn(f, u) {
  for (let i = 0; i < 6; i++) {
    f.box('stone', u, 0.59, 1.62 + i * 0.60, 1.93, 1.89, 0.565);
  }
  f.box('ivory', u, 0.66, 5.20, 1.62, 1.48, 0.22);
  f.column('stone', u, 0.67, 5.42, 0.69, 0.26);
  f.column('ivory', u, 0.67, 5.68, 0.66, 11.1);
  for (const z of spread(6.31, 16.51, 15)) f.column('stone', u, 0.67, z, 0.666, 0.028);
  f.column('stone', u, 0.67, 16.77, 0.61, 0.55);
  capital(f, u, 1.18, 17.12, 1.50);
  f.box('ivory', u, 0.67, 17.46, 1.60, 1.50, 0.30);
}

function donor(f, mirrored) {
  const u = f.length / 2, s = mirrored ? -1 : 1;
  f.box('granite', u, 1.12, 0.12, 2.00, 1.66, 1.99);
  f.box('stone', u, 1.12, 2.11, 2.12, 1.78, 0.15);
  f.box('bronze', u, 0.91, 2.26, 1.36, 1.25, 0.075);
  f.box('bronze', u, 0.71, 2.33, 1.12, 0.58, 0.82);
  stroke(f, 'bronze', [[u, 0.91, 3.03, 0.45], [u, 0.83, 3.35, 0.46],
    [u + s * 0.06, 0.79, 3.68, 0.48], [u + s * 0.10, 0.81, 3.83, 0.24]], 15, 5);
  f.sphere('bronze', u + s * 0.10, 0.85, 4.02, 0.20, 0.20, 0.26);
  f.sphere('bronze', u + s * 0.14, 1.01, 3.92, 0.124, 0.102, mirrored ? 0.16 : 0.105);
  f.sphere('bronze', u + s * 0.15, 1.045, 4.045, 0.046, 0.049, 0.062);
  for (const side of [-1, 1]) {
    const knee = 0.31 + side * s * 0.04, hand = side === s ? 0.27 : 0.57;
    stroke(f, 'bronze', [[u + side * 0.23, 0.93, 3.12, 0.245], [u + side * knee, 1.42, 3.04, 0.218],
      [u + side * knee, 1.43, 2.73, 0.18], [u + side * (knee + 0.035), 1.44, 2.48, 0.116]], 12, 5);
    f.sphere('bronze', u + side * (knee + 0.037), 1.53, 2.405, 0.127, 0.21, 0.075);
    stroke(f, 'bronze', [[u + side * 0.37, 0.81, 3.71, 0.19], [u + side * 0.54, 1.02, 3.36, 0.143],
      [u + side * hand, 1.38, 3.18 + s * side * 0.085, 0.076]], 10, 4);
    f.sphere('bronze', u + side * hand, 1.41, 3.18 + s * side * 0.085, 0.069, 0.112, 0.049);
    stroke(f, 'bronze', [[u + s * 0.09, 1.0, 3.77, 0.039], [u + side * 0.18, 1.13, 3.64, 0.049],
      [u + side * 0.15, 1.22, 3.41, 0.023], [u + side * 0.08, 1.26, 3.30, 0.012]], 6);
  }
}

function entrance(P) {
  const from = FACE - 34, to = FACE + 34;
  // Непрекъснати корнизи и стъпала по дъгата пред трите портала.
  curvedBand(P, 'wall', from, to, RADIUS - 3.3, RADIUS + 0.35, 0, 21.3);
  for (let i = 0; i < 8; i++) {
    curvedBand(P, i % 2 ? 'base' : 'granite', from - 3 + i * 0.4, to + 3 - i * 0.4,
      RADIUS + 0.1, RADIUS + 4.1 - i * 0.40, i * 0.20, 0.20);
  }
  for (const [a, b] of [[-34, -25.5], [-16, -4.6], [4.6, 16], [25.5, 34]]) {
    for (let i = 0; i < 7; i++) {
      curvedBand(P, 'stone', FACE + a, FACE + b, RADIUS + 0.25, RADIUS + 0.48, 1.59 + i * 0.58, 0.54);
    }
  }
  for (const [material, z, height, outer] of [
    ['shade', 17.74, 0.42, 1.75], ['ivory', 18.16, 0.45, 1.96],
    ['stone', 18.61, 1.12, 1.23], ['ivory', 19.73, 0.24, 1.64],
    ['shade', 19.97, 0.27, 1.45], ['ivory', 20.24, 0.44, 1.92],
    ['stone', 20.68, 1.04, 1.35], ['flashing', 21.72, 0.22, 1.60],
  ]) curvedBand(P, material, from - 0.5, to + 0.5, RADIUS - 3.8, RADIUS + outer, z, height);
  for (const a of spread(from + 1, to - 1, 11)) {
    tangent(P, CENTRE, a, RADIUS + 1.35, 0.14).box('ivory', 0.07, 0.02, 20.73, 0.14, 0.09, 0.91);
  }
  for (const a of spread(from, to, 59)) {
    const f = tangent(P, CENTRE, a, RADIUS + 1.51, 0.30);
    f.box('ivory', 0.15, 0.05, 20.0, 0.22, 0.33, 0.22);
  }
  for (const offset of [-31, -10.4, 10.4, 31]) {
    const f = tangent(P, CENTRE, FACE + offset, RADIUS + 0.36, 1.5);
    entranceColumn(f, f.length / 2);
    if (Math.abs(offset) > 20) {
      f.box('stone', f.length / 2 + Math.sign(offset) * 0.98, 0.22, 5.2, 0.47, 0.70, 12.06);
      capital(f, f.length / 2 + Math.sign(offset) * 0.98, 0.65, 17.12, 0.75);
    }
  }
  for (const offset of [-20.7, 0, 20.7]) {
    const f = tangent(P, CENTRE, FACE + offset, RADIUS + 0.37, 4.0);
    const u = f.length / 2;
    portal(f, u);
    balcony(f, u, 7.48, 3.4);
    tallWindow(f, u, 8.29, 2.94, 8.08);
  }
  donor(tangent(P, CENTRE, FACE - 35.5, RADIUS + 0.85, 2.5), false);
  donor(tangent(P, CENTRE, FACE + 35.5, RADIUS + 0.85, 2.5), true);
}

function dormer(f, u, z, size) {
  f.segment('seam', u, z, size * 1.35, size * 1.75, size * 0.49, -0.75 * size, 0.89 * size);
  f.arch('glass', u, z + size * 0.20, size * 0.82, size * 1.28, 0.14 * size, 0.09 * size);
  f.archFrame('copper', u, z + size * 0.20, size * 0.82, size * 1.28, size * 0.15, 0.12 * size, size * 0.21);
  f.box('metal', u, 0.255 * size, z + size * 0.24, size * 0.065, size * 0.06, size * 1.20);
  f.box('metal', u, 0.255 * size, z + size * 0.83, size * 0.82, size * 0.07, size * 0.07);
  f.box('copper', u, 0.14 * size, z, size * 1.48, size * 0.50, size * 0.15);
  for (const s of [-1, 1]) {
    f.box('copper', u + s * size * 0.68, -0.03 * size, z + size * 0.16, size * 0.19, size * 0.54, size * 0.97);
  }
}

const DOME = [[1, 0], [1, 0.06], [0.98, 0.22], [0.93, 0.42], [0.86, 0.62],
  [0.77, 0.82], [0.68, 1]];
const CYLINDER = [[1, 0], [1, 1], [0, 1]];

function copperDome(P, centre, z, r, h, direction, dormers) {
  const [x, y] = centre, rim = DOME.at(-1)[0] * r;
  P.dome('copper', x, y, z, r, h, DOME, 64);
  P.dome('flashing', x, y, z - 0.04, r + 0.15, 0.26, CYLINDER, 64);
  P.dome('seam', x, y, z + h - 0.14, rim + 0.18, 0.32, CYLINDER, 64);
  P.dome('copper', x, y, z + h + 0.18, rim + 0.35, 0.17, CYLINDER, 64);
  P.dome('copper', x, y, z + h + 0.35, rim + 0.24, 0.09, CYLINDER, 64);
  for (const a of spread(0, 360, 65).slice(0, -1)) {
    const f = tangent(P, centre, a, r, 1.0);
    stroke(f, 'seam', DOME.map(([rr, hh]) => [0.5, r * (rr - 1) + 0.026, z + h * hh, 0.035]), 4);
    const cap = tangent(P, centre, a, rim + 0.17, 0.16);
    cap.box('copper', 0.08, 0.04, z + h - 0.09, 0.16, 0.12, 0.27);
  }
  for (const a of dormers) {
    const f = tangent(P, centre, direction + a, r * 0.94, 2);
    dormer(f, 1, z + h * 0.35, h * 0.17);
  }
}

function centralRoof(P) {
  const centre = at(FACE, 3.35);
  const [x, y] = centre;
  P.dome('roof', x, y, EAVE + 0.14, 13.82, 2.98, CYLINDER, 64);
  copperDome(P, centre, 22.12, 13.7, 6.15, FACE, [-31, 0, 31, 98, 155, 205, 262]);
  P.rod('metal', [x, y, 28.66], [x, y, 32.64], 0.047);
  for (const d of [-48, 48]) {
    const [a, b] = polar(centre, FACE + d, 8.3);
    P.rod('metal', [a, b, 28.55], [a, b, 30.87], 0.026);
  }
  const flag = P.wall([x, y], [x + 1.75, y + 0.35]);
  const wave = spread(0, flag.length, 13).map((u) => [u, 0.10 * Math.sin(u * 5), -0.11 * u]);
  ['flagRed', 'flagGreen', 'flagWhite'].forEach((mat, i) => {
    const z = 31.72 + i * 0.25;
    for (let j = 1; j < wave.length; j++) {
      const [[a, da, za], [b, db, zb]] = wave.slice(j - 1, j + 1);
      flag.wall(a, da, b, db).panel(mat, [[0, z + za], [b - a, z + zb],
        [b - a, z + zb + 0.25], [0, z + za + 0.25]], -0.009, 0.018);
    }
  });
}

function shoulder(P, a, b, x, y) {
  // Двата ниски медни покрива до главния купол са четирискатни и с плоско теме.
  const f = P.wall(a, b);
  const u = f.length / 2;
  f.box('wall', u, -0.70, 0, f.length, 1.36, 20.86);
  for (const [mat, z, depth, h] of [
    ['granite', 0, 0.22, 1.15], ['ivory', 5.59, 0.59, 0.30], ['shade', 17.70, 0.43, 0.34],
    ['ivory', 18.04, 0.66, 0.54], ['stone', 19.72, 0.42, 0.21], ['ivory', 19.93, 0.62, 0.42],
    ['stone', 20.35, 0.40, 0.53], ['flashing', 20.88, 0.54, 0.13],
  ]) {
    band(f, mat, z, h, depth);
  }
  for (const x of bays(f.length, 0.44, 0.18)) {
    f.box('stone', x, 0.27, 17.72, 0.25, 0.42, 0.31);
  }
  const face = f.wall(0, 0.10, f.length, 0.10);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 29; i++) {
      const w = i < 8 ? u - 0.84 : 1.21;
      face.box(i < 8 ? 'base' : 'stone', u + s * (u - w * 0.5), 0.16, 1.36 + i * 0.565, w, 0.41, 0.52);
    }
  }
  window(face, u, 2.64, 1.3, 2.20, { frame: 'ivory' });
  for (const dx of [-0.38, -0.13, 0.13, 0.38]) face.box('metal', u + dx, 0.21, 2.64, 0.044, 0.09, 2.20);
  balcony(face, u, 7.54, 2.85);
  tallWindow(face, u, 8.35, 2.46, 7.42);
  const turn = Math.atan2(f.t[1], f.t[0]);
  P.turned('stone', x, y, EAVE, 8.4, 7.3, 2.2, turn);
  P.turned('flashing', x, y, 21.2, 8.8, 7.7, 0.3, turn);
  P.hip('copper', x, y, 21.5, 8.15, 7.15, 3.15, 6.20, 5.13, turn);
  P.turned('seam', x, y, 24.65, 6.48, 5.42, 0.30, turn);
  P.turned('copper', x, y, 24.95, 6.74, 5.66, 0.22, turn);
  for (const sign of [-1, 1]) {
    for (const u of spread(-3.9, 3.9, 18)) {
      const point = (a, b, z) => [x + a * f.t[0] + b * f.n[0], y + a * f.t[1] + b * f.n[1], z];
      P.rod('seam', point(u, sign * 3.58, 21.54), point(u * 0.76, sign * 2.57, 24.66), 0.025);
    }
  }
  const front = tangent(P, [x, y], Math.atan2(f.n[1], f.n[0]) / DEG, 3.2, 2);
  dormer(front, 1, 22.87, 0.64);
}

function corner(P, f, x, y, radius, direction) {
  const u = f.length / 2;
  f.box('wall', u, -0.45, 0, f.length, 1.13, 18.1);
  band(f, 'granite', 0, 1.34, 0.39);
  for (const [z, h, out] of [[1.34, 0.17, 0.54], [4.88, 0.32, 0.61], [17.71, 0.31, 0.96]]) band(f, 'stone', z, h, out);
  for (const s of [-1, 1]) {
    for (const d of [3.36, 4.55]) {
      f.box('stone', u + s * d, 0.35, 1.51, 1.03, 1.04, 4.84);
      f.column('ivory', u + s * d, 0.65, 6.35, 0.515, 11.0, 'fluted');
      capital(f, u + s * d, 1.08, 17.38, 1.08);
    }
  }
  tallWindow(f, u, 5.7, 3.9, 10.77, 0.16);
  balcony(f, u, 5.01, 4.5);
  f.arch('door', u, 1.32, 2.58, 3.60, 0.12, 0.09);
  f.archFrame('stone', u, 1.32, 2.58, 3.60, 0.20, 0.12, 0.44);
  f.box('stone', u, 0.45, 17.69, 10.75, 1.18, 0.38);
  f.gable('ivory', u, 18.08, 11.28, 2.97, 0.04, 0.90);
  f.gable('stone', u, 18.38, 9.02, 2.13, 0.94, 0.09);
  cartouche(f, u, 1.02, 19.23, 0.44);
  for (const s of [-1, 1]) festoon(f, 'ivory', u + s * 1.42, 1.01, 19.04, 1.58, 0.24, 0.071);
  cornerRoof(P, x, y, radius, direction);
}

function cornerRoof(P, x, y, radius, direction) {
  const angle = direction * DEG, turn = angle - Math.PI / 2;
  const rim = radius * 0.44, z = 19.67, height = 5.36;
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
    dormer(tangent(P, [x, y], direction + a, depth * 0.942, 2), 1, z + height * 0.33, 0.74);
  }
  P.rod('metal', [x, y, capZ + 0.43], [x, y, capZ + 1.59], 0.024);
}

function wingBands(f, street) {
  const profiles = [
    ['granite', 0, 1.23, 0.14], ['stone', 1.23, 0.15, 0.22],
    ['stone', 4.65, 0.23, 0.27], ['ivory', 4.88, 0.35, 0.42],
    ['stone', 16.77, 0.15, 0.21], ['stone', 17.39, 0.28, 0.30],
    ['shade', 17.91, 0.36, 0.46], ['ivory', 18.27, 0.27, 0.66],
    ['stone', 18.54, 0.25, 0.55], ['ivory', 18.79, 0.23, 0.70],
  ];
  for (const [material, z, height, out] of profiles) {
    band(f, material, z, height, out, -0.035, f.length + 0.035);
  }
  if (!street) return;
  for (const z of spread(1.44, 4.40, 6)) band(f, 'stone', z, 0.045, 0.14, -0.025, f.length + 0.025);
  for (const u of bays(f.length, 0.46, 0.21)) f.box('stone', u, 0.34, 17.94, 0.19, 0.42, 0.26);
}

function wingBay(f, u, street) {
  f.box('shade', u, 0.081, 0.39, 0.78, 0.038, 0.53);
  for (const d of [-0.24, -0.12, 0, 0.12, 0.24]) f.box('metal', u + d, 0.11, 0.39, 0.036, 0.052, 0.53);
  for (const [z, w, h] of [[1.97, 1.20, 1.89], [6.11, 1.52, 2.45], [9.97, 1.44, 2.30], [13.66, 1.37, 2.24]]) {
    const o = 0.066;
    f.box('shade', u, 0.047, z - 0.07, w + 0.22, 0.085, h + 0.16);
    window(f, u, z, w, h, { frame: street ? 'ivory' : 'stone', o });
    f.box('sash', u, o + 0.096, z, 0.091, 0.09, h);
    f.box('sash', u, o + 0.096, z + h * 0.71, w, 0.09, 0.077);
    if (street) {
      f.box('stone', u, 0.11, z - 0.54, w + 0.17, 0.18, 0.35);
      f.box('ivory', u, 0.22, z + h + 0.10, w + 0.48, 0.4, 0.125);
      for (const s of [-1, 1]) f.box('stone', u + s * (w * 0.44), 0.23, z - 0.34, 0.13, 0.29, 0.25);
    }
  }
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
  const runs = WING_FACADES.map(([start, end, count, street]) => {
    const first = nearest(start), last = nearest(end);
    return { first, last, count, street };
  });
  const edges = outline(P, ring);
  const covered = new Set();
  for (const { first, last, count, street } of runs) {
    const walls = [];
    for (let i = first; i < last; i++) {
      const f = P.wall(ring[i], ring[i + 1]);
      walls.push(f);
      covered.add(ring[i]);
      wingBands(f, street);
    }
    let remaining = 0, index = 0;
    const length = walls.reduce((sum, f) => sum + f.length, 0), step = length / count;
    for (const centre of spread(step / 2, length - step / 2, count)) {
      while (centre > remaining + walls[index].length) remaining += walls[index++].length;
      const f = walls[index], u = centre - remaining;
      wingBay(f, u, street);
      if (street) {
        railing(f, u, 0.28, 19.04, step - 0.47, Math.max(4, Math.round(step * 3)));
        f.box('stone', u + step / 2, 0.25, 19.04, 0.44, 0.49, 0.62);
        f.box('ivory', u + step / 2, 0.26, 19.67, 0.53, 0.55, 0.10);
        // Плитки пиластри през цялата височина на трите горни етажа.
        f.box('stone', u + step / 2 - 0.14, 0.09, 5.24, 0.25, 0.22, 11.55);
      }
    }
  }
  for (const f of edges) {
    if (covered.has(f.origin)) continue;
    const [x, y] = f.mid;
    const portico = x < -12 && Math.hypot(x - CENTRE[0], y - CENTRE[1]) < RADIUS + 2.5;
    const pavilion = (x < -32.5 && y > 67.5 && y < 82) || (x > 37 && x < 48 && y < -76);
    if (portico || pavilion || f.length < 0.48) continue;
    wingBands(f, false);
    for (const u of bays(f.length, 3.5, 1.30)) wingBay(f, u, false);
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
      stroke(f, 'flashing', [[u, s * depth / 2, z + 0.035, 0.027], [top, s * 0.09, z + height + 0.035, 0.027]], 4);
    }
  }
  stroke(f, 'flashing', [[-ridge, 0, z + height, 0.11], [ridge, 0, z + height, 0.11]], 5);
}

function roofHatch(P, x, y, z, w, d, angle, panes) {
  const t = angle * DEG, f = P.wall([x, y], [x + Math.cos(t), y + Math.sin(t)]);
  P.turned('stone', x, y, z, w + 0.30, d + 0.32, 0.37, t);
  P.hip('skylight', x, y, z + 0.37, w, d, 0.49, w - 0.28, 0.20, t);
  for (const u of spread(-w * 0.46, w * 0.46, panes + 1)) {
    stroke(f, 'flashing', [[u, -d / 2, z + 0.40, 0.037], [u, 0, z + 0.88, 0.037], [u, d / 2, z + 0.40, 0.037]], 4);
  }
  f.box('flashing', 0, 0, z + 0.86, w, 0.18, 0.065);
}

function wings(P, plan) {
  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.14);
  wingFacades(P, plan[0]);
  wingRoof(P, 16.25, -46.6, 53, 12.9, -35.6, 3.0);
  wingRoof(P, 51.8, -55.4, 44, 13.6, 55, 3.2, 'flashing');
  wingRoof(P, -22.0, 46.5, 50, 16.3, 90, 3.15);
  wingRoof(P, 20.3, 73.75, 80, 18.3, -0.5, 2.7, 'flashing');
  wingRoof(P, 63.2, 73.2, 22, 17.0, 90, 2.15, 'flashing');
  wingRoof(P, 11.0, 4.0, 30, 19, 67, 2.35);
  roofHatch(P, -11.2, 70.0, 20.60, 6.8, 2.8, 0, 6);
  roofHatch(P, 5.4, 70.0, 20.60, 7.9, 2.8, 0, 7);
  roofHatch(P, 54.5, -46.65, 20.56, 6.9, 2.5, 55, 6);
  roofHatch(P, 12.3, 5.8, 21.12, 7.4, 4.8, 67, 7);
  for (const [x, y, z] of [[-21, 33.3, 22.0], [-22.3, 55.8, 22.1], [41.5, 73.9, 21.65], [9.9, -42, 20.85], [18.1, 13.3, 20.2]]) {
    P.box('stone', x, y, z, 0.80, 0.70, 0.82);
    P.box('flashing', x, y, z + 0.80, 1.02, 0.93, 0.12);
  }
  corner(P, P.wall([-33.94, 81.15], [-34.02, 67.95]), -23.8, 76.0, 6.9, 180);
  corner(P, P.wall([36.8, -76.90], [48.14, -79.87]), 45.3, -70.0, 6.5, -106);
  corner(P, P.wall([76.35, 67.85], [76.40, 80.35]), 65.5, 74.4, 5.95, 0);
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
    const [x, y] = at(FACE + position.getX(i) * 58, RADIUS + 1.245);
    position.setXYZ(i, x, y, 19.19 + position.getY(i));
  }
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry,
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })));
}

export function build(footprint) {
  const P = new Parts(palette);
  wings(P, localPlan(footprint, AXIS));
  shoulder(P, [-27.25, 12.75], [-27.65, 5.85], -20.6, 8.0);
  shoulder(P, [-26.25, -19.57], [-21.55, -25.40], -18.7, -20.9);
  entrance(P);
  centralRoof(P);
  const body = P.build({ indexed: true });
  if (typeof document !== 'undefined') inscription(body);
  const group = new THREE.Group();
  body.rotation.z = AXIS * DEG;
  group.add(body);
  return group;
}
