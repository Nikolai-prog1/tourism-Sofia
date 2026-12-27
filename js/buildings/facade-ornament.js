// Пластика за подробните сгради: държавният герб, вази, фенери, знамена на стена, ключови
// камъни. Всяка фигура е една геометрия, която се ползва многократно (f.shape / P.at).
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=1337b760';
import { fuse, tube } from './facade-parts.js?v=1337b760';

const tau = Math.PI * 2;
const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 12, 9);
const bead = new THREE.SphereGeometry(1, 7, 5);
const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const RX = (a) => new THREE.Matrix4().makeRotationX(a);
const RY = (a) => new THREE.Matrix4().makeRotationY(a);
const RZ = (a) => new THREE.Matrix4().makeRotationZ(a);

/** Плосък силует [[x, z], …] с дебелина d, излизащ към +y. */
export function relief(points, d = 0.08, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))),
    bevel ? { depth: Math.max(0.001, d - bevel), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }
      : { depth: d, bevelEnabled: false }).rotateX(Math.PI / 2);
  return g.translate(0, d, 0);
}

// Дъбов/акантов лист: връх нагоре, височина 1, ширина 0,7.
export const leaf = (() => {
  const half = [[0.05, 0], [0.12, 0.12], [0.26, 0.18], [0.2, 0.3], [0.34, 0.42], [0.25, 0.52], [0.31, 0.68], [0.17, 0.76], [0.12, 0.92]];
  return fuse([[relief([[-0.05, 0], ...half, [0, 1], ...half.slice(1).reverse().map(([x, z]) => [-x, z])], 0.07)],
    [cube, M(0, 0.08, 0.45).multiply(S(0.035, 0.05, 0.85))]]);
})();

/** Изправен лъв (щитодържател) с лице към −x: тяло, грива, лапи и опашка. */
const lion = (() => {
  const p = [[tube([[1.02, 0.1, 0.16, 0.1], [0.98, 0.13, 0.3, 0.19], [0.84, 0.15, 0.52, 0.15], [0.74, 0.17, 0.74, 0.19], [0.68, 0.19, 0.94, 0.15]], 10)],
    [ball, M(0.6, 0.23, 1.06).multiply(S(0.13, 0.12, 0.13))], [ball, M(0.49, 0.25, 1.02).multiply(S(0.08, 0.07, 0.06))],
    [tube([[0.94, 0.15, 0.24, 0.13], [0.8, 0.19, 0.06, 0.09], [0.86, 0.18, -0.12, 0.055], [0.7, 0.2, -0.17, 0.05]], 8)],
    [tube([[1.06, 0.09, 0.24, 0.12], [1.1, 0.1, 0.02, 0.08], [1.18, 0.09, -0.14, 0.05], [1.04, 0.11, -0.2, 0.045]], 8)],
    [tube([[0.7, 0.2, 0.8, 0.09], [0.52, 0.24, 0.74, 0.065], [0.4, 0.23, 0.84, 0.05]], 8)],
    [tube([[0.72, 0.19, 0.66, 0.08], [0.56, 0.23, 0.52, 0.06], [0.4, 0.22, 0.54, 0.05]], 8)],
    [tube([[1.08, 0.09, 0.22, 0.04], [1.24, 0.08, 0.12, 0.035], [1.38, 0.08, 0.28, 0.035], [1.3, 0.08, 0.52, 0.035],
      [1.18, 0.08, 0.66, 0.035], [1.26, 0.09, 0.82, 0.04]], 6)], [ball, M(1.33, 0.1, 0.86).multiply(S(0.09, 0.07, 0.12))]];
  for (let i = 0; i < 16; i++) {
    const a = i * 0.72, r = 0.13 + 0.006 * i;
    p.push([bead, M(0.7 + r * Math.cos(a), 0.2 + 0.05 * Math.sin(a * 1.7), 0.92 + r * Math.sin(a) - 0.004 * i).multiply(RY(-a)).multiply(S(0.045, 0.05, 0.1))]);
  }
  return fuse(p);
})();

/**
 * Гербът на България: щит с лъв, корона, два лъва щитодържатели, дъбови клонки и лента.
 * Широк е около 2,9 и висок около 2,5 при мащаб 1; нулата е средата на щита, лицето е +y.
 */
export const crest = (() => {
  const shield = [[-0.42, 0.62], [-0.44, 0.1], [-0.36, -0.2], [-0.18, -0.42], [0, -0.52], [0.18, -0.42], [0.36, -0.2], [0.44, 0.1], [0.42, 0.62], [0.2, 0.57], [0, 0.62], [-0.2, 0.57]];
  const p = [[relief(shield, 0.2, 0.04)], [lion, M(-0.42, 0.13, -0.27).multiply(S(0.52, 0.45, 0.66))],
    [lion, M(-0.02, 0, -0.42)], [lion, M(0.02, 0, -0.42).multiply(S(-1, 1, 1))]];
  // Короната: обръч, пет дъги, ябълка и кръст.
  p.push([lathe([[0.27, 0], [0.3, 0.02], [0.3, 0.1], [0.27, 0.12]], 20), M(0, 0.16, 0.7)]);
  for (let k = 0; k < 8; k++) {
    const a = k * tau / 8, c = Math.cos(a), s = Math.sin(a);
    p.push([tube([[0.27 * c, 0.16 + 0.27 * s, 0.8, 0.035], [0.35 * c, 0.16 + 0.35 * s, 0.97, 0.035], [0.22 * c, 0.16 + 0.22 * s, 1.1, 0.03], [0.02 * c, 0.16 + 0.02 * s, 1.12, 0.03]], 5)],
      [bead, M(0.3 * c, 0.16 + 0.3 * s, 0.76).multiply(S(0.04, 0.04, 0.04))],
      [leaf, M(0.27 * c, 0.16 + 0.27 * s, 0.8).multiply(RZ(a - Math.PI / 2)).multiply(S(0.16, 0.4, 0.16))]);
  }
  p.push([ball, M(0, 0.16, 1.17).multiply(S(0.06, 0.06, 0.06))], [cube, M(0, 0.16, 1.29).multiply(S(0.03, 0.03, 0.16))], [cube, M(0, 0.16, 1.31).multiply(S(0.12, 0.03, 0.03))]);
  // Клонките под лъвовете и лентата с девиза.
  for (const s of [-1, 1]) {
    p.push([tube([[0, 0.1, -0.62, 0.035], [s * 0.5, 0.11, -0.56, 0.035], [s * 1.05, 0.1, -0.48, 0.03], [s * 1.4, 0.08, -0.34, 0.02]], 5)]);
    for (const [x, z, a, k] of [[0.14, -0.6, 0.9, 0.34], [0.34, -0.6, 1.3, 0.34], [0.6, -0.56, 0.5, 0.3], [0.7, -0.55, 1.7, 0.32], [0.95, -0.5, 0.6, 0.3],
      [1.05, -0.49, 1.6, 0.32], [1.25, -0.42, 0.5, 0.3], [1.3, -0.4, 1.35, 0.32], [1.38, -0.34, 0.9, 0.3]]) {
      p.push([leaf, M(s * x, 0.12, z).multiply(RY(s * a)).multiply(S(k, 0.7, k))]);
    }
    const w = [[0, -0.86], [0.4, -0.84], [0.78, -0.72], [1.02, -0.6]], h = 0.17;
    p.push([relief([...w.map(([x, z]) => [s * x, z - h / 2]), ...w.slice().reverse().map(([x, z]) => [s * x, z + h / 2])].slice(0)[s > 0 ? 'slice' : 'reverse'](), 0.2)],
      [relief([[s * 0.86, -0.92], [s * 1.2, -0.72], [s * 1.12, -0.6], [s * 1.26, -0.5], [s * 0.92, -0.62]][s > 0 ? 'slice' : 'reverse'](), 0.12)]);
  }
  return fuse(p);
})();

/** Широка чаша-кратер с две дръжки: височина 1, радиус 0,62. */
export const krater = fuse([[cube, M(0, 0, 0.06).multiply(S(0.5, 0.5, 0.12))],
  [lathe([[0.2, 0.12], [0.2, 0.17], [0.1, 0.24], [0.11, 0.33], [0.2, 0.38], [0.42, 0.46], [0.5, 0.57], [0.47, 0.68], [0.45, 0.8], [0.52, 0.9], [0.62, 0.94], [0.62, 1], [0.5, 0.99], [0.001, 0.9]], 28)],
  ...[-1, 1].map((s) => [tube([[s * 0.42, 0, 0.5, 0.035], [s * 0.6, 0, 0.5, 0.04], [s * 0.7, 0, 0.66, 0.04], [s * 0.64, 0, 0.82, 0.035], [s * 0.5, 0, 0.86, 0.03]], 6)]),
  ...Array.from({ length: 16 }, (_, k) => [bead, RZ(k * tau / 16).multiply(M(0.4, 0, 0.47)).multiply(S(0.09, 0.05, 0.08))])]);

/** Амфора с капак и дръжки: височина 1. */
export const amphora = fuse([[cube, M(0, 0, 0.05).multiply(S(0.4, 0.4, 0.1))],
  [lathe([[0.16, 0.1], [0.16, 0.13], [0.08, 0.18], [0.09, 0.24], [0.2, 0.34], [0.3, 0.5], [0.33, 0.64], [0.29, 0.74], [0.17, 0.8], [0.17, 0.86], [0.25, 0.9], [0.25, 0.94], [0.15, 0.96], [0.001, 1]], 24)],
  ...[-1, 1].map((s) => [tube([[s * 0.27, 0, 0.58, 0.03], [s * 0.42, 0, 0.62, 0.035], [s * 0.42, 0, 0.78, 0.035], [s * 0.24, 0, 0.88, 0.03]], 6)]),
  ...Array.from({ length: 14 }, (_, k) => [bead, RZ(k * tau / 14).multiply(M(0.3, 0, 0.5)).multiply(S(0.03, 0.06, 0.13))])]);

/** Ключов камък с волута и акант: ширина 1, височина 1,3, издаден до 0,8. */
export const keystone = fuse([[relief([[-0.36, 0], [0.36, 0], [0.5, 1.1], [-0.5, 1.1]], 0.42)], [cube, M(0, 0.36, 1.2).multiply(S(1.24, 0.72, 0.2))],
  [cube, M(0, 0.3, 1.06).multiply(S(1.06, 0.6, 0.1))], [leaf, M(0, 0.4, 0.06).multiply(RX(-0.12)).multiply(S(0.95, 2, 0.8))],
  ...[-1, 1].flatMap((s) => [[new THREE.TorusGeometry(0.17, 0.06, 5, 14).rotateX(Math.PI / 2), M(s * 0.36, 0.44, 0.9)],
    [tube([[s * 0.36, 0.42, 0.72, 0.05], [s * 0.3, 0.44, 0.4, 0.045], [s * 0.24, 0.42, 0.1, 0.05]], 5)]])]);

/** Медальон: пръстен с розетка, радиус 1. */
export const medallion = fuse([[new THREE.TorusGeometry(0.9, 0.1, 6, 32).rotateX(Math.PI / 2), M(0, 0.05, 0)],
  [new THREE.CylinderGeometry(0.82, 0.82, 0.06, 28), M(0, 0.03, 0)],
  ...Array.from({ length: 8 }, (_, k) => [leaf, M(0, 0.06, 0).multiply(RY(k * tau / 8)).multiply(M(0, 0, 0.1)).multiply(S(0.55, 1.2, 0.6))]), [ball, M(0, 0.1, 0).multiply(S(0.16, 0.12, 0.16))]]);

const lanternIron = (() => {
  // Четиристранен фенер: скоби по ръбовете, шапка, корона и връх. Дъното е в нулата, височина 1.
  const p = [[lathe([[0.02, -0.1], [0.12, -0.04], [0.15, 0.02], [0.15, 0.05]], 8)], [lathe([[0.42, 0.64], [0.44, 0.68], [0.3, 0.8], [0.12, 0.86], [0.12, 0.9], [0.17, 0.92], [0.03, 1.02], [0.02, 1.12]], 4).rotateZ(tau / 8)]];
  for (let k = 0; k < 4; k++) {
    const a = tau / 8 + k * tau / 4, c = Math.cos(a), s = Math.sin(a);
    p.push([tube([[0.15 * c, 0.15 * s, 0.04, 0.018], [0.39 * c, 0.39 * s, 0.65, 0.02]], 4)], [leaf, M(0.38 * c, 0.38 * s, 0.66).multiply(RZ(a - Math.PI / 2)).multiply(S(0.16, 0.4, 0.16))]);
  }
  return fuse(p);
})();
const lanternGlass = lathe([[0.13, 0.05], [0.36, 0.64]], 4).rotateZ(tau / 8);

/** Уличен чугунен фенер от (x, y, z): стълб с пояси, n рамена със завитъци и фенер на върха. */
export function lamppost(P, x, y, z, h, { arms = 4, reach = 0.75, size = 0.8, top = true, iron = 'iron', glass = 'lamp', turn = 0 } = {}) {
  const r = h / 42;
  P.own(iron, lathe([[r * 3.6, 0], [r * 3.6, h * 0.015], [r * 2.9, h * 0.03], [r * 2.6, h * 0.06], [r * 2.6, h * 0.17], [r * 3, h * 0.18], [r * 2.1, h * 0.2],
    [r * 1.9, h * 0.28], [r * 2.4, h * 0.29], [r * 2.4, h * 0.305], [r * 1.5, h * 0.33], [r * 1.3, h * 0.5], [r * 1.2, h * 0.68], [r * 1.9, h * 0.69], [r * 1.9, h * 0.71], [r, h * 0.73], [r, h * 0.86], [0.001, h * 0.87]], 14), M(x, y, z));
  const lantern = (dx, dy, dz, k) => { P.at(iron, lanternIron, x + dx, y + dy, z + dz, k); P.at(glass, lanternGlass, x + dx, y + dy, z + dz, k); };
  for (let k = 0; k < arms; k++) {
    const a = turn + k * tau / arms, c = Math.cos(a), s = Math.sin(a), at = (d, zz, w) => [x + d * c, y + d * s, z + zz, w];
    P.own(iron, tube([at(0, h * 0.7, r * 0.9), at(reach * 0.35, h * 0.665, r * 0.8), at(reach * 0.75, h * 0.675, r * 0.75), at(reach, h * 0.715, r * 0.7), at(reach, h * 0.75, r * 0.7)], 6), new THREE.Matrix4());
    P.own(iron, tube(Array.from({ length: 12 }, (_, i) => { const q = 0.6 + i * 0.52, w = reach * 0.19 * (1 - i / 14); return at(reach * 0.45 + w * Math.cos(q), h * 0.715 + w * Math.sin(q), r * 0.45); }), 4), new THREE.Matrix4());
    lantern(reach * c, reach * s, h * 0.76, size);
  }
  if (top) lantern(0, 0, h * 0.87, size);
}

/** Знаме на наклонен пилон до стената f: платното пада на дипли. */
export function wallFlag(f, u, o, z, { length = 2.1, cloth = 1.55, colors = ['white', 'green', 'red'], pole = 'iron' } = {}) {
  const P = f.parts, out = length * 0.38, up = length * 0.92, foot = [...f.point(u, o), z], tip = [...f.point(u, o + out), z + up];
  P.rod(pole, foot, tip, 0.022);
  P.world.sphere(pole, ...tip, 0.05);
  f.box(pole, u, o + 0.03, z - 0.12, 0.12, 0.08, 0.24);
  const n = 12, rows = 6;
  colors.forEach((mat, k) => {
    const pos = [], index = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= n / colors.length; i++) {
        const s = (k * n / colors.length + i) / n, t = j / rows, q = 1 - s * 0.62;
        const wide = 0.34 * (0.35 + 0.65 * t), zz = z + up * q - 0.05 - t * cloth * (1 - 0.18 * s);
        const [px, py] = f.point(u + (s - 0.5) * wide * 1.5 + 0.03 * Math.sin(t * 5 + s * 9), o + out * q + 0.09 * Math.sin(s * 13) * t + 0.02);
        pos.push(px, py, Math.max(z - 0.4, zz));
      }
    }
    const w = n / colors.length + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    P.own(mat, g, new THREE.Matrix4());
  });
}

/** Двукрила врата от масив: каса, табли, остъклени полета, бравa. Отворът е w × h от z. */
export function leafDoor(f, u, z, w, h, { o = -0.3, wood = 'wood', dark = 'woodDark', glass = 'glass', metal = 'bronze', pane = [0.36, 0.72] } = {}) {
  f.box(dark, u, o - 0.04, z, w, 0.08, h);
  for (const s of [-1, 1]) f.box(wood, u + s * (w / 2 - 0.05), o + 0.06, z, 0.1, 0.16, h);
  f.box(wood, u, o + 0.06, z + h - 0.1, w, 0.16, 0.1);
  const lw = w / 2 - 0.12, H = h - 0.12;
  for (const s of [-1, 1]) {
    const c = u + s * (lw / 2 + 0.01), field = (a, b, mat) => {
      const zz = z + H * a, hh = H * (b - a);
      f.box(mat, c, o + 0.015, zz, lw - 0.3, 0.03, hh);
      f.panel(wood, [[c - lw / 2 + 0.1, zz - 0.05], [c + lw / 2 - 0.1, zz - 0.05], [c + lw / 2 - 0.1, zz + hh + 0.05], [c - lw / 2 + 0.1, zz + hh + 0.05]], o, 0.085, 0,
        [[[c - lw / 2 + 0.16, zz], [c - lw / 2 + 0.16, zz + hh], [c + lw / 2 - 0.16, zz + hh], [c + lw / 2 - 0.16, zz]]]);
      if (mat === wood) f.box(wood, c, o + 0.035, zz + 0.07, lw - 0.46, 0.05, hh - 0.14);
    };
    f.box(wood, c, o, z, lw, 0.05, H);
    field(0.05, 0.15, wood); field(0.2, pane[0] - 0.05, wood); field(pane[0], pane[1], glass); field(pane[1] + 0.05, 0.84, wood); field(0.88, 0.96, wood);
    f.box(metal, u + s * 0.07, o + 0.1, z + 0.98, 0.035, 0.05, 0.24);
  }
  f.box(wood, u, o + 0.05, z, 0.07, 0.12, H);
}

/** Тяло с дипли: сечения [x, y, z, rx, ry], folds гънки с дълбочина deep. */
export function draped(sections, { folds = 11, deep = 0.09, segments = 44 } = {}) {
  const pos = [], index = [];
  sections.forEach(([x, y, z, rx, ry], i) => {
    for (let j = 0; j < segments; j++) {
      const a = tau * j / segments, k = 1 + deep * Math.cos(folds * a + 0.5 * Math.sin(i * 0.9)) * Math.min(1, (sections.length - 1 - i) / 3);
      pos.push(x + rx * k * Math.cos(a), y + ry * k * Math.sin(a), z);
      if (!i) continue;
      const p = i * segments + j, q = i * segments + (j + 1) % segments;
      index.push(p - segments, q - segments, q, p - segments, q, p);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const head = (x, y, z, r = 0.062) => [[ball, M(x, y, z).multiply(S(r, r * 1.08, r * 1.25))], [ball, M(x, y - r * 0.25, z + r * 0.3).multiply(S(r * 1.12, r * 1.05, r * 1.1))],
  [bead, M(x, y + r * 1.05, z).multiply(S(r * 0.18, r * 0.3, r * 0.3))]];

/** Права фигура в дълга дреха с кораб в ръце (св. Николай). Височина 1, лице към +y. */
export const saint = fuse([[draped([[0, 0, 0, 0.17, 0.13], [0, 0, 0.12, 0.155, 0.12], [0, 0.005, 0.3, 0.14, 0.11], [0, 0.01, 0.45, 0.145, 0.105], [0, 0, 0.6, 0.15, 0.1], [0, 0, 0.7, 0.16, 0.095], [0, 0, 0.78, 0.15, 0.085], [0, 0, 0.82, 0.07, 0.06]])],
  ...head(0, 0.015, 0.905), [ball, M(0, 0.055, 0.845).multiply(S(0.055, 0.04, 0.085))],
  ...[-1, 1].flatMap((s) => [[tube([[s * 0.14, 0, 0.76, 0.05], [s * 0.18, 0.04, 0.6, 0.048], [s * 0.1, 0.13, 0.53, 0.035], [s * 0.03, 0.16, 0.54, 0.028]], 8)],
    [draped([[s * 0.165, 0.03, 0.18, 0.035, 0.05], [s * 0.17, 0.03, 0.35, 0.05, 0.055], [s * 0.175, 0.03, 0.55, 0.05, 0.05], [s * 0.17, 0.03, 0.62, 0.03, 0.03]], { folds: 5, deep: 0.16, segments: 20 })]]),
  [relief([[-0.12, 0.53], [0.12, 0.53], [0.17, 0.6], [-0.17, 0.6]], 0.06), M(0, 0.12, 0)], [cube, M(0, 0.15, 0.68).multiply(S(0.012, 0.012, 0.18))], [relief([[0.01, 0.62], [0.11, 0.64], [0.01, 0.75]], 0.015), M(0, 0.145, 0)]]);

/** Седнала полегнала фигура: дължина 1,2 по x, лице към +y, облегната до щита в +x. */
export const recliner = fuse([[draped([[0.42, 0.08, 0.02, 0.13, 0.13], [0.41, 0.08, 0.15, 0.12, 0.11], [0.4, 0.07, 0.3, 0.1, 0.085], [0.39, 0.06, 0.42, 0.12, 0.085], [0.38, 0.06, 0.5, 0.05, 0.05]], { folds: 8, deep: 0.08, segments: 28 })],
  ...head(0.38, 0.08, 0.6, 0.066), [tube([[0.4, 0.1, 0.1, 0.12], [0.15, 0.18, 0.16, 0.105], [-0.1, 0.16, 0.13, 0.085], [-0.4, 0.13, 0.06, 0.055], [-0.6, 0.13, 0.05, 0.04]], 10)],
  [tube([[0.38, 0.02, 0.1, 0.12], [0.12, 0.04, 0.11, 0.1], [-0.15, 0.05, 0.09, 0.08], [-0.5, 0.06, 0.05, 0.05]], 10)],
  [tube([[0.3, 0.07, 0.44, 0.05], [0.16, 0.12, 0.33, 0.042], [0.22, 0.2, 0.22, 0.034]], 8)], [tube([[0.48, 0.08, 0.44, 0.05], [0.62, 0.12, 0.36, 0.042], [0.74, 0.12, 0.42, 0.034]], 8)]]);

/** Картуш с корона (градски или банков знак): ширина 0,7, височина 1. */
export const cartouche = fuse([[relief([[-0.3, 0.72], [-0.34, 0.45], [-0.27, 0.2], [-0.1, 0.04], [0, 0], [0.1, 0.04], [0.27, 0.2], [0.34, 0.45], [0.3, 0.72], [0.12, 0.68], [0, 0.72], [-0.12, 0.68]], 0.2, 0.03)],
  [lathe([[0.17, 0.78], [0.2, 0.8], [0.2, 0.86], [0.17, 0.88]], 16), M(0, 0.1, 0)],
  ...Array.from({ length: 5 }, (_, k) => [cube, M(-0.15 + k * 0.075, 0.18, 0.93).multiply(S(0.045, 0.1, 0.1))]),
  ...[-1, 1].flatMap((s) => [[leaf, M(s * 0.3, 0.1, 0.1).multiply(RY(s * 0.5)).multiply(S(0.3, 1.2, 0.45))], [leaf, M(s * 0.32, 0.1, 0.42).multiply(RY(s * 0.3)).multiply(S(0.28, 1.2, 0.4))]]),
  [tube([[-0.12, 0.24, 0.55, 0.03], [0, 0.26, 0.42, 0.045], [0.1, 0.25, 0.28, 0.035]], 6)], [ball, M(-0.13, 0.25, 0.58).multiply(S(0.05, 0.04, 0.05))]]);
