// „Квадрат 500“: бившата Държавна печатница на запад, атриумът на север,
// бившият МЕИ към бул. „Васил Левски“ и съществуващата сграда откъм „Оборище“.
// Мерките са в метри от началото на кадастралния контур на печатницата.
import * as THREE from 'three';
import { Parts, band, lathe, outline, spread } from './kit.js?v=6785295';
import { hip, scales } from '../theatre-roofs.js?v=6785295';
import { capital, cartouche, stroke } from '../theatre-sculpture.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';

const AXIS = -10;
const ANCHOR = [23.3342026, 42.6961903];
const LOWER = 7.1, FRIEZE = 13.35, WING = 19.0, END = 21.85, CENTRE = 22.75;
const SIGN = [-1, 1];
export const view = { bearing: 106, pitch: 60, maxZoom: 18.4 };

const palette = {
  stone: '#e0d7c2', ivory: '#eee8d7', shade: '#c4b897', base: '#a29c8c',
  glass: '#434950', wood: '#665743', bronze: '#4d584d',
  copper: '#475754', joint: '#64706c', edge: '#333d3b', roofGlass: '#596c6b',
  roof: '#748288', zinc: '#a0a9a9', cladding: '#d3cec2',
  atrium: '#6f8a90', atriumLight: '#94a7a5', frame: '#b5bebd',
  dark: '#424d4d', paving: '#b3afa5', pavingDark: '#8f928c',
  planting: '#747d51', water: '#667f81',
  veil: { color: '#789ba4', roughness: 0.28, transparent: true, opacity: 0.53, depthWrite: false },
};

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const walls = (P, ring) => outline(P, ring);
const rectangle = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]];

function arch(u, z, w, h) {
  const r = w / 2;
  const top = Array.from({ length: 17 }, (_, i) => {
    const t = i * Math.PI / 16;
    return [u + r * Math.cos(t), z + h - r + r * Math.sin(t)];
  });
  return [[u - r, z], [u + r, z], ...top];
}

function opening(u, z, w, h, kind = 'rect') {
  return { u, z, w, h, kind, ring: kind === 'rect' ? rectangle(u, z, w, h) : arch(u, z, w, h) };
}

function facing(f, height, cuts, mat = 'stone') {
  f.panel(mat, rectangle(f.length / 2, 0, f.length, height), -0.035, 0.035, 0, cuts.map(({ ring }) => ring));
  for (const { u, z, w, h, ring } of cuts) {
    // Обръщането между лицето и дъното на отвора остава видимо под кос ъгъл.
    f.panel(mat, rectangle(u, z - 0.08, w + 0.16, h + 0.16), -0.44, 0.404, 0, [ring]);
  }
}

function archMoulding(f, o, { u, z, w, h }, width = 0.18, mat = 'ivory') {
  const r = w / 2, spring = z + h - r;
  const points = (a, b, low, high) =>
    [...[a, b].map((t) => [u + low * Math.cos(t), spring + low * Math.sin(t)]),
      ...[b, a].map((t) => [u + high * Math.cos(t), spring + high * Math.sin(t)])];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16;
    f.panel(mat, points(a, b, r, r + width), o, 0.13);
  }
  for (const side of SIGN) {
    f.box(mat, u + side * (r + width / 2), o + 0.065, z, width, 0.13, h - r);
    f.box(mat, u + side * (r + width / 2), o + 0.11, spring - 0.12, width + 0.18, 0.22, 0.15);
  }
  f.panel(mat, points(Math.PI * 0.465, Math.PI * 0.535, r - 0.025, r + width + 0.11), o + 0.07, 0.16);
}

function sash(f, cut, { paired = false, head = false, mat = 'glass', casing = true } = {}) {
  const { u, z, w, h, kind } = cut;
  f.panel('shade', cut.ring, -0.34, 0.08);
  const rabbet = 0.1;
  const paneWidth = paired ? (w - 0.48) / 2 : w - rabbet * 2;
  const paneHeight = h - rabbet * 2;
  const spring = z + h - (kind === 'rect' ? 0 : w / 2);
  for (const c of paired ? [u - (w + 0.08) / 4, u + (w + 0.08) / 4] : [u]) {
    const shape = kind === 'rect' ? rectangle : arch;
    f.panel('wood', shape(c, z + 0.07, paneWidth + 0.07, paneHeight + 0.08), -0.25, 0.12);
    f.panel(mat, shape(c, z + rabbet, paneWidth - 0.09, paneHeight - 0.05), -0.126, 0.025);
    f.box('wood', c, -0.087, z + 0.1, 0.072, 0.055, paneHeight - 0.08);
    for (const level of spread(z + 0.55, spring - 0.29, h > 3.2 ? 4 : 3)) {
      f.box('wood', c, -0.084, level, paneWidth - 0.035, 0.059, 0.063);
    }
  }
  if (paired) f.box('ivory', u, -0.11, z, 0.30, 0.26, h);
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
      if (a - edge > 0.08) band(f, mat, z, 0.034, 0.028, edge, a);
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
  for (const u of spread(a + 0.18, b - 0.18, Math.max(2, Math.round(width / 0.41)))) {
    f.box('ivory', u, depth * 0.50, z - 0.33, 0.15, depth * 0.35, 0.09);
  }
}

function plinth(f, cuts) {
  band(f, 'base', 0, 0.81, 0.18);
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

function figure(f, mat, u, o, z, h, pose) {
  const s = pose % 2 ? -1 : 1;
  const draw = (points, folds = 0) => stroke(f, mat, points.map(([x, y, v, r]) => [u + s * x * h, o + y * h, z + v * h, r * h]), 8, folds);
  draw([[0, 0, 0.04, 0.11], [-0.022, -0.02, 0.23, 0.12], [0.02, 0, 0.49, 0.105],
    [0.025, 0.016, 0.64, 0.10], [0, 0.0, 0.78, 0.14], [-0.015, 0, 0.84, 0.066]], 5);
  draw([[-0.09, 0, 0.76, 0.061], [-0.15, 0.013, 0.60, 0.047], [-0.09, 0.07, 0.50, 0.033]]);
  draw([[0.10, 0, 0.76, 0.055], [0.16, 0.045, 0.62, 0.042],
    [pose % 3 === 0 ? 0.21 : 0.09, 0.12, pose % 3 === 0 ? 0.78 : 0.54, 0.029]]);
  f.sphere(mat, u - s * h * 0.018, o + h * 0.018, z + h * 0.917, h * 0.067, h * 0.065, h * 0.084);
  f.sphere(mat, u - s * h * 0.018, o + h * 0.068, z + h * 0.91, h * 0.024, h * 0.032, h * 0.031);
  f.box(mat, u + s * h * 0.055, o + h * 0.043, z, h * 0.094, h * 0.20, h * 0.062);
}

function niche(f, c, mode, pose = 0) {
  const { u, z, w, h } = c;
  f.panel('shade', c.ring, -0.43, 0.105);
  archMoulding(f, 0.027, c, mode === 'bust' ? 0.11 : 0.19);
  if (mode === 'blank') return;
  f.box('stone', u, 0.01, z + 0.14, w * 0.72, 0.45, 0.31);
  f.box('ivory', u, 0.11, z + 0.43, w * 0.84, 0.53, 0.10);
  if (mode === 'statue') {
    figure(f, 'ivory', u, 0.05, z + 0.53, Math.min(2.40, h - 0.75), pose);
    return;
  }
  const face = (pose % 2 ? -1 : 1) * 0.04;
  f.panel('stone', rectangle(u, z + 0.52, w * 0.78, h * 0.54), -0.21, 0.24);
  f.sphere('ivory', u, 0.10, z + 0.93, w * 0.31, 0.16, 0.26);
  f.sphere('ivory', u + face, 0.18, z + 1.23, 0.145, 0.115, 0.195);
  f.sphere('ivory', u + face, 0.27, z + 1.22, 0.06, 0.07, 0.07);
}

function wingFace(f, showFrieze) {
  const axes = spread(1.95, f.length - 1.95, 6);
  const low = axes.map((u) => opening(u, 2.45, 2.30, 2.80));
  const high = axes.map((u) => opening(u, 8.53, 2.58, 3.43));
  const frieze = showFrieze ? axes.map((u) => opening(u, FRIEZE + 0.48, 1.21, 3.06, 'arch')) : [];
  const cuts = [...low, ...high, ...frieze];
  facing(f, WING, cuts);
  plinth(f, cuts);
  cornice(f, WING, 0.47);
  for (const c of [...low, ...high]) sash(f, c, { paired: true });
  frieze.forEach((c, i) => {
    niche(f, c, 'bust', i);
    const end = c.u + 1.60;
    if (end > f.length - 0.20) return;
    f.box('ivory', end, 0.06, FRIEZE + 0.20, 0.30, 0.13, WING - FRIEZE - 0.80);
    f.box('ivory', end, 0.11, WING - 1.13, 0.47, 0.22, 0.17);
  });
}

function pavilionFace(f, decorated) {
  const m = f.length / 2;
  const axes = [m - 4.65, m, m + 4.65];
  const low = axes.map((u) => opening(u, 2.47, 1.28, 3.00));
  const high = axes.map((u) => opening(u, 8.22, 1.46, 3.83, 'arch'));
  const upper = decorated ? axes.map((u, i) => opening(u, 13.99, i === 1 ? 1.48 : 1.22, i === 1 ? 5.42 : 6.43, 'arch')) : [];
  const cuts = [...low, ...high, ...upper];
  facing(f, END, cuts);
  plinth(f, cuts);
  cornice(f, END, 0.60);
  for (const c of [...low, ...high]) sash(f, c);
  upper.forEach((c, i) => {
    niche(f, c, i === 1 ? 'statue' : 'blank', i);
    if (i !== 1) for (const s of SIGN) capital(f, c.u + s * 0.82, 0.15, 19.00, 0.43);
  });
  if (decorated) for (const u of [m - 1.66, m + 1.66, 1.20, f.length - 1.20]) {
    pilaster(f, u, FRIEZE + 0.10, END - FRIEZE - 0.52, 0.54);
  }
  for (const u of [0.39, f.length - 0.39]) quoin(f, u, 13.48, END - 0.39, 0.58);
}

function portal(f, c, main) {
  const { u, z, w, h } = c;
  f.arch('wood', u, z, w, h, -0.54, 0.15);
  f.arch(main ? 'glass' : 'shade', u, z + 0.08, w - 0.16, h - 0.16, -0.36, 0.05);
  archMoulding(f, 0.10, c, 0.21);
  f.box('wood', u, -0.22, z, 0.097, 0.08, h - 0.45);
  f.box('wood', u, -0.20, z + h - w / 2 - 0.036, w - 0.17, 0.08, 0.11);
  for (const s of SIGN) f.box('bronze', u + s * 0.16, -0.15, z + 1.13, 0.044, 0.06, 0.27);
}

function centreFace(f, front) {
  const m = f.length / 2;
  const ends = [m - 7.85, m + 7.85];
  const sideLow = ends.map((u) => opening(u, 2.38, 1.31, 3.69));
  const sideHigh = ends.map((u) => opening(u, 8.35, 1.64, 3.55));
  const attic = ends.map((u) => opening(u, 13.81, 1.87, 7.13, 'arch'));
  const middle = spread(m - 3.35, m + 3.35, 4);
  const doors = front ? middle.map((u) => opening(u, 2.00, 1.79, 4.74, 'arch')) : [];
  const low = front ? [] : middle.map((u) => opening(u, 2.53, 1.46, 3.28));
  const gallery = middle.map((u) => opening(u, 8.42, 1.50, 3.28));
  const blank = middle.map((u) => opening(u, 13.86, 1.63, 6.33));
  const cuts = [...sideLow, ...sideHigh, ...attic, ...doors, ...low, ...gallery, ...blank];
  facing(f, CENTRE, cuts);
  plinth(f, cuts);
  cornice(f, CENTRE, 0.64);
  for (const c of [...sideLow, ...low, ...gallery]) sash(f, c);
  for (const c of sideHigh) sash(f, c, { head: true });
  attic.forEach((c, i) => {
    niche(f, c, front ? 'statue' : 'blank', i + 1);
    for (const s of SIGN) capital(f, c.u + s * 1.17, 0.15, 19.55, 0.57);
  });
  for (const c of blank) {
    f.panel('shade', c.ring, -0.39, 0.12);
    f.box('stone', c.u, -0.23, c.z, c.w - 0.19, 0.16, c.h - 0.20);
    f.box('ivory', c.u, 0.078, c.z + c.h, c.w + 0.20, 0.19, 0.19);
  }
  for (const u of spread(m - 4.45, m + 4.45, 5)) pilaster(f, u, FRIEZE + 0.10, 7.24, 0.41);
  for (const u of [0.55, 4.02, f.length - 4.02, f.length - 0.55]) quoin(f, u, 1.02, CENTRE - 0.48, 0.62);
  for (const u of [...ends, m]) {
    const w = u === m ? 5.85 : 4.44;
    f.segment('ivory', u, CENTRE + 0.012, w, 1.25, 1.01, 0.03, 0.42);
    f.segment('stone', u, CENTRE + 0.065, w * 0.90, 0.95, 0.78, 0.456, 0.07);
  }
  if (front) {
    doors.forEach((c, i) => portal(f, c, i === 1 || i === 2));
    for (const u of spread(m - 4.49, m + 4.49, 5)) {
      f.box('ivory', u, 0.43, 2.00, 0.48, 0.56, 0.31);
      f.column('ivory', u, 0.42, 2.31, 0.17, 3.33);
      f.box('ivory', u, 0.42, 5.56, 0.48, 0.53, 0.25);
      capital(f, u, 0.71, 5.69, 0.40);
    }
    for (let i = 0; i < 12; i++) {
      const depth = 4.18 - i * 0.28;
      f.box('base', m, depth / 2, i / 6, 16.8, depth, 1 / 6);
      f.box('ivory', m, depth - 0.075, (i + 1) / 6 - 0.038, 16.79, 0.17, 0.037);
    }
    for (const u of [m - 8.75, m + 8.75]) {
      f.box('stone', u, 1.41, 0, 0.80, 2.84, 1.97);
      f.box('ivory', u, 1.41, 1.96, 0.98, 3.04, 0.18);
      f.box('dark', u, 2.855, 1.13, 0.45, 0.045, 0.43);
    }
  }
}

const roofEye = new THREE.TorusGeometry(1, 0.125, 7, 26).rotateX(Math.PI / 2);
const finial = lathe([[0, 0], [0.28, 0], [0.24, 0.16], [0.10, 0.56], [0.09, 1.02],
  [0.17, 1.08], [0.25, 1.22], [0.18, 1.36], [0.062, 1.46], [0.014, 3.26], [0, 3.35]], 16);

function eye(f, u, z, r, setback) {
  f.arch('edge', u, z - r * 1.25, r * 2.45, r * 2.88, setback - 0.55, 0.65);
  f.sphere('dark', u, setback + 0.115, z, r * 0.91, 0.09, r * 1.02);
  f.shape('edge', roofEye, u, setback + 0.155, z, [r, r, r * 1.08]);
  f.segment('joint', u, z + r * 0.83, r * 2.65, 0.48, 0.38, setback + 0.05, 0.27);
}

function skylight(P, x, y, z, w, d, divisions, glass = 'atrium') {
  P.box('edge', x, y, z, w + 0.14, d + 0.14, 0.22);
  P.box(glass, x, y, z + 0.22, w, d, 0.055);
  const ribs = glass === 'roofGlass' ? 'joint' : 'zinc';
  for (const u of spread(x - w / 2, x + w / 2, divisions)) P.box(ribs, u, y, z + 0.26, 0.083, d, 0.058);
  for (const v of spread(y - d / 2, y + d / 2, 5)) P.box(ribs, x, v, z + 0.26, w, 0.083, 0.058);
}

function mansard(P, x, y, z, w, d, rise) {
  const inset = 1.95;
  scales(P, x, y, z, w + 0.37, d + 0.35, 0.31, inset, rise, 17);
  P.box('edge', x, y, z + rise - 0.10, w - 2 * inset + 0.63, d - 2 * inset + 0.63, 0.38);
  P.hip('copper', x, y, z + rise + 0.26, w - 2 * inset + 0.60, d - 2 * inset + 0.60, 0.50, w - 5.72, d - 5.72);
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
    for (const f of faces) eye(f, f.length / 2, END + 2.83, 0.72, -0.09);
    skylight(P, x, y, END + 5.10, 7.42, d - 6.65, 5, 'roofGlass');
    for (const p of SIGN) P.at('edge', finial, x, y + p * (d / 2 - 2.62), END + 5.12, [0.52, 0.52, 0.49]);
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
  skylight(P, -0.035, -0.44, CENTRE + 5.77, 12.35, 13.00, 8, 'roofGlass');
  for (const f of [west, east]) {
    const u = f.length / 2;
    const atticBase = CENTRE + 0.89;
    f.box('stone', u, -0.87, CENTRE - 0.07, 5.54, 2.18, 4.20);
    f.segment('ivory', u, atticBase + 3.12, 5.82, 1.82, 1.64, -1.02, 1.49);
    f.segment('stone', u, atticBase + 3.23, 5.26, 1.44, 1.36, 0.471, 0.06);
    f.box('ivory', u, 0.35, atticBase + 3.11, 5.80, 0.39, 0.22);
    f.box('ivory', u, 0.35, atticBase - 0.14, 5.62, 0.39, 0.18);
    cartouche(f, u, 0.51, atticBase + 3.88, 0.55);
    for (const s of SIGN) {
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
    for (const a of [u - 7.05, u + 7.05]) {
      eye(f, a, CENTRE + 2.74, 0.65, -0.12);
      const [x, y] = f.point(a, -2.02);
      P.box('edge', x, y, CENTRE + 4.09, 3.45, 3.66, 1.07);
      P.dome('copper', x, y, CENTRE + 5.12, 1.71, 2.01, null, 24);
      P.at('edge', finial, x, y, CENTRE + 7.08, [1.22, 1.22, 1.88]);
    }
  }
  const lantern = P.wall([1.54, -2.32], [1.54, 1.44]);
  P.box('edge', -0.04, -0.44, CENTRE + 5.83, 3.2, 3.70, 2.22);
  P.hip('copper', -0.04, -0.44, CENTRE + 8.05, 3.75, 4.20, 1.02, 0.82, 1.02);
  for (const f of [lantern, P.wall([-1.64, 1.44], [-1.64, -2.32])]) {
    const c = opening(1.88, CENTRE + 6.02, 1.20, 1.79, 'arch');
    f.arch('shade', c.u, c.z, c.w, c.h, 0, 0.06);
    f.arch('wood', c.u, c.z + 0.10, c.w - 0.18, c.h - 0.17, 0.065, 0.054);
    archMoulding(f, 0.06, c, 0.10, 'joint');
  }
  P.at('edge', finial, -0.04, -0.44, CENTRE + 9.05, [0.68, 0.68, 1.02]);
}

const northWing = [[5.62, 21.34], [32.65, 21.55], [33.33, 43.12], [5.60, 44.16], [5.62, 21.34]];
const boulevardWing = [[30.98, -30.57], [50.62, -30.70], [50.77, -25.82], [49.73, -25.79],
  [51.26, 20.48], [52.31, 20.47], [52.51, 26.23], [51.72, 26.26], [52.07, 36.68],
  [52.85, 36.66], [53.04, 42.44], [33.33, 43.12], [30.98, -30.57]];
const southWing = [[5.78, -48.52], [63.82, -47.67], [64.19, -33.54], [5.74, -33.70], [5.78, -48.52]];
const southAnnex = [[50.63, -33.62], [64.18, -33.57], [64.22, -30.23], [63.10, -30.20],
  [61.80, -27.85], [59.43, -29.18], [51.58, -29.07], [50.63, -33.62]];

function curtainWall(f, z, height, from, to, bays, canopy = false) {
  const edges = spread(from, to, bays + 1);
  const levels = spread(z, z + height, 13);
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1], b = edges[i], u = (a + b) / 2;
    levels.slice(1).forEach((top, j) => {
      const bottom = levels[j];
      const mat = canopy && j % 4 !== 3 ? 'veil' : j % 4 === 3 ? 'atriumLight' : 'atrium';
      f.box(mat, u, -0.02, bottom + 0.029, b - a - 0.065, 0.105, top - bottom - 0.056);
    });
  }
  for (const level of levels) band(f, 'frame', level, 0.055, 0.15, from - 0.065, to + 0.065);
  for (const u of edges) f.box('frame', u, 0.092, z - 0.02, 0.105, 0.20, height + 0.12);
  for (const level of levels.filter((_, i) => i % 4 === 0)) band(f, 'frame', level - 0.095, 0.16, 0.24, from, to);
  if (!canopy) return;
  band(f, 'zinc', z + height, 0.32, 0.80, from, to);
  for (const u of spread(from, to, 8)) {
    f.box('frame', u, 0.57, z, 0.24, 0.44, height + 0.22);
    const a = f.point(u, 0.22), b = f.point(u, 2.68);
    f.parts.rod('frame', [...a, z + height + 0.28], [...b, z + height + 0.72], 0.059);
  }
  for (const u of spread(from, to, 29)) f.box('zinc', u, 1.53, z + height + 0.48, 0.06, 2.25, 0.07);
  for (const o of spread(0.39, 2.68, 6)) f.box('frame', (from + to) / 2, o, z + height + 0.27 + o * 0.16, to - from, 0.10, 0.095);
}

function atrium(P) {
  const eave = 20.08;
  const [court, east, street, west] = walls(P, northWing);
  for (const f of [east, west]) facing(f, eave, [], 'cladding');
  const a = 0.90, b = court.length - 0.90;
  for (const [from, to] of [[0, a], [b, court.length]]) {
    court.box('cladding', (from + to) / 2, -0.20, 0, to - from, 0.46, eave);
  }
  court.box('base', (a + b) / 2, -0.29, 0, b - a, 0.65, 0.56);
  curtainWall(court, 0.55, eave - 1.02, a, b, 13, true);
  const centre = (a + b) / 2;
  for (const level of [0.55, 5.19, 9.84, 14.45, 19.58]) {
    court.box('stone', centre, -6.75, level - 0.28, b - a, 11.84, 0.29);
    court.box('ivory', centre, -1.10, level - 0.22, b - a, 0.22, 0.20);
    if (level > 1 && level < 19) court.box('frame', centre, -1.2, level + 0.91, b - a, 0.08, 0.067);
  }
  court.box('cladding', centre, -12.64, 0, b - a, 0.32, eave);
  for (const u of spread(a + 0.2, b - 0.2, 8)) court.box('frame', u, -7.3, 0.44, 0.36, 0.43, eave - 0.79);
  // Служебната страна към север е по-затворена, с лента под покрива.
  const clerestory = opening(street.length / 2, 15.15, street.length - 3.40, 2.44);
  facing(street, eave, [clerestory], 'cladding');
  curtainWall(street, clerestory.z, clerestory.h, 1.70, street.length - 1.70, 12);
  P.prism('zinc', [northWing], eave - 0.21, 0.26);
  P.hip('zinc', 19.15, 32.60, eave + 0.04, 26.72, 22.06, 0.83, 24.00, 19.45);
  for (const u of spread(7.7, 30.63, 23)) P.box('zinc', u, 32.65, eave + 0.89, 0.06, 19.15, 0.07);
  P.box('cladding', 25.8, 34.4, eave + 0.92, 1.63, 1.38, 0.37);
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
    f.panel('shade', c.ring, -0.43, 0.20);
    const { u, z, w, h } = c;
    f.box('frame', u, -0.13, z + 0.025, w - 0.06, 0.135, h - 0.05);
    f.box('atrium', u, -0.056, z + 0.12, w - 0.24, 0.035, h - 0.24);
    if (w > 1.82) f.box('frame', u, -0.015, z + 0.12, 0.085, 0.06, h - 0.24);
    f.box('frame', u, -0.02, z + h * 0.7, w - 0.12, 0.055, 0.069);
  }
  courses(f, cuts, 1.13, height - 0.20, 0.72, 'paving');
  for (let z = 1.13, row = 0; z < height - 1; z += 0.72, row++) {
    for (let u = (row % 2 ? 0.46 : 0.94); u < f.length - 0.2; u += 1.85) {
      if (cuts.some((c) => Math.abs(c.u - u) < c.w / 2 + 0.03 && z + 0.72 > c.z && z < c.z + c.h)) continue;
      f.box('paving', u, 0.005, z, 0.022, 0.021, 0.72);
    }
  }
  band(f, 'zinc', height - 0.17, 0.19, 0.24);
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
  P.prism('zinc', [boulevardWing], eave - 0.18, 0.23);
  for (const f of faces) band(f, 'cladding', eave + 0.05, 0.72, 0.19);
  const deck = [[35.35, -11.88], [47.46, -12.02], [48.53, 20.70], [36.45, 21.10], [35.35, -11.88]];
  P.prism('planting', [deck], eave + 0.08, 0.08);
  P.box('paving', 45.4, 28.5, eave + 0.06, 10.4, 12.9, 0.14);
  P.box('cladding', 43.95, 34.35, eave + 0.15, 7.07, 3.69, 0.58);
  P.box('roof', 43.95, 34.35, eave + 0.73, 7.27, 3.89, 0.15);
  skylight(P, 41.07, 27.1, eave + 0.15, 6.99, 8.73, 6);
  skylight(P, 39.5, -17.45, eave + 0.15, 6.18, 4.77, 5);
  for (const [x, y, w, d] of [[39.8, -24.4, 4.8, 5.4], [46.0, -25.3, 2.15, 4.2], [38.8, 18.9, 3.78, 2.4]]) {
    P.box('frame', x, y, eave + 0.08, w, d, 0.76);
    for (const u of spread(x - w * 0.35, x + w * 0.35, 3)) {
      P.box('dark', u, y, eave + 0.847, w / 4.7, d * 0.65, 0.04);
      for (const a of spread(y - d * 0.27, y + d * 0.27, 7)) P.box('zinc', u, a, eave + 0.895, w / 4.95, 0.044, 0.02);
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
  hip(P, 35, -41.0, eave, 58.35, 14.67, 3.45, 51.45, 0.12, 'roof');
  P.prism('cladding', [southAnnex], 0, 3.06);
  P.prism('zinc', [southAnnex], 3.06, 0.21);
}

function courtyard(P) {
  const terrace = [[5.63, -20.76], [30.69, -20.71], [32.64, 21.36], [5.63, 21.36],
    [5.61, 10.00], [10.27, 10.00], [10.27, -10.90], [5.63, -10.90], [5.63, -20.76]];
  const pools = [rect(7.76, 11.6, -19.2, -14.9), rect(20.20, 26.18, -19.2, -14.9)];
  P.prism('cladding', [terrace, ...pools], 0, 0.55);
  for (const [x, y, w, d] of [[9.68, -17.05, 3.80, 4.25], [23.19, -17.05, 5.92, 4.25]]) {
    P.box('water', x, y, 0.31, w, d, 0.045);
    for (const s of SIGN) {
      P.box('pavingDark', x + s * (w / 2 + 0.07), y, 0.468, 0.20, d + 0.22, 0.10);
      P.box('pavingDark', x, y + s * (d / 2 + 0.07), 0.468, w + 0.28, 0.20, 0.10);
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
      const mat = (i * 7 + j * 3) % 11 < 3 ? 'pavingDark' : 'paving';
      P.box(mat, (a + b) / 2, y, 0.55, b - a, 1.27, 0.018);
    }
  }
  for (const [x, y, w, d] of [[18.3, 18.90, 19.6, 1.82], [28.58, 1.72, 1.69, 27.24]]) {
    P.box('pavingDark', x, y, 0.56, w + 0.14, d + 0.14, 0.22);
    P.box('planting', x, y, 0.76, w, d, 0.19);
  }
  for (const [x, y] of [...spread(9.70, 26.80, 6).map((x) => [x, 18.92]),
    ...spread(-9.85, 13.41, 5).map((y) => [28.56, y])]) {
    P.rod('wood', [x, y, 0.76], [x, y, 2.80], 0.076);
    for (const [u, v, h] of [[0, 0, 0], [0.30, 0.18, 0.18], [-0.28, 0.14, 0.24], [0.10, -0.31, 0.19]]) {
      P.world.sphere('planting', x + u, y + v, 2.98 + h, 0.49, 0.46, 0.44);
    }
  }
  for (let i = 0; i < 3; i++) P.box('pavingDark', 18.70, 14.42 + i * 0.36, 0.55 + i * 0.12, 15.1, 0.37, 0.14);
  for (const [i, [x, y, h, direction]] of [[16.1, 7.7, 2.62, 0.4], [17.02, 8.09, 2.35, -0.1],
    [16.97, -5.70, 1.85, 0.25], [25.05, 3.18, 2.40, -0.20], [24.32, -11.96, 1.62, 0.3],
    [15.07, -12.61, 1.41, 0.9]].entries()) {
    const f = P.wall([x, y], [x + Math.cos(direction), y + Math.sin(direction)]);
    P.turned('base', x, y, 0.568, 0.70, 0.79, 0.25, direction);
    figure(f, 'bronze', 0, 0, 0.818, h, i);
  }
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
