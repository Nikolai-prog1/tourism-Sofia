// Общи части за сградите на Ларгото (хотел „Балкан“ и Министерският съвет): гранитна рустика
// с клинчати арки, корниз с модилиони и аркатура, прозорци с пластика, балкони и букви.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=b5f5cdc6';
import { fuse, glaze, sweep, trim, tube } from './facade-parts.js?v=b5f5cdc6';
import { relief } from './facade-ornament.js?v=b5f5cdc6';

const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 6, 4);
export const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
export const RX = (a) => new THREE.Matrix4().makeRotationX(a);
export const RY = (a) => new THREE.Matrix4().makeRotationY(a);
export const RZ = (a) => new THREE.Matrix4().makeRotationZ(a);

/** Повърхнина от четириъгълници [[a, b, c, d], …], точките са обратно на часовника отвън. */
export function skin(quads) {
  const pos = [];
  for (const [a, b, c, d] of quads) pos.push(...a, ...b, ...c, ...(d ? [...a, ...c, ...d] : []));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Лист за дребния релеф: връх нагоре, височина 1, ширина 0,7, с ръб по средата. */
const leaf = (() => {
  const side = [[0, 0], [0.24, 0.14], [0.2, 0.3], [0.35, 0.46], [0.24, 0.72], [0, 1]], quads = [];
  for (let i = 0; i + 1 < side.length; i++) {
    const [a, b] = side[i], [c, d] = side[i + 1];
    quads.push([[0, 0.12, b], [0, 0.12, d], [c, 0, d], [a, 0, b]], [[0, 0.12, b], [-a, 0, b], [-c, 0, d], [0, 0.12, d]]);
  }
  return skin(quads);
})();

// ——— Рустика

/** Бучарден камък: лице 1 × 1 с наклонени страни, издаден до 1 към +y, без гръб. */
const boss = (() => {
  const a = 0.5, x = 0.465, z = 0.41;
  return skin([[[-x, 1, -z], [-x, 1, z], [x, 1, z], [x, 1, -z]], [[-a, 0, -a], [-x, 1, -z], [x, 1, -z], [a, 0, -a]], [[a, 0, a], [x, 1, z], [-x, 1, z], [-a, 0, a]],
    [[-a, 0, a], [-x, 1, z], [-x, 1, -z], [-a, 0, -a]], [[a, 0, -a], [x, 1, -z], [x, 1, z], [a, 0, a]]]);
})();
const noise = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/**
 * Каменни редове по стената от z0 до z1. holes: { u, half, spring } е арка с външен радиус half,
 * { u, half, z0, z1 } е правоъгълна дупка. Блоковете се подрязват до дупките; stones са формите им.
 */
export function rustic(f, mat, z0, z1, holes = [], { course = 0.56, block = 1.3, out = 0.13, o = 0, from = 0, to = f.length, stones = [boss] } = {}) {
  const rows = Math.max(1, Math.round((z1 - z0) / course)), h = (z1 - z0) / rows;
  for (let r = 0; r < rows; r++) {
    const z = z0 + h * (r + 0.5), low = z - h / 2, cuts = [];
    for (const q of holes) {
      if (q.z1 !== undefined) { if (low < q.z1 - 0.05 && low + h > q.z0 + 0.05) cuts.push([q.u - q.half, q.u + q.half]); continue; }
      const dz = low - q.spring;
      if (dz >= q.half) continue;
      const w = dz <= 0 ? q.half : Math.sqrt(q.half ** 2 - dz * dz);
      cuts.push([q.u - w, q.u + w]);
    }
    cuts.sort((a, b) => a[0] - b[0]);
    let at = from;
    for (const [a, b] of [...cuts, [to, to]]) {
      const L = a - at;
      if (L > 0.12) {
        const n = Math.max(1, Math.round(L / block)), shift = r % 2 && n > 1 ? 0.5 : 0;
        const stops = [0, ...Array.from({ length: n - (shift ? 0 : 1) }, (_, i) => (i + 1 - shift) / n), 1];
        for (let i = 0; i + 1 < stops.length; i++) {
          const w = (stops[i + 1] - stops[i]) * L - 0.025, u = at + L * (stops[i] + stops[i + 1]) / 2;
          f.shape(mat, stones[Math.floor(noise(u * 1.7, z) * stones.length)], u, o, z, [w, out * (0.75 + 0.5 * noise(u + r, f.origin[0])), h - 0.025]);
        }
      }
      at = Math.max(at, b);
    }
  }
}

/** Бучардени клинове около арка от радиус r до R; key издава ключовия камък, rough ги прави грубо цепени. */
export function wedges(f, mat, u, spring, r, R, n, { o = 0, out = 0.15, key = 0, rough = false } = {}) {
  for (let i = 0; i < n; i++) {
    const g = 0.012, a = (i * Math.PI) / n + g, b = ((i + 1) * Math.PI) / n - g, top = key && i === (n - 1) / 2 ? R + key : R;
    const p = (q, t) => [q * Math.cos(t), q * Math.sin(t)], e = 0.045, d = out * (top > R ? 1.35 : 0.8 + 0.4 * noise(i, u));
    const lo = [p(r, a), p(top, a), p(top, b), p(r, b)], da = e / ((r + R) / 2);
    const hi = [p(r + e, a + da), p(top - e, a + da), p(top - e, b - da), p(r + e, b - da)];
    const at = ([x, z], y) => [x, y, z], rim = hi.map((_, k) => (rough ? d * (0.65 + 0.45 * noise(i * 4 + k, u + 1)) : d)), quads = [];
    if (rough) { const m = p((r + R) / 2 + 0.2 * (noise(i, 3) - 0.5), (a + b) / 2); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quads.push([at(hi[k], rim[k]), at(m, d * 1.12), at(hi[j], rim[j])]); } } else quads.push([at(hi[0], d), at(hi[3], d), at(hi[2], d), at(hi[1], d)]);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quads.push([at(lo[k], 0), at(hi[k], rim[k]), at(hi[j], rim[j]), at(lo[j], 0)]); }
    f.parts.own(mat, skin(quads), f.matrix(u, o, spring));
  }
}

/** Полуцилиндричен свод навътре: радиус r от o0 до o1 (o0 > o1) над петата z. */
export function vault(f, mat, u, z, r, o0, o1, n = 14) {
  const p = (i, o) => [r * Math.cos((i * Math.PI) / n), o, r * Math.sin((i * Math.PI) / n)];
  f.parts.own(mat, skin(Array.from({ length: n }, (_, i) => [p(i, o0), p(i, o1), p(i + 1, o1), p(i + 1, o0)])), f.matrix(u, 0, z));
}

// ——— Корнизи

/** Модилион с волута под плочата: ширина 1, дълбочина 1, височина 1 (горният край е нулата). */
const modillion = fuse([[cube, M(0, 0.5, -0.12).multiply(S(1.16, 1.04, 0.2))], [cube, M(0, 0.44, -0.4).multiply(S(0.86, 0.88, 0.4))],
  [new THREE.CylinderGeometry(0.3, 0.3, 0.92, 8).rotateZ(Math.PI / 2), M(0, 0.62, -0.52)], [new THREE.CylinderGeometry(0.42, 0.42, 0.92, 8).rotateZ(Math.PI / 2), M(0, 0.2, -0.62)]]);
/** Едно поле от аркатурата: ширина 1, височина 1, с капка в средата. */
const corbel = (() => {
  const arc = Array.from({ length: 7 }, (_, i) => [0.31 * Math.cos((i * Math.PI) / 6), 0.55 + 0.31 * Math.sin((i * Math.PI) / 6)]);
  return fuse([[relief([[-0.5, 1], [-0.5, 0.2], [-0.42, 0.08], [-0.31, 0.08], ...arc.reverse(), [0.31, 0.08], [0.42, 0.08], [0.5, 0.2], [0.5, 1]], 0.42)], [cube, M(0, 0.1, 0.42).multiply(S(0.26, 0.2, 0.4))]]);
})();
export function rowOf(f, mat, geometry, z, step, scale, { from = 0, to = f.length, o = 0 } = {}) {
  const n = Math.max(1, Math.round((to - from) / step)), s = (to - from) / n;
  for (let i = 0; i < n; i++) f.shape(mat, geometry, from + s * (i + 0.5), o, z, scale);
}
/** Подпорите на корниза по една стена: модилиони и под тях аркатура. top е горният му край. */
export function brackets(f, mat, top, { from = 0, to = f.length, step = 0.8, o = 0, arcade = true } = {}) {
  rowOf(f, mat, modillion, top - 0.74, step, [0.34, 0.62, 0.42], { from, to, o: o + 0.26 });
  if (arcade) rowOf(f, mat, corbel, top - 2.02, step / 2, [step / 2, 0.55, 0.5], { from: from + 0.05, to: to - 0.05, o });
}
/** Профилът на корниза: soffit са поясът, гърбът и подът зад модилионите, crown – плочата и улукът. */
export const soffit = (top) => [[0, top - 1.52], [0.25, top - 1.52], [0.3, top - 1.42], [0.26, top - 1.36], [0.26, top - 0.86], [0.36, top - 0.78], [0.36, top - 0.72], [0.98, top - 0.72]];
export const crown = (top) => [[0.98, top - 0.72], [0.98, top - 0.44], [1.03, top - 0.4], [1.08, top - 0.22], [1.14, top - 0.08], [1.14, top], [0, top + 0.06]];
export function cornice(P, path, top, options) { sweep(P, 'ornament', path, soffit(top), options); sweep(P, 'trim', path, crown(top), options); }

/** Същият корниз над еркер: плавно издигнат с rise между u − half и u + half. Връща линията му. */
export function archEaves(f, u, half, top, rise, o, n = 26) {
  const height = (x) => rise * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(x) / half) ** 1.3));
  const frame = (x) => { const e = 0.001, d = (height(x + e) - height(x - e)) / (2 * e), L = Math.hypot(1, d); return [-d / L, 1 / L]; };
  const xs = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n);
  const at = (x, [q, z]) => { const [a, b] = frame(x); return [x + a * z, q + o, height(x) + b * z]; };
  for (const [mat, profile] of [['ornament', soffit(0)], ['trim', crown(0)]]) {
    const quads = [];
    for (let i = 0; i < n; i++) for (let k = 0; k + 1 < profile.length; k++) quads.push([at(xs[i], profile[k]), at(xs[i], profile[k + 1]), at(xs[i + 1], profile[k + 1]), at(xs[i + 1], profile[k])]);
    f.parts.own(mat, skin(quads), f.matrix(u, 0, top));
  }
  for (let i = 0; i < 6; i++) {
    const x = half * (-1 + (2 * i + 1) / 6), [a, b] = frame(x), [px, , pz] = at(x, [0, -0.74]);
    f.parts.add('trim', modillion, f.matrix(u + px, o + 0.26, top + pz).multiply(RY(Math.atan2(a, b))).multiply(S(0.34, 0.62, 0.42)));
  }
  return xs.map((x) => [u + x, top + height(x)]);
}

// ——— Пластика

const scroll = (s, x, z, r, turns = 1.6) => tube(Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = Math.PI * (0.5 + s * 0.5) + s * t * turns * 2 * Math.PI, q = r * (1 - 0.78 * t); return [x + q * Math.cos(a), 0.05, z + q * Math.sin(a), 0.035 * (1.2 - 0.6 * t)]; }), 3);
/** Орнамент с розета, завитъци и листа: ширина 2, височина 0,7, нулата е средата. */
export const scrolls = fuse([[ball, M(0, 0.05, 0).multiply(S(0.2, 0.09, 0.2))], ...Array.from({ length: 6 }, (_, k) => [ball, M(0.17 * Math.cos(k * Math.PI / 3), 0.05, 0.17 * Math.sin(k * Math.PI / 3)).multiply(S(0.08, 0.07, 0.08))]),
  ...[-1, 1].flatMap((s) => [[scroll(s, s * 0.42, 0.04, 0.2)], [scroll(-s, s * 0.72, -0.06, 0.15)], [leaf, M(s * 0.24, 0.02, -0.02).multiply(RY(s * 1.9)).multiply(S(0.4, 1, 0.45))],
    [leaf, M(s * 0.55, 0.02, 0).multiply(RY(s * 1.35)).multiply(S(0.42, 1, 0.5))], [leaf, M(s * 0.42, 0.02, -0.1).multiply(RY(s * 2.2)).multiply(S(0.3, 1, 0.32))]])]);
/** Медальон с розетка и две висящи перли: радиус 1. */
export const rosette = fuse([[lathe([[1, 0], [1, 0.14], [0.82, 0.2], [0.72, 0.1], [0.001, 0.1]], 16).rotateX(-Math.PI / 2)], [ball, M(0, 0.16, 0).multiply(S(0.26, 0.16, 0.26))],
  ...Array.from({ length: 8 }, (_, k) => [ball, M(0.46 * Math.cos(k * Math.PI / 4), 0.14, 0.46 * Math.sin(k * Math.PI / 4)).multiply(S(0.17, 0.1, 0.17))])]);
/** Конзола с двойна волута: ширина 1, дълбочина 1 горе, височина 2 (горният край е нулата). */
export const console2 = (() => {
  const side = [[0, 0], [1, 0], [1.05, -0.12], [0.98, -0.5], [0.72, -0.72], [0.5, -0.9], [0.42, -1.3], [0.52, -1.6], [0.44, -1.86], [0.2, -1.98], [0, -2]];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([y, z]) => new THREE.Vector2(y, z))), { depth: 0.8, bevelEnabled: false })
    .applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.4, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  const drum = (r, y, z) => [new THREE.CylinderGeometry(r, r, 1, 14).rotateZ(Math.PI / 2), M(0, y, z)];
  const eye = (r, y, z) => [new THREE.CylinderGeometry(r * 0.55, r * 0.55, 1.1, 10).rotateZ(Math.PI / 2), M(0, y, z)];
  return fuse([[g], drum(0.36, 0.7, -0.38), eye(0.36, 0.7, -0.38), drum(0.22, 0.32, -1.66), eye(0.22, 0.32, -1.66), [cube, M(0, 0.52, 0.06).multiply(S(1.2, 1.12, 0.14))]]);
})();
/** Композитен капител за горен радиус 1: астрагал, два реда листа, волути и абак. Височина 1,25. */
export const composite = (() => {
  const p = [[lathe([[1, 0], [1.08, 0.03], [1.08, 0.1], [0.98, 0.13], [0.98, 0.5], [1.1, 0.8], [1.24, 0.96], [1.05, 1.0]], 18)], [cube, M(0, 0, 1.08).multiply(S(2.7, 2.7, 0.14))], [cube, M(0, 0, 1.19).multiply(S(2.9, 2.9, 0.12))]];
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    p.push([leaf, RZ(a).multiply(M(0, 0.96, 0.13)).multiply(RX(-0.16)).multiply(S(0.74, 2, 0.6))]);
    if (k % 2) p.push([new THREE.CylinderGeometry(0.27, 0.27, 0.2, 10), RZ(a).multiply(M(0, 1.38, 0.86)).multiply(RZ(Math.PI / 2))], [ball, RZ(a).multiply(M(0, 1.5, 0.86)).multiply(S(0.2, 0.12, 0.12))]);
    else p.push([ball, RZ(a).multiply(M(0, 1.3, 1.02)).multiply(S(0.22, 0.14, 0.2))]);
  }
  return fuse(p);
})();
/** Плосък капител за пиластър: ширина 1 (тялото), височина 0,55, издаден 0,2. */
export const flatCapital = (() => {
  const p = [[cube, M(0, 0.05, 0.03).multiply(S(1.06, 0.1, 0.05))], [cube, M(0, 0.04, 0.24).multiply(S(0.96, 0.08, 0.42))], [cube, M(0, 0.11, 0.47).multiply(S(1.2, 0.22, 0.06))], [cube, M(0, 0.13, 0.525).multiply(S(1.28, 0.26, 0.05))]];
  for (const x of [-0.36, -0.12, 0.12, 0.36]) p.push([leaf, M(x, 0.07, 0.06).multiply(S(0.3, 1, 0.26))]);
  for (const s of [-1, 1]) p.push([new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12), M(s * 0.46, 0.15, 0.36)], [ball, M(s * 0.46, 0.23, 0.36).multiply(S(0.05, 0.03, 0.05))]);
  p.push([ball, M(0, 0.15, 0.4).multiply(S(0.09, 0.06, 0.07))]);
  return fuse(p);
})();

/** Ажурен парапет с розетки: панел w × h от z с кръгли отвори. */
export function pierced9(f, mat, u, z, w, h, o, d = 0.12) {
  const holes = [], nx = Math.max(2, Math.round(w / 0.2)), sx = (w - 0.1) / nx, sz = (h - 0.08) / 3;
  for (let i = 0; i < nx; i++) for (let k = 0; k < 3; k++) {
    const x = u - w / 2 + 0.05 + sx * (i + 0.5), y = z + 0.04 + sz * (k + 0.5), a = 0.36 * sx, b = 0.36 * sz;
    holes.push([[x - a, y], [x, y + b], [x + a, y], [x, y - b]]);
  }
  f.panel(mat, [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]], o, d, 0, holes);
}

/** Балкон с каменен парапет: плоча на z, ширина w, издаден out. solid слага релеф вместо ажур. */
export function balcony(f, u, z, w, { out = 0.72, h = 0.86, mat = 'trim', carve = 'ornament', solid = false, plants = null } = {}) {
  f.box(mat, u, out / 2 + 0.05, z, w + 0.3, out + 0.14, 0.1); f.box(mat, u, out / 2 + 0.02, z - 0.11, w + 0.16, out + 0.04, 0.12); f.box(mat, u, out / 2, z - 0.24, w, out - 0.06, 0.13);
  for (const s of [-1, 1]) {
    f.box(mat, u + s * (w / 2 - 0.08), out - 0.1, z + 0.1, 0.17, 0.22, h - 0.1);
    f.box(mat, u + s * (w / 2 - 0.05), out / 2 - 0.05, z + 0.1, 0.1, out - 0.1, h - 0.12);
    f.box(carve, u + s * (w / 2 - 0.2), 0.24, z - 0.52, 0.22, 0.46, 0.3); f.box(carve, u + s * (w / 2 - 0.2), 0.14, z - 0.72, 0.18, 0.26, 0.2);
  }
  f.box(carve, u, 0.26, z - 0.5, 0.34, 0.5, 0.28);
  f.box(mat, u, out - 0.1, z + 0.1, w - 0.3, 0.2, 0.1);
  if (solid) { f.box(mat, u, out - 0.12, z + 0.2, w - 0.3, 0.1, h - 0.36); f.shape(carve, scrolls, u, out - 0.07, z + 0.1 + h * 0.46, [w * 0.44, 1.1, 0.72]); }
  else pierced9(f, carve, u, z + 0.2, w - 0.34, h - 0.36, out - 0.16);
  f.box(mat, u, out - 0.1, z + h - 0.16, w + 0.06, 0.28, 0.06); f.box(mat, u, out - 0.1, z + h - 0.1, w + 0.14, 0.34, 0.1);
  for (const s of [-1, 1]) f.box(mat, u + s * (w / 2 - 0.05), out / 2 - 0.05, z + h - 0.12, 0.2, out - 0.1, 0.12);
  if (plants) { f.box('sign', u, out + 0.02, z + h, w - 0.1, 0.2, 0.17); f.box(plants, u, out + 0.02, z + h + 0.16, w - 0.2, 0.2, 0.12); }
}

/** Прозорец на средните етажи: дограма, тънка козирка и перваз. */
export function plainWindow(f, op, { frame = 'frame', carve = 'ornament', hood = true, glassAt = -0.3 } = {}) {
  glaze(f, op, { o: glassAt, frame, rows: [], t: 0.085, blind: 'white', chance: 0.22 });
  if (hood) { f.box(carve, op.u, 0.06, op.z + op.h + 0.02, op.w + 0.18, 0.12, 0.07); f.box(carve, op.u, 0.1, op.z + op.h + 0.09, op.w + 0.26, 0.2, 0.06); }
  f.box(carve, op.u, 0.1, op.z - 0.12, op.w + 0.42, 0.24, 0.12); f.box(carve, op.u, 0.06, op.z - 0.2, op.w + 0.26, 0.13, 0.08);
}

/** Прозорец на първия етаж: каменно обрамчване с релеф горе и под перваза. */
export function carvedWindow(f, op, { head = 0.62, foot = 0.66, frame = 'frame', carve = 'ornament', apron = true } = {}) {
  const { u, z, w, h } = op, W = w + 0.52, top = z + h;
  glaze(f, op, { o: -0.28, frame, rows: [0.73], t: 0.085, blind: 'white', chance: 0.18 });
  trim(f, carve, op, 0, 0.13, 0, 0.09, 0); trim(f, carve, op, 0.13, 0.26, 0, 0.05, 0);
  f.box(carve, u, 0.03, top + 0.26, W, 0.06, head - 0.3); f.shape(carve, scrolls, u, 0.05, top + 0.13 + head * 0.42, [w * 0.42, 0.9, 0.42]);
  f.box(carve, u, 0.09, top + head, W + 0.1, 0.18, 0.08); f.box(carve, u, 0.13, top + head + 0.08, W + 0.2, 0.26, 0.06);
  f.box(carve, u, 0.12, z - 0.12, W + 0.14, 0.26, 0.12);
  if (!apron) return;
  f.box(carve, u, 0.03, z - foot, W, 0.07, foot - 0.12); trim(f, carve, { u, z: z - foot + 0.08, w: W - 0.2, h: foot - 0.3 }, 0, 0.07, 0.06, 0.04);
  f.shape(carve, scrolls, u, 0.05, z - foot + 0.08 + (foot - 0.3) / 2, [w * 0.42, 0.8, 0.36]);
}

/** Чупен фронтон с релеф над прозорец; z е горният край на отвора. */
export function crownHood(f, u, z, w, { carve = 'ornament', h = 0.95 } = {}) {
  const W = w + 0.5;
  trim(f, carve, { u, z: z - 2, w, h: 2 }, 0, 0.12, 0, 0.1, 0);
  f.box(carve, u, 0.05, z + 0.12, W, 0.1, h - 0.3); f.shape(carve, scrolls, u, 0.09, z + 0.1 + h * 0.42, [w * 0.44, 1.2, 0.66]);
  const line = [[-W / 2 - 0.34, h - 0.26], [-W / 2 - 0.02, h - 0.26], [-W / 2 + 0.12, h - 0.04], [W / 2 - 0.12, h - 0.04], [W / 2 + 0.02, h - 0.26], [W / 2 + 0.34, h - 0.26]];
  for (const [t, d, up] of [[0.1, 0.24, 0], [0.09, 0.36, 0.1]]) f.panel(carve, [...line.map(([x, y]) => [u + x, z + y + up]), ...line.slice().reverse().map(([x, y]) => [u + x, z + y + up + t])], 0, d);
  for (const s of [-1, 1]) f.shape(carve, console2, u + s * (W / 2 + 0.1), 0, z + h - 0.28, [0.17, 0.2, 0.34]);
}

/** Прозорец на последния етаж с дъговиден гребен и три прореза под перваза. */
export function shellHood(f, op, { mat = 'trim', carve = 'ornament', drops = true } = {}) {
  const { u, z, w, h } = op, top = z + h, W = w / 2 + 0.2, r = w * 0.4;
  const line = [[-W, 0.12], [-r - 0.06, 0.12], ...Array.from({ length: 11 }, (_, i) => [-r * Math.cos((i * Math.PI) / 10), 0.16 + r * 0.92 * Math.sin((i * Math.PI) / 10)]), [r + 0.06, 0.12], [W, 0.12]];
  f.panel(mat, [...line.map(([x, y]) => [u + x, top + y]).reverse(), ...line.map(([x, y]) => [u + x * 1.05, top + y + 0.09])], 0, 0.1);
  f.shape(carve, scrolls, u, 0.01, top + 0.2 + r * 0.32, [w * 0.3, 0.9, 0.44]);
  trim(f, mat, op, 0, 0.13, 0, 0.05, 0);
  f.box(carve, u, 0.1, z - 0.11, w + 0.46, 0.24, 0.11);
  if (!drops) return;
  f.box(mat, u, 0.04, z - 0.5, w + 0.3, 0.08, 0.07);
  for (const x of [-0.24, 0, 0.24]) { f.box('dark', u + x, 0.012, z - 0.8, 0.13, 0.024, 0.34); f.sphere(mat, u + x, 0.04, z - 0.72, 0.05); }
}

/** Желязно балконче пред френски прозорец. */
export function railing(f, u, o, z, w, d, h, { mat = 'iron', step = 0.13 } = {}) {
  for (const q of [0.04, h - 0.03]) { f.box(mat, u, o + d, z + q, w, 0.035, 0.035); for (const s of [-1, 1]) f.box(mat, u + s * w / 2, o + d / 2, z + q, 0.035, d, 0.035); }
  f.box(mat, u, o + d, z + h * 0.72, w, 0.025, 0.025);
  for (const x of spread(-w / 2, w / 2, Math.round(w / step) + 1)) f.box(mat, u + x, o + d, z, 0.022, 0.022, h);
  for (const s of [-1, 1]) for (const y of spread(0.1, d - 0.1, Math.max(2, Math.round(d / step)))) f.box(mat, u + s * w / 2, o + y, z, 0.022, 0.022, h);
}

// ——— Букви от прави отсечки: ширина и точки спрямо височина 1

const arc = (cx, cy, rx, ry, a, b, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + ((b - a) * i) / n) * Math.PI; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const glyphs = {
  О: [0.82, arc(0.41, 0.5, 0.36, 0.44, 0, 2, 14)], С: [0.76, arc(0.42, 0.5, 0.36, 0.44, 0.27, 1.73, 11)],
  И: [0.72, [[0.07, 1], [0.07, 0]], [[0.65, 1], [0.65, 0]], [[0.07, 0.08], [0.65, 0.92]]], N: [0.72, [[0.07, 0], [0.07, 1]], [[0.65, 0], [0.65, 1]], [[0.07, 0.92], [0.65, 0.08]]],
  Ф: [0.9, [[0.45, 0], [0.45, 1]], arc(0.45, 0.53, 0.37, 0.28, 0, 2, 14)], Я: [0.66, [[0.58, 0], [0.58, 1]], [[0.58, 0.94], [0.3, 0.94], ...arc(0.3, 0.72, 0.23, 0.22, 0.5, 1.5, 6), [0.58, 0.5]], [[0.36, 0.5], [0.06, 0]]],
  Х: [0.72, [[0.05, 0], [0.67, 1]], [[0.05, 1], [0.67, 0]]], Т: [0.66, [[0.33, 0], [0.33, 1]], [[0, 0.94], [0.66, 0.94]]], Е: [0.6, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.56, 0.94]], [[0.07, 0.52], [0.5, 0.52]], [[0.07, 0.06], [0.56, 0.06]]],
  Л: [0.72, [[0.03, 0], [0.36, 0.98]], [[0.36, 0.98], [0.69, 0]]], Б: [0.64, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.54, 0.94]], [[0.07, 0.56], [0.34, 0.56], ...arc(0.34, 0.31, 0.24, 0.25, 0.5, -0.5, 6), [0.07, 0.06]]],
  А: [0.76, [[0.03, 0], [0.38, 0.98]], [[0.38, 0.98], [0.73, 0]], [[0.18, 0.32], [0.58, 0.32]]], К: [0.66, [[0.07, 0], [0.07, 1]], [[0.07, 0.45], [0.6, 1]], [[0.24, 0.6], [0.63, 0]]], Н: [0.72, [[0.07, 0], [0.07, 1]], [[0.65, 0], [0.65, 1]], [[0.07, 0.52], [0.65, 0.52]]],
  S: [0.64, [...arc(0.32, 0.73, 0.24, 0.22, 0.2, 1.5, 8), ...arc(0.32, 0.28, 0.25, 0.23, 0.5, -0.82, 8)]], F: [0.58, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.56, 0.94]], [[0.07, 0.52], [0.48, 0.52]]], I: [0.2, [[0.1, 0], [0.1, 1]]],
  B: [0.66, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.34, 0.94], ...arc(0.34, 0.75, 0.2, 0.19, 0.5, -0.5, 5), [0.07, 0.56]], [[0.34, 0.56], ...arc(0.36, 0.31, 0.24, 0.25, 0.5, -0.5, 6), [0.07, 0.06]]], L: [0.56, [[0.07, 1], [0.07, 0]], [[0.07, 0.06], [0.54, 0.06]]],
  V: [0.72, [[0.03, 1], [0.36, 0.02]], [[0.36, 0.02], [0.69, 1]]], R: [0.66, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.34, 0.94], ...arc(0.34, 0.73, 0.22, 0.21, 0.5, -0.5, 6), [0.07, 0.52]], [[0.34, 0.52], [0.62, 0]]],
  М: [0.86, [[0.06, 0], [0.12, 1]], [[0.12, 1], [0.43, 0.2]], [[0.43, 0.2], [0.74, 1]], [[0.74, 1], [0.8, 0]]], Р: [0.62, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.34, 0.94], ...arc(0.34, 0.71, 0.22, 0.23, 0.5, -0.5, 6), [0.07, 0.48]]],
  П: [0.72, [[0.07, 0], [0.07, 1]], [[0.65, 0], [0.65, 1]], [[0.07, 0.94], [0.65, 0.94]]], У: [0.68, [[0.03, 1], [0.35, 0.36]], [[0.65, 1], [0.3, 0.06], [0.08, 0.06]]], Г: [0.56, [[0.07, 0], [0.07, 1]], [[0.07, 0.94], [0.54, 0.94]]],
  В: null, ' ': [0.42],
};
Object.assign(glyphs, { O: glyphs.О, C: glyphs.С, T: glyphs.Т, E: glyphs.Е, A: glyphs.А, K: glyphs.К, H: glyphs.Н, В: glyphs.B, Ъ: [0.7, [[0.2, 1], [0.2, 0]], [[0, 0.94], [0.2, 0.94]], [[0.2, 0.56], [0.42, 0.56], ...arc(0.42, 0.31, 0.22, 0.25, 0.5, -0.5, 6), [0.2, 0.06]]] });

/** Обемен надпис по стената: средата е на u, долният ръб на z, височина h, дебелина d. */
export function letters(f, mat, text, u, o, z, h, { weight = 0.15, d = 0.12, gap = 0.17, width = null } = {}) {
  const natural = [...text].reduce((s, c) => s + glyphs[c][0] + gap, -gap) * h, k = width ? width / natural : 1;
  let x = u - (natural * k) / 2;
  for (const c of text) {
    const [w, ...lines] = glyphs[c];
    for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = (bx - ax) * h * k, dz = (bz - az) * h, L = Math.hypot(dx, dz);
      f.parts.add(mat, cube, f.matrix(x + ((ax + bx) / 2) * h * k, o + d / 2, z + ((az + bz) / 2) * h).multiply(RY(-Math.atan2(dz, dx))).multiply(S(L + weight * h * 0.35, d, weight * h)));
    }
    x += (w + gap) * h * k;
  }
}

/** Капандура по скат a→b (долу), d (горе вляво): s и t са дял по стряхата и по наклона. */
export function rooflight(P, a, b, d, s, t, w, h, { mat = 'glass', frame = 'zinc' } = {}) {
  const A = new THREE.Vector3(...a), x = new THREE.Vector3(...b).sub(A), L = x.length(); x.normalize();
  const n = x.clone().cross(new THREE.Vector3(...d).sub(A)).normalize(), y = n.clone().cross(x), rise = new THREE.Vector3(...d).sub(A).dot(y);
  const m = new THREE.Matrix4().makeBasis(x, y, n).setPosition(A.addScaledVector(x, s * L).addScaledVector(y, t * rise));
  P.add(frame, cube, m.clone().multiply(M(0, 0, 0.08)).multiply(S(w + 0.16, h + 0.16, 0.16))); P.add(mat, cube, m.clone().multiply(M(0, 0, 0.17)).multiply(S(w, h, 0.03)));
}
