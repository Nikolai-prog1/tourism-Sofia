// Министерският съвет: гранитната аркада с галерията, порталът, йонийският портик с фронтона,
// корнизът със зъбчета, лоджията на горния ред, дворните стени и скатните покриви.
import * as THREE from '../../vendor/three/three.module.js';
import { spread } from './kit.js?v=1337b760';
import { atticBase, contour, dentils, fuse, glaze, ionic, pierced, quad, shaftOf, slope, sweep, trim, tube } from './facade-parts.js?v=1337b760';
import { crest, leaf, recliner } from './facade-ornament.js?v=1337b760';
import { M, RY, RZ, S, carvedWindow, letters, plainWindow, rosette, rowOf, rustic, skin, vault, wedges } from './largo-parts.js?v=1337b760';

export const PLINTH = 0.78, SPRING = 4.9, BASE = 9.2, DECK = 22.45, CAP = 27.85, EAVE = 31.1, RADIUS = 2.1;
export const FLOORS = { two: { z: 10.2, h: 2.36 }, three: { z: 14.78, h: 1.92 }, four: { z: 18.76, h: 1.86 }, five: { z: 22.87, h: 1.5 }, six: { z: 25.92, h: 1.62 } };
export const wide = 1.42;
const cube = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 6, 4), PI = Math.PI;
const disc = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n);

// ——— Корниз

const block = fuse([[cube, M(0, 0.5, -0.12).multiply(S(1.16, 1.04, 0.22))], [cube, M(0, 0.46, -0.42).multiply(S(0.88, 0.92, 0.42))],
  [disc(0.26, 0.9, 8).rotateZ(PI / 2), M(0, 0.68, -0.6)], [disc(0.36, 0.9, 8).rotateZ(PI / 2), M(0, 0.24, -0.72)]]);
const bed = (t) => [[0, t - 2.62], [0.08, t - 2.62], [0.08, t - 2.52], [0.1, t - 2.5], [0.1, t - 1.98], [0.26, t - 1.96], [0.34, t - 1.74], [0.34, t - 1.1], [0.42, t - 1.04], [0.98, t - 1.04]];
const crown = (t) => [[0.98, t - 1.04], [0.98, t - 0.62], [1.02, t - 0.58], [1.05, t - 0.36], [1.12, t - 0.12], [1.16, t - 0.1], [1.16, t], [0, t + 0.05]];
/** Корнизът по път в плана. */
export function cornice(P, path, options = { closed: false }) { sweep(P, 'trim', path, bed(EAVE), options); sweep(P, 'trim', path, crown(EAVE), options); }
/** Подпорите му по една стена; rich добавя зъбчетата и розетите между модилионите. */
export function brackets(f, { from = 0, to = f.length, o = 0, rich = true } = {}) {
  rowOf(f, 'trim', block, EAVE - 1.05, 1.15, [0.38, 0.6, 0.5], { from, to, o: o + 0.34 });
  if (!rich) return;
  dentils(f, 'trim', EAVE - 2.42, 0.4, 0.17, 0.13, 0.3, { from, to, o: o + 0.1 });
  const n = Math.max(1, Math.round((to - from) / 1.15)), s = (to - from) / n;
  for (let i = 1; i < n; i++) f.sphere('ornament', from + s * i, o + 0.68, EAVE - 1.05, 0.2, 0.2, 0.07);
}
/** Лента с профил [[o, z], …] по начупена линия [[u, z], …] в равнината на стената. */
function ribbon(f, mat, line, profile, o) {
  const N = line.slice(1).map(([u, z], i) => { const du = u - line[i][0], dz = z - line[i][1], L = Math.hypot(du, dz); return [-dz / L, du / L]; });
  const miter = line.map((_, i) => { const p = N[Math.max(0, i - 1)], q = N[Math.min(i, N.length - 1)], k = 1 / (1 + p[0] * q[0] + p[1] * q[1]); return [(p[0] + q[0]) * k, (p[1] + q[1]) * k]; });
  const at = (i, [q, z]) => [line[i][0] + miter[i][0] * z, o + q, line[i][1] + miter[i][1] * z], quads = [];
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k + 1 < profile.length; k++) quads.push([at(i, profile[k]), at(i, profile[k + 1]), at(i + 1, profile[k + 1]), at(i + 1, profile[k])]);
  f.parts.own(mat, skin(quads), f.matrix(0, 0, 0));
}

// ——— Капители

/** Капител на квадратен пиластър w × d: канелирана шийка, волути по четирите лица, цвете и абак. */
function pierCapital(w, d, h, neck, sides = 4) {
  const p = [[cube, M(0, 0, 0.04).multiply(S(w + 0.12, d + 0.12, 0.08))], [cube, M(0, 0, h / 2).multiply(S(w - 0.04, d - 0.04, h))], [cube, M(0, 0, h - 0.17).multiply(S(w + 0.2, d + 0.2, 0.1))], [cube, M(0, 0, h - 0.06).multiply(S(w + 0.32, d + 0.32, 0.12))]];
  const r = 0.2 * Math.min(1.1, w), zv = h - 0.2 - r;
  for (const [turn, W, D] of [[0, w, d], [PI, w, d], [PI / 2, d, w], [-PI / 2, d, w]].filter(([a]) => sides === 4 || a !== PI)) {
    const T = RZ(turn), y = D / 2, add = (g, m) => p.push([g, T.clone().multiply(m)]);
    for (const s of [-1, 1]) {
      add(disc(r, 0.16), M(s * (W / 2 - r * 0.45), y + 0.06, zv)); add(disc(r * 0.62, 0.05, 12), M(s * (W / 2 - r * 0.45), y + 0.16, zv)); add(ball, M(s * (W / 2 - r * 0.45), y + 0.19, zv).multiply(S(r * 0.3, 0.05, r * 0.3)));
    }
    add(cube, M(0, y + 0.05, zv + r * 0.6).multiply(S(W - r, 0.14, r * 0.8)));
    if (neck) for (const x of spread(-W / 2 + 0.12, W / 2 - 0.12, 7)) add(cube, M(x, y + 0.005, 0.1 + (zv - r) / 2).multiply(S(0.07, 0.05, zv - r - 0.02)));
    for (let k = 0; k < 5; k++) add(ball, M(0.09 * Math.cos(k * 1.257 + PI / 2), y + 0.16, h - 0.16 + 0.09 * Math.sin(k * 1.257 + PI / 2)).multiply(S(0.065, 0.05, 0.065)));
  }
  return fuse(p);
}
const giant = pierCapital(1.18, 1.16, 1.42, true), small = pierCapital(0.96, 0.6, 0.66, false, 3), shaft = shaftOf(0.86, 24);
/** Профилирана база на квадратен пиластър от z нагоре. */
function pierBase(P, mat, x, y, z, w, d) { for (const [g, q, h] of [[0.36, 0, 0.46], [0.28, 0.46, 0.14], [0.18, 0.6, 0.12], [0.1, 0.72, 0.14], [0.04, 0.86, 0.08]]) P.box(mat, x, y, z + q, w + g, d + g, h); }

// ——— Гранитната аркада

/** Каменна стена от земята до z1 с арки us до пода; holes са още отвори. */
export function arched(f, mat, z1, us, { from = 0, to = f.length, r = RADIUS, spring = SPRING, depth = 0.9, o = 0, holes = [] } = {}) {
  const line = [[from, 0]];
  for (const u of us.slice().sort((a, b) => a - b)) line.push([u - r, 0], ...spread(PI, 0, 21).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)]), [u + r, 0]);
  f.panel(mat, [...line, [to, 0], [to, z1], [from, z1]], o - depth, depth, 0, holes.map((op) => contour(op).reverse()));
}
const halfRing = (u, z, a, b) => [...spread(0, PI, 23).map((t) => [u + b * Math.cos(t), z + b * Math.sin(t)]), ...spread(PI, 0, 23).map((t) => [u + a * Math.cos(t), z + a * Math.sin(t)])];
/** Аркада с гладки архиволти, импости по целите стълбове и бучардени редове. */
export function arcade(f, us, { from = 0, to = f.length, mats = ['granite', 'boss'], r = RADIUS, ring = 0.8 } = {}) {
  const [flat, rough] = mats, R = r + ring;
  arched(f, flat, BASE - 0.2, us, { from, to, r });
  for (const u of us) { f.panel(flat, halfRing(u, SPRING, r, R), 0, 0.11); f.panel(flat, halfRing(u, SPRING, r + ring * 0.42, R), 0, 0.17); f.panel(flat, halfRing(u, SPRING, R - 0.12, R + 0.05), 0, 0.23); }
  rustic(f, rough, PLINTH, SPRING - 0.45, us.map((u) => ({ u, half: r + 0.42, z0: 0, z1: SPRING })), { from, to, course: 0.54, block: 0.95, out: 0.16 });
  rustic(f, rough, SPRING + 0.05, BASE - 0.92, us.map((u) => ({ u, half: R + 0.06, spring: SPRING })), { from, to, course: 0.54, block: 1.05, out: 0.16 });
  const stops = [from, ...us.slice().sort((a, b) => a - b).flatMap((u) => [u - r, u + r]), to];
  for (let i = 0; i < stops.length; i += 2) {
    const a = stops[i], b = stops[i + 1], u = (a + b) / 2, L = b - a;
    if (L < 0.1) continue;
    f.box(flat, u, -0.35, 0, L + 0.12, 0.98, PLINTH - 0.08); f.box(flat, u, -0.38, PLINTH - 0.08, L + 0.04, 0.92, 0.08);
    f.box(flat, u, -0.4, SPRING - 0.45, L + 0.06, 1.04, 0.14); f.box(flat, u, -0.38, SPRING - 0.31, L + 0.04, 1.02, 0.12); f.box(flat, u, -0.36, SPRING - 0.19, L + 0.18, 1.16, 0.19);
    for (const [x, s] of [[a, 1], [b, -1]]) if (x !== from && x !== to) f.box(flat, x + s * 0.2, 0.04, PLINTH, 0.4, 0.1, SPRING - 0.45 - PLINTH);
  }
}
/** Поясът над гранита. */
export const ledge = [[0, 8.28], [0.1, 8.28], [0.2, 8.4], [0.22, 8.52], [0.16, 8.6], [0.16, 8.86], [0.26, 8.94], [0.34, 9.02], [0.34, 9.18], [0, 9.27]];
/** Междинният корниз с бучардената лента под него и цокъла на горния ред. */
export function waist(P, path, { rough = true, parapet = true } = {}) {
  const open = { closed: false };
  if (rough) sweep(P, 'ornament', path, [[0, 21.12], [0.05, 21.12], [0.05, 21.72], [0, 21.74]], open);
  sweep(P, 'trim', path, [[0, 21.72], [0.08, 21.72], [0.12, 21.8], [0.26, 21.9], [0.3, 21.92], [0.3, 22.08], [0, 22.18]], open);
  if (parapet) sweep(P, 'trim', path, [[0, 22.1], [0.08, 22.1], [0.08, DECK - 0.05], [0, DECK]], open);
}
const vents = (f, u, z) => { for (const x of spread(-0.36, 0.36, 6)) f.box('dark', u + x, 0.008, z - 0.5, 0.07, 0.016, 0.22); };
/** Трите средни етажа по осите us: каменни рамки с релеф на втория, отдушници под другите. */
export function middle(f, us, { carved = true, from = 0, to = f.length } = {}) {
  const ops = [];
  for (const u of us) {
    const two = { u, w: 1.46, ...FLOORS.two }, three = { u, w: wide, ...FLOORS.three }, four = { u, w: wide, ...FLOORS.four };
    if (carved) { carvedWindow(f, two, { head: 0.6 }); plainWindow(f, three); plainWindow(f, four); vents(f, u, three.z); vents(f, u, four.z); } else { plainWindow(f, two); framed(f, two); for (const op of [three, four]) { plainWindow(f, op, { hood: false }); framed(f, op); } }
    ops.push(two, three, four);
  }
  pierced(f, 'wall', BASE - 0.1, DECK, ops, { depth: 0.36, from, to });
}
const framed = (f, op) => trim(f, 'trim', op, 0, 0.2, 0, 0.07, 0);

/** Двата прозореца на горния ред в обща профилна рамка с розета между тях; f е равнината им. */
export function pair(f, u, { hood = false } = {}) {
  const five = { u, w: 1.36, ...FLOORS.five }, six = { u, w: 1.36, ...FLOORS.six }, all = { u, z: five.z - 0.1, w: 1.5, h: six.z + six.h - five.z + 0.14 };
  for (const op of [five, six]) plainWindow(f, op, { hood: false });
  trim(f, 'trim', all, 0, 0.18, 0, 0.05, 0); trim(f, 'trim', all, 0.18, 0.36, 0, 0.1, 0);
  const z = five.z + five.h; f.box('trim', u, 0.03, z + 0.06, 1.5, 0.06, 0.1); f.box('trim', u, 0.03, z + 0.26, 1.24, 0.06, 0.86); f.shape('ornament', rosette, u, 0.05, z + 0.69, [0.24, 0.7, 0.24]);
  if (hood) { f.box('trim', u, 0.09, six.z + six.h + 0.4, 2.5, 0.18, 0.08); f.box('trim', u, 0.05, six.z + six.h + 0.3, 2.34, 0.1, 0.1); }
  return [five, six];
}
/** Лоджията с йонийски стълбове: us са прозорците, piers стълбовете. */
export function loggia(f, us, piers, { from, to }) {
  const deep = 0.86, g = f.wall(0, -deep, f.length, -deep), ops = us.flatMap((u) => pair(g, u));
  pierced(g, 'wall', DECK - 0.4, CAP + 0.3, ops, { depth: 0.34, from, to });
  f.panel('trim', [[from, CAP], [to, CAP], [to, EAVE - 0.5], [from, EAVE - 0.5]], -deep, deep);
  f.box('trim', (from + to) / 2, -deep / 2, DECK - 0.12, to - from, deep, 0.12); f.box('trim', (from + to) / 2, 0.03, CAP + 0.02, to - from, 0.06, 0.12);
  for (const u of piers) {
    f.box('wall', u, -deep / 2 - 0.3, DECK, 1.0, deep - 0.6, CAP - DECK); f.box('wall', u, -0.3, DECK + 0.42, 0.98, 0.6, CAP - DECK - 1.06);
    f.box('trim', u, -0.28, DECK - 0.04, 1.2, 0.74, 0.3); f.box('trim', u, -0.29, DECK + 0.26, 1.08, 0.68, 0.16);
    f.shape('trim', small, u, -0.3, CAP - 0.66);
  }
}

// ——— Портикът

/** Герб с колело и класове на ключовия камък над входа. */
function emblem(f, u) {
  f.panel('granite', [[-0.42, 7.25], [0.42, 7.25], [0.58, 8.1], [0.74, 9.0], [0.62, 9.12], [0.5, 9.42], [-0.5, 9.42], [-0.62, 9.12], [-0.74, 9.0], [-0.58, 8.1]].map(([x, z]) => [u + x, z]), 0, 0.4);
  f.panel('granite', [[-0.34, 7.5], [0.34, 7.5], [0.46, 8.2], [0.58, 9.0], [0.3, 9.08], [-0.3, 9.08], [-0.58, 9.0], [-0.46, 8.2]].map(([x, z]) => [u + x, z]), 0.4, 0.07);
  for (const [r, w, x] of [[0.27, 0.42, 0], [0.33, 0.12, 0], [0.24, 1.02, 0]]) f.parts.own('granite', disc(r, w, 16).rotateZ(PI / 2), f.matrix(u + x, 0.36, 9.5));
  f.parts.own('granite', disc(0.24, 0.1, 18), f.matrix(u, 0.5, 8.42)); f.parts.own('granite', disc(0.15, 0.06, 16), f.matrix(u, 0.57, 8.42));
  for (let k = 0; k < 12; k++) f.parts.add('granite', cube, f.matrix(u, 0.5, 8.42).multiply(RY(k * PI / 6)).multiply(M(0, 0, 0.27)).multiply(S(0.07, 0.09, 0.08)));
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) f.parts.add('granite', leaf, f.matrix(u + s * (0.3 + 0.025 * k), 0.47, 7.8 + k * 0.17).multiply(RY(s * 0.25)).multiply(S(0.26, 1, 0.24)));
  for (const a of [-1.15, -0.6, 0, 0.6, 1.15]) f.parts.add('granite', leaf, f.matrix(u, 0.32, 7.6).multiply(RY(PI + a)).multiply(S(0.55, 2.4, 0.62)));
}
/** Порталът: профилирана арка, касетиран свод, табло с герба и врата. */
export function portal(f, u) {
  const op = { u, z: 0, w: 3.84, h: 6.65, top: 'arch' }, spring = 4.73;
  trim(f, 'granite', op, 0, 0.34, -0.25, 0.27, 0); trim(f, 'granite', op, 0.34, 0.72, 0, 0.1, 0); trim(f, 'granite', op, 0.66, 0.9, 0, 0.22, 0); trim(f, 'granite', op, 0.78, 0.84, 0, 0.27, 0);
  for (const s of [-1, 1]) { f.box('granite', u + s * 2.37, 0.1, 0, 1.0, 0.36, 0.5); f.box('granite', u + s * 1.8, -0.42, spring - 0.55, 0.34, 0.5, 0.12); f.box('granite', u + s * 1.76, -0.42, spring - 0.05, 0.46, 0.6, 0.2); f.box('granite', u + s * 1.8, -0.42, spring - 0.43, 0.3, 0.46, 0.38); }
  wedges(f, 'boss', u, spring, 2.88, 4.02, 21, { out: 0.2 });
  // Нишата зад арката: стени, свод с касети, под и врата.
  const back = -3.0; vault(f, 'granite', u, spring, 1.92, -0.3, back, 20);
  for (const s of [-1, 1]) f.box('granite', u + s * 2.02, (back - 0.3) / 2, 0, 0.2, 2.8, spring);
  for (const a of spread(0.2, PI - 0.2, 9)) f.parts.add('granite', cube, f.matrix(u + 1.87 * Math.cos(a), (back - 0.5) / 2, spring + 1.87 * Math.sin(a)).multiply(RY(PI / 2 - a)).multiply(S(0.13, 2.4, 0.12)));
  for (const y of [-0.75, -1.45, -2.15, -2.85]) f.panel('granite', halfRing(u, spring, 1.8, 1.92), y, 0.13);
  f.box('granite', u, -1.4, 0, 3.9, 3.2, 0.06); f.panel('dark', contour({ ...op, h: 6.6 }), back - 0.05, 0.05);
  for (const s of [-1, 1]) { const door = { u: u + s * 0.62, z: 0.08, w: 1.16, h: 3.0 }; glaze(f, door, { o: back + 0.08, glass: 'shop', frame: 'bronze', cols: 1, rows: [0.33], t: 0.11 }); f.box('gold', u + s * 0.12, back + 0.2, 1.05, 0.04, 0.05, 0.6); }
  // Таблото.
  const c = 4.86, R = 1.3; f.panel('navy', [[u - 1.9, 3.62], [u + 1.9, 3.62], [u + 1.9, c], [u + R, c], ...spread(0, PI, 17).slice(1, -1).map((a) => [u + R * Math.cos(a), c + R * Math.sin(a)]), [u - R, c], [u - 1.9, c]], -0.3, 0.09);
  f.shape('gold', crest, u, -0.2, 5.02, [0.66, 0.6, 0.66]);
  f.panel('red', [[-0.24, 0.36], [-0.25, 0], [-0.1, -0.24], [0, -0.3], [0.1, -0.24], [0.25, 0], [0.24, 0.36]].map(([x, z]) => [u + x, 5.03 + z]), -0.09, 0.02);
  for (const s of [-1, 1]) for (const [x, a] of [[0.2, 1.2], [0.42, 1.5], [0.66, 1.3]]) f.parts.add('green', leaf, f.matrix(u + s * x, -0.17, 4.6).multiply(RY(s * a)).multiply(S(0.34, 0.8, 0.26)));
  letters(f, 'gold', 'РЕПУБЛИКА БЪЛГАРИЯ', u, -0.21, 4.12, 0.25, { width: 2.7, weight: 0.17, d: 0.03 }); letters(f, 'gold', 'МИНИСТЕРСКИ СЪВЕТ', u, -0.21, 3.76, 0.25, { width: 2.5, weight: 0.17, d: 0.03 });
  emblem(f, u);
}
/** Сляпа ниша до портала. */
export const niche = (u) => ({ u, z: 0.98, w: 0.94, h: 2.95, top: 'arch' });
export function nicheTrim(f, op) {
  f.panel('granite', contour({ ...op, w: op.w + 0.1 }), -0.44, 0.1); f.panel('granite', halfRing(op.u, op.z + op.h - op.w / 2, op.w / 2, 0.95), 0, 0.2);
  f.box('granite', op.u, 0, 0.7, 1.05, 0.34, 0.28);
}

/** Горната част на портика над гранита: f е лицето му, c средата, inner – стената зад стълбовете. */
export function porch(P, f, c, inner) {
  const at = [-7.43, -5.78, -1.93, 1.93, 5.78, 7.43], [x0, y0] = f.point(c, 0), L = f.length, mid = L / 2, wallAt = -inner;
  // Парапетът под стълбовете.
  f.box('trim', mid, -0.35, BASE, L - 0.1, 0.5, 0.62); f.box('trim', mid, -0.33, BASE + 0.62, L + 0.02, 0.62, 0.13); f.box('trim', mid, -inner / 2, BASE + 0.5, L - 0.3, inner, 0.2);
  for (const s of [-1, 1]) { f.box('trim', mid + s * (L / 2 - 0.28), -inner / 2, BASE, 0.46, inner, 0.62); f.box('trim', mid + s * (L / 2 - 0.26), -inner / 2, BASE + 0.62, 0.6, inner, 0.13); }
  for (const [u, w] of [[-6.6, 3.42], [-1.93, 1.74], [1.93, 1.74], [6.6, 3.42]]) { f.box('trim', c + u, -0.3, BASE, w, 0.6, 0.62); f.box('trim', c + u, -0.28, BASE + 0.62, w + 0.12, 0.72, 0.15); }
  const w = 1.2, d = 1.18, foot = BASE + 0.76, top = 20.68;
  for (const u of at) {
    const [x, y] = f.point(c + u, -0.7);
    pierBase(P, 'trim', x, y, foot, w, d); P.box('wall', x, y, foot + 0.9, w, d, top - 1.38 - foot - 0.9); P.at('trim', giant, x, y, top - 1.42);
  }
  // Стената зад стълбовете с пиластрите, прозорците и балкончетата.
  const g = f.wall(0, wallAt, L, wallAt), ops = [], us = [-3.88, 0, 3.88].map((q) => c + q);
  for (const u of us) {
    const two = { u, w: 1.46, z: 10.2, h: 2.36 }, three = { u, w: wide, ...FLOORS.three }, four = { u, w: 1.36, z: 18.0, h: 2.6 };
    for (const op of [two, three, four]) { plainWindow(g, op, { hood: op === two }); framed(g, op); } vents(g, u, three.z);
    g.box('trim', u, 0.13, two.z + two.h + 0.34, 2.2, 0.26, 0.12); g.box('trim', u, 0.05, two.z + two.h + 0.18, 1.96, 0.1, 0.16);
    ops.push(two, three, four);
    g.box('trim', u, 0.36, 17.72, 1.86, 0.72, 0.14); g.box('trim', u, 0.62, 18.72, 1.9, 0.22, 0.12); g.box('trim', u, 0.62, 17.86, 1.78, 0.14, 0.12);
    for (const x of spread(-0.85, 0.85, 7)) g.box('trim', u + x, 0.62, 17.98, 0.13, 0.14, 0.74);
    for (const s of [-1, 1]) { g.box('trim', u + s * 0.88, 0.3, 18.72, 0.12, 0.6, 0.12); for (const y of [0.12, 0.36]) g.box('trim', u + s * 0.87, y, 17.86, 0.1, 0.1, 0.86); }
    for (const x of [-0.78, -0.26, 0.26, 0.78]) { g.box('trim', u + x, 0.24, 17.4, 0.16, 0.48, 0.32); g.box('trim', u + x, 0.14, 17.2, 0.13, 0.26, 0.2); }
    for (const x of [-0.52, 0, 0.52]) g.panel('trim', [...halfRing(u + x, 17.42, 0.18, 0.27)], 0, 0.5);
  }
  pierced(g, 'wall', BASE, top + 0.2, ops, { depth: 0.36, from: 0.25, to: L - 0.25 });
  for (const s of [0.25, L - 0.25]) g.box('wall', s, -0.4, BASE, 0.3, 0.8, EAVE - BASE - 0.4);
  for (const u of at) { const x = c + u; g.box('wall', x, 0.12, foot + 0.9, 1.1, 0.24, top - foot - 2.2); g.box('trim', x, 0.14, foot, 1.4, 0.36, 0.86); g.box('trim', x, 0.16, top - 1.4, 1.2, 0.32, 1.1); g.box('trim', x, 0.2, top - 0.3, 1.46, 0.46, 0.3); for (const s of [-1, 1]) g.parts.own('trim', disc(0.2, 0.14), g.matrix(x + s * 0.54, 0.36, top - 0.5)); }
  // Архитравът с надписа.
  P.box('trim', x0 + mid - c, y0 + 0.75, top, L, 1.5, DECK - top - 0.1);
  for (const s of [-1, 1]) f.box('trim', mid + s * (L / 2 - 0.45), -(inner + 1.5) / 2, top, 0.9, inner - 1.5, DECK - top - 0.1);
  f.box('trim', mid, -(inner + 1.5) / 2, top + 0.24, L - 1.6, inner - 1.4, 0.16);
  const around = [f.point(0, -inner - 0.6), f.point(0, 0), f.point(L, 0), f.point(L, -inner - 0.6)], open = { closed: false };
  sweep(P, 'trim', around, [[0, 21.0], [0.06, 21.0], [0.1, 21.08], [0.1, 21.14], [0, 21.16]], open); sweep(P, 'ornament', around, [[0, 21.16], [0.045, 21.16], [0.045, 21.94], [0, 21.96]], open);
  sweep(P, 'trim', around, [[0, 21.92], [0.1, 21.92], [0.16, 22.0], [0.3, 22.08], [0.38, 22.12], [0.38, 22.3], [0, 22.42]], open);
  letters(f, 'dark', 'МИНИСТЕРСКИ СЪВЕТ', c - 0.1, 0.05, 21.18, 0.6, { gap: 0.66, weight: 0.17, d: 0.1 });
  // Горният ред: кръгли колони, кирпичени сандъчета и трите високи прозореца.
  f.box('trim', mid, -inner / 2, DECK - 0.14, L - 0.1, inner, 0.14);
  for (const u of at) {
    const [x, y] = f.point(c + u, -0.56), r = 0.5;
    P.box('trim', x, y, DECK - 0.05, 1.28, 1.24, 0.38); P.at('trim', atticBase, x, y, DECK + 0.3, [r / 1.05, r / 1.05, 0.56]);
    P.at('trim', shaft, x, y, DECK + 0.6, [r, r, CAP - 0.58 - DECK - 0.6]); P.at('trim', ionic, x, y, CAP - 0.58, [0.43, 0.43, 0.47]);
    g.box('trim', c + u, 0.08, DECK, 0.95, 0.16, CAP - DECK);
  }
  for (const u of [-3.86, 0, 3.86]) { f.box('brick', c + u, -0.18, DECK, 2.5, 0.3, 0.24); for (const x of spread(-1.2, 1.2, 25)) f.box('brick', c + u + x, -0.02, DECK, 0.045, 0.05, 0.24); }
  const tall = us.map((u) => ({ u, z: 23.62, w: 1.46, h: 3.24 }));
  for (const op of tall) { glaze(g, op, { o: -0.24, rows: [0.16, 0.44, 0.72], t: 0.085, blind: 'white', chance: 0.3 }); framed(g, op); g.box('trim', op.u, 0.12, op.z + op.h + 0.26, 2.1, 0.24, 0.1); g.box('trim', op.u, 0.1, op.z - 0.12, 1.9, 0.2, 0.12); }
  pierced(g, 'wall', DECK - 0.1, EAVE - 0.6, tall, { depth: 0.36, from: 0.25, to: L - 0.25 });
  // Фронтонът: поле, наклонен корниз и крила с хоризонтален завършек.
  const half = 6.41, rise = 2.46, low = EAVE - 2.7, peak = (z) => [[c + half, z], [c, z + rise], [c - half, z]];
  f.panel('trim', [[0, CAP + 0.06], [L, CAP + 0.06], [L, low + 0.9], ...peak(low + 0.9), [0, low + 0.9]], -0.95, 0.95);
  for (const s of [-1, 1]) f.box('trim', mid + s * (L / 2 - 0.45), -(inner + 0.9) / 2, CAP + 0.06, 0.9, inner - 0.9, EAVE - CAP - 0.6);
  f.box('trim', mid, -(inner + 0.9) / 2, CAP + 0.14, L - 0.4, inner - 0.8, 0.2);
  const line = [[c - half - 0.7, EAVE], [c - half, EAVE], [c, EAVE + rise], [c + half, EAVE], [c + half + 0.7, EAVE]];
  ribbon(f, 'trim', line, bed(0), 0); ribbon(f, 'trim', line, crown(0), 0);
  for (const path of [[f.point(0, -inner), f.point(0, 0), f.point(line[0][0], 0)], [f.point(line[4][0], 0), f.point(L, 0), f.point(L, -inner)]]) { sweep(P, 'trim', path, bed(EAVE), open); sweep(P, 'trim', path, crown(EAVE), open); }
  const tilt = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    for (const [n, geo, up, o, size] of [[6, block, -1.05, 0.34, [0.38, 0.6, 0.5]], [23, cube, -2.22, 0.165, [0.17, 0.13, 0.4]]]) for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n, u = c + s * half * (1 - q), z = EAVE + rise * q;
      f.parts.add('trim', geo, f.matrix(u + s * up * Math.sin(tilt), o, z + up * Math.cos(tilt)).multiply(RY(s * tilt)).multiply(S(...size)));
    }
    const a = s < 0 ? 0.2 : c + half + 0.35, b = s < 0 ? c - half - 0.35 : L - 0.2; brackets(f, { from: a, to: b });
    brackets(s < 0 ? P.wall(f.point(0, -inner + 0.3), f.point(0, 0)) : P.wall(f.point(L, 0), f.point(L, -inner + 0.3)), { from: 0.1, to: inner - 0.5 });
  }
  sculpture(f, c, 28.72);
  return { half, rise };
}
/** Релефът във фронтона: мъж и жена до зъбно колело, книги отляво и житен сноп отдясно. */
function sculpture(f, u, z) {
  f.box('ornament', u - 0.1, 0.16, z - 0.16, 7.7, 0.34, 0.16);
  f.shape('ornament', recliner, u - 2.2, 0.08, z, [2.75, 2.5, 3.0]); f.shape('ornament', recliner, u + 2.2, 0.08, z, [-2.75, 2.5, 3.05]);
  const zc = z + 1.02, own = (g, m) => f.parts.own('ornament', g, m);
  own(disc(0.62, 0.3, 24), f.matrix(u, 0.16, zc)); own(disc(0.5, 0.08, 24), f.matrix(u, 0.33, zc)); own(new THREE.TorusGeometry(0.54, 0.05, 6, 28).rotateX(PI / 2), f.matrix(u, 0.36, zc));
  for (let k = 0; k < 14; k++) f.parts.add('ornament', cube, f.matrix(u, 0.16, zc).multiply(RY(k * PI / 7)).multiply(M(0, 0, 0.67)).multiply(S(0.15, 0.26, 0.14)));
  for (const [x, h] of [[-0.5, 1.75], [-0.25, 2.05], [0.02, 2.2], [0.3, 1.95], [0.55, 1.7]]) f.box('ornament', u + x, 0.08, z, 0.2, 0.16, h);
  for (const [x, y, w, h, a] of [[-3.15, 0.18, 0.7, 0.26, 0.1], [-3.05, 0.2, 0.62, 0.22, -0.15], [-2.85, 0.14, 0.4, 0.3, 0.5]]) f.parts.add('ornament', cube, f.matrix(u + x, y, z + 0.14 + (x + 3.15) * 1.6).multiply(RY(a)).multiply(S(w, 0.3, h)));
  for (let k = 0; k < 9; k++) f.parts.add('ornament', leaf, f.matrix(u + 2.55, 0.12 + 0.02 * (k % 3), z + 0.5).multiply(RY(0.75 + k * 0.13)).multiply(S(0.3, 2.2, 0.95)));
  own(new THREE.TorusGeometry(0.33, 0.06, 6, 18).rotateX(PI / 2), f.matrix(u + 2.4, 0.26, z + 0.55));
  own(tube([[u + 1.7, 0.3, z + 1.35, 0.07], [u + 2.05, 0.34, z + 1.0, 0.06], [u + 2.35, 0.32, z + 0.85, 0.05]], 6), f.matrix(0, 0, 0));
}

// ——— Дворът

/** Дворна стена по осите us: рустика на ивици, рамкирани прозорци и аркови ниши на горния ред. */
export function court(P, a, b, us, { ground = true, from = 0, to = null } = {}) {
  const f = P.wall(a, b), end = to ?? f.length, r = 0.98, back = f.wall(0, -0.24, f.length, -0.24), tops = [], recess = [], low = [];
  middle(f, us, { carved: false, from, to: end });
  for (const u of us) {
    const five = { u, w: 1.3, ...FLOORS.five }, six = { u, w: 1.26, z: 25.86, h: 1.72, top: 'arch' }, all = { u, z: DECK - 0.1, w: 2 * r, h: 5.85, top: 'arch' };
    glaze(back, five, { o: -0.2, rows: [], blind: 'white', chance: 0.25 }); glaze(back, six, { o: -0.2, rows: [0.6], blind: 'white', chance: 0.2 });
    back.box('trim', u, 0.08, five.z - 0.1, 1.66, 0.2, 0.1); back.box('trim', u, 0.08, six.z - 0.12, 1.62, 0.22, 0.12); trim(back, 'trim', { ...all, w: 1.62, h: 5.6 }, 0, 0.17, 0, 0.12, 0);
    trim(f, 'trim', all, 0, 0.05, 0, 0.035, 0); tops.push(five, six); recess.push(all);
    if (ground) for (const op of [{ u, z: 1.5, w: 1.44, h: 2.1 }, { u, z: 5.5, w: 1.44, h: 1.95 }]) { glaze(f, op, { o: -0.3, rows: [0.7], blind: 'white', chance: 0.3 }); trim(f, 'trim', op, 0, 0.14, 0, 0.07, 0); f.box('trim', u, 0.09, op.z - 0.14, 1.8, 0.2, 0.14); low.push(op); }
  }
  pierced(back, 'wall', DECK - 0.2, EAVE - 0.5, tops, { depth: 0.3, from, to: end }); pierced(f, 'wall', DECK - 0.15, EAVE - 0.5, recess, { depth: 0.24, from, to: end });
  if (ground) { pierced(f, 'wall', 0, BASE, low, { depth: 0.4, from, to: end }); strips(f, low, from, end); }
  brackets(f, { rich: false, from: from + 0.3, to: end - 0.3 });
  return f;
}
/** Хоризонтална рустика на ивици около отворите. */
export function strips(f, ops, from = 0, to = f.length) {
  rustic(f, 'wall', 0.9, 8.2, ops.map(({ u, z, w, h, top }) => (top === 'arch' ? { u, half: w / 2 + 0.34, spring: z + h - w / 2 } : { u, half: w / 2 + 0.15, z0: z - 0.1, z1: z + h + 0.12 })), { course: 0.6, block: 7, out: 0.07, from, to });
  f.box('granite', (from + to) / 2, 0.08, 0, to - from + 0.1, 0.2, 0.8);
}
/** Стълбищна кула в двора: ниша на цялата височина, арков вход и двоен прозорец под корниза. */
export function stairTower(P, a, b, sideA, sideB) {
  const f = P.wall(a, b), u = f.length / 2, back = f.wall(0, -0.26, f.length, -0.26);
  const slot = { u, z: BASE + 0.3, w: 2.5, h: 14.0, top: 'arch' }, twins = [-0.65, 0.65].map((q) => ({ u: u + q, z: 25.3, w: 0.78, h: 1.5, top: 'arch' }));
  const ops = [[9.75, 2.0], [13.4, 2.05], [17.3, 2.05]].map(([z, h]) => ({ u, z, w: 1.44, h })), high = { u, z: 21.3, w: 1.44, h: 2.0, top: 'arch' }, door = { u, z: 1.9, w: 1.8, h: 4.3, top: 'arch' };
  for (const op of [...ops, high]) { glaze(back, op, { o: -0.2, rows: [] }); back.box('trim', u, 0.1, op.z - 0.12, 1.8, 0.24, 0.12); }
  pierced(back, 'wall', BASE, 24.4, [...ops, high], { depth: 0.3, from: u - 1.4, to: u + 1.4 }); trim(back, 'trim', { ...slot, w: 2.0, h: 13.75 }, 0, 0.26, 0, 0.14, 0);
  pierced(f, 'wall', BASE, EAVE - 0.5, [slot, ...twins], { depth: 0.36 });
  f.panel('trim', halfRing(u, 22.25, 1.25, 1.62), 0, 0.03); f.panel('trim', [[u - 0.14, 23.42], [u + 0.14, 23.42], [u + 0.22, 24.2], [u - 0.22, 24.2]], 0, 0.14);
  for (const op of twins) { glaze(f, op, { o: -0.24, cols: 1, rows: [] }); trim(f, 'trim', op, 0, 0.13, 0, 0.05, 0); } f.box('trim', u, 0.1, 25.18, 2.4, 0.24, 0.12);
  pierced(f, 'wall', 0, BASE, [door], { depth: 0.4 }); glaze(f, door, { o: -0.3, rows: [0.62] }); strips(f, [door]); wedges(f, 'wall', u, door.z + door.h - 0.9, 0.95, 1.7, 9, { out: 0.06, key: 0.16 });
  brackets(f, { rich: false, from: 0.25, to: f.length - 0.25 });
  for (const [p, q] of [sideA, sideB]) { const s = P.wall(p, q); if (s.length < 0.5) continue; pierced(s, 'wall', 0, EAVE - 0.5, [], { depth: 0.36 }); strips(s, []); brackets(s, { rich: false, from: 0.4, to: s.length - 0.9 }); }
}

// ——— Покриви

/** Четирискатен покрив над правоъгълник със стрехи; gable изброява страните без скат ('w', 'e', 's', 'n'). */
export function hipped(P, x0, x1, y0, y1, { rate = 0.286, gable = '', z = EAVE + 0.04, mat = 'roof' } = {}) {
  const along = x1 - x0 >= y1 - y0, half = (along ? y1 - y0 : x1 - x0) / 2, t = z + half * rate, k = (s) => (gable.includes(s) ? 0 : half);
  const A = [x0, y0, z], B = [x1, y0, z], C = [x1, y1, z], D = [x0, y1, z], o = { step: 0.75 };
  const [p, q] = along ? [[x0 + k('w'), y0 + half, t], [x1 - k('e'), y0 + half, t]] : [[x0 + half, y0 + k('s'), t], [x0 + half, y1 - k('n'), t]];
  if (along) {
    slope(P, mat, 'zinc', A, B, q, p, o); slope(P, mat, 'zinc', C, D, p, q, o);
    if (k('e')) slope(P, mat, 'zinc', B, C, q, q, o); else quad(P, 'plaster', B, C, q); if (k('w')) slope(P, mat, 'zinc', D, A, p, p, o); else quad(P, 'plaster', D, A, p);
  } else {
    slope(P, mat, 'zinc', B, C, q, p, o); slope(P, mat, 'zinc', D, A, p, q, o);
    if (k('s')) slope(P, mat, 'zinc', A, B, p, p, o); else quad(P, 'plaster', A, B, p); if (k('n')) slope(P, mat, 'zinc', C, D, q, q, o); else quad(P, 'plaster', C, D, q);
  }
  P.rod('zinc', p, q, 0.08);
  return { A, B, C, D, p, q };
}
