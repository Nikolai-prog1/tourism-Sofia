// Куполи, барабани, сводове и камбанария на храм-паметника „Св. Александър Невски“.
// Всичко е в оста на храма (nevsky.js): +x към олтара, +y на север, +z нагоре, метри.
// Ъглите в плана са от +x обратно на часовника.
import * as THREE from 'three';
import { lathe } from './kit.js';

const tau = Math.PI * 2;
const knob = new THREE.SphereGeometry(1, 12, 8);
const bell = lathe([[0.03, 0], [0.5, 0], [0.49, 0.06], [0.4, 0.22], [0.3, 0.55], [0.27, 0.82],
  [0.2, 0.95], [0.06, 1], [0.03, 1.12]], 16);
const shaft = lathe([[0.26, 0], [0.26, 0.05], [0.2, 0.09], [0.19, 0.5], [0.175, 0.9],
  [0.2, 0.93], [0.2, 0.96], [0.29, 1]], 10);

/** Част от тяло на въртене: profile [[r, z]], от ъгъл from с обхват span. */
export function turn(profile, from = 0, span = tau, segments = 48) {
  // LatheGeometry върти около Y. След rotateX точката е (r sinφ, −r cosφ, z), т.е. ъгъл φ − π/2.
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)),
    segments, from + Math.PI / 2, span).rotateX(Math.PI / 2);
}

export function place(P, mat, geometry, x, y, z, angle = 0, scale = 1) {
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  P.add(mat, geometry, new THREE.Matrix4().makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationZ(angle)).scale(new THREE.Vector3(...s)));
}

function own(P, mat, geometry, x, y, z) {
  P.own(mat, geometry, new THREE.Matrix4().makeTranslation(x, y, z));
}

/** Стена, допирателна към окръжност (x, y, r) при ъгъл a; външната страна гледа навън. */
export function around(P, x, y, r, a, length) {
  const c = [x + r * Math.cos(a), y + r * Math.sin(a)], t = [-Math.sin(a), Math.cos(a)];
  const f = P.wall([c[0] - t[0] * length / 2, c[1] - t[1] * length / 2], [c[0] + t[0] * length / 2, c[1] + t[1] * length / 2]);
  f.mid = length / 2;
  return f;
}

/** Точките на арка: правоъгълник w × (h − w/2) и полуокръжност отгоре. */
export function archPoints(u, z, w, h, n = 12) {
  const r = w / 2, spring = z + h - r;
  return [[u - r, z], [u + r, z],
    ...Array.from({ length: n + 1 }, (_, i) => [u + r * Math.cos(i * Math.PI / n), spring + r * Math.sin(i * Math.PI / n)])];
}

/** Дъга от r0 до r1 около (u, zc) върху стената f: обрамчване и обшивка на арки. */
export function arcBand(f, mat, u, zc, r0, r1, o, depth, from = 0, to = Math.PI, n = 16) {
  const outer = Array.from({ length: n + 1 }, (_, i) => {
    const t = from + (to - from) * i / n;
    return [u + r1 * Math.cos(t), zc + r1 * Math.sin(t)];
  });
  const inner = outer.map((_, i) => {
    const t = from + (to - from) * (n - i) / n;
    return [u + r0 * Math.cos(t), zc + r0 * Math.sin(t)];
  });
  f.panel(mat, [...outer, ...inner], o, depth);
}

/** Стената над арка: от петата spring до top, с полукръгъл изрез с ширина w около u. */
export function spandrel(f, mat, u, spring, w, top, o, depth, from = 0, to = f.length, n = 14) {
  const arc = Array.from({ length: n + 1 }, (_, i) => {
    const t = Math.PI * (1 - i / n);
    return [u + (w / 2) * Math.cos(t), spring + (w / 2) * Math.sin(t)];
  });
  f.panel(mat, [[from, spring], ...arc, [to, spring], [to, top], [from, top]], o, depth);
}

/** Православен кръст с кълбо: три пречки, долната наклонена. Пречките са по посока dir. */
export function cross(P, mat, x, y, z, s, dir = [0, 1]) {
  const at = (a, h) => [x + dir[0] * a * s, y + dir[1] * a * s, z + h * s];
  place(P, mat, knob, x, y, z + 0.18 * s, 0, 0.2 * s);
  P.rod(mat, at(0, 0.3), at(0, 2.2), 0.055 * s);
  P.rod(mat, at(-0.55, 1.55), at(0.55, 1.55), 0.05 * s);
  P.rod(mat, at(-0.3, 1.92), at(0.3, 1.92), 0.045 * s);
  P.rod(mat, at(-0.38, 0.82), at(0.38, 0.62), 0.045 * s);
}

// Златните и медните куполи са леко сплеснати полусфери.
export const DOME = [[1, 0], [1, 0.06], [0.985, 0.22], [0.94, 0.42], [0.85, 0.6], [0.71, 0.76],
  [0.52, 0.89], [0.28, 0.97], [0, 1]];

/**
 * Купол или полукупол: лист върху тяло на въртене и ребра по меридианите.
 * from/span ограничават обхвата (полукуполите над апсидите и раменете на кръста).
 */
export function dome(P, mat, x, y, z, r, rise, { ribs = 16, rib = 'edge', from = 0, span = tau, profile = DOME } = {}) {
  own(P, mat, turn(profile.map(([a, b]) => [a * r, b * rise]), from, span, Math.max(12, Math.round(56 * span / tau))), x, y, z);
  const whole = span >= tau - 1e-6;
  const count = whole ? ribs : Math.round(ribs * span / tau) + 1;
  for (let i = 0; i < count; i++) {
    const a = from + (whole ? tau * i / ribs : span * i / (count - 1));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let k = 1; k < profile.length - 1; k++) {
      const [r0, h0] = profile[k - 1], [r1, h1] = profile[k];
      P.rod(rib, [x + c * (r0 * r + 0.04), y + s * (r0 * r + 0.04), z + h0 * rise],
        [x + c * (r1 * r + 0.04), y + s * (r1 * r + 0.04), z + h1 * rise], Math.max(0.04, r * 0.0075));
    }
  }
}

/** Кръгъл профил по окръжност (пояс, корниз, цокъл). */
export function ring(P, mat, x, y, z, profile, from = 0, span = tau) {
  own(P, mat, turn(profile, from, span, Math.max(12, Math.round(56 * span / tau))), x, y, z);
}

/**
 * Барабан с арковидни прозорци, колонки между тях и „кокошници“ по горния ръб:
 * малки арки с медна обшивка, които правят зъбчатия силует под купола.
 */
export function drum(P, x, y, z, r, h, n, { from = 0, span = tau, win = 0.5, crown = 'copper', wall = 'stone', skirt = 0 } = {}) {
  ring(P, wall, x, y, z - skirt, [[r, 0], [r, h + skirt]], from, span);
  ring(P, 'shade', x, y, z, [[r + 0.25, 0], [r + 0.25, 0.45], [r + 0.08, 0.6]], from, span);
  ring(P, 'ivory', x, y, z, [[r + 0.05, h - 0.75], [r + 0.3, h - 0.55], [r + 0.42, h - 0.25], [r + 0.42, h], [r, h]], from, span);
  const step = span / n, w = Math.min(2 * r * Math.sin(step / 2) * win, 1.9), wh = h - 1.9;
  for (let i = 0; i < n; i++) {
    const a = from + step * (i + 0.5);
    const f = around(P, x, y, r, a, w + 1.2);
    f.arch('shade', f.mid, z + 0.85, w + 0.36, wh + 0.18, -0.05, 0.08);
    f.archFrame('ivory', f.mid, z + 0.95, w, wh, 0.14, -0.04, 0.2);
    f.arch('glass', f.mid, z + 0.95, w, wh, -0.03, 0.07);
    f.box('ivory', f.mid, 0.08, z + 0.75, w + 0.5, 0.26, 0.14);
    // Кокошник: полукръгъл щит над прозореца с обшивка.
    const kw = Math.min(2 * r * Math.sin(step / 2) * 0.92, w + 1.4);
    f.arch('stone', f.mid, z + h - 0.3, kw, kw / 2 + 0.25, -0.12, 0.32);
    arcBand(f, crown, f.mid, z + h - 0.05, kw / 2 - 0.02, kw / 2 + 0.16, -0.14, 0.42);
    arcBand(f, 'ivory', f.mid, z + h - 0.05, kw / 2 - 0.3, kw / 2 - 0.12, 0.08, 0.1);
  }
  for (let i = span >= tau - 1e-6 ? 0 : 1; i < n; i++) {
    const a = from + step * i;
    const px = x + Math.cos(a) * (r + 0.16), py = y + Math.sin(a) * (r + 0.16);
    place(P, 'ivory', shaft, px, py, z + 0.6, 0, [0.85, 0.85, h - 1.45]);
  }
}

/** Златен купол с фенер и кръст над него. */
export function crownDome(P, x, y, z, r, rise, crossSize, mat = 'gold', ribs = 16) {
  dome(P, mat, x, y, z, r, rise, { ribs, rib: mat });
  const top = z + rise;
  ring(P, mat, x, y, top - 0.1, [[r * 0.11, 0], [r * 0.11, r * 0.09], [r * 0.15, r * 0.1], [0, r * 0.12]]);
  place(P, mat, knob, x, y, top + r * 0.12, 0, r * 0.06);
  cross(P, mat, x, y, top + r * 0.15, crossSize);
}

/** Полуцилиндричен свод по оста axis ('x' или 'y'), от from до to, с фалцове по дължината. */
export function vault(P, mat, axis, c, from, to, z, r, thick = 0.3) {
  const n = 24;
  const pts = [
    ...Array.from({ length: n + 1 }, (_, i) => [(r + thick) * Math.cos(Math.PI * i / n), (r + thick) * Math.sin(Math.PI * i / n)]),
    ...Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(Math.PI * (n - i) / n), r * Math.sin(Math.PI * (n - i) / n)]),
  ];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))),
    { depth: to - from, bevelEnabled: false, curveSegments: 1 });
  const m = axis === 'x'
    ? new THREE.Matrix4().set(0, 0, 1, from, 1, 0, 0, c, 0, 1, 0, z, 0, 0, 0, 1)
    : new THREE.Matrix4().set(1, 0, 0, c, 0, 0, 1, from, 0, 1, 0, z, 0, 0, 0, 1);
  P.own(mat, g, m);
  const seams = Math.round(Math.PI * r / 0.85);
  for (let i = 1; i < seams; i++) {
    const t = Math.PI * i / seams, s = (r + thick + 0.03) * Math.cos(t), h = z + (r + thick + 0.03) * Math.sin(t);
    const a = axis === 'x' ? [from, c + s, h] : [c + s, from, h];
    const b = axis === 'x' ? [to, c + s, h] : [c + s, to, h];
    P.rod('edge', a, b, 0.045);
  }
}

/**
 * Камбанарията: кръгла беседка с осем арки на сдвоени колони, камбани вътре,
 * корниз с кокошници и позлатен купол. z е горната страна на квадратната кула.
 */
export function belfry(P, x, y, z, r) {
  ring(P, 'ivory', x, y, z, [[r + 0.5, 0], [r + 0.5, 0.25], [r + 0.3, 0.4], [r + 0.3, 0.75], [r, 0.8], [0.01, 0.8]]);
  const floor = z + 0.8, spring = floor + 3.3, top = spring + 1.3;
  // Тъмна вътрешност, в която висят камбаните.
  ring(P, 'dark', x, y, floor, [[0.5, 0], [0.5, top - floor], [r - 0.35, top - floor]]);
  for (const [a, size, d] of [[0, 1.25, 1.75], [Math.PI / 2, 0.95, 1.85], [Math.PI, 1.05, 1.8], [-Math.PI / 2, 0.95, 1.85]]) {
    place(P, 'bronze', bell, x + d * Math.cos(a), y + d * Math.sin(a), spring - 0.4 - size, 0, [size, size, size]);
    P.rod('dark', [x + d * Math.cos(a), y + d * Math.sin(a), spring - 0.4], [x + d * Math.cos(a), y + d * Math.sin(a), top - 0.1], 0.05);
  }
  const n = 8, w = 2 * r * Math.sin(Math.PI / n) * 0.66;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + tau * i / n;
    const f = around(P, x, y, r, a, 2 * r * Math.sin(Math.PI / n) + 0.25);
    // Парапет с плътни плочи и арка с профилирана архиволта.
    f.box('stone', f.mid, -0.1, floor, w + 0.1, 0.4, 0.9);
    f.box('ivory', f.mid, -0.1, floor + 0.9, w + 0.3, 0.55, 0.14);
    spandrel(f, 'stone', f.mid, spring, w, top + 0.4, -0.35, 0.6);
    arcBand(f, 'ivory', f.mid, spring, w / 2, w / 2 + 0.22, 0.25, 0.14);
    for (const s of [-1, 1]) {
      const b = a + s * Math.PI / n;
      for (const k of [-1, 1]) {
        const c = b + k * 0.075;
        place(P, 'ivory', shaft, x + Math.cos(c) * (r - 0.05), y + Math.sin(c) * (r - 0.05), floor + 1.04, 0, [0.9, 0.9, spring - floor - 1.2]);
      }
    }
    // Кокошник над всяка арка.
    const kw = 2 * r * Math.sin(Math.PI / n) * 0.95;
    f.arch('stone', f.mid, top + 0.35, kw, kw / 2 + 0.2, -0.3, 0.5);
    arcBand(f, 'gold', f.mid, top + 0.55, kw / 2 - 0.02, kw / 2 + 0.14, -0.32, 0.58);
  }
  // Пълнежът зад плоските чела на арките, за да няма процепи между тях.
  ring(P, 'stone', x, y, spring + w / 2 + 0.1, [[r - 0.2, 0], [r - 0.2, top + 0.4 - spring - w / 2 - 0.1]]);
  ring(P, 'ivory', x, y, top, [[r + 0.05, 0], [r + 0.35, 0.18], [r + 0.42, 0.42], [r + 0.2, 0.55], [r, 0.6]]);
  crownDome(P, x, y, top + 0.75, r * 0.98, r * 0.7, 0.75);
}
