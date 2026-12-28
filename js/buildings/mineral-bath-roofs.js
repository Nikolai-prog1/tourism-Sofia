// Покриви по въздушната снимка и разрез А–А от заданието на Софияплан.
import * as THREE from '../../vendor/three/three.module.js';
import { band, lathe } from './kit.js?v=62aba3a5';
import { aperture, glazed, roundel } from './mineral-bath-facades.js?v=62aba3a5';

const IDENTITY = new THREE.Matrix4();
const TAU = Math.PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function surface(P, material, points, indices = [0, 1, 2, 0, 2, 3]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  P.own(material, geometry, IDENTITY);
}

function roofFace(P, points, material) {
  const sheet = material === 'sheet';
  const [a, b, c, d] = sheet ? [points[1], points[2], points[3], points[0]] : points;
  const length = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  const count = Math.max(1, Math.round(length / (sheet ? 0.83 : 0.39)));
  const edge = (left, right, t, offset = 0) => {
    const [x, y, z] = mix(left, right, t);
    return [x, y, z + offset];
  };
  const strip = (mat, t0, t1, offset0 = 0, offset1 = 0) => surface(P, mat, [
    edge(a, d, t0, offset0), edge(b, c, t0, offset0),
    edge(b, c, t1, offset1), edge(a, d, t1, offset1),
  ]);
  const joint = sheet ? 'stoneDark' : material === 'tile' ? 'tileDark' : 'copperEdge';
  const width = Math.min(0.036 / length, 0.25 / count);
  const relief = sheet ? 0 : 0.019;
  let start = 0;
  for (let i = 1; i < count; i++) {
    const t = i / count;
    strip(material, start, t - width);
    strip(joint, t - width, t, 0, relief);
    strip(joint, t, t + width, relief);
    start = t + width;
  }
  strip(material, start, 1);
}

// Скатове с било по дългата страна, с отделни правила за керемиди и ламарина.
export function roof(P, [x0, x1, y0, y1], z, rise, { along = 'x', hip = 1.0, material = 'tile', angle = 0 } = {}) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const c = Math.cos(angle), s = Math.sin(angle);
  const point = (x, y, h) => [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy), h];
  const lo = [point(x0, y0, z), point(x1, y0, z), point(x1, y1, z), point(x0, y1, z)];
  const [u0, u1, v0, v1] = along === 'x'
    ? [x0 + hip, x1 - hip, cy - 0.045, cy + 0.045]
    : [cx - 0.045, cx + 0.045, y0 + hip, y1 - hip];
  const hi = [point(u0, v0, z + rise), point(u1, v0, z + rise), point(u1, v1, z + rise), point(u0, v1, z + rise)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    roofFace(P, [lo[i], lo[j], hi[j], hi[i]], material);
  }
  surface(P, material, hi);
}

export function skylight(P, [x0, x1, y0, y1], z, rise, along = 'x') {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const low = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const ridge = along === 'x' ? [[x0 + 0.75, cy, z + rise], [x1 - 0.75, cy, z + rise]]
    : [[cx, y0 + 0.75, z + rise], [cx, y1 - 0.75, z + rise]];
  const top = along === 'x' ? [ridge[0], ridge[1], ridge[1], ridge[0]] : [ridge[0], ridge[0], ridge[1], ridge[1]];
  P.box('stone', cx, cy, z - 0.31, x1 - x0 + 0.2, y1 - y0 + 0.2, 0.32);
  P.rod('cream', ridge[0], ridge[1], 0.048);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const end = top[j] === top[i];
    surface(P, 'roofGlass', end ? [low[i], low[j], top[i]] : [low[i], low[j], top[j], top[i]], end ? [0, 1, 2] : undefined);
    P.rod('cream', low[i], low[j], 0.045);
    P.rod('cream', low[i], top[i], 0.040);
    const count = Math.ceil(Math.hypot(low[j][0] - low[i][0], low[j][1] - low[i][1]) / 1.38);
    for (let k = 1; k < count; k++) P.rod('stone', mix(low[i], low[j], k / count), mix(top[i], top[j], k / count), 0.024);
  }
}

// Обшивка на извития свод точно зад арковидния фронтон.
export function barrel(P, f, z, { u, w, rise }, depth) {
  const point = (a, o, h = 0) => {
    const [x, y] = f.point(u + (w / 2 + 0.055) * Math.cos(a), o);
    return [x, y, z + (rise + 0.08) * Math.sin(a) + h];
  };
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 24, b = (i + 1) * Math.PI / 24;
    surface(P, 'copper', [point(a, 0.22), point(a, -depth), point(b, -depth), point(b, 0.22)]);
    if (i % 2 === 0) surface(P, 'copperEdge', [
      point(a, 0.23, 0.025), point(a, -depth, 0.025), point(a + 0.012, -depth, 0.025), point(a + 0.012, 0.23, 0.025),
    ]);
  }
}

function octagon(x, y, apothem) {
  const radius = apothem / Math.cos(Math.PI / 8);
  const points = Array.from({ length: 8 }, (_, i) => {
    const a = (2 * i + 1) * Math.PI / 8;
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
  });
  return [...points, points[0]];
}

function drum(P, x, y, z, apothem, lower, top, gold) {
  const base = octagon(x, y, apothem + 0.16);
  P.prism('plaster', [base], z, lower - z);
  for (let h = z + 0.26; h < lower - 0.14; h += 0.53) {
    P.prism('brick', [octagon(x, y, apothem + 0.186)], h, 0.09);
  }
  P.prism('copperEdge', [octagon(x, y, apothem + 0.30)], lower - 0.16, 0.15);
  for (let i = 0; i < 8; i += 2) {
    const f = P.wall(base[i], base[i + 1]);
    const u = f.length / 2;
    f.arch('cream', u, lower - 1.77, 1.21, 1.62, 0.026, 0.18);
    f.arch('gold', u, lower - 1.67, 0.96, 1.40, 0.208, 0.045);
    f.arch('blue', u, lower - 1.57, 0.63, 1.11, 0.256, 0.04);
    for (const delta of [0.23, 0.48, 0.71]) roundel(f, u, lower - 1.57 + delta, 0.10, 0.30);
  }
  const plan = octagon(x, y, apothem);
  const windowW = gold ? 0.97 : 1.06;
  for (let i = 0; i < 8; i++) {
    const f = P.wall(plan[i], plan[i + 1]);
    const u = f.length / 2;
    const a = aperture(u, lower + 0.31, windowW, top - lower - 0.18, 0.39);
    const glassTop = a.z + a.h;
    const hole = [[u - a.w / 2, a.z], [u + a.w / 2, a.z], ...Array.from({ length: 13 }, (_, j) => {
      const t = Math.PI * j / 12;
      return [u + a.w / 2 * Math.cos(t), glassTop - a.rise + a.rise * Math.sin(t)];
    })];
    const crest = Array.from({ length: 25 }, (_, j) => {
      const v = f.length * j / 24;
      return [v, top + eyebrow(v - u)];
    });
    f.panel(gold ? 'gold' : 'plaster', [[0, lower], [f.length, lower], ...[...crest].reverse()], -0.07, 0.095, 0, [hole]);
    for (let h = lower + 0.17; h < top - 0.12; h += 0.53) {
      if (h + 0.09 < a.z) band(f, 'brick', h, 0.09, 0.04);
      else {
        band(f, 'brick', h, 0.09, 0.048, 0, u - windowW / 2 - 0.04);
        band(f, 'brick', h, 0.09, 0.048, u + windowW / 2 + 0.04);
      }
    }
    f.panel('cream', [...crest.map(([v, h]) => [v, h - 0.11]), ...[...crest].reverse().map(([v, h]) => [v, h + 0.04])],
      0.018, 0.145);
    glazed(f, a, { bars: 2, transom: false, frame: 'goldShade', lip: 0.078, set: -0.095 });
    for (const [h, r] of [[a.z + 0.38, 0.17], [glassTop - 0.40, 0.20]]) roundel(f, u, h, r, -0.029, 'glass');
    for (const s of [-1, 1]) {
      const v = u + s * f.length * 0.35;
      f.column('cream', v, 0.02, lower + 0.15, 0.079, top - lower - 0.42);
      f.box('cream', v, 0.03, top - 0.32, 0.22, 0.15, 0.13);
    }
  }
}

function eyebrow(x) {
  const d = Math.min(1, Math.abs(x) / 0.95);
  return 0.38 * (1 - d * d) ** 2;
}

// Куполът преминава от осмоъгълна основа към кръгло сечение. Над всеки
// прозорец ламарината повтаря извивката на корниза на барабана.
function standingSeams(P, x, y, z, apothem, rise, scalloped) {
  const profile = [[1, 0], [0.964, 0.16], [0.902, 0.35], [0.807, 0.54], [0.689, 0.71],
    [0.548, 0.85], [0.414, 0.95], [0.291, 1.00]];
  const point = (a, i, offset = 0) => {
    const [r, h] = profile[i];
    const d = ((a + Math.PI / 8 + TAU) % (Math.PI / 4)) - Math.PI / 8;
    const polygon = 1 / Math.cos(d) - 1;
    const distance = (apothem * r + offset) * (1 + polygon * (1 - h) ** 2);
    const arch = scalloped ? (1 - h) ** 3 * eyebrow(Math.tan(d) * apothem) : 0;
    return [x + distance * Math.cos(a), y + distance * Math.sin(a), z + h * rise + arch + offset * h];
  };
  const segments = scalloped ? 80 : 40;
  const vertices = [], indices = [];
  for (let j = 0; j < profile.length; j++) {
    for (let i = 0; i < segments; i++) vertices.push(point(TAU * i / segments, j));
    if (j === 0) continue;
    const prev = (j - 1) * segments;
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      indices.push(prev + i, prev + next, prev + next + segments, prev + i, prev + next + segments, prev + i + segments);
    }
  }
  surface(P, 'copper', vertices, indices);
  const ribs = scalloped ? 48 : 24;
  const ribPoints = [], ribIndices = [];
  for (let n = 0; n < ribs; n++) {
    const a = TAU * n / ribs;
    for (let i = 0; i < profile.length - 1; i++) {
      const k = ribPoints.length;
      ribPoints.push(point(a, i, 0.032), point(a + 0.009, i, 0.037), point(a + 0.009, i + 1, 0.037), point(a, i + 1, 0.032));
      ribIndices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  surface(P, 'copperEdge', ribPoints, ribIndices);
  if (scalloped) {
    const points = [], indices = [];
    for (const level of [1, 3, 5]) {
      for (let i = 0; i < segments; i++) {
        const k = points.length;
        const a = i * TAU / segments, b = (i + 1) * TAU / segments;
        const a0 = point(a, level, 0.019), b0 = point(b, level, 0.019);
        points.push(a0, b0, mix(b0, point(b, level + 1, 0.019), 0.042), mix(a0, point(a, level + 1, 0.019), 0.042));
        indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    surface(P, 'copperEdge', points, indices);
  }
}

export function cupola(P, x, y, { base, lower, top, radius, rise, gold = false }) {
  drum(P, x, y, base, radius, lower, top, gold);
  standingSeams(P, x, y, top + 0.04, radius + 0.15, rise, true);
  const z = top + rise;
  const r = radius * 0.302;
  for (const [mat, size, offset, h] of [['copperEdge', 1.13, -0.13, 0.18], ['copper', 0.98, 0.04, 0.57], ['copperEdge', 1.17, 0.61, 0.17]]) {
    P.prism(mat, [octagon(x, y, r * size)], z + offset, h);
  }
  const cap = gold ? 0.38 : 0.57;
  P.dome('copper', x, y, z + 0.77, r * 1.24, cap, [[1, 0], [0.71, 0.38], [0.24, 0.80], [0.028, 1]], 8, Math.PI / 8);
  P.column('copperEdge', x, y, z + cap + 0.75, 0.032, gold ? 1.64 : 2.07);
}

export function turret(P, x, y, z, r) {
  const ring = octagon(x, y, r);
  P.prism('plaster', [ring], z - 0.53, 0.61);
  P.prism('cream', [octagon(x, y, r + 0.11)], z - 0.13, 0.14);
  P.prism('gold', [ring], z, 0.34);
  P.prism('copperEdge', [octagon(x, y, r + 0.088)], z + 0.33, 0.10);
  standingSeams(P, x, y, z + 0.41, r + 0.038, r * 0.91, false);
  P.prism('copperEdge', [octagon(x, y, r * 0.34)], z + 0.40 + r * 0.91, 0.15);
  P.dome('copper', x, y, z + 0.54 + r * 0.91, r * 0.34, 0.14, [[1, 0], [0.43, 0.75], [0.03, 1]], 8, Math.PI / 8);
}

const ventCap = lathe([[0, 0], [0.21, 0], [0.21, 0.09], [0.14, 0.15], [0.08, 0.20], [0, 0.20]], 10);
export function vent(P, x, y, z, h) {
  P.box('tileDark', x, y, z - 0.10, 0.40, 0.42, 0.20);
  P.column('tileDark', x, y, z, 0.15, h);
  P.at('tile', ventCap, x, y, z + h);
}

export function chimney(P, x, y, top) {
  const w = 2.26, d = 2.37, base = 1.2;
  P.box('stone', x, y, -0.24, w + 0.34, d + 0.34, base + 0.24);
  P.box('goldShade', x, y, base, w, d, top - base - 0.81);
  const corners = [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]];
  for (let i = 0; i < 4; i++) {
    const f = P.wall(corners[i], corners[(i + 1) % 4]);
    const u = f.length / 2;
    f.box('chimneyBrick', u, 0.023, base, f.length - 0.71, 0.068, top - base - 1.38);
    for (const s of [-1, 1]) f.box('stone', u + s * (f.length / 2 - 0.15), 0.061, base, 0.30, 0.22, top - base - 0.65);
    for (let z = base + 0.43; z < top - 1.45; z += 0.48) f.box('goldShade', u, 0.064, z, f.length - 0.71, 0.020, 0.045);
    f.box('stoneDark', u, 0.048, top - 0.90, f.length - 0.37, 0.12, 0.76);
    for (const du of [-0.62, 0, 0.62]) f.box('stone', u + du, 0.117, top - 0.86, 0.11, 0.19, 0.68);
  }
  P.box('stoneDark', x, y, top - 0.23, w + 0.43, d + 0.43, 0.18);
  P.box('shadow', x, y, top - 0.055, w + 0.27, d + 0.27, 0.10);
  P.column('shadow', x, y, top - 0.02, 0.034, 0.58);
}
