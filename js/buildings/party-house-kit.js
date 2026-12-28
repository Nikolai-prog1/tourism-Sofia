// Партийният дом: общите средства за фасадите (отвори, дограма, зидария, стъпала, балюстради) и
// коринтските капители. Портикът с блока под кулата е в party-house-front.js, кулата в
// party-house-tower.js, крилата и покривите в party-house.js.
//
// Всичко е в оста на сградата: +x към Ларгото (запад), +y на юг, +z нагоре, метри от footprint.at.
// Стената е отворена: лицето ѝ има истински отвори, а стъклото стои навътре в дълбочината им.
// Плочите по фасадата нямат гръб, а гладките камъни са само лица, за да е лек моделът.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=9d1bca7c';

export const tau = Math.PI * 2;
// Общи височини (вписани камери по снимки, вж. party-house.js) и оста на портика и кулата.
export const BASE = 9; // горен ръб на гранитния цокъл
export const ATTIC = 27.7; // горен ръб на атиката на крилата
export const CY = -12.9;

export const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const size = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
export const spin = (axis, a) => new THREE.Matrix4()[`makeRotation${axis}`](a);
export const cube = new THREE.BoxGeometry(1, 1, 1);
export const bead = new THREE.SphereGeometry(1, 6, 4);

/** Геометрия от четириъгълници [a, b, c, d], обратно на часовника гледани отвън; плоски нормали. */
export function quads(list) {
  const position = [], index = [];
  list.forEach((q, i) => {
    position.push(...q.flat());
    index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
  });
  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  flat.setIndex(index);
  flat.computeVertexNormals();
  return flat;
}

/** Повърхност по решетка points[ред][колона]; лицето е към +y, когато редовете вървят нагоре, а колоните към +x. */
export function sheet(points) {
  const n = points[0].length, position = points.flat(2), index = [];
  for (let r = 0; r + 1 < points.length; r++) {
    for (let k = 0; k + 1 < n; k++) {
      const a = r * n + k;
      index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Сглобява [геометрия, матрица] в една индексирана геометрия: еднакъв орнамент за много места. */
export function merge(pieces) {
  const position = [], normal = [], index = [], v = new THREE.Vector3(), m3 = new THREE.Matrix3();
  for (const [g, m] of pieces) {
    const base = position.length / 3, p = g.attributes.position, q = g.attributes.normal;
    m3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      position.push(...v.fromBufferAttribute(p, i).applyMatrix4(m).toArray());
      normal.push(...v.fromBufferAttribute(q, i).applyNormalMatrix(m3).toArray());
    }
    const flip = m.determinant() < 0, list = g.index?.array ?? Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < list.length; i += 3) index.push(base + list[i], base + list[i + (flip ? 2 : 1)], base + list[i + (flip ? 1 : 2)]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Осмостенно тяло с плоски стени: ъгъл е обърнат към Ларгото, както на снимките. */
export function facet(profile) {
  const at = ([r, z], k) => [r * Math.cos(k * tau / 8), r * Math.sin(k * tau / 8), z], list = [];
  for (let i = 0; i + 1 < profile.length; i++) {
    for (let k = 0; k < 8; k++) list.push([at(profile[i], k), at(profile[i], k + 1), at(profile[i + 1], k + 1), at(profile[i + 1], k)]);
  }
  return quads(list);
}

// Единични тела в рамката на стената: u ∈ ±½, навън 0…1, нагоре 0…1.
const FACE = [[-0.5, 1, 0], [-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 0]];
const SIDES = [[[-0.5, 0, 0], [-0.5, 0, 1], [-0.5, 1, 1], [-0.5, 1, 0]], [[0.5, 1, 0], [0.5, 1, 1], [0.5, 0, 1], [0.5, 0, 0]]];
const TOP = [[-0.5, 1, 1], [-0.5, 0, 1], [0.5, 0, 1], [0.5, 1, 1]];
const BOTTOM = [[-0.5, 0, 0], [-0.5, 1, 0], [0.5, 1, 0], [0.5, 0, 0]];
const SLAB = quads([FACE, ...SIDES, TOP, BOTTOM]);
const PLATE = quads([FACE]);
const COVER = quads([TOP]);

/** Плоча върху стената без гръб: център u, долен ръб z, широка w, висока h, от o навън с дебелина d. */
export const slab = (f, mat, u, z, w, h, d, o = 0) => f.parts.add(mat, SLAB, f.matrix(u, o, z).multiply(size(w, d, h)));
/** Само лице, на разстояние o от стената. */
export const plate = (f, mat, u, z, w, h, o) => f.parts.add(mat, PLATE, f.matrix(u, o - 1, z).multiply(size(w, 1, h)));
/** Ламаринена обшивка върху корниз или перваз: тъмна линия по ръба и светла ламарина отгоре. */
export function lid(f, u, z, w, d, o = 0) {
  const m = f.matrix(u, o, z).multiply(size(w, d, 0.05));
  f.parts.add('flash', PLATE, m);
  f.parts.add('roof', COVER, m);
}

const arcPoints = (u, spring, r, n = 10) => Array.from({ length: n + 1 }, (_, i) => [u + r * Math.cos(Math.PI * i / n), spring + r * Math.sin(Math.PI * i / n)]);
/** Контурът на отвор {u, z, w, h, arch}, обратно на часовника. */
const contour = ({ u, z, w, h, arch }) => [[u - w / 2, z], [u + w / 2, z],
  ...(arch ? arcPoints(u, z + h - w / 2, w / 2) : [[u + w / 2, z + h], [u - w / 2, z + h]])];

/** Лице по контур с отвори в равнината на стената, обърнато навън. */
function sheetWithHoles(points, holes) {
  const v2 = (list) => list.map(([a, b]) => new THREE.Vector2(a, b));
  const all = [points, ...holes].flat(), index = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2(points), holes.map((h) => v2([...h].reverse())))) {
    // Отворите се подават обърнати; номерата им се връщат към реда в all.
    const [i, j, k] = [a, b, c].map((n) => {
      let base = points.length;
      if (n < base) return n;
      for (const h of holes) {
        if (n < base + h.length) return base + h.length - 1 - (n - base);
        base += h.length;
      }
      return n;
    });
    const cross = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[j][1] - all[i][1]) * (all[k][0] - all[i][0]);
    index.push(...(cross > 0 ? [i, k, j] : [i, j, k]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(([a, b]) => [a, 0, b]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(all.flatMap(() => [0, 1, 0]), 3));
  g.setIndex(index);
  return g;
}
export const polygon = (f, mat, points, o) => f.parts.own(mat, sheetWithHoles(points, []), f.matrix(0, o, 0));

/** Стена от u0 до u1 и от z0 до z1 с отвори {u, z, w, h, arch, d}; страниците им са дълбоки d. */
export function openWall(f, mat, u0, u1, z0, z1, holes, o = 0, reveal = mat) {
  const outlines = holes.map(contour);
  f.parts.own(mat, sheetWithHoles([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], outlines), f.matrix(0, o, 0));
  const sides = holes.flatMap(({ d }, i) => outlines[i].map(([a, za], k) => {
    const [b, zb] = outlines[i][(k + 1) % outlines[i].length];
    return [[a, 0, za], [a, -d, za], [b, -d, zb], [b, 0, zb]];
  }));
  if (sides.length) f.parts.own(reveal, quads(sides), f.matrix(0, o, 0));
}

/** Дограма в отвор: стъкло на o и бели каси; cols × rows стъкла или кръст с горно крило. */
export function glaze(f, { u, z, w, h, arch }, o, { cols = 2, rows = 0, mat = 'sash' } = {}) {
  const s = 0.07, up = arch ? h - w / 2 : h;
  if (arch) polygon(f, 'glass', contour({ u, z, w, h, arch }), o);
  else plate(f, 'glass', u, z, w, h, o);
  const bar = (a, b, bw, bh) => plate(f, mat, a, b, bw, bh, o + 0.04);
  for (const e of [-1, 1]) bar(u + e * (w - s) / 2, z, s, up);
  bar(u, z, w, s);
  for (let i = 1; i < cols; i++) bar(u - w / 2 + w * i / cols, z, s * 0.8, up);
  if (rows) for (let j = 1; j < rows; j++) bar(u, z + h * j / rows, w, s * 0.6);
  else bar(u, z + (arch ? up - s : h * 0.66), w, s);
  if (arch) {
    const r = w / 2, out = arcPoints(u, z + up, r), inside = arcPoints(u, z + up, r - s).reverse();
    polygon(f, mat, [...out, ...inside], o + 0.04);
  } else bar(u, z + h - s, w, s);
}

/** Каменна рамка около отвор: две страни и горнище, по избор и перваз с обшивка. */
export function surround(f, { u, z, w, h }, { mat = 'trim', b = 0.2, d = 0.1, sill = true, o = 0 } = {}) {
  for (const s of [-1, 1]) slab(f, mat, u + s * (w + b) / 2, z, b, h, d, o);
  slab(f, mat, u, z + h, w + 2 * b, b, d * 1.25, o);
  if (!sill) return;
  slab(f, mat, u, z - 0.17, w + 2 * b + 0.24, 0.17, 0.26, o);
  lid(f, u, z - 0.03, w + 2 * b + 0.24, 0.28, o);
}

/** Камъни на арка: клинове от r0 до r1 около (u, spring); ключовият камък е по-голям. */
export function voussoirs(f, mat, u, spring, r0, r1, o, depth, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1 - i / n) - 0.03, b = Math.PI * (1 - (i + 1) / n) + 0.03;
    const key = i === (n - 1) / 2, r = key ? r1 + 0.25 : r1 - (i % 2) * 0.22;
    const d = depth + (key ? 0.2 : 0.08 + (i % 2) * 0.05), at = (k, t) => [u + k * Math.cos(t), spring + k * Math.sin(t)];
    const p = [at(r0, a), at(r0, b), at(r, b), at(r, a)], list = [[p[0], p[3], p[2], p[1]].map(([x, z]) => [x, d, z])];
    for (let j = 0; j < 4; j++) {
      const [[x, z], [x2, z2]] = [p[j], p[(j + 1) % 4]];
      list.push([[x, 0, z], [x, d, z], [x2, d, z2], [x2, 0, z2]]);
    }
    f.parts.own(mat, quads(list), f.matrix(0, o, 0));
  }
}

/** Стъпала пред стената: n стъпала с височина rise и стъпка tread, широки w. */
export function steps(f, u, w, n, rise, tread, o) {
  for (let i = 0; i < n; i++) slab(f, 'step', u, i * rise, w, rise, (n - i) * tread, o);
}

// Бучарден камък: издадено лице и четири скосени страни.
const BOSS = (() => {
  const e = 0.46, lo = [[-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1]], hi = [[-e, 1, 0.1], [e, 1, 0.1], [e, 1, 0.9], [-e, 1, 0.9]];
  return quads([[hi[0], hi[3], hi[2], hi[1]], ...lo.map((p, i) => [p, hi[i], hi[(i + 1) % 4], lo[(i + 1) % 4]])]);
})();

/**
 * Гранитна зидария от u0 до u1: тъмна основа с отворите holes и редове камъни, които ги заобикалят.
 * rough са бучардени камъни, иначе са гладки. Арката на отвора има around: радиус на камъните ѝ.
 */
export function masonry(f, u0, u1, z0, z1, holes, { course = 0.58, block = 1.35, rough = false } = {}) {
  const o = 0.25, rows = Math.max(1, Math.round((z1 - z0) / course)), ch = (z1 - z0) / rows;
  // Вратата тръгва от пояса: отворът ѝ започва малко над него, за да остане в контура на стената.
  const cut = holes.map((h) => (h.z > z0 ? h : { ...h, z: z0 + 0.02, h: h.z + h.h - z0 - 0.02 }));
  openWall(f, 'joint', u0, u1, z0, z1, cut, o, rough ? 'rough' : 'granite');
  for (let r = 0; r < rows; r++) {
    const za = z0 + r * ch, zb = za + ch;
    let spans = [[u0, u1]];
    for (const h of holes) {
      const spring = h.z + h.h - h.w / 2, side = h.edge ?? 0, top = h.arch ? spring + h.around : h.z + h.h + side;
      if (top <= za + 0.03 || h.z - side >= zb - 0.03) continue;
      // Край арката редът влиза под камъните ѝ, но не и в самия отвор.
      const chord = (radius, z) => Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, z - spring) ** 2));
      const half = h.arch && zb > spring ? Math.max(chord(h.around - 0.12, zb), chord(h.w / 2 + 0.02, za)) : h.w / 2 + side;
      const [a, b] = [h.u - half, h.u + half];
      spans = spans.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y - x > 0.12)));
      // Над и под правоъгълен отвор редът се допълва с нисък камък.
      if (!h.arch) {
        for (const [p, q] of [[za, h.z - side], [h.z + h.h + side, zb]]) {
          if (q - p > 0.05 && q - p < ch) plate(f, rough ? 'rough' : 'granite', h.u, p + 0.02, h.w + 2 * side - 0.04, q - p - 0.03, o + (rough ? 0.15 : 0.06));
        }
      }
    }
    for (const [s, e] of spans) {
      const n = Math.max(1, Math.round((e - s) / block)), bw = (e - s) / n, cuts = [s];
      for (let x = s + (r % 2 && n > 1 ? bw / 2 : bw); x < e - 0.25; x += bw) cuts.push(x);
      cuts.push(e);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const u = (cuts[k] + cuts[k + 1]) / 2, w = cuts[k + 1] - cuts[k] - 0.05;
        if (rough) {
          const d = 0.13 + 0.12 * Math.abs(Math.sin(r * 12.9898 + k * 78.233 + s));
          f.parts.add('rough', BOSS, f.matrix(u, o, za + 0.02).multiply(size(w, d, ch - 0.04)));
        } else plate(f, 'granite', u, za + 0.025, w, ch - 0.05, o + 0.06);
      }
    }
  }
}

const baluster = lathe([[0.42, 0], [0.42, 0.1], [0.28, 0.18], [0.52, 0.42], [0.26, 0.74], [0.42, 0.9], [0.42, 1]], 6);
/** Балюстрада по стената от u0 до u1 с височина h; o е оста ѝ. */
export function balustrade(f, u0, u1, z, h, o, depth = 0.32) {
  const m = (u0 + u1) / 2, L = u1 - u0, n = Math.max(2, Math.round(L / 0.3));
  f.box('trim', m, o, z, L, depth, 0.15);
  f.box('trim', m, o, z + h - 0.16, L, depth + 0.06, 0.16);
  for (let i = 0; i < n; i++) f.shape('trim', baluster, u0 + L * (i + 0.5) / n, o, z + 0.15, [0.2, 0.2, h - 0.31]);
}

// Коринтските капители: акантови листа с подвит връх, волути под ъглите на абака и розетки.
const leaf = (() => {
  const out = [0, 0.05, 0.1, 0.34, 0.42], z = [0, 0.45, 0.8, 1, 0.86], w = [0.42, 0.5, 0.44, 0.27, 0.1];
  return sheet(z.map((h, i) => [-1, 0, 1].map((s) => [s * w[i], out[i] + (s ? 0 : 0.07), h])));
})();
const volute = merge([[new THREE.TorusGeometry(0.72, 0.28, 4, 9), spin('X', Math.PI / 2)], [bead, size(0.3, 0.36, 0.3)]]);
/** Място върху камбаната: ъгъл a, радиус r, височина z; лицето на детайла е навън. */
const around = (a, r, z) => spin('Z', a - Math.PI / 2).multiply(move(0, r, z));

// За колона с долен радиус 1 капителът е висок 2,4.
export const corinthian = (() => {
  const p = [[lathe([[0.86, 0], [1, 0.05], [0.86, 0.12], [0.88, 0.9], [1.02, 1.8], [1.08, 2.05]], 18), move(0, 0, 0)]];
  const side = [[1.17, -1.03], [1.02, 0], [1.17, 1.03]], ring = [];
  for (let i = 0; i < 4; i++) for (const [x, y] of side) ring.push([x, y, i]);
  const corner = (k, s, z) => {
    const [x, y, i] = ring[k % 12], a = i * tau / 4;
    return [s * (x * Math.cos(a) - y * Math.sin(a)), s * (x * Math.sin(a) + y * Math.cos(a)), z];
  };
  const abacus = [];
  for (let k = 0; k < 12; k++) {
    abacus.push([corner(k, 0.95, 2.06), corner(k + 1, 0.95, 2.06), corner(k + 1, 1, 2.4), corner(k, 1, 2.4)],
      [corner(k, 0.95, 2.06), corner(k, 0.5, 2.06), corner(k + 1, 0.5, 2.06), corner(k + 1, 0.95, 2.06)]);
  }
  p.push([quads(abacus), move(0, 0, 0)]);
  for (let k = 0; k < 8; k++) {
    p.push([leaf, around(k * tau / 8, 0.86, 0.12).multiply(size(0.74, 0.8, 0.86))],
      [leaf, around((k + 0.5) * tau / 8, 0.88, 0.62).multiply(size(0.7, 0.85, 0.9))]);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * tau / 4;
    p.push([volute, around(a, 1.3, 1.8).multiply(spin('Z', Math.PI / 2)).multiply(size(0.27, 0.42, 0.27))],
      [bead, around(k * tau / 4, 1.04, 2.2).multiply(size(0.16, 0.1, 0.16))]);
    for (const s of [-1, 1]) p.push([volute, around(k * tau / 4 + s * 0.2, 1.02, 1.8).multiply(size(0.16, 0.3, 0.16))]);
  }
  return merge(p);
})();

// Капител на пиластър с ширина 1 и височина 1,2 в рамката на стената.
export const flatCapital = (() => {
  const p = [[SLAB, size(1.04, 0.1, 0.05)], [SLAB, move(0, 0, 0.05).multiply(size(0.9, 0.05, 0.97))],
    [SLAB, move(0, 0, 1.03).multiply(size(1.22, 0.24, 0.17))], [bead, move(0, 0.22, 1.11).multiply(size(0.09, 0.06, 0.08))]];
  for (const x of [-0.33, 0, 0.33]) p.push([leaf, move(x, 0.05, 0.05).multiply(size(0.36, 0.42, 0.45))]);
  for (const x of [-0.5, -0.17, 0.17, 0.5]) p.push([leaf, move(x, 0.05, 0.33).multiply(size(0.32, 0.42, 0.46))]);
  for (const s of [-1, 1]) {
    p.push([volute, move(s * 0.47, 0.1, 0.9).multiply(size(0.14, 0.26, 0.14))], [volute, move(s * 0.13, 0.08, 0.9).multiply(size(0.085, 0.2, 0.085))]);
  }
  return merge(p);
})();
