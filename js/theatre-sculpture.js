// Пластиката на Народния театър. Всяка композиция е в рамката на своята стена:
// u надясно, o към зрителя, z нагоре. Профилите са в метри.
import * as THREE from 'three';

const oval = new THREE.SphereGeometry(1, 9, 6);
const bead = new THREE.SphereGeometry(1, 6, 4);
const leaf = new THREE.SphereGeometry(1, 6, 4).rotateX(Math.PI / 2);
const wreath = new THREE.TorusGeometry(1, 0.13, 5, 20).rotateX(Math.PI / 2);
const hoop = new THREE.TorusGeometry(1, 0.085, 5, 20).rotateY(Math.PI / 2);
const tau = Math.PI * 2;
const sides = [-1, 1];

// Тръба с променливо сечение по чупките на силуета. Една непрекъсната мрежа
// за цял крайник, гънка или орнамент. Четвъртата координата е радиусът.
export function stroke(f, mat, path, segments = 6, folds = 0) {
  const pos = [], indices = [];
  const points = path.map(([u, o, z]) => new THREE.Vector3(u, o, z));
  const tangent = new THREE.Vector3(), a = new THREE.Vector3(0, 1, 0), b = new THREE.Vector3();
  points.forEach((v, i) => {
    tangent.subVectors(points[i + 1] ?? v, points[i - 1] ?? v).normalize();
    if (Math.abs(tangent.dot(a)) > 0.99) {
      if (Math.abs(tangent.x) < 0.8) a.set(1, 0, 0);
      else a.set(0, 1, 0);
    }
    b.crossVectors(tangent, a).normalize();
    a.crossVectors(b, tangent);
    const r = path[i][3];
    for (let j = 0; j < segments; j++) {
      const t = tau * j / segments;
      const radius = folds ? r * (1 + 0.125 * Math.cos(folds * t + i * 0.4)) : r;
      const p = v.clone().addScaledVector(a, radius * Math.cos(t)).addScaledVector(b, radius * Math.sin(t));
      pos.push(p.x, p.y, p.z);
      if (i) {
        const k = i * segments + j, next = i * segments + (j + 1) % segments;
        indices.push(k - segments, next - segments, k, k, next - segments, next);
      }
    }
  });
  const last = (points.length - 1) * segments;
  for (let i = 1; i < segments - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  f.parts.own(mat, g, f.matrix(0, 0, 0));
}

// Междинните сечения следват плавна крива. За дрехите отместваме
// ръбовете на всяка следваща дипла, за да следват усукването на тялото.
function sculpt(f, mat, path, folds = 0) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const n = path.length - 1;
  const sections = curve.getPoints(n * 3).map((v, i) => {
    const j = Math.min(Math.floor(i / 3), n - 1);
    return [v.x, v.y, v.z, THREE.MathUtils.lerp(path[j][3], path[j + 1][3], i / 3 - j)];
  });
  stroke(f, mat, sections, folds ? folds * 4 : 8, folds);
}

function petal(f, mat, u, o, z, size, angle) {
  const m = f.matrix(u, o, z).multiply(new THREE.Matrix4().makeRotationY(angle));
  f.parts.add(mat, leaf, m.scale(new THREE.Vector3(size * 0.39, size * 0.4, size)));
}

export function festoon(f, mat, u, o, z, width, drop, r) {
  stroke(f, mat, Array.from({ length: 11 }, (_, i) => {
    const t = i / 5 - 1;
    return [u + width * t / 2, o, z - drop * (1 - t * t), r * (1 - 0.36 * t * t)];
  }), 5);
  for (const s of sides) {
    f.shape(mat, bead, u + s * width / 2, o, z, r * 1.32);
    petal(f, mat, u + s * width / 2, o, z - 1.75 * r, 2 * r, s * 0.23);
  }
}

export function cartouche(f, u, o, z, r, mat = 'ivory') {
  f.shape('stone', oval, u, o, z, [r * 0.93, r * 0.26, r * 1.03]);
  f.shape(mat, wreath, u, o + 0.04, z, [r, r, r * 1.12]);
  for (const s of sides) {
    for (let j = -1; j <= 1; j++) {
      petal(f, mat, u + s * r * (1.22 - j * j * 0.22), o, z + j * r * 0.65, r * 0.48, s * (0.32 - 0.54 * j));
    }
  }
  f.shape(mat, bead, u, o + 0.04, z + r * 1.22, r * 0.25);
}

// Волутите се завиват навътре към око, отделено с тъмна фуга.
export function capital(f, u, o, z, w) {
  for (const s of sides) {
    const x = u + s * 0.35 * w;
    f.shape('shade', oval, x, o, z, [w * 0.143, w * 0.095, w * 0.143]);
    const scroll = Array.from({ length: 18 }, (_, i) => {
      const a = i * 0.51 - 1.02, r = w * (0.155 - 0.0076 * i);
      return [x + s * r * Math.sin(a), o + w * 0.082, z + r * Math.cos(a), w * (0.034 - 0.00094 * i)];
    });
    stroke(f, 'ivory', scroll, 5);
    for (let i = 0; i < 3; i++) petal(f, 'ivory', u + s * w * (0.05 + i * 0.09),
      o + w * 0.016, z - w * 0.14, w * 0.139, s * (0.18 + i * 0.32));
  }
  f.box('stone', u, o - 0.018, z + w * 0.052, w * 0.71, 0.155, w * 0.06);
  f.shape('ivory', bead, u, o + 0.04, z, w * 0.085);
}

function head(f, u, o, z, r, skin, hair) {
  f.shape(hair, oval, u, o - 0.18 * r, z + 0.3 * r, [1.12 * r, 0.95 * r, 1.17 * r]);
  f.shape(skin, oval, u, o, z, [r * 0.88, r * 0.9, r * 1.17]);
  f.shape(skin, bead, u, o + 0.88 * r, z - 0.08 * r, [r * 0.19, r * 0.24, r * 0.35]);
  for (const s of sides) {
    petal(f, skin, u + s * 0.39 * r, o + 0.77 * r, z + 0.25 * r, 0.38 * r, s * 1.34);
    f.shape(skin === 'bronze' ? 'dark' : 'shade', bead, u + s * 0.34 * r, o + 0.795 * r,
      z + 0.08 * r, [0.161 * r, 0.072 * r, 0.081 * r]);
    petal(f, hair, u + s * 0.94 * r, o + 0.06 * r, z - 0.24 * r, 0.82 * r, -s * 0.32);
    for (let i = 0; i < 3; i++) {
      const t = 0.22 + 0.48 * i;
      petal(f, hair, u + s * Math.sin(t) * r, o + 0.41 * r, z + Math.cos(t) * r, r * 0.47, -s * (1.3 - t));
    }
  }
  f.shape(skin, bead, u, o + 0.8 * r, z - 0.49 * r, [0.295 * r, 0.085 * r, 0.09 * r]);
}

function lyre(f, u, o, z, h) {
  for (const s of sides) {
    const bow = [[0, 0], [0.26, 0.18], [0.34, 0.43], [0.28, 0.79], [0.39, 0.98]];
    stroke(f, 'gold', bow.map(([x, y]) => [u + s * x * h, o, z + h * y, h * 0.07]));
  }
  f.box('gold', u, o, z + h * 0.8, h * 0.69, 0.075, 0.07);
  for (let i = -1; i <= 1; i++) f.box('gold', u + i * 0.125 * h, o, z + 0.14 * h, 0.028, 0.04, h * 0.69);
}

export function frieze(f) {
  for (const s of sides) {
    const x = 8.44 * s;
    lyre(f, x, 0.13, 14.06, 0.65);
    for (const i of sides) cartouche(f, x + i * 1.02, 0.095, 14.39, 0.39, 'gold');
    festoon(f, 'gold', x, 0.09, 14.71, 1.36, 0.82, 0.057);
  }
}

// Маски на конзолите и венец над сводестите прозорци на фоайето.
export function balconyDecor(f, u) {
  head(f, u, 0.49, 5.79, 0.204, 'ivory', 'gold');
  f.shape('dark', bead, u, 0.674, 5.68, [0.067, 0.033, 0.059]);
  for (const s of sides) {
    festoon(f, 'gold', u + s * 0.87, 0.3, 5.975, 1.16, 0.27, 0.052);
    for (const j of [-1, 0, 1]) petal(f, 'gold', u + s * (1.061 + j * 0.147), 0.365,
      5.657 + j * 0.047, 0.133, s * (0.157 - j * 0.328));
    stroke(f, 'gold', [[u, 0.36, 12.64, 0.066], [u + s * 0.67, 0.4, 12.52, 0.09],
      [u + s * 1.21, 0.38, 12.25, 0.061], [u + s * 1.56, 0.29, 12.63, 0.05]]);
    head(f, u + s * 1.13, 0.34, 12.68, 0.158, 'ivory', 'gold');
    sculpt(f, 'stone', [[u + s * 1.119, 0.326, 12.58, 0.085], [u + s * 1.062, 0.327, 12.373, 0.184],
      [u + s * 1.227, 0.308, 12.115, 0.121]], 6);
    sculpt(f, 'gold', [[u + s * 1.05, 0.409, 12.479, 0.077], [u + s * 0.81, 0.449, 12.557, 0.061],
      [u + s * 0.63, 0.458, 12.776, 0.042]]);
    for (let i = 0; i < 4; i++) {
      petal(f, 'ivory', u + s * (1.17 + i * 0.16), 0.3, 12.31 - i * 0.11, 0.28, s * (1.4 + i * 0.25));
      petal(f, 'gold', u + s * (1.273 + i * 0.093), 0.285, 12.578 - i * 0.114, 0.27, s * (0.36 + i * 0.23));
    }
  }
  cartouche(f, u, 0.39, 12.56, 0.24, 'gold');
}

// Фронтонът е композиция в няколко плана. Нулата по височина тук е
// долният ръб на релефа. Златните лъчи остават зад бялата скулптура.
export function tympanum(f) {
  const marble = 'ivory';
  const line = (points, mat = marble, folds = 0) => sculpt(f, mat, points, folds);
  const form = (x, y, z, w, d, h, mat = marble) => f.shape(mat, oval, x, y, z, [w, d, h]);
  f.box('stone', 0, 0.18, 0, 14.45, 0.46, 0.15);
  for (const s of sides) {
    for (const [j, end] of [[0, 7.72], [1, 6.24], [2, 4.65], [3, 3.17], [4, 1.77]]) {
      const z = 0.55 + j * 0.62;
      f.panel('gold', [[0, 1.74], [s * end, z - 0.084], [s * end, z + 0.056], [0, 1.94]], 0.04, 0.084);
    }
    // Полегнали фигури, дипли на хитоните и крайни акротерии.
    const mirror = (path, folds) => line(path.map(([x, ...rest]) => [s * x, ...rest]), marble, folds);
    for (let i = 0; i < 2; i++) {
      const x = 4.51 + 1.48 * i, z = 1.47 - i * 0.47;
      const o = 0.37 + i * 0.17;
      head(f, s * x, o, z, 0.189, marble, 'gold');
      mirror([[x, o, z - 0.13, 0.104], [x, o, z - 0.37, 0.254], [x - 0.31, o, z * 0.48, 0.214],
        [x - 0.73, o, 0.42, 0.322], [x - 1.47, o, 0.29, 0.216], [x - 2.01, o, 0.19, 0.08]], 7);
      mirror([[x - 0.29, o + 0.16, 0.26, 0.18], [x - 1.01, o + 0.18, 0.63, 0.224],
        [x - 1.6, o + 0.22, 0.29, 0.14], [x - 2.23, o + 0.24, 0.18, 0.05]], 6);
      mirror([[x + 0.07, o, z - 0.31, 0.132], [x + 0.47, o, 0.54, 0.11], [x + 0.86, o + 0.09, 0.22, 0.07]]);
      mirror([[x - 0.08, o, z - 0.33, 0.119], [x - 0.44, o, z - 0.23 + s * 0.14, 0.09],
        [x - 0.76, o, z + 0.06, 0.071]]);
      form(s * (x - 0.76), o, z + 0.068, 0.092, 0.074, 0.115);
      form(s * (x + 0.903), o + 0.095, 0.198, 0.125, 0.081, 0.078);
      for (let j = 0; j < 3; j++) mirror([[x + 0.08 - j * 0.09, o + 0.16, z - 0.286, 0.045],
        [x - 0.21 - j * 0.087, o + 0.208, z * 0.49, 0.063],
        [x - 0.56 - j * 0.114, o + 0.34, 0.19, 0.042]]);
    }
    form(s * 6.74, 0.31, 0.44, 0.32, 0.22, 0.28, 'gold');
    for (let j = -2; j <= 2; j++) petal(f, 'gold', s * 6.74 + j * 0.113, 0.43, 0.46, 0.3, j * 0.32);
  }

  // Двата коня отляво. Отдясно са театралната маска и седналата фигура.
  for (let j = 0; j < 2; j++) {
    const x = -2.05 - j * 0.64, o = 0.51 - j * 0.26, z = 1.83 + j * 0.4;
    line([[x + 0.37, o, 0.28, 0.31], [x + 0.38, o, 0.88, 0.451],
      [x + 0.22, o, z - 0.22, 0.24], [x, o, z, 0.21], [x - 0.35, o, z - 0.39, 0.116]]);
    form(x - 0.06, o + 0.178, z - 0.1, 0.046, 0.049, 0.05, 'gold');
    form(x - 0.352, o, z - 0.375, 0.142, 0.127, 0.123);
    form(x - 0.421, o + 0.095, z - 0.398, 0.029, 0.022, 0.04, 'shade');
    line([[x - 0.285, o + 0.115, z - 0.38, 0.024], [x + 0.158, o + 0.32, 1.14, 0.028],
      [x + 0.88, o + 0.33, 1.13, 0.019]], 'gold');
    petal(f, marble, x + 0.01, o, z + 0.21, 0.164, -0.51);
    for (let i = 0; i < 4; i++) petal(f, 'gold', x + 0.32 + i * 0.087, o, z - i * 0.2, 0.255, -0.87);
    line([[x + 0.33, o + 0.23, 0.96, 0.163], [x - 0.32, o + 0.16, 1.15, 0.11],
      [x - 0.57, o + 0.18, 0.77, 0.074], [x - 0.59, o + 0.2, 0.54, 0.066]]);
    form(x - 0.6, o + 0.2, 0.52, 0.128, 0.095, 0.115, 'gold');
  }
  head(f, 2.92, 0.41, 1.09, 0.404, 'gold', 'gold');
  form(2.92, 0.747, 0.9, 0.183, 0.064, 0.119, 'bronze');
  for (const i of sides) form(2.92 + i * 0.169, 0.737, 1.115, 0.094, 0.053, 0.046, 'bronze');
  head(f, 1.98, 0.38, 2.04, 0.194, marble, 'gold');
  line([[1.97, 0.38, 1.91, 0.105], [1.92, 0.38, 1.63, 0.25], [2.05, 0.37, 1.09, 0.34],
    [1.8, 0.37, 0.59, 0.36], [1.29, 0.38, 0.22, 0.12]], marble, 10);
  for (const s of sides) line([[1.91, 0.38, 1.69, 0.11], [1.92 + 0.39 * s, 0.38, 1.88, 0.09],
    [1.97 + s * 0.61, 0.37, 2.18, 0.074]]);

  // Аполон, нимб, лира и колесница.
  for (let j = -3; j <= 3; j++) {
    const t = j * 0.403;
    petal(f, 'gold', 0.48 * Math.sin(t), 0.31, 3.26 + 0.48 * Math.cos(t), 0.237, t);
  }
  head(f, 0, 0.54, 3.19, 0.253, marble, 'gold');
  line([[0, 0.5, 3.06, 0.14], [0.02, 0.51, 2.74, 0.415], [-0.08, 0.54, 2.13, 0.32],
    [0.1, 0.46, 1.66, 0.51], [0.36, 0.42, 0.96, 0.43], [0.36, 0.37, 0.27, 0.32]]);
  line([[-0.18, 0.52, 2.75, 0.22], [-0.91, 0.53, 2.91, 0.158], [-1.66, 0.56, 3.32, 0.089],
    [-1.83, 0.57, 3.48, 0.109]]);
  line([[0.16, 0.49, 2.78, 0.21], [0.59, 0.49, 2.68, 0.145], [0.72, 0.57, 2.28, 0.123], [0.98, 0.61, 2.43, 0.09]]);
  form(-1.83, 0.57, 3.48, 0.137, 0.085, 0.123);
  form(0.98, 0.61, 2.43, 0.109, 0.08, 0.12);
  for (let i = 0; i < 4; i++) line([[0.32 - i * 0.087, 0.696, 2.89, 0.057],
    [0.18 - i * 0.115, 0.91, 2.56 + i * 0.03, 0.061], [-0.32, 0.725, 2.156 + i * 0.101, 0.054]]);
  lyre(f, 1.03, 0.5, 1.76, 1.15);
  line([[0.21, 0.74, 1.48, 0.3], [-0.82, 0.65, 2.04, 0.281], [-1.02, 0.64, 1.26, 0.17]], marble, 8);
  line([[0.28, 0.69, 1.61, 0.32], [-0.06, 0.85, 1.36, 0.253], [0.17, 0.77, 0.39, 0.131], [0.35, 0.73, 0.18, 0.12]]);
  for (let j = 0; j < 4; j++) {
    line([[-0.91 + j * 0.24, 0.84, 2.17 - j * 0.086, 0.074], [-0.53 + j * 0.21, 0.95, 1.79, 0.088],
      [-0.45 + j * 0.31, 0.8, 1.22, 0.058]], 'stone');
    line([[-1.35 + j * 0.17, 0.65, 1.24, 0.12], [-1.26 + j * 0.17, 0.65, 0.65, 0.13],
      [-0.67 + j * 0.13, 0.69, 0.19, 0.069]], 'gold');
  }
  f.shape('gold', wreath, 0.97, 0.71, 0.69, 0.57);
  for (let i = 0; i < 6; i++) petal(f, 'gold', 0.97, 0.66, 0.69, 0.55, i * Math.PI / 6);
  form(0.97, 0.78, 0.69, 0.166, 0.134, 0.166, 'gold');
}

// Бронзовите групи върху кулите. Лъвиците в краищата са обърнати навън,
// средният лъв с грива е изнесен напред. Всяка група гледа към градината.
function lion(f, u, s) {
  const hide = 'bronze', mane = 'patina', y = s ? 0.21 : 0.52;
  const form = (x, o, z, w, d, h, color = hide) =>
    f.shape(color, oval, u + x, y + o, z, [w, d, h]);
  const limb = (path, color = hide) => sculpt(f, color, path.map(([x, o, z, r]) => [u + x, y + o, z, r]));
  form(0, -0.02, 0.94, 0.364, 0.96, 0.39);
  form(0, -0.62, 0.91, 0.41, 0.47, 0.462);
  form(s * 0.05, 0.64, 1.08, 0.431, 0.492, 0.57);
  const x = s * 0.147, h = s ? 1.55 : 1.73;
  limb([[0, 0.42, 1.09, 0.336], [x * 0.65, 0.705, h - 0.095, 0.366], [x, 1.05, h, 0.25]]);
  form(x, 0.968, h, 0.33, 0.323, 0.295);
  limb([[1.25 * x, 1.124, h + 0.107, 0.154], [1.73 * x, 1.291, h - 0.019, 0.128],
    [2 * x, 1.398, h - 0.1, 0.087]]);
  form(2 * x, 1.417, h - 0.105, 0.103, 0.056, 0.064, 'dark');
  form(1.87 * x, 1.25, h - 0.247, 0.162, 0.173, 0.037, 'dark');
  form(1.83 * x, 1.212, h - 0.307, 0.166, 0.202, 0.092);
  if (!s) {
    form(0, 0.686, h - 0.143, 0.481, 0.48, 0.64);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.101;
      limb([[a * 0.78, 1.126, h + 0.19 - a * a, 0.079], [a, 0.93, h + 0.398 - a * a, 0.101],
        [a * 1.22, 0.67, h + 0.48 - 1.44 * a * a, 0.079], [a * 1.24, 0.354, h + 0.256 - a * a, 0.017]], i % 2 ? hide : mane);
      limb([[a, 1.013, h - 0.18, 0.137], [a * 1.08, 1.109, h - 0.424, 0.111],
        [a, 1.142, h - 0.634, 0.079], [a * 0.843, 1.132, h - 0.941 + 2.4 * a * a, 0.009]], i % 2 ? mane : hide);
    }
    for (const i of sides) {
      for (let j = 0; j < 6; j++) {
        const o = 1.01 - 0.133 * j, z = h + Math.sin(0.54 * j) * 0.23;
        limb([[0.269 * i, o, z, 0.132], [0.422 * i, o, z - 0.219, 0.123],
          [0.453 * i, o - 0.13, z - 0.373, 0.094], [0.476 * i, o - 0.11, z - 0.655, 0.016]], j % 2 ? mane : hide);
      }
    }
  }
  for (const i of sides) {
    const eye = 1.47 * x + 0.141 * i, depth = 1.235 - 0.036 * s * i;
    form(x + 0.262 * i, 0.885, h + 0.191, 0.101, 0.071, 0.115);
    form(x + 0.27 * i, 0.94, h + 0.203, 0.071, 0.024, 0.066, 'dark');
    form(eye, depth, h + 0.049, 0.063, 0.043, 0.026, 'dark');
    limb([[eye - i * 0.094, depth + 0.014, h + 0.068, 0.042], [eye + i * 0.046, depth - 0.005, h + 0.123, 0.061],
      [x + 0.296 * i, 1.042, h + 0.059, 0.026]]);
    form(1.43 * x + i * 0.188, 1.111 - i * x * 0.39, h - 0.072, 0.15, 0.144, 0.138);
    form(1.891 * x + i * 0.082, 1.301 - i * x * 0.18, h - 0.176, 0.128, 0.139, 0.093, mane);
    const k = i * (s || 1);
    limb([[0.204 * i, -0.61, 0.99, 0.223], [0.26 * i, -0.45, 0.623, 0.165],
      [0.29 * i, -0.9, 0.356, 0.095], [0.29 * i, -0.84 + 0.15 * k, 0.1, 0.086]]);
    form(0.224 * i, 0.574, 1.081, 0.227, 0.314, 0.422);
    limb([[0.21 * i, 0.58, 1.02, 0.189], [0.29 * i, 0.56 + k * 0.12, 0.59, 0.14],
      [0.323 * i, 0.649 + k * 0.32, 0.237, 0.083], [0.324 * i, 0.66 + k * 0.32, 0.14, 0.097]]);
    form(0.29 * i, -0.76 + 0.15 * k, 0.1, 0.128, 0.176, 0.1);
    form(0.324 * i, 0.74 + k * 0.32, 0.105, 0.139, 0.209, 0.113);
    for (let j = -1; j <= 1; j++) form(0.324 * i + j * 0.078, 0.866 + k * 0.32, 0.084, 0.057, 0.107, 0.077);
  }
  if (s) {
    limb([[0, -0.87, 0.92, 0.059], [s * 0.41, -1.08, 1.13, 0.051],
      [s * 0.793, -1.27, 0.83, 0.052], [s * 0.726, -1.19, 0.471, 0.046],
      [s * 0.392, -1.04, 0.28, 0.04], [s * 0.42, -0.8, 0.17, 0.089]]);
  }
}

function muse(f, x, y, z, s, mat, trim) {
  const line = (path, m = mat, folds = 0) => sculpt(f, m, path.map(([u, o, h, r]) => [x + s * u, y + o, z + h, r]), folds);
  line([[0, 0, 0, 0.542], [0, -0.066, 0.39, 0.426], [-0.055, 0.04, 1.09, 0.312],
    [0.04, 0, 1.393, 0.203]], mat, 12);
  line([[0.04, 0, 1.314, 0.21], [0, 0.086, 1.726, 0.287], [-0.055, 0.08, 2.03, 0.105]]);
  for (let i = 0; i < 3; i++) line([[-0.221 + i * 0.086, 0.13, 1.87, 0.058],
    [-0.139 + i * 0.085, 0.321, 1.664, 0.05], [0.178, 0.145, 1.347 + i * 0.09, 0.04]], trim);
  line([[0.012, 0.005, 1.328, 0.233], [0.024, 0.015, 1.405, 0.235]], trim);
  head(f, x - s * 0.055, y + 0.08, z + 2.195, 0.206, mat, trim);
  f.shape(trim, oval, x, y - 0.11, z + 2.206, [0.185, 0.164, 0.18]);
  f.shape(mat, oval, x - s * 0.52, y + 0.584, z + 1.827, [0.073, 0.072, 0.1]);
  f.shape(mat, oval, x + s * 0.62, y + 0.27, z + 2.65, [0.084, 0.097, 0.101]);
  line([[0.06, 0, 1.78, 0.189], [0.412, 0.05, 2.082, 0.13],
    [0.596, 0.23, 2.56, 0.077], [0.62, 0.27, 2.64, 0.094]]);
  line([[-0.14, 0, 1.77, 0.168], [-0.53, 0.32, 1.51, 0.116], [-0.52, 0.584, 1.8, 0.078]]);
}

export function chariot(f, s) {
  f.box('patina', 0, 0, -0.075, 3.88, 3.84, 0.165);
  for (const i of [-1, 0, 1]) lion(f, i * 1.13, i);
  for (const i of sides) {
    f.shape('bronze', hoop, i * 0.7, -1.227, 0.61, 0.574);
    for (let j = 0; j < 5; j++) {
      const m = f.matrix(i * 0.7, -1.227, 0.61).multiply(new THREE.Matrix4().makeRotationX(Math.PI * j / 5));
      f.parts.add('patina', bead, m.scale(new THREE.Vector3(0.042, 0.045, 0.585)));
    }
    sculpt(f, 'patina', [[i * 1.03, 0.64, 1.34, 0.033], [i * 0.78, -0.36, 1.19, 0.037],
      [i * 0.51, -0.78, 1.62, 0.035]]);
  }
  f.shape('bronze', oval, 0, -1.18, 0.6, [0.715, 0.702, 0.47]);
  muse(f, 0, -1.16, 0.7, s, 'bronze', 'patina');
  stroke(f, 'patina', [[s * 0.55, -0.84, 3.14, 0.061], [s * 0.94, -0.69, 4.18, 0.034],
    [s * 0.985, -0.675, 4.28, 0.105]]);
  for (const i of sides) sculpt(f, 'bronze', [[s * 0.95, -0.7, 4.19, 0.036],
    [s * 0.63, -0.69 + i * 0.19, 4.21 + i * 0.094, 0.036],
    [s * 0.37, -0.65 + i * 0.32, 4.04 + i * 0.15, 0.039],
    [s * 0.14, -0.59 + i * 0.59, 3.97 + i * 0.205, 0.066]]);
}

export function cornerStatues(f, s) {
  f.box('stone', 0, 0, -0.1, 1.98, 1.42, 0.3);
  muse(f, 0, 0, 0.2, s, 'ivory', 'stone');
  for (const i of sides) {
    f.shape('stone', oval, i * 0.535, 0.17, 0.719, [0.329, 0.3, 0.654]);
    head(f, i * 0.55, 0.24, 1.42, 0.17, 'ivory', 'stone');
  }
}
