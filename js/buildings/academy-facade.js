// Фасадна зидария и пластика на БАН в рамката u/o/z от kit.js.
import * as THREE from '../../vendor/three/three.module.js';
import { band, lathe, spread } from './kit.js?v=5b881977';

const leaf = new THREE.IcosahedronGeometry(1, 0);
const spindle = lathe([[0, 0], [0.085, 0], [0.085, 0.05], [0.049, 0.1],
  [0.069, 0.19], [0.07, 0.26], [0.038, 0.32], [0.043, 0.42], [0.072, 0.46], [0.072, 0.52]], 8);
const reveal = 0.24;

const rect = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]];
const ellipse = (u, z, rx, rz, n = 20) => Array.from({ length: n }, (_, i) => {
  const a = i * Math.PI * 2 / n;
  return [u + rx * Math.cos(a), z + rz * Math.sin(a)];
});

function arch(u, z, w, h, rise) {
  if (!rise) return rect(u, z, w, h);
  return [[u - w / 2, z], [u + w / 2, z], ...Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * i / 12;
    return [u + w / 2 * Math.cos(a), z + h - rise + rise * Math.sin(a)];
  })];
}

function course(f, z, h, o, from, to, phase) {
  // В съседните редове вертикалните фуги се разминават.
  const unit = 0.89;
  const left = Math.floor((from - phase) / unit);
  const right = Math.ceil((to - phase) / unit);
  for (let i = left; i < right; i++) {
    const a = Math.max(from, i * unit + phase + 0.019);
    const b = Math.min(to, (i + 1) * unit + phase - 0.019);
    if (b - a > 0.025) band(f, 'ashlar', z, h, o, a, b);
  }
}

function rustication(f, holes, height) {
  const step = 0.38;
  for (let i = 0, z = 0.86; z + 0.12 < height; i++, z += step) {
    const top = Math.min(z + step - 0.034, height);
    let from = 0;
    for (const { u, z: sill, w, h, rise = 0, door } of holes) {
      if (sill > top || sill + h + 0.21 < z) continue;
      const gap = w / 2 + (rise ? 0.22 : 0.14);
      const offset = (door ? 0.12 : 0) + (rise && top > sill + h - rise ? 0.035 : 0);
      course(f, z, top - z, 0.08, from, u - gap - offset, (i % 2) * 0.445);
      from = u + gap + offset;
    }
    course(f, z, top - z, 0.08, from, f.length, (i % 2) * 0.445);
  }
}

function voussoirs(f, u, z, w, h, rise) {
  const r = w / 2 + 0.1, spring = z + h - rise;
  const point = (a, dr, dz) => [u + (r + dr) * Math.cos(a), spring + (rise + dz) * Math.sin(a)];
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI / 9 + 0.026;
    const b = (i + 1) * Math.PI / 9 - 0.026;
    const crown = i === 4 ? 0.32 : 0.23;
    f.panel('ashlar', [point(a, 0, 0), point(a, 0.24, crown), point(b, 0.24, crown), point(b, 0, 0)], 0.02, 0.13);
  }
}

function foliage(f, u, o, z, k = 1) {
  for (const s of [-1, 1]) {
    f.shape('trim', leaf, u + s * 0.16 * k, o, z + 0.065 * k, [0.16 * k, 0.06 * k, 0.084 * k]);
    f.shape('trim', leaf, u + s * 0.25 * k, o - 0.015, z + 0.008 * k, [0.10 * k, 0.048 * k, 0.064 * k]);
  }
  f.shape('trim', leaf, u, o + 0.018, z + 0.1 * k, [0.105 * k, 0.075 * k, 0.14 * k]);
}

function archWindow(f, spec) {
  const { u, z, w, h, rise = 0, floor = 'upper', door = false } = spec;
  const basement = floor === 'base';
  const margin = basement ? 0.13 : 0.15;
  const mat = basement ? 'granite' : 'trim';
  const shape = arch(u, z, w, h, rise);
  f.panel(door ? 'wood' : 'glass', shape, -reveal + 0.025, 0.025);
  f.panel(mat, arch(u, z - margin, w + 2 * margin, h + 2 * margin, rise ? rise + margin : 0), 0.008, 0.11, 0, [shape]);
  if (basement) {
    for (const t of spread(-0.4, 0.4, 7)) f.box('iron', u + t * w, -0.04, z + 0.02, 0.036, 0.055, h - 0.04);
    return;
  }
  f.panel('trim', arch(u, z - 0.02, w + 0.09, h + 0.07, rise ? rise + 0.035 : 0), 0.119, 0.047, 0, [shape]);
  if (!door) f.box('trim', u, 0.094, z - 0.19, w + 0.46, 0.32, 0.14);
  if (floor === 'low' && rise) voussoirs(f, u, z, w, h, rise);

  const spring = z + h - (rise || h * 0.28);
  f.box(door ? 'wood' : 'sash', u, -0.13, spring, w, 0.09, 0.095);
  if (!door && floor !== 'low') f.box('sash', u, -0.135, z + (spring - z) * 0.47, w, 0.075, 0.047);
  for (const t of [-0.45, -0.19, 0, 0.19, 0.45]) {
    const hi = rise ? 0.95 * rise * Math.sqrt(1 - (2 * t) ** 2) : h * 0.27;
    f.box('sash', u + w * t, -0.134, spring + 0.09, 0.048, 0.075, Math.max(0.06, hi - 0.11));
    if (!door) f.box('sash', u + w * t, -0.126, z + 0.04, t === 0 ? 0.08 : 0.046, 0.08, spring - z - 0.04);
  }
  if (door) {
    for (const s of [-1, 1]) {
      f.box('wood', u + s * w * 0.23, -0.125, z + 0.24, w * 0.39, 0.08, spring - z - 0.47);
      f.box('glass', u + s * w * 0.23, -0.073, z + 0.72, w * 0.25, 0.029, spring - z - 0.92);
      f.box('iron', u + s * 0.11, -0.008, z + 1.03, 0.04, 0.08, 0.16);
    }
  } else if (floor === 'upper' && rise) {
    for (const s of [-1, 1]) {
      f.box('trim', u + s * (w / 2 + 0.08), 0.125, spring - 0.09, 0.23, 0.25, 0.15);
      f.box('ashlar', u + s * (w / 2 + 0.075), 0.094, z, 0.13, 0.19, spring - z - 0.09);
    }
    foliage(f, u, 0.19, z + h + 0.17, spec.crest ?? 0.85);
  }
}

export function balustrade(f, u, width, o, z, { posts = 9, depth = 0.32 } = {}) {
  f.box('trim', u, o, z, width, depth + 0.1, 0.11);
  for (const a of spread(u - width / 2 + 0.16, u + width / 2 - 0.16, posts)) f.shape('trim', spindle, a, o, z + 0.11);
  f.box('trim', u, o, z + 0.62, width, depth, 0.13);
}

export function cornice(f, height, out = 0.38) {
  band(f, 'trim', height - 0.68, 0.095, out * 0.41);
  band(f, 'ashlar', height - 0.585, 0.37, out * 0.37);
  band(f, 'trim', height - 0.23, 0.13, out * 0.78);
  band(f, 'trim', height - 0.10, 0.10, out);
  for (const u of spread(0.25, f.length - 0.25, Math.max(1, Math.round(f.length / 0.57)))) {
    f.box('trim', u, out * 0.54, height - 0.50, 0.15, out * 0.41, 0.27);
    f.box('trim', u, out * 0.60, height - 0.275, 0.20, out * 0.51, 0.072);
  }
}

export function facade(f, height, specs, { belt = 5.32, stone = true, crown = true } = {}) {
  const openings = specs.map(({ u, z, w, h, rise }) => arch(u, z, w, h, rise));
  f.panel('wall', rect(f.length / 2, 0, f.length, height), -reveal, reveal, 0, openings);
  if (stone) {
    const doors = specs.filter((spec) => spec.door).sort((a, b) => a.u - b.u);
    const baseHoles = specs.filter((spec) => spec.floor === 'base').map(({ u, z, w, h }) => rect(u, z, w, h));
    const baseEdges = [0, ...doors.flatMap(({ u, w }) => [u - w / 2, u + w / 2]), f.length];
    for (let i = 0; i < baseEdges.length; i += 2) {
      const from = baseEdges[i], to = baseEdges[i + 1];
      f.panel('granite', rect((from + to) / 2, 0, to - from, 0.84), 0.005, 0.08, 0,
        baseHoles.filter((hole) => hole[0][0] > from && hole[1][0] < to));
    }
    rustication(f, specs.filter((spec) => spec.z < belt - 0.35 && spec.floor !== 'base').sort((a, b) => a.u - b.u), belt - 0.37);
    band(f, 'trim', belt - 0.37, 0.14, 0.25);
    band(f, 'ashlar', belt - 0.23, 0.63, 0.13);
    band(f, 'trim', belt + 0.40, 0.075, 0.19);
    band(f, 'trim', belt + 1.06, 0.095, 0.13);
  }
  for (const spec of specs) archWindow(f, spec);
  if (crown) cornice(f, height, stone ? 0.41 : 0.22);
}

export function wing(f, height, centres, { attic = [], older = false, belt = 5.32 } = {}) {
  const spec = centres.flatMap((u, i) => {
    const short = attic.includes(i);
    const w = short ? 1.43 : 1.77;
    return [
      { u, z: 0.16, w: 0.92, h: 0.49, floor: 'base' },
      { u, z: older ? 1.42 : 1.78, w: w * 0.89, h: older ? 2.71 : 2.44, rise: 0.37, floor: 'low' },
      { u, z: belt + 1.14, w, h: short ? 2.63 : older ? 3.78 : 3.38, rise: w / 2 },
      ...(short ? [{ u, z: 9.88, w: 1.27, h: 1.53, floor: 'attic' }] : []),
    ];
  });
  facade(f, height, spec, { belt });
  for (const [i, u] of centres.entries()) {
    balustrade(f, u, attic.includes(i) ? 1.48 : 1.84, 0.23, belt + 0.4, { posts: 7 });
    if (older) for (const side of [-1, 1]) {
      f.shape('trim', leaf, u + side * 0.93, 0.20, belt - 0.51, [0.15, 0.13, 0.28]);
    }
  }
}

export function pilaster(f, u, z, height, width, o = 0.08) {
  f.box('trim', u, o + 0.07, z, width + 0.16, 0.32, 0.12);
  f.box('trim', u, o + 0.06, z + 0.12, width + 0.06, 0.25, 0.13);
  f.box('trim', u, o, z + 0.25, width, 0.23, height - 0.82);
  f.box('trim', u, o + 0.07, z + height - 0.57, width + 0.08, 0.32, 0.54);
  for (const s of [-1, 1]) {
    f.shape('trim', leaf, u + s * width * 0.33, o + 0.26, z + height - 0.18, [0.14, 0.11, 0.15]);
    f.shape('trim', leaf, u + s * width * 0.15, o + 0.24, z + height - 0.40, [0.11, 0.075, 0.16]);
  }
  foliage(f, u, o + 0.23, z + height - 0.33, width * 0.78);
  f.box('trim', u, o + 0.08, z + height - 0.06, width + 0.16, 0.38, 0.106);
}

export function oculus(f, u, o, z, r, { glass = 'glass', trim = 'trim', cross = true } = {}) {
  const points = ellipse(u, z, r, r);
  f.panel(glass, points, o, 0.034);
  f.panel(trim, ellipse(u, z, r + 0.105, r + 0.105), o + 0.01, 0.14, 0, [points]);
  f.panel(trim, ellipse(u, z, r + 0.20, r + 0.20), o - 0.024, 0.077, 0, [ellipse(u, z, r + 0.08, r + 0.08)]);
  if (cross) {
    f.box('sash', u, o + 0.05, z - r * 0.90, 0.07, 0.07, r * 1.8);
    f.box('sash', u, o + 0.05, z - 0.035, r * 1.84, 0.07, 0.07);
  }
}

function scroll(f, u, o, z, s, r) {
  const line = Array.from({ length: 14 }, (_, i) => {
    const a = i * 0.44;
    const radius = r * (1 - 0.062 * i);
    return [s * radius * Math.cos(a), radius * Math.sin(a)];
  });
  const edge = (d, points) => points.map(([x, y]) => {
    const k = 1 + d / Math.hypot(x, y);
    return [u + k * x, z + k * y];
  });
  f.panel('trim', [...edge(0.04, line), ...edge(-0.034, [...line].reverse())], o, 0.12);
}

export function cartouche(f, u, z) {
  // Картушът и двете алегорични фигури на Кирил Шиваров.
  f.panel('trim', ellipse(u, z + 1.05, 0.58, 0.87), 0.09, 0.22);
  f.panel('ashlar', ellipse(u, z + 1.05, 0.44, 0.70), 0.315, 0.045);
  f.panel('trim', [[u - 0.25, z + 0.97], [u - 0.08, z + 1.10], [u, z + 1.01],
    [u + 0.26, z + 1.13], [u + 0.22, z + 0.93], [u, z + 0.87], [u - 0.24, z + 0.89]], 0.36, 0.052);
  for (const s of [-1, 1]) {
    const a = u + s * 0.78;
    f.sphere('trim', a - s * 0.055, 0.36, z + 1.03, 0.17, 0.15, 0.23);
    f.sphere('trim', a - s * 0.12, 0.38, z + 1.35, 0.104, 0.10, 0.13);
    f.panel('trim', [[a - s * 0.20, z + 0.40], [a + s * 0.16, z + 0.43], [a + s * 0.27, z + 0.12],
      [a + s * 0.42, z + 0.05], [a + s * 0.20, z + 0.01], [a - s * 0.16, z + 0.24],
      [a - s * 0.29, z + 0.63], [a - s * 0.08, z + 0.83]], 0.23, 0.21);
    f.panel('trim', [[a, z + 1.15], [a + s * 0.11, z + 0.89], [a + s * 0.24, z + 0.74],
      [a + s * 0.14, z + 0.70], [a - s * 0.05, z + 0.91]], 0.37, 0.12);
    scroll(f, u + s * 0.40, 0.23, z + 0.22, s, 0.24);
    scroll(f, u + s * 0.50, 0.19, z + 1.85, -s, 0.17);
    foliage(f, u + s * 0.45, 0.24, z + 1.81, 0.77);
  }
  foliage(f, u, 0.29, z + 2.0, 1.3);
}
