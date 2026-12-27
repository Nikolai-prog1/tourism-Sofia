// Части за фасади с истинска дълбочина: стени с отвори, вдлъбната дограма, обрамчвания,
// фронтони, профилирани корнизи с ъгли на фалц, йонийски капители и дребна пластика.
//
// kit.js държи събирането по материали и рамката на стената; тук е това, което се повтаря в
// подробните сгради след него. Отворът е описание { u, z, w, h, top, rise }: u е средата по
// стената, z е долният ръб, h е цялата височина, top е 'flat', 'arch' или 'seg' (с дъга rise).
import * as THREE from '../../vendor/three/three.module.js';
import { lathe, spread } from './kit.js?v=efaa036e';

const tau = Math.PI * 2;
const cube = new THREE.BoxGeometry(1, 1, 1);
const bead = new THREE.SphereGeometry(1, 8, 6);
const disk = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2);

const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);

/** Сглобява [геометрия, матрица, …] в една геометрия: орнамент, който се повтаря много пъти. */
export function fuse(pieces) {
  const placed = pieces.map(([g, m = new THREE.Matrix4()]) => {
    const flat = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
    if (m.determinant() >= 0) return flat;
    for (const { array } of [flat.attributes.position, flat.attributes.normal]) {
      for (let i = 0; i < array.length; i += 9) {
        for (let k = 3; k < 6; k++) [array[i + k], array[i + k + 3]] = [array[i + k + 3], array[i + k]];
      }
    }
    return flat;
  });
  // Общите върхове се пазят веднъж: орнаментите се повтарят много пъти.
  const position = [], normal = [], index = [], seen = new Map();
  for (const g of placed) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      const key = `${Math.round(p[i] * 1e5)},${Math.round(p[i + 1] * 1e5)},${Math.round(p[i + 2] * 1e5)},${Math.round(n[i] * 60)},${Math.round(n[i + 1] * 60)},${Math.round(n[i + 2] * 60)}`;
      let at = seen.get(key);
      if (at === undefined) {
        at = position.length / 3;
        seen.set(key, at);
        position.push(p[i], p[i + 1], p[i + 2]);
        normal.push(n[i], n[i + 1], n[i + 2]);
      }
      index.push(at);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setIndex(index);
  return out;
}

/** Тръба с променлив радиус през точки [x, y, z, r]: крайници, дръжки, решетки. */
export function tube(points, segments = 6) {
  const pos = [], index = [];
  const v = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const t = new THREE.Vector3(), a = new THREE.Vector3(0, 1, 0), b = new THREE.Vector3();
  v.forEach((p, i) => {
    t.subVectors(v[i + 1] ?? p, v[i - 1] ?? p).normalize();
    if (Math.abs(t.dot(a)) > 0.98) a.set(Math.abs(t.x) < 0.8 ? 1 : 0, 0, Math.abs(t.x) < 0.8 ? 0 : 1);
    b.crossVectors(t, a).normalize();
    a.crossVectors(b, t);
    for (let j = 0; j < segments; j++) {
      const q = tau * j / segments, r = points[i][3];
      const c = p.clone().addScaledVector(a, r * Math.cos(q)).addScaledVector(b, r * Math.sin(q));
      pos.push(c.x, c.y, c.z);
      if (!i) continue;
      const k = i * segments + j, n = i * segments + (j + 1) % segments;
      index.push(k - segments, n - segments, k, k, n - segments, n);
    }
  });
  const last = (v.length - 1) * segments;
  for (let i = 1; i < segments - 1; i++) index.push(0, i + 1, i, last, last + i, last + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ——— Профили и обиколки

/** Контур без повторена крайна точка, обходен с външната страна вдясно (както P.wall). */
export function outward(ring) {
  const pts = ring.filter(([x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return Math.hypot(a - x, b - y) > 0.02; });
  let area = 0;
  pts.forEach(([x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; area += x * b - a * y; });
  return area < 0 ? pts.reverse() : pts;
}

/** Стените на контур, подреден от outward: [рамка, …] със средата mid. */
export function walls(P, ring) {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], f = P.wall(a, b);
    f.mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return f;
  });
}

/**
 * Профил [[o, z], …] (отдолу нагоре, o навън), прокаран по път в плана с външна страна вдясно.
 * Ъглите са на фалц. При отворен път краищата се затварят с cap.
 */
export function sweep(P, mat, path, profile, { closed = true, cap = true } = {}) {
  const n = path.length, right = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [ax, ay] = path[i], [bx, by] = path[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
    right.push([(by - ay) / L, -(bx - ax) / L]);
  }
  const miter = path.map((_, i) => {
    const p = right[closed ? (i + n - 1) % n : Math.max(0, i - 1)], q = right[Math.min(i, right.length - 1)];
    const k = 1 / Math.max(0.2, 1 + p[0] * q[0] + p[1] * q[1]);
    return [(p[0] + q[0]) * k, (p[1] + q[1]) * k];
  });
  const at = (i, [o, z]) => [path[i][0] + miter[i][0] * o, path[i][1] + miter[i][1] * o, z];
  const pos = [];
  for (let i = 0; i < right.length; i++) {
    const j = (i + 1) % n;
    for (let k = 0; k + 1 < profile.length; k++) {
      const a = at(i, profile[k]), b = at(j, profile[k]), c = at(j, profile[k + 1]), d = at(i, profile[k + 1]);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  if (!closed && cap) {
    const faces = THREE.ShapeUtils.triangulateShape(profile.map(([o, z]) => new THREE.Vector2(o, z)), []);
    for (const [i, flip] of [[0, false], [n - 1, true]]) {
      for (const [a, b, c] of faces) {
        const tri = [profile[a], profile[b], profile[c]];
        const ccw = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1]) > 0;
        if (ccw === flip) tri.reverse();
        // В началото на пътя лицето гледа назад, в края му – напред.
        for (const p of tri) pos.push(...at(i, p));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  P.own(mat, g, new THREE.Matrix4());
}

/** Главен корниз: шийка, гуша, плоча с капчук и сима. */
export const corona = (z, h, out) => [[0, z], [0.09 * out, z], [0.09 * out, z + 0.13 * h], [0.17 * out, z + 0.19 * h],
  [0.25 * out, z + 0.31 * h], [0.76 * out, z + 0.35 * h], [0.76 * out, z + 0.62 * h], [0.82 * out, z + 0.64 * h],
  [0.85 * out, z + 0.74 * h], [0.94 * out, z + 0.87 * h], [out, z + 0.9 * h], [out, z + h], [0, z + 1.05 * h]];
/** Междуетажен пояс. */
export const string = (z, h, out) => [[0, z], [0.45 * out, z], [0.45 * out, z + 0.38 * h], [0.7 * out, z + 0.5 * h],
  [out, z + 0.58 * h], [out, z + 0.86 * h], [0, z + h]];
/** Профил на цокъл: полувал и скосяване към стената. */
export const torus = (z, h, out) => [[out, z], [out, z + 0.3 * h], [0.93 * out, z + 0.45 * h], [0.72 * out, z + 0.55 * h],
  [0.62 * out, z + 0.62 * h], [0.62 * out, z + 0.72 * h], [0.4 * out, z + 0.84 * h], [0.1 * out, z + h], [0, z + h]];
/** Прав блок (плоча, лента) с дебелина out. */
export const slab = (z, h, out, slope = 0) => [[0, z], [out, z], [out, z + h], [0, z + h + slope]];

// ——— Отвори

/** Контурът на отвор, разширен навън с grow. */
export function contour({ u, z, w, h, top = 'flat', rise = 0 }, grow = 0, foot = grow) {
  const half = w / 2 + grow, base = z - foot;
  if (top === 'arch') {
    const spring = z + h - w / 2;
    return [[u - half, base], [u + half, base], ...spread(0, Math.PI, 17).map((a) => [u + half * Math.cos(a), spring + half * Math.sin(a)])];
  }
  if (top === 'seg') {
    const r = (w * w / 4 + rise * rise) / (2 * rise), cz = z + h - r, R = r + grow;
    const a = Math.asin(Math.min(1, half / R));
    return [[u - half, base], [u + half, base], ...spread(Math.PI / 2 - a, Math.PI / 2 + a, 11).map((t) => [u + R * Math.cos(t), cz + R * Math.sin(t)])];
  }
  return [[u - half, base], [u + half, base], [u + half, z + h + grow], [u - half, z + h + grow]];
}

/** Стената от z0 до z1 с дупки за отворите и дебелина depth навътре. */
export function pierced(f, mat, z0, z1, openings = [], { from = 0, to = f.length, depth = 0.34, o = 0 } = {}) {
  f.panel(mat, [[from, z0], [to, z0], [to, z1], [from, z1]], o - depth, depth, 0, openings.map((op) => contour(op).reverse()));
}

/** Рамка около отвор между разширения a и b (a < b). foot = 0 я оставя без долна страна. */
export function trim(f, mat, op, a, b, o, depth, foot) {
  if (foot === 0) {
    const outer = contour(op, b, 0), inner = contour(op, a, 0);
    // Отдолу рамката е отворена: външният контур и вътрешният наобратно.
    f.panel(mat, [outer[1], ...outer.slice(2), outer[0], inner[0], ...inner.slice(2).reverse(), inner[1]], o, depth);
    return;
  }
  f.panel(mat, contour(op, b, foot ?? b), o, depth, 0, [contour(op, a, Math.min(a, foot ?? a)).reverse()]);
}

const hash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/**
 * Дограма в отвор: стъкло, каса, делби и хоризонтали. cols е броят крила, rows са височините на
 * хоризонталите като дял от h, blind е материал за щори (само на част от прозорците).
 */
export function glaze(f, op, { o = -0.24, glass = 'glass', frame = 'frame', cols = 2, rows = [0.7], t = 0.075, blind = null, chance = 0.4 } = {}) {
  const { u, z, w, h, top = 'flat', rise = 0 } = op;
  const curved = top !== 'flat', side = top === 'arch' ? h - w / 2 : h - rise;
  if (curved) f.panel(glass, contour(op), o - 0.05, 0.05);
  else f.box(glass, u, o - 0.025, z, w, 0.05, h);
  if (curved) trim(f, frame, { ...op, w: w - 2 * t, h: h - 2 * t, z: z + t, rise: rise * (w - 2 * t) / w }, 0, t, o, 0.07);
  else {
    for (const s of [-1, 1]) f.box(frame, u + s * (w - t) / 2, o + 0.035, z, t, 0.07, h);
    for (const at of [z, z + h - t]) f.box(frame, u, o + 0.035, at, w - 2 * t, 0.07, t);
  }
  for (let i = 1; i < cols; i++) {
    const x = u - w / 2 + (w * i) / cols, dx = (x - u) / (w / 2);
    const high = top === 'arch' ? side + (w / 2) * Math.sqrt(1 - dx * dx) : top === 'seg' ? side + rise * (1 - dx * dx) : h;
    f.box(frame, x, o + 0.03, z + t, t * 1.15, 0.075, high - 1.6 * t);
  }
  for (const r of rows) f.box(frame, u, o + 0.03, z + h * r - t / 2, w - t, 0.07, t * 1.1);
  if (!blind) return;
  const q = hash(u + op.z * 3.1, f.origin[0] * 0.7 + f.origin[1]);
  if (q < chance) {
    const drop = (0.3 + 0.7 * q / chance) * (side - 2 * t);
    f.box(blind, u, o + 0.006, z + side - t - drop, w - 2 * t, 0.012, drop);
  }
}

/** Перваз с профил и по избор две конзолки под него. */
export function sill(f, op, { mat = 'trim', over = 0.2, out = 0.2, h = 0.13, brackets = 0 } = {}) {
  const w = op.w + 2 * over;
  f.box(mat, op.u, out / 2, op.z - h, w, out, h);
  f.box(mat, op.u, out * 0.34, op.z - h * 1.55, w - 0.1, out * 0.68, h * 0.56);
  if (brackets) for (const s of [-1, 1]) {
    f.box(mat, op.u + s * (op.w / 2 + over * 0.4), out * 0.36, op.z - h * 1.5 - brackets, 0.16, out * 0.72, brackets);
  }
}

/** Фронтон с хлътнало поле: 'tri' триъгълен, 'seg' сегментен, 'flat' само корниз. z е долният ръб. */
export function pediment(f, u, z, w, kind = 'tri', { mat = 'trim', field = mat, out = 0.36, rise = w * 0.2, cover = null } = {}) {
  f.box(mat, u, out * 0.31, z, w - 0.3, out * 0.62, 0.1);
  f.box(mat, u, out * 0.42, z + 0.1, w - 0.12, out * 0.84, 0.09);
  f.box(mat, u, out / 2, z + 0.19, w, out, 0.12);
  const b = z + 0.31;
  if (kind === 'flat') {
    if (cover) f.box(cover, u, out / 2 + 0.01, b, w + 0.04, out + 0.02, 0.025);
    return;
  }
  const c = 0.2; // дебелина на наклонения корниз
  const curve = (half, top) => (kind === 'tri' ? [[u + half, b], [u, b + top], [u - half, b]]
    : spread(-1, 1, 13).map((t) => [u - t * half, b + top * (1 - t * t)]));
  const outer = curve(w / 2, rise + c), inner = curve(w / 2 - c * (kind === 'tri' ? w / rise / 2.4 : 1.6), rise - 0.02);
  const foot = [[u - w / 2, b], [u + w / 2, b]];
  f.panel(field, [...inner], 0, out * 0.4);
  f.panel(mat, [...outer, ...inner.slice().reverse()], 0, out);
  const lip = curve(w / 2 + 0.03, rise + c + 0.05);
  f.panel(cover ?? mat, [...lip, ...curve(w / 2 - 0.12, rise + c - 0.035).reverse()], 0, out + 0.05);
  return foot;
}

/** Правоъгълна филенга: рамка от тънък профил около вдлъбнато поле. */
export function panelled(f, mat, u, z, w, h, o = 0, t = 0.07, d = 0.035) {
  trim(f, mat, { u, z: z + t, w: w - 2 * t, h: h - 2 * t }, 0, t, o, d);
}

/** Редица от еднакви блокчета (зъбчета, модилиони) по стената. */
export function dentils(f, mat, z, h, w, out, step, { from = 0, to = f.length, o = 0 } = {}) {
  const n = Math.max(1, Math.round((to - from) / step)), s = (to - from) / n;
  for (let i = 0; i < n; i++) f.box(mat, from + s * (i + 0.5), o + out / 2, z, w, out, h);
}

// ——— Колони и капители

/** Атическа база за радиус 1, висока 0,55, с квадратна плоча. */
export const atticBase = fuse([[cube, M(0, 0, 0.09).multiply(S(2.72, 2.72, 0.18))],
  [lathe([[1.34, 0.18], [1.37, 0.24], [1.34, 0.31], [1.2, 0.34], [1.12, 0.39], [1.16, 0.43], [1.2, 0.47], [1.15, 0.52], [1.05, 0.55], [1, 0.55]], 32)]]);

/** Стъбло с ентазис: радиус 1 долу, taper горе; височина 1. */
export const shaftOf = (taper = 0.86, segments = 28) => lathe([[1, 0], [1.045, 0], [1.045, 0.008], [1, 0.016], [0.998, 0.3],
  [0.97, 0.55], [0.5 * (1 + taper) - 0.005, 0.8], [taper, 0.965], [taper + 0.05, 0.972], [taper + 0.05, 0.984], [taper, 0.988], [taper, 1]], segments);

/** Канелирано стъбло: n канелюри по цялата височина 1, радиус 1 долу. */
export function flutedShaft(n = 20, taper = 0.86, rows = 6) {
  const around = n * 4, pos = [], index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, r = 1 - (1 - taper) * t ** 1.8;
    for (let j = 0; j < around; j++) {
      const a = tau * j / around, k = j % 4 === 0 ? 1 : j % 4 === 2 ? 0.925 : 0.945;
      pos.push(r * k * Math.cos(a), r * k * Math.sin(a), t);
      if (!i) continue;
      const p = i * around + j, q = i * around + (j + 1) % around;
      index.push(p - around, q - around, q, p - around, q, p);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

/**
 * Йонийски капител за горен радиус 1: ехин с перли, две волути отпред и отзад, възглавници
 * между тях и абак. Лицето е по ±y, нулата е горният край на стъблото, височината е 1,3.
 */
export const ionic = (() => {
  const scroll = (s, front) => {
    const pts = [];
    for (let i = 0; i <= 34; i++) {
      const t = i / 34, a = Math.PI / 2 + s * t * 2.35 * tau, r = 0.62 * (1 - t) ** 0.92 + 0.07;
      pts.push([s * 1.12 + r * Math.cos(a), front * 1.08, 0.36 + r * Math.sin(a), 0.085 * (1 - 0.55 * t)]);
    }
    return tube(pts, 5);
  };
  const bolster = lathe([[0.55, -1.05], [0.6, -0.95], [0.5, -0.5], [0.42, 0], [0.5, 0.5], [0.6, 0.95], [0.55, 1.05]], 16);
  const p = [[lathe([[1, 0], [1.06, 0.02], [1.06, 0.12], [1.02, 0.14], [1.12, 0.2], [1.3, 0.42], [1.34, 0.6], [1.2, 0.66]], 28)],
    [cube, M(0, 0, 0.8).multiply(S(2.5, 2.16, 0.34))], [cube, M(0, 0, 1.03).multiply(S(2.66, 2.4, 0.12))],
    [cube, M(0, 0, 1.19).multiply(S(2.86, 2.6, 0.2))]];
  for (let k = 0; k < 20; k++) p.push([bead, M(1.05 * Math.cos(k * tau / 20), 1.05 * Math.sin(k * tau / 20), 0.07).multiply(S(0.08, 0.08, 0.07))]);
  for (const s of [-1, 1]) {
    p.push([bolster, M(s * 1.12, 0, 0.36).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))]);
    for (const front of [-1, 1]) {
      p.push([disk, M(s * 1.12, front * 1.0, 0.36).multiply(S(0.6, 0.1, 0.6))], [scroll(s, front)],
        [bead, M(s * 1.12, front * 1.1, 0.36).multiply(S(0.12, 0.08, 0.12))]);
    }
  }
  for (const front of [-1, 1]) {
    for (const x of [-0.42, 0, 0.42]) p.push([bead, M(x, front * 1.12, 0.52).multiply(S(0.15, 0.13, 0.22))]);
    p.push([tube([[-1.1, front * 1.09, 0.98, 0.05], [0, front * 1.09, 0.9, 0.05], [1.1, front * 1.09, 0.98, 0.05]], 5)]);
  }
  return fuse(p);
})();

// ——— Дребна пластика

/** Развято знаме: пилон от (x, y, z) с височина h и трицветно платно, развято по посока dir (рад). */
export function tricolor(P, x, y, z, h, { size = 1.5, dir = 0, colors = ['white', 'green', 'red'], pole = 'iron', r = 0.05 } = {}) {
  P.rod(pole, [x, y, z], [x, y, z + h], r);
  P.world.sphere(pole, x, y, z + h + r, r * 1.9);
  const L = size * 1.6, n = 10, strip = size / colors.length;
  colors.forEach((mat, k) => {
    const pos = [], index = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, side = 0.13 * size * Math.sin(t * 7.2 + 0.4) * Math.sqrt(t), sag = 0.16 * size * t * t;
      for (const j of [0, 1]) {
        pos.push(x + Math.cos(dir) * L * t - Math.sin(dir) * side, y + Math.sin(dir) * L * t + Math.cos(dir) * side,
          z + h - 0.1 - strip * (k + j) - sag);
      }
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    P.own(mat, g, new THREE.Matrix4());
  });
}

/** Водосточна тръба по стената с казанче и скоби. */
export function downpipe(f, u, z0, z1, { mat = 'iron', o = 0.12, r = 0.065, hopper = true } = {}) {
  f.column(mat, u, o, z0, r, z1 - z0);
  if (hopper) f.box(mat, u, o + 0.02, z1 - 0.1, 0.3, 0.26, 0.24);
  for (let z = z0 + 1.6; z < z1 - 0.6; z += 2.6) f.box(mat, u, o - 0.02, z, r * 3, 0.2, 0.05);
}

/** Плоскост през четири точки [x, y, z] (обратно на часовника, гледано отвън). */
export function quad(P, mat, a, b, c, d = c) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...(d === c ? [] : [...a, ...c, ...d])], 3));
  g.computeVertexNormals();
  P.own(mat, g, new THREE.Matrix4());
}

const fin = new THREE.BoxGeometry(1, 1, 1); // изправен фалц
/** Скат с фалцове: долен ръб a→b, горен d→c, вертикални фалцове през step. */
export function slope(P, mat, seam, a, b, c, d = c, { step = 0.9, r = 0.022, seamShape = fin } = {}) {
  quad(P, mat, a, b, c, d);
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
  const L = A.distanceTo(B), t = B.clone().sub(A).normalize();
  const normal = t.clone().cross(C.clone().sub(A)).normalize();
  const up = normal.clone().cross(t), rise = C.clone().sub(A).dot(up);
  const left = D.clone().sub(A).dot(t), right = C.clone().sub(A).dot(t);
  for (let i = 1, n = Math.round(L / step); i < n; i++) {
    const s = (L * i) / n;
    const k = s < left ? s / left : s > right ? (L - s) / (L - right) : 1;
    if (k < 0.06) continue;
    const low = A.clone().addScaledVector(t, s).addScaledVector(normal, 0.012);
    const run = rise * Math.min(1, k), mid = low.addScaledVector(up, run / 2);
    P.add(seam, seamShape, new THREE.Matrix4().makeBasis(t.clone().multiplyScalar(2 * r), up.clone().multiplyScalar(run), normal.clone().multiplyScalar(2 * r)).setPosition(mid));
  }
}

/** Рисува каменна облицовка в шейдъра: редове course × block с тънка фуга; избледнява отдалеч. */
export function ashlar(material, { course = 0.5, block = 1.2, joint = 0.012, tint = 0.07, dark = 0.16, shift = 0 } = {}) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 face = abs(cross(dFdx(vSurface), dFdy(vSurface)));
        float upright = 1.0 - step(max(face.x, face.y), face.z);
        float row = (vSurface.z + ${shift.toFixed(3)}) / ${course.toFixed(3)};
        float col = (face.x > face.y ? vSurface.y : vSurface.x) / ${block.toFixed(3)} + 0.5 * mod(floor(row), 2.0);
        vec2 aa = max(fwidth(vec2(col, row)), vec2(0.0005));
        vec2 dist = abs(fract(vec2(col, row) + 0.5) - 0.5) * vec2(${block.toFixed(3)}, ${course.toFixed(3)});
        vec2 wide = vec2(${joint.toFixed(3)}) + aa * vec2(${block.toFixed(3)}, ${course.toFixed(3)});
        float line = 1.0 - min(smoothstep(${joint.toFixed(3)} * 0.5, wide.x, dist.x), smoothstep(${joint.toFixed(3)} * 0.5, wide.y, dist.y));
        float near = upright * (1.0 - smoothstep(0.10, 0.34, max(aa.x, aa.y)));
        float shade = wHash(vec3(floor(col), floor(row), 5.0)) - 0.5;
        diffuseColor.rgb *= 1.0 + near * (shade * ${tint.toFixed(3)} - ${dark.toFixed(3)} * line);
      }`);
  };
  material.customProgramCacheKey = () => `${key}-ashlar-${course}-${block}-${joint}-${tint}-${dark}-${shift}`;
  return material;
}

/**
 * Затворен контур, прекъснат при врати: gaps е [[номер на стена, от, до], …] в метри по стената.
 * Връща отворени пътища за sweep(…, { closed: false }).
 */
export function gapped(ring, gaps) {
  const n = ring.length, stops = [];
  for (const [i, u0, u1] of gaps) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
    const at = (u) => [ax + (bx - ax) * u / L, ay + (by - ay) * u / L];
    stops.push({ i, u0, u1, a: at(u0), b: at(u1) });
  }
  stops.sort((p, q) => p.i - q.i || p.u0 - q.u0);
  return stops.map((s, k) => {
    const next = stops[(k + 1) % stops.length], path = [s.b];
    let i = s.i;
    if (!(next.i === s.i && next.u0 > s.u1)) do { i = (i + 1) % n; path.push(ring[i]); } while (i !== next.i);
    path.push(next.a);
    return path;
  });
}
