// Леките части на хотел „Балкан“: само лицата, които се виждат, без гърбове в стената.
// Тук са стените с отвори, рамките, дограмата, корнизът с модилиони и висулки, капителите,
// релефите, гербът на София и ламариненият покрив. Мерките и подредбата са в balkan-palace.js.
//
// Повърхнините са в рамката на стената: x по нея, y навън, z нагоре; точките са обратно на
// часовника, гледано отвън.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=4b58d7f5';
import { fuse, tube } from './facade-parts.js?v=4b58d7f5';

const PI = Math.PI, cube = new THREE.BoxGeometry(1, 1, 1);
const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const RX = (a) => new THREE.Matrix4().makeRotationX(a), RY = (a) => new THREE.Matrix4().makeRotationY(a), RZ = (a) => new THREE.Matrix4().makeRotationZ(a);
/** Постоянно „случайно“ число от 0 до 1. */
export const chance = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

// ——— Повърхнини

/** Равни триъгълници и четириъгълници; върховете са общи само в едно лице. */
export function sheet(faces) {
  const pos = [], normal = [], index = [], n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const q of faces) {
    const at = pos.length / 3, [a, b, c] = q;
    n.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(e.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    for (const p of q) { pos.push(...p); normal.push(n.x, n.y, n.z); }
    index.push(at, at + 1, at + 2);
    if (q.length > 3) index.push(at, at + 2, at + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}
/** Извита повърхнина: мрежа от редове с точки и плавни нормали. */
export function curved(rows) {
  const n = rows[0].length, index = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) {
    const a = i * n + k, b = a + n;
    index.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export const own = (f, mat, geometry, u = 0, o = 0, z = 0) => f.parts.own(mat, geometry, f.matrix(u, o, z));

const SIDES = { f: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]], l: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]],
  r: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]], t: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]],
  b: [[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5]], k: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] };
const sides = (keep) => sheet([...keep].map((k) => SIDES[k]));
const shell = sides('flrtb'), upright = sides('flr'), post = sides('flrk'), rail = sides('ftbk'), fin = sides('lrt');
const boxOf = (geometry) => (f, mat, u, o, z, w, d, h) => f.shape(mat, geometry, u, o, z + h / 2, [w, d, h]);
/** Като f.box, но без лицата, които не се виждат: plate е без гръб, rib и без капаци, bar е прът, beam е релса. */
export const plate = boxOf(shell), rib = boxOf(upright), bar = boxOf(post), beam = boxOf(rail);
/** Плоско лице на отстъп o. */
export const pane = (f, mat, u, o, z, w, h) => own(f, mat, sheet([[[u - w / 2, o, z], [u - w / 2, o, z + h], [u + w / 2, o, z + h], [u + w / 2, o, z]]]));

/** Контурът на отвор обратно на часовника, разширен с grow. */
export function outline({ u, z, w, h, top }, grow = 0, foot = grow, n = 12) {
  const half = w / 2 + grow, spring = z + h - w / 2, base = [[u - half, z - foot], [u + half, z - foot]];
  return top === 'arch' ? [...base, ...spread(0, PI, n + 1).map((t) => [u + half * Math.cos(t), spring + half * Math.sin(t)])]
    : [...base, [u + half, z + h + grow], [u - half, z + h + grow]];
}
/** Лице с дупки на отстъп o. */
export function face(points, holes = [], o = 0) {
  const all = [points, ...holes].flat(), v = (list) => list.map(([a, b]) => new THREE.Vector2(a, b));
  return THREE.ShapeUtils.triangulateShape(v(points), holes.map(v)).map((t) => {
    const [a, b, c] = t.map((i) => all[i]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    return (turn > 0 ? [a, c, b] : [a, b, c]).map(([x, z]) => [x, o, z]);
  });
}
/** Страниците по контур от o0 до o1: навътре към отвора или, с out, навън от тялото. */
const edge = (line, o0, o1, { out = false, skip = [] } = {}) => line.flatMap(([x, z], i) => {
  if (skip.includes(i)) return [];
  const [p, q] = line[(i + 1) % line.length], quad = [[x, o0, z], [p, o0, q], [p, o1, q], [x, o1, z]];
  return [out ? quad.reverse() : quad];
});
/** Стена с отвори: лицето и страниците на отворите. holes са готови контури обратно на часовника. */
export function pierced(f, mat, z0, z1, ops = [], { from = 0, to = f.length, depth = 0.34, o = 0, holes = [] } = {}) {
  const lines = [...ops.map((op) => outline(op)), ...holes];
  own(f, mat, sheet([...face([[from, z0], [to, z0], [to, z1], [from, z1]], lines.map((h) => h.slice().reverse()), o), ...lines.flatMap((h) => edge(h, o - depth, o))]));
}
/** Релефна плоча по контур, от o навън с дебелина d. */
export function slabOf(f, mat, line, o, d, { holes = [], skip = [] } = {}) {
  own(f, mat, sheet([...face(line, holes.map((h) => h.slice().reverse()), o + d), ...edge(line, o, o + d, { out: true, skip }), ...holes.flatMap((h) => edge(h, o, o + d))]));
}
/** Рамка около отвор между разширенията a и b; open я оставя без долна страна. */
export function trim(f, mat, op, a, b, o, d, { open = true, n = 12, inner = true } = {}) {
  const A = outline(op, a, open ? 0 : a, n), B = outline(op, b, open ? 0 : b, n), skip = open ? [0] : [], quads = [];
  B.forEach((p, i) => {
    if (skip.includes(i)) return;
    const j = (i + 1) % B.length;
    quads.push([A[i], A[j], B[j], p].map(([x, z]) => [x, o + d, z]));
  });
  own(f, mat, sheet([...quads, ...edge(B, o, o + d, { out: true, skip }), ...(inner ? edge(A, o, o + d, { skip }) : [])]));
}

/** Дограма: стъкло, каса, делби и пердета в двата края. rows са хоризонталите като дял от h. */
export function glaze(f, op, { o = -0.27, glass = 'glass', frame = 'frame', cols = 2, rows = [], t = 0.085, drape = 'drape' } = {}) {
  const { u, z, w, h, top } = op, arch = top === 'arch', side = arch ? h - w / 2 : h;
  if (arch) own(f, glass, sheet(face(outline(op, 0, 0, 10), [], o))); else pane(f, glass, u, o, z, w, h);
  trim(f, frame, { ...op, w: w - 2 * t, h: h - 2 * t, z: z + t }, 0, t, o, 0.06, { open: false, n: 10 });
  for (let i = 1; i < cols; i++) {
    const x = (w * i) / cols - w / 2, high = arch ? side + Math.sqrt(Math.max(0, w * w / 4 - x * x)) : h;
    rib(f, frame, u + x, o + 0.03, z + t, t * 1.15, 0.06, high - 1.6 * t);
  }
  for (const r of rows) plate(f, frame, u, o + 0.03, z + h * r - t / 2, w - 2 * t, 0.06, t);
  if (!drape) return;
  const q = chance(u + op.z * 3.1, f.origin[0] * 0.7 + f.origin[1]), wide = (w / 2 - t) * (q < 0.62 ? 1 : 0.3 + 0.55 * chance(q, u));
  for (const s of [-1, 1]) pane(f, drape, u + s * (w / 2 - t - wide / 2), o + 0.012, z + t, wide, side - 2 * t);
}

// ——— Корниз

/** Модилион с извит корем: ширина 1, издаден 1, височина 1; горният край е нулата. */
const modillion = (() => {
  const line = [[0, 0], [1, 0], [1, -0.4], [0.84, -0.46], [0.72, -0.78], [0.44, -0.98], [0, -1]], half = 0.5;
  const v = line.map(([a, b]) => new THREE.Vector2(a, b)), cap = THREE.ShapeUtils.triangulateShape(v, []), quads = [];
  for (const t of cap) {
    const [a, b, c] = t.map((i) => line[i]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const tri = turn > 0 ? [a, b, c] : [a, c, b];
    quads.push(tri.map(([y, z]) => [half, y, z]), tri.slice().reverse().map(([y, z]) => [-half, y, z]));
  }
  for (let i = 1; i + 1 < line.length; i++) { const [a, b] = line[i], [c, d] = line[i + 1]; quads.push([[-half, a, b], [half, a, b], [half, c, d], [-half, c, d]]); }
  return sheet(quads);
})();
/** Поле от аркатурата под корниза: лента с висулка, ширина 1, височина 1, издадено 1. */
const pendant = (() => {
  const line = [[-0.5, 0.78], [-0.38, 0.72], [-0.35, 0.34], [-0.19, 0.04], [0.19, 0.04], [0.35, 0.34], [0.38, 0.72], [0.5, 0.78], [0.5, 1], [-0.5, 1]];
  return sheet([...face(line, [], 1), ...edge(line, 0, 1, { out: true, skip: [7, 8, 9] })]);
})();
const eye = sheet([[[-0.16, 1.01, 0.42], [-0.08, 1.01, 0.3], [0.08, 1.01, 0.3], [0.16, 1.01, 0.42]].reverse(), [[-0.16, 1.01, 0.42], [0.16, 1.01, 0.42], [0.16, 1.01, 0.72], [-0.16, 1.01, 0.72]].reverse()]);
/** Подпорите на корниза по стена: извити модилиони със светло кубче отпред, под тях висулки върху тъмна лента. */
export function brackets(f, top, { from = 0, to = f.length, o = 0, arcade = true } = {}) {
  const n = Math.max(1, Math.round((to - from) / 0.84)), s = (to - from) / n;
  for (let i = 0; i < n; i++) corbel(f, f.matrix(from + s * (i + 0.5), o + 0.25, top - 0.73));
  if (!arcade) return;
  pane(f, 'boss', (from + to) / 2, o + 0.012, top - 2.06, to - from, 0.56);
  const k = Math.max(1, Math.round((to - from) / 0.5)), w = (to - from) / k;
  for (let i = 0; i < k; i++) for (const [mat, g] of [['trim', pendant], ['boss', eye]]) f.shape(mat, g, from + w * (i + 0.5), o, top - 2.12, [w, 0.2, 0.62]);
}
function corbel(f, matrix) {
  f.parts.add('ornament', modillion, matrix.clone().multiply(S(0.3, 0.52, 0.46)));
  f.parts.add('trim', shell, matrix.clone().multiply(M(0, 0.58, -0.12)).multiply(S(0.27, 0.16, 0.2)));
}
const soffit = (top) => [[0, top - 1.52], [0.27, top - 1.52], [0.31, top - 1.42], [0.26, top - 1.34], [0.26, top - 0.86], [0.36, top - 0.78], [0.36, top - 0.73], [0.98, top - 0.73]];
const crown = (top) => [[0.98, top - 0.73], [0.98, top - 0.44], [1.03, top - 0.4], [1.08, top - 0.22], [1.14, top - 0.08], [1.14, top], [0, top + 0.06]];
export const cornice = [['ornament', soffit], ['trim', crown]];

/** Дъгата над еркера: права на рамената, после сегментна арка с хорда 2·half и височина rise. */
export function archEaves(f, u, half, shoulder, top, rise, o) {
  const R = (half * half + rise * rise) / (2 * rise), a = Math.asin(half / R), arc = spread(-a, a, 19).map((t) => [R * Math.sin(t), R * Math.cos(t) - R + rise]);
  const line = [[-shoulder, 0], ...arc, [shoulder, 0]];
  const right = line.slice(1).map(([x, z], i) => { const [p, q] = line[i], L = Math.hypot(x - p, z - q); return [-(z - q) / L, (x - p) / L]; });
  const miter = line.map((_, i) => { const p = right[Math.max(0, i - 1)], q = right[Math.min(i, right.length - 1)], k = 1 / (1 + p[0] * q[0] + p[1] * q[1]); return [(p[0] + q[0]) * k, (p[1] + q[1]) * k]; });
  const under = [[0, -1.12], [0.1, -1.12], [0.14, -1.0], [0.24, -0.9], [0.36, -0.78], [0.36, -0.73], [0.98, -0.73]];
  for (const [mat, pts] of [['trim', under], ['trim', crown(0)]]) {
    const quads = [], at = (i, [q, z]) => [line[i][0] + miter[i][0] * z, q + o, line[i][1] + miter[i][1] * z];
    for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k + 1 < pts.length; k++) quads.push([at(i, pts[k]), at(i, pts[k + 1]), at(i + 1, pts[k + 1]), at(i + 1, pts[k])]);
    own(f, mat, sheet(quads), u, 0, top);
  }
  for (const t of spread(-a * 0.86, a * 0.86, 6)) corbel(f, f.matrix(u + (R - 0.73) * Math.sin(t), o + 0.25, top - R + rise + (R - 0.73) * Math.cos(t)).multiply(RY(t)));
  return { top: line.map(([x, z]) => [u + x, top + z]), under: line.map(([x, z], i) => [u + x - miter[i][0] * 1.08, top + z - miter[i][1] * 1.08]) };
}

// ——— Релеф

/** Лента с ръб по средата през точки [x, z, полуширина]; h е височината на ръба. */
function strand(points, h) {
  const n = points.length, side = points.map(([x, z, w], i) => {
    const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[Math.min(n - 1, i + 1)], L = Math.hypot(bx - ax, bz - az) || 1;
    return [[x - (w * (bz - az)) / L, 0, z + (w * (bx - ax)) / L], [x, h * Math.min(1, 0.35 + w * 12), z], [x + (w * (bz - az)) / L, 0, z - (w * (bx - ax)) / L]];
  });
  const quads = [];
  for (let i = 0; i + 1 < n; i++) for (const k of [0, 1]) quads.push([side[i][k], side[i + 1][k], side[i + 1][k + 1], side[i][k + 1]]);
  return sheet(quads);
}
const spiral = (s, x, z, r, from, turns) => strand(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = from + s * t * turns * 2 * PI, q = r * (1 - 0.72 * t); return [x + q * Math.cos(a), z + q * Math.sin(a), 0.045 * (1.15 - 0.5 * t)]; }), 0.1);
const frond = (x, z, a, L, w = 0.09) => strand([0, 0.35, 0.72, 1].map((t, i) => [x + L * t * Math.cos(a), z + L * t * Math.sin(a), w * [0.4, 1, 0.8, 0.05][i]]), 0.11);
const boss = (r, h, n = 8) => sheet(Array.from({ length: n }, (_, k) => { const a = (k / n) * 2 * PI, b = ((k + 1) / n) * 2 * PI; return [[r * Math.cos(b), 0, r * Math.sin(b)], [r * Math.cos(a), 0, r * Math.sin(a)], [0, h, 0]]; }));
/** Орнамент с медальон, завитъци и листа: ширина 2, височина 0,7, средата е нулата. */
export const scrolls = fuse([[boss(0.2, 0.16)], ...[-1, 1].flatMap((s) => {
  const x = (q) => s * q, a = (t) => (s > 0 ? t : PI - t);
  return [[spiral(s, x(0.42), 0.02, 0.24, a(-2.4), 1.05)], [spiral(-s, x(0.8), -0.02, 0.19, a(2.6), 1)], [frond(x(0.2), 0.14, a(1.0), 0.22)], [frond(x(0.2), -0.12, a(-0.9), 0.22)], [frond(x(0.6), 0.1, a(0.7), 0.24)], [frond(x(0.62), -0.12, a(-0.5), 0.26)]];
})]);
/** Венец над арката на еркера: листа и плодове по дъгата с по-висок връх; радиус на арката r. */
export function garland(f, mat, u, spring, r, o) {
  const p = [];
  for (let i = 0; i < 25; i++) {
    const t = (i / 12 - 1) * 1.02, a = PI / 2 - t, near = 1 - Math.abs(t) / 1.02, q = r + 0.3 + 0.12 * near;
    p.push([frond(q * Math.cos(a), q * Math.sin(a), a + [0.95, -0.95, 0.3][i % 3], 0.24 + 0.22 * near, 0.11 + 0.04 * near)]);
    if (i % 2) p.push([boss(0.1 + 0.05 * near, 0.13, 6), M((q + 0.12) * Math.cos(a), 0.03, (q + 0.12) * Math.sin(a))]);
  }
  p.push([boss(0.24, 0.22), M(0, 0.03, r + 0.62)], [frond(0, r + 0.72, PI / 2, 0.42, 0.14)], ...[-1, 1].map((s) => [frond(s * 0.16, r + 0.7, PI / 2 - s * 0.55, 0.4, 0.12)]));
  own(f, mat, fuse(p), u, o, spring);
}
/** Венче с пъпка за фриза: радиус 1. */
export const wreath = (() => {
  const at = (r, y, k) => [r * Math.cos(k * PI / 6), y, r * Math.sin(k * PI / 6)];
  return sheet(Array.from({ length: 12 }, (_, k) => k).flatMap((k) => [[at(1, 0, k + 1), at(1, 0, k), at(0.82, 0.24, k), at(0.82, 0.24, k + 1)], [at(0.82, 0.24, k + 1), at(0.82, 0.24, k), at(0.52, 0.06, k), at(0.52, 0.06, k + 1)], [at(0.52, 0.06, k + 1), at(0.52, 0.06, k), [0, 0.22, 0]]]));
})();
/** Конзола с двойна волута: ширина 1, издадена 1, височина 2; горният край е нулата. */
export const console2 = (() => {
  const line = [[0, 0], [1.04, 0], [1.06, -0.3], [0.96, -0.62], [0.7, -0.76], [0.52, -1.0], [0.46, -1.4], [0.5, -1.72], [0.34, -1.96], [0, -2]], w = 0.42, quads = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(line.map(([y, z]) => new THREE.Vector2(y, z)), []).map((t) => t.map((i) => line[i]))) {
    const turn = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), tri = turn > 0 ? [a, b, c] : [a, c, b];
    quads.push(tri.map(([y, z]) => [w, y, z]), tri.slice().reverse().map(([y, z]) => [-w, y, z]));
  }
  for (let i = 1; i + 1 < line.length; i++) { const [a, b] = line[i], [c, d] = line[i + 1]; quads.push([[-w, a, b], [w, a, b], [w, c, d], [-w, c, d]]); }
  const drum = (r, y, z) => [new THREE.CylinderGeometry(r, r, 1.02, 10).rotateZ(PI / 2), M(0, y, z)];
  return fuse([[sheet(quads)], drum(0.32, 0.72, -0.36), drum(0.2, 0.32, -1.68), [cube, M(0, 0.54, 0.05).multiply(S(1.16, 1.14, 0.12))]]);
})();

const acanthus = sheet([[[0, 0.12, 0], [-0.2, 0, 0], [-0.3, 0, 0.5], [0, 0.2, 0.55]], [[0, 0.12, 0], [0, 0.2, 0.55], [0.3, 0, 0.5], [0.2, 0, 0]], [[0, 0.2, 0.55], [-0.3, 0, 0.5], [0, 0.34, 1]], [[0, 0.2, 0.55], [0, 0.34, 1], [0.3, 0, 0.5]]]);
/** Композитен капител за горен радиус 1, височина 1,25: два реда листа, волути и абак. */
export const composite = (() => {
  const p = [[lathe([[1, 0], [1.1, 0.05], [0.98, 0.12], [1.0, 0.6], [1.22, 0.96]], 12)], [cube, M(0, 0, 1.13).multiply(S(2.76, 2.76, 0.24))]];
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4;
    p.push([acanthus, RZ(a).multiply(M(0, 0.95, k % 2 ? 0.3 : 0.12)).multiply(S(1.2, 1, 0.6))]);
    if (k % 2) p.push([new THREE.CylinderGeometry(0.28, 0.28, 0.24, 8), RZ(a).multiply(M(0, 1.42, 0.82)).multiply(RZ(PI / 2))]);
  }
  return fuse(p);
})();
/** Плосък капител за пиластър: ширина 1, височина 0,55, издаден 0,2. */
export const flatCapital = fuse([[shell, M(0, 0.06, 0.03).multiply(S(1.08, 0.12, 0.06))], [shell, M(0, 0.04, 0.26).multiply(S(0.96, 0.08, 0.42))], [shell, M(0, 0.12, 0.5).multiply(S(1.24, 0.24, 0.1))],
  ...[-0.24, 0.24].map((x) => [acanthus, M(x, 0.07, 0.06).multiply(S(0.7, 0.4, 0.3))]), ...[-1, 1].map((s) => [boss(0.13, 0.12), M(s * 0.44, 0.13, 0.36)]), [boss(0.1, 0.1), M(0, 0.1, 0.4)]]);
/** База и стъбло на колона за радиус 1; стъблото е с височина 1 и ентазис. */
export const base = fuse([[cube, M(0, 0, 0.09).multiply(S(2.6, 2.6, 0.18))], [lathe([[1.3, 0.18], [1.33, 0.29], [1.16, 0.36], [1.18, 0.48], [1, 0.55]], 16)]]);
export const shaft = lathe([[1, 0], [0.995, 0.35], [0.95, 0.68], [0.87, 1]], 16);

/** Гербът на София в камък: щит с четири полета, крепостна корона, два лъва и лента; ширина 4,4 м, средата на щита е нулата. */
export const arms = (() => {
  const flat = S(1, 0.55, 1), p = [[shell, M(0, 0.1, -0.02).multiply(S(1.12, 0.22, 1.46))], [shell, M(0, 0.21, -0.02).multiply(S(0.07, 0.05, 1.3))], [shell, M(0, 0.21, 0.02).multiply(S(0.98, 0.05, 0.07))]];
  p.push([boss(0.17, 0.06), M(-0.27, 0.2, 0.36)], [boss(0.17, 0.06), M(0.27, 0.2, -0.36)], [sheet(face([[0.12, 0.2], [0.44, 0.2], [0.28, 0.58]], [], 0.25))], [sheet(face([[-0.44, -0.55], [-0.12, -0.55], [-0.28, -0.16]], [], 0.25))]);
  p.push([shell, M(0, 0.12, 0.86).multiply(S(1.0, 0.26, 0.22))], ...[-0.44, -0.22, 0, 0.22, 0.44].map((x) => [shell, M(x * 1.1, 0.12, 1.1).multiply(S(0.15, 0.24, 0.3))]));
  for (const s of [-1, 1]) {
    const limb = (points, n = 6) => [tube(points.map(([x, z, r]) => [s * x, 0.06, z, r]), n), flat];
    p.push(limb([[2.12, 0.5, 0.12], [1.98, 0.66, 0.29], [1.6, 0.74, 0.25], [1.2, 0.8, 0.3], [1.02, 1.08, 0.27], [0.9, 1.26, 0.13]], 8), [boss(0.24, 0.3), M(s * 0.98, 0.1, 1.24)], [boss(0.13, 0.26), M(s * 0.76, 0.1, 1.14)],
      limb([[1.18, 0.7, 0.2], [0.98, 0.4, 0.13], [0.72, 0.22, 0.09]]), limb([[1.3, 0.62, 0.17], [1.2, 0.2, 0.1], [0.98, 0.08, 0.09]]), limb([[1.98, 0.5, 0.22], [1.72, 0.22, 0.12], [1.86, -0.04, 0.09], [1.66, -0.1, 0.08]]),
      limb([[2.16, 0.7, 0.06], [2.34, 1.1, 0.06], [2.14, 1.42, 0.07], [1.86, 1.3, 0.06], [1.6, 1.22, 0.1]], 5),
      limb([[1.6, -0.3, 0.06], [1.36, -0.62, 0.11], [1.0, -0.66, 0.12], [0.86, -0.36, 0.1], [0.7, -0.5, 0.11], [0.76, -0.86, 0.12], [0.4, -1.0, 0.13], [0, -1.04, 0.13]], 5));
  }
  return fuse(p);
})();

// ——— Гранит

/** Грубо цепен камък: лице 1 × 1 с връх извън средата, издаден до 1. */
const stones = [[0.08, 0.1], [-0.16, 0.04], [0.14, -0.12]].map(([x, z], i) => {
  const e = 0.46, r = [0.74, 0.92, 0.84, 0.7].map((q, k) => q + 0.14 * chance(i, k)), rim = [[-e, r[0], -e], [-e, r[1], e], [e, r[2], e], [e, r[3], -e]], foot = [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5]], quads = [];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quads.push([rim[k], rim[j], [x, 1, z]], [foot[k], foot[j], rim[j], rim[k]]); }
  return sheet(quads);
});
/** Каменни редове от z0 до z1. holes: { u, half, spring } е арка, { u, half, z0, z1 } – правоъгълна дупка. */
export function rustic(f, mat, z0, z1, holes = [], { course = 0.52, block = 1.3, out = 0.17 } = {}) {
  const rows = Math.max(1, Math.round((z1 - z0) / course)), h = (z1 - z0) / rows;
  for (let r = 0; r < rows; r++) {
    const low = z0 + h * r, cuts = [];
    for (const q of holes) {
      if (q.z1 !== undefined) { if (low < q.z1 - 0.05 && low + h > q.z0 + 0.05) cuts.push([q.u - q.half, q.u + q.half]); continue; }
      const dz = low - q.spring;
      if (dz < q.half) { const w = dz <= 0 ? q.half : Math.sqrt(q.half ** 2 - dz * dz); cuts.push([q.u - w, q.u + w]); }
    }
    cuts.sort((a, b) => a[0] - b[0]);
    let at = 0;
    for (const [a, b] of [...cuts, [f.length, f.length]]) {
      // Дължините се менят от блок на блок, а фугите се разминават по редове.
      for (let x = at, k = 0; x < a - 0.1; k++) {
        let w = block * (k || r % 2 ? 0.75 + 0.6 * chance(x + r * 3.7, r) : 0.55);
        if (a - x - w < block * 0.45) w = a - x;
        const v = chance(x * 1.7, low);
        f.shape(mat, stones[Math.floor(v * 3)], x + w / 2, 0, low + h / 2, [w - 0.03, out * (0.7 + 0.5 * v), h - 0.03]);
        x += w;
      }
      at = Math.max(at, b);
    }
  }
}
/** Грубо цепени клинове около арка от радиус r до R. */
export function wedges(f, mat, u, spring, r, R, n, { out = 0.17 } = {}) {
  const quads = [], p = (q, t, y) => [u + q * Math.cos(t), y, spring + q * Math.sin(t)];
  for (let i = 0; i < n; i++) {
    const a = (i * PI) / n + 0.012, b = ((i + 1) * PI) / n - 0.012, da = 0.018, e = 0.04, v = (k) => out * (0.72 + 0.32 * chance(i * 4 + k, u));
    const lo = [p(r, a, 0), p(r, b, 0), p(R, b, 0), p(R, a, 0)], hi = [p(r + e, a + da, v(0)), p(r + e, b - da, v(1)), p(R - e, b - da, v(2)), p(R - e, a + da, v(3))], m = p((r + R) / 2, (a + b) / 2, out * 1.05);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quads.push([hi[k], hi[j], m], [lo[k], lo[j], hi[j], hi[k]]); }
  }
  own(f, mat, sheet(quads));
}

// ——— Сводове и метал

/** Полуцилиндричен свод навътре: радиус r от o0 до o1 над петата z. */
export const vault = (f, mat, u, z, r, o0, o1, n = 10) => own(f, mat, curved(spread(0, PI, n + 1).map((a) => [[r * Math.cos(a), o1, r * Math.sin(a)], [r * Math.cos(a), o0, r * Math.sin(a)]])), u, 0, z);
/** Желязно балконче пред френски прозорец. */
export function railing(f, u, o, z, w, d, h) {
  for (const q of [0.05, h * 0.74, h - 0.03]) { beam(f, 'iron', u, o + d, z + q, w, 0.035, 0.035); for (const s of [-1, 1]) bar(f, 'iron', u + s * w / 2, o + d / 2, z + q, 0.035, d, 0.035); }
  for (const x of spread(-w / 2, w / 2, Math.round(w / 0.145) + 1)) bar(f, 'iron', u + x, o + d, z, 0.026, 0.026, h);
  for (const s of [-1, 1]) for (const y of [0.13, 0.29]) bar(f, 'iron', u + s * w / 2, o + y, z, 0.026, 0.026, h);
}
/**
 * Ламаринен скат a→b (долу), d→c (горе): ивици между фалцовете, всяка от няколко листа. mats са
 * [материал, дял]; ръждата се събира на петна, както на въздушната снимка.
 */
export function metalRoof(P, a, b, c, d, mats, { step = 0.72, seam = 'steel' } = {}) {
  const A = new THREE.Vector3(...a), t = new THREE.Vector3(...b).sub(A), L = t.length();
  t.normalize();
  const D = new THREE.Vector3(...d).sub(A), C = new THREE.Vector3(...c).sub(A), normal = t.clone().cross(C).normalize(), up = normal.clone().cross(t), rise = C.dot(up), left = D.dot(t), right = C.dot(t);
  // Скатът може да е изтеглен встрани от стряхата: тогава ивиците започват от наклонения ръб.
  const from = Math.min(0, left), to = Math.max(L, right), n = Math.round((to - from) / step), clip = (k) => rise * Math.max(0, Math.min(1, k));
  const high = (s) => clip(Math.min(left > 0 ? s / left : 1, right < L ? (L - s) / (L - right) : 1)), low = (s) => (s < 0 ? clip(s / left) : s > L ? clip((s - L) / (right - L)) : 0);
  const at = (s, v) => A.clone().addScaledVector(t, s).addScaledVector(up, v).toArray(), piles = mats.map(() => []);
  const drift = (x, y) => { const i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, m = (k, l) => chance(i + k, j + l + L); return (m(0, 0) * (1 - p) + m(1, 0) * p) * (1 - q) + (m(0, 1) * (1 - p) + m(1, 1) * p) * q; };
  for (let i = 0; i < n; i++) {
    const s0 = from + ((to - from) * i) / n, s1 = from + ((to - from) * (i + 1)) / n, cuts = [0, 0.24 + 0.2 * chance(i, 1), 0.6 + 0.2 * chance(i, 2), 1];
    const v0 = (k) => low(s0) + (high(s0) - low(s0)) * k, v1 = (k) => low(s1) + (high(s1) - low(s1)) * k, h0 = v0(1) - v0(0), h1 = v1(1) - v1(0);
    for (let k = 0; k < 3; k++) {
      let q = Math.min(0.999, Math.max(0, 0.5 + (drift(i / 7, k * 0.8) - 0.5) * 1.5 + (chance(i, k + 5) - 0.5) * 0.22)), m = 0;
      while (m < mats.length - 1 && q >= mats[m][1]) q -= mats[m++][1];
      const p = [at(s0, v0(cuts[k])), at(s1, v1(cuts[k])), at(s1, v1(cuts[k + 1])), at(s0, v0(cuts[k + 1]))];
      piles[m].push(h0 < 1e-3 ? [p[0], p[1], p[2]] : h1 < 1e-3 ? [p[0], p[1], p[3]] : p);
    }
    if (i && h0 > 0.5) P.add(seam, fin, new THREE.Matrix4().makeBasis(t.clone().multiplyScalar(0.045), up.clone().multiplyScalar(h0), normal.clone().multiplyScalar(0.05)).setPosition(new THREE.Vector3(...at(s0, (v0(0) + v0(1)) / 2)).addScaledVector(normal, 0.02)));
  }
  piles.forEach((pile, i) => { if (pile.length) P.own(mats[i][0], sheet(pile), new THREE.Matrix4()); });
}

/**
 * Голям прозорец в ската a→b (долу), d (горе вляво): бяла каса с две крила и светла ламарина под нея.
 * s и t са дял по стряхата и по наклона, w и h са мерките на касата.
 */
export function skylight(P, a, b, d, s, t, w, h) {
  const A = new THREE.Vector3(...a), x = new THREE.Vector3(...b).sub(A), L = x.length(), D = new THREE.Vector3(...d).sub(A);
  x.normalize();
  const n = x.clone().cross(D).normalize(), y = n.clone().cross(x), m = new THREE.Matrix4().makeBasis(x, y, n).setPosition(A.addScaledVector(x, s * L).addScaledVector(y, t * D.dot(y)));
  const put = (mat, u, v, q, W, H, T) => P.add(mat, cube, m.clone().multiply(M(u, v, q + T / 2)).multiply(S(W, H, T)));
  put('frame', 0, 0, 0, w, h, 0.2); put('recess', 0, -h / 2 - 0.75, 0, w, 1.5, 0.05);
  for (const v of [-1, 1]) { put('glass', 0, v * (h / 4 - 0.03), 0.2, w - 0.34, h / 2 - 0.3, 0.02); put('frame', 0, v * (h / 4 - 0.03), 0.2, 0.07, h / 2 - 0.3, 0.05); }
}

/** Варовикова облицовка в шейдъра: редове с тънка фуга, по някой по-бял и по някой бежов блок. */
export function limestone(material, { course = 0.46, block = 1.05, joint = 0.011 } = {}) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 side = abs(cross(dFdx(vSurface), dFdy(vSurface)));
        float upright = 1.0 - step(max(side.x, side.y), side.z);
        float row = vSurface.z / ${course.toFixed(3)};
        float col = (side.x > side.y ? vSurface.y : vSurface.x) / ${block.toFixed(3)} + 0.5 * mod(floor(row), 2.0) + 0.22 * wHash(vec3(floor(row), 3.0, 1.0));
        vec2 aa = max(fwidth(vec2(col, row)), vec2(0.0005));
        vec2 size = vec2(${block.toFixed(3)}, ${course.toFixed(3)}), dist = abs(fract(vec2(col, row) + 0.5) - 0.5) * size;
        vec2 wide = vec2(${joint.toFixed(3)}) + aa * size;
        float line = 1.0 - min(smoothstep(${(joint / 2).toFixed(4)}, wide.x, dist.x), smoothstep(${(joint / 2).toFixed(4)}, wide.y, dist.y));
        float near = upright * (1.0 - smoothstep(0.10, 0.34, max(aa.x, aa.y))), far = upright * (1.0 - smoothstep(0.3, 0.8, max(aa.x, aa.y)));
        float pick = wHash(vec3(floor(col), floor(row), 5.0));
        vec3 tone = mix(vec3(1.0), pick > 0.89 ? vec3(0.94, 0.89, 0.80) : pick > 0.7 ? vec3(0.965, 0.95, 0.91) : pick < 0.22 ? vec3(1.035, 1.04, 1.045) : vec3(1.0), far);
        diffuseColor.rgb *= tone * (1.0 - near * 0.15 * line);
      }`);
  };
  material.customProgramCacheKey = () => `${key}-limestone-${course}-${block}-${joint}`;
  return material;
}
