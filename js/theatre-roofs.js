// Покриви на Народния театър. Отделни скатове над фоайето, залата,
// сценичната кула и двете крила към служебния двор.
import * as THREE from 'three';
import { lathe, spread } from './buildings/kit.js?v=6785295';

const sides = [-1, 1];
const rib = new THREE.BoxGeometry(1, 1, 1);
const rim = new THREE.TorusGeometry(1, 0.135, 7, 24).rotateX(Math.PI / 2);
const lens = new THREE.CylinderGeometry(1, 1, 1, 24);
const cowl = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true, -Math.PI / 2, Math.PI);
const up = new THREE.Vector3(0, 0, 1);

function seam(P, start, end, size = 0.047, mat = 'edge') {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
  const delta = b.clone().sub(a);
  const scale = new THREE.Vector3(size, size, delta.length() + 0.01);
  const rotation = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize());
  P.add(mat, rib, new THREE.Matrix4().compose(a.lerp(b, 0.5), rotation, scale));
}

// Успоредните фалцове стигат до билото или до ръба на съседния скат.
export function hip(P, x, y, z, w, d, h, topW, topD, mat = 'roof') {
  P.hip(mat, x, y, z, w, d, h, topW, topD);
  const point = (a, b, t) => [x + a, y + b, z + h * t + 0.016];
  for (const i of sides) {
    for (const j of sides) seam(P, point(i * w / 2, j * d / 2, 0), point(i * topW / 2, j * topD / 2, 1), 0.11);
    for (let u = -Math.floor(w / 1.58); u <= w / 1.58; u++) {
      const t = Math.min(1, (w - 2 * Math.abs(u * 0.77)) / (w - topW));
      seam(P, point(u * 0.77, i * d / 2, 0), point(u * 0.77, i * (d + (topD - d) * t) / 2, t));
    }
    for (let u = -Math.floor(d / 1.58); u <= d / 1.58; u++) {
      const t = Math.min(1, (d - 2 * Math.abs(u * 0.77)) / (d - topD));
      seam(P, point(i * w / 2, u * 0.77, 0), point(i * (w + (topW - w) * t) / 2, u * 0.77, t));
    }
  }
}

export function octagon(x, y, width, depth, cut) {
  const a = width / 2, b = depth / 2;
  return [[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut],
    [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]].map(([u, v]) => [x + u, y + v]);
}

// Заоблените мансарди са последователни осмоъгълници. Всяка двойка
// диагонали споделя краища със следващия ред, включително в скосените ъгли.
export function scales(P, x, y, z, w, d, cut, inset, height, rows) {
  function section(j, lift = 0) {
    const t = Math.PI / 2 * j / rows;
    const a = inset * (1 - Math.cos(t)) - lift * Math.cos(t);
    return octagon(x, y, w - 2 * a, d - 2 * a, cut * (1 - 0.58 * a / inset))
      .map(([px, py]) => new THREE.Vector3(px, py, z + (height + lift) * Math.sin(t)));
  }
  const lines = [], copper = [];
  const quad = (array, a, b, c, d) => {
    for (const v of [a, b, c, a, c, d]) array.push(v.x, v.y, v.z);
  };
  const border = section(0);
  for (let j = 0; j < rows; j++) {
    const bottom = section(j), top = section(j + 1);
    const lo = section(j, 0.017), hi = section(j + 1, 0.017);
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      quad(copper, bottom[i], bottom[k], top[k], top[i]);
      const n = Math.round(border[i].distanceTo(border[k]) / 0.32);
      for (let l = 0; l < n; l++) {
        const a = (l + 0.048) / n, b = (l + 0.952) / n;
        const t = (j + l) % 2 ? a : b;
        const u = (j + l) % 2 ? b : a;
        const at = (section, v) => section[i].clone().lerp(section[k], v);
        quad(lines, at(lo, t - 0.048 / n), at(lo, t + 0.048 / n),
          at(hi, u + 0.048 / n), at(hi, u - 0.048 / n));
      }
      seam(P, lo[i].toArray(), hi[i].toArray(), 0.105, 'edge');
    }
  }
  for (const [mat, points] of [['copper', copper], ['joint', lines]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    P.own(mat, g, new THREE.Matrix4());
  }
}

// Рамката на стената гледа навън от стрехата. Очите имат дълбочина до ската.
function dormer(f, u, z, r, depth) {
  f.box('joint', u, -depth / 2, z - r * 0.81, r * 2.04, depth, r * 0.83);
  f.shape('edge', cowl, u, -depth / 2, z, [r * 1.047, depth, r * 1.047]);
  f.shape('joint', lens, u, 0, z, [r, 0.14, r]);
  f.shape('glass', lens, u, 0.075, z, [r * 0.74, 0.046, r * 0.74]);
  f.shape('edge', rim, u, 0.09, z, r * 0.95);
  f.box('joint', u, 0.126, z - 0.73 * r, 0.062, 0.06, r * 1.46);
  f.box('joint', u, 0.126, z - 0.027, r * 1.46, 0.06, 0.06);
  for (const s of sides) f.box('edge', u + s * r, -0.035, z - 0.86 * r, 0.11, 0.28, 0.84 * r);
}

export function hallRoof(P) {
  // Двускатна част от триъгълния фронтон до пресичането със скатовете над фоайето.
  P.gableRoof('roof', 0, -9.153, 15.92, 16.8, 23.26, 5.32, Math.PI / 2);
  for (const s of sides) {
    for (const y of spread(-0.83, -16.9, 23)) seam(P, [0, y, 21.27], [s * 11.63, y, 15.96]);
    seam(P, [0, -0.46, 21.27], [s * 11.68, -0.46, 15.94], 0.134, 'edge');
  }
  seam(P, [0, -0.46, 21.26], [0, -17.37, 21.26], 0.15, 'edge');
  hip(P, 0, -23.35, 14.45, 33.9, 28.5, 6.78, 4.2, 17.4);
  // Надлъжен фенер над залата със скосени предни ъгли.
  const base = octagon(0, -25.61, 9.46, 19.8, 1.83);
  P.prism('wine', [base], 18.2, 3.31);
  P.prism('stone', [base], 21.51, 0.29);
  P.prism('joint', [octagon(0, -25.61, 9.98, 20.25, 1.9)], 21.8, 0.18);
  hip(P, 0, -25.61, 21.98, 9.8, 20.06, 1.48, 0.2, 11.6, 'copper');
  for (const s of sides) {
    const f = P.wall([s * 10.77, -24.9], [s * 10.77, -24.9 + s]);
    for (const u of [-3.34, 3.34]) dormer(f, u, 17.714, 0.706, 2.98);
  }
}

export function stageRoof(P) {
  const y = -51.55;
  scales(P, 0, y, 30.62, 22.95, 25.3, 2.19, 3.92, 4.64, 17);
  for (const s of sides) {
    const f = P.wall([0, y + s * 12.72], [-s, y + s * 12.72]);
    for (const u of [-4.35, 0, 4.35]) dormer(f, u, 32.39, 0.754, 1.54);
    const end = P.wall([s * 11.52, y], [s * 11.52, y + s]);
    for (const u of [-5, 4.98]) dormer(end, u, 32.39, 0.74, 1.55);
    P.box('brick', s * 10.93, y, 30.34, 1.52, 2.44, 5.53);
    for (let i = 0; i < 3; i++) end.box('joint', (i - 1) * 0.68, 0.22, 35.22, 0.33, 0.14, 0.74);
    P.box('stone', s * 10.93, y, 35.06, 1.81, 2.72, 0.26);
    P.box('stone', s * 10.93, y, 35.29, 1.64, 2.54, 0.76);
    P.box('ivory', s * 10.93, y, 36.03, 1.96, 2.86, 0.21);
    P.box('edge', s * 10.93, y, 36.24, 1.99, 2.91, 0.092);
  }
  P.box('joint', 0, y, 35.13, 15.54, 17.67, 1.13);
  P.box('edge', 0, y, 36.21, 16.31, 18.69, 0.22);
  hip(P, 0, y, 36.43, 16.37, 18.76, 1.71, 0.17, 2.65, 'copper');
  const pin = lathe([[0.19, 0], [0.17, 0.26], [0.082, 0.37], [0.15, 0.57], [0.058, 0.7], [0.014, 1.94]], 9);
  for (const i of sides) {
    for (const j of sides) P.at('edge', pin, i * 7.94, y + j * 9.07, 36.39);
    P.at('edge', pin, 0, y + i * 1.36, 38.06, 1.29);
    hip(P, i * 17.24, -46.56, 21.67, 12.91, 22.53, 2.78, 0.15, 10.32);
  }
  P.owned.push(pin);
}

export function rearRoof(P, x) {
  hip(P, x, -71.341, 16.67, 13.16, 27.726, 2.37, 0.16, 13.51);
  const vent = lathe([[1.1, 0], [1.18, 0.12], [0.88, 0.25], [0.88, 1.18],
    [1.18, 1.21], [1.19, 1.36], [0.01, 1.58]], 16);
  P.own('joint', vent, new THREE.Matrix4().makeTranslation(x, -78.15, 18.88));
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5;
    P.turned('edge', x + Math.sin(a) * 0.876, -78.15 + Math.cos(a) * 0.876, 19.04, 0.1, 0.12, 1.07, -a);
  }
}
