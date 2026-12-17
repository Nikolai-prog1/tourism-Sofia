// Повтарящите се части на Княжеския дворец (palace.js): прозорци, корнизи, пиластри, рустика,
// балюстради, конзоли, капандури, комини, мансарди, чугунени парапети и пластика.
// Фасадните части са в рамката на стената от kit.js: u по стената, o навън, z нагоре, метри.
// Покривите и комините са в оста на сградата.
import * as THREE from 'three';
import { lathe } from './kit.js';
import { stroke } from '../theatre-sculpture.js';

const sides = [-1, 1];
const ball = new THREE.SphereGeometry(1, 10, 7);
const bead = new THREE.SphereGeometry(1, 6, 4);
const ring = new THREE.TorusGeometry(1, 0.16, 5, 18).rotateX(Math.PI / 2);
const hoop = new THREE.TorusGeometry(1, 0.12, 4, 12).rotateX(Math.PI / 2);
const disk = new THREE.CylinderGeometry(1, 1, 1, 18);
const baluster = lathe([[0.1, 0], [0.1, 0.06], [0.07, 0.1], [0.06, 0.2], [0.11, 0.42], [0.08, 0.6],
  [0.045, 0.72], [0.07, 0.8], [0.1, 0.84], [0.1, 0.9]], 7);
const pot = lathe([[0.15, 0], [0.15, 0.08], [0.12, 0.12], [0.12, 0.62], [0.1, 0.72], [0.14, 0.82],
  [0.14, 0.9], [0.07, 1.04], [0.02, 1.2]], 8);
const finial = lathe([[0.2, 0], [0.2, 0.08], [0.1, 0.16], [0.16, 0.34], [0.2, 0.5], [0.14, 0.68],
  [0.05, 0.78], [0.08, 0.86], [0.03, 0.96], [0.01, 1.4]], 10);

/** Плътно тяло по профил [[навън, нагоре]] в квадрата 1 × 1, с дебелина 1 по u около нулата. */
function profileSolid(points) {
  const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 });
  return g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.5, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
}

// Волутна конзола: горе е опряна в стената с цялото си излизане, отдолу се връща към стената.
const scroll = profileSolid([[0, 0], [0, 1], [1, 1], [1, 0.86], [0.9, 0.76], [0.66, 0.66], [0.46, 0.52],
  [0.33, 0.34], [0.24, 0.16], [0.13, 0]]);
// Четвърт кръг за извитите крила на капандурите и фронтоните.
const quarter = profileSolid([[0, 0], ...Array.from({ length: 9 }, (_, i) => {
  const t = (i / 8) * Math.PI / 2;
  return [Math.cos(t), Math.sin(t)];
})]);

/** Конзола с ширина w по стената, излизане d и височина h; горната страна е на z + h. */
export function bracket(f, mat, u, o, z, w, d, h) {
  f.shape(mat, scroll, u, o, z, [w, d, h]);
  f.shape(mat, bead, u, o + d * 0.16, z + h * 0.1, [w * 0.55, d * 0.12, h * 0.1]);
}

/** Хоризонтален пояс по цялата стена, удължен с излизането си в двата края (за ъглите). */
export function ledge(f, mat, z, h, out, from = 0, to = f.length) {
  f.box(mat, (from + to) / 2, out / 2, z, to - from + 2 * out, out, h);
}

function cut(spans, a, b) {
  return spans.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([p, q]) => q - p > 0.04)));
}

/**
 * Рустика: редове с тъмни фуги между z0 и z1, без отворите holes [[u0, u1, z0, z1]].
 * Редовете излизат на out пред стената; фугата е тъмна лента в равнината ѝ.
 */
export function rustic(f, z0, z1, holes = [], { from = 0, to = f.length, step = 0.46, out = 0.05 } = {}) {
  for (let z = z0; z < z1 - 0.12; z += step) {
    const top = Math.min(z + step, z1);
    let spans = [[from, to]];
    for (const [a, b, c, d] of holes) if (c < top && d > z) spans = cut(spans, a, b);
    for (const [a, b] of spans) {
      f.box('wall', (a + b) / 2, out / 2, z + 0.03, b - a, out, top - z - 0.06);
      if (top < z1 - 0.01) f.box('groove', (a + b) / 2, 0.008, top - 0.045, b - a, 0.016, 0.09);
    }
  }
}

/** Ъглов квадров пояс: блоковете се редуват по ширина; anchor е страната на ъгъла (−1 или 1). */
export function quoins(f, u, z0, z1, w, anchor = 0, step = 0.46) {
  let i = 0;
  for (let z = z0; z < z1 - 0.1; z += step, i++) {
    const width = i % 2 ? w * 0.72 : w, c = u + anchor * (w - width) / 2;
    f.box('wall', c, 0.04, z + 0.03, width, 0.08, Math.min(step, z1 - z) - 0.06);
    f.box('groove', u, 0.01, z - 0.03, w, 0.02, 0.06);
  }
}

/** Малък капител (йонийски по снимките на главната фасада); долната страна е на z. */
export function capital(f, u, o, z, w) {
  f.box('trim', u, o + 0.07, z, w + 0.04, 0.15, 0.06);
  f.box('trim', u, o + 0.09, z + 0.06, w, 0.18, 0.2);
  for (const s of sides) f.shape('ivory', ball, u + s * w * 0.44, o + 0.19, z + 0.2, [0.085, 0.06, 0.085]);
  f.shape('ivory', bead, u, o + 0.19, z + 0.12, [w * 0.24, 0.05, 0.08]);
  f.box('trim', u, o + 0.12, z + 0.28, w + 0.18, 0.25, 0.1);
}

/** Пиластър от z0 до z1 (с капитела), ширина w, излизане d. */
export function pilaster(f, u, z0, z1, w, { o = 0, d = 0.12, fluted = false } = {}) {
  f.box('trim', u, o + (d + 0.05) / 2, z0, w + 0.12, d + 0.05, 0.24);
  f.box('trim', u, o + d / 2, z0 + 0.24, w, d, z1 - z0 - 0.62);
  if (fluted) for (const k of [-0.25, 0, 0.25]) f.box('shade', u + k * w, o + d + 0.004, z0 + 0.5, 0.04, 0.008, z1 - z0 - 1.1);
  capital(f, u, o + d - 0.12, z1 - 0.38, w);
}

/**
 * Прозорец: стъкло с крила, каса, перваз и покритие top: 'flat' (корниз на конзолки), 'tri',
 * 'seg', 'key' (ключ над касата) или null. arch прави полукръгъл горен край с архиволта и ключ.
 * apron добавя рамкирано поле под перваза, ears — уши в горните ъгли на касата.
 */
export function opening(f, u, z, w, h, { top = 'flat', arch = false, apron = false, ears = false, sash = true, o = 0, frame = 'trim' } = {}) {
  const fr = 0.15, dp = 0.14;
  const spring = arch ? z + h - w / 2 : z + h;
  if (arch) {
    f.arch('glass', u, z, w, h, o, 0.05);
    f.archFrame(frame, u, z, w, h, fr, o, dp);
    f.box(frame, u, o + 0.11, z + h - 0.08, 0.24, 0.22, 0.4);
  } else {
    f.box('glass', u, o + 0.025, z, w, 0.05, h);
    for (const s of sides) f.box(frame, u + s * (w + fr) / 2, o + dp / 2, z, fr, dp, h);
    f.box(frame, u, o + dp / 2, z + h, w + 2 * fr, dp, fr);
    if (ears) for (const s of sides) f.box(frame, u + s * (w / 2 + fr + 0.04), o + dp / 2, z + h - 0.16, 0.1, dp, 0.31);
  }
  if (sash) {
    f.box(frame, u, o + 0.06, z, 0.07, 0.05, spring - z);
    f.box(frame, u, o + 0.06, arch ? spring - 0.04 : z + h * 0.7, w, 0.05, 0.07);
  }
  f.box(frame, u, o + 0.13, z - 0.12, w + 0.44, 0.26, 0.12);
  if (apron) {
    f.box(frame, u, o + 0.03, z - 0.86, w + 0.3, 0.06, 0.72);
    f.box('wall', u, o + 0.065, z - 0.78, w + 0.04, 0.02, 0.56);
  }
  const zt = z + h + fr;
  if (top === 'key') {
    f.box(frame, u, o + 0.1, zt - 0.06, 0.22, 0.2, 0.3);
    f.box(frame, u, o + 0.12, zt + 0.14, w + 0.5, 0.24, 0.09);
  } else if (top) {
    for (const s of sides) bracket(f, frame, u + s * (w / 2 + 0.2), o, zt - 0.36, 0.13, 0.22, 0.4);
    f.box(frame, u, o + 0.03, zt, w + 0.3, 0.06, 0.08);
    f.box(frame, u, o + 0.15, zt + 0.04, w + 0.66, 0.3, 0.14);
    if (top === 'tri') {
      f.gable(frame, u, zt + 0.18, w + 0.72, 0.52, o, 0.2);
      f.gable('wall', u, zt + 0.27, w + 0.22, 0.3, o + 0.2, 0.02);
    } else if (top === 'seg') {
      f.segment(frame, u, zt + 0.18, w + 0.72, 0.06, 0.4, o, 0.2);
      f.segment('wall', u, zt + 0.26, w + 0.26, 0.02, 0.22, o + 0.2, 0.02);
    }
  }
}

/** Каменна балюстрада от u0 до u1 с горна страна на z + h; o е задният ѝ ръб. */
export function balustrade(f, u0, u1, z, h, o, { step = 0.25, depth = 0.3, mat = 'trim', ends = true } = {}) {
  const L = u1 - u0, c = (u0 + u1) / 2, n = Math.max(1, Math.round((L - (ends ? 0.4 : 0)) / step));
  f.box(mat, c, o + depth / 2, z, L, depth, 0.15);
  f.box(mat, c, o + depth / 2, z + h - 0.13, L + 0.06, depth + 0.07, 0.13);
  const a = ends ? u0 + 0.22 : u0, b = ends ? u1 - 0.22 : u1;
  for (let i = 0; i < n; i++) f.shape(mat, baluster, a + (i + 0.5) * (b - a) / n, o + depth / 2, z + 0.15, (h - 0.28) / 0.9);
  if (ends) for (const p of [u0 + 0.12, u1 - 0.12]) f.box(mat, p, o + depth / 2, z, 0.24, depth + 0.04, h - 0.13);
}

/** Чугунен парапет: перила, пръчки и халки между тях; o е равнината му. */
export function ironRail(f, u0, u1, z, h, o, { step = 0.12, rings = 0.36 } = {}) {
  const L = u1 - u0, c = (u0 + u1) / 2;
  f.box('iron', c, o, z, L, 0.05, 0.05);
  f.box('iron', c, o, z + h - 0.06, L + 0.04, 0.07, 0.06);
  f.box('iron', c, o, z + h * 0.72, L, 0.035, 0.035);
  for (let i = 0, n = Math.round(L / step); i <= n; i++) f.box('iron', u0 + (i * L) / n, o, z, 0.022, 0.022, h - 0.05);
  for (let i = 0, n = Math.round(L / rings); i < n; i++) {
    const u = u0 + ((i + 0.5) * L) / n;
    f.shape('iron', hoop, u, o, z + h * 0.42, [0.13, 0.13, 0.17]);
    f.shape('iron', hoop, u, o, z + h * 0.86, [0.07, 0.07, 0.07]);
  }
}

/** Профилиран корниз с модилиони: от z до z + 1,25 (архитравът е отделно). */
export function cornice(f, z, { out = 0.85, mods = 0.62, from = 0, to = f.length, gutter = true } = {}) {
  ledge(f, 'trim', z, 0.2, 0.28, from, to);
  ledge(f, 'trim', z + 0.2, 0.08, 0.34, from, to);
  for (let u = from + mods / 2; u < to; u += mods) f.shape('trim', scroll, u, 0, z + 0.26, [0.15, out * 0.75, 0.24]);
  ledge(f, 'trim', z + 0.48, 0.38, out * 0.88, from, to);
  ledge(f, 'trim', z + 0.86, 0.18, out, from, to);
  if (gutter) ledge(f, 'tin', z + 1.04, 0.2, out + 0.06, from, to);
}

/** Зъбчат фриз (дентикули) между from и to. */
export function dentils(f, z, out, from = 0, to = f.length, step = 0.24) {
  ledge(f, 'trim', z + 0.14, 0.05, out + 0.02, from, to);
  for (let u = from + step / 2; u < to; u += step) f.box('trim', u, out / 2, z, step * 0.55, out, 0.14);
}

/** Лавров венец с панделки. */
export function wreath(f, u, o, z, r, mat = 'ivory') {
  f.shape(mat, ring, u, o, z, [r, r, r]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    f.shape(mat, bead, u + r * Math.cos(a), o + 0.04, z + r * Math.sin(a), [r * 0.22, 0.05, r * 0.12]);
  }
  for (const s of sides) stroke(f, mat, [[u + s * 0.05, o, z + r, r * 0.08], [u + s * r * 0.45, o + 0.02, z + r * 1.25, r * 0.07],
    [u + s * r * 0.75, o + 0.02, z + r * 0.85, r * 0.05], [u + s * r * 1.05, o, z + r * 0.35, r * 0.035]], 4);
}

/** Маскарон: лице с коса над ключа на арка. */
export function mask(f, u, o, z, s) {
  f.shape('ivory', ball, u, o + 0.05, z, [0.2 * s, 0.12 * s, 0.25 * s]);
  f.shape('ivory', bead, u, o + 0.15 * s, z - 0.02 * s, [0.05 * s, 0.06 * s, 0.08 * s]);
  for (const k of sides) {
    f.shape('shade', bead, u + k * 0.08 * s, o + 0.15 * s, z + 0.06 * s, [0.04 * s, 0.02 * s, 0.025 * s]);
    f.shape('ivory', bead, u + k * 0.22 * s, o + 0.03, z + 0.05 * s, [0.12 * s, 0.07 * s, 0.22 * s]);
  }
}

/** Картуш с акантови листа: за ключове, гербове и капандури. */
export function cartouche(f, u, o, z, w, h, mat = 'ivory') {
  f.shape(mat, ball, u, o, z, [w * 0.42, 0.08, h * 0.45]);
  f.shape('stone', ball, u, o + 0.05, z, [w * 0.28, 0.06, h * 0.32]);
  for (const s of sides) for (let i = 0; i < 3; i++) {
    f.shape(mat, bead, u + s * w * (0.42 + 0.06 * i), o + 0.02, z + h * (0.3 - 0.3 * i), [w * 0.12, 0.06, h * 0.2]);
  }
  f.shape(mat, bead, u, o + 0.04, z + h * 0.5, [w * 0.2, 0.06, h * 0.12]);
}

/** Трофей в тимпана: щит, шлем, знамена и криле; s е мащабът (около 1 за 2 м ширина). */
export function trophy(f, u, o, z, s, mat = 'ivory') {
  f.shape(mat, ball, u, o + 0.05, z, [0.42 * s, 0.12 * s, 0.5 * s]);
  f.shape('stone', ball, u, o + 0.12, z, [0.3 * s, 0.06 * s, 0.38 * s]);
  f.shape(mat, ball, u, o + 0.18, z + 0.62 * s, [0.26 * s, 0.2 * s, 0.22 * s]);
  f.shape(mat, bead, u, o + 0.22, z + 0.86 * s, [0.06 * s, 0.06 * s, 0.14 * s]);
  for (const k of sides) {
    stroke(f, mat, [[u + k * 0.2 * s, o + 0.1, z - 0.5 * s, 0.035 * s], [u + k * 1.1 * s, o + 0.06, z + 0.55 * s, 0.035 * s]], 4);
    f.shape(mat, ball, u + k * 0.95 * s, o + 0.05, z + 0.28 * s, [0.28 * s, 0.05, 0.18 * s]);
    for (let i = 0; i < 4; i++) {
      f.shape(mat, bead, u + k * (0.55 + 0.16 * i) * s, o + 0.04, z - (0.12 + 0.07 * i) * s, [0.2 * s, 0.05, 0.07 * s]);
    }
  }
}

/** Гербът на княжеството: щитове под корона, лъв и ангел отстрани. */
export function arms(f, u, o, z, s) {
  for (const k of sides) {
    f.shape('ivory', ball, u + k * 0.27 * s, o + 0.05, z, [0.24 * s, 0.08 * s, 0.32 * s]);
    f.shape('stone', ball, u + k * 0.27 * s, o + 0.1, z + 0.03 * s, [0.17 * s, 0.04 * s, 0.24 * s]);
    const x = u + k * 0.78 * s;
    stroke(f, 'ivory', [[x, o + 0.08, z - 0.42 * s, 0.08 * s], [x, o + 0.1, z - 0.1 * s, 0.13 * s],
      [x - k * 0.06 * s, o + 0.1, z + 0.22 * s, 0.1 * s], [x - k * 0.1 * s, o + 0.1, z + 0.4 * s, 0.06 * s]], 6);
    f.shape('ivory', ball, x - k * 0.08 * s, o + 0.12, z + 0.48 * s, [0.09 * s, 0.08 * s, 0.1 * s]);
  }
  f.shape('ivory', ball, u, o + 0.08, z + 0.46 * s, [0.24 * s, 0.1 * s, 0.12 * s]);
  for (const k of [-1, 0, 1]) f.shape('ivory', bead, u + k * 0.14 * s, o + 0.1, z + 0.6 * s, [0.04 * s, 0.04 * s, 0.07 * s]);
  stroke(f, 'ivory', [[u - 0.7 * s, o + 0.04, z - 0.5 * s, 0.03 * s], [u, o + 0.07, z - 0.6 * s, 0.035 * s],
    [u + 0.7 * s, o + 0.04, z - 0.5 * s, 0.03 * s]], 4);
}

/** Седнала алегорична фигура; гледа по +u, s е мащабът (1 ≈ 1,6 м седнала). */
export function figure(f, u, o, z, s, dir = 1, mat = 'stone') {
  const p = (du, dz, r, dO = 0) => [u + dir * du * s, o + dO * s, z + dz * s, r * s];
  stroke(f, mat, [p(-0.25, 0.32, 0.2), p(0.2, 0.36, 0.17), p(0.45, 0.3, 0.13), p(0.55, 0.05, 0.09)], 7, 3);
  stroke(f, mat, [p(-0.25, 0.32, 0.22), p(-0.22, 0.62, 0.19), p(-0.16, 0.92, 0.15), p(-0.14, 1.04, 0.08)], 7);
  f.shape(mat, ball, ...[u + dir * -0.12 * s, o, z + 1.16 * s], [0.12 * s, 0.11 * s, 0.14 * s]);
  stroke(f, mat, [p(-0.2, 0.9, 0.06, 0.12), p(0.05, 0.75, 0.05, 0.2), p(0.3, 0.8, 0.045, 0.15)], 5);
  stroke(f, mat, [p(-0.15, 0.9, 0.06, -0.14), p(-0.35, 0.6, 0.05, -0.2), p(-0.45, 0.4, 0.045, -0.12)], 5);
  stroke(f, mat, [p(-0.45, 0.02, 0.28), p(0.5, 0.02, 0.26)], 6, 4);
}

/** Грифон с разперени криле; гледа по +u. */
export function griffin(f, u, o, z, s, dir = 1, mat = 'stone') {
  const p = (du, dz, r, dO = 0) => [u + dir * du * s, o + dO * s, z + dz * s, r * s];
  stroke(f, mat, [p(-0.5, 0.3, 0.12), p(-0.15, 0.42, 0.2), p(0.2, 0.58, 0.18), p(0.38, 0.86, 0.11)], 7);
  f.shape(mat, ball, u + dir * 0.42 * s, o, z + 0.98 * s, [0.12 * s, 0.1 * s, 0.11 * s]);
  stroke(f, mat, [p(0.5, 1.0, 0.05), p(0.62, 0.94, 0.02)], 4);
  for (const k of sides) {
    f.shape(mat, ball, u + dir * 0.05 * s, o + k * 0.22 * s, z + 0.95 * s, [0.28 * s, 0.05 * s, 0.4 * s]);
    stroke(f, mat, [p(0.2, 0.5, 0.06, k * 0.14), p(0.28, 0.08, 0.05, k * 0.14)], 4);
    stroke(f, mat, [p(-0.3, 0.35, 0.07, k * 0.12), p(-0.35, 0.05, 0.05, k * 0.14)], 4);
  }
  stroke(f, mat, [p(-0.55, 0.3, 0.05), p(-0.85, 0.5, 0.04), p(-0.95, 0.75, 0.025)], 4);
  f.box('stone', u, o, z - 0.06, 1.3 * s, 0.6 * s, 0.08);
}

/** Урна (вази по ъглите на атиките и фронтоните). */
export function urn(f, u, o, z, h, mat = 'stone') {
  f.box(mat, u, o, z, h * 0.45, h * 0.45, h * 0.22);
  f.shape(mat, finial, u, o, z + h * 0.22, h * 0.56);
}

/**
 * Капандура с каменна рамка, волути и сегментен фронтон. Лицето е на o = of спрямо фасадата f,
 * долната страна на z; тялото навлиза в покрива с depth.
 */
export function lucarne(f, u, of, z, w, h, depth = 1.6) {
  f.box('slate', u, of - depth / 2, z, w + 0.5, depth, h + 0.2);
  opening(f, u, z + 0.22, w - 0.5, h - 0.9, { arch: true, top: null, o: of, frame: 'stone' });
  for (const s of sides) {
    f.box('stone', u + s * (w / 2 - 0.02), of + 0.08, z, 0.22, 0.16, h - 0.5);
    f.shape('stone', ring, u + s * (w / 2 + 0.18), of + 0.08, z + 0.2, [0.17, 0.17, 0.17]);
    f.shape('stone', quarter, u + s * (w / 2 + 0.06), of + 0.04, z + 0.06, [0.12, 0.1, 0.5]);
  }
  f.box('stone', u, of + 0.12, z + h - 0.52, w + 0.2, 0.24, 0.14);
  f.segment('stone', u, z + h - 0.38, w + 0.36, 0.05, 0.34, of, 0.26);
  f.segment('slate', u, z + h - 0.33, w + 0.05, 0.02, 0.2, of + 0.26, 0.02);
  f.shape('stone', bead, u, of + 0.3, z + h - 0.12, [0.12, 0.08, 0.14]);
}

/** Волско око с картуш и малка ламаринена шапка; центърът е на z, лицето на o = of. */
export function oeil(f, u, of, z, r, depth = 1.2, body = 'slate') {
  f.box(body, u, of - depth / 2, z - r - 0.18, 2 * r + 0.34, depth, 2 * r + 0.42);
  f.shape('stone', ring, u, of + 0.06, z, [r, r, r * 1.12]);
  f.shape('glass', disk, u, of + 0.02, z, [r * 0.84, 0.04, r * 0.95]);
  f.shape('stone', bead, u, of + 0.1, z + r * 1.2, [r * 0.32, 0.1, r * 0.28]);
  f.shape('stone', bead, u, of + 0.08, z - r * 1.18, [r * 0.26, 0.08, r * 0.2]);
  for (const s of sides) {
    f.shape('stone', ring, u + s * r * 1.12, of + 0.06, z - r * 0.55, [r * 0.28, r * 0.28, r * 0.28]);
    f.shape('stone', bead, u + s * r * 0.95, of + 0.08, z + r * 0.62, [r * 0.18, 0.07, r * 0.34]);
  }
  f.box('tin', u, of - depth / 2 + 0.1, z + r + 0.24, 2 * r + 0.5, depth + 0.2, 0.08);
}

/** Комин с корниз и керамични гърнета в редица по x. */
export function chimney(P, x, y, z0, z1, w, d, { pots = 0, mat = 'stone', medallion = null } = {}) {
  P.box(mat, x, y, z0, w, d, z1 - z0);
  P.box(mat, x, y, z1 - 1.3, w + 0.1, d + 0.1, 0.14);
  P.box('trim', x, y, z1, w + 0.26, d + 0.26, 0.14);
  P.box(mat, x, y, z1 + 0.14, w + 0.06, d + 0.06, 0.24);
  P.box('trim', x, y, z1 + 0.38, w + 0.2, d + 0.2, 0.1);
  for (let i = 0; i < pots; i++) P.at('iron', pot, x - w / 2 + ((i + 0.5) * w) / pots, y, z1 + 0.48, [1, 1, 1.1]);
  if (medallion) {
    const f = P.wall([x - w / 2, y - d / 2], [x + w / 2, y - d / 2]);
    f.shape('trim', ring, w / 2, 0.02, medallion, [0.28, 0.28, 0.34]);
    f.box('trim', w / 2, 0.03, z1 - 2.4, w * 0.7, 0.06, 0.08);
  }
}

/** Тънки ивици на редовете плочи по четирите ската на скосен обем. */
export function courses(P, x, y, z, w, d, h, tw, td, step = 0.36) {
  for (let t = step / h; t < 1 - 0.04; t += step / h) {
    const wt = w + (tw - w) * t, dt = d + (td - d) * t, zt = z + h * t;
    for (const s of sides) {
      P.box('edge', x, y + s * (dt / 2 + 0.012), zt, wt, 0.04, 0.03);
      P.box('edge', x + s * (wt / 2 + 0.012), y, zt, 0.04, dt, 0.03);
    }
  }
}

/** Ребрата по ръбовете на скосен обем. */
export function ridges(P, x, y, z, w, d, h, tw, td, mat = 'tin', r = 0.06) {
  for (const i of sides) for (const j of sides) {
    P.rod(mat, [x + (i * w) / 2, y + (j * d) / 2, z], [x + (i * tw) / 2, y + (j * td) / 2, z + h], r);
  }
}

/**
 * Мансарда на етажи над правоъгълника w × d с център (x, y) от z: всеки етаж е { h, inset, mat }.
 * Плочите получават редове, ръбовете — ламаринени ребра. Връща горния правоъгълник.
 */
export function mansard(P, x, y, z, w, d, tiers) {
  for (const { h, inset, mat, insetY = inset } of tiers) {
    const tw = w - 2 * inset, td = d - 2 * insetY;
    P.hip(mat, x, y, z, w, d, h, tw, td);
    if (mat === 'slate') courses(P, x, y, z, w, d, h, tw, td);
    if (h > 0.3) ridges(P, x, y, z, w, d, h, tw, td);
    z += h; w = tw; d = td;
  }
  return { z, w, d };
}

/** Чугунен гребен по периметъра на плоския връх. */
export function cresting(P, x, y, z, w, d, h = 0.5, step = 0.4) {
  for (const s of sides) {
    P.box('iron', x, y + (s * d) / 2, z + h - 0.04, w, 0.04, 0.04);
    P.box('iron', x + (s * w) / 2, y, z + h - 0.04, 0.04, d, 0.04);
    P.box('iron', x, y + (s * d) / 2, z, w, 0.05, 0.06);
    P.box('iron', x + (s * w) / 2, y, z, 0.05, d, 0.06);
  }
  const edge = (ax, ay, bx, by) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let i = 0; i < n; i++) {
      const t = i / n, px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      P.box('iron', px, py, z, 0.03, 0.03, h + 0.12);
      P.at('iron', bead, px, py, z + h + 0.14, [0.05, 0.05, 0.09]);
    }
  };
  edge(x - w / 2, y - d / 2, x + w / 2, y - d / 2);
  edge(x + w / 2, y - d / 2, x + w / 2, y + d / 2);
  edge(x + w / 2, y + d / 2, x - w / 2, y + d / 2);
  edge(x - w / 2, y + d / 2, x - w / 2, y - d / 2);
}

/**
 * Камбановидна шапка над многоъгълник pts (обратно на часовника): profile [[мащаб, височина]]
 * мащабира многоъгълника около (cx, cy). Ребрата по ъглите са ламаринени.
 */
export function bell(P, mat, pts, cx, cy, z, profile) {
  const rings = profile.map(([s, dz]) => pts.map(([px, py]) => new THREE.Vector3(cx + (px - cx) * s, cy + (py - cy) * s, z + dz)));
  const pos = [];
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length, a = rings[k][i], b = rings[k][j], c = rings[k + 1][j], e = rings[k + 1][i];
      for (const v of [a, b, c, a, c, e]) pos.push(v.x, v.y, v.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  P.own(mat, g, new THREE.Matrix4());
  for (let i = 0; i < pts.length; i++) {
    for (let k = 0; k < rings.length - 1; k++) P.rod('tin', rings[k][i].toArray(), rings[k + 1][i].toArray(), 0.045);
  }
}

/** Връх с кълбо и шпил (над шапките на еркерите и павилиона). */
export function spire(P, x, y, z, h, mat = 'tin') {
  P.at(mat, finial, x, y, z, h / 1.4);
}

/** Призма от точка a до точка b по оста x със сечение w × h (рамена на стълби, перила). */
export function beam(P, mat, a, b, w, h) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize());
  P.add(mat, new THREE.BoxGeometry(1, 1, 1), new THREE.Matrix4().compose(A.lerp(B, 0.5), q, new THREE.Vector3(d.length(), w, h)));
}

/** Чугунена колона с база и капител (портикът на входа). */
export function ironColumn(f, u, o, z, h, r = 0.09) {
  f.box('iron', u, o, z, r * 3.6, r * 3.6, 0.3);
  f.column('iron', u, o, z + 0.3, r, h - 0.6);
  f.shape('iron', ring, u, o, z + 0.5, [r * 1.4, r * 1.4, r * 1.4]);
  f.shape('iron', ball, u, o, z + h - 0.3, [r * 1.8, r * 1.8, r * 1.2]);
  f.box('iron', u, o, z + h - 0.12, r * 3.8, r * 3.8, 0.12);
}

export { baluster, ring, hoop, ball, bead, scroll, quarter };
