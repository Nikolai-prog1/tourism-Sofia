// Хотел „Балкан“: лоджиите с колони, издадените еркери, входът със стъклената козирка,
// магазините, казиното откъм Ларгото и ниският корпус със залата „Роаял“ към Ротондата.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=a8babfa5';
import { atticBase, dentils, glaze, pierced, shaftOf, slab, sweep, trim } from './facade-parts.js?v=a8babfa5';
import { crest, wallFlag } from './facade-ornament.js?v=a8babfa5';
import {
  archEaves, composite, console2, flatCapital, letters, pierced9, railing, rosette, rustic, scrolls, skin, vault, wedges,
} from './largo-parts.js?v=a8babfa5';

export const BASE = 7.65, ORDER = 20.4, SPRING = 24.72, EAVE = 28.72, DECK = 20.5;
export const FLOORS = { two: { z: 8.42, h: 2.42 }, three: { z: 12.92, h: 2.06 }, four: { z: 16.62, h: 2.02 }, five: { z: 20.78, h: 1.46 }, six: { z: 23.98, h: 1.7 } };
export const wide = 1.42;
const shaft = shaftOf(0.86, 20);

/** Аркадата на горните два етажа: us са осите на арките, step е стъпката им. Връща дупката в стената. */
export function arcade(f, us, step, { deep = 1.3, radius = step / 2 - 0.4 } = {}) {
  const a = us[0] - radius, b = us.at(-1) + radius, arc = (u) => Array.from({ length: 15 }, (_, i) => [u + radius * Math.cos((i * Math.PI) / 14), SPRING + radius * Math.sin((i * Math.PI) / 14)]);
  const hole = [[a, DECK], [b, DECK], ...us.slice().reverse().flatMap(arc)];
  for (const u of us) {
    vault(f, 'wall', u, SPRING, radius, -0.02, -deep);
    trimArch(f, u, SPRING, radius, 0.13);
    // Дъното на лоджията с правоъгълен прозорец долу и френски прозорец с балконче горе.
    const low = { u, z: FLOORS.five.z, w: 1.3, h: 1.44 }, high = { u, z: 23.02, w: 1.3, h: 2.72, top: 'arch' };
    const back = [[u - radius - 0.02, DECK - 0.1], [u + radius + 0.02, DECK - 0.1], [u + radius + 0.02, SPRING], ...arc(u).slice(1, -1), [u - radius - 0.02, SPRING]];
    f.panel('wall', back, -deep - 0.3, 0.3, 0, [rect(low), archHole(high)]);
    for (const [op, rows] of [[low, []], [high, [0.72]]]) glaze(f, op, { o: -deep - 0.2, rows, t: 0.08, blind: 'white', chance: 0.2 });
    trim(f, 'trim', low, 0, 0.15, -deep, 0.06, 0); trim(f, 'trim', high, 0, 0.12, -deep, 0.06, 0);
    f.box('trim', u, -deep + 0.27, 22.84, 1.86, 0.54, 0.14); f.box('trim', u, -deep + 0.18, 22.7, 0.66, 0.36, 0.14); f.box('trim', u, -deep + 0.05, 22.42, 1.7, 0.1, 0.08);
    railing(f, u, -deep, 22.98, 1.68, 0.5, 0.92);
  }
  // Подът, страничните стени и пиластрите в двата края.
  f.box('trim', (a + b) / 2, -deep / 2 - 0.1, DECK - 0.16, b - a, deep + 0.2, 0.18);
  for (const [u, s] of [[a, -1], [b, 1]]) {
    f.box('wall', u + s * 0.1, -deep / 2, DECK, 0.2, deep, SPRING - DECK);
    f.box('trim', u + s * 0.16, 0.03, DECK, 0.3, 0.1, SPRING - DECK - 0.4); f.shape('trim', flatCapital, u + s * 0.16, 0.02, SPRING - 0.42, [0.34, 0.7, 0.76]);
  }
  for (let i = 0; i + 1 < us.length; i++) {
    const u = (us[i] + us[i + 1]) / 2, r = 0.43;
    f.box('wall', u, -deep / 2 - 0.36, DECK, step - 2 * radius + 0.02, deep - 0.72, SPRING - DECK);
    f.box('trim', u, -0.32, DECK - 0.04, 1.06, 1.0, 0.3);
    f.shape('trim', atticBase, u, -0.3, DECK + 0.2, [r / 1.05, r / 1.05, 0.42]);
    f.shape('trim', shaft, u, -0.3, DECK + 0.42, [r, r, SPRING - DECK - 0.42 - 0.46]);
    f.shape('ornament', composite, u, -0.3, SPRING - 0.46, [r * 0.86, r * 0.86, 0.37]);
    // Малката капка в петите на арките.
    f.panel('ornament', [[u - 0.06, SPRING + 0.3], [u + 0.06, SPRING + 0.3], [u + 0.13, SPRING + 0.86], [u + 0.07, SPRING + 0.98], [u - 0.07, SPRING + 0.98], [u - 0.13, SPRING + 0.86]], 0, 0.07);
  }
  return hole;
}
const rect = ({ u, z, w, h }) => [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]].reverse();
const archHole = ({ u, z, w, h }) => [[u - w / 2, z], [u + w / 2, z], ...spread(0, Math.PI, 13).map((a) => [u + (w / 2) * Math.cos(a), z + h - w / 2 + (w / 2) * Math.sin(a)])].reverse();
function trimArch(f, u, z, r, w, o = 0, mat = 'trim') {
  const ring = (q) => spread(0, Math.PI, 17).map((a) => [u + q * Math.cos(a), z + q * Math.sin(a)]);
  f.panel(mat, [...ring(r + w), ...ring(r).reverse()], o, 0.07); f.panel(mat, [...ring(r + w + 0.05), ...ring(r + w - 0.03).reverse()], o, 0.11);
}

/** Издаденият еркер с една висока лоджия, дъговиден корниз и две конзоли. */
export function bay(f, u) {
  const out = 0.78, half = 2.28, r = 1.42, top = EAVE - 1.5, open = [[u - r, DECK], [u + r, DECK], ...spread(0, Math.PI, 15).map((a) => [u + r * Math.cos(a), SPRING + r * Math.sin(a)])];
  const curve = archEaves(f, u, 2.0, EAVE, 1.0, out);
  // Челото с отвора и релефа, страните и дълбоката ниша.
  f.panel('wall', [[u - half, DECK - 0.1], [u + half, DECK - 0.1], [u + half, top], ...curve.map(([x, z]) => [x, z - 1.3]).reverse(), [u - half, top]], out - 0.4, 0.4, 0, [open.slice().reverse()]);
  for (const s of [-1, 1]) f.box('wall', u + s * (half - 0.2), out / 2 - 0.2, DECK - 0.1, 0.4, out + 0.1, EAVE - DECK - 0.4);
  f.panel('roof', [...curve.map(([x, z]) => [x, z + 0.05]), ...curve.map(([x, z]) => [x, z - 0.1]).reverse()], -3.4, 4.0);
  f.panel('wall', [...curve.map(([x, z]) => [x, z - 0.05]), [u + 2, EAVE - 0.4], [u - 2, EAVE - 0.4]], -0.4, 0.4);
  vault(f, 'wall', u, SPRING, r, out - 0.02, -0.55); trimArch(f, u, SPRING, r, 0.16, out);
  const low = { u, z: FLOORS.five.z, w: 1.24, h: 1.44 }, high = { u, z: 23.02, w: 1.24, h: 2.6, top: 'arch' };
  f.panel('wall', open, -0.85, 0.3, 0, [rect(low), archHole(high)]);
  for (const s of [-1, 1]) f.box('wall', u + s * (r + 0.05), 0.1, DECK, 0.1, 1.3, SPRING - DECK);
  glaze(f, low, { o: -0.75, rows: [], t: 0.08, blind: 'white', chance: 0.2 }); glaze(f, high, { o: -0.75, rows: [0.72], t: 0.08, blind: 'white', chance: 0.2 });
  trim(f, 'trim', low, 0, 0.14, -0.55, 0.06, 0); trim(f, 'trim', high, 0, 0.12, -0.55, 0.06, 0);
  f.box('trim', u, -0.28, 22.84, 1.8, 0.54, 0.14); f.box('trim', u, -0.36, 22.7, 0.62, 0.36, 0.14); railing(f, u, -0.55, 22.98, 1.62, 0.5, 0.92);
  // Пиластрите с капители и богатият релеф над арката.
  for (const s of [-1, 1]) {
    const x = u + s * (half - 0.4);
    f.box('trim', x, out + 0.05, DECK, 0.84, 0.12, 0.34); f.box('trim', x, out + 0.03, DECK + 0.34, 0.74, 0.07, SPRING - DECK - 0.8);
    f.shape('ornament', flatCapital, x, out, SPRING - 0.46, [0.78, 0.9, 0.9]); f.box('trim', u + s * (half + 0.02), out / 2, SPRING - 0.02, 0.1, out, 0.08);
  }
  f.shape('ornament', scrolls, u, out, SPRING + r + 0.52, [1.15, 1.7, 1.35]); f.shape('ornament', scrolls, u, out, SPRING + r + 0.92, [0.6, 1.5, 1.1]);
  for (const s of [-1, 1]) f.shape('ornament', scrolls, u + s * 1.35, out, SPRING + r - 0.12, [0.42, 1.2, 0.9]);
  // Плочата с фриз от канелюри, розети по краищата и двете големи конзоли.
  f.box('trim', u, 0.5, DECK - 0.36, 5.3, 1.42, 0.3); f.box('trim', u, 0.45, DECK - 0.5, 5.1, 1.26, 0.14);
  f.box('trim', u, 0.42, 19.24, 4.9, 1.04, 0.68); f.box('trim', u, 0.45, 19.1, 5.02, 1.12, 0.14);
  dentils(f, 'ornament', 19.34, 0.5, 0.09, 0.05, 0.17, { from: u - 1.7, to: u + 1.7, o: 0.94 });
  for (const s of [-1, 1]) {
    f.box('trim', u + s * 2.12, 0.97, 19.24, 0.56, 0.08, 0.66); f.shape('ornament', rosette, u + s * 2.12, 1.0, 19.57, [0.2, 0.7, 0.2]);
    f.shape('trim', console2, u + s * 1.72, 0, 19.1, [0.56, 0.92, 0.86]);
  }
}

// ——— Главният вход

export function entrance(f, u) {
  const W = 11.2, L = W / 2;
  // Тъмен гранит с бронзови ленти, въртяща врата и две странични.
  f.box('dark', u, 0.1, 0.62, W, 0.3, 4.6);
  for (const x of [-4.95, -3.0, 3.0, 4.95]) f.box('gold', u + x, 0.27, 0.62, 0.05, 0.05, 4.4);
  for (const x of [-1.95, 1.95]) for (const k of [-0.16, 0, 0.16]) f.box('gold', u + x + k, 0.27, 1.1, 0.035, 0.05, 3.9 - 3 * Math.abs(k));
  for (const z of [1.9, 3.35, 4.55]) for (const x of [-1.95, 1.95]) f.box('gold', u + x, 0.27, z, 1.5, 0.04, 0.03);
  for (const s of [-1, 1]) { const d = { u: u + s * 3.95, z: 0.62, w: 1.5, h: 2.5 }; f.box('shop', d.u, 0.3, d.z, d.w, 0.06, d.h); trim(f, 'gold', d, 0, 0.09, 0.26, 0.14, 0); f.box('gold', d.u, 0.35, d.z, 0.06, 0.06, d.h); }
  f.parts.own('shop', lathe([[1.0, 0], [1.0, 2.5]], 24), f.matrix(u, 0.7, 0.66)); f.column('gold', u, 0.7, 3.14, 1.06, 0.5);
  for (let k = 0; k < 8; k++) f.box('gold', u + 1.0 * Math.cos(k * Math.PI / 4), 0.7 + 1.0 * Math.sin(k * Math.PI / 4), 0.64, 0.06, 0.06, 2.5);
  // Каменната рамка с три плоски арки, която носи терасата.
  const arches = [-3.62, 0, 3.62].map((x) => ({ u: u + x, z: 4.6, w: 3.2, h: 2.12, top: 'seg', rise: 0.42 }));
  f.panel('trim', [[u - L, 4.4], [u - L + 0.32, 4.4], ...arches.flatMap((a) => segHole(a, 4.4)), [u + L - 0.32, 4.4], [u + L, 4.4], [u + L, 7.42], [u - L, 7.42]], 0.95, 0.34);
  for (const a of arches) { trim(f, 'trim', { ...a, z: 5.4, h: 1.32 }, 0.02, 0.16, 1.29, 0.06, 0); f.box('shop', a.u, 0.9, 5.0, 3.1, 0.05, 1.7); for (const x of spread(-1.2, 1.2, 5)) f.box('gold', a.u + x, 0.94, 5.0, 0.05, 0.06, 1.7); }
  f.box('trim', u, 0.68, 7.36, W + 0.3, 1.5, 0.2);
  for (const s of [-1, 1]) f.box('trim', u + s * (L - 0.17), 0.7, 0.62, 0.34, 1.18, 6.8);
  // Терасата с ажурен парапет, саксии и седем знамена.
  const o = 1.36;
  for (const s of [-1, 1]) { f.box('trim', u + s * (L + 0.02), 0.7, 7.56, 0.24, 1.44, 1.0); }
  for (const x of [-L + 0.1, -1.9, 1.9, L - 0.1]) f.box('trim', u + x, o - 0.08, 7.56, 0.5, 0.3, 0.92);
  for (const x of [-3.72, 0, 3.72]) pierced9(f, 'ornament', u + x, 7.68, 3.2, 0.68, o - 0.13);
  f.box('trim', u, o - 0.08, 7.56, W, 0.22, 0.13); f.box('trim', u, o - 0.08, 8.38, W + 0.4, 0.36, 0.13);
  for (const x of spread(-L + 0.6, L - 0.6, 10)) { f.box('sign', u + x, o - 0.06, 8.51, 0.86, 0.24, 0.2); f.box('plant', u + x, o - 0.06, 8.7, 0.76, 0.22, 0.14); f.box('red', u + x + 0.1, o - 0.05, 8.82, 0.4, 0.16, 0.05); }
  const flags = [['blue', 'white', 'blue'], ['white'], ['blue'], ['white', 'sign', 'red'], ['red'], ['blue'], ['sign']];
  flags.forEach((colors, i) => wallFlag(f, u + (i - 3) * 1.76, o + 0.1, 8.16, { length: 2.7, cloth: 1.9, colors }));
  // Стъклената козирка: девет стоманени ребра, издигнати навън, и стъкло между тях.
  const near = 1.3, far = 5.0, zn = 4.55, zf = 5.4, P = f.parts, at = (x, q, z) => [...f.point(u + x, q), z];
  for (const x of spread(-6.1, 6.1, 9)) {
    P.rod('steel', at(x * 0.93, near, zn), at(x, far, zf), 0.06); P.rod('steel', at(x * 0.93, near, zn + 0.5), at(x * 0.98, far - 1.3, zf - 0.16), 0.03);
    f.box('steel', u + x, far + 0.05, zf - 0.12, 0.16, 0.2, 0.2);
  }
  P.rod('steel', at(-6.2, far, zf), at(6.2, far, zf), 0.075); P.rod('steel', at(-5.9, near + 0.15, zn), at(5.9, near + 0.15, zn), 0.09); P.rod('steel', at(-6, 3.1, 4.98), at(6, 3.1, 4.98), 0.045);
  P.own('shopGlass', skin([[[-5.75, near, zn + 0.08], [-6.15, far, zf + 0.08], [6.15, far, zf + 0.08], [5.75, near, zn + 0.08]].reverse(), [[-5.75, near, zn + 0.07], [-6.15, far, zf + 0.07], [6.15, far, zf + 0.07], [5.75, near, zn + 0.07]]]), f.matrix(u, 0, 0));
  for (const s of [-1, 1]) { P.rod('steel', at(s * 5.5, 1.5, 0.6), at(s * 5.7, 1.5, zn), 0.1); P.rod('steel', at(s * 5.55, 1.5, 3.2), at(s * 5.95, 3.4, 4.95), 0.05); }
  // Платформата и стъпалата.
  f.box('granite', u, 1.9, 0, W + 0.6, 3.9, 0.62);
  for (let k = 0; k < 4; k++) f.box('granite', u, 4.0 + 0.32 * k, 0, W - 0.4, 0.34, 0.5 - 0.125 * k);
}
function segHole({ u, w, z, h, rise }, foot) {
  const R = (w * w / 4 + rise * rise) / (2 * rise), cz = z + h - R, a = Math.asin(w / 2 / R);
  return [[u - w / 2, foot], ...spread(-a, a, 11).map((t) => [u + R * Math.sin(t), cz + R * Math.cos(t)]), [u + w / 2, foot]];
}

/** Остъклен магазин по контур ring (външната страна вдясно) с ребра, цокъл и ламелна козирка. */
export function shops(P, ring, wall) {
  const path = ring.map((p) => p);
  P.prism('granite', [[...ring, ring[0]]], 0, 0.55); P.prism('shop', [[...ring, ring[0]]], 0.55, 0.05); P.prism('steel', [[...ring, ring[0]]], 4.42, 0.16);
  sweep(P, 'granite', path, [[0, 0.4], [0.08, 0.42], [0.08, 0.55], [0, 0.58]], { closed: false });
  for (let i = 0; i + 1 < ring.length; i++) {
    const f = P.wall(ring[i], ring[i + 1]), L = f.length, n = Math.max(1, Math.round(L / 2.05));
    f.box('shopGlass', L / 2, -0.04, 0.6, L, 0.03, 3.82);
    for (let k = 0; k <= n; k++) { const u = Math.min(L - 0.03, Math.max(0.03, (k * L) / n)); f.box('steel', u, -0.02, 0.58, 0.05, 0.09, 3.86); if (k < n) f.box('frame', u + 0.02, 0.12, 0.6, 0.018, 0.24, 3.8); }
    for (const z of [0.58, 3.5, 4.3]) f.box('steel', L / 2, -0.02, z, L, 0.07, 0.05);
    if (L < 6) continue;
    // Витрините: пердета, пана и манекени зад стъклото.
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) * L) / n, q = (k * 7 + Math.round(wall)) % 5;
      if (q < 2) f.box('white', u, -0.35, 1.9, L / n - 0.3, 0.04, 2.3);
      if (q === 2 || q === 4) { f.box('white', u, -0.7, 0.9, 1.25, 0.06, 2.0); f.box(q === 2 ? 'sign' : 'red', u, -0.66, 1.1, 1.0, 0.03, 1.6); }
      if (q !== 3) for (const x of [-0.45, 0.3]) { f.parts.own('white', mannequin, f.matrix(u + x, -0.75, 0.62)); f.box(q ? 'red' : 'dark', u + x, -0.75, 1.42, 0.42, 0.26, 0.55); }
      if (k === 1 || k === n - 2) { f.box('gold', u, 0.0, 3.62, 1.2, 0.04, 0.14); }
    }
  }
  // Ламелната козирка на стоманени конзоли.
  for (const o of [0.35, 0.62, 0.89]) sweep(P, 'steel', path, slab(4.86, 0.07, 0.2).map(([a, z]) => [a + o, z + 0.02 * o]), { closed: false });
  sweep(P, 'steel', path, [[0.02, 4.58], [0.1, 4.58], [0.1, 4.82], [0.02, 4.82]], { closed: false });
  for (let i = 0; i + 1 < ring.length; i++) { const f = P.wall(ring[i], ring[i + 1]); for (const u of spread(0.2, f.length - 0.2, Math.max(2, Math.round(f.length / 2.05) + 1))) f.box('steel', u, 0.5, 4.78, 0.06, 1.1, 0.07); }
}
const mannequin = lathe([[0.16, 0], [0.16, 0.03], [0.05, 0.05], [0.07, 0.4], [0.14, 0.75], [0.17, 0.95], [0.11, 1.1], [0.19, 1.35], [0.06, 1.45], [0.05, 1.5], [0.1, 1.6], [0.09, 1.72], [0.001, 1.78]], 8);

/** Прав сенник над витрина. */
export function awning(f, u, z, w, out, drop, mat = 'white') {
  const a = [[-w / 2, 0.05, 0], [-w / 2, out, -drop], [w / 2, out, -drop], [w / 2, 0.05, 0]], b = [[-w / 2, out, -drop], [-w / 2, out, -drop - 0.2], [w / 2, out, -drop - 0.2], [w / 2, out, -drop]];
  f.parts.own(mat, skin([a.slice().reverse(), a, b.slice().reverse(), b]), f.matrix(u, 0, z));
  for (const s of [-1, 1]) f.parts.rod('steel', [...f.point(u + s * w / 2, 0.05), z - drop], [...f.point(u + s * w / 2, out), z - drop], 0.02);
}

// ——— Казиното в аркадата към Ларгото

/** Сферичен сенник: радиус r, издаден out, с волан; петата е z. */
function hood(f, u, z, r, out, mat = 'red') {
  const p = (i, j) => { const a = (i * Math.PI) / 16, b = (j * Math.PI) / 12; return [r * Math.cos(a), 0.06 + out * Math.sin(a) ** 0.7 * Math.sin(b), r * Math.sin(a) * Math.cos(b)]; }, quads = [];
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 6; j++) quads.push([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]);
    const a = p(i, 6), b = p(i + 1, 6), low = ([x, y], k) => [x, y, -0.3 - 0.03 * (k % 2)];
    quads.push([a, b, low(b, i + 1), low(a, i)]);
  }
  const both = [...quads, ...quads.map((q) => q.slice().reverse())];
  f.parts.own(mat, skin(both), f.matrix(u, 0, z));
}

export function casino(f, us) {
  const r = 1.74, spring = 3.0, holes = us.map((u) => ({ u, z: 0, w: 2 * r, h: spring + r, top: 'arch' }));
  pierced(f, 'granite', 0, 6.75, holes, { depth: 0.9 });
  const zones = us.map((u) => ({ u, half: r + 0.68, spring }));
  // Гербовете на София между средните арки прекъсват рустиката.
  const arms = [(us[1] + us[2]) / 2, (us[2] + us[3]) / 2];
  rustic(f, 'boss', 0.58, 6.72, [...zones, ...arms.map((u) => ({ u, half: 0.62, z0: 4.4, z1: 6.1 }))]);
  for (const u of arms) { f.box('granite', u, 0.04, 4.5, 1.6, 0.1, 1.6); f.shape('boss', crest, u, 0.08, 5.1, [0.86, 1.1, 0.86]); }
  us.forEach((u, i) => {
    wedges(f, 'boss', u, spring, r + 0.02, r + 0.64, 11);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) f.box('boss', u + s * (r + 0.33), 0.055, 0.6 + 0.6 * k, 0.6, 0.13, 0.575);
    // Профилираната каса влиза на три стъпки навътре.
    const op = { u, z: 0, w: 2 * r, h: spring + r, top: 'arch' };
    [[0, -0.12, -0.3], [-0.16, -0.32, -0.22], [-0.3, -0.52, -0.2]].forEach(([grow, o, d]) => trim(f, 'granite', { ...op, w: op.w + 2 * grow, h: op.h + grow }, -0.18, 0.02, o + d, -d, 0));
    const inner = { u, z: i === 2 ? 0.1 : 0.62, w: 2 * r - 0.94, h: spring + r - 0.47 - (i === 2 ? 0.1 : 0.62), top: 'arch' };
    if (i !== 2) f.box('granite', u, -0.5, 0, inner.w + 0.1, 0.5, 0.62);
    glaze(f, inner, { o: -0.72, glass: 'shop', frame: i === 2 ? 'gold' : 'dark', cols: 2, rows: [0.62], t: 0.1 });
    if (i === 2) return;
    hood(f, u, spring + 0.06, r - 0.1, 1.15); f.box('gold', u, 0.35, 1.62, 1.9, 0.05, 0.08);
  });
  const u = us[2];
  hood(f, u, spring - 0.1, 1.45, 2.3); letters(f, 'gold', 'CASINO', u, 2.18, spring - 0.37, 0.2, { d: 0.03, gap: 0.3 });
  letters(f, 'gold', 'VIVA', u, 0.3, spring + 1.5, 0.8, { d: 0.08, gap: 0.28 });
  for (const s of [-1, 1]) {
    f.column('gold', u + s * 1.4, 2.2, 0, 0.09, 1.0); f.column('gold', u + s * 1.4, 2.2, 1.0, 0.03, 1.9);
    for (const [c, k] of [...'CASINO'].map((q, n) => [q, n])) letters(f, 'gold', c, u + s * 2.1, 0.14, 2.95 - 0.38 * k, 0.24, { d: 0.03 });
    f.parts.own('white', lathe([[0.26, 0], [0.4, 0.62], [0.44, 0.62], [0.44, 0.78], [0.36, 0.78], [0.34, 0.7], [0.001, 0.7]], 16), f.matrix(u + s * 2.5, 1.1, 0));
    f.parts.own('plant', lathe([[0.3, 0], [0.34, 0.3], [0.24, 1.0], [0.1, 1.5], [0.001, 1.65]], 9), f.matrix(u + s * 2.5, 1.1, 0.7));
  }
  for (let k = 0; k < 10; k++) f.box('gold', u - 1.02 + 0.227 * k, -0.45, 0.1, k % 3 ? 0.03 : 0.08, 0.08, 2.5);
  f.parts.own('gold', lathe([[1.08, 0], [1.12, 0.06], [1.12, 0.42], [1.06, 0.46], [0.001, 0.46]], 24), f.matrix(u, -0.5, 2.5));
  f.box('red', u, 1.0, 0, 2.2, 1.9, 0.04);
}

// ——— Залата „Роаял“ към двора на Ротондата

/** Ниският корпус: рустициран етаж с арки и остъклена галерия с колони отгоре. Стената гледа на изток. */
export function royal(f, bays2, niches) {
  const L = f.length, floor = { z: 4.0, spring: 6.3 }, top = 15.3;
  const low = bays2.map((u) => ({ u, z: floor.z, w: 1.5, h: 3.05, top: 'arch' })), cellar = bays2.map((u) => ({ u, z: 1.15, w: 1.3, h: 1.15 }));
  pierced(f, 'plaster', 0, 8.9, [...low, ...cellar], { depth: 0.45 });
  for (const op of low) {
    glaze(f, op, { o: -0.35, frame: 'red', rows: [0.76], blind: 'white', chance: 0.9 }); trim(f, 'trim', op, 0, 0.26, 0, 0.1, 0); trim(f, 'trim', op, 0.26, 0.34, 0, 0.14, 0);
    wedges(f, 'plaster', op.u, op.z + op.h - 0.75, 1.1, 1.85, 7, { out: 0.06, key: 0.12 });
  }
  for (const op of cellar) { f.box('shop', op.u, -0.4, op.z, op.w, 0.05, op.h); for (const x of spread(-0.55, 0.55, 8)) f.box('iron', op.u + x, -0.1, op.z, 0.03, 0.03, op.h); }
  rustic(f, 'plaster', 0.5, 3.6, cellar.map(({ u, z, w, h }) => ({ u, half: w / 2 + 0.16, z0: z, z1: z + h })), { course: 0.62, block: 1.5, out: 0.05 });
  rustic(f, 'plaster', 4.06, 8.8, bays2.map((u) => ({ u, half: 1.86, spring: 6.3 })).flatMap((q) => [q]), { course: 0.6, block: 1.35, out: 0.05 });
  for (const op of low) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) f.box('plaster', op.u + s * 1.48, 0.02, 4.07 + 0.74 * k, 0.72, 0.09, 0.7);
  for (const u of niches) {
    f.box('trim', u, 0.05, 4.6, 0.62, 0.1, 0.14); f.panel('trim', [[u - 0.3, 4.74], [u + 0.3, 4.74], ...spread(0, Math.PI, 9).map((a) => [u + 0.3 * Math.cos(a), 6.9 + 0.3 * Math.sin(a)])], 0, 0.07);
    f.box('dark', u, 0.075, 4.86, 0.3, 0.02, 1.9); f.box('trim', u, 0.12, 6.86, 0.8, 0.24, 0.12);
  }
  const at = (profile, mat = 'trim') => sweep(f.parts, mat, [f.point(0, 0), f.point(L, 0)], profile, { closed: false });
  at([[0, 3.62], [0.16, 3.62], [0.16, 3.86], [0.08, 3.98], [0, 4.0]]); at([[0, 8.86], [0.1, 8.86], [0.14, 9.0], [0.34, 9.12], [0.34, 9.28], [0, 9.36]]);
  // Парапетът с канелирани полета, галерията от арки върху чифтове колони и корнизът.
  f.box('trim', L / 2, -0.2, 9.3, L, 0.4, 1.14); at([[0, 10.34], [0.12, 10.36], [0.12, 10.46], [0, 10.5]]);
  const n = Math.round(L / 3.5), s = L / n, ops = [];
  for (let i = 0; i < n; i++) {
    const u = s * (i + 0.5), z = 10.48, r = 0.92, spring = 13.2;
    const op = [[u - s / 2 + 0.24, z], [u + s / 2 - 0.24, z], [u + s / 2 - 0.24, spring], ...spread(0, Math.PI, 13).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)]), [u - s / 2 + 0.24, spring]];
    ops.push(op.slice().reverse());
    f.box('glass', u, -0.3, z, s - 0.5, 0.04, spring - z); f.panel('glass', [...spread(0, Math.PI, 13).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)])], -0.32, 0.04);
    for (const x of [-s / 2 + 0.27, -0.86, 0, 0.86, s / 2 - 0.27]) f.box('frame', u + x, -0.25, z, 0.08, 0.08, spring - z);
    for (const q of [z, z + 0.58, spring - 0.06]) f.box('frame', u, -0.25, q, s - 0.5, 0.08, 0.08);
    trimArch(f, u, spring, r, 0.26, 0);
    dentils(f, 'trim', 9.5, 0.62, 0.09, 0.05, 0.2, { from: u - 1.15, to: u + 1.15 });
  }
  f.panel('trim', [[0, 10.44], [L, 10.44], [L, top - 0.5], [0, top - 0.5]], -0.36, 0.36, 0, ops);
  for (let i = 0; i <= n; i++) {
    const u = Math.min(L - 0.14, Math.max(0.14, s * i));
    f.box('trim', u, 0.05, 10.44, 0.46, 0.3, 0.24); f.column('trim', u, 0.05, 10.68, 0.15, 2.26); f.box('trim', u, 0.06, 12.94, 0.4, 0.34, 0.1); f.box('trim', u, 0.07, 13.04, 0.5, 0.4, 0.16);
  }
  at([[0, top - 0.55], [0.1, top - 0.55], [0.14, top - 0.4], [0.42, top - 0.26], [0.42, top - 0.08], [0.48, top], [0, top + 0.05]]);
}
