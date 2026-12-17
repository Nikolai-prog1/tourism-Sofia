// Боянска църква в собствена ос (AXIS), от запад на изток:
//   • западна пристройка от XIX в.: ломен камък с тухлени пояси и дървени венци, двускатен покрив,
//     дървена врата и решетъчни прозорци, фронтон с арковиден отвор;
//   • двуетажен притвор от XIII в.: тухлени стени с арки, дървена стълба към горната врата и
//     централна кула с четириъгълен покрив, осмостенен барабан и конусов покрив с ребра;
//   • наос от X в.: тухла с арковидни прозорци, зъбчат корниз, осмостенен барабан и апсида с ниши.
// Мерките са по кадастралния контур и плана на църквата; височините са по снимката от юг
// и са приблизителни (около ±0,5 м). Детайлите на стените и покривите са процедурни.
import * as THREE from 'three';
import { Parts, placed, window } from './kit.js';
import { around, cross, dome } from './nevsky-domes.js';
import { metresFrom } from '../frame.js';

const AXIS = -8;
const ANCHOR = [23.2662286, 42.644644];
const palette = {
  mortar: '#cdbfa2', stone: '#9b9180', stoneDark: '#6d6659', stoneLight: '#b8ae98',
  brick: '#b25f3c', brickDark: '#84462c', trim: '#c8b38c',
  roof: '#a2543a', roofDark: '#6a3424', wood: '#5a4129', iron: '#37322d',
  glass: '#1f2326', shade: '#2a2420',
};

// Граници на частите (x от запад на изток, y от юг на север, метри в собствена ос).
const XIX = { x: [-9.13, -1.88], y: [-4.25, 3.68], eave: 5.85, rise: 2.0 };
const XIII = { x: [-1.88, 3.38], y: [-3.4, 2.12], eave: 6.76, rise: 0.7 };
const NAOS = { x: [3.38, 9.09], y: [-3.46, 2.15], eave: 4.65, rise: 1.42 };
const TOWER = { x: 0.65, y: -0.75, w: 3.1, walls: 7.8 };
const DRUM = { r: 1.12, h: 1.05 };
const APSE = { x: 9.07, y: -0.65, r: 1.33, h: 3.73 };
const NAOS_DRUM = { x: 6.0, y: -0.64, r: 1.56, z: 5.14, h: 1.48 };
const CONE = [[1, 0], [0.97, 0.12], [0.86, 0.42], [0.62, 0.72], [0.3, 0.92], [0, 1]];

/** Детерминиран генератор (mulberry32): камъните са едни и същи при всяко зареждане. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ломен камък по стена f от земята до top. Основният разтвор е в стената, камъните стърчат
 * 7 см. Правоъгълниците avoid ([u0, u1, z0, z1]) са отвори и греди: там камъкът не влиза.
 */
function rubble(f, seed, top, avoid = []) {
  const rand = rng(seed), L = f.length;
  f.box('mortar', L / 2, -0.06, 0, L, 0.12, top);
  const hit = (u, z, w, h) => avoid.some(([a, b, c, d]) => u < b && u + w > a && z < d && z + h > c);
  for (let z = 0; z < top - 0.1;) {
    const row = Math.min(0.24 + 0.16 * rand(), top - z);
    for (let u = 0.04 * rand(); u < L - 0.08;) {
      const w = Math.min(0.2 + 0.32 * rand(), L - u);
      const mat = ['stone', 'stone', 'stoneDark', 'stoneLight'][Math.floor(rand() * 4)];
      if (!hit(u, z, w, row)) f.box(mat, u + w / 2, 0.035, z + 0.02, w - 0.04, 0.07, row - 0.04);
      u += w;
    }
    z += row;
  }
}

/** Хоризонтален пояс по цялата стена (тухлена редица, дървен венец, каменна ивица). */
function course(f, mat, z, h, depth = 0.08) {
  f.box(mat, f.length / 2, depth / 2, z, f.length, depth, h);
}

/** Тънки фуги на всеки pitch по височина: тухлена кладка. */
function brickBands(f, height, pitch) {
  for (let z = pitch; z < height - 0.12; z += pitch) {
    f.box('mortar', f.length / 2, 0.012, z, f.length, 0.032, 0.034);
  }
}

/** Редица зъбци (тухла или камък) под стряхата. */
function dentils(f, z, pitch = 0.26) {
  for (let u = pitch / 2; u < f.length; u += pitch) f.box('brick', u, 0.09, z, 0.12, 0.18, 0.16);
}

/** Дървена врата с дъски, железни обшивки и рамка. */
function plankDoor(f, u, z, w, h) {
  const n = 5;
  for (let k = 0; k < n; k++) f.box('wood', u - w / 2 + (k + 0.5) * w / n, 0.05, z, w / n - 0.015, 0.1, h);
  for (const zz of [z + 0.22, z + h * 0.62]) f.box('iron', u, 0.12, zz, w - 0.05, 0.04, 0.06);
  f.box('trim', u, 0.08, z + h + 0.06, w + 0.3, 0.16, 0.12);
  for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.08), 0.08, z, 0.14, 0.16, h);
}

/** Решетъчен дървен прозорец: рамка, тъмно стъкло и две вертикални и една хоризонтална пречка. */
function grilleWindow(f, u, z, w, h) {
  window(f, u, z, w, h, { frame: 'wood', glass: 'shade' });
  for (const k of [1, 2]) f.box('wood', u - w / 2 + (k * w) / 3, 0.1, z, 0.04, 0.05, h);
  f.box('wood', u, 0.1, z + h / 2, w, 0.05, 0.04);
}

/** Плоска четириъгълна повърхност по точки; нормалата сочи към out (видимата страна). */
function face(P, mat, pts, out) {
  const v = pts.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0]));
  const idx = n.dot(new THREE.Vector3(...out)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(idx.flatMap((i) => [v[i].x, v[i].y, v[i].z])), 3));
  g.computeVertexNormals();
  P.own(mat, g, new THREE.Matrix4());
}

/** Нормалата на ската от стрехата E до билото R (в [y, z]), насочена нагоре и навън. */
function slopeNormal(E, R) {
  const dy = R[0] - E[0], dz = R[1] - E[1];
  return dy < 0 ? [dz, -dy] : [-dz, dy];
}

/** Скат по x от x0 до x1. */
function slope(P, mat, x0, x1, E, R) {
  const [ny, nz] = slopeNormal(E, R);
  face(P, mat, [[x0, ...E], [x1, ...E], [x1, ...R], [x0, ...R]], [0, ny, nz]);
}

/** Редове керемиди по ската: тънка тъмна ивица на всеки ред. */
function tileRows(P, mat, x0, x1, E, R, lift = 0.03) {
  const dy = R[0] - E[0], dz = R[1] - E[1], len = Math.hypot(dy, dz);
  const [a, b] = slopeNormal(E, R), nl = Math.hypot(a, b), ny = a / nl, nz = b / nl;
  const n = Math.round(len / 0.2);
  for (let k = 0; k < n; k++) {
    const t0 = (k + 0.7) / n, t1 = t0 + 0.3 / n;
    const at = (t) => [E[0] + dy * t + ny * lift, E[1] + dz * t + nz * lift];
    face(P, mat, [[x0, ...at(t0)], [x1, ...at(t0)], [x1, ...at(t1)], [x0, ...at(t1)]], [0, ny, nz]);
  }
}

/** Билото: тъмна керемидена лента по върха. */
function ridge(P, x0, x1, y, z) {
  P.box('roofDark', (x0 + x1) / 2, y, z - 0.04, x1 - x0, 0.26, 0.1);
}

/** Осмоъгълник с вписана окръжност r (стените са в равнини на разстояние r от центъра). */
function octagon(x, y, r) {
  const R = r / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, k) => {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    return [x + R * Math.cos(a), y + R * Math.sin(a)];
  });
}

/** Осем арковидни прозореца по стените на осмоъгълен барабан. */
function drumWindows(P, x, y, r, z, w, h) {
  for (let k = 0; k < 8; k++) {
    const f = around(P, x, y, r, (k * Math.PI) / 4, w + 0.5);
    window(f, f.mid, z, w, h, { top: 'arch', glass: 'shade', frame: 'brickDark', sill: false });
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const [x0, x1] = XIX.x, [yS, yN] = XIX.y;

  // ── Западна пристройка XIX в. ─────────────────────────────────────────────
  const west = P.wall([x0, yN], [x0, yS]);
  const south = P.wall([x0, yS], [x1, yS]);
  const north = P.wall([x1, yN], [x0, yN]);
  const Lw = west.length;
  rubble(west, 11, XIX.eave, [
    [Lw / 2 - 0.75, Lw / 2 + 0.75, -0.1, 2.35], [Lw / 2 - 0.65, Lw / 2 + 0.65, 3.2, 4.9],
    [-1, Lw + 1, 3.43, 3.63], [-1, Lw + 1, 5.45, 5.65],
  ]);
  course(west, 'brick', 2.1, 0.07);
  west.gable('mortar', Lw / 2, XIX.eave, Lw, XIX.rise, 0, 0.1);
  west.archFrame('trim', Lw / 2, 6.15, 0.42, 0.8, 0.12, 0, 0.1);
  west.arch('shade', Lw / 2, 6.15, 0.42, 0.8, 0, 0.05);
  plankDoor(west, Lw / 2, 0.05, 1.1, 2.2);
  grilleWindow(west, Lw / 2, 3.5, 0.9, 1.1);

  rubble(south, 23, XIX.eave, [
    [1.5, 2.9, 3.2, 4.9], [0.4, 1.4, 1.1, 2.5],
    [-1, south.length + 1, 3.43, 3.63], [-1, south.length + 1, 5.45, 5.65],
  ]);
  course(south, 'brick', 2.1, 0.07);
  grilleWindow(south, 2.2, 3.5, 1.0, 1.2);
  grilleWindow(south, 0.9, 1.5, 0.6, 0.8);
  course(south, 'wood', 3.43, 0.16, 0.09);
  course(south, 'wood', 5.45, 0.16, 0.09);

  rubble(north, 37, XIX.eave, [
    [1.3, 2.3, 3.2, 4.9], [4.5, 5.5, 3.2, 4.9],
    [-1, north.length + 1, 3.43, 3.63], [-1, north.length + 1, 5.45, 5.65],
  ]);
  course(north, 'brick', 2.1, 0.07);
  grilleWindow(north, 1.8, 3.5, 1.0, 1.2);
  grilleWindow(north, 5.0, 3.5, 1.0, 1.2);
  course(north, 'wood', 3.43, 0.16, 0.09);
  course(north, 'wood', 5.45, 0.16, 0.09);

  // Покрив на XIX: два ската с керемиди и дървени софити под стряхите.
  const rx0 = x0 - 0.9, rx1 = x1;
  const yc19 = (yS + yN) / 2, zr19 = XIX.eave + XIX.rise;
  const eN = [yN + 0.7, XIX.eave], eS = [yS - 0.7, XIX.eave], rr = [yc19, zr19];
  slope(P, 'roof', rx0, rx1, eN, rr);
  slope(P, 'roof', rx0, rx1, eS, rr);
  tileRows(P, 'roofDark', rx0, rx1, eN, rr);
  tileRows(P, 'roofDark', rx0, rx1, eS, rr);
  ridge(P, rx0, rx1, yc19, zr19);
  P.box('wood', (rx0 + rx1) / 2, (yN + eN[0]) / 2, XIX.eave - 0.07, rx1 - rx0, 0.7, 0.07);
  P.box('wood', (rx0 + rx1) / 2, (yS + eS[0]) / 2, XIX.eave - 0.07, rx1 - rx0, 0.7, 0.07);

  // ── Двуетажен притвор XIII в. ─────────────────────────────────────────────
  const [tx0, tx1] = XIII.x, [ty0, ty1] = XIII.y;
  P.box('brick', (tx0 + tx1) / 2, (ty0 + ty1) / 2, 0, tx1 - tx0, ty1 - ty0, XIII.eave);
  const s13 = P.wall([tx0, ty0], [tx1, ty0]);
  const n13 = P.wall([tx1, ty1], [tx0, ty1]);
  for (const f of [s13, n13]) {
    brickBands(f, XIII.eave, 0.3);
    course(f, 'stoneLight', 3.55, 0.16, 0.06);
    dentils(f, XIII.eave - 0.26);
    for (const u of [f.length * 0.29, f.length * 0.74]) {
      f.arch('trim', u, 1.28, 1.28, 2.4, 0.01, 0.08);
      f.arch('brick', u, 1.32, 1.04, 2.18, 0.093, 0.03);
      f.arch('glass', u, 2.03, 0.26, 0.81, 0.12, 0.022);
    }
  }
  // Горният етаж: врата към площадката и два арковидни прозореца.
  const doorU = -0.46 - tx0;
  plankDoor(s13, doorU, 3.9, 0.95, 1.9);
  window(s13, 2.88, 3.9, 0.7, 1.5, { top: 'arch', glass: 'shade', frame: 'trim', sill: false });
  window(s13, 4.08, 3.9, 0.7, 1.5, { top: 'arch', glass: 'shade', frame: 'trim', sill: false });

  // Стълба към горната врата: площадка, 13 стъпала, железен парапет.
  const TOP = 3.9, SX0 = -1.4, SX1 = -6.6, SY = -4.9, STEPS = 13;
  P.box('wood', -0.46, -4.05, TOP - 0.1, 1.7, 0.9, 0.1);
  for (let k = 0; k < STEPS; k++) {
    const s = (k + 0.5) / STEPS;
    P.box('wood', SX0 + (SX1 - SX0) * s, SY, TOP * (1 - s) - 0.05, 0.36, 0.92, 0.06);
  }
  for (const d of [-0.44, 0.44]) P.rod('wood', [SX0, SY + d, TOP - 0.05], [SX1, SY + d, 0.03], 0.05);
  const railY = SY - 0.52;
  P.rod('iron', [SX0, railY, TOP + 0.95], [SX1, railY, 0.95], 0.03);
  for (let k = 0; k <= 6; k++) {
    const s = k / 6;
    P.rod('iron', [SX0 + (SX1 - SX0) * s, railY, TOP * (1 - s)], [SX0 + (SX1 - SX0) * s, railY, TOP * (1 - s) + 0.95], 0.025);
  }

  // Покрив на притвора: скатове, керемиди и билото.
  const r13 = XIII.y[0] + (XIII.y[1] - XIII.y[0]) / 2, z13 = XIII.eave + XIII.rise;
  const e13N = [ty1 + 0.3, XIII.eave], e13S = [ty0 - 0.3, XIII.eave], rr13 = [r13, z13];
  slope(P, 'roof', tx0 - 0.2, tx1 + 0.2, e13N, rr13);
  slope(P, 'roof', tx0 - 0.2, tx1 + 0.2, e13S, rr13);
  tileRows(P, 'roofDark', tx0 - 0.2, tx1 + 0.2, e13N, rr13);
  tileRows(P, 'roofDark', tx0 - 0.2, tx1 + 0.2, e13S, rr13);
  ridge(P, tx0 - 0.2, tx1 + 0.2, r13, z13);

  // Централна кула: тухлено тяло, каменен венец, четириъгълен покрив, осмостенен барабан с
  // арки и конусов покрив с ребра, а над него кръст.
  const { x: cx, y: cy, w: cw, walls } = TOWER;
  P.box('brick', cx, cy, 0, cw, cw, walls);
  P.box('trim', cx, cy, walls - 0.1, cw + 0.2, cw + 0.2, 0.14);
  P.hip('roof', cx, cy, walls + 0.04, cw + 0.3, cw + 0.3, 0.6, 2.2, 2.2);
  const drumZ = walls + 0.64;
  P.prism('brick', [octagon(cx, cy, DRUM.r)], drumZ, DRUM.h);
  drumWindows(P, cx, cy, DRUM.r, drumZ + 0.3, 0.24, 0.62);
  dome(P, 'roof', cx, cy, drumZ + DRUM.h, DRUM.r + 0.25, 0.85, { profile: CONE, ribs: 8, rib: 'roofDark' });
  cross(P, 'iron', cx, cy, drumZ + DRUM.h + 0.85, 0.2);

  // ── Наос X в. ─────────────────────────────────────────────────────────────
  const [nx0, nx1] = NAOS.x, [ny0, ny1] = NAOS.y;
  P.box('brick', (nx0 + nx1) / 2, (ny0 + ny1) / 2, 0, nx1 - nx0, ny1 - ny0, NAOS.eave);
  const nS = P.wall([nx0, ny0], [nx1, ny0]);
  const nN = P.wall([nx1, ny1], [nx0, ny1]);
  for (const f of [nS, nN]) {
    brickBands(f, NAOS.eave, 0.3);
    course(f, 'stoneLight', 1.0, 0.12, 0.05);
    dentils(f, NAOS.eave - 0.22);
    for (const u of [1.1, 3.4]) {
      window(f, u, 1.1, 1.0, 2.2, { top: 'arch', glass: 'shade', frame: 'brickDark' });
    }
  }
  const rN0 = nx0 - 0.3, rN1 = nx1 + 0.3;
  const yc10 = (ny0 + ny1) / 2, zr10 = NAOS.eave + NAOS.rise;
  const e10N = [ny1 + 0.3, NAOS.eave], e10S = [ny0 - 0.3, NAOS.eave], rr10 = [yc10, zr10];
  slope(P, 'roof', rN0, rN1, e10N, rr10);
  slope(P, 'roof', rN0, rN1, e10S, rr10);
  tileRows(P, 'roofDark', rN0, rN1, e10N, rr10);
  tileRows(P, 'roofDark', rN0, rN1, e10S, rr10);
  ridge(P, rN0, rN1, yc10, zr10);

  // Апсида и малък барабан над наоса.
  const apseRing = Array.from({ length: 13 }, (_, i) => {
    const theta = Math.PI * (i / 12 - 0.5);
    return [APSE.x + APSE.r * Math.cos(theta), APSE.y + 1.31 * Math.sin(theta)];
  });
  P.prism('brick', [apseRing], 0, APSE.h);
  dome(P, 'roof', APSE.x - 0.05, APSE.y, APSE.h + 0.01, 1.52, 0.48, { profile: [[1, 0], [0.54, 0.65], [0, 1]], ribs: 16, rib: 'roofDark' });
  for (const a of [-0.9, 0, 0.9]) {
    const f = around(P, APSE.x, APSE.y, APSE.r, a, 0.9);
    window(f, f.mid, 1.3, 0.42, 1.15, { top: 'arch', glass: 'shade', frame: 'brickDark', sill: false });
  }
  P.prism('brick', [octagon(NAOS_DRUM.x, NAOS_DRUM.y, NAOS_DRUM.r)], NAOS_DRUM.z, NAOS_DRUM.h);
  drumWindows(P, NAOS_DRUM.x, NAOS_DRUM.y, NAOS_DRUM.r, 5.45, 0.22, 0.85);
  dome(P, 'roof', NAOS_DRUM.x, NAOS_DRUM.y, 6.62, 1.77, 0.66, { profile: [[1, 0], [0.83, 0.32], [0.49, 0.72], [0, 1]], ribs: 8, rib: 'roofDark' });
  cross(P, 'iron', NAOS_DRUM.x, NAOS_DRUM.y, 6.62 + 0.66, 0.14);

  const model = placed(AXIS, P);
  model.children[0].position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  model.userData.height = 11;
  return model;
}

export const view = { bearing: 30, pitch: 59, maxZoom: 19.0 };
