// Хотел „Балкан“: прозорците и балконите, лоджиите с колони, издадените еркери, входът със
// стъклената козирка, магазините, порталите с герба на София и ниският корпус със залата
// „Роаял“ към Ротондата. Леките геометрии са в balkan-detail.js.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=efaa036e';
import { slab, sweep, tube } from './facade-parts.js?v=efaa036e';
import { wallFlag } from './facade-ornament.js?v=efaa036e';
import { letters } from './largo-parts.js?v=efaa036e';
import {
  archEaves, arms, bar, base, beam, brackets, chance, composite, console2, curved, face, flatCapital, garland, glaze, outline, own, pane, pierced, plate,
  railing, rib, rustic, scrolls, shaft, sheet, slabOf, trim, vault, wedges, wreath,
} from './balkan-detail.js?v=efaa036e';

const PI = Math.PI;
export const BASE = 7.65, SPRING = 24.72, EAVE = 28.72, DECK = 20.5;
export const FLOORS = { two: { z: 8.42, h: 2.42 }, three: { z: 12.92, h: 2.06 }, four: { z: 16.62, h: 2.02 }, five: { z: 20.78, h: 1.46 }, six: { z: 23.98, h: 1.7 } };
export const wide = 1.42;

// ——— Прозорци и балкони

/** Прозорец на средните етажи: тънка козирка и перваз; outer добавя двойната черта около горните. */
export function plainWindow(f, op, { hood = true, outer = false } = {}) {
  glaze(f, op, { o: -0.3 });
  if (hood) plate(f, 'ornament', op.u, 0.07, op.z + op.h + 0.03, op.w + 0.3, 0.14, 0.08);
  if (outer) trim(f, 'trim', op, 0.13, 0.2, 0, 0.05, { inner: false });
  plate(f, 'ornament', op.u, 0.11, op.z - 0.11, op.w + 0.4, 0.22, 0.11); plate(f, 'trim', op.u, 0.05, op.z - 0.2, op.w + 0.24, 0.1, 0.09);
}
/** Прозорец на първия етаж: каменно обрамчване с релеф горе и под перваза. */
export function carvedWindow(f, op, { apron = true } = {}) {
  const { u, z, w, h } = op, W = w + 0.62, top = z + h, head = 0.56;
  glaze(f, op, { o: -0.28, rows: [0.72] });
  slabOf(f, 'ornament', [[u - W / 2, z], [u + W / 2, z], [u + W / 2, top + head], [u - W / 2, top + head]], 0, 0.05, { holes: [outline(op, 0, 0)] });
  trim(f, 'trim', { u, z, w: W - 0.16, h: h + head - 0.08 }, 0, 0.1, 0, 0.1);
  f.shape('recess', scrolls, u, 0.05, top + 0.25, [w * 0.44, 0.7, 0.5]); plate(f, 'trim', u, 0.09, top + head, W + 0.14, 0.18, 0.08);
  plate(f, 'ornament', u, 0.13, z - 0.12, W + 0.18, 0.26, 0.12);
  if (!apron) return;
  plate(f, 'ornament', u, 0.03, z - 0.66, W, 0.06, 0.54); f.shape('recess', scrolls, u, 0.06, z - 0.38, [w * 0.42, 0.7, 0.46]);
  for (const s of [-1, 1]) plate(f, 'trim', u + s * (W / 2 - 0.1), 0.08, z - 0.58, 0.08, 0.05, 0.4);
}
/** Чупен фронтон с релеф над прозорец; z е горният край на отвора. */
export function crownHood(f, u, z, w, h = 0.95) {
  const W = w + 0.56, op = { u, z: z - 2, w, h: 2 };
  trim(f, 'ornament', op, 0, 0.24, 0, 0.08); plate(f, 'ornament', u, 0.06, z + 0.1, W, 0.12, h - 0.26); f.shape('recess', scrolls, u, 0.12, z + 0.42, [w * 0.46, 1.1, 0.78]);
  const line = [[-W / 2 - 0.34, h - 0.24], [-W / 2, h - 0.24], [-W / 2 + 0.14, h - 0.02], [W / 2 - 0.14, h - 0.02], [W / 2, h - 0.24], [W / 2 + 0.34, h - 0.24]].map(([x, y]) => [u + x, z + y]);
  slabOf(f, 'trim', [...line, ...line.map(([x, y]) => [x, y + 0.18]).reverse()], 0, 0.36);
  for (const s of [-1, 1]) f.shape('ornament', console2, u + s * (W / 2 + 0.08), 0, z + h - 0.28, [0.18, 0.22, 0.34]);
}
/** Балкон: плоча на z с ширина w; solid е с релеф, иначе парапетът е ажурен; plants слага сандъчета. */
export function balcony(f, u, z, w, { solid = false, plants = false } = {}) {
  const out = 0.72, h = 0.86;
  plate(f, 'trim', u, out / 2 + 0.05, z, w + 0.3, out + 0.14, 0.1); plate(f, 'ornament', u, out / 2 + 0.01, z - 0.13, w + 0.14, out + 0.02, 0.13); plate(f, 'trim', u, out / 2 - 0.02, z - 0.25, w - 0.02, out - 0.1, 0.12);
  plate(f, 'ornament', u, out - 0.14, z + 0.1, w - 0.1, 0.16, h - 0.2);
  for (const s of [-1, 1]) {
    plate(f, 'trim', u + s * (w / 2 - 0.09), out - 0.1, z + 0.1, 0.2, 0.24, h - 0.1); plate(f, 'ornament', u + s * (w / 2 - 0.05), out / 2 - 0.08, z + 0.1, 0.1, out - 0.2, h - 0.12);
    if (solid) f.shape('trim', scrollBall, u + s * (w / 2 - 0.09), out - 0.1, z + h + 0.06, 0.1);
    f.shape('ornament', console2, u + s * (w / 2 - 0.24), 0, z - 0.24, [0.24, 0.42, 0.26]);
  }
  if (solid) { f.shape('recess', scrolls, u, out - 0.06, z + 0.43, [w * 0.45, 1.2, 0.8]); plate(f, 'trim', u, out - 0.02, z + 0.24, 0.3, 0.12, 0.4); } else fretwork(f, u, z + 0.17, w - 0.42, h - 0.34, out - 0.055);
  plate(f, 'trim', u, out - 0.1, z + h - 0.1, w + 0.12, 0.34, 0.1); for (const s of [-1, 1]) plate(f, 'trim', u + s * (w / 2 - 0.05), out / 2 - 0.08, z + h - 0.1, 0.2, out - 0.2, 0.1);
  if (plants) planters(f, u, out, z + h, w - 0.1, 4);
}
const scrollBall = new THREE.OctahedronGeometry(1, 1);
/** Ажурът на парапетите: редове тъмни ромбове върху плочата, вместо изрязани дупки. */
function fretwork(f, u, z, w, h, o) {
  const nx = Math.round(w / 0.21), nz = 3, sx = w / nx, sz = h / nz, quads = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = u - w / 2 + sx * (i + 0.5), y = z + sz * (k + 0.5), a = 0.4 * sx, b = 0.4 * sz;
    quads.push([[x - a, o, y], [x, o, y + b], [x + a, o, y], [x, o, y - b]]);
  }
  own(f, 'dark', sheet(quads));
}
/** Зелени сандъчета с цветя по парапет. */
function planters(f, u, o, z, w, n) {
  for (let i = 0; i < n; i++) {
    const x = u + w * ((i + 0.5) / n - 0.5), L = w / n - 0.07;
    plate(f, 'sign', x, o, z, L, 0.2, 0.18); plate(f, 'plant', x, o, z + 0.18, L - 0.04, 0.22, 0.09 + 0.07 * chance(x, z)); plate(f, 'red', x + 0.1 * (i % 2 ? 1 : -1), o + 0.03, z + 0.25, L * 0.5, 0.18, 0.05);
  }
}
/** Горният прозорец с раковина и трите прореза под перваза. */
export function shellHood(f, op) {
  const { u, z, w, h } = op, top = z + h, r = w * 0.36, arc = (q) => spread(0, PI, 9).map((a) => [u + q * Math.cos(a), top + 0.2 + q * 0.92 * Math.sin(a)]);
  trim(f, 'trim', op, 0.13, 0.2, 0, 0.05, { inner: false });
  slabOf(f, 'trim', [...arc(r + 0.09), ...arc(r).reverse()], 0, 0.1); f.shape('ornament', wreath, u, 0, top + 0.2 + r * 0.42, [r * 0.42, 0.5, r * 0.42]);
  for (const s of [-1, 1]) f.shape('trim', scrolls, u + s * r * 0.62, 0, top + 0.26, [0.17, 0.4, 0.22]);
  plate(f, 'trim', u, 0.03, z - 0.44, w + 0.2, 0.06, 0.06);
  for (const x of [-0.2, 0, 0.2]) { pane(f, 'dark', u + x, 0.012, z - 0.76, 0.11, 0.3); plate(f, 'trim', u + x, 0.03, z - 0.62, 0.15, 0.05, 0.07); }
}

// ——— Лоджии

/** Дъното на лоджия: долен прозорец, френски прозорец с дъга и балконче. back е отстъпът на стената. */
function niche(f, u, r, back, w) {
  const low = { u, z: FLOORS.five.z, w, h: 1.44 }, high = { u, z: 23.02, w, h: 2.7, top: 'arch' }, side = r + 0.02;
  const line = [[u - side, DECK - 0.1], [u + side, DECK - 0.1], ...spread(0, PI, 11).map((a) => [u + side * Math.cos(a), SPRING + side * Math.sin(a)])];
  own(f, 'recess', sheet(face(line, [outline(low, 0, 0, 10).reverse(), outline(high, 0, 0, 10).reverse()], back)));
  glaze(f, low, { o: back - 0.12 }); glaze(f, high, { o: back - 0.12, rows: [0.62] });
  trim(f, 'trim', low, 0, 0.13, back - 0.14, 0.2); trim(f, 'trim', high, 0, 0.13, back - 0.14, 0.21, { n: 10 });
  plate(f, 'trim', u, back + 0.27, 22.84, 1.84, 0.54, 0.14); plate(f, 'ornament', u, back + 0.18, 22.68, 0.66, 0.36, 0.16); railing(f, u, back, 22.98, 1.66, 0.5, 0.92);
}
const archivolt = (f, u, r, w, o, mat = 'trim') => {
  const op = { u, z: SPRING - 0.001, w: 2 * r, h: r + 0.001, top: 'arch' };
  trim(f, mat, op, 0.02, w, o, 0.06, { n: 14 }); trim(f, mat, op, w, w + 0.06, o, 0.1, { n: 14 });
};
/** Аркадата на горните два етажа: us са осите на арките, step е стъпката им. Връща дупката в стената. */
export function arcade(f, us, step, { deep = 1.3, radius = step / 2 - 0.4 } = {}) {
  const a = us[0] - radius, b = us.at(-1) + radius, arc = (u) => spread(0, PI, 13).map((t) => [u + radius * Math.cos(t), SPRING + radius * Math.sin(t)]);
  const hole = [[a, DECK], [b, DECK], ...us.slice().reverse().flatMap(arc)];
  for (const u of us) { vault(f, 'recess', u, SPRING, radius, -0.3, -deep, 12); archivolt(f, u, radius, 0.13, 0); niche(f, u, radius, -deep, 1.3); }
  plate(f, 'trim', (a + b) / 2, -deep / 2, DECK - 0.16, b - a, deep, 0.17);
  for (const [u, s] of [[a, -1], [b, 1]]) {
    own(f, 'recess', sheet([s < 0 ? [[u, -deep, DECK], [u, 0, DECK], [u, 0, SPRING], [u, -deep, SPRING]] : [[u, 0, DECK], [u, -deep, DECK], [u, -deep, SPRING], [u, 0, SPRING]]]));
    plate(f, 'trim', u + s * 0.16, 0.04, DECK, 0.3, 0.09, SPRING - DECK - 0.4); f.shape('ornament', flatCapital, u + s * 0.16, 0.02, SPRING - 0.42, [0.36, 0.8, 0.76]);
  }
  for (let i = 0; i + 1 < us.length; i++) {
    const u = (us[i] + us[i + 1]) / 2, r = 0.42;
    rib(f, 'recess', u, -deep / 2 - 0.42, DECK, step - 2 * radius + 0.02, deep - 0.84, SPRING - DECK); plate(f, 'trim', u, -0.3, DECK - 0.02, 1.08, 0.98, 0.24);
    f.shape('trim', base, u, -0.3, DECK + 0.2, [r, r, 0.42]); f.shape('trim', shaft, u, -0.3, DECK + 0.43, [r, r, SPRING - DECK - 0.43 - 0.46]); f.shape('ornament', composite, u, -0.3, SPRING - 0.47, [r * 0.87, r * 0.87, 0.376]);
    // Капката в петите на арките.
    slabOf(f, 'ornament', [[-0.06, 0.34], [0.06, 0.34], [0.13, 0.86], [0.08, 0.99], [-0.08, 0.99], [-0.13, 0.86]].map(([x, z]) => [u + x, SPRING + z]), 0, 0.08);
  }
  return hole;
}

/** Издаденият еркер: една висока лоджия, дъга в корниза, венец от листа и две конзоли. */
export function bay(f, u) {
  const out = 0.78, half = 2.28, r = 1.42, top = EAVE - 1.1, open = [[u - r, DECK], [u + r, DECK], ...spread(0, PI, 13).map((a) => [u + r * Math.cos(a), SPRING + r * Math.sin(a)])];
  const { top: curve, under: lower } = archEaves(f, u, 2.06, 2.2, EAVE, 0.86, out);
  // Челото с отвора, страните и нишата.
  own(f, 'wall', sheet([...face([[u - half, DECK - 0.1], [u + half, DECK - 0.1], [u + half, top], ...lower.slice(1, -1).reverse(), [u - half, top]], [open.slice().reverse()], out), ...[-1, 1].map((s) => {
    const x = u + s * half, q = [[x, 0, DECK - 0.1], [x, out, DECK - 0.1], [x, out, top], [x, 0, top]];
    return s > 0 ? q : q.reverse();
  }), ...[-1, 1].map((s) => { const x = u + s * r, q = [[x, -0.55, DECK], [x, out, DECK], [x, out, SPRING], [x, -0.55, SPRING]]; return s < 0 ? q : q.reverse(); })]));
  const deep = -3.4, up = curve.map(([x, z]) => [x, z + 0.05]);
  own(f, 'rust', curved(up.map(([x, z]) => [[x, out + 0.9, z], [x, deep, z]]).reverse()));
  own(f, 'wall', sheet(face([...up.slice().reverse(), [u - 2, EAVE - 0.3], [u + 2, EAVE - 0.3]], [], 0.02)));
  vault(f, 'recess', u, SPRING, r, out - 0.02, -0.55, 12); archivolt(f, u, r, 0.14, out); niche(f, u, r, -0.55, 1.24);
  plate(f, 'trim', u, 0.1, DECK - 0.1, 2 * r, 1.36, 0.11);
  // Пиластрите обикалят ъгъла: по една лента с база и капител отпред и отстрани.
  for (const s of [-1, 1]) {
    const x = u + s * (half - 0.4), side = s > 0 ? f.wall(u + half, out, u + half, 0) : f.wall(u - half, 0, u - half, out);
    plate(f, 'trim', x, out + 0.05, DECK, 0.86, 0.12, 0.44); f.shape('ornament', flatCapital, x, out, SPRING - 0.5, [0.76, 1, 0.98]);
    plate(side, 'trim', out / 2, 0.04, DECK, out + 0.08, 0.1, 0.44); f.parts.add('ornament', flatCapital, side.matrix(out / 2, 0, SPRING - 0.5).multiply(new THREE.Matrix4().makeScale(0.6, 0.8, 0.98)));
  }
  garland(f, 'trim', u, SPRING, r, out);
  // Плочата с канелури, венчета в краищата и двете големи конзоли.
  plate(f, 'trim', u, 0.62, DECK - 0.3, 5.3, 1.24, 0.22); plate(f, 'ornament', u, 0.58, DECK - 0.42, 5.12, 1.14, 0.12);
  plate(f, 'trim', u, 0.47, 19.2, 4.9, 0.94, 0.9); plate(f, 'trim', u, 0.5, 19.06, 5.02, 1.0, 0.14);
  flutes(f, u - 1.7, u + 1.7, 0.94);
  for (const s of [-1, 1]) { plate(f, 'trim', u + s * 2.12, 0.97, 19.24, 0.6, 0.08, 0.72); f.shape('ornament', wreath, u + s * 2.12, 1.01, 19.6, [0.22, 0.5, 0.22]); f.shape('trim', console2, u + s * 1.72, 0, 19.08, [0.58, 0.92, 0.88]); }
}
/** Канелурите на фриза от u0 до u1. */
export function flutes(f, u0, u1, o = 0) {
  pane(f, 'recess', (u0 + u1) / 2, o + 0.008, 19.34, u1 - u0, 0.56);
  const n = Math.max(1, Math.round((u1 - u0) / 0.19)), s = (u1 - u0) / n;
  for (let i = 0; i < n; i++) rib(f, 'trim', u0 + s * (i + 0.5), o + 0.03, 19.36, 0.1, 0.06, 0.52);
}

// ——— Главният вход

export function entrance(f, u) {
  const W = 11.2, L = W / 2, P = f.parts, at = (x, q, z) => [...f.point(u + x, q), z];
  // Тъмен гранит с месингови ленти, въртяща врата и две странични.
  plate(f, 'dark', u, 0.1, 0.62, W, 0.3, 4.6);
  for (const x of [-4.95, -3.0, 3.0, 4.95]) rib(f, 'gold', u + x, 0.27, 0.62, 0.05, 0.05, 4.4);
  for (const x of [-1.95, 1.95]) for (const k of [-0.16, 0, 0.16]) rib(f, 'gold', u + x + k, 0.27, 1.1, 0.035, 0.05, 3.9 - 3 * Math.abs(k));
  for (const z of [1.9, 3.35, 4.55]) for (const x of [-1.95, 1.95]) plate(f, 'gold', u + x, 0.27, z, 1.5, 0.04, 0.03);
  for (const s of [-1, 1]) { const d = { u: u + s * 3.95, z: 0.62, w: 1.5, h: 2.5 }; plate(f, 'shop', d.u, 0.3, d.z, d.w, 0.06, d.h); trim(f, 'gold', d, 0, 0.09, 0.26, 0.14); rib(f, 'gold', d.u, 0.35, d.z, 0.06, 0.06, d.h); }
  P.own('shop', lathe([[1.0, 0], [1.0, 2.5]], 16), f.matrix(u, 0.7, 0.66)); f.column('gold', u, 0.7, 3.14, 1.06, 0.5);
  for (let k = 0; k < 8; k++) bar(f, 'gold', u + Math.cos(k * PI / 4), 0.7 + Math.sin(k * PI / 4), 0.64, 0.06, 0.06, 2.5);
  // Бялата рамка с три плоски арки; над нея продължава гранитният корниз и носи терасата.
  const span = [-3.62, 0, 3.62], seg = (x) => spread(1, -1, 9).map((t) => [u + x + 1.6 * t, 6.28 - 0.42 * t * t]);
  slabOf(f, 'frame', [[u - L, 4.4], ...span.flatMap((x) => [[u + x - 1.6, 4.4], ...seg(x).reverse(), [u + x + 1.6, 4.4]]), [u + L, 4.4], [u + L, 6.86], [u - L, 6.86]], 0.95, 0.34);
  for (const x of span) {
    slabOf(f, 'steel', [...seg(x).map(([a, b]) => [a, b + 0.16]), ...seg(x).reverse()], 1.29, 0.05); pane(f, 'shop', u + x, 1.0, 4.9, 3.2, 1.4);
    for (const q of spread(-1.2, 1.2, 5)) rib(f, 'gold', u + x + q, 1.02, 4.9, 0.05, 0.05, 1.35);
  }
  for (const s of [-1, 1]) plate(f, 'frame', u + s * (L - 0.17), 0.64, 0.62, 0.36, 1.28, 6.2);
  plate(f, 'granite', u, 0.7, 6.84, W + 0.5, 1.4, 0.3); plate(f, 'granite', u, 0.76, 7.12, W + 0.7, 1.52, 0.36);
  // Терасата с ажурен парапет, сандъчета и седем знамена.
  const o = 1.36;
  plate(f, 'ornament', u, o - 0.1, 7.48, W, 0.16, 0.96);
  for (const s of [-1, 1]) plate(f, 'trim', u + s * (L + 0.02), 0.7, 7.48, 0.24, 1.44, 1.0);
  for (const x of [-L + 0.1, -1.9, 1.9, L - 0.1]) plate(f, 'trim', u + x, o - 0.06, 7.48, 0.5, 0.3, 0.94);
  for (const x of [-3.72, 0, 3.72]) fretwork(f, u + x, 7.62, 3.1, 0.68, o - 0.012);
  plate(f, 'trim', u, o - 0.08, 8.38, W + 0.4, 0.36, 0.13); planters(f, u, o - 0.06, 8.51, W - 0.6, 11);
  [['blue', 'white', 'blue'], ['white'], ['blue'], ['white', 'sign', 'red'], ['red'], ['blue'], ['sign']]
    .forEach((colors, i) => wallFlag(f, u + (i - 3) * 1.76, o + 0.1, 8.16, { length: 2.7, cloth: 1.9, colors }));
  // Стъклената козирка: девет стоманени ребра, издигнати навън, и стъкло между тях.
  const near = 1.3, far = 5.0, zn = 4.55, zf = 5.4, strut = (a, b, r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A); P.add('steel', tubeSix, new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()), new THREE.Vector3(r, r, d.length()))); };
  for (const x of spread(-6.1, 6.1, 9)) { strut(at(x * 0.93, near, zn), at(x, far, zf), 0.06); strut(at(x * 0.93, near, zn + 0.5), at(x * 0.98, far - 1.3, zf - 0.16), 0.03); plate(f, 'steel', u + x, far + 0.05, zf - 0.12, 0.16, 0.2, 0.2); }
  strut(at(-6.2, far, zf), at(6.2, far, zf), 0.075); strut(at(-5.9, near + 0.15, zn), at(5.9, near + 0.15, zn), 0.09); strut(at(-6, 3.1, 4.98), at(6, 3.1, 4.98), 0.045);
  const cover = [[-5.75, near, zn + 0.08], [-6.15, far, zf + 0.08], [6.15, far, zf + 0.08], [5.75, near, zn + 0.08]];
  P.own('shopGlass', sheet([cover, cover.map(([x, y, z]) => [x, y, z - 0.01]).reverse()]), f.matrix(u, 0, 0));
  for (const s of [-1, 1]) { strut(at(s * 5.5, 1.5, 0.6), at(s * 5.7, 1.5, zn), 0.1); strut(at(s * 5.55, 1.5, 3.2), at(s * 5.95, 3.4, 4.95), 0.05); }
  // Платформата и стъпалата.
  plate(f, 'granite', u, 1.95, 0, W + 0.6, 3.8, 0.62); for (let k = 0; k < 4; k++) plate(f, 'granite', u, 4.0 + 0.32 * k, 0, W - 0.4, 0.34, 0.5 - 0.125 * k);
}
const tubeSix = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).rotateX(PI / 2);

// ——— Магазините

/** Остъклен магазин по контур ring (външната страна вдясно): цокъл, витрини, ламелна козирка и жив плет. */
export function shops(P, ring, seed) {
  const closed = [[...ring, ring[0]]];
  P.prism('granite', closed, 0, 0.55); P.prism('shop', closed, 0.55, 0.05); P.prism('steel', closed, 4.42, 0.16);
  for (let i = 0; i + 1 < ring.length; i++) {
    const f = P.wall(ring[i], ring[i + 1]), L = f.length, n = Math.max(1, Math.round(L / 2.05));
    pane(f, 'shopGlass', L / 2, -0.03, 0.6, L, 3.82);
    for (let k = 0; k <= n; k++) rib(f, 'steel', Math.min(L - 0.04, Math.max(0.04, (k * L) / n)), 0, 0.58, 0.06, 0.12, 3.86);
    for (const z of [0.58, 3.5, 4.3]) plate(f, 'steel', L / 2, -0.01, z, L, 0.07, 0.06);
    for (const u of spread(0.2, L - 0.2, Math.max(2, n + 1))) plate(f, 'steel', u, 0.5, 4.78, 0.06, 1.1, 0.07);
    if (L < 6) continue;
    // Витрините: щори, пана и манекени зад стъклото, никъде две еднакви една до друга.
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) * L) / n, q = (k * 3 + seed) % 5, w = L / n - 0.24;
      if (q === 0) pane(f, 'drape', u, -0.3, 0.75, w, 3.4);
      if (q === 1) { pane(f, 'drape', u, -0.3, 2.3, w, 1.9); }
      if (q === 2) { plate(f, 'white', u, -0.6, 0.85, 1.4, 0.08, 2.1); pane(f, seed % 2 ? 'blue' : 'red', u, -0.54, 1.0, 1.15, 1.8); }
      if (q === 1 || q === 3) for (const x of [-0.42, 0.36]) { f.parts.own('recess', mannequin, f.matrix(u + x, -0.75, 0.62)); plate(f, k % 2 ? 'red' : 'dark', u + x, -0.75, 1.3, 0.4, 0.28, 0.72); }
      if (q === 3) plate(f, 'gold', u, -0.04, 3.66, 1.2, 0.04, 0.16);
      if (q === 4) { plate(f, 'dark', u, -0.7, 0.65, 0.1, 0.1, 2.6); pane(f, 'white', u, -0.08, 3.68, 1.1, 0.16); }
    }
    // Ниският зид с жив плет пред витрините.
    plate(f, 'boss', L / 2, 0.95, 0, L - 1.2, 0.8, 0.5);
    for (let x = 0.7, k = 0; x < L - 1.1; k++) { const w = 0.7 + 0.7 * chance(k, seed); plate(f, 'plant', Math.min(x + w / 2, L - 0.6 - w / 2), 0.95 + 0.06 * (chance(k, 2) - 0.5), 0.48, w - 0.03, 0.6, 0.26 + 0.3 * chance(k, seed + 7)); x += w; }
  }
  for (const o of [0.35, 0.62, 0.89]) sweep(P, 'steel', ring, slab(4.86, 0.07, 0.2).map(([a, z]) => [a + o, z + 0.02 * o]), { closed: false });
  sweep(P, 'steel', ring, [[0.02, 4.58], [0.1, 4.58], [0.1, 4.82], [0.02, 4.82]], { closed: false });
}
const mannequin = lathe([[0.16, 0], [0.05, 0.05], [0.14, 0.75], [0.17, 0.95], [0.11, 1.1], [0.19, 1.35], [0.05, 1.5], [0.1, 1.62], [0.001, 1.78]], 7);

/** Прав сенник над витрина. */
export function awning(f, u, z, w, out, drop) {
  const a = [[-w / 2, 0.22, 0], [-w / 2, out, -drop], [w / 2, out, -drop], [w / 2, 0.22, 0]], b = [[-w / 2, out, -drop], [-w / 2, out, -drop - 0.24], [w / 2, out, -drop - 0.24], [w / 2, out, -drop]];
  own(f, 'white', sheet([a, b.slice().reverse()]), u, 0, z);
  for (const s of [-1, 1]) f.parts.rod('steel', [...f.point(u + s * w / 2, 0.05), z - drop], [...f.point(u + s * w / 2, out), z - drop], 0.02);
}

// ——— Порталите в гранита и казиното към Ларгото

/** Сферичен сенник: радиус r, височина high, издаден out, с волан; петата е z. */
function hood(f, u, z, r, out, high = r) {
  const rows = spread(0.03, PI - 0.03, 13).map((a) => spread(0, PI / 2, 6).map((b) => [r * Math.cos(a), 0.06 + out * Math.sin(a) ** 0.7 * Math.sin(b), high * Math.sin(a) * Math.cos(b)]));
  own(f, 'red', curved(rows.map((line) => line.slice().reverse())), u, 0, z);
  const rim = rows.map((line) => line[5]); own(f, 'red', curved(rim.map(([x, y], k) => [[x, y, -0.3 - 0.03 * (k % 2)], [x, y, 0]])), u, 0, z);
}
/** Арка в гранита: клинове, профилирана каса на три стъпки и рамка вътре. spring е петата, r – радиусът на отвора. */
const portal = ({ u, r, spring }) => ({ u, z: 0, w: 2 * r, h: spring + r, top: 'arch' });
const RING = 0.85;
const zone = ({ u, r, spring }) => ({ u, half: r + RING + 0.03, spring });
function reveal(f, q, { sill = 0, door = false, cols = 2 } = {}) {
  const { u, r, spring } = q, op = portal(q);
  wedges(f, 'boss', u, spring, r + 0.03, r + RING, 13);
  // Под дъгата клиновете продължават като камъни до земята.
  for (const s of [-1, 1]) for (let k = 0, n = Math.round(spring / 0.52), h = spring / n; k < n; k++) { const w = k % 2 ? RING : RING * 0.72; plate(f, 'boss', u + s * (r + 0.03 + w / 2), 0.07, h * k + 0.015, w - 0.03, 0.14 + 0.05 * chance(k, u), h - 0.03); if (!(k % 2)) plate(f, 'boss', u + s * (r + RING * 0.86), 0.06, h * k + 0.015, RING * 0.26, 0.14, h - 0.03); }
  [[0, -0.14, 0.2], [-0.18, -0.36, 0.22], [-0.32, -0.8, 0.44]].forEach(([grow, o, d]) => trim(f, 'granite', { ...op, w: op.w + 2 * grow, h: op.h + grow }, -0.2, 0.02, o, d, { inner: true }));
  const inner = { u, z: sill, w: 2 * r - 1.02, h: spring + r - 0.5 - sill, top: 'arch' };
  if (sill) { plate(f, 'granite', u, -0.45, 0, inner.w + 0.1, 0.5, sill); plate(f, 'boss', u, -0.36, sill - 0.14, inner.w + 0.06, 0.5, 0.14); }
  glaze(f, inner, { o: -0.74, glass: 'shop', frame: door ? 'gold' : 'dark', rows: [(spring - sill) / inner.h], t: 0.1, drape: null, cols });
  if (door) for (const s of [-1, 1]) bar(f, 'gold', u + s * 0.14, -0.6, 1.1, 0.04, 0.05, 1.0);
}
/** Гербът на София върху рустиката; z е средата на щита. */
export const crest = (f, u, z) => f.shape('boss', arms, u, 0.15, z, 0.8);
/** Ръкописният надпис „Viva!“ над входа; мерките са от снимка отблизо, z е петата на арката. */
function viva(f, u, z) {
  const strokes = [[[-1.93, 1.76, 0.1], [-1.44, 0.66, 0.11], [-0.99, 1.82, 0.08]], [[-0.56, 1.58, 0.08], [-1.0, 1.14, 0.07]], [[0.2, 1.66, 0.09], [0.16, 1.3, 0.08], [0.44, 1.2, 0.07], [0.72, 1.62, 0.07]],
    [[1.32, 1.56, 0.07], [0.96, 1.42, 0.08], [0.86, 1.16, 0.08], [1.08, 1.12, 0.07], [1.36, 1.5, 0.08], [1.28, 1.08, 0.08], [1.58, 1.14, 0.06]], [[2.28, 1.56, 0.11], [1.72, 0.86, 0.06]]];
  for (const line of strokes) f.parts.own('gold', tube(line.map(([x, y, r]) => [x, 0, y, r]), 6), f.matrix(u, 0.36, z));
  for (const [x, y] of [[-0.62, 1.96], [1.56, 0.66]]) f.parts.world.sphere('gold', ...f.point(u + x, 0.36), z + y, 0.1);
  for (const y of [0.98, 1.5]) beam(f, 'steel', u + 0.1, 0.27, z + y, 3.9, 0.03, 0.03);
}
const medallion = (f, u, z) => { f.shape('boss', wreath, u, 0.12, z, [0.56, 0.5, 0.56]); f.shape('granite', wreath, u, 0.2, z, [0.36, 0.4, 0.36]); };

export function casino(f, us) {
  const doors = us.map((u) => ({ u, r: 1.9, spring: 4.05 })), mid = doors[2];
  pierced(f, 'granite', 0, 6.75, doors.map(portal), { depth: 0.9 });
  rustic(f, 'boss', 0.55, 6.72, doors.map(zone));
  doors.forEach((q, i) => {
    reveal(f, q, { sill: i === 2 ? 0 : 1.4, door: i === 2 });
    if (i === 2) return;
    hood(f, q.u, q.spring + 0.02, q.r - 0.1, 1.3); letters(f, 'gold', 'CASINO', q.u, 1.36, q.spring - 0.2, 0.2, { d: 0.03, gap: 0.3 });
    plate(f, 'gold', q.u, -0.64, 2.95, 1.5, 0.04, 0.16);
  });
  // Гербовете стоят от двете страни на средната арка, медальоните – между крайните двойки.
  for (const s of [-1, 1]) crest(f, mid.u + s * 3.85, 5.55);
  medallion(f, (us[0] + us[1]) / 2, 6.0); medallion(f, (us[3] + us[4]) / 2, 6.0);
  const { u, spring } = mid;
  hood(f, u, 3.3, 1.2, 2.4, 1.45); letters(f, 'gold', 'CASINO', u, 2.47, 3.04, 0.24, { d: 0.03, gap: 0.3 }); viva(f, u, 4.05);
  for (const s of [-1, 1]) {
    f.column('gold', u + s * 1.08, 1.75, 0, 0.09, 1.1); f.column('gold', u + s * 1.08, 1.75, 1.1, 0.03, 2.1);
    [...'CASINO'].forEach((c, k) => letters(f, 'gold', c, u + s * 2.32, 0.26, 4.0 - 0.47 * k, 0.26, { d: 0.03 }));
    f.parts.own('white', lathe([[0.26, 0], [0.4, 0.62], [0.44, 0.78], [0.36, 0.78], [0.001, 0.72]], 12), f.matrix(u + s * 2.9, 1.1, 0)); f.parts.own('plant', lathe([[0.3, 0], [0.34, 0.3], [0.24, 1.0], [0.1, 1.5], [0.001, 1.75]], 8), f.matrix(u + s * 2.9, 1.1, 0.7));
  }
  f.parts.own('gold', lathe([[1.12, 0], [1.16, 0.06], [1.16, 0.4], [1.1, 0.46], [0.001, 0.46]], 18), f.matrix(u, -0.4, 2.9)); f.parts.own('shop', lathe([[1.02, 0.05], [1.02, 2.9]], 18), f.matrix(u, -0.4, 0));
  for (let k = 0; k < 7; k++) bar(f, 'gold', u + 1.05 * Math.cos((k / 6) * PI), -0.4 + 1.05 * Math.sin((k / 6) * PI), 0.05, 0.07, 0.07, 2.86);
  plate(f, 'red', u, 1.0, 0, 1.9, 1.95, 0.04);
}
/** Северният вход откъм площада: арка с червена дограма и герб вдясно. Връща дупките за стената и рустиката. */
export const northDoor = (u) => ({ u, r: 1.8, spring: 3.5 });
export function plazaDoor(f, q) {
  reveal(f, q, { cols: 1 });
  const { u, spring } = q, w = 2 * q.r - 1.2;
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) rib(f, 'red', u + x, -0.68, 0, 0.09, 0.08, spring); for (const z of [0, 2.45, spring - 0.05]) plate(f, 'red', u, -0.68, z, w, 0.08, 0.1);
}
export { portal, zone };

// ——— Залата „Роаял“ към двора на Ротондата

/** Ниският корпус: рустициран етаж с арки и остъклена галерия с колони отгоре. Стената гледа на изток. */
export function royal(f, bays, niches) {
  const L = f.length, top = 15.3, low = bays.map((u) => ({ u, z: 4.0, w: 1.5, h: 3.05, top: 'arch' })), cellar = bays.map((u) => ({ u, z: 1.15, w: 1.3, h: 1.15 }));
  pierced(f, 'recess', 0, 8.9, [...low, ...cellar], { depth: 0.45 });
  for (const op of low) {
    glaze(f, op, { o: -0.35, frame: 'red', rows: [0.72] }); trim(f, 'trim', op, 0, 0.24, 0, 0.1); trim(f, 'trim', op, 0.24, 0.32, 0, 0.14);
    trim(f, 'plaster', op, 0.32, 1.15, 0, 0.02, { inner: false });
    for (let k = 0; k < 7; k++) { // плоски клинове с по-дълъг ключ
      const a = (k * PI) / 7 + 0.02, b = ((k + 1) * PI) / 7 - 0.02, R = k === 3 ? 1.95 : 1.8, at = (q, t) => [op.u + q * Math.cos(t), op.z + op.h - 0.75 + q * Math.sin(t)];
      slabOf(f, 'plaster', [at(1.1, a), at(R, a), at(R, b), at(1.1, b)], 0, 0.06);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) plate(f, 'plaster', op.u + s * 1.48, 0.03, 4.07 + 0.74 * k, 0.72, 0.06, 0.7);
  }
  for (const op of cellar) { pane(f, 'shop', op.u, -0.4, op.z, op.w, op.h); for (const x of spread(-0.5, 0.5, 6)) bar(f, 'iron', op.u + x, -0.1, op.z, 0.035, 0.035, op.h); }
  // Плоски камъни с фуги: лента след лента, прекъснати при прозорците.
  const blocks = (z0, z1, rows, gaps, w) => { for (let r = 0; r < rows; r++) { const h = (z1 - z0) / rows, z = z0 + h * r; let at = 0;
    for (const [a, b] of [...gaps(z), [L, L]]) { const n = Math.max(1, Math.round((a - at) / w)), s = (a - at) / n; if (a - at > 0.15) for (let i = 0; i < n; i++) plate(f, 'plaster', at + s * (i + 0.5), 0.025, z + 0.02, s - 0.04, 0.05, h - 0.04); at = b; } } };
  blocks(0.5, 3.6, 5, (z) => (z > 0.7 && z < 2.3 ? cellar.map((c) => [c.u - 0.8, c.u + 0.8]) : []), 1.5);
  blocks(4.06, 8.8, 8, (z) => bays.map((u) => { const d = z - 6.3; return d > 1.8 ? null : [u - (d <= 0 ? 1.86 : Math.sqrt(3.45 - d * d)), u + (d <= 0 ? 1.86 : Math.sqrt(3.45 - d * d))]; }).filter(Boolean), 1.35);
  for (const u of niches) { plate(f, 'trim', u, 0.06, 4.6, 0.62, 0.12, 0.14); slabOf(f, 'trim', outline({ u, z: 4.74, w: 0.6, h: 2.4, top: 'arch' }, 0, 0, 8), 0, 0.08); pane(f, 'dark', u, 0.085, 4.86, 0.3, 1.9); plate(f, 'trim', u, 0.12, 6.86, 0.8, 0.24, 0.12); }
  const line = (profile) => sweep(f.parts, 'trim', [f.point(0, 0), f.point(L, 0)], profile, { closed: false });
  line([[0, 3.62], [0.16, 3.62], [0.16, 3.86], [0, 4.0]]); line([[0, 8.86], [0.1, 8.86], [0.14, 9.0], [0.34, 9.12], [0.34, 9.28], [0, 9.36]]);
  // Парапетът с канелирани полета, галерията от арки върху колони и корнизът.
  plate(f, 'recess', L / 2, -0.2, 9.3, L, 0.4, 1.14); line([[0, 10.34], [0.12, 10.36], [0.12, 10.46], [0, 10.5]]);
  const n = Math.round(L / 3.5), s = L / n, z = 10.48, r = 0.92, spring = 13.2, holes = [];
  for (let i = 0; i < n; i++) {
    const u = s * (i + 0.5), arc = spread(0, PI, 11).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)]), half = s / 2 - 0.24, hole = [[u - half, z], [u + half, z], [u + half, spring], ...arc, [u - half, spring]];
    holes.push(hole); own(f, 'glass', sheet(face(hole, [], -0.3))); if (chance(i, 4) < 0.6) for (const x of [-1, 1]) pane(f, 'drape', u + x * half * 0.62, -0.29, z + 0.62, half * 0.7, 2.0);
    for (const x of [-half + 0.03, -0.86, 0, 0.86, half - 0.03]) rib(f, 'frame', u + x, -0.25, z, 0.08, 0.08, spring - z); for (const q of [z, z + 0.58, spring - 0.06]) plate(f, 'frame', u, -0.25, q, 2 * half, 0.08, 0.08);
    const op = { u, z: spring - 0.001, w: 2 * r, h: r + 0.001, top: 'arch' }; trim(f, 'trim', op, 0, 0.24, 0, 0.07); trim(f, 'trim', op, 0.24, 0.31, 0, 0.12);
    plate(f, 'trim', s * i, 0.06, spring, s - 2 * (r + 0.24), 0.12, 0.07);
    for (const x of spread(-1.05, 1.05, 11)) rib(f, 'trim', u + x, 0.03, 9.5, 0.1, 0.06, 0.62);
  }
  pierced(f, 'trim', 10.44, top - 0.5, [], { depth: 0.36, holes });
  for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.14, Math.max(0.14, s * i)); plate(f, 'trim', u, 0.05, 10.44, 0.46, 0.3, 0.24); f.shape('trim', shaft, u, 0.07, 10.68, [0.16, 0.16, 2.26]); plate(f, 'trim', u, 0.06, 12.94, 0.4, 0.34, 0.1); plate(f, 'trim', u, 0.07, 13.04, 0.5, 0.4, 0.16); }
  line([[0, top - 0.55], [0.1, top - 0.55], [0.14, top - 0.4], [0.42, top - 0.26], [0.42, top - 0.08], [0.48, top], [0, top + 0.05]]);
}
