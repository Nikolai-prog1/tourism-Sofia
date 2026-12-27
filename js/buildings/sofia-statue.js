// Статуята „София“ на Георги Чапкънов и Станислав Константинов.
// Мерки в метри. +Y сочи към Ларгото, +X към дясната ръка на фигурата.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, lathe } from './kit.js?v=29ba2027';

const FACE = 89;
const CAP = 16;
const TAU = 2 * Math.PI;
const SIDES = [-1, 1];
const { clamp, lerp } = THREE.MathUtils;
const figure = new THREE.Matrix4().makeTranslation(0, 0, CAP);
const stone = new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(FACE - 98.7));
const column = stone.clone().multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 4));
const up = new THREE.Vector3(0, 0, 1);
const oval = new THREE.SphereGeometry(1, 16, 12);

export const view = { bearing: 307, pitch: 62, maxZoom: 19.6 };

const palette = {
  foundation: '#858078',
  grout: '#424641',
  granite: { color: '#414946', roughness: 0.63 },
  bronze: { color: '#394039', roughness: 0.74, metalness: 0.25 },
  shade: { color: '#252823', roughness: 0.8, metalness: 0.24 },
  relief: { color: '#4d5042', roughness: 0.65, metalness: 0.29 },
  gold: { color: '#d8ab56', roughness: 0.46, metalness: 0.29 },
  goldShade: { color: '#ab783c', roughness: 0.48, metalness: 0.43 },
  recess: { color: '#100e0b', roughness: 0.92 },
};

const vec = (point) => new THREE.Vector3(...point);
const bell = (value, centre, width) => Math.exp(-(((value - centre) / width) ** 2));
const smooth = (value) => THREE.MathUtils.smoothstep(value, 0, 1);

// Сеченията (първата колона е височина или дял от дължината) задават габарита.
// Кубичната интерполация пази измерените сечения и заглажда прехода между тях.
function profile(rows, at) {
  const found = rows.findIndex(([level]) => at <= level);
  const end = found < 0 ? rows.length - 1 : Math.max(1, found);
  const a = rows[end - 1], b = rows[end];
  const lo = rows[end - 2] ?? a, hi = rows[end + 1] ?? b;
  const length = b[0] - a[0], t = clamp((at - a[0]) / length, 0, 1);
  return a.slice(1).map((value, i) => {
    const k = i + 1, next = b[k];
    const da = (next - lo[k]) * length / (b[0] - lo[0]);
    const db = (hi[k] - value) * length / (hi[0] - a[0]);
    return lerp(value, next, smooth(t)) + t * (1 - t) * ((1 - t) * da - t * db);
  });
}

// При затворено сечение първата и последната колона споделят върхове и нормали.
function geometry(columns, rows, sample, { loop = false, caps = false, reverse = false } = {}) {
  const stride = columns + Number(!loop);
  const position = [], indices = [];
  function triangle(a, b, c) {
    indices.push(a, reverse ? c : b, reverse ? b : c);
  }
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < stride; i++) position.push(...sample(i / columns, j / rows, j));
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * stride + i, b = j * stride + (i + 1) % stride;
      triangle(a, b, a + stride);
      triangle(b, b + stride, a + stride);
    }
  }
  if (caps) {
    const last = rows * stride;
    for (let i = 1; i < columns - 1; i++) {
      triangle(0, i + 1, i);
      triangle(last, last + i, last + i + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function surface(P, material, columns, rows, sample, options) {
  P.own(material, geometry(columns, rows, sample, options), figure);
}

function horizontal(P, material, columns, rows, sections, sample, options) {
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const z = lerp(sections[0][0], sections.at(-1)[0], i / rows);
    return [z, profile(sections, z)];
  });
  surface(P, material, columns, rows, (u, t, i) => sample(u, t, ...rings[i]), options);
}

// Сечение на обем по крива. Профилите са [x, y, z, полуос, втора полуос].
function sweep(P, material, sections, normal = up, sides = 12, subdivisions = 3) {
  const path = sections.map((p) => vec(p.slice(0, 3)));
  const curve = new THREE.CatmullRomCurve3(path);
  const count = (path.length - 1) * subdivisions;
  const widths = sections.map((p, i) => [i / (path.length - 1), p[3], p[4] ?? p[3]]);
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, centre = curve.getPoint(t), tangent = curve.getTangent(t);
    const [r, h] = profile(widths, t);
    const side = new THREE.Vector3().crossVectors(normal, tangent);
    if (side.lengthSq() < 0.0001) side.crossVectors(new THREE.Vector3(1, 0, 0), tangent);
    side.normalize();
    return [centre, side.multiplyScalar(Math.max(0.001, r)),
      new THREE.Vector3().crossVectors(tangent, side).normalize().multiplyScalar(Math.max(0.001, h))];
  });
  surface(P, material, sides, count, (u, t, i) => {
    const [centre, side, vertical] = rings[i], angle = u * TAU;
    return centre.clone().addScaledVector(side, Math.cos(angle)).addScaledVector(vertical, Math.sin(angle)).toArray();
  }, { loop: true, caps: true });
}

function bead(P, material, [x, y, z], [w, d, h]) {
  P.add(material, oval, figure.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z))
    .scale(new THREE.Vector3(w, d, h)));
}

// Общ профил на ланцетно листо и перо: изпъкнала среда, тънки ръбове и огънат връх.
function vaneShape(outline) {
  return geometry(6, 8, (u, t) => {
    const [width, rise] = profile(outline, t), angle = u * TAU;
    return [width * Math.cos(angle), rise + width * Math.sin(angle) * 0.42, t];
  }, { loop: true, caps: true });
}

const leaf = vaneShape([[0, 0.06, 0], [0.18, 0.66, 0.24], [0.5, 1, 0.55], [0.76, 0.73, 0.86], [1, 0.011, 1]]);
const feather = vaneShape([[0, 0.18, 0], [0.22, 0.74, 0.40], [0.62, 1, 0.65], [0.85, 0.86, 0.85], [1, 0.008, 1]]);

function blade(P, material, a, b, width, camber, normal, shape = leaf) {
  const direction = vec(b).sub(vec(a)), length = direction.length();
  const axis = direction.divideScalar(length);
  const side = new THREE.Vector3().crossVectors(normal, axis).normalize();
  const lift = new THREE.Vector3().crossVectors(axis, side);
  const transform = new THREE.Matrix4().makeBasis(side.multiplyScalar(width), lift.multiplyScalar(camber), axis.multiplyScalar(length));
  P.add(material, shape, figure.clone().multiply(transform.setPosition(...a)));
}

function chamfered(w, d, bevel) {
  const x = w / 2, y = d / 2;
  return [[x, y - bevel], [x - bevel, y], [-x + bevel, y], [-x, y - bevel],
    [-x, -y + bevel], [-x + bevel, -y], [x - bevel, -y], [x, -y + bevel]];
}

// Хоризонталните фуги и фаските са в геометрията на каменната облицовка.
function masonry(P, material, bands, x = 0, y = 0, transform = stone) {
  const rings = bands.map(([, w, d, bevel = 0.024]) => chamfered(w, d, bevel));
  const last = bands.length - 1;
  const positions = [], indices = [];
  for (let j = 0; j < last; j++) {
    for (let i = 0; i < 8; i++) {
      const k = positions.length / 3;
      const next = (i + 1) % 8;
      for (const [row, corner] of [[j, i], [j, next], [j + 1, i], [j + 1, next]]) {
        const [u, v] = rings[row][corner];
        positions.push(u + x, v + y, bands[row][0]);
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  for (const row of [0, last]) {
    const base = positions.length / 3;
    for (const [u, v] of rings[row]) positions.push(u + x, v + y, bands[row][0]);
    for (let i = 1; i < 7; i++) {
      if (row === 0) indices.push(base, base + i + 1, base + i);
      else indices.push(base, base + i, base + i + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  P.own(material, g, transform);
}

function pedestal(P) {
  // Тристранното стълбище е пред площадката и в двата ѝ борда. Отзад е правият зид.
  const plinth = [6.8, 5.3], step = 0.205, riser = 0.163, steps = 13;
  for (let i = 0; i < steps; i++) {
    const run = (steps - i) * step;
    const z = i * riser, w = plinth[0] + 2 * run, d = plinth[1] + run;
    masonry(P, 'foundation', [[z, w, d], [z + riser - 0.025, w, d], [z + riser, w - 0.04, d - 0.04]], 0, run / 2);
  }
  masonry(P, 'grout', [[2.10, 6.84, 5.34], [2.22, 6.84, 5.34]]);
  masonry(P, 'granite', [[2.21, 2.71, 2.93], [2.30, 2.75, 2.97], [2.51, 2.75, 2.97],
    [2.54, 2.47, 2.68], [3.52, 2.47, 2.68], [3.56, 2.53, 2.73],
    [3.86, 2.53, 2.73], [4, 1.91, 2.05]]);

  // Пилонът е завъртян диагонално спрямо квадратния капител.
  const width = (z) => lerp(1.26, 1.13, (z - 4) / 10.77);
  const depth = (z) => lerp(1.37, 1.19, (z - 4) / 10.77);
  masonry(P, 'grout', [[4, 1.24, 1.35], [14.80, 1.11, 1.17]], 0, 0, column);
  for (let i = 0; i < 13; i++) {
    const from = lerp(4, 14.77, i / 13), to = lerp(4, 14.77, (i + 1) / 13);
    const band = (z, inset) => [z, width(z) - inset, depth(z) - inset, 0.052];
    masonry(P, 'granite', [band(from + 0.006, 0.014), band(from + 0.018, 0),
      band(to - 0.016, 0), band(to - 0.004, 0.014)], 0, 0, column);
  }
  masonry(P, 'granite', [[14.76, 1.13, 1.19, 0.053], [14.90, 1.17, 1.23, 0.053]], 0, 0, column);
  masonry(P, 'granite', [[14.86, 1.26, 1.32], [14.96, 1.32, 1.37],
    [15.55, 1.80, 1.89], [15.86, 1.80, 1.89], [15.90, 1.86, 1.96]]);
  masonry(P, 'grout', [[15.89, 1.82, 1.92], [15.935, 1.82, 1.92]]);
  masonry(P, 'granite', [[15.93, 1.75, 1.81], [15.98, 1.75, 1.81], [CAP, 1.72, 1.78]]);
}

// Външният контур на хитона е измерен по фронталния и страничния кадър.
// z, център по X, полуширина, предна и задна дълбочина, амплитуда на основните дипли.
const SKIRT = [
  [0.025, 0.02, 0.75, 0.51, 0.47, 0.07], [0.35, 0.04, 0.68, 0.49, 0.66, 0.07],
  [0.8, 0.06, 0.65, 0.44, 1.02, 0.072], [1.35, 0.035, 0.64, 0.42, 1.45, 0.066],
  [1.9, 0, 0.67, 0.47, 1.73, 0.064], [2.45, -0.035, 0.72, 0.54, 2.13, 0.061],
  [2.95, -0.035, 0.77, 0.61, 2.17, 0.052], [3.45, -0.03, 0.84, 0.66, 2.26, 0.044],
  [3.97, -0.02, 0.86, 0.63, 1.69, 0.036], [4.38, -0.018, 0.8, 0.56, 0.96, 0.028],
  [4.72, 0, 0.70, 0.49, 0.62, 0.020], [4.98, 0, 0.61, 0.43, 0.48, 0.014],
];

const TORSO = [
  [4.72, 0.655, 0.47, 0.55], [5.06, 0.575, 0.43, 0.46], [5.32, 0.58, 0.46, 0.45],
  [5.60, 0.66, 0.53, 0.46], [5.94, 0.76, 0.53, 0.46], [6.22, 0.82, 0.48, 0.45],
  [6.41, 0.75, 0.39, 0.39], [6.51, 0.58, 0.34, 0.33], [6.61, 0.265, 0.261, 0.237],
];

function robePoint(angle, z, [cx, w, front, back, fold]) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const wake = Math.max(0, -sin);
  const turn = angle + 0.13 * Math.sin(z * 1.4) + wake * 0.205 * z;
  const pleats = fold * (0.54 * Math.sin(14 * turn) + 0.27 * Math.cos(23 * turn + 0.7 * z)
    + 0.19 * Math.cos(38 * turn - 0.8 * z));
  const leg = 0.16 * bell(cos, 0.40, 0.26) * bell(z, 2.86, 1.30)
    + 0.084 * bell(cos, -0.48, 0.23) * bell(z, 1.48, 1.28) - 0.051 * bell(cos, -0.08, 0.16) * bell(z, 2.35, 1.55);
  const rear = back * (1 + wake * (0.106 * Math.sin(11 * angle + 4.2 * z) + 0.024 * Math.sin(22 * turn)));
  return [cx + (w + pleats) * cos + wake * 0.15 * Math.sin(1.35 * z),
    (sin >= 0 ? front + leg : rear) * sin + pleats * sin, z];
}

function torsoPoint(angle, z, [w, front, back], cloth) {
  const cos = Math.cos(angle), sin = Math.sin(angle), x = w * cos;
  const bust = (0.15 * bell(Math.abs(x), 0.33, 0.25) * bell(z, 5.92, 0.38)) * Math.max(0, sin);
  // Диплите се събират към средата на колана и минават косо през корсажа.
  const fold = cloth ? 0.021 * Math.sin(26 * angle + Math.sign(cos) * 20 * (z - 5.35))
    * bell(z, 5.56, 0.43) : 0;
  return [x, (sin >= 0 ? front + bust : back) * sin + fold * sin - Number(!cloth) * 0.006, z];
}

const COLLAR = [[5.70, 0.012], [5.94, 0.22], [6.23, 0.50], [6.45, 0.79], [6.61, 1.10]];
const collar = (z) => profile(COLLAR, z)[0];

function costume(P) {
  horizontal(P, 'bronze', 84, 76, SKIRT, (u, t, z, frame) => {
    const angle = TAU * u;
    const point = robePoint(angle, z, frame);
    point[2] += 0.018 * (1 - t) ** 12 * (1 + Math.cos(14 * angle));
    return point;
  }, { loop: true });

  horizontal(P, 'bronze', 64, 45, TORSO, (u, t, z, frame) => {
    const gap = z >= 5.70 ? collar(z) : 0;
    return torsoPoint(Math.PI / 2 + gap + (TAU - 2 * gap) * u, z, frame, true);
  });
  surface(P, 'gold', 24, 24, (u, t) => {
    const z = lerp(5.70, 6.61, t);
    return torsoPoint(Math.PI / 2 + (2 * u - 1) * collar(z), z, profile(TORSO, z), false);
  });
  for (const side of SIDES) {
    const hem = Array.from({ length: 10 }, (_, i) => {
      const z = lerp(5.54, 6.60, i / 9);
      const angle = Math.PI / 2 + side * (collar(z) + 0.025) - (z < 5.70 ? 2 * (5.70 - z) : 0);
      return [...torsoPoint(angle, z, profile(TORSO, z), true), 0.019, 0.011];
    });
    sweep(P, 'bronze', hem, new THREE.Vector3(0, 1, 0), 7, 1);
  }

  // Тесният колан придържа застъпените отстрани платки на корсажа.
  const belt = Array.from({ length: 33 }, (_, i) => {
    const a = i * TAU / 32;
    const z = 5.24 + 0.048 * Math.cos(2 * a) - 0.018 * Math.sin(a);
    const [x, y] = torsoPoint(a, z, profile(TORSO, z), true);
    return [x * 1.035, y * 1.035, z, 0.024, 0.023];
  });
  sweep(P, 'goldShade', belt, up, 8, 1);
  for (const side of SIDES) {
    const flap = (u, t) => {
      const angle = Math.PI / 2 + side * lerp(0.018, Math.PI + 0.09, u);
      const shape = 0.13 * Math.cos(2.4 * angle + side * 0.7) + 0.031 * Math.cos(25 * angle);
      const z = lerp(5.25, 4.29 + shape, t);
      const [x, y] = torsoPoint(angle, Math.max(z, 4.73), profile(TORSO, Math.max(z, 4.73)), true);
      const pleat = (0.016 + 0.043 * t) * Math.sin(angle * 16 + 5.5 * (1 - t)) + 0.015 * Math.cos(31 * angle + 8 * t);
      const spread = 1 + (0.19 + 0.12 * Math.sin(u * Math.PI)) * t + pleat;
      return [x * spread, y * spread + 0.056 * t * Math.sin(angle), z];
    };
    surface(P, 'bronze', 50, 20, flap, { reverse: side === 1 });
    sweep(P, 'bronze', Array.from({ length: 51 }, (_, i) => [...flap(i / 50, 1), 0.030, 0.018]), up, 7, 1);
    for (let fold = 0; fold < 3; fold++) {
      const crease = Array.from({ length: 11 }, (_, i) => {
        const t = i / 10, [x, y, z] = flap(lerp(0.016, 0.205 + 0.028 * fold, t), 0.39 + 0.13 * fold - 0.24 * t);
        const r = 0.009 + 0.016 * Math.sin(Math.PI * t);
        return [x, y + 0.012, z, r, r * 0.76];
      });
      sweep(P, 'bronze', crease, new THREE.Vector3(0, 1, 0), 8, 1);
    }
  }

  // Двата свободни подгъва на хитона продължават диплите върху гърба.
  for (const [from, to, top, bottom, reach, phase] of [[3.37, 5.99, 4.58, 2.45, 0.60, 0.4],
    [3.27, 5.77, 3.04, 0.83, 0.46, 1.6]]) {
    const drape = (u, t) => {
      const cross = Math.sin(Math.PI * u);
      const a = lerp(from, to, u) + (0.25 - 0.18 * u) * (1 - t);
      const wave = Math.sin(22 * u + phase + t * 2);
      const curl = t ** 3 * cross * (0.15 * wave + 0.046 * Math.sin(52 * u + 6 * t));
      const z = lerp(top - 0.43 * (u - 0.5), bottom + 0.82 * cross - 0.40 * u, t) + curl;
      const [x, y] = robePoint(a, z, profile(SKIRT, z));
      const throwBack = (reach + curl * 0.72) * cross * t ** 1.9;
      return [x + 0.19 * (u - 0.5) * t * cross, y - 0.012 - throwBack, z];
    };
    foldedEdge(P, drape, 52, 22);
  }

  // Късата преметната драперия е видима над набраната пола отзад.
  foldedEdge(P, (u, t) => {
    const cross = 2 * u - 1, swell = Math.sin(Math.PI * u);
    const fold = (0.070 * Math.sin(25 * u + 13.5 * t) + 0.022 * Math.sin(50 * u - 9 * t)) * t;
    return [cross * (0.56 + 0.19 * t) + 0.22 * t,
      -0.22 - t * (0.15 + 0.87 * swell) + fold,
      6.47 - t * (0.48 + 0.64 * swell) + fold + 0.06 * cross];
  }, 48, 23);

  for (const side of SIDES) {
    bead(P, 'gold', [side * 0.245, 0.465, 0.090], [0.173, 0.239, 0.085]);
    for (let i = 0; i < 5; i++) {
      bead(P, 'gold', [side * (0.129 + i * 0.061), 0.655 - 0.015 * i, 0.058 - 0.004 * i],
        [0.046 - 0.005 * i, 0.097 - 0.009 * i, 0.055 - 0.005 * i]);
    }
  }
}

// Двете страни на свободния ръб са с дебелина и със заоблен подгъв.
function foldedEdge(P, sample, columns, rows) {
  const outer = geometry(columns, rows, sample, { reverse: true }), inner = outer.clone();
  const { position, normal } = inner.attributes;
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(normal, i).negate();
    p.fromBufferAttribute(position, i).addScaledVector(n, 0.018);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  const indices = inner.index.array;
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  P.own('bronze', outer, figure);
  P.own('shade', inner, figure);
  sweep(P, 'bronze', Array.from({ length: columns + 1 }, (_, i) => [...sample(i / columns, 1), 0.016]), up, 6, 1);
}

// Маската има отчетлив профил, хлътнали очи, изпъкнали скули и затворени устни.
// z, полуширина, център по Y, дълбочина отпред и отзад.
const HEAD = [
  [7.017, 0.125, 0.10, 0.195, 0.145], [7.055, 0.204, 0.11, 0.245, 0.195],
  [7.12, 0.284, 0.065, 0.293, 0.253], [7.23, 0.312, 0.047, 0.303, 0.294],
  [7.34, 0.352, 0.028, 0.331, 0.32], [7.46, 0.354, 0.019, 0.339, 0.34],
  [7.57, 0.349, 0.018, 0.345, 0.351], [7.70, 0.352, 0.002, 0.339, 0.357],
  [7.81, 0.32, -0.016, 0.315, 0.335], [7.93, 0.20, -0.023, 0.217, 0.24],
  [7.965, 0.025, -0.035, 0.03, 0.031],
];

function faceY(x, z, [width, cy, front]) {
  const centre = Math.sqrt(Math.max(0, 1 - (x / width) ** 2));
  const bridge = 0.116 * bell(x, 0, 0.088) * bell(z, 7.43, 0.165);
  const tip = 0.110 * bell(x, 0, 0.081) * bell(z, 7.319, 0.055);
  const wings = 0.062 * bell(Math.abs(x), 0.081, 0.040) * bell(z, 7.292, 0.033);
  const cheek = 0.064 * bell(Math.abs(x), 0.211, 0.112) * bell(z, 7.390, 0.092);
  const socket = 0.101 * bell(Math.abs(x), 0.163, 0.092) * bell(z, 7.519, 0.064);
  const brow = 0.062 * bell(Math.abs(x), 0.16, 0.117) * bell(z, 7.588, 0.046);
  const mouth = bell(x, 0, 0.122) * (0.046 * bell(z, 7.218, 0.035) + 0.045 * bell(z, 7.172, 0.026));
  const chin = 0.031 * bell(x, 0, 0.118) * bell(z, 7.101, 0.046);
  return cy + centre * (front + bridge + tip + wings + cheek - socket + brow + mouth + chin);
}

function portrait(P) {
  const neck = [[6.61, 0.265, 0.261, 0.237, 0], [6.73, 0.219, 0.238, 0.197, 0.012],
    [6.88, 0.193, 0.223, 0.178, 0.028], [7.06, 0.203, 0.245, 0.174, 0.033], [7.16, 0.194, 0.250, 0.166, 0.034]];
  surface(P, 'gold', 42, 25, (u, t) => {
    const z = lerp(6.605, 7.16, t), a = u * TAU, sin = Math.sin(a);
    const [w, depth, back, cy] = profile(neck, z);
    const muscle = 0.013 * Math.sin(Math.PI * t) * bell(Math.abs(Math.cos(a)), 0.50 + t * 0.32, 0.16);
    return [w * Math.cos(a), (sin > 0 ? depth + muscle : back) * sin + cy, z];
  }, { loop: true });

  horizontal(P, 'gold', 86, 65, HEAD, (u, t, z, row) => {
    const a = u * TAU, sin = Math.sin(a), x = row[0] * Math.cos(a);
    return [x, sin >= 0 ? faceY(x, z, row) : row[1] + row[3] * sin, z];
  }, { loop: true, caps: true });

  const skin = (x, z, lift) => [x, faceY(x, z, profile(HEAD, z)) + lift, z];
  for (const side of SIDES) {
    const eye = (t, h, lift = 0) => {
      const x = side * lerp(0.074, 0.265, t);
      const arch = Math.sin(Math.PI * t) ** 0.84;
      const z = 7.5 + 0.018 * t + arch * lerp(-0.013, 0.043, h);
      return skin(x, z, lift);
    };
    surface(P, 'recess', 20, 7, (u, v) => eye(lerp(0.004, 0.996, u), v, 0.004), { reverse: side === 1 });
    for (const h of [0, 1]) {
      sweep(P, h ? 'gold' : 'goldShade', Array.from({ length: 14 }, (_, i) => {
        const t = i / 13;
      return [...eye(t, h, 0.004), 0.003 + 0.006 * Math.sin(Math.PI * t)];
      }), new THREE.Vector3(0, 1, 0), 8, 1);
    }
    sweep(P, 'goldShade', [[...skin(side * 0.048, 7.276, 0.003), 0.006],
      [...skin(side * 0.075, 7.279, 0.007), 0.010], [...skin(side * 0.112, 7.289, 0.003), 0.004]],
    new THREE.Vector3(0, 1, 0), 8);
  }
  sweep(P, 'goldShade', [[-0.122, 7.194], [-0.074, 7.195], [-0.030, 7.201], [0, 7.198],
    [0.031, 7.201], [0.069, 7.195], [0.122, 7.194]].map(([x, z], i) => [...skin(x, z, 0.001), i % 6 ? 0.004 : 0.002]),
  new THREE.Vector3(0, 1, 0), 8, 2);

  hair(P);
  crown(P);
}

function hair(P) {
  const comb = [
    [6.80, 0.225, -0.12, 0.11, 0.16], [6.98, 0.327, -0.13, 0.18, 0.22],
    [7.20, 0.38, -0.10, 0.24, 0.303], [7.46, 0.404, -0.10, 0.29, 0.328],
    [7.71, 0.386, -0.088, 0.28, 0.309], [7.89, 0.31, -0.072, 0.29, 0.282],
    [7.997, 0.042, -0.065, 0.065, 0.059],
  ];
  horizontal(P, 'bronze', 68, 42, comb, (u, t, z, [width, cy, front, back]) => {
    const gap = lerp(0.81, 0.020, smooth((z - 7.73) / 0.23));
    const a = Math.PI / 2 + gap + (TAU - 2 * gap) * u;
    const rib = (0.008 * Math.sin(31 * a + 4 * Math.sin(z * 6)) + 0.005 * Math.cos(51 * a + z * 7))
      * Math.sin(Math.PI * t) ** 0.5;
    const sin = Math.sin(a), cos = Math.cos(a);
    return [(width + rib) * cos, cy + ((sin > 0 ? front : back) + rib) * sin, z];
  });

  // Кошничният кок, плитката при тила и навитите странични кичури.
  surface(P, 'bronze', 58, 34, (u, t) => {
    const a = u * TAU, b = lerp(-1.55, 1.55, t);
    const weave = 1 + (0.023 + 0.017 * Math.cos(30 * a)) * Math.cos(35 * b + 0.5 * Math.sin(30 * a));
    return [0.305 * Math.cos(a) * Math.cos(b) * weave,
      -0.335 + 0.261 * Math.sin(a) * Math.cos(b) * weave, 7.43 + 0.35 * Math.sin(b)];
  }, { loop: true, caps: true });
  for (const side of SIDES) {
    const tuft = Array.from({ length: 58 }, (_, i) => {
      const t = i / 57, a = 0.5 + t * TAU * 2.18;
      const r = lerp(0.250, 0.021, t), scallop = 1 + 0.12 * Math.cos(i * 2.2);
      return [side * (0.325 + 0.081 * Math.sin(Math.PI * t) + 0.025 * t), -0.11 + 0.85 * r * Math.cos(a),
        7.395 + r * Math.sin(a), 0.042 * scallop, 0.038 * scallop];
    });
    sweep(P, 'bronze', tuft, new THREE.Vector3(side, 0, 0), 11, 1);
    for (let i = 0; i < 7; i++) {
      const offset = (i - 3) * 0.029;
      sweep(P, 'bronze', [[side * 0.370, 0.074 + offset, 7.43, 0.006],
        [side * 0.391, 0.085 + offset, 7.17, 0.027], [side * 0.322, 0.045 + offset, 6.97, 0.028],
        [side * 0.226, -0.092 + offset + i * 0.006, 6.83 + i * 0.009, 0.008]], new THREE.Vector3(1, 0, 0), 7, 3);
    }
  }
  for (let strand = 0; strand < 3; strand++) {
    const band = Array.from({ length: 28 }, (_, i) => {
      const t = i / 27, a = lerp(-Math.PI, 0, t);
      const z = 7.055 + 0.115 * Math.sin(Math.PI * t) + 0.027 * Math.sin(8 * a + strand * TAU / 3);
      return [0.32 * Math.cos(a), -0.14 + 0.394 * Math.sin(a), z, 0.033];
    });
    sweep(P, 'bronze', band, up, 8, 1);
  }
}

function crown(P) {
  const base = figure.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.014, 7.755))
    .multiply(new THREE.Matrix4().makeRotationX(0.095)).scale(new THREE.Vector3(1.02, 0.93, 1));
  P.own('gold', lathe([[0.343, 0.005], [0.353, 0], [0.373, 0.005], [0.389, 0.181], [0.385, 0.192],
    [0.358, 0.192], [0.343, 0.005]], 80), base);
  for (let i = 0; i < 8; i++) {
    const centre = Math.PI / 2 + i * TAU / 8;
    const outer = [], inner = [];
    for (let j = 0; j <= 5; j++) {
      const a = centre + lerp(-0.212, 0.212, j / 5);
      outer.push(new THREE.Vector2(0.390 * Math.cos(a), 0.390 * Math.sin(a)));
      inner.unshift(new THREE.Vector2(0.358 * Math.cos(a), 0.358 * Math.sin(a)));
    }
    const block = new THREE.ExtrudeGeometry(new THREE.Shape([...outer, ...inner]), { depth: 0.096, bevelEnabled: false });
    P.own('gold', block, base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.191)));
    const a = centre + TAU / 16;
    bead(P, 'goldShade', [0.378 * Math.cos(a), -0.014 + 0.354 * Math.sin(a), 7.831 + 0.032 * Math.sin(a)], [0.020, 0.019, 0.017]);
  }
  for (const side of SIDES) {
    sweep(P, 'goldShade', [[side * 0.325, 0.186, 7.782, 0.023, 0.012],
      [side * 0.349, 0.211, 7.493, 0.019, 0.012], [side * 0.363, 0.214, 7.137, 0.019, 0.012]],
    new THREE.Vector3(0, 1, 0), 8);
    bead(P, 'gold', [side * 0.365, 0.227, 7.151], [0.071, 0.033, 0.080]);
    sweep(P, 'goldShade', [[side * 0.366, 0.261, 7.105, 0.008], [side * 0.366, 0.261, 7.192, 0.008]],
      new THREE.Vector3(0, 1, 0), 6, 1);
    sweep(P, 'goldShade', [[side * 0.331, 0.257, 7.155, 0.008], [side * 0.400, 0.257, 7.155, 0.008]],
      new THREE.Vector3(0, 1, 0), 6, 1);
  }
}

const RIGHT_SLEEVE = [
  [0, 0.39, -0.09, 6.46, 5.29, 0.225], [0.2, 0.71, 0.13, 6.49, 4.74, 0.41],
  [0.43, 1.01, 0.44, 6.04, 4.40, 0.44], [0.68, 1.30, 0.82, 5.70, 4.24, 0.42],
  [0.88, 1.50, 1.105, 5.47, 4.44, 0.39], [1, 1.66, 1.31, 5.33, 4.59, 0.273],
];
const LEFT_SLEEVE = [
  [0, 0.39, -0.10, 6.45, 5.32, 0.225], [0.21, 0.73, 0.15, 6.42, 4.71, 0.40],
  [0.43, 1.05, 0.58, 6.17, 4.33, 0.46], [0.66, 1.27, 0.96, 5.97, 4.25, 0.46],
  [0.87, 1.44, 1.31, 5.84, 4.42, 0.42], [1, 1.60, 1.59, 5.80, 4.75, 0.315],
];

function sleeve(P, side, sections) {
  const outward = side === 1 ? [0.87, -0.5] : [0.89, 0.46];
  const cuff = (u, t, [x, y, top, bottom, width]) => {
    const a = u * TAU, sin = Math.sin(a), cos = Math.cos(a);
    const pucker = (0.013 * Math.sin(32 * a - 11 * t) + 0.024 * Math.cos(11 * a + 4 * t)
      + 0.037 * Math.sin(6 * a + 7 * t)) * (0.48 + 0.52 * Math.sin(t * Math.PI / 2));
    const hang = (1 - sin) / 2;
    const bulge = (width + pucker) * cos;
    return [side * (x - 0.24 * hang * t ** 2) + outward[0] * bulge,
      y + outward[1] * bulge - 0.29 * hang * t ** 2,
      lerp(bottom, top, 1 - hang) + pucker * sin - 0.06 * cos];
  };
  horizontal(P, 'bronze', 72, 36, sections, (u, t, level, ring) => cuff(u, level, ring), { loop: true, reverse: true });
  // Вдлъбнатата вътрешна повърхност на ръкава затваря бронза под предмишницата.
  const end = sections.at(-1).slice(1), [x, y, top, bottom] = end;
  surface(P, 'shade', 72, 12, (u, t) => {
    const [bx, by, bz] = cuff(u, 1, end);
    const r = lerp(0.008, 1, t);
    return [lerp(side * (x - 0.26), bx, r), lerp(y - 0.30, by, r), lerp(lerp(bottom, top, 0.62), bz, r)];
  }, { loop: true, caps: true });
  const edge = Array.from({ length: 73 }, (_, i) => [...cuff(i / 72, 1, end), 0.019]);
  sweep(P, 'bronze', edge, vec([side, 2, 0]).normalize(), 7, 1);
  if (side > 0) {
    for (const [t, r] of [[0.28, 0.050], [0.40, 0.066], [0.53, 0.062], [0.64, 0.043]]) {
      const [x, y, z] = cuff(0.385, t, profile(sections, t));
      bead(P, 'goldShade', [x - 0.006, y + 0.022, z + 0.008], [r * 0.68, r * 0.42, r]);
    }
  }
}

const coin = new THREE.CylinderGeometry(1, 1, 0.19, 20).rotateX(Math.PI / 2);

function hands(P) {
  sleeve(P, 1, RIGHT_SLEEVE);
  sleeve(P, -1, LEFT_SLEEVE);

  // Позлатеният бронз излиза от широкия маншет и следва сухожилията към китката.
  sweep(P, 'gold', [[1.57, 1.25, 5.15, 0.20, 0.16], [1.73, 1.46, 5.08, 0.176, 0.149],
    [1.88, 1.65, 4.94, 0.143, 0.121], [2.11, 1.94, 4.81, 0.105, 0.088],
    [2.25, 2.13, 4.75, 0.092, 0.078]], up, 20);
  sweep(P, 'gold', [[-1.52, 1.54, 5.63, 0.22, 0.180], [-1.73, 1.84, 5.59, 0.186, 0.146],
    [-1.92, 2.15, 5.58, 0.142, 0.110], [-2.14, 2.51, 5.56, 0.112, 0.087],
    [-2.29, 2.67, 5.57, 0.103, 0.081]], up, 20);

  fingeredPalm(P, [2.24, 2.09, 4.76], [0.64, 0.77, -0.03], false);
  fingeredPalm(P, [-2.27, 2.64, 5.57], [-0.56, 0.82, 0.06], true);
  wreath(P);
}

function fingeredPalm(P, origin, aim, coins) {
  const tangent = vec(aim).normalize(), across = new THREE.Vector3().crossVectors(up, tangent).normalize();
  const top = new THREE.Vector3().crossVectors(tangent, across);
  const hand = (u, v, h) => vec(origin).addScaledVector(tangent, u).addScaledVector(across, v).addScaledVector(top, h).toArray();
  const path = (rows) => rows.map(([u, v, h, r, d]) => [...hand(u, v, h), r, d]);
  sweep(P, 'gold', path([[-0.06, 0, 0, 0.095, 0.076], [0.08, 0.012, 0.002, 0.127, 0.076],
    [0.18, 0.013, -0.006, 0.147, 0.077], [0.24, 0.003, -0.009, 0.126, 0.061]]), top, 18);

  const direction = coins ? -1 : 1;
  for (let i = 0; i < 4; i++) {
    const offset = direction * (0.109 - 0.071 * i);
    const size = [0.98, 1.08, 0.99, 0.82][i];
    const r = 0.040 - 0.003 * i;
    const fingers = coins
      ? [[0.202, offset, -0.005, r + 0.004], [0.27, offset * 1.08, 0.016, r],
        [0.205 + 0.147 * size, offset, 0.066, r * 0.88], [0.202 + 0.094 * size, offset * 0.92, 0.123, r * 0.68]]
      : [[0.217, offset, 0.015, r], [0.307, offset, -0.014, r],
        [0.216 + 0.131 * size, offset - 0.006, -0.087, r * 0.79], [0.265, offset - 0.017, -0.117, r * 0.67]];
    sweep(P, 'gold', path(fingers), top, 10, 3);
  }
  sweep(P, 'gold', path([[0.075, 0.09 * direction, 0.016, 0.061], [0.143, 0.160 * direction, 0.046, 0.058],
    [0.25, 0.142 * direction, 0.104, 0.045], [0.305, 0.078 * direction, 0.098, 0.035]]), top, 11);

  if (coins) {
    for (const [i, offset] of [0.074, 0.017, -0.028].entries()) {
      const centre = hand(0.276 + i * 0.016, offset, 0.103 + i * 0.007);
      const radius = [0.049, 0.044, 0.041][i];
      const m = figure.clone().multiply(new THREE.Matrix4().makeBasis(across, top, tangent)
        .setPosition(...centre)).multiply(new THREE.Matrix4().makeRotationY(0.34 + 0.19 * i));
      P.add('goldShade', coin, m.clone().scale(new THREE.Vector3(radius, radius, 0.072)));
      P.add('gold', coin, m.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.008))
        .scale(new THREE.Vector3(radius * 0.85, radius * 0.85, 0.050)));
    }
  }
}

function wreath(P) {
  const normal = vec([0.33, -0.30, 0.895]).normalize();
  const main = vec([0.74, 0.66, 0.26]).projectOnPlane(normal).normalize();
  const across = new THREE.Vector3().crossVectors(normal, main);
  const grip = vec([2.413, 2.295, 4.763]);
  const centre = grip.clone().addScaledVector(main, 0.51);
  const ring = (a, offset = 0, lift = 0) => centre.clone()
    .addScaledVector(main, (0.53 + offset) * Math.cos(a))
    .addScaledVector(across, (0.409 + offset) * Math.sin(a))
    .addScaledVector(normal, lift).toArray();

  // Двата стъблени края се пресичат при дланта. Върховете едва се допират.
  for (const side of SIDES) {
    const stem = Array.from({ length: 22 }, (_, i) => {
      const t = i / 21;
      return [...ring(side * lerp(Math.PI + 0.12, 0.071, t), -0.015, side * 0.030 * (1 - t)),
        lerp(0.057, 0.022, t)];
    });
    sweep(P, 'shade', stem, normal, 9, 1);
    for (let i = 0; i < 14; i++) {
      const a = side * lerp(3.01, 0.247, i / 13);
      for (const row of [-1, 0, 1]) {
        const from = ring(a + side * row * 0.045, row * 0.031, row === 0 ? -0.045 : 0.021);
        const to = ring(a - side * (0.34 - 0.06 * row), row * 0.085, row === 0 ? -0.023 : 0.02);
        blade(P, i % 5 === 1 && row === -1 ? 'relief' : 'bronze', from, to, 0.050 + 0.009 * Math.sin(i * 1.8), 0.021, normal);
      }
    }
  }

  // Лентите падат свободно под пръстите.
  for (const [a, b, c] of [
    [[2.38, 2.28, 4.76], [2.18, 2.42, 4.55], [1.95, 2.50, 4.55]],
    [[2.42, 2.31, 4.75], [2.33, 2.45, 4.48], [2.16, 2.67, 4.42]],
  ]) sweep(P, 'bronze', [[...a, 0.034, 0.011], [...b, 0.049, 0.012], [...c, 0.037, 0.008]], up, 8, 4);
}

// Совата е висока 1,10 м. Погледът ѝ е завъртян спрямо погледа на фигурата.
const birdAngle = 0.82;
const birdForward = new THREE.Vector3(Math.sin(birdAngle), Math.cos(birdAngle), 0);
const birdSide = new THREE.Vector3(birdForward.y, -birdForward.x, 0);
const bird = ([x, y, z]) => [-1.55 + birdSide.x * x + birdForward.x * y,
  1.49 + birdSide.y * x + birdForward.y * y, 5.78 + z];
const birdPath = (rows) => rows.map(([x, y, z, w, d]) => [...bird([x, y, z]), w, d]);

function owl(P) {
  const body = [
    [0.035, -0.02, 0.125, 0.107], [0.14, 0.002, 0.151, 0.134], [0.31, 0.025, 0.206, 0.181],
    [0.49, 0.011, 0.229, 0.203], [0.68, 0.027, 0.204, 0.185], [0.79, 0.054, 0.170, 0.157],
    [0.88, 0.071, 0.182, 0.171], [0.98, 0.079, 0.163, 0.157], [1.035, 0.080, 0.078, 0.092],
  ];
  horizontal(P, 'bronze', 42, 43, body, (u, t, z, [cy, w, d]) => {
    const a = u * TAU;
    const plumage = 0.009 * Math.cos(16 * a + 19 * z) * Math.sin(Math.PI * t);
    return bird([(w + plumage) * Math.cos(a), cy + (d + plumage) * Math.sin(a), z]);
  }, { loop: true, caps: true });

  for (const side of SIDES) {
    bead(P, 'bronze', bird([side * 0.075, 0.198, 0.920]), [0.090, 0.061, 0.085]);
    bead(P, 'shade', bird([side * 0.076, 0.248, 0.925]), [0.042, 0.028, 0.040]);
    bead(P, 'relief', bird([side * 0.074, 0.272, 0.930]), [0.014, 0.012, 0.016]);
    sweep(P, 'bronze', birdPath([[side * 0.118, 0.092, 0.951, 0.079, 0.050],
      [side * 0.158, 0.080, 1.022, 0.043, 0.025], [side * 0.181, 0.050, 1.10, 0.005]]), birdForward, 10);
    for (let toe = 0; toe < 3; toe++) {
      const x = side * (0.058 + 0.047 * toe);
      sweep(P, 'shade', birdPath([[side * 0.10, -0.01, 0.13, 0.022],
        [x, 0.072, 0.032, 0.021], [x, 0.178, 0.019, 0.017], [x, 0.202, -0.015, 0.005]]), up, 7, 2);
    }
    wing(P, side);
  }
  sweep(P, 'shade', birdPath([[0, 0.197, 0.93, 0.052, 0.039], [0, 0.290, 0.878, 0.037, 0.044],
    [0, 0.273, 0.821, 0.006, 0.019]]), birdSide, 11);

  for (let row = 0; row < 7; row++) {
    const z = 0.255 + row * 0.069;
    const [cy, w, d] = profile(body, z);
    for (let j = 0; j < 7; j++) {
      const a = lerp(0.10, 2.92, (j + 0.4 * (row % 2)) / 7);
      const front = new THREE.Vector3().addScaledVector(birdSide, Math.cos(a)).addScaledVector(birdForward, Math.sin(a));
      const at = (spread, height) => bird([w * Math.cos(a) * spread, cy + d * Math.sin(a) * spread, height]);
      blade(P, 'bronze', at(0.99, z + 0.066), at(1.02, z - 0.03), 0.038, 0.011, front, feather);
    }
  }
  for (let i = -2; i <= 2; i++) {
    blade(P, 'bronze', bird([0.038 * i, -0.144, 0.26]), bird([0.061 * i, -0.31, -0.028]),
      0.058, 0.029, birdForward);
  }
}

function wing(P, side) {
  const at = ([x, y, z]) => bird([side * x * 0.74, y, z + 0.49 * y + (side < 0 ? 0 : -0.036 * x)]);
  const wingNormal = up.clone().addScaledVector(birdForward, -0.49).normalize();
  const line = (rows) => rows.map(([x, y, z, w, d]) => [...at([x, y, z]), w, d]);
  sweep(P, 'bronze', line([[0.10, 0.005, 0.68, 0.174, 0.106], [0.36, 0.006, 0.70, 0.229, 0.107],
    [0.60, -0.018, 0.755, 0.204, 0.071], [0.85, -0.055, 0.745, 0.145, 0.044],
    [1.06, -0.113, 0.690, 0.072, 0.022]]), up, 18);

  // Дългите махови пера дават стъпаловидния край, покривните пера застъпват корените им.
  const tips = [
    [0.47, 0.003, 1.57, -0.149], [0.56, -0.033, 1.61, -0.261],
    [0.60, -0.067, 1.56, -0.370], [0.59, -0.10, 1.46, -0.471],
    [0.55, -0.126, 1.34, -0.548], [0.48, -0.145, 1.20, -0.600],
    [0.40, -0.147, 1.06, -0.632], [0.34, -0.149, 0.93, -0.657],
    [0.30, -0.145, 0.80, -0.654], [0.25, -0.145, 0.69, -0.628],
    [0.20, -0.132, 0.57, -0.577], [0.18, -0.10, 0.45, -0.496],
  ];
  for (const [i, [x, y, end, back]] of tips.entries()) {
    const a = at([x, y, 0.714 - 0.003 * i]), b = at([end, back, 0.714 - 0.008 * i]);
    blade(P, 'bronze', a, b, lerp(0.101, 0.086, i / 11), 0.031, wingNormal, feather);
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 10; i++) {
      const t = (i + 0.34 * (row % 2)) / 10;
      const span = 0.20 + 0.85 * t - row * 0.02, y = 0.155 - 0.113 * row - 0.18 * t ** 2;
      const z = 0.767 + 0.026 * Math.sin(t * Math.PI) - 0.037 * row;
      const a = at([span, y, z]), b = at([span + 0.08 + row * 0.037, y - 0.118 - row * 0.021, z - 0.031]);
      blade(P, (i + row) % 7 === 0 ? 'relief' : 'bronze', a, b, 0.068, 0.022, wingNormal, feather);
      blade(P, 'bronze', at([span, y + 0.013, z - 0.103]),
        at([span + 0.11, y - 0.16, z - 0.129]), 0.064, 0.021, wingNormal.clone().negate(), feather);
    }
  }
}

export function build() {
  const parts = new Parts(palette);
  pedestal(parts);
  costume(parts);
  portrait(parts);
  hands(parts);
  owl(parts);

  const body = parts.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(-FACE);
  const model = new THREE.Group();
  model.add(body);
  return model;
}
