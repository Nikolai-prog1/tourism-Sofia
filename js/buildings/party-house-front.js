// Партийният дом: портикът към Ларгото и блокът под кулата, който продължава назад до x = 19,7.
//
// Мерките са по четири снимки с обща камерна задача (вж. party-house.js). Капителите свършват на
// 25,72 м, корнизът на 29,6 м. Блокът има същия корниз от четирите страни и ниски стъпаловидни
// тела в ъглите до 32,7 м; над него са двете стъпала на кулата. Зад колоните стената има свои
// пиластри. Дълбочината на портика (2,2 м от оста на колоните) е приблизителна, ±0,5 м.
import * as THREE from '../../vendor/three/three.module.js';
import { arcBand } from './nevsky-domes.js?v=62aba3a5';
import { inscription, lathe } from './kit.js?v=62aba3a5';
import {
  ATTIC, BASE, CY, corinthian, cube, flatCapital, glaze, lid, masonry, merge, move, openWall, plate, polygon, sheet,
  size, slab, spin, steps, surround, voussoirs,
} from './party-house-kit.js?v=62aba3a5';

export const PORTICO_WALL = 37.2;
const Y0 = -25.6, Y1 = -0.2, PX = 40.5;
const COL_X = 39.4, COL_R = 0.8, STEP = 4.42, CAP_TOP = 25.72;
const FACE_X = 40.1, HALF = 11.75, BACK = 19.7; // лице, половин ширина и гръб на блока
export const CORNICE = 29.6, SHOULDER = 32.05;

const shaft = lathe([[1, 0], [0.995, 0.3], [0.96, 0.62], [0.87, 0.97], [0.93, 0.985], [0.93, 1]], 24);
const attic = lathe([[1.25, 0], [1.25, 0.16], [1.08, 0.22], [1.08, 0.3], [1.14, 0.36], [1.02, 0.5]], 24);
const globe = new THREE.SphereGeometry(1, 8, 6);

/** Рамките на четирите страни на правоъгълник x0…x1 × (CY ± half), с лице навън. */
export function around(P, x0, x1, half) {
  const c = [[x1, CY - half], [x1, CY + half], [x0, CY + half], [x0, CY - half]];
  return c.map((a, i) => P.wall(a, c[(i + 1) % 4]));
}

/** Корниз с конзоли по четирите страни: зъбци, конзоли, корона и обшивка от z до z + h; издаден out. */
export function crown(f, z, { out, dentil = 0, bracket = 0, h }) {
  const L = f.length, m = L / 2, d1 = dentil ? 0.3 : 0;
  slab(f, 'trim', m, z, L + 0.3, 0.14, 0.15);
  if (dentil) {
    slab(f, 'trim', m, z + 0.14, L + 0.36, d1, 0.18);
    const n = Math.round(L / dentil);
    for (let i = 0; i <= n; i++) slab(f, 'trim', L * i / n, z + 0.17, 0.15, 0.24, 0.12, 0.18);
  }
  const zb = z + 0.14 + d1, hb = bracket ? h * 0.27 : 0;
  if (bracket) {
    slab(f, 'trim', m, zb, L + 0.6, hb, 0.3);
    const n = Math.round(L / bracket);
    for (let i = 0; i <= n; i++) slab(f, 'trim', L * i / n, zb + 0.04, 0.3, hb - 0.04, out - 0.6, 0.3);
  }
  const zc = zb + hb, rest = z + h - zc;
  slab(f, 'trim', m, zc, L + 2 * out - 0.3, rest * 0.55, out - 0.15);
  slab(f, 'trim', m, zc + rest * 0.55, L + 2 * out, rest * 0.45, out);
  lid(f, m, z + h, L + 2 * out + 0.06, out + 0.03);
}

function column(P, y) {
  const r = COL_R, foot = 0.8 * r, capital = 2.4 * r, h = CAP_TOP - BASE;
  P.box('trim', COL_X, y, BASE, 2.5 * r, 2.5 * r, 0.3 * r);
  P.at('trim', attic, COL_X, y, BASE + 0.3 * r, r);
  P.at('wall', shaft, COL_X, y, BASE + foot, [r, r, h - foot - capital]);
  P.at('trim', corinthian, COL_X, y, CAP_TOP - capital, r);
}

/** Двоен стенен фенер: конзола, рамене и бели глобуси. */
export function lantern(f, u, z, o = 0.5) {
  slab(f, 'metal', u, z - 0.7, 0.16, 1.1, 0.12, o);
  slab(f, 'metal', u, z - 0.1, 1.05, 0.08, 0.5, o);
  for (const s of [-0.45, 0.45]) f.shape('sash', globe, u + s, o + 0.45, z + 0.24, [0.19, 0.19, 0.28]);
}

/** Двукрила врата в арка: дървени крила със стъкла, горнище и ветрило в полукръга. */
export function door(f, u, z, w, spring, o) {
  plate(f, 'door', u, z, w, spring - z, o);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) plate(f, 'glass', u + s * w * 0.24, z + 0.3 + k * (spring - z - 0.4) / 4, w * 0.3, (spring - z) / 4 - 0.25, o + 0.03);
  }
  slab(f, 'door', u, spring - 0.12, w, 0.16, 0.12, o);
  const r = w / 2, fan = Array.from({ length: 11 }, (_, i) => [u + r * Math.cos(Math.PI * i / 10), spring + r * Math.sin(Math.PI * i / 10)]);
  polygon(f, 'glass', fan, o);
  for (let k = 1; k < 4; k++) {
    const a = Math.PI * k / 4;
    f.parts.rod('door', [...f.point(u, o + 0.03), spring], [...f.point(u + r * Math.cos(a), o + 0.03), spring + r * Math.sin(a)], 0.03);
  }
}

/** Гранитният цокъл на портика: бучардена зидария с три дълбоки арки, стълбище, фенери и сандъци. */
function plinth(P) {
  const base = P.wall([PX, Y0], [PX, Y1]), L = Y1 - Y0, mid = L / 2, spring = 4.3, w = 2.8, sill = 0.75;
  const doors = [mid - 5, mid, mid + 5].map((u) => ({ u, z: sill, w, h: spring + w / 2 - sill, arch: true, around: 2.3, d: 1.5 }));
  masonry(base, -0.35, L + 0.35, 0.6, BASE - 0.45, doors, { course: 0.52, block: 1.3, rough: true });
  slab(base, 'granite', mid, 0, L + 0.9, 0.6, 0.45);
  slab(base, 'granite', mid, BASE - 0.45, L + 0.9, 0.45, 0.45);
  for (const side of [P.wall([36.4, -25.8], [PX, Y0]), P.wall([40.6, Y1], [36.7, 0])]) {
    const M = side.length, holes = [2.2, 5.6].map((z) => ({ u: M / 2, z, w: 0.8, h: 1.4, d: 0.35, edge: 0.03 }));
    masonry(side, -0.3, M + 0.3, 0.6, BASE - 0.45, holes, { course: 0.52, block: 1.3, rough: true });
    for (const h of holes) glaze(side, h, -0.1);
    slab(side, 'granite', M / 2, 0, M + 0.6, 0.6, 0.45);
    slab(side, 'granite', M / 2, BASE - 0.45, M + 0.9, 0.45, 0.45);
  }
  P.box('granite', 38.65, CY, BASE - 0.1, 4.6, L + 0.8, 0.1); // подът между колоните
  for (const h of doors) {
    door(base, h.u, sill, w, spring, -1.22);
    voussoirs(base, 'rough', h.u, spring, w / 2, 2.25, 0.25, 0.26, 11);
  }
  for (const u of [mid - 7.4, mid - 2.5, mid + 2.5, mid + 7.4]) lantern(base, u, 4.1);
  steps(base, mid, 15.6, 5, sill / 5, 0.38, 0.45);
  for (const s of [-1, 1]) {
    slab(base, 'step', mid + s * 9.6, 0, 3.3, 1.05, 1.5, 0.9);
    slab(base, 'step', mid + s * 9.6, 1.05, 3.5, 0.14, 1.6, 0.85);
    for (let k = 0; k < 7; k++) base.shape('leaf', globe, mid + s * 9.6 - 1.2 + k * 0.4, 1.65, 1.25 + (k % 3) * 0.07, [0.34, 0.45, 0.34]);
  }
}

/** Стената зад колоните: пет оси с четири реда прозорци между пиластри с коринтски капители. */
function loggia(P) {
  const f = P.wall([PORTICO_WALL, Y0], [PORTICO_WALL, Y1]), mid = (Y1 - Y0) / 2, holes = [];
  const rows = [[9.25, 2.55], [13.95, 2.3], [18.35, 2.3], [22.85, 1.85]];
  for (let k = -2; k <= 2; k++) for (const [z, h] of rows) holes.push({ u: mid + k * STEP, z, w: 1.4, h, d: 0.28 });
  openWall(f, 'wall', 0, f.length, BASE, CAP_TOP, holes);
  holes.forEach((h, i) => {
    glaze(f, h, -0.24);
    surround(f, h, { sill: i % 4 > 0 });
    if (i % 4 === 3) return;
    const top = h.z + h.h, w = i % 4 ? 2.1 : 2.9;
    slab(f, 'trim', h.u, top + 0.55, w, 0.2, 0.4);
    lid(f, h.u, top + 0.75, w, 0.42);
    if (i % 4) return;
    for (const s of [-1, 1]) {
      slab(f, 'trim', h.u + s * 1.12, BASE, 0.34, top + 0.1 - BASE, 0.12);
      slab(f, 'trim', h.u + s * 1.12, top + 0.05, 0.3, 0.5, 0.32);
    }
  });
  for (let k = -2.5; k <= 2.5; k++) {
    const u = mid + k * STEP;
    slab(f, 'trim', u, BASE, 1.62, 0.6, 0.62);
    slab(f, 'wall', u, BASE + 0.6, 1.36, CAP_TOP - 1.55 - BASE - 0.6, 0.5);
    f.shape('trim', flatCapital, u, 0.5, CAP_TOP - 1.55, [1.36, 1.36, 1.55 / 1.2]);
  }
}

/** Антаблементът и блокът под кулата с корниз от четирите страни и ъгловите тела. */
function block(P) {
  P.box('wall', (FACE_X + PORTICO_WALL - 0.2) / 2, CY, CAP_TOP, FACE_X - PORTICO_WALL + 0.2, 2 * HALF, CORNICE - CAP_TOP);
  P.box('wall', (PORTICO_WALL + BACK) / 2, CY, ATTIC - 0.3, PORTICO_WALL - BACK, 2 * HALF, CORNICE - ATTIC + 0.3);
  const [front, south, back, north] = around(P, BACK, FACE_X, HALF);
  // Трите ленти на архитрава са само над портика; назад блокът излиза от покривите.
  for (const [z, h, d] of [[CAP_TOP, 0.42, 0.04], [CAP_TOP + 0.42, 0.42, 0.1], [CAP_TOP + 0.84, 0.14, 0.2]]) {
    slab(front, 'trim', HALF, z, 2 * HALF + 2 * d, h, d);
    slab(south, 'trim', 1.8, z, 3.6 + 2 * d, h, d);
    slab(north, 'trim', north.length - 1.8, z, 3.6 + 2 * d, h, d);
  }
  lid(front, HALF, CAP_TOP + 0.98, 2 * HALF + 0.44, 0.22);
  for (const f of [front, south, back, north]) crown(f, 27.95, { out: 1.3, dentil: 0.29, bracket: 1.13, h: CORNICE - 27.95 });

  // Горе: сърцевина до 32,05 м, по-издадени тела в ъглите и три плоски стъпала върху тях.
  const x0 = BACK + 0.35, x1 = FACE_X - 0.1, half = 11.3;
  P.box('wall', (x0 + x1) / 2, CY, CORNICE, x1 - x0 - 0.6, 2 * half - 0.6, SHOULDER - CORNICE);
  P.box('trim', (x0 + x1) / 2, CY, SHOULDER - 0.05, x1 - x0 - 0.4, 2 * half - 0.4, 0.14);
  for (const f of around(P, x0 + 0.3, x1 - 0.3, half - 0.3)) {
    slab(f, 'trim', f.length / 2, SHOULDER - 0.4, f.length + 0.24, 0.35, 0.12);
    lid(f, f.length / 2, SHOULDER + 0.09, f.length + 0.4, 0.2);
  }
  for (const sx of [0, 1]) {
    for (const s of [-1, 1]) {
      const w = sx ? 2.95 : 3.7, d = 5.45, x = sx ? x1 - w / 2 : x0 + w / 2, y = CY + s * (half - d / 2);
      P.box('wall', x, y, CORNICE, w, d, SHOULDER - CORNICE - 0.25);
      P.box('trim', x, y, SHOULDER - 0.25, w + 0.24, d + 0.24, 0.25);
      P.box('roof', x, y, SHOULDER, w + 0.3, d + 0.3, 0.05);
      for (let k = 0; k < 3; k++) {
        P.box('trim', x, y, SHOULDER + 0.05 + k * 0.21, w - 0.1 - k * 0.45, d - 0.1 - k * 0.45, 0.17);
        P.box('flash', x, y, SHOULDER + 0.19 + k * 0.21, w - 0.06 - k * 0.45, d - 0.06 - k * 0.45, 0.03);
        P.box('roof', x, y, SHOULDER + 0.22 + k * 0.21, w - 0.08 - k * 0.45, d - 0.08 - k * 0.45, 0.02);
      }
    }
  }
}

/** Нагънат плат между горен и долен ръб [u, z]: заоблени гънки, които се отварят надолу. */
function drape(f, top, bottom, { folds = 4, depth = 0.2, o = 0.3 } = {}) {
  const n = folds * 6, rows = 4;
  const at = (line, t) => {
    const x = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x)), k = x - i;
    return line[i].map((v, j) => v + (line[i + 1][j] - v) * k);
  };
  f.parts.own('relief', sheet(Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n, v = 1 - r / rows, a = at(top, t), b = at(bottom, t);
    const wave = depth * (0.55 + 0.45 * v) * Math.sqrt(Math.abs(Math.sin((t + 0.06 * Math.sin(5 * t + v)) * folds * Math.PI)));
    return [a[0] + (b[0] - a[0]) * v, o + wave, a[1] + (b[1] - a[1]) * v];
  }))), f.matrix(0, 0, 0));
}

const grain = new THREE.SphereGeometry(1, 5, 4);
/** Връх на пика: шийка и четиристенно острие, сочещо настрани. */
const spear = merge([[cube, size(0.16, 0.16, 0.16)], [new THREE.ConeGeometry(0.12, 0.5, 4).rotateZ(-Math.PI / 2), move(0.3, 0.08, 0.08)]]);

/**
 * Релефът над портика, 7,2 × 3,7 м, по два близки кадъра: щит с изсечен герб, от двете му страни
 * снопове класове с пристегнати дръжки, по три знамена на пики с пискюли и лента отдолу.
 */
function emblem(f, u) {
  const z = 32.6, rod = (a, b, o, r) => f.parts.rod('relief', [...f.point(u + a[0], o), a[1]], [...f.point(u + b[0], o), b[1]], r);
  // Гърбът е плоска плоча: релефът стърчи над стъпалото и се вижда отстрани.
  const half = [[0, 34.25], [0.6, 34.2], [1.2, 33.6], [2.2, 34], [2.3, 33.65], [2.85, 33.65], [2.9, 32.95], [3.45, 32.95], [3.5, 30.5], [0, 30.5]];
  f.panel('relief', [...half.map(([a, b]) => [u + a, b]).reverse(), ...half.slice(1, -1).map(([a, b]) => [u - a, b])], -0.35, 0.6);
  slab(f, 'relief', u, CORNICE, 7.3, 0.9, 0.5);
  slab(f, 'relief', u, CORNICE + 0.9, 2.3, 0.5, 0.75);
  for (const s of [-1, 1]) {
    const at = (list) => list.map(([a, b]) => [u + s * a, b]), order = (list) => (s < 0 ? list.reverse() : list);
    for (const [top, bottom, o, folds] of [
      [[[2.7, 32.95], [3.5, 33.05]], [[2.6, 30.75], [3.1, 30.45], [3.6, 30.5]], 0.25, 3],
      [[[2.1, 33.6], [2.9, 33.78]], [[2.1, 31], [2.9, 31.15]], 0.33, 3],
      [[[1.15, 33.5], [1.75, 33.95], [2.3, 34.1]], [[1.05, 31], [1.7, 31], [2.3, 31.35]], 0.42, 4]]) {
      drape(f, order(at(top)), order(at(bottom)), { o, folds });
      const [a, b] = top.at(-1);
      f.parts.add('relief', spear, f.matrix(u + s * a, o + 0.05, b - 0.14).multiply(size(s, 1, 1)).multiply(spin('Y', -0.12)));
      rod([s * (a - 0.2), b - 0.15], [s * (a - 0.24), b - 1.35], o + 0.24, 0.025);
      slab(f, 'relief', u + s * (a - 0.24), b - 1.7, 0.15, 0.36, 0.14, o + 0.17);
    }
    // Снопът: три реда класове, над тях сламите към върха на щита, отдолу двойна пристяжка.
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 7; i++) {
        const t = i / 6, a = 0.92 + 0.16 * Math.sin(Math.PI * t) + (j - 0.7) * 0.2, b = 32.2 + 1.45 * t - j * 0.08;
        f.parts.add('relief', grain, f.matrix(u + s * a, 0.6 + (j === 1 ? 0.1 : 0.03), b)
          .multiply(spin('Y', s * (i % 2 ? 0.55 : -0.35))).multiply(size(0.1, 0.13, 0.2)));
      }
      rod([s * (0.8 + j * 0.2), 33.5], [s * (0.42 + j * 0.13), 34.32 - j * 0.05], 0.62, 0.1);
      rod([s * (0.83 + j * 0.2), 31.75], [s * (0.68 + j * 0.2), 31.15], 0.62, 0.11);
    }
    for (const [a, b, w] of [[1.04, 31.95, 0.74], [0.98, 31.68, 0.68]]) {
      f.parts.add('relief', cube, f.matrix(u + s * a, 0.62, b).multiply(spin('Y', s * 0.18)).multiply(size(w, 0.4, 0.22)));
    }
  }
  // Щитът е плосък овал с пояс отгоре и отчупен връх.
  const oval = Array.from({ length: 28 }, (_, i) => [u + 0.76 * Math.cos(i * Math.PI / 14), z + 1.22 * Math.sin(i * Math.PI / 14)]);
  f.panel('relief', oval, 0.2, 0.42);
  arcBand(f, 'relief', u, z + 0.5, 0.74, 0.88, 0.2, 0.5, 0.1, Math.PI - 0.1, 10);
  slab(f, 'relief', u, 33.92, 0.92, 0.36, 0.62);
  // Лентата е вдигната в средата, минава пред дръжките и пада към двата края.
  const ribbon = Array.from({ length: 33 }, (_, i) => i / 16 - 1);
  f.parts.own('relief', sheet([0, 0.42].map((dz) => ribbon.map((t) => [u + 2.65 * t, 0.86 + 0.12 * Math.cos(t * 15),
    30.98 - 0.34 * Math.min(1, Math.max(0, Math.abs(t) * 1.7 - 0.35)) + 0.06 * Math.cos(t * 12) + dz]))), f.matrix(0, 0, 0));
}

/** Портикът и блокът; връща функцията, която добавя надписа. */
export function portico(P) {
  plinth(P);
  loggia(P);
  for (let k = 0; k < 6; k++) column(P, CY + (k - 2.5) * STEP);
  block(P);
  const f = P.wall([FACE_X - 0.35, CY - HALF], [FACE_X - 0.35, CY + HALF]);
  emblem(f, HALF);
  const face = P.wall([FACE_X, CY - HALF], [FACE_X, CY + HALF]);
  return (group) => inscription(group, face, 'Н А Р О Д Н О     С Ъ Б Р А Н И Е', HALF, 0.03, 27.3, 18, 1.7, '#4a4136', 'bold 54px Georgia, serif');
}
