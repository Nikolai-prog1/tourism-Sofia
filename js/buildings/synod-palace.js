import * as THREE from '../../vendor/three/three.module.js';
import { lathe, localPlan, outline, Parts, spread } from './kit.js?v=a4b34140';
import { arcBand, archPoints } from './nevsky-domes.js?v=a4b34140';
import { ceramics } from './synod-ceramics.js?v=a4b34140';
import { roof } from './synod-roof.js?v=a4b34140';

// Портикът гледа към градината на ул. „Оборище“.
export const view = { bearing: 207, pitch: 66, maxZoom: 18.9 };

const AXIS = -11;
const EAVES = 12.32;
const FRONT_CORNICE = 13.42;
const ANNEX_EAVES = 9.40;
const APSE_EAVES = 9.76;
const COURT = [-5.25, -6.8, 5.98, 4.05];
const palette = {
  plaster: '#d8c59d',
  courtWall: '#ccbdac',
  brick: '#a96b54',
  brickJoint: '#b59474',
  stone: '#cfc7b3',
  trim: '#e5dcc9',
  ochre: '#ab8864',
  granite: '#a5a094',
  shade: '#43423c',
  glass: { color: '#354750', roughness: 0.33 },
  upperGlass: { color: '#52626d', roughness: 0.33 },
  roofGlass: { color: '#8caaa9', roughness: 0.34 },
  wood: '#4c403b',
  iron: { color: '#393a3c', roughness: 0.52, metalness: 0.28 },
  glaze: '#49675f',
  copper: { color: '#80a898', roughness: 0.49, metalness: 0.22 },
  copperSeam: '#4d7166',
  lead: '#696b66',
  ridge: '#9b5b45',
};

const brickRanges = [
  [1.32, 0.22, 3], [2.19, 0.23, 3], [3.07, 0.23, 3], [3.95, 0.22, 3], [4.83, 0.22, 3],
  [6.09, 0.12, 2], [6.78, 0.12, 2], [7.47, 0.12, 2], [8.16, 0.12, 2],
  [8.85, 0.12, 2], [9.54, 0.12, 2], [10.23, 0.12, 2], [10.92, 0.12, 2], [11.60, 0.12, 2],
];
const joint = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ironRing = new THREE.TorusGeometry(0.5, 0.075, 5, 12).rotateX(-Math.PI / 2);
const flatRing = new THREE.RingGeometry(0.432, 0.5, 12).rotateX(-Math.PI / 2);

function rectangle(a, b, low, high) {
  return [[a, low], [b, low], [b, high], [a, high]];
}

function archOrRectangle({ u, z, w, h, kind }) {
  return kind === 'cellar' || kind === 'square'
    ? rectangle(u - w / 2, u + w / 2, z, z + h)
    : archPoints(u, z, w, h, 16);
}

function courtRing() {
  const [x0, y0, x1, y1] = COURT;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
}

function wallTop(f) {
  const [x, y] = f.mid;
  if (y > 18.7 && Math.abs(x) < 6.2) return FRONT_CORNICE;
  if (x < -15 || y < -18) return ANNEX_EAVES;
  if (x > 14 && y > -11.2 && y < -4.95) return APSE_EAVES;
  return EAVES;
}

function strip(f, material, a, b, z, h, out, depth) {
  if (b - a > 0.005) f.box(material, (a + b) / 2, out, z, b - a, depth, h);
}

function cornice(f, top, a = 0, b = f.length) {
  for (const [material, below, h, out, depth] of [
    ['shade', 0.42, 0.18, 0.055, 0.24], ['stone', 0.31, 0.14, 0.12, 0.38],
    ['trim', 0.192, 0.096, 0.177, 0.46], ['stone', 0.098, 0.053, 0.203, 0.50],
    ['lead', 0.049, 0.055, 0.21, 0.54],
  ]) strip(f, material, a - 0.075, b + 0.075, top - below, h, out, depth);
  const count = Math.floor((b - a) / 0.57);
  for (const u of spread(a + 0.31, b - 0.31, count)) {
    f.box('stone', u, 0.145, top - 0.423, 0.16, 0.31, 0.16);
  }
}

// Тухлените редове спират пред отворите. Дъгите на прозорците остават вкопани в зида.
function courses(f, top, openings, joints) {
  function run(from, to, z, h, rows) {
    if (to - from < 0.014) return;
    const uMid = (from + to) / 2, width = to - from;
    f.shape('brickJoint', joint, uMid, 0.019, z + h / 2, [width, 1, h]);
    for (let row = 0; row < rows; row++) {
      const base = z + h * row / rows + 0.005, height = h / rows - 0.012;
      f.shape('brick', joint, uMid, 0.024, base + height / 2, [width, 1, height]);
      if (!joints) continue;
      for (let u = (Math.floor(from / 0.32) + 1) * 0.32 - (row % 2) * 0.16; u < to - 0.018; u += 0.32) {
        if (u > from + 0.018) f.shape('brickJoint', joint, u, 0.026, base + height / 2, [0.010, 1, height]);
      }
    }
  }

  for (const [z, h, rows] of brickRanges) {
    if (z + h > top - 0.43) break;
    const active = openings.filter((o) => o.z < z + h && o.z + o.h > z);
    let start = 0;
    for (const opening of active) {
      const { u, w, kind } = opening;
      const spring = opening.z + opening.h - w / 2;
      const above = Math.max(0, z - spring);
      const half = kind === 'square' ? w / 2 : Math.sqrt(Math.max(0, (w / 2) ** 2 - above ** 2));
      run(start, u - half - 0.025, z, h, rows);
      start = u + half + 0.025;
    }
    run(start, f.length, z, h, rows);
  }
}

function archInlay(f, material, u, spring, r0, r1, out, start, end, steps) {
  const positions = [], normals = [], indices = [];
  for (let i = 0; i <= steps; i++) {
    const theta = THREE.MathUtils.lerp(start, end, i / steps);
    for (const r of [r0, r1]) {
      positions.push(...f.point(u + r * Math.cos(theta), out), spring + r * Math.sin(theta));
      normals.push(...f.n, 0);
    }
    if (i < steps) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  f.parts.own(material, geometry, new THREE.Matrix4());
}

function voussoirs(f, u, spring, r, border, out, depth, accent) {
  const count = r > 0.55 ? 13 : 9;
  const step = Math.PI / count;
  arcBand(f, 'stone', u, spring, r, r + border, out, depth, 0, Math.PI, count);
  for (let i = 0; i < count; i++) {
    const angle = i * step;
    const material = accent && i % 3 === 1 ? 'ochre' : 'trim';
    archInlay(f, material, u, spring, r + 0.023, r + border - 0.012, out + depth + 0.0015,
      angle + 0.008, angle + step - 0.008, 2);
  }
  arcBand(f, 'stone', u, spring, r - 0.014, r + 0.042, out + depth - 0.01, 0.040, 0, Math.PI, count);
}

function plinth(f, openings) {
  const holes = openings.filter((o) => o.kind === 'cellar').map(archOrRectangle);
  const door = openings.find((o) => o.kind === 'door');
  const spans = door ? [[0, door.u - door.w / 2], [door.u + door.w / 2, f.length]] : [[0, f.length]];
  if (door) f.box('granite', door.u, 0.04, 0.14, door.w, 0.126, door.z - 0.14);
  for (const [a, b] of spans) {
    f.panel('granite', rectangle(a, b, 0.14, 1.10), 0.012, 0.075, 0, holes);
    for (const [z, h] of [[0.38, 0.017], [0.76, 0.017]]) {
      let from = a;
      for (const opening of openings.filter((o) => o.kind === 'cellar' && o.z < z + h && o.z + o.h > z)) {
        strip(f, 'stone', from, opening.u - opening.w / 2, z, h, 0.087, 0.014);
        from = opening.u + opening.w / 2;
      }
      strip(f, 'stone', from, b, z, h, 0.087, 0.014);
    }
    strip(f, 'stone', a - 0.05, b + 0.05, 0.98, 0.16, 0.088, 0.25);
    strip(f, 'trim', a - 0.06, b + 0.06, 1.13, 0.095, 0.107, 0.28);
  }
}

function lozenge(f, u, z, radius) {
  f.shape('iron', flatRing, u, 0.022, z, [radius, 1, radius]);
}

function grille(f, u, z, w, h) {
  const spring = z + h - w / 2;
  for (const x of spread(-w * 0.4, w * 0.4, 7)) {
    const height = spring + Math.sqrt((w / 2) ** 2 - x ** 2) - z - 0.08;
    f.box('iron', u + x, -0.005, z + 0.04, 0.022, 0.055, height);
    lozenge(f, u + x, spring - 0.16, 0.111);
  }
  f.box('iron', u, 0.002, spring - 0.18, w - 0.05, 0.048, 0.026);
}

function sash(f, u, z, w, h, bars = false, square = false, out = -0.248) {
  const glass = { u: 0, z: -0.015, w: w + 0.029, h: h + 0.045, kind: square ? 'square' : 'window' };
  const points = archOrRectangle(glass).map(([x, y]) => new THREE.Vector2(x, -y));
  const pane = new THREE.ShapeGeometry(new THREE.Shape(points)).rotateX(-Math.PI / 2);
  f.parts.own(z > 6 && !square ? 'upperGlass' : 'glass', pane, f.matrix(u, out, z));
  const spring = square ? z + h * 0.71 : z + h - w / 2;
  f.box('wood', u, out + 0.022, z + 0.025, 0.069, 0.084, h - 0.065);
  f.box('wood', u, out + 0.034, spring - 0.04, w - 0.07, 0.09, 0.083);
  f.box('wood', u, out + 0.056, z + 0.024, w, 0.105, 0.077);
  if (bars) grille(f, u, z, w, h);
}

function windowStone(f, u, z, w, h, accent = false, o = 0, border = 0.16) {
  const spring = z + h - w / 2;
  if (border < 0.10) arcBand(f, 'trim', u, spring, w / 2, w / 2 + border, o, 0.125, 0, Math.PI, 12);
  else voussoirs(f, u, spring, w / 2, border, o, 0.138, accent);
  for (const side of [-1, 1]) {
    f.box('stone', u + side * (w / 2 + border * 0.29), o + 0.014, z, border * 0.62, 0.15, spring - z);
    f.box('trim', u + side * (w / 2 + border * 0.16), o + 0.075, z, border * 0.25, 0.11, spring - z);
    f.box('stone', u + side * w * 0.36, o + 0.083, z - 0.22, 0.16, 0.29, 0.19);
  }
  f.box('stone', u, o + 0.122, z - 0.084, w + border * 2.2, 0.38, 0.114);
}

function cellar(f, { u, z, w, h }) {
  f.box('shade', u, -0.26, z, w, 0.09, h);
  for (const x of spread(u - w * 0.36, u + w * 0.36, 5)) {
    f.box('iron', x, -0.033, z + 0.025, 0.023, 0.047, h - 0.05);
  }
  f.box('stone', u, 0.041, z - 0.045, w + 0.19, 0.196, 0.087);
}

function ribbonRun(f, decor, from, to, z, h, size = 0.74, brackets = true) {
  if (to - from < 0.2) return;
  strip(f, 'glaze', from, to, z, h, 0.045, 0.124);
  const count = Math.max(1, Math.round((to - from) / size));
  const step = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * step;
    decor.tile(f, 'ribbon', u, z + 0.026, step - 0.046, h - 0.052, 0.109);
    if (brackets && i) f.box('stone', from + i * step, 0.12, z - 0.019, 0.09, 0.16, h + 0.04);
  }
}

function ceramicArcade(f, decor, from, to, z, nominal = 0.57, h = 0.56) {
  if (to - from < 0.43) return;
  const count = Math.max(1, Math.round((to - from) / nominal));
  const step = (to - from) / count;
  strip(f, 'stone', from, to, z - 0.035, h + 0.06, 0.036, 0.15);
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * step, w = step * 0.73;
    const outline = archPoints(u, z, w, h, 8);
    f.panel('glaze', outline, 0.113, 0.034);
    decor.tile(f, 'palmette', u, z, w, h, 0.15, outline);
    const spring = z + h - w / 2;
    archInlay(f, 'ochre', u, spring, w / 2, w / 2 + 0.046, 0.155, 0, Math.PI, 8);
    for (const side of [-1, 1]) {
      f.box('glaze', u + side * (w / 2 + 0.033), 0.143, z, 0.06, 0.098, spring - z);
    }
  }
}

function facade(f, top, openings, decor, { court = false, front = false, ornate = false } = {}) {
  const holes = openings.map(archOrRectangle);
  f.panel(court ? 'courtWall' : 'plaster', rectangle(0, f.length, 0.12, top), -0.42, 0.42, 0, holes);
  if (court) {
    strip(f, 'stone', 0, f.length, 5.42, 0.10, 0.058, 0.15);
    strip(f, 'granite', 0, f.length, 0.14, 0.82, 0.043, 0.10);
  } else {
    plinth(f, openings);
    courses(f, top, openings, ornate || front);
    const border = top >= EAVES ? 5.54 : top === ANNEX_EAVES ? 4.77 : 5.44;
    strip(f, 'stone', -0.055, f.length + 0.055, border + 0.24, 0.144, 0.09, 0.35);
    strip(f, 'trim', -0.065, f.length + 0.065, border + 0.37, 0.072, 0.14, 0.37);
    strip(f, 'stone', 0, f.length, border - 0.072, 0.07, 0.065, 0.23);
    if (ornate || front) ribbonRun(f, decor, 0, f.length, border, 0.24);
    if (ornate && top >= EAVES) {
      ribbonRun(f, decor, 0, f.length, top - 1.28, 0.18, 0.56, false);
      ceramicArcade(f, decor, 0, f.length, top - 1.02);
    }
  }
  if (!front) cornice(f, top);
}

function sideOpenings(f, top, court, ornate) {
  const length = f.length;
  if (length < 2.36) return [];
  const count = Math.max(1, Math.round(length / (court ? 3.25 : ornate ? 4.25 : 3.63)));
  const centers = spread(length / count / 2, length - length / count / 2, count);
  const annex = top === ANNEX_EAVES, apse = top === APSE_EAVES;
  const w = Math.min(1.40, length / count * 0.48);
  return centers.flatMap((u) => {
    const upper = ornate && f.n[0] > 0.45 && length > 7 ? 'twin' : court ? 'square' : 'window';
    const height = annex ? 2.02 : apse ? 2.29 : 3.02;
    const sill = annex ? 5.25 : apse ? 5.58 : court ? 6.42 : 6.57;
    return [
      ...(!court && !apse && length > 3.6 ? [{ u, z: 0.26, w: w * 0.87, h: 0.56, kind: 'cellar' }] : []),
      { u, z: annex ? 1.43 : 1.76, w: w * 0.92, h: annex ? 2.55 : 3.13, kind: court ? 'square' : 'window' },
      { u, z: sill, w: upper === 'twin' ? w * 1.38 : w, h: height, kind: upper },
    ];
  }).sort((a, b) => a.u - b.u);
}

function groupWindow(f, decor, opening) {
  const { u, z, w, h, kind } = opening;
  const centre = kind === 'triple', wide = w > 2.2;
  const pane = wide ? 0.80 : 0.62, step = pane * 0.57;
  const panes = centre ? [
    { u: u - 0.73, z: z + 0.08, w: 0.46, h: h - 0.97 },
    { u, z: z + 0.08, w: 0.75, h: h - 0.40 },
    { u: u + 0.73, z: z + 0.08, w: 0.46, h: h - 0.97 },
  ] : [u - step, u + step].map((x) => ({ u: x, z: z + 0.08, w: pane, h: h - (wide ? 0.83 : 0.67) }));
  f.panel('stone', archOrRectangle(opening), -0.084, 0.119, 0, panes.map(archOrRectangle));
  const radius = w / 2, spring = z + h - radius;
  const xs = spread(u - radius + 0.037, u + radius - 0.037, 31);
  const upper = xs.map((x) => [x, spring + Math.sqrt(radius ** 2 - (x - u) ** 2) - 0.025]);
  const lower = upper.map(([x, top]) => {
    let bottom = spring - 0.095;
    for (const pane of panes) {
      const r = pane.w / 2 + 0.054, dx = Math.abs(x - pane.u);
      if (dx < r) bottom = Math.max(bottom, pane.z + pane.h - pane.w / 2 + Math.sqrt(r ** 2 - dx ** 2));
    }
    return [x, Math.min(top - 0.026, bottom)];
  });
  const panel = [...lower, ...upper.slice().reverse()];
  f.panel('glaze', panel, 0.034, 0.027);
  decor.tile(f, 'ribbon', u, spring - 0.095, w, radius + 0.095, 0.063, panel);
  windowStone(f, u, z, w, h, true, 0.026, wide ? 0.226 : 0.195);
  for (const p of panes) {
    windowStone(f, p.u, p.z, p.w, p.h, false, -0.02, 0.067);
    sash(f, p.u, p.z, p.w, p.h, false, false, -0.068);
  }
  for (const x of centre ? [u - 0.78, u + 0.78] : [u]) {
    const r = centre ? 0.161 : wide ? 0.211 : 0.155;
    const base = z + h - (centre ? 0.92 : 0.67);
    const circle = Array.from({ length: 20 }, (_, i) => {
      const a = i * Math.PI / 10;
      return [x + r * Math.cos(a), base + r + r * Math.sin(a)];
    });
    decor.tile(f, 'rosette', x, base, 2 * r, 2 * r, 0.037, circle);
    arcBand(f, 'trim', x, base + r, r, r + 0.028, 0.035, 0.051, 0, Math.PI);
    arcBand(f, 'trim', x, base + r, r, r + 0.028, 0.035, 0.051, Math.PI, 2 * Math.PI);
  }
}

function sideFacade(f, top, decor, court = false) {
  const ornate = !court && top === EAVES && (f.n[1] > 0.34 || f.n[0] > 0.35);
  const openings = sideOpenings(f, top, court, ornate);
  facade(f, top, openings, decor, { court, ornate });
  for (const opening of openings) {
    const { u, z, w, h, kind } = opening;
    if (kind === 'cellar') cellar(f, opening);
    else if (kind === 'twin') groupWindow(f, decor, opening);
    else {
      if (kind === 'square') {
        f.box('stone', u, 0.035, z - 0.081, w + 0.27, 0.26, 0.12);
        f.box('trim', u, 0.046, z + h, w + 0.16, 0.17, 0.088);
      } else {
        windowStone(f, u, z, w, h, ornate);
        if (ornate && z > 6 && f.n[1] > 0.7) {
          decor.tile(f, 'ribbon', u, z - 0.60, w + 0.025, 0.41, 0.039);
        }
      }
      sash(f, u, z, w, h, ornate && z < 5, kind === 'square');
    }
  }
  if (f.mid[1] > 18 && f.n[1] > 0.9 && f.length > 6) {
    downpipe(f, f.mid[0] > 0 ? 0.27 : f.length - 0.27, top);
  }
}

function downpipe(f, u, top) {
  const [x, y] = f.point(u, 0.155);
  const [tx, ty] = f.point(u, 0.47);
  f.parts.rod('lead', [x, y, 0.95], [x, y, top - 0.88], 0.069);
  f.parts.rod('lead', [x, y, top - 0.91], [tx, ty, top - 0.51], 0.073);
  f.parts.rod('lead', [tx, ty, top - 0.54], [tx, ty, top - 0.15], 0.076);
  for (const z of spread(1.37, top - 1.15, 5)) {
    f.column('lead', u, 0.155, z, 0.084, 0.041);
    f.box('lead', u, 0.067, z, 0.161, 0.19, 0.05);
  }
}

function profileStrip(f, material, points, height, out, depth) {
  f.panel(material, [...points, ...points.slice().reverse().map(([u, z]) => [u, z - height])], out, depth);
}

function frontCrown(f, decor) {
  const centre = f.length / 2;
  const w = 3.75, half = w / 2, rise = 1.065;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const curve = spread(-half, half, 31).map((u) => [centre + u, FRONT_CORNICE + rise - radius + Math.sqrt(radius ** 2 - u ** 2)]);
  const left = centre - half, right = centre + half;
  f.panel('stone', [[left, 11.99], [right, 11.99], ...curve.slice().reverse()], -0.22, 0.28);
  cornice(f, FRONT_CORNICE, 0, left);
  cornice(f, FRONT_CORNICE, right, f.length);
  for (const [material, lower, h, out, depth] of [
    ['shade', 0.125, 0.31, 0.08, 0.32], ['stone', 0.105, 0.18, 0.2, 0.31],
    ['trim', 0.048, 0.108, 0.242, 0.27], ['lead', 0, 0.057, 0.252, 0.282],
  ]) profileStrip(f, material, curve.map(([u, z]) => [u, z - lower]), h, out, depth);
  for (const u of spread(-half * 0.91, half * 0.91, 8)) {
    const z = FRONT_CORNICE + rise - radius + Math.sqrt(radius ** 2 - u ** 2);
    f.box('stone', centre + u, 0.16, z - 0.403, 0.173, 0.32, 0.209);
  }

  const iw = 2.12, iz = 12.02, ih = 1.70, spring = iz + ih - iw / 2;
  const image = archPoints(centre, iz, iw, ih, 28);
  f.arch('glaze', centre, iz - 0.1, iw + 0.49, ih + 0.34, 0.064, 0.073);
  decor.tile(f, 'icon', centre, iz, iw, ih, 0.14, image);
  arcBand(f, 'ochre', centre, spring, iw / 2, iw / 2 + 0.051, 0.132, 0.054, 0, Math.PI, 24);
  arcBand(f, 'glaze', centre, spring, iw / 2 + 0.075, iw / 2 + 0.24, 0.119, 0.063, 0, Math.PI, 24);
  for (const angle of spread(0.13, Math.PI - 0.13, 13)) {
    const r = iw / 2 + 0.157;
    f.sphere('brick', centre + r * Math.cos(angle), 0.175, spring + r * Math.sin(angle), 0.043, 0.027, 0.043);
  }
  for (const side of [-1, 1]) {
    const u = centre + side * 1.48;
    decor.tile(f, 'rosette', u, 12.062, 0.415, 0.415, 0.105);
    f.box('stone', centre + side * 1.79, 0.10, 11.94, 0.101, 0.21, 0.78);
  }
  ceramicArcade(f, decor, 0.12, left - 0.045, 12.006, 0.58, 0.68);
  ceramicArcade(f, decor, right + 0.045, f.length - 0.12, 12.006, 0.58, 0.68);

  const signWidth = 3.74, lineZ = 11.33;
  strip(f, 'trim', -0.065, f.length + 0.065, lineZ - 0.078, 0.116, 0.093, 0.27);
  strip(f, 'trim', -0.065, f.length + 0.065, lineZ + 0.488, 0.098, 0.104, 0.27);
  f.box('stone', centre, 0.034, lineZ, signWidth, 0.143, 0.50);
  decor.tile(f, 'sign', centre, lineZ + 0.011, signWidth - 0.09, 0.477, 0.108);
  ribbonRun(f, decor, 0.11, centre - signWidth / 2 - 0.07, lineZ, 0.50, 0.74, false);
  ribbonRun(f, decor, centre + signWidth / 2 + 0.07, f.length - 0.11, lineZ, 0.50, 0.74, false);

  const endCap = lathe([[0, 0], [0.39, 0], [0.39, 0.13], [0.30, 0.37], [0.17, 0.55], [0.14, 0.64], [0.075, 0.74], [0, 0.78]], 18);
  for (const u of [0.57, f.length - 0.57]) {
    f.box('stone', u, -0.29, FRONT_CORNICE - 0.11, 0.80, 0.54, 0.22);
    f.shape('stone', endCap, u, -0.26, FRONT_CORNICE + 0.08, [1, 0.72, 0.89]);
  }
}

function portal(f, { u, z, w, h }) {
  const spring = z + h - w / 2;
  voussoirs(f, u, spring, w / 2, 0.29, -0.019, 0.17, true);
  sash(f, u, z, w, h);
  for (const side of [-1, 1]) {
    const x = u + side * w * 0.25, leaf = w * 0.5 - 0.035;
    f.box('iron', x, -0.124, z, leaf, 0.20, spring - z - 0.21);
    f.box('wood', u + side * (w / 2 + 0.043), 0.024, z, 0.14, 0.159, spring - z);
    for (const y of spread(z + 0.16, spring - 0.93, 3)) {
      f.box('shade', x, -0.012, y, leaf - 0.14, 0.052, 0.6);
      const a = x - (leaf - 0.13) / 2, b = 2 * x - a;
      strip(f, 'wood', a, b, y, 0.044, 0.022, 0.026);
      strip(f, 'wood', a, b, y + 0.57, 0.035, 0.022, 0.027);
      for (const s of [-1, 1]) {
        f.box('wood', x + s * (leaf - 0.15) / 2, 0.023, y + 0.02, 0.037, 0.045, 0.57);
      }
      f.shape('wood', ironRing, x, 0.033, y + 0.296, [0.43, 0.14, 0.44]);
      f.sphere('iron', x, 0.047, y + 0.298, 0.073, 0.025, 0.072);
    }
  }
  f.box('ochre', u + 0.09, 0.037, z + 1.23, 0.036, 0.085, 0.19);
  f.box('ochre', u + 0.15, 0.075, z + 1.29, 0.142, 0.044, 0.036);
  f.box('shade', u, 0.056, spring - 0.20, 0.48, 0.08, 0.147);
}

function middleFacade(f, decor) {
  const centre = f.length / 2, step = 3.03;
  const lower = [
    { u: centre - step, z: 1.22, w: 1.58, h: 2.95, kind: 'window' },
    { u: centre, z: 0.59, w: 1.78, h: 3.71, kind: 'door' },
    { u: centre + step, z: 1.22, w: 1.58, h: 2.95, kind: 'window' },
  ];
  const upper = [centre - step, centre, centre + step].map((u) => ({
    u, z: 6.61, w: 2.49, h: u === centre ? 3.56 : 3.48, kind: u === centre ? 'triple' : 'twin',
  }));
  facade(f, FRONT_CORNICE, [...lower, ...upper].sort((a, b) => a.u - b.u), decor, { front: true });
  for (const o of lower) {
    if (o.kind === 'door') portal(f, o);
    else {
      windowStone(f, o.u, o.z, o.w, o.h, true, 0, 0.235);
      sash(f, o.u, o.z, o.w, o.h, true);
    }
  }
  for (const o of upper) groupWindow(f, decor, o);
  frontCrown(f, decor);
}

const columnBase = lathe([[0.39, 0], [0.39, 0.094], [0.342, 0.124], [0.335, 0.179],
  [0.305, 0.214], [0.309, 0.263], [0.275, 0.298], [0.276, 0.34]], 22);
const shaft = lathe([[0.277, 0], [0.276, 0.36], [0.271, 0.64], [0.249, 1]], 20);
const capital = lathe([[0.25, 0], [0.279, 0.04], [0.278, 0.10], [0.31, 0.168],
  [0.359, 0.247], [0.378, 0.34], [0.38, 0.42]], 18);

function column(f, u, out, z, spring) {
  f.box('granite', u, out, z, 0.73, 0.73, 0.105);
  f.shape('granite', columnBase, u, out, z + 0.105);
  f.shape('granite', shaft, u, out, z + 0.43, [1, 1, spring - z - 0.89]);
  f.shape('stone', capital, u, out, spring - 0.46);
  f.box('stone', u, out, spring - 0.13, 0.76, 0.73, 0.093);
  f.box('trim', u, out, spring - 0.071, 0.83, 0.80, 0.069);
  // Каменоделските волути са по челото и отстрани на капитела.
  for (const [a, b, c, d] of [
    [u - 0.37, out + 0.321, u + 0.37, out + 0.321],
    [u - 0.315, out - 0.28, u - 0.315, out + 0.28],
    [u + 0.315, out + 0.28, u + 0.315, out - 0.28],
  ]) {
    const face = f.wall(a, b, c, d), mid = face.length / 2;
    arcBand(face, 'trim', mid, spring - 0.173, 0.14, 0.176, 0.018, 0.046, Math.PI, 2 * Math.PI, 10);
    for (const s of [-1, 1]) {
      const x = mid + s * 0.18;
      arcBand(face, 'trim', x, spring - 0.175, 0.066, 0.091, 0.023, 0.048, Math.PI, 2 * Math.PI, 8);
      face.box('trim', x - s * 0.071, 0.044, spring - 0.173, 0.035, 0.065, 0.071);
    }
    face.sphere('stone', mid, 0.076, spring - 0.265, 0.042, 0.04, 0.08);
  }
}

function porchArch(f, u, out, spring, width, rise) {
  const half = width / 2, r = half - 0.275;
  const capRadius = (half ** 2 + rise ** 2) / (2 * rise);
  const rim = spread(-half, half, 27).map((x) => [u + x, spring + rise + 0.88 - capRadius + Math.sqrt(capRadius ** 2 - x ** 2)]);
  const intrados = spread(Math.PI, 0, 27).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)]);
  f.panel('stone', [[u - half, spring], ...intrados, [u + half, spring], ...rim.slice().reverse()], out - 0.23, 0.42);
  voussoirs(f, u, spring, r, 0.30, out + 0.175, 0.041, false);
  profileStrip(f, 'trim', rim, 0.095, out + 0.171, 0.122);
  profileStrip(f, 'stone', rim.map(([x, z]) => [x, z - 0.093]), 0.128, out + 0.178, 0.099);
  profileStrip(f, 'copperSeam', rim.map(([x, z]) => [x, z + 0.026]), 0.05, out + 0.183, 0.139);
}

function sailVault(f, u, depth, step, spring) {
  const positions = [], cover = [], indices = [], n = 12;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = 2 * i / n - 1, y = 2 * j / n - 1;
    const point = f.point(u + x * step / 2, 0.13 + j / n * (depth - 0.06));
    const z = spring + 1.235 * Math.sqrt(Math.max(0, 2 - x * x - y * y)) - 0.034;
    positions.push(...point, z);
    cover.push(...point, z + 0.115);
    if (i < n && j < n) {
      const a = j * (n + 1) + i, b = a + n + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  f.parts.own('courtWall', geometry, new THREE.Matrix4());
  const metal = new THREE.BufferGeometry();
  metal.setAttribute('position', new THREE.Float32BufferAttribute(cover, 3));
  metal.setIndex(indices.slice().reverse());
  metal.computeVertexNormals();
  f.parts.own('copper', metal, new THREE.Matrix4());
}

const domeProfile = [[1, 0], [0.978, 0.15], [0.893, 0.40], [0.765, 0.61], [0.58, 0.78], [0.35, 0.92], [0.135, 0.985], [0, 1]];
const cupola = lathe(domeProfile, 32);
const finial = lathe([[0.095, 0], [0.076, 0.053], [0.097, 0.093], [0.086, 0.147], [0.042, 0.205], [0.011, 0.266]], 14);

function porchDome(f, u, out) {
  const z = 5.53, r = 1.30, depth = 1.24, h = 1.05;
  f.column('copperSeam', u, out, z - 0.14, r * 0.986, 0.152);
  f.shape('copper', cupola, u, out, z, [r, depth, h]);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const rib = domeProfile.map(([radius, z0]) => new THREE.Vector3(
      ...f.point(u + r * radius * Math.cos(angle), out + depth * radius * Math.sin(angle)), z + z0 * h + 0.008,
    ));
    f.parts.own('copperSeam', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 12, 0.014, 5, false), new THREE.Matrix4());
  }
  f.shape('copperSeam', finial, u, out, z + h - 0.036);
}

function portico(f) {
  const centre = f.length / 2, step = 3.03, spring = 3.91, depth = 2.92;
  const left = centre - step * 1.5, right = centre + step * 1.5;
  f.box('granite', centre, 1.43, 0, right - left + 0.78, 3.12, 0.196);
  for (const [i, reach] of [1.01, 0.77, 0.52].entries()) {
    f.box('stone', centre, reach / 2, 0.188, 2.01, reach, 0.131 * (i + 1));
  }
  for (const [i, u] of spread(left, right, 4).entries()) {
    column(f, u, depth, 0.19, spring);
    column(f, u, 0.134, 0.19, spring);
    if (i === 0 || i === 3) {
      const side = i === 0 ? f.wall(u, 0.134, u, depth) : f.wall(u, depth, u, 0.134);
      porchArch(side, side.length / 2, 0, spring, side.length, 0.655);
    } else {
      const cross = f.wall(u, 0.134, u, depth);
      arcBand(cross, 'stone', cross.length / 2, spring, 1.237, 1.518, -0.173, 0.36);
      arcBand(cross, 'trim', cross.length / 2, spring, 1.211, 1.265, 0.162, 0.05);
    }
  }
  for (const u of [centre - step, centre, centre + step]) {
    porchArch(f, u, depth, spring, step, 0.915);
    sailVault(f, u, depth, step, spring);
    porchDome(f, u, 1.48);
    const point = f.point(u, 1.61);
    f.parts.rod('iron', [...point, 4.93], [...point, 5.49], 0.012);
    f.shape('iron', ironRing, u, 1.61, 4.84, [0.20, 0.15, 0.23]);
  }
}

function returnWall(f, top, base, decor) {
  f.panel('plaster', rectangle(0, f.length, base - 0.12, top), -0.22, 0.37);
  for (const [z, h] of brickRanges) {
    if (z > base && z < top - 0.39) strip(f, 'brick', 0, f.length, z, h, 0.155, 0.058);
  }
  ribbonRun(f, decor, 0, f.length, top - 0.98, 0.20, 0.64, false);
  cornice(f, top);
}

function courtyardFloor(P) {
  const [west, south, east, north] = COURT;
  for (let y = south + 0.08; y < north - 0.2; y += 0.82) {
    const shift = Math.round((y - south) / 0.82) % 2 * 0.61;
    for (let x = west + 0.08 - shift; x < east - 0.16; x += 1.22) {
      const a = Math.max(x, west + 0.077), b = Math.min(x + 1.20, east - 0.08);
      const d = Math.min(0.80, north - y - 0.076);
      if (b - a > 0.05) P.box('courtWall', (a + b) / 2, y + d / 2, 0.16, b - a, d, 0.035);
    }
  }
}

export function build(footprint) {
  const plan = localPlan(footprint, AXIS);
  if (!plan?.length) return null;
  const P = new Parts(palette);
  const outer = outline(P, plan[0]);
  const front = outer.find((f) => f.mid[1] > 19 && f.length > 8);
  if (!front) return null;
  const decor = ceramics();

  P.prism('granite', plan, 0, 0.16);
  P.prism('courtWall', [plan[0], courtRing()], 5.36, 0.19);
  courtyardFloor(P);
  for (const f of outer) if (f !== front) sideFacade(f, wallTop(f), decor);
  for (const f of outline(P, courtRing(), 0, true)) sideFacade(f, EAVES, decor, true);
  returnWall(P.wall([-13.68, -9.70], [-13.68, -16.37]), EAVES, ANNEX_EAVES, decor);
  returnWall(P.wall([-13.68, -16.37], [-10.80, -16.37]), EAVES, ANNEX_EAVES, decor);
  returnWall(P.wall([13.74, -11.12], [13.74, -5.08]), EAVES, APSE_EAVES, decor);
  middleFacade(front, decor);
  portico(front);

  const tiles = roof(P, EAVES, COURT, ANNEX_EAVES, APSE_EAVES);
  const model = P.build({ indexed: true });
  model.add(tiles, decor.build());
  model.name = 'synod-palace';
  model.rotation.z = THREE.MathUtils.degToRad(AXIS);
  return model;
}
