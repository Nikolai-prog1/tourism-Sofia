// Куполи, барабани, сводове, апсиди и камбанария на храм-паметника „Св. Александър Невски“.
// Всичко е в оста на храма (nevsky.js): +x към олтара, +y на север, +z нагоре, метри.
// Ъглите в плана са от +x обратно на часовника.
import * as THREE from 'three';
import { lathe } from './kit.js?v=6785295';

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
 * from/span ограничават обхвата (полукуполите над апсидите и раменете на кръста);
 * stretch удължава купола по y (полукупол над правоъгълно крило).
 */
export function dome(P, mat, x, y, z, r, rise, { ribs = 16, rib = 'edge', from = 0, span = tau, profile = DOME, stretch = 1 } = {}) {
  P.own(mat, turn(profile.map(([a, b]) => [a * r, b * rise]), from, span, Math.max(12, Math.round(56 * span / tau))),
    new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(1, stretch, 1)));
  const whole = span >= tau - 1e-6;
  const count = whole ? ribs : Math.round(ribs * span / tau) + 1;
  for (let i = 0; i < count; i++) {
    const a = from + (whole ? tau * i / ribs : span * i / (count - 1));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let k = 1; k < profile.length - 1; k++) {
      const [r0, h0] = profile[k - 1], [r1, h1] = profile[k];
      P.rod(rib, [x + c * (r0 * r + 0.04), y + s * (r0 * r + 0.04) * stretch, z + h0 * rise],
        [x + c * (r1 * r + 0.04), y + s * (r1 * r + 0.04) * stretch, z + h1 * rise], Math.max(0.04, r * 0.0075));
    }
  }
}

/** Стена по профила на полукупол върху стената f: затваря гърба му там, където стърчи. */
export function domeBack(f, u, z, r, rise, o = -0.3, depth = 0.3) {
  f.panel('stone', [...DOME.map(([a, b]) => [u + a * r, z + b * rise]),
    ...DOME.slice(0, -1).reverse().map(([a, b]) => [u - a * r, z + b * rise])], o, depth);
}

/** Кръгъл профил по окръжност (пояс, корниз, цокъл); stretch го удължава по y като dome. */
export function ring(P, mat, x, y, z, profile, from = 0, span = tau, stretch = 1) {
  P.own(mat, turn(profile, from, span, Math.max(12, Math.round(56 * span / tau))),
    new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(1, stretch, 1)));
}

/**
 * Барабан с арковидни прозорци, колонки между тях и „кокошници“ по горния ръб:
 * малки арки с обшивка (медна или бяла), които правят зъбчатия силует под купола.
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
    // При бяла обшивка вътрешният пояс е в сянка, за да личи профилът на архиволтата.
    arcBand(f, crown === 'ivory' ? 'shade' : 'ivory', f.mid, z + h - 0.05, kw / 2 - 0.3, kw / 2 - 0.12, 0.08, 0.1);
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

/**
 * Тяло по оста x от from до to със сечение section: [[y, z], ...] в равнина x = const.
 * Матрицата праща x на формата в y, y на формата в z и дълбочината в x.
 */
export function along(P, mat, section, from, to) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(section.map(([a, b]) => new THREE.Vector2(a, b))),
    { depth: to - from, bevelEnabled: false, curveSegments: 1 });
  P.own(mat, g, new THREE.Matrix4().set(0, 0, 1, from, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
}

/** Фалцове напреко на покрив по оста x: профилът [[y, z], ...] се повтаря през step. */
export function seams(P, profile, from, to, step = 0.9, lift = 0.03) {
  const n = Math.max(1, Math.round((to - from) / step));
  for (let i = 1; i < n; i++) {
    const x = from + (to - from) * i / n;
    for (let k = 1; k < profile.length; k++) {
      const [y0, z0] = profile[k - 1], [y1, z1] = profile[k];
      P.rod('edge', [x, y0, z0 + lift], [x, y1, z1 + lift], 0.04);
    }
  }
}

/**
 * Сегментен свод по оста x с половин ширина half: от петата z до билото z + rise,
 * с дебелина thick. Връща профила на горната повърхност (за фалцовете).
 */
export function barrel(P, mat, from, to, half, z, rise, thick = 0.25, n = 20) {
  const R = (half * half + rise * rise) / (2 * rise), zc = z + rise - R, a = Math.asin(half / R);
  const arc = (r) => Array.from({ length: n + 1 }, (_, i) => {
    const t = Math.PI / 2 - a + 2 * a * i / n;
    return [r * Math.cos(t), zc + r * Math.sin(t)];
  });
  const top = arc(R + thick);
  along(P, mat, [...top, ...arc(R).reverse()], from, to);
  return top;
}

/**
 * Камбанарията: осмостенен фенер върху осмостенен цокъл. Всяка стена има арка между плътни
 * стълбове с колонки, над нея кокошник с бяла архиволта и златна обшивка; между кокошниците
 * слиза позлатеният купол. base е горната страна на кулата, sill е первазът на арките,
 * r е разстоянието от оста до стените на фенера.
 */
export function belfry(P, x, y, base, sill, r) {
  const n = 8, side = 2 * r * Math.tan(Math.PI / n), w = side * 0.47, spring = sill + 2.6, kc = spring + 0.7;
  const kw = side * 0.92, octagon = (a) => Array.from({ length: n }, (_, i) => {
    const t = Math.PI / n + tau * i / n, R = a / Math.cos(Math.PI / n);
    return [x + R * Math.cos(t), y + R * Math.sin(t)];
  });
  // Цокълът: осмостен с вдлъбнато поле на всяка стена и корниз под парапета.
  const plinth = r + 0.3;
  P.prism('stone', [octagon(plinth)], base, sill - 0.5 - base);
  for (let i = 0; i < n; i++) {
    const f = around(P, x, y, plinth, Math.PI + tau * i / n, 2 * plinth * Math.tan(Math.PI / n));
    f.box('shade', f.mid, 0.02, base + 0.4, f.length * 0.62, 0.04, sill - base - 2.2);
    for (const [mat, dz, out, h] of [['ivory', 0, 0.18, 0.18], ['shade', 0.18, 0.1, 0.1], ['stone', 0.28, 0.3, 0.24], ['ivory', 0.52, 0.42, 0.12]]) {
      f.box(mat, f.mid, out / 2, sill - 1.15 + dz, f.length + out * 0.8, out, h);
    }
  }
  // Тъмната вътрешност с камбаните; през арките се вижда тъмно, както на снимките.
  ring(P, 'dark', x, y, sill - 0.5, [[0.01, 0], [r - 0.62, 0], [r - 0.62, kc - sill + 0.5], [0.01, kc - sill + 0.5]]);
  for (const [a, size, d] of [[0, 1.15, 1.6], [Math.PI / 2, 0.9, 1.7], [Math.PI, 1.0, 1.65], [-Math.PI / 2, 0.9, 1.7]]) {
    place(P, 'bronze', bell, x + d * Math.cos(a), y + d * Math.sin(a), spring - 0.3 - size, 0, [size, size, size]);
    P.rod('dark', [x + d * Math.cos(a), y + d * Math.sin(a), spring - 0.3], [x + d * Math.cos(a), y + d * Math.sin(a), kc], 0.05);
  }
  for (let i = 0; i < n; i++) {
    const a = Math.PI + tau * i / n;
    const f = around(P, x, y, r, a, side + 0.04), m = f.mid, L = f.length, pw = (L - w) / 2;
    // Парапет, два стълба и стената над арката до кокошника.
    f.box('stone', m, -0.3, sill - 0.5, L, 0.6, 0.5);
    f.box('ivory', m, 0.06, sill - 0.12, w + 0.3, 0.36, 0.12);
    for (const k of [-1, 1]) f.box('stone', m + k * (w / 2 + pw / 2), -0.3, sill, pw, 0.6, spring - sill);
    const arc = (u0, rad, zc, from, to, steps = 14) => Array.from({ length: steps + 1 }, (_, j) => {
      const t = from + (to - from) * j / steps;
      return [u0 + rad * Math.cos(t), zc + rad * Math.sin(t)];
    });
    f.panel('stone', [[0, spring], ...arc(m, w / 2, spring, Math.PI, 0), [L, spring], [L, kc],
      ...arc(m, kw / 2, kc, 0, Math.PI), [0, kc]], -0.6, 0.6);
    arcBand(f, 'ivory', m, spring, w / 2, w / 2 + 0.2, 0, 0.12);
    // Кокошникът: бяла архиволта с вдлъбнат вътрешен пояс; отгоре го обвива златото на купола
    // (снимки 01, 10 и 11).
    arcBand(f, 'ivory', m, kc, kw / 2 - 0.06, kw / 2 + 0.1, -0.62, 0.8);
    arcBand(f, 'gold', m, kc, kw / 2 + 0.1, kw / 2 + 0.24, -0.62, 0.84);
    arcBand(f, 'shade', m, kc, kw / 2 - 0.34, kw / 2 - 0.16, 0, 0.08);
    for (const k of [-1, 1]) {
      const [px, py] = f.point(m + k * (w / 2 + 0.14), 0.1);
      place(P, 'ivory', shaft, px, py, sill, 0, [0.75, 0.75, spring - sill]);
    }
  }
  crownDome(P, x, y, kc - 0.1, r - 0.35, 4.3, 0.6);
}
