// Леките части на Министерския съвет: стени, рамки и дограма само с лицата, които се виждат,
// бучарденият гранит, капителите и релефите. Релефът във фронтона и ключовият камък са
// височинни полета по снимка: фигурите се сливат в камъка, вместо да са отделни тела върху него.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=62aba3a5';
import { fuse, tube } from './facade-parts.js?v=62aba3a5';
import { relief } from './facade-ornament.js?v=62aba3a5';
import { M, RX, RY, RZ, S, skin } from './largo-parts.js?v=62aba3a5';

const PI = Math.PI, cube = new THREE.BoxGeometry(1, 1, 1), nut = new THREE.OctahedronGeometry(1);
const noise = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

// ——— Стени, рамки и дограма

/** Равни четириъгълници [a, b, c, d] и триъгълници, обратно на часовника отвън; общи върхове само в лицето. */
function sheet(quads) {
  const pos = [], normal = [], index = [], n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const q of quads) {
    const at = pos.length / 3, [a, b, c] = q;
    n.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(e.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    for (const p of q) { pos.push(...p); normal.push(n.x, n.y, n.z); }
    index.push(at, at + 1, at + 2); if (q.length > 3) index.push(at, at + 2, at + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index);
  return g;
}
const own = (f, mat, quads) => f.parts.own(mat, sheet(quads), f.matrix(0, 0, 0));
/** Лицата на кутия 1 × 1 × 1 без гърба; keep изброява кои: предно, ляво, дясно, горно, долно. */
const faces = (keep) => sheet(Object.entries({
  f: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]], l: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]],
  r: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]], t: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]],
  b: [[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5]] }).filter(([k]) => keep.includes(k)).map(([, q]) => q));
const shell = faces('flrtb'), tooth = faces('flrb'), rib = faces('flr');
/** Изправен фалц: ширина по x, дължина по y, височина по z; без края и без долната страна. */
export const seamFin = faces('lrt');
/** Като f.box, но без гърба, който е в стената. */
export const plate = (f, mat, u, o, z, w, d, h) => f.shape(mat, shell, u, o, z + h / 2, [w, d, h]);
/** Плоско лице на отстъп o. */
export const pane = (f, mat, u, o, z, w, h) => own(f, mat, [[[u - w / 2, o, z], [u - w / 2, o, z + h], [u + w / 2, o, z + h], [u + w / 2, o, z]]]);

/** Контур на отвор обратно на часовника; широките дъги са на 24 части, тесните на 12. */
function outline({ u, z, w, h, top }, grow = 0, foot = grow) {
  const half = w / 2 + grow, a = [u - half, z - foot], b = [u + half, z - foot], spring = z + h - w / 2;
  return top === 'arch' ? [a, b, ...spread(0, PI, w > 2 ? 25 : 13).map((t) => [u + half * Math.cos(t), spring + half * Math.sin(t)])] : [a, b, [u + half, z + h + grow], [u - half, z + h + grow]];
}
/** Лице с дупки на отстъп o. */
function face(points, holes, o) {
  const all = [points, ...holes].flat(), v = (list) => list.map(([a, b]) => new THREE.Vector2(a, b));
  return THREE.ShapeUtils.triangulateShape(v(points), holes.map(v)).map((t) => {
    const [a, b, c] = t.map((i) => all[i]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    return (turn > 0 ? [a, c, b] : [a, b, c]).map(([x, z]) => [x, o, z]);
  });
}
const inside = (line, o0, o1) => line.map(([x, z], i) => { const [p, q] = line[(i + 1) % line.length]; return [[x, o0, z], [p, o0, q], [p, o1, q], [x, o1, z]]; });
/** Стена с отвори: лице и страниците на отворите. */
export function pierced(f, mat, z0, z1, ops = [], { from = 0, to = f.length, depth = 0.34, o = 0 } = {}) {
  const holes = ops.map((op) => outline(op));
  own(f, mat, [...face([[from, z0], [to, z0], [to, z1], [from, z1]], holes.map((h) => h.slice().reverse()), o), ...holes.flatMap((h) => inside(h, o - depth, o))]);
}
/** Рамка около отвор между разширения a и b; foot = 0 я оставя без долна страна. */
export function trim(f, mat, op, a, b, o, depth, foot) {
  const open = foot === 0, turn = (l) => (open ? [...l.slice(1), l[0]] : l), out = turn(outline(op, b, open ? 0 : foot ?? b)), inn = turn(outline(op, a, open ? 0 : Math.min(a, foot ?? a)));
  const n = out.length, y = o + depth, p = ([x, z], q) => [x, q, z], quads = [];
  for (let i = 0; i < (open ? n - 1 : n); i++) {
    const j = (i + 1) % n;
    quads.push([p(out[i], y), p(inn[i], y), p(inn[j], y), p(out[j], y)], [p(out[i], o), p(out[i], y), p(out[j], y), p(out[j], o)], [p(inn[i], o), p(inn[j], o), p(inn[j], y), p(inn[i], y)]);
  }
  own(f, mat, quads);
}
/** Дограма: стъкло, каса, делби и щори, както glaze от facade-parts.js, но само с видимите лица. */
export function glaze(f, op, { o = -0.24, glass = 'glass', frame = 'frame', cols = 2, rows = [0.7], t = 0.075, blind = null, chance = 0.4 } = {}) {
  const { u, z, w, h, top } = op, side = top === 'arch' ? h - w / 2 : h, out = outline(op), inn = outline(op, -t), y = o + 0.07, n = out.length;
  if (top === 'arch') own(f, glass, face(out, [], o)); else pane(f, glass, u, o, z, w, h);
  const p = ([x, b], q) => [x, q, b], quads = out.map((a, i) => { const j = (i + 1) % n; return [p(a, y), p(inn[i], y), p(inn[j], y), p(out[j], y)]; });
  own(f, frame, [...quads, ...inside(inn, o, y)]);
  for (let i = 1; i < cols; i++) {
    const x = u - w / 2 + (w * i) / cols, dx = (x - u) / (w / 2), high = top === 'arch' ? side + (w / 2) * Math.sqrt(1 - dx * dx) : h;
    f.shape(frame, rib, x, o + 0.035, z + high / 2, [t * 1.15, 0.075, high - 1.6 * t]);
  }
  for (const r of rows) plate(f, frame, u, o + 0.03, z + h * r - t / 2, w - t, 0.07, t * 1.1);
  const q = noise(u + z * 3.1, f.origin[0] * 0.7 + f.origin[1]);
  if (blind && q < chance) { const drop = (0.3 + 0.7 * q / chance) * (side - 2 * t); pane(f, blind, u, o + 0.012, z + side - t - drop, w - 2 * t, drop); }
}

// ——— Пластика по фасадата

/** Лист: връх нагоре, височина 1, ширина 0,7, с ръб по средата. */
const leaf = skin([[0, 0, 0.28, 0.3], [0.28, 0.3, 0.3, 0.62], [0.3, 0.62, 0, 1]].flatMap(([a, z0, b, z1]) => [[[0, 0.16, z0], [0, 0.16, z1], [b, 0, z1], [a, 0, z0]], [[0, 0.16, z0], [-a, 0, z0], [-b, 0, z1], [0, 0.16, z1]]]));
/** Цвете с n венчелистчета: радиус 1, издадено 1. */
const petal = skin([0, 1, 2, 3].map((k) => { const p = (i) => [Math.cos((i * PI) / 2), 0, Math.sin((i * PI) / 2)]; return [[0, 1, 0], p(k + 1), p(k)]; }));
const flower = (n = 6) => fuse([[petal, S(0.32, 1, 0.32)], ...Array.from({ length: n }, (_, k) => [petal, RY((k * 2 * PI) / n).multiply(M(0.62, 0, 0)).multiply(S(0.42, 0.75, 0.3))])]);
const daisy = flower(6);
const scroll = (s, x, z, r) => tube(Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = PI * (0.5 + s * 0.5) + s * t * 2.6 * PI, q = r * (1 - 0.75 * t); return [x + q * Math.cos(a), 0.05, z + q * Math.sin(a), 0.045 * (1.2 - 0.6 * t)]; }), 3);
/** Гирлянда с розета и завитъци: ширина 2, височина 0,7. */
const garland = fuse([[daisy, S(0.26, 0.15, 0.26)], ...[-1, 1].flatMap((s) => [[scroll(s, s * 0.44, 0.03, 0.2)], [scroll(-s, s * 0.76, -0.05, 0.15)],
  [leaf, M(s * 0.26, 0.02, -0.04).multiply(RY(s * 1.9)).multiply(S(0.42, 0.8, 0.45))], [leaf, M(s * 0.55, 0.02, 0).multiply(RY(s * 1.3)).multiply(S(0.42, 0.8, 0.45))]])]);
/** Медальон с шестлистна розетка: радиус 1. */
export const rosette = fuse([[lathe([[1, 0], [1, 0.14], [0.84, 0.2], [0.74, 0.03]], 14).rotateX(-PI / 2)], [daisy, S(0.66, 0.2, 0.66)]]);
/** Тяло с профил [[o, z], …] отпред надолу, широко 2·half, със страници. */
function prism(profile, half) {
  const strip = profile.slice(1).map(([y1, z1], i) => { const [y0, z0] = profile[i]; return [[-half, y0, z0], [half, y0, z0], [half, y1, z1], [-half, y1, z1]]; });
  const ring = [[0, profile[0][1]], ...profile], sides = THREE.ShapeUtils.triangulateShape(ring.map(([a, b]) => new THREE.Vector2(a, b)), []).flatMap((t) => {
    const [a, b, c] = t.map((i) => ring[i]), left = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0, tri = left ? [a, b, c] : [a, c, b];
    return [tri.map(([y, z]) => [half, y, z]), tri.slice().reverse().map(([y, z]) => [-half, y, z])];
  });
  return sheet([...strip, ...sides]);
}
/** Модилион: плочка и S-образна конзола под нея; ширина, дълбочина и височина 1, горният край е нулата. */
const block = fuse([[tooth, M(0, 0.5, -0.12).multiply(S(1.16, 1.04, 0.22))], [prism([[0.92, -0.23], [0.96, -0.5], [0.86, -0.78], [0.64, -0.84], [0.5, -0.72], [0.36, -1.06], [0, -1.08]], 0.44)]]);
/** Подпорите на корниза: модилиони, а при rich и зъбчета и розети между тях. eave е горният му край. */
export function brackets(f, eave, { from = 0, to = f.length, rich = true } = {}) {
  const n = Math.max(1, Math.round((to - from) / 1.15)), s = (to - from) / n;
  for (let i = 0; i < n; i++) {
    f.shape('trim', block, from + s * (i + 0.5), 0.34, eave - 1.05, [0.38, 0.6, 0.5]);
    if (rich && i) f.parts.add('ornament', daisy, f.matrix(from + s * i, 0.68, eave - 1.03).multiply(RX(-PI / 2)).multiply(S(0.19, 0.12, 0.19)));
  }
  if (!rich) return;
  const k = Math.max(1, Math.round((to - from) / 0.3)), d = (to - from) / k;
  for (let i = 0; i < k; i++) f.shape('trim', tooth, from + d * (i + 0.5), 0.165, eave - 2.22, [0.17, 0.13, 0.4]);
}
/** По наклонения корниз на фронтона: същите модилиони и зъбчета, m е местната рамка. */
export const raking = { block, tooth };

/** Прозорец в гладка ниша: дограма и перваз. */
export function plainWindow(f, op, { sill = 0.32 } = {}) {
  glaze(f, op, { o: -0.3, rows: [], t: 0.085, blind: 'white', chance: 0.22 });
  plate(f, 'ornament', op.u, 0.1, op.z - 0.12, op.w + sill, 0.24, 0.12); plate(f, 'ornament', op.u, 0.05, op.z - 0.2, op.w + sill - 0.14, 0.11, 0.08);
}
/** Прозорец на първия етаж: каменно обрамчване с гирлянда горе и под перваза. */
export function carvedWindow(f, op, { head = 0.6, foot = 0.66 } = {}) {
  const { u, z, w, h } = op, W = w + 0.52, top = z + h, c = 'ornament';
  glaze(f, op, { o: -0.28, rows: [0.73], t: 0.085, blind: 'white', chance: 0.18 });
  trim(f, c, op, 0, 0.13, 0, 0.09, 0); trim(f, c, op, 0.13, 0.26, 0, 0.05, 0);
  plate(f, c, u, 0.03, top + 0.26, W, 0.06, head - 0.3); f.shape(c, garland, u, 0.05, top + 0.13 + head * 0.42, [w * 0.42, 0.9, 0.44]);
  plate(f, c, u, 0.09, top + head, W + 0.1, 0.18, 0.08); plate(f, c, u, 0.13, top + head + 0.08, W + 0.2, 0.26, 0.06);
  plate(f, c, u, 0.12, z - 0.12, W + 0.14, 0.26, 0.12); plate(f, c, u, 0.03, z - foot, W, 0.07, foot - 0.12);
  trim(f, c, { u, z: z - foot + 0.08, w: W - 0.2, h: foot - 0.3 }, 0, 0.07, 0.06, 0.04); f.shape(c, garland, u, 0.06, z - foot + 0.08 + (foot - 0.3) / 2, [w * 0.42, 0.8, 0.4]);
}

// ——— Бучарден гранит

/** Грубо цепени камъни: лице 1 × 1 с неравен ръб и накъсана среда. Шест различни, за да не се повтарят. */
export const stones = Array.from({ length: 6 }, (_, k) => {
  const j = (i) => noise(k * 3.7 + i, 5.1) - 0.5, e = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]];
  const m = e.map(([x, , z], i) => [x * (0.9 + 0.05 * j(i)), 0.7 + 0.5 * j(i + 4), z * (0.78 + 0.12 * j(i + 8))]);
  const l = [-0.2 + 0.16 * j(12), 0.92 + 0.24 * j(13), 0.34 * j(14)], r = [0.2 + 0.16 * j(15), 0.92 + 0.24 * j(16), 0.34 * j(17)];
  return skin([...e.map((a, i) => { const n = (i + 1) % 4; return [a, m[i], m[n], e[n]]; }), [m[0], l, r], [m[0], r, m[1]], [m[1], r, m[2]], [m[2], r, l], [m[2], l, m[3]], [m[3], l, m[0]]]);
});

// ——— Капители и колони

const eye = (r, n = 10) => lathe([[r, -0.06], [r, 0.12], [0.72 * r, 0.14], [0.6 * r, 0.07], [0.34 * r, 0.15], [0, 0.17]], n).rotateX(-PI / 2);
const drum = (r) => lathe([[r, -0.06], [r, 0.12], [0, 0.13]], 8).rotateX(-PI / 2);
/** Капител на квадратен пиластър w × d: шийка с канелюри, волути, цвете и абак. rich са лицата с пълен детайл. */
export function pierCapital(w, d, h, neck, sides, rich = sides) {
  const p = [[0.04, 0.12, 0.08], [h / 2, -0.04, h], [h - 0.17, 0.2, 0.1], [h - 0.06, 0.32, 0.12]].map(([z, g, t]) => [cube, M(0, 0, z).multiply(S(w + g, d + g, t))]);
  const r = 0.2 * Math.min(1.1, w), zv = h - 0.2 - r;
  for (const [i, turn, W, D] of [[0, 0, w, d], [1, PI / 2, d, w], [2, -PI / 2, d, w], [3, PI, w, d]].slice(0, sides)) {
    const T = RZ(turn), y = D / 2, add = (g, m) => p.push([g, T.clone().multiply(m)]);
    for (const s of [-1, 1]) add(i < rich ? eye(r) : drum(r), M(s * (W / 2 - r * 0.45), y + 0.02, zv));
    add(shell, M(0, y + 0.05, zv + r * 0.6).multiply(S(W - r, 0.14, r * 0.8)));
    if (neck) for (const x of spread(-W / 2 + 0.1, W / 2 - 0.1, 8)) add(rib, M(x, y + 0.005, 0.1 + (zv - r) / 2).multiply(S(0.075, 0.05, zv - r + 0.04)));
    if (i < rich) add(flower(5), M(0, y + 0.1, h - 0.17).multiply(S(0.16, 0.13, 0.16)));
  }
  return fuse(p);
}
/** Йонийски капител за горен радиус 1, височина 1,3; лицето е по ±y. */
export const ionic = (() => {
  const p = [[lathe([[1, 0], [1.07, 0.02], [1.07, 0.13], [1.02, 0.15], [1.28, 0.42], [1.3, 0.62], [1.2, 0.66]], 16)], [cube, M(0, 0, 0.8).multiply(S(2.5, 2.16, 0.34))], [cube, M(0, 0, 1.03).multiply(S(2.66, 2.4, 0.12))], [cube, M(0, 0, 1.19).multiply(S(2.86, 2.6, 0.2))]];
  const bolster = lathe([[0.6, -1.02], [0.5, -0.5], [0.42, 0], [0.5, 0.5], [0.6, 1.02]], 10).rotateX(PI / 2), whorl = lathe([[0.7, -0.08], [0.7, 0.1], [0.56, 0.13], [0.5, 0.03], [0.36, 0.12], [0.28, 0.03], [0.14, 0.14], [0, 0.16]], 12).rotateX(-PI / 2);
  for (const s of [-1, 1]) {
    p.push([bolster, M(s * 1.12, 0, 0.36)]);
    for (const x of [-1, 1]) p.push([whorl, RZ(s > 0 ? 0 : PI).multiply(M(x * 1.12, 1.04, 0.36))]);
    for (const x of [-0.42, 0, 0.42]) p.push([nut, M(x, s * 1.14, 0.52).multiply(S(0.17, 0.14, 0.24))]);
  }
  return fuse(p);
})();
export const shaft = lathe([[1, 0], [1.045, 0], [1.045, 0.01], [1, 0.02], [0.998, 0.3], [0.97, 0.55], [0.925, 0.8], [0.86, 0.965], [0.91, 0.972], [0.91, 0.986], [0.86, 0.99], [0.86, 1]], 20);

// ——— Релеф като височинно поле

const smooth = (a, b, k) => { if (!a) return b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + (h * h * k) / 4; };
/**
 * Релеф от прости форми { box: [x0, x1, z0, z1], at: (x, z) => височина или 0 } върху решетка step.
 * Крайните точки се дърпат до ръба на формата, затова силуетът не е на стъпала.
 */
function carve(shapes, [x0, x1, z0, z1], step, k = 0.035) {
  const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), w = nx + 1, H = new Float32Array(w * (nz + 1));
  const X = (i) => x0 + i * step, Z = (j) => z0 + j * step;
  for (const { box: [a, b, c, d], at } of shapes) for (let j = Math.max(0, Math.floor((c - z0) / step)); j <= Math.min(nz, Math.ceil((d - z0) / step)); j++) {
    for (let i = Math.max(0, Math.floor((a - x0) / step)); i <= Math.min(nx, Math.ceil((b - x0) / step)); i++) { const h = at(X(i), Z(j)); if (h > 0) H[j * w + i] = smooth(H[j * w + i], h, k); }
  }
  const solid = (x, z) => shapes.some(({ box: [a, b, c, d], at }) => x >= a && x <= b && z >= c && z <= d && at(x, z) > 0);
  const ids = new Int32Array(H.length).fill(-1), pos = [], index = [];
  const id = (i, j) => {
    const q = j * w + i; if (ids[q] >= 0) return ids[q];
    let x = X(i), z = Z(j);
    if (!H[q]) {
      let dx = 0, dz = 0;
      if (i < nx && H[q + 1]) dx++; if (i && H[q - 1]) dx--; if (j < nz && H[q + w]) dz++; if (j && H[q - w]) dz--;
      let lo = 0, hi = 1; for (let n = 0; n < 5; n++) { const t = (lo + hi) / 2; if (solid(x + dx * step * t, z + dz * step * t)) hi = t; else lo = t; }
      x += dx * step * Math.min(lo, 0.85); z += dz * step * Math.min(lo, 0.85);
    }
    pos.push(x, H[q] || -0.02, z); return (ids[q] = pos.length / 3 - 1);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], h = c.map(([a, b]) => H[b * w + a]), full = h.filter(Boolean).length;
    if (!full) continue;
    if (full === 1) { const s = h.findIndex(Boolean), [a, b, d] = [s, (s + 1) % 4, (s + 3) % 4].map((q) => id(...c[q])); index.push(a, d, b); continue; }
    const [a, b, d, e] = c.map((q) => id(...q));
    if (Math.abs(h[0] - h[2]) < Math.abs(h[1] - h[3])) index.push(a, d, b, a, e, d); else index.push(a, e, b, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** Крайник от a до b с радиуси ra, rb: издаден е на y над плочата; fold е дълбочина на гънките. */
const limb = (a, ra, b, rb, y = 0.1, fold = 0, flat = 0.9) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1e-9, n = Math.sqrt(L), R = Math.max(ra, rb);
  return { box: [Math.min(a[0], b[0]) - R, Math.max(a[0], b[0]) + R, Math.min(a[1], b[1]) - R, Math.max(a[1], b[1]) + R], at: (x, z) => {
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / L)), r = ra + (rb - ra) * t, d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d >= r) return 0;
    const side = ((x - a[0]) * dz - (z - a[1]) * dx) / n;
    return y + flat * Math.sqrt(r * r - d * d) + (fold ? fold * Math.sin(side * 62 + 5 * t) : 0);
  } };
};
/** Плочка w × h със среда c, завъртяна на a, с височина y. */
const slab = (c, w, h, a, y) => { const R = Math.hypot(w, h) / 2, s = Math.sin(a), q = Math.cos(a); return { box: [c[0] - R, c[0] + R, c[1] - R, c[1] + R], at: (x, z) => { const X = x - c[0], Z = z - c[1]; return Math.abs(X * q + Z * s) < w / 2 && Math.abs(Z * q - X * s) < h / 2 ? y : 0; } }; };
/** Пръстен с радиус R и дебелина w, по желание само между ъглите a0 и a1. */
const hoop = (c, R, w, y, a0 = -4, a1 = 4) => ({ box: [c[0] - R - w, c[0] + R + w, c[1] - R - w, c[1] + R + w], at: (x, z) => { const X = x - c[0], Z = z - c[1], d = Math.abs(Math.hypot(X, Z) - R), a = Math.atan2(Z, X); return d < w && a >= a0 && a <= a1 ? y + Math.sqrt(w * w - d * d) : 0; } });
/** Зъбно колело: n зъба, радиус R, вдлъбнат кръг r в средата. */
const gear = (c, R, r, n, y, deep) => ({ box: [c[0] - R * 1.15, c[0] + R * 1.15, c[1] - R * 1.15, c[1] + R * 1.15], at: (x, z) => { const X = x - c[0], Z = z - c[1], d = Math.hypot(X, Z); return d > R * (Math.cos(n * Math.atan2(Z, X)) > 0 ? 1.13 : 1) ? 0 : d < r ? y - deep : y; } });

/** Релефът във фронтона: работник с чук, зъбно колело и селянка със сърп и сноп. Точките са от снимка. */
export function pedimentRelief() {
  // Пиксел → метри: плочата под фигурите върви от (60, 690) нагоре надясно.
  const p = (x, y) => [(x - 745) * 0.0042, (690 - 0.152 * (x - 60) - y) * 0.0039], m = (r) => r * 0.0041;
  const l = (x0, y0, r0, x1, y1, r1, y, fold) => limb(p(x0, y0), m(r0), p(x1, y1), m(r1), y, fold), box = (x, y, w, h, a, d) => slab(p(x, y), m(w), m(h), a, d);
  return carve([
    // Сгради зад колелото, после самото колело.
    box(705, 285, 44, 100, 0.05, 0.1), box(795, 260, 84, 130, -0.05, 0.12), box(765, 232, 26, 90, 0, 0.17), box(845, 300, 40, 80, 0, 0.09), gear(p(745, 440), 0.52, 0.385, 16, 0.26, 0.09),
    // Работникът: крака, трупа, ръце, глава.
    l(545, 575, 42, 310, 600, 40, 0.08, 0.012), l(515, 545, 60, 300, 505, 50, 0.16, 0.016), l(295, 515, 46, 195, 630, 34, 0.15, 0.012), l(195, 630, 33, 165, 672, 32, 0.15), l(170, 678, 30, 85, 672, 24, 0.12),
    l(540, 520, 62, 545, 420, 62, 0.14, 0.006), l(545, 400, 68, 565, 330, 74, 0.15, 0.005), l(505, 320, 42, 630, 305, 44, 0.12), l(490, 345, 40, 405, 395, 36, 0.13, 0.01), l(405, 400, 31, 300, 455, 22, 0.13), l(300, 455, 20, 235, 500, 22, 0.16),
    l(640, 315, 42, 652, 385, 34, 0.14, 0.01), l(650, 390, 28, 555, 405, 24, 0.22), l(530, 275, 27, 530, 225, 26, 0.16), l(518, 232, 25, 526, 192, 37, 0.2), l(530, 172, 36, 552, 190, 30, 0.21),
    l(572, 420, 12, 590, 530, 12, 0.22), box(585, 545, 88, 38, 0.08, 0.27),
    // Инструментите до краката му.
    box(100, 590, 80, 62, -0.5, 0.16), box(140, 545, 90, 26, 0.7, 0.2), hoop(p(182, 556), 0.09, 0.03, 0.14), box(215, 580, 60, 40, 0.3, 0.12),
    // Селянката: пола на дипли, колене, стъпала, трупа, ръце, глава с кок.
    l(985, 440, 72, 1180, 405, 62, 0.12, 0.022), l(935, 440, 52, 920, 480, 40, 0.15, 0.018), l(1170, 400, 58, 1300, 405, 40, 0.1, 0.022), l(1130, 460, 34, 1230, 452, 30, 0.1, 0.02), l(1270, 445, 26, 1345, 472, 18, 0.12),
    l(1000, 395, 64, 1000, 330, 56, 0.15, 0.01), l(965, 275, 50, 1035, 268, 50, 0.19), l(925, 228, 34, 1085, 218, 34, 0.12), l(1000, 245, 60, 1000, 320, 56, 0.13), l(948, 345, 14, 1058, 338, 14, 0.3),
    l(918, 250, 32, 900, 325, 28, 0.14, 0.01), l(900, 330, 21, 912, 400, 17, 0.17), l(1095, 225, 34, 1150, 270, 30, 0.13, 0.01), l(1155, 275, 22, 1240, 302, 17, 0.17), l(1005, 200, 22, 1003, 160, 22, 0.15),
    l(996, 132, 27, 1000, 100, 36, 0.2), l(1018, 88, 34, 1034, 128, 26, 0.2), l(1034, 130, 24, 1036, 172, 16, 0.12),
    // Сърпът и снопът.
    hoop(p(1322, 362), 0.2, 0.045, 0.2, -2.2, 2.5), l(1240, 306, 11, 1282, 324, 10, 0.24), l(1300, 395, 36, 1400, 455, 34, 0.08, 0.02),
    ...Array.from({ length: 8 }, (_, i) => l(1365, 440 - i * 6, 15, 1478, 455 - i * 24, 17, 0.1 + 0.05 * (i % 2))), l(1482, 460, 14, 1482, 285, 14, 0.15),
  ], [-2.95, 3.25, -0.06, 2.08], 0.043);
}
/** Релефът върху ключовия камък: волута горе, рамка, зъбно колело, класове и акант. Нулата е долният край. */
export function keyRelief() {
  const l = (x0, z0, r0, x1, z1, r1, y, fold) => limb([x0, z0], r0, [x1, z1], r1, y, fold), both = (...q) => [l(...q), l(-q[0], q[1], q[2], -q[3], q[4], q[5], q[6], q[7])];
  return carve([
    l(-0.22, 2.2, 0.17, 0.22, 2.2, 0.17, 0.05), l(-0.03, 2.2, 0.2, 0.03, 2.2, 0.2, 0.09), ...both(0.24, 2.2, 0.12, 0.27, 2.2, 0.12, 0.14), ...both(0.3, 1.98, 0.06, 0.6, 1.72, 0.07, 0.03), ...both(0.56, 1.7, 0.045, 0.4, 0.55, 0.045, 0.02), ...both(0.2, 1.72, 0.04, 0.42, 1.7, 0.05, 0.02),
    gear([0, 1.22], 0.24, 0.16, 12, 0.07, 0.05), ...Array.from({ length: 6 }, (_, k) => both(0.38 - k * 0.012, 1.5 - k * 0.15, 0.055, 0.33 - k * 0.012, 1.4 - k * 0.15, 0.03, 0.03)).flat(),
    ...both(0.1, 0.42, 0.13, 0.56, 0.34, 0.1, 0.06, 0.025), ...both(0.1, 0.36, 0.13, 0.46, 0.17, 0.1, 0.09, 0.025), ...both(0.06, 0.32, 0.13, 0.24, 0.05, 0.1, 0.12, 0.025), l(0, 0.42, 0.13, 0, 0.0, 0.09, 0.15, 0.02),
  ], [-0.72, 0.72, -0.14, 2.46], 0.036, 0.02);
}

// ——— Гербът над входа, в цветовете си

/** Изправен лъв с лице към −x. */
const lion = fuse([[tube([[1.02, 0.1, 0.16, 0.11], [0.96, 0.13, 0.34, 0.19], [0.8, 0.15, 0.6, 0.15], [0.7, 0.18, 0.86, 0.19], [0.64, 0.2, 1.04, 0.14]], 7)], [nut, M(0.56, 0.24, 1.06).multiply(S(0.17, 0.13, 0.14))],
  [tube([[0.94, 0.15, 0.24, 0.13], [0.8, 0.19, 0.06, 0.09], [0.86, 0.18, -0.12, 0.055], [0.7, 0.2, -0.17, 0.05]], 5)], [tube([[1.06, 0.09, 0.24, 0.12], [1.1, 0.1, 0.02, 0.08], [1.18, 0.09, -0.14, 0.05], [1.04, 0.11, -0.2, 0.045]], 5)],
  [tube([[0.7, 0.2, 0.8, 0.09], [0.52, 0.24, 0.74, 0.065], [0.4, 0.23, 0.84, 0.05]], 5)], [tube([[0.72, 0.19, 0.66, 0.08], [0.56, 0.23, 0.52, 0.06], [0.4, 0.22, 0.54, 0.05]], 5)],
  [tube([[1.08, 0.09, 0.22, 0.04], [1.24, 0.08, 0.12, 0.035], [1.38, 0.08, 0.28, 0.035], [1.3, 0.08, 0.52, 0.035], [1.18, 0.08, 0.66, 0.035], [1.26, 0.09, 0.82, 0.04]], 4)], [nut, M(1.33, 0.1, 0.86).multiply(S(0.09, 0.07, 0.13))],
  ...Array.from({ length: 9 }, (_, k) => [leaf, M(0.68, 0.3, 0.98).multiply(RY(0.4 + k * 0.62)).multiply(M(0, 0, 0.06)).multiply(S(0.16, 0.5, 0.24))])]);
/** Гербът: щитът е червен, лъвовете и короната златни, клонките зелени, лентата бяла. */
export function crest(f, u, o, z, k) {
  const put = (mat, g, m = new THREE.Matrix4()) => f.parts.own(mat, g, f.matrix(u, o, z).multiply(S(k, k * 0.9, k)).multiply(m));
  const half = [[0.44, 0.1], [0.36, -0.2], [0.18, -0.42]], shield = (q) => [[0, -0.52], ...half.slice().reverse(), [0.42, 0.62], [-0.42, 0.62], ...half.map(([x, y]) => [-x, y])].map(([x, y]) => [x * q, 0.05 + (y - 0.05) * q]);
  put('gold', relief(shield(1.1), 0.16)); put('red', relief(shield(0.96), 0.2));
  const gold = [[lion, M(-0.4, 0.13, -0.3).multiply(S(0.5, 0.55, 0.66))], [lion, M(0.02, 0, -0.42)], [lion, M(-0.02, 0, -0.42).multiply(S(-1, 1, 1))], [lathe([[0.27, 0], [0.31, 0.02], [0.31, 0.11], [0.27, 0.13]], 14), M(0, 0.16, 0.7)]];
  for (let i = 0; i < 6; i++) { const a = (i * PI) / 3, c = Math.cos(a), s = Math.sin(a), q = (r, h, t) => [r * c, 0.16 + r * s, h, t]; gold.push([tube([q(0.27, 0.8, 0.04), q(0.36, 0.97, 0.04), q(0.22, 1.1, 0.035), q(0.02, 1.12, 0.03)], 4)]); }
  gold.push([nut, M(0, 0.16, 1.17).multiply(S(0.07, 0.07, 0.07))], [cube, M(0, 0.16, 1.29).multiply(S(0.035, 0.03, 0.17))], [cube, M(0, 0.16, 1.31).multiply(S(0.12, 0.03, 0.035))]);
  put('gold', fuse(gold));
  put('green', fuse([-1, 1].flatMap((s) => [[0.14, -0.6, 0.9], [0.34, -0.6, 1.3], [0.6, -0.56, 0.5], [0.7, -0.55, 1.7], [0.95, -0.5, 0.6], [1.05, -0.49, 1.6], [1.25, -0.42, 0.5], [1.3, -0.4, 1.35]].map(([x, y, a]) => [leaf, M(s * x, 0.12, y).multiply(RY(s * a)).multiply(S(0.42, 0.7, 0.4))]))));
  const band = [[-1.02, -0.56], [-0.78, -0.7], [-0.4, -0.82], [0, -0.85], [0.4, -0.82], [0.78, -0.7], [1.02, -0.56]], at = (y, h) => ([x, q]) => [x, y, q + h];
  put('white', sheet(band.slice(1).map((b, i) => [at(0.27, -0.09)(band[i]), at(0.27, 0.09)(band[i]), at(0.27, 0.09)(b), at(0.27, -0.09)(b)]).concat([-1, 1].map((s) => [[s * 0.8, 0.2, -0.78], [s * 0.86, 0.2, -0.62], [s * 1.28, 0.2, -0.56], [s * 1.2, 0.2, -0.76]]))));
}
