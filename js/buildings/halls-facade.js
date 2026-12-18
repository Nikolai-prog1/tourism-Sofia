// Централни хали: фасадните елементи на крилата. Всичко е в рамката на стената (kit.js):
// u по стената, o навън от лицето ѝ, z нагоре, метри. Лицето на стената е o = 0; ядрото на
// сградата е на o = −DEEP, затова стъклата стоят вдлъбнати, а пиластрите и архиволтите хвърлят сянка.
//
// Мерките са по снимки 028 и 027 от Commons (фронтално към „Мария Луиза“, 2026 г.), 009 и 011
// (от ъгъла с „Екзарх Йосиф“) и 06 (детайл на една ос). Широчината на осите е от кадастъра:
// 3,925 м по източната и западната фасада и 4,0 м по северната и южната.
import * as THREE from 'three';
import { lathe } from './kit.js?v=5d977e9';

export const DEEP = 0.35;
export const EAVE = 9.4; // горният ръб на корниза
export const FRIEZE = 8.42; // долният ръб на фриза с аркатурата
// Тухлените ивици: долните им ръбове, по 0,22 м. Най-горната (8,14 м) минава по целия фриз.
export const STRIPES = [2.58, 3.38, 4.18, 4.98, 5.78, 6.58, 7.38];
export const TOP_STRIPE = 8.14;
const STRIPE = 0.22;

// Една ос на крилото: голям арковиден прозорец над каменна престилка.
const WIN = 2.0, R = WIN / 2, GLASS = 4.12, SILL = 3.95, CROWN = 7.0, SPRING = CROWN - R;
const COL = 1.38; // колонките под импостите, от средата на прозореца
const FRAME = R + 0.18, VOLT = R + 0.42, MOULD = R + 0.6;

const cube = new THREE.BoxGeometry(1, 1, 1);
export const disc = new THREE.CylinderGeometry(1, 1, 1, 18); // оста е по o: розети и циферблати
const disc8 = new THREE.CylinderGeometry(1, 1, 1, 8);
export const shaft = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2); // оста е по z
export const ball = new THREE.SphereGeometry(1, 10, 7);
const petalGeom = new THREE.SphereGeometry(1, 6, 4);
// Византийски капител: обърната пресечена пирамида със заоблени ръбове.
export const capitalGeom = lathe([[0.55, 0], [0.62, 0.08], [0.78, 0.45], [0.98, 0.82], [1, 1]], 8);
// Каменното „кълбо“ над фронтоните: ниска ваза върху кръгла основа.
export const knobGeom = lathe([[0.62, 0], [0.62, 0.1], [0.5, 0.16], [0.56, 0.3], [0.86, 0.48],
  [0.92, 0.62], [0.78, 0.78], [0.5, 0.88], [0.24, 0.94], [0.2, 1.02], [0.01, 1.06]], 12);

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

/** Точки по дъга около (uc, zc) с радиус r от ъгъл from до to. */
export function arc(uc, zc, r, from, to, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = from + (to - from) * i / n;
    return [uc + r * Math.cos(t), zc + r * Math.sin(t)];
  });
}

/** Пръстен между r0 и r1 (архиволта, обшивка на арка). */
export function ringPts(uc, zc, r0, r1, from = 0, to = Math.PI, n = 12) {
  return [...arc(uc, zc, r1, from, to, n), ...arc(uc, zc, r0, to, from, n)];
}

/** Арковиден отвор с ширина w от z до темето top. */
export function archPts(u, z, w, top, n = 12) {
  const r = w / 2;
  return [[u - r, z], [u + r, z], ...arc(u, top - r, r, 0, Math.PI, n)];
}

/** Стената над арка: от петата spring до top, между from и to, с полукръгъл изрез с радиус r. */
export function spandrelPts(u, spring, r, top, from, to, n = 14) {
  return [[from, spring], ...arc(u, spring, r, Math.PI, 0, n), [to, spring], [to, top], [from, top]];
}

/**
 * Плоча по контур [[u, z]] от o до o + depth, като Frame.panel, но за многократна употреба:
 * поставя се с f.shape(mat, geometry, u, 0, 0) и не се освобождава.
 */
export function slab(points, o, depth, holes = []) {
  const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  shape.holes = holes.map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 })
    .rotateX(Math.PI / 2).translate(0, o + depth, 0);
}

/** Кутия между u0–u1, o0–o1, z0–z1 в рамката f. */
export function block(f, mat, u0, u1, o0, o1, z0, z1) {
  if (u1 - u0 < 1e-3 || o1 - o0 < 1e-3 || z1 - z0 < 1e-3) return;
  f.box(mat, (u0 + u1) / 2, (o0 + o1) / 2, z0, u1 - u0, o1 - o0, z1 - z0);
}

/** Кутия по радиуса на дъга около (uc, zc): зъбци и конзоли под арковидни корнизи. */
export function radial(f, mat, uc, zc, r, a, o, w, d, h) {
  const m = f.matrix(uc + r * Math.cos(a), o, zc + r * Math.sin(a))
    .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 - a))
    .scale(new THREE.Vector3(w, d, h));
  f.parts.add(mat, cube, m);
}

/** Розета: диск с венец от осем листа. */
export function rosette(f, u, o, z, r, mat = 'trim') {
  f.shape(mat, disc, u, o + 0.04, z, [r * 0.42, 0.08, r * 0.42]);
  f.shape('stone', disc, u, o + 0.01, z, [r, 0.02, r]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    f.shape(mat, petalGeom, u + Math.cos(a) * r * 0.68, o + 0.03, z + Math.sin(a) * r * 0.68, [r * 0.24, 0.045, r * 0.24]);
  }
}

// Аркатурата под корниза: малки полукръгли арки с крачета, през 0,5 м.
const ARCATURE = slab([[-0.21, 0], [-0.21, 0.14], ...arc(0, 0.14, 0.21, Math.PI, 0, 4),
  [0.21, 0.14], [0.21, 0], [0.14, 0], [0.14, 0.14], ...arc(0, 0.14, 0.14, 0, Math.PI, 4), [-0.14, 0.14], [-0.14, 0]], 0, 0.05);

/** Фриз с аркатура на височина z (лента 0,42 м) от u0 до u1, на отстъп oo. */
export function arcature(f, u0, u1, oo, z) {
  block(f, 'stone', u0, u1, oo - DEEP, oo + 0.05, z, z + 0.43);
  const n = Math.max(1, Math.round((u1 - u0) / 0.5));
  for (let i = 0; i < n; i++) {
    const u = u0 + (u1 - u0) * (i + 0.5) / n;
    f.shape('trim', ARCATURE, u, oo + 0.05, z + 0.06);
    f.shape('trim', disc8, u, oo + 0.06, z + 0.2, [0.055, 0.04, 0.055]);
  }
}

/** Венецът на крилата: ивица, фриз с аркатура, архитрав, конзоли и корниз до EAVE. */
export function crown(f, u0, u1, oo = 0, { stripe = true, top = EAVE } = {}) {
  if (stripe) block(f, 'brick', u0, u1, oo - 0.02, oo + 0.012, TOP_STRIPE, TOP_STRIPE + STRIPE);
  arcature(f, u0, u1, oo, FRIEZE);
  block(f, 'trim', u0, u1, oo - DEEP, oo + 0.16, FRIEZE + 0.43, 9.0);
  const n = Math.max(1, Math.round((u1 - u0) / 0.48));
  for (let i = 0; i < n; i++) f.box('trim', u0 + (u1 - u0) * (i + 0.5) / n, oo + 0.32, 9.0, 0.13, 0.36, 0.16);
  block(f, 'stone', u0, u1, oo - DEEP, oo + 0.5, 9.16, top - 0.09);
  block(f, 'trim', u0, u1, oo - DEEP, oo + 0.57, top - 0.09, top);
}

/** Цокълът на крилата: гранит, каменен пояс с профил и тухлена ивица до 1,95 м. */
export function base(f, u0, u1, oo = 0) {
  block(f, 'granite', u0, u1, oo - DEEP, oo + 0.12, 0, 1.1);
  block(f, 'stone', u0, u1, oo - DEEP, oo + 0.08, 1.1, 1.62);
  block(f, 'trim', u0, u1, oo - DEEP, oo + 0.15, 1.62, 1.72);
  block(f, 'brick', u0, u1, oo - DEEP, oo + 0.02, 1.72, 1.95);
}

/** Тухлените ивици върху мазилката от u0 до u1, между z0 и z1. */
export function stripes(f, u0, u1, z0, z1, oo = 0) {
  for (const z of STRIPES) if (z >= z0 - 1e-6 && z + STRIPE <= z1 + 1e-6) block(f, 'brick', u0, u1, oo, oo + 0.012, z, z + STRIPE);
}

function bayGeometry(B) {
  return cached(`bay ${B}`, () => ({
    spandrel: slab(spandrelPts(0, SPRING, R, FRIEZE, -B / 2, B / 2), -DEEP, DEEP),
    glass: slab(archPts(0, GLASS, WIN, CROWN), -DEEP, 0.04),
    frame: slab(ringPts(0, SPRING, R, FRAME, 0, Math.PI, 14), 0, 0.06),
    volt: slab(ringPts(0, SPRING, FRAME, VOLT, 0, Math.PI, 14), 0, 0.12),
    mould: slab(ringPts(0, SPRING, VOLT, MOULD, 0, Math.PI, 14), 0, 0.2),
    ring: slab(ringPts(0, SPRING, 0.52, 0.56, 0, Math.PI, 8), -DEEP + 0.04, 0.05),
  }));
}

/**
 * Една ос от u0 до u1: цокъл с прозорец на сутерена, престилка с филенги, арковиден прозорец
 * с делби, рамка и архиволта на импости, колонки с капители и тухлени ивици по мазилката.
 */
export function bay(f, u0, u1) {
  const B = u1 - u0, c = (u0 + u1) / 2, g = bayGeometry(Math.round(B * 1000) / 1000);
  base(f, u0, u1);
  // прозорецът на сутерена в гранитния цокъл
  block(f, 'iron', c - 0.45, c + 0.45, 0.12, 0.125, 0.32, 0.78);
  for (const k of [-1, 1]) block(f, 'trim', c + k * 0.45 - 0.04, c + k * 0.45 + 0.04, 0.1, 0.16, 0.28, 0.82);
  block(f, 'trim', c - 0.5, c + 0.5, 0.1, 0.17, 0.78, 0.86);
  // престилката: каменна плоча с две редици жълти филенги
  block(f, 'stone', c - FRAME, c + FRAME, -DEEP, 0.04, 1.95, SILL);
  for (const [z0, z1] of [[2.12, 3.18], [3.36, 3.78]]) {
    for (const k of [-1, 0, 1]) block(f, 'plaster', c + k * 0.76 - 0.32, c + k * 0.76 + 0.32, 0.04, 0.05, z0, z1);
  }
  block(f, 'trim', c - R - 0.3, c + R + 0.3, -DEEP, 0.2, SILL, GLASS);
  // прозорецът: вдлъбнато стъкло, делби, рамка, архиволта и профил
  f.shape('glass', g.glass, c, 0, 0);
  for (const k of [-0.6, -0.2, 0.2, 0.6]) {
    block(f, 'frame', c + k - 0.025, c + k + 0.025, -DEEP + 0.04, -DEEP + 0.09, GLASS, SPRING + Math.sqrt(R * R - k * k) - 0.02);
  }
  for (const z of [4.6, 5.08, 5.55, SPRING]) block(f, 'frame', c - R, c + R, -DEEP + 0.04, -DEEP + 0.09, z - 0.025, z + 0.025);
  f.shape('frame', g.ring, c, 0, 0);
  for (const a of [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) radial(f, 'frame', c, SPRING, 0.78, a, -DEEP + 0.065, 0.05, 0.05, 0.44);
  for (const k of [-1, 1]) block(f, 'trim', c + k * R - (k > 0 ? 0 : 0.18), c + k * R + (k > 0 ? 0.18 : 0), -DEEP, 0.06, GLASS, SPRING);
  f.shape('trim', g.frame, c, 0, 0);
  f.shape('trim', g.volt, c, 0, 0);
  f.shape('stone', g.mould, c, 0, 0);
  // мазилката: пиластрите до петата и стената над арката
  for (const k of [-1, 1]) {
    const [a, b] = k < 0 ? [u0, c - FRAME] : [c + FRAME, u1];
    block(f, 'plaster', a, b, -DEEP, 0, 1.95, SPRING);
    stripes(f, a, b, 1.95, SPRING + 0.3);
  }
  f.shape('plaster', g.spandrel, c, 0, 0);
  for (const z of STRIPES) {
    if (z < SPRING + 0.3) continue;
    const half = Math.sqrt(Math.max(0, MOULD * MOULD - (z + STRIPE / 2 - SPRING) ** 2));
    block(f, 'brick', u0, c - half, 0, 0.012, z, z + STRIPE);
    block(f, 'brick', c + half, u1, 0, 0.012, z, z + STRIPE);
  }
  // колонките: пиедестал, стъбло, капител, подложка и импост под архиволтата
  for (const k of [-1, 1]) {
    const u = c + k * COL;
    block(f, 'trim', u - 0.2, u + 0.2, 0, 0.32, 1.95, 2.62);
    f.shape('trim', shaft, u, 0.17, 2.62 + 0.965, [0.12, 0.12, 1.93]);
    f.shape('trim', capitalGeom, u, 0.17, 4.55, [0.22, 0.22, 0.4]);
    block(f, 'trim', u - 0.24, u + 0.24, 0, 0.36, 4.95, 5.03);
    block(f, 'trim', u - 0.17, u + 0.17, 0, 0.2, 5.03, 5.75);
    block(f, 'trim', u - 0.27, u + 0.27, 0, 0.3, 5.75, SPRING);
  }
}

/** Ивицата между кулата и главния портал: мазилка с тухлени ивици по цялата височина. */
export function strip(f, u0, u1) {
  base(f, u0, u1);
  block(f, 'plaster', u0, u1, -DEEP, 0, 1.95, FRIEZE);
  stripes(f, u0, u1, 1.95, FRIEZE);
}

/**
 * Лице на ъглов ризалит или на кула до главния портал: каменна стена с рустика, сляпа ниша,
 * рамкирано поле и арковиден фронтон с розета, зъбци и каменно кълбо отгоре (снимки 06, 009, 028).
 * oo е отстъпът на лицето пред стената, r е външният радиус на фронтона.
 */
export function pavilionFace(f, u0, u1, oo, r) {
  const c = (u0 + u1) / 2;
  block(f, 'granite', u0, u1, oo - DEEP, oo + 0.1, 0, 1.1);
  block(f, 'stone', u0, u1, oo - DEEP, oo, 1.1, FRIEZE);
  for (let z = 1.1; z < 3.9; z += 0.56) block(f, 'stone', u0, u1, oo, oo + 0.05, z + 0.05, Math.min(z + 0.56, 3.95));
  block(f, 'trim', u0, u1, oo - DEEP, oo + 0.13, 3.95, 4.12);
  // сляпата ниша с перваз и конзола
  const nw = 0.58, n0 = 5.0, n1 = 7.7;
  f.panel('recess', archPts(c, n0, nw, n1), oo, 0.006);
  f.panel('trim', ringPts(c, n1 - nw / 2, nw / 2, nw / 2 + 0.1, 0, Math.PI, 10), oo, 0.08);
  for (const k of [-1, 1]) block(f, 'trim', c + k * (nw / 2 + 0.05) - 0.05, c + k * (nw / 2 + 0.05) + 0.05, oo, oo + 0.08, n0, n1 - nw / 2);
  block(f, 'trim', c - 0.48, c + 0.48, oo, oo + 0.16, n0 - 0.14, n0);
  block(f, 'trim', c - 0.22, c + 0.22, oo, oo + 0.12, n0 - 0.42, n0 - 0.14);
  // рамкираното поле над нишата
  for (const [a, b, z0, z1] of [[-0.42, 0.42, 7.92, 7.98], [-0.42, 0.42, 8.3, 8.36], [-0.42, -0.36, 7.92, 8.36], [0.36, 0.42, 7.92, 8.36]]) {
    block(f, 'trim', c + a, c + b, oo, oo + 0.05, z0, z1);
  }
  pediment(f, c, oo, r);
}

/** Арковиден фронтон над корниза: тимпан с розета, лента със зъбци, профил и кълбо. */
export function pediment(f, c, oo, r) {
  const zc = 8.95, front = oo + 0.62, rin = r * 0.7;
  f.panel('stone', [[c - rin, zc], [c + rin, zc], ...arc(c, zc, rin, 0, Math.PI, 10)], oo - 0.2, front - 0.06 - oo + 0.2);
  f.panel('stone', ringPts(c, zc, rin, r * 0.94, 0, Math.PI, 12), oo - 0.2, front - oo + 0.2);
  f.panel('trim', ringPts(c, zc, r * 0.94, r * 1.04, 0, Math.PI, 12), oo - 0.2, front - oo + 0.26);
  for (let i = 1; i < 10; i++) radial(f, 'trim', c, zc, rin - 0.05, i * Math.PI / 10, front - 0.1, 0.09, 0.12, 0.1);
  rosette(f, c, front - 0.06, zc + rin * 0.48, rin * 0.42);
  const top = zc + r * 1.04;
  block(f, 'stone', c - 0.24, c + 0.24, oo - 0.1, oo + 0.4, top - 0.06, top + 0.2);
  f.shape('stone', knobGeom, c, oo + 0.15, top + 0.2, [0.3, 0.3, 0.5]);
}
