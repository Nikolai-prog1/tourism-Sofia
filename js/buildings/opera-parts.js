// Софийската опера: колонадата към ул. „Врабча“ – йонийските колони, фризът с фигурите, щитовете
// с театралните маски, вратите и стълбището. Мерките са от снимките, описани в opera.js.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=b5f5cdc6';
import { atticBase, fuse, glaze, ionic, pierced, sweep, trim, tube } from './facade-parts.js?v=b5f5cdc6';
import { relief, wallFlag } from './facade-ornament.js?v=b5f5cdc6';
import { FLOOR, MAIN, X, Y } from './opera.js?v=b5f5cdc6';

const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 8, 6);
const petal = new THREE.SphereGeometry(1, 6, 4);
const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const RY = (a) => new THREE.Matrix4().makeRotationY(a);

const AXES = Array.from({ length: 10 }, (_, i) => -18 + 3 * i);
const CY = -34.35, R = 0.6, NECK = 11.86, ARCH = 12.9, FRIEZE = 14.82, BED = 16.92;

/** Конзола на главния корниз: S-образен профил с канелюри, нулата е горе до стената. */
export const modillion = (() => {
  const side = [[0, 0], [0.86, 0], [0.88, -0.06], [0.8, -0.15], [0.66, -0.15], [0.5, -0.12], [0.36, -0.17], [0.24, -0.27], [0.12, -0.34], [0, -0.35]];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([o, z]) => new THREE.Vector2(o, z))), { depth: 0.3, bevelEnabled: false })
    .applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.15, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  const ribs = [-0.08, 0.08].map((x) => [tube([[x, 0.7, -0.15, 0.028], [x, 0.5, -0.125, 0.028], [x, 0.3, -0.21, 0.028], [x, 0.1, -0.35, 0.028]], 3)]);
  return fuse([[g], ...ribs, [new THREE.CylinderGeometry(0.085, 0.085, 0.34, 8).rotateZ(Math.PI / 2), M(0, 0.8, -0.085)], [cube, M(0, 0.44, 0.02).multiply(S(0.38, 0.92, 0.05))]]);
})();

/** Стъбло от шест барабана с тънки фуги и пръстен под капитела: радиус 1 долу, височина 1. */
const drums = (() => {
  const r = (t) => 1 - 0.14 * Math.max(0, (t - 0.12) / 0.88) ** 1.5, p = [[1.06, 0], [1.06, 0.01], [1, 0.022]];
  for (let i = 1; i < 9; i++) { const t = i * 0.108, k = r(t); p.push([k, t - 0.0016], [k - 0.022, t - 0.0006], [k - 0.022, t + 0.0006], [k, t + 0.0016]); }
  p.push([0.868, 0.955], [0.93, 0.958], [0.945, 0.965], [0.93, 0.972], [0.87, 0.975], [0.86, 1]);
  return lathe(p, 30);
})();

/** Цветът в окото на волутата. */
const flower = fuse([[ball, M(0, 0.05, 0).multiply(S(0.045, 0.04, 0.045))], ...Array.from({ length: 5 }, (_, k) => {
  const a = k * Math.PI * 0.4 + 0.3;
  return [petal, M(0.1 * Math.cos(a), 0.03, 0.1 * Math.sin(a)).multiply(RY(-a)).multiply(S(0.075, 0.03, 0.048))];
})]);

/** Полукапител за пиластър: две волути с възглавница и ехин, ширина 2,8 и височина 1,3 като ionic. */
export const halfIonic = (() => {
  const p = [[cube, M(0, 0, 0.8).multiply(S(2.5, 2.16, 0.34))], [cube, M(0, 0, 1.03).multiply(S(2.66, 2.4, 0.12))], [cube, M(0, 0, 1.19).multiply(S(2.86, 2.6, 0.2))],
    [cube, M(0, 0, 0.3).multiply(S(1.9, 2.0, 0.5))]];
  for (const s of [-1, 1]) {
    p.push([new THREE.CylinderGeometry(0.6, 0.6, 2.2, 16), M(s * 1.12, 0, 0.36)], [new THREE.TorusGeometry(0.52, 0.075, 4, 16).rotateX(Math.PI / 2), M(s * 1.12, 1.1, 0.36)],
      [new THREE.TorusGeometry(0.29, 0.06, 4, 12).rotateX(Math.PI / 2), M(s * 1.09, 1.1, 0.37)], [ball, M(s * 1.1, 1.1, 0.36).multiply(S(0.12, 0.1, 0.12))]);
  }
  for (const x of [-0.42, 0, 0.42]) p.push([ball, M(x, 1.08, 0.52).multiply(S(0.15, 0.13, 0.22))]);
  return fuse(p);
})();

// ——— Маските

const shieldShape = [[-0.46, 0.98], [-0.52, 0.86], [-0.44, 0.62], [-0.5, 0.36], [-0.36, 0.14], [-0.12, 0.06], [0, -0.04], [0.12, 0.06], [0.36, 0.14], [0.5, 0.36], [0.44, 0.62], [0.52, 0.86], [0.46, 0.98], [0.26, 0.93], [0, 1.02], [-0.26, 0.93]];
/** Лице: smile > 0 комедия, < 0 трагедия, 0 спокойна муза; hair и beard добавят къдрици. */
function mask(smile, { hair = true, beard = false } = {}) {
  const p = [[relief(shieldShape, 0.13, 0.03)], [ball, M(0, 0.17, 0.5).multiply(S(0.2, 0.15, 0.27))], [ball, M(0, 0.3, 0.5).multiply(S(0.035, 0.06, 0.075))],
    [tube([[0, 0.27, 0.6, 0.022], [0, 0.32, 0.47, 0.032]], 5)]];
  for (const s of [-1, 1]) {
    p.push([ball, M(s * 0.085, 0.285, 0.56).multiply(S(0.045, 0.03, 0.026))], [ball, M(s * 0.12, 0.25, 0.44).multiply(S(0.06, 0.05, 0.06))],
      [tube([[s * 0.03, 0.3, 0.61 + 0.02 * smile, 0.02], [s * 0.09, 0.3, 0.63 - 0.01 * smile, 0.024], [s * 0.17, 0.24, 0.6 - 0.05 * smile, 0.018]], 5)]);
  }
  const k = 0.05 * smile, open = smile ? 0.03 : 0.012;
  p.push([tube([[-0.1, 0.25, 0.36 + k, 0.016], [0, 0.295, 0.37 - k * 0.2, 0.02], [0.1, 0.25, 0.36 + k, 0.016]], 5)],
    [tube([[-0.1, 0.25, 0.36 + k, 0.016], [0, 0.29, 0.36 - k - open, 0.024], [0.1, 0.25, 0.36 + k, 0.016]], 5)]);
  if (hair) for (let i = 0; i < 11; i++) { const a = -0.25 + (i / 10) * (Math.PI + 0.5); p.push([ball, M(0.215 * Math.cos(a), 0.18, 0.53 + 0.25 * Math.sin(a)).multiply(S(0.062, 0.07, 0.062))]); }
  if (beard) for (let i = 0; i < 7; i++) p.push([tube([[-0.12 + 0.04 * i, 0.24, 0.32, 0.026], [-0.09 + 0.03 * i, 0.25, 0.2, 0.018]], 4)]);
  return fuse(p);
}
const masks = [mask(0), mask(1), mask(-1, { hair: false, beard: true }), mask(1, { hair: false })];

/** Триглифна конзола под корниза на вратата. */
const bracket = fuse([[relief([[-0.15, 0], [0.15, 0], [0.18, 0.62], [-0.18, 0.62]], 0.12)], [cube, M(0, 0.13, 0.67).multiply(S(0.44, 0.26, 0.1))],
  ...[-0.09, 0, 0.09].map((x) => [tube([[x, 0.1, 0.03, 0.03], [x * 1.05, 0.13, 0.2, 0.034], [x * 1.1, 0.14, 0.42, 0.036], [x * 1.15, 0.22, 0.56, 0.036]], 5)]),
  [new THREE.CylinderGeometry(0.075, 0.075, 0.36, 10).rotateZ(Math.PI / 2), M(0, 0.17, 0.56)], [new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10).rotateZ(Math.PI / 2), M(0, 0.12, 0.06)]]);

// ——— Фризът: фигури с височина 1, релефни към +y

/**
 * Човек от стави [x, z]: таз, шия, глава; колене, стъпала, лакти и длани са по двойки.
 * skirt е ширина на пола, cap е каскет, extra са допълнителни парчета.
 */
function person({ hip = [0, 0.5], neck = [0, 0.82], head = null, knees, feet, elbows, hands, skirt = 0, cap = false, build = 1, extra = [] }) {
  const h = head ?? [neck[0] + 0.02, neck[1] + 0.1], y = 0.07, p = [];
  const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2];
  p.push([tube([[hip[0], y, hip[1] - 0.03, 0.075 * build], [mid[0], y + 0.015, mid[1], 0.08 * build], [neck[0], y + 0.02, neck[1] - 0.07, 0.092 * build], [neck[0], y, neck[1], 0.04]], 8)],
    [ball, M(h[0], y + 0.02, h[1]).multiply(S(0.052, 0.055, 0.066))]);
  if (cap) p.push([ball, M(h[0], y + 0.02, h[1] + 0.035).multiply(S(0.062, 0.062, 0.036))], [cube, M(h[0] + 0.055, y + 0.03, h[1] + 0.02).multiply(S(0.05, 0.08, 0.014))]);
  else p.push([ball, M(h[0] - 0.012, y + 0.01, h[1] + 0.02).multiply(S(0.057, 0.058, 0.057))]);
  knees.forEach((k, i) => {
    const yy = i ? 0.1 : 0.045, f = feet[i];
    p.push([tube([[hip[0] + (i ? 0.03 : -0.03), yy, hip[1], 0.066 * build], [k[0], yy + 0.02, k[1], 0.05 * build], [f[0], yy, f[1] + 0.03, 0.036]], 7)],
      [ball, M(f[0] + 0.03, yy, f[1] + 0.018).multiply(S(0.06, 0.035, 0.022))]);
  });
  elbows.forEach((e, i) => {
    const yy = i ? 0.15 : 0.05, d = hands[i], s = i ? 0.055 : -0.055;
    p.push([tube([[neck[0] + s, yy - 0.02, neck[1] - 0.045, 0.043 * build], [e[0], yy, e[1], 0.034 * build], [d[0], yy, d[1], 0.024]], 6)], [ball, M(d[0], yy, d[1]).multiply(S(0.028, 0.028, 0.032))]);
  });
  if (skirt) {
    p.push([relief([[hip[0] - 0.075, hip[1] + 0.06], [hip[0] - skirt, 0.2], [hip[0] + skirt * 0.8, 0.18], [hip[0] + 0.075, hip[1] + 0.06]], 0.13)]);
    for (let i = 0; i < 5; i++) { const q = -0.8 + i * 0.4; p.push([tube([[hip[0] + q * 0.07, 0.13, hip[1] + 0.04, 0.012], [hip[0] + q * skirt * 0.92, 0.14, 0.2, 0.02]], 4)]); }
  }
  return fuse([...p, ...extra]);
}
const plank = (x, z, w, h, a = 0, y = 0.12, d = 0.04) => [cube, M(x, y, z).multiply(RY(-a)).multiply(S(w, d, h))];
const crate = (x, w, h) => [[cube, M(x, 0.05, h / 2).multiply(S(w, 0.1, h))], ...[0.2, 0.4, 0.6, 0.8].map((q) => plank(x, h * q, w + 0.01, 0.012, 0, 0.1, 0.02)), plank(x - w / 2, h / 2, 0.025, h + 0.02, 0, 0.1, 0.03), plank(x + w / 2, h / 2, 0.025, h + 0.02, 0, 0.1, 0.03)];
const stand = { knees: [[-0.05, 0.27], [0.06, 0.27]], feet: [[-0.07, 0], [0.07, 0]] };
const stride = { knees: [[-0.1, 0.27], [0.12, 0.28]], feet: [[-0.2, 0], [0.13, 0]] };

const FIGURES = [
  // Строители: натискане на сандък, чук, греда на рамо, лопата, чертеж, заварчик на колене.
  person({ hip: [-0.1, 0.44], neck: [0.1, 0.72], knees: [[-0.02, 0.24], [-0.2, 0.24]], feet: [[0, 0], [-0.32, 0]], elbows: [[0.24, 0.58], [0.26, 0.62]], hands: [[0.32, 0.46], [0.34, 0.52]], cap: true, extra: crate(0.5, 0.36, 0.46) }),
  person({ ...stride, neck: [0.05, 0.82], elbows: [[-0.1, 0.95], [0.16, 0.9]], hands: [[-0.16, 1.02], [-0.08, 1.04]], cap: true, extra: [plank(-0.02, 1.02, 0.42, 0.02, -0.25), plank(-0.24, 0.98, 0.07, 0.13, -0.25)] }),
  person({ ...stride, elbows: [[-0.14, 0.7], [0.15, 0.72]], hands: [[-0.06, 0.88], [0.12, 0.9]], extra: [plank(0.02, 0.92, 0.86, 0.055, 0.14, 0.15, 0.06)] }),
  person({ hip: [-0.02, 0.48], neck: [0.1, 0.77], ...stride, elbows: [[0.2, 0.62], [0.05, 0.56]], hands: [[0.27, 0.5], [0.14, 0.42]], cap: true, extra: [plank(0.24, 0.36, 0.72, 0.022, -0.95, 0.17), plank(0.46, 0.07, 0.14, 0.13, -0.95, 0.17, 0.03)] }),
  person({ ...stand, elbows: [[-0.13, 0.68], [0.15, 0.67]], hands: [[0.02, 0.62], [0.2, 0.64]], extra: [[relief([[-0.05, 0.56], [0.26, 0.6], [0.27, 0.78], [-0.02, 0.74]], 0.2)]] }),
  person({ hip: [-0.05, 0.3], neck: [0.06, 0.58], knees: [[0.14, 0.28], [-0.02, 0.06]], feet: [[0.14, 0], [-0.26, 0]], elbows: [[0.18, 0.44], [0.14, 0.4]], hands: [[0.27, 0.34], [0.26, 0.28]], cap: true, extra: [...crate(0.42, 0.2, 0.26), [lathe([[0.07, 0], [0.07, 0.42], [0.03, 0.5], [0.03, 0.56]], 10), M(-0.36, 0.06, 0)]] }),
  // Музиканти: цигулка, тромпет, виолончело, барабан.
  person({ ...stand, elbows: [[0.12, 0.64], [-0.15, 0.7]], hands: [[0.24, 0.78], [0.08, 0.76]], head: [0.05, 0.91], extra: [[ball, M(0.13, 0.17, 0.8).multiply(S(0.08, 0.03, 0.045))], plank(0.22, 0.81, 0.16, 0.018, 0.1, 0.17), plank(0.02, 0.8, 0.36, 0.01, 0.25, 0.2, 0.012)] }),
  person({ ...stride, elbows: [[0.13, 0.76], [0.15, 0.7]], hands: [[0.17, 0.9], [0.22, 0.88]], head: [0, 0.93], extra: [[tube([[0.05, 0.13, 0.91, 0.012], [0.3, 0.13, 0.96, 0.014], [0.38, 0.13, 0.98, 0.05]], 7)]] }),
  person({ hip: [-0.08, 0.42], neck: [-0.05, 0.74], knees: [[0.12, 0.4], [0.16, 0.38]], feet: [[0.06, 0], [0.24, 0]], elbows: [[0.1, 0.64], [0.12, 0.5]], hands: [[0.14, 0.76], [0.24, 0.42]], extra: [[ball, M(0.16, 0.17, 0.3).multiply(S(0.12, 0.05, 0.13))], [ball, M(0.15, 0.17, 0.48).multiply(S(0.09, 0.045, 0.09))], plank(0.13, 0.68, 0.022, 0.36, 0.08, 0.19), plank(0.18, 0.38, 0.44, 0.012, -0.1, 0.24, 0.012), plank(-0.12, 0.2, 0.2, 0.4, 0, 0.04, 0.08)] }),
  person({ ...stand, elbows: [[-0.16, 0.66], [0.17, 0.66]], hands: [[-0.06, 0.6], [0.14, 0.62]], cap: true, extra: [[new THREE.CylinderGeometry(0.13, 0.13, 0.1, 16).rotateX(Math.PI / 2 - 0.5), M(0.05, 0.18, 0.46)], plank(-0.03, 0.6, 0.18, 0.012, -0.5, 0.22, 0.012)] }),
  // Танцьорки и народно хоро.
  person({ hip: [0, 0.5], neck: [0.03, 0.8], knees: [[-0.04, 0.26], [0.2, 0.34]], feet: [[-0.03, 0], [0.34, 0.2]], elbows: [[-0.16, 0.9], [0.2, 0.86]], hands: [[-0.04, 1.03], [0.33, 0.95]], head: [0, 0.9], skirt: 0.2 }),
  person({ hip: [0, 0.5], neck: [-0.04, 0.8], ...stride, elbows: [[-0.2, 0.72], [0.17, 0.72]], hands: [[-0.33, 0.66], [0.31, 0.66]], skirt: 0.19 }),
  // Майка с дете, жена със сноп, войник, знаменосец.
  person({ ...stand, elbows: [[-0.14, 0.66], [0.14, 0.64]], hands: [[0.06, 0.62], [0.17, 0.5]], skirt: 0.15, extra: [[person({ ...stand, elbows: [[-0.14, 0.68], [0.14, 0.7]], hands: [[-0.16, 0.92], [0.2, 0.56]], skirt: 0.17 }), M(0.26, 0.03, 0).multiply(S(0.56, 0.8, 0.56))]] }),
  person({ ...stand, elbows: [[-0.14, 0.68], [0.13, 0.66]], hands: [[0, 0.62], [0.1, 0.72]], skirt: 0.16, extra: Array.from({ length: 7 }, (_, i) => [tube([[0.02 + i * 0.012, 0.18, 0.46, 0.012], [0.05, 0.2, 0.64, 0.014], [0.02 + (i - 3) * 0.045, 0.19, 0.9 - Math.abs(i - 3) * 0.02, 0.022]], 4)]) }),
  person({ ...stand, elbows: [[-0.13, 0.66], [0.14, 0.68]], hands: [[-0.03, 0.55], [0.05, 0.78]], cap: true, extra: [plank(0.1, 0.72, 0.03, 0.62, 0.18, 0.18, 0.03), plank(0.03, 0.42, 0.06, 0.14, 0.18, 0.18, 0.04)] }),
  person({ ...stride, elbows: [[0.13, 0.7], [0.16, 0.62]], hands: [[0.2, 0.82], [0.2, 0.56]], extra: [plank(0.2, 0.66, 0.02, 0.86, 0, 0.17, 0.02), [relief([[0.2, 0.8], [0.08, 0.86], [-0.06, 0.82], [-0.2, 0.9], [-0.2, 1.08], [-0.06, 1.02], [0.08, 1.07], [0.2, 1.04]], 0.05)]] }),
];

/** Поредица от фигури по стената f между u0 и u1; seed избира реда. */
function procession(f, u0, u1, z, h, o, seed) {
  const n = Math.round((u1 - u0) / 0.71);
  let last = -1;
  for (let i = 0; i < n; i++) {
    let k = (i * 7 + seed * 5 + (i * i) % 5) % FIGURES.length;
    if (k === last) k = (k + 3) % FIGURES.length;
    last = k;
    const flip = (i * 5 + seed) % 3 === 0 ? -1 : 1, tall = h * (0.9 + 0.055 * ((i * 3 + seed) % 3));
    f.shape('relief', FIGURES[k], u0 + (i + 0.5) * (u1 - u0) / n, o - 0.02, z, [flip * h * 0.98, h * 0.86, tall]);
  }
  // Земята под краката и далечни скелета зад фигурите.
  for (let u = u0 + 0.4, i = 0; u < u1 - 0.3; u += 0.83, i++) f.sphere('relief', u, o, z - 0.01, 0.42, 0.09, 0.05 + 0.03 * (i % 3));
  for (let u = u0 + 1.4, i = 0; u < u1 - 1.2; u += 3.7, i++) {
    for (const d of [0, 0.42]) f.box('relief', u + d, o + 0.02, z, 0.045, 0.05, h * 1.02);
    for (const q of [0.34, 0.62, 0.9]) f.box('relief', u + 0.21, o + 0.015, z + h * q, 0.62, 0.04, 0.035);
  }
}

// ——— Стената зад колоните

/** Тъмночервена двукрила врата със стъклен надсветник. */
export function redDoor(f, u, z, w, h, leaf, o = -0.3) {
  const op = { u, z, w, h }, lw = w / 2 - 0.05;
  f.box('glass', u, o - 0.02, z, w, 0.04, h);
  for (const s of [-1, 1]) {
    f.box('door', u + s * (w / 2 - 0.045), o + 0.05, z, 0.09, 0.12, h);
    const c = u + s * lw / 2;
    f.box('door', c, o + 0.03, z, lw, 0.07, 0.62);
    f.box('door', c, o + 0.075, z + 0.12, lw - 0.26, 0.03, 0.36);
    f.box('door', c, o + 0.03, z + leaf - 0.14, lw, 0.07, 0.14);
    for (const e of [-1, 1]) f.box('door', c + e * (lw / 2 - 0.07), o + 0.03, z, 0.13, 0.07, leaf);
    f.box('gold', u + s * 0.1, o + 0.12, z + 0.95, 0.03, 0.05, 0.42);
    f.box('door', c, o + 0.05, z + 0.98, lw - 0.2, 0.03, 0.03);
  }
  for (const zz of [leaf, h - 0.1]) f.box('door', u, o + 0.06, z + zz, w, 0.14, 0.1);
  return op;
}

function screen(P) {
  const f = P.wall([X.pw, Y.wall], [X.pe, Y.wall]), at = (x) => x - X.pw, ops = [];
  const mid = AXES.slice(0, -1).map((x) => at(x + 1.5));
  mid.forEach((u, i) => {
    ops.push(redDoor(f, u, FLOOR, 1.96, 3.35, 2.38));
    const door = ops.at(-1);
    trim(f, 'trim', door, 0.02, 0.13, 0, 0.12, 0);
    trim(f, 'trim', door, 0.13, 0.26, 0, 0.19, 0);
    if (i === 0 || i === mid.length - 1) {
      // Крайните полета са глухи: гладък камък с рамка.
      trim(f, 'trim', { u, z: 6.5, w: 1.9, h: 5 }, 0, 0.12, 0, 0.05);
      return;
    }
    f.box('wall', u, 0.03, FLOOR + 3.72, 1.66, 0.06, 0.52);
    for (const s of [-1, 1]) f.shape('trim', bracket, u + s * 0.98, 0.02, FLOOR + 3.62, [0.82, 0.95, 0.88]);
    // Корниз, парапет с щит и високият прозорец.
    f.box('cornice', u, 0.2, FLOOR + 4.27, 2.5, 0.42, 0.1);
    f.box('cornice', u, 0.24, FLOOR + 4.37, 2.62, 0.5, 0.12);
    f.box('trim', u, 0.14, FLOOR + 4.49, 2.36, 0.28, 0.08);
    f.box('wall', u, 0.09, FLOOR + 4.57, 2.24, 0.18, 0.66);
    f.box('trim', u, 0.16, FLOOR + 5.23, 2.42, 0.32, 0.13);
    const op = { u, z: FLOOR + 5.36, w: 1.24, h: 5.35 };
    ops.push(op);
    glaze(f, op, { o: -0.3, glass: 'curtain', frame: 'door', cols: 2, rows: [0.2, 0.4, 0.6, 0.8], t: 0.085 });
    trim(f, 'trim', op, 0.02, 0.12, 0, 0.09, 0);
    trim(f, 'trim', op, 0.12, 0.26, 0, 0.15, 0);
    f.shape('trim', masks[[0, 2, 0, 1, 0, 3, 2][i - 1]], u, 0.2, FLOOR + 4.42, [1.02, 1.05, 1.08]);
    f.box('iron', u, 0.42, FLOOR + 4.42, 0.16, 0.14, 0.14);
  });
  pierced(f, 'wall', FLOOR - 0.02, ARCH + 0.6, ops, { depth: 0.4 });
  // Плоски ивици зад колоните.
  for (const x of AXES.slice(1, -1)) { f.box('wall', at(x), 0.05, FLOOR, 0.62, 0.1, ARCH - FLOOR); f.box('trim', at(x), 0.08, FLOOR, 0.72, 0.16, 0.34); }
  const flags = [[mid[3], ['white', 'green', 'red']], [mid[5], ['blue', 'blue', 'blue']]];
  for (const [u, colors] of flags) wallFlag(f, u, 0.5, FLOOR + 4.95, { length: 2.0, cloth: 1.35, colors });
}

/** Колонадата с антаблемента, фриза и стълбището. */
export function portico(P) {
  const x0 = X.pw, x1 = X.pe, cx = (x0 + x1) / 2, W = x1 - x0;
  screen(P);
  for (const x of AXES) {
    P.at('trim', atticBase, x, CY, FLOOR, [R, R, 0.68]);
    P.at('trim', drums, x, CY, FLOOR + 0.37, [R, R, NECK - FLOOR - 0.37]);
    P.at('trim', ionic, x, CY, NECK, [0.55, 0.55, 0.8]);
    for (const s of [-1, 1]) for (const e of [-1, 1]) P.at('trim', flower, x + s * 1.12 * 0.55, CY + e * 1.1 * 0.55, NECK + 0.36 * 0.8, [0.95, e * 0.9, 1.1]);
  }
  // Антите: страничните стени на колонадата.
  const south = Y.wall - 1.5;
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    const w = 0.95, c = x + s * w / 2;
    P.box('wall', c, (Y.wall + south) / 2, 0, w, Y.wall - south, ARCH + 0.1);
    P.box('trim', c, (Y.wall + south) / 2, 0, w + 0.16, Y.wall - south + 0.16, FLOOR + 0.42);
    P.box('trim', c, (Y.wall + south) / 2, ARCH - 0.34, w + 0.14, Y.wall - south + 0.14, 0.12);
    P.box('trim', c, (Y.wall + south) / 2, ARCH - 0.22, w + 0.22, Y.wall - south + 0.22, 0.1);
    // Витрините с програмата.
    const f = s > 0 ? P.wall([x, Y.wall], [x, south]) : P.wall([x, south], [x, Y.wall]);
    f.box('door', 0.76, 0.04, 2.0, 1.12, 0.08, 1.34);
    for (const u of [0.5, 1.02]) f.box('white', u, 0.085, 2.1, 0.44, 0.02, 1.12);
  }
  // Архитравът: три ленти, всяка по-напред, корниз с ламаринена шапка.
  const ent = [[x0, Y.wall], [x0, Y.ent], [x1, Y.ent], [x1, Y.wall]];
  P.box('trim', cx, (Y.wall + Y.ent) / 2, ARCH, W, Y.wall - Y.ent, 0.3);
  P.box('wall', cx, (Y.wall + Y.ent) / 2, FRIEZE - 0.4, W - 0.1, Y.wall - Y.ent - 0.1, MAIN - FRIEZE);
  const run = (mat, profile) => sweep(P, mat, ent, profile, { closed: false });
  run('trim', [[-0.05, ARCH], [0, ARCH], [0, ARCH + 0.4], [0.05, ARCH + 0.41], [0.05, ARCH + 0.86], [0.1, ARCH + 0.87], [0.1, ARCH + 1.36], [0.15, ARCH + 1.38],
    [0.17, ARCH + 1.46], [0.24, ARCH + 1.56], [0.27, ARCH + 1.58], [0.27, ARCH + 1.66], [0.36, ARCH + 1.8], [0.4, ARCH + 1.82], [0.4, ARCH + 1.9], [-0.05, FRIEZE + 0.02]]);
  run('iron', [[0, FRIEZE + 0.03], [0.43, ARCH + 1.89], [0.43, ARCH + 1.93], [0, FRIEZE + 0.06]]);
  // Фризът е в рамка с ъглови лопатки.
  const sides = [P.wall(ent[1], ent[2]), P.wall(ent[0], ent[1]), P.wall(ent[2], ent[3])];
  sides.forEach((f, i) => {
    f.box('relief', f.length / 2, -0.04, FRIEZE + 0.02, f.length, 0.08, BED - FRIEZE);
    for (const u of [0.07, f.length - 0.07]) f.box('trim', u, 0.05, FRIEZE + 0.02, 0.14, 0.18, BED - FRIEZE);
    f.box('trim', f.length / 2, 0.05, BED - 0.1, f.length, 0.16, 0.12);
    procession(f, 0.3, f.length - 0.3, FRIEZE + 0.08, 1.84, 0.02, i * 3 + 2);
  });
  run('trim', [[0, BED], [0.1, BED], [0.1, BED + 0.1], [0.22, BED + 0.26], [0.22, BED + 0.34], [0.06, BED + 0.36], [0.06, MAIN - 1.18]]);
  // Подът и стъпалата към „Врабча“.
  P.box('step', cx + 0.2, (Y.wall + Y.floor) / 2, 0, W + 2.4, Y.wall - Y.floor, FLOOR);
  for (let i = 1; i < 5; i++) P.box('step', cx + 0.2, Y.floor - 0.18 * i, 0, W + 2.4 + 0.72 * i, 0.36 * i + 0.02, FLOOR - 0.18 * i);
  for (const x of AXES) P.box('iron', x, CY - 0.98, FLOOR, 0.22, 0.2, 0.26);
  P.box('trim', cx, (Y.wall + Y.ent) / 2, ARCH - 0.02, W - 1.9, Y.wall - Y.ent - 0.9, 0.04);
}
