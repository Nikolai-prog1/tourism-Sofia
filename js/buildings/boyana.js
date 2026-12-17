// Боянска църква. Метрите са в оста на кадастралния контур, от запад на изток.
// Корнизите и отворите са по южната фасада и надлъжния разрез на Г. Стойков (ICOMOS),
// сверени със съвременни снимки. Височините са оразмерени по широчината на кадастралния план.
import * as THREE from 'three';
import { Parts } from './kit.js?v=6785295';
import { archPoints, cross } from './nevsky-domes.js?v=6785295';
import { fitChurchTerrain } from './boyana-ground.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';

const AXIS = -8;
const ANCHOR = [23.2662286, 42.644644];
const WEST = { x: [-9.13, -1.88], y: [-4.25, 3.68], eave: 5.57, rise: 1.66 };
const CHAPEL = { x: [-1.88, 3.38], y: [-3.40, 2.12], eave: 5.99, rise: 0.85, crest: [0.03, 1.49, 1.12] };
const NAOS = { x: [3.38, 9.09], y: [-3.46, 2.15], eave: 4.12, rise: 0.78, crest: [6.24, 1.15, 0.49] };
const APSE = { x: 9.07, y: -0.56, r: 1.32, stretch: 1.07, eave: 3.28 };
const ENTRANCE = { x: WEST.x[0], y: -0.30, sill: 1.28 };
const STAIR = { x0: -6.31, x1: -1.42, y: -4.74, foot: 0.86, landing: 3.62 };
const tau = 2 * Math.PI;

const palette = {
  mortar: '#b4a48f', plaster: '#c4b8a2',
  stone: '#81776a', stoneLight: '#a49784', stoneDark: '#6b6458',
  brick: '#a65e40', brickLight: '#b6714f', brickDark: '#874d37',
  terracotta: '#825646', tileLight: '#93614d', tileDark: '#714b3e',
  wood: '#503729', woodLight: '#755544', iron: '#534b3e', shadow: '#2d2622',
};
const bricks = ['brick', 'brick', 'brickLight', 'brickDark'];
const stones = ['stone', 'stone', 'stoneLight', 'stoneDark'];
const tiles = ['terracotta', 'terracotta', 'tileLight', 'tileDark'];
const identity = new THREE.Matrix4();

function random(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  };
}

function arch(u, z, w, h, depth, kind = 'blind') {
  return { u, z, w, h, depth, kind, ring: archPoints(u, z, w, h, 16) };
}

function openingWidth(opening, z) {
  const { w, h, z: sill } = opening;
  if (z >= sill + h) return 0;
  const r = w / 2;
  const t = Math.max(0, (z - sill - h + r) / r);
  return r * Math.sqrt(1 - t * t);
}

/** Зидария на редове. Изрязва строителните отвори и оставя фугите видими. */
function masonry(f, top, ceiling, openings, seed, { bottom = 0, courses }) {
  const rand = random(seed);
  const width = f.length;
  for (let z = bottom, row = 0; z < ceiling; row++) {
    const [pitch, average, mats] = courses(z, row);
    for (let left = row % 2 ? -average * 0.5 : 0; left < width;) {
      const next = left + average * (0.72 + 0.60 * rand());
      const a = Math.max(0.008, left + 0.013), b = Math.min(width - 0.008, next - 0.013);
      const h = Math.min(pitch - 0.024, top(a) - z - 0.009, top(b) - z - 0.009, top((a + b) / 2) - z - 0.009);
      const mat = mats[Math.floor(rand() * mats.length)];
      const depth = 0.018 + 0.023 * rand();
      if (b - a > 0.036 && h > 0.029) {
        let start = a;
        for (const opening of openings) {
          if (z + h <= opening.z || z >= opening.z + opening.h) continue;
          const half = openingWidth(opening, z) + 0.009;
          const lo = opening.u - half, hi = opening.u + half;
          if (hi <= start || lo >= b) continue;
          if (lo - start > 0.036) block(f, mat, start, lo, z, h, depth, pitch > 0.18, rand);
          start = Math.max(start, hi);
        }
        if (b - start > 0.036) block(f, mat, start, b, z, h, depth, pitch > 0.18, rand);
      }
      left = next;
    }
    z += pitch;
  }
}

function block(f, mat, a, b, z, h, depth, irregular, rand) {
  if (!irregular) {
    f.box(mat, (a + b) / 2, depth / 2, z + 0.012, b - a, depth, h);
    return;
  }
  const corner = Math.min(h, b - a) * (0.16 + 0.22 * rand());
  f.panel(mat, [[a, z + corner], [a + corner, z + 0.012], [b - corner, z + 0.02],
    [b, z + corner], [b - 0.012, z + h - corner], [b - corner, z + h],
    [a + corner, z + h - 0.015], [a, z + h - corner]], 0, depth);
}

const brickCourses = () => [0.113, 0.27, bricks];
const mixedCourses = (z, i) => z < 2.95 && i % 4 === 0 ? [0.27, 0.49, stones] : brickCourses();
const westCourses = (_, i) => i % 6 === 4 || i % 6 === 5
  ? [0.098, 0.29, bricks] : [0.25, 0.35, stones];

function archBricks(f, opening) {
  const { u, z, w, h } = opening;
  const r = w / 2, spring = z + h - r, band = Math.min(0.16, r * 0.58);
  const n = Math.max(7, Math.round(Math.PI * r / 0.095));
  const at = (rad, a) => [u + rad * Math.cos(a), spring + rad * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (i + 0.07) / n, b = Math.PI * (i + 0.93) / n;
    f.panel(bricks[i % bricks.length], [at(r, a), at(r + band, a), at(r + band, b), at(r, b)], 0.024, 0.043);
  }
  for (const side of [-1, 1]) {
    for (let zz = z + 0.018; zz < spring - 0.04; zz += 0.113) {
      f.box('brick', u + side * (r + 0.043), 0.029, zz, 0.076, 0.052, Math.min(0.09, spring - zz));
    }
  }
}

function darkWindow(f, u, z, w, h, o) {
  f.arch('shadow', u, z, w, h, o, 0.024);
  for (const t of [-0.28, 0, 0.28]) f.box('iron', u + t * w, o + 0.055, z + 0.035, 0.019, 0.023, h - w * 0.42);
  for (const t of [0.24, 0.54, 0.76]) f.box('iron', u, o + 0.055, z + h * t, w * 0.88, 0.025, 0.021);
  f.box('stoneLight', u, o + 0.10, z - 0.053, w + 0.12, 0.19, 0.066);
}

function door(f, u, z, w, h, o) {
  for (let i = 0; i < 7; i++) f.box(i % 3 === 0 ? 'woodLight' : 'wood', u + w * ((i + 0.5) / 7 - 0.5),
    o, z, w / 7 - 0.009, 0.062, h);
  for (const side of [-1, 1]) f.box('woodLight', u + side * w / 2, o + 0.075, z, 0.087, 0.12, h + 0.06);
  f.box('woodLight', u, o + 0.075, z + h, w + 0.09, 0.12, 0.09);
  for (const t of [0.24, 0.77]) f.box('iron', u - w * 0.17, o + 0.042, z + h * t, w * 0.62, 0.034, 0.047);
  f.box('iron', u + w * 0.30, o + 0.059, z + h * 0.48, 0.075, 0.051, 0.09);
}

/** Нишите имат страници в зида и собствена зидария по дъното. */
function wall(f, top, openings, seed, courses, bottom = 0, samples = 1) {
  const outline = [[0, bottom], [f.length, bottom], ...Array.from({ length: samples + 1 }, (_, i) => {
    const u = f.length * (1 - i / samples);
    return [u, top(u)];
  })];
  openings.sort((a, b) => a.u - b.u);
  f.panel('mortar', outline, -0.38, 0.38, 0, openings.map(({ ring }) => ring));
  masonry(f, top, Math.max(...outline.map(([, z]) => z)), openings, seed, { bottom, courses });
  for (const item of openings) {
    const { u, z, w, h, depth, kind, ring } = item;
    archBricks(f, item);
    if (kind === 'door' || kind === 'window') {
      f.panel('shadow', ring, -depth - 0.07, 0.03);
      if (kind === 'door') door(f, u, z + 0.02, w - 0.12, h - w * 0.42, -depth);
      else darkWindow(f, u, z + 0.065, w * 0.81, h - 0.16, -depth);
      continue;
    }
    const slit = kind === 'slit' ? arch(u, z + h * 0.56, 0.22, Math.min(0.80, h * 0.32), 0.06) : null;
    f.panel('brickDark', ring, -depth - 0.07, 0.065, 0, slit ? [slit.ring] : []);
    if (slit) darkWindow(f, u, slit.z, slit.w, slit.h, -depth - 0.1);
    for (let zz = z + 0.115; zz < z + h - 0.07; zz += 0.113) {
      const half = openingWidth(item, zz + 0.016) - 0.025;
      const gap = slit && zz >= slit.z - 0.02 && zz <= slit.z + slit.h ? slit.w * 0.62 : 0.002;
      for (const side of [-1, 1]) if (half > gap + 0.02) {
        f.box('mortar', u + side * (half + gap) / 2, -depth + 0.002, zz, half - gap, 0.012, 0.017);
      }
    }
  }
}

/** Лице по решетка и ориентация. Керемидите се пакетират по материал. */
function strip(bucket, a, b, c, d, reverse = false) {
  for (const p of reverse ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) bucket.push(...p);
}

function surfaces(P, batches) {
  for (const [mat, points] of Object.entries(batches)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    P.own(mat, g, identity);
  }
}

/** Два или повече ската, с отделни извити керемиди и застъпване към стрехата. */
function tileRoof(P, x0, x1, y0, y1, yMid, height, seed) {
  const rand = random(seed);
  const batches = Object.fromEntries([...new Set(tiles)].map((mat) => [mat, []]));
  const nx = Math.ceil((x1 - x0) / 0.215);
  for (const edge of [y0, y1]) {
    const ny = Math.ceil(Math.abs(yMid - edge) / 0.29);
    const reverse = edge > yMid;
    for (let i = 0; i < nx; i++) {
      const x = (k) => x0 + (x1 - x0) * (i + k) / nx;
      for (let j = 0; j < ny; j++) {
        const y = (k) => edge + (yMid - edge) * (j + k) / ny;
        const tone = tiles[Math.floor(rand() * tiles.length)];
        const at = (u, t) => {
          const xx = x(u), yy = y(t);
          return [xx, yy, height(xx, yy) + 0.019 + 0.077 * Math.sin(Math.PI * u) + 0.028 * (1 - t)];
        };
        const deck = (u, t) => [x(u), y(t), height(x(u), y(t)) + 0.012];
        strip(batches.tileDark, deck(0, 0), deck(1, 0), deck(1, 1), deck(0, 1), reverse);
        for (let k = 0; k < 3; k++) {
          const l = k / 3, r = (k + 1) / 3;
          strip(batches[tone], at(l, 0), at(r, 0), at(r, 1), at(l, 1), reverse);
          if (j === 0) strip(batches.tileDark, at(l, 0), deck(l, 0), deck(r, 0), at(r, 0), !reverse);
        }
      }
    }
  }
  surfaces(P, batches);
}

function polyline(P, mat, points, radius) {
  const vertices = points.map((point) => new THREE.Vector3(...point));
  const closed = vertices[0].equals(vertices.at(-1));
  if (closed) vertices.pop();
  const path = new THREE.CatmullRomCurve3(vertices, closed);
  P.own(mat, new THREE.TubeGeometry(path, points.length - 1, radius, 6, closed), identity);
}

const wave = (x, [center, width, rise]) => {
  const t = Math.min(1, Math.abs(x - center) / width);
  return rise * (1 + Math.cos(Math.PI * t)) / 2;
};

function roof(P, spec, seed) {
  const [a, b] = spec.x, [s, n] = spec.y, mid = (s + n) / 2;
  const extra = spec === WEST ? 0.43 : 0.19;
  const x0 = a - extra, x1 = b + extra, y0 = s - extra, y1 = n + extra;
  const height = (x, y) => spec.eave + Math.max(spec.rise * (1 - Math.abs(y - mid) / (y1 - mid)),
    spec.crest ? wave(x, spec.crest) * (1 - 0.22 * Math.abs(y - mid) / (y1 - mid)) : 0);
  tileRoof(P, x0, x1, y0, y1, mid, height, seed);
  for (const y of [y0, y1]) {
    const path = Array.from({ length: 42 }, (_, i) => {
      const x = x0 + (x1 - x0) * i / 41;
      return [x, y, height(x, y) - 0.046];
    });
    const façade = y === y0 ? s : n;
    const soffit = [];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      strip(soffit, a, b, [b[0], façade, b[2] - 0.028], [a[0], façade, a[2] - 0.028], y === y0);
    }
    surfaces(P, { wood: soffit });
    for (const [mat, drop, radius] of [['wood', 0.04, 0.083], ['woodLight', 0.13, 0.045]]) {
      polyline(P, mat, path.map(([x, yy, z]) => [x, yy, z - drop]), radius);
    }
    for (let x = a + 0.08; x < b; x += spec === WEST ? 0.43 : 0.22) {
      P.box(spec === WEST ? 'wood' : 'brick', x, (façade + y) / 2, height(x, y) - 0.22, 0.108, extra + 0.13, 0.14);
    }
  }
  for (const x of [x0, x1]) for (const y of [y0, y1]) {
    P.rod('wood', [x, y, height(x, y) - 0.10], [x, mid, height(x, mid) - 0.10], 0.074);
  }
  const count = Math.ceil((x1 - x0) / 0.26);
  for (let i = 0; i < count; i++) {
    const a = x0 + (x1 - x0) * i / count, b = x0 + (x1 - x0) * (i + 1.04) / count;
    P.rod(tiles[i % tiles.length], [a, mid, height(a, mid) + 0.054], [b, mid, height(b, mid) + 0.054], 0.105);
  }
}

function radialRoof(P, { x, y, z, r, rise, waveHeight = 0, stretch = 1, angle = -Math.PI / 2, span = tau, lobes = 4 }) {
  const rand = random(787);
  const count = Math.round(r * span / 0.17), rows = Math.ceil(r / 0.24);
  const batches = Object.fromEntries([...new Set(tiles)].map((mat) => [mat, []]));
  const at = (a, t, lift) => {
    const rr = r * Math.max(0.016, 1 - t);
    return [x + rr * Math.cos(a), y + stretch * rr * Math.sin(a),
      z + rise * (1 - (1 - t) ** 1.55) + waveHeight * Math.cos(lobes * a) ** 2 * (1 - t) + lift];
  };
  for (let i = 0; i < count; i++) {
    const a = (k) => angle + span * (i + k) / count;
    for (let j = 0; j < rows; j++) {
      const tone = tiles[Math.floor(rand() * tiles.length)];
      const point = (u, v) => at(a(u), (j + v) / rows, 0.024 + Math.sin(u * Math.PI) * 0.065 + 0.026 * (1 - v));
      const deck = (u, v) => at(a(u), (j + v) / rows, 0.011);
      strip(batches.tileDark, deck(0, 0), deck(1, 0), deck(1, 1), deck(0, 1));
      for (let k = 0; k < 3; k++) {
        const l = k / 3, r = (k + 1) / 3;
        strip(batches[tone], point(l, 0), point(r, 0), point(r, 1), point(l, 1));
      }
    }
  }
  surfaces(P, batches);
  polyline(P, 'tileDark', Array.from({ length: count + 1 }, (_, i) => at(angle + span * i / count, 0, -0.04)), 0.086);
  if (span === tau) P.column('terracotta', x, y, z + rise - 0.025, 0.10, 0.13);
}

function ring(x, y, r, count, angle, span = tau, stretch = 1) {
  return Array.from({ length: count + (span === tau ? 0 : 1) }, (_, i) => {
    const a = angle + span * i / count;
    return [x + r * Math.cos(a), y + r * stretch * Math.sin(a)];
  });
}

function drum(P, x, y, radius, base, eave, octagonal) {
  const n = octagonal ? 8 : 32, start = Math.PI / (octagonal ? 8 : 32);
  const points = ring(x, y, radius, n, start);
  const lobes = 4;
  const profile = (a) => eave + 0.15 * Math.cos(lobes * a) ** 2;
  if (octagonal) {
    for (let i = 0; i < n; i++) {
      const f = P.wall(points[i], points[(i + 1) % n]);
      const vent = arch(f.length / 2, base + 0.21, 0.21, 0.52, 0.15, 'window');
      const top = (u) => eave + 0.15 * Math.sin(Math.PI * u / f.length);
      wall(f, top, i % 2 ? [vent] : [], 80 + i, brickCourses, base, 8);
      const edge = Array.from({ length: 9 }, (_, i) => {
        const u = f.length * i / 8;
        return [...f.point(u, 0.052), top(u) - 0.035];
      });
      polyline(P, 'woodLight', edge, 0.052);
    }
  } else {
    P.prism('brick', [points], base, eave - base);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      const f = P.wall([x + c * radius + s * 0.29, y + s * radius - c * 0.29],
        [x + c * radius - s * 0.29, y + s * radius + c * 0.29]);
      const vent = arch(f.length / 2, base + 0.20, 0.18, 0.61, 0.12, 'slit');
      f.arch('shadow', vent.u, vent.z, vent.w, vent.h, 0.009, 0.013);
      archBricks(f, vent);
    }
    for (let z = base + 0.10; z < eave; z += 0.12) {
      polyline(P, 'brickLight', [...points, points[0]].map(([xx, yy]) => [x + (xx - x) * 1.003, y + (yy - y) * 1.003, z]), 0.011);
    }
    for (const drop of [0.04, 0.12, 0.20]) {
      const edge = ring(x, y, radius + 0.12 + (0.20 - drop) * 0.4, 56, 0)
        .map(([xx, yy], i) => [xx, yy, profile(tau * i / 56) - drop]);
      polyline(P, 'woodLight', [...edge, edge[0]], 0.052);
    }
  }
  const top = eave + 0.12, rise = octagonal ? 0.61 : 0.43;
  radialRoof(P, { x, y, z: top, r: radius + 0.31, rise, waveHeight: 0.15 });
  cross(P, 'iron', x, y, top + rise + 0.05, octagonal ? 0.31 : 0.20);
}

function westAnnexe(P) {
  const [[a, b], [s, n]] = [WEST.x, WEST.y];
  const front = P.wall([a, n], [a, s]), mid = (n - s) / 2;
  const entrance = arch(mid, ENTRANCE.sill, 1.16, 2.26, 0.28, 'door');
  const upper = arch(mid, 3.67, 0.84, 1.68, 0.18, 'window');
  wall(front, () => WEST.eave, [entrance, upper], 120, westCourses);
  front.gable('plaster', mid, WEST.eave, front.length, WEST.rise, -0.15, 0.15);
  // Ремонтната мазилка ниско около входа и светлият пояс в западната фасада.
  for (const side of [-1, 1]) {
    front.box('plaster', mid + side * (mid + 0.60) / 2, 0.039, 0.94, mid - 0.61, 0.032, 1.23);
    front.box('plaster', mid + side * (mid + 0.50) / 2, 0.043, 3.24, mid - 0.49, 0.045, 0.41);
  }
  for (const [f, u, seed] of [[P.wall([a, s], [b, s]), 2.23, 34], [P.wall([b, n], [a, n]), 4.78, 35]]) {
    wall(f, () => WEST.eave, [arch(u, 3.68, 0.86, 1.40, 0.16, 'window')], seed, westCourses);
    for (const z of [2.28, 3.34, 5.12]) f.box('wood', f.length / 2, 0.044, z, f.length, 0.06, 0.068);
  }
  for (const x of [a, b]) for (const y of [s, n]) {
    for (let z = 0.19; z < WEST.eave - 0.28; z += 0.39) {
      P.box(z % 0.78 < 0.39 ? 'stoneLight' : 'stone', x + (x === a ? 0.13 : -0.13),
        y + (y === s ? 0.095 : -0.095), z, 0.35, 0.28, 0.35);
    }
  }
  for (const y of [s, n]) {
    P.box('mortar', b - 0.12, (y + (y === s ? CHAPEL.y[0] : CHAPEL.y[1])) / 2,
      0, 0.24, Math.abs(y - (y === s ? CHAPEL.y[0] : CHAPEL.y[1])), WEST.eave);
  }
  const step = ENTRANCE.sill - 0.16;
  P.box('stoneLight', a - 0.25, ENTRANCE.y, step - 0.18, 0.56, 1.48, 0.18);
  P.box('stone', a - 0.13, ENTRANCE.y, step, 0.29, 1.32, 0.16);
  roof(P, WEST, 70);
}

function chapel(P) {
  const [[a, b], [s, n]] = [CHAPEL.x, CHAPEL.y];
  const south = P.wall([a, s], [b, s]), north = P.wall([b, n], [a, n]);
  const top = (x) => CHAPEL.eave + wave(x, CHAPEL.crest) * 0.78;
  const doorU = 1.47;
  wall(south, (u) => top(a + u), [
    arch(0.49, 3.51, 0.49, 1.23, 0.17),
    arch(doorU, STAIR.landing, 0.89, 2.43, 0.23, 'door'),
    arch(2.94, 3.54, 0.68, 1.56, 0.22),
    arch(4.21, 3.45, 0.65, 1.53, 0.23),
  ], 50, mixedCourses, 0, 32);
  wall(north, (u) => top(b - u), [
    arch(0.77, 3.54, 0.57, 1.36, 0.19),
    arch(1.95, 3.59, 0.66, 1.72, 0.23),
    arch(3.08, 3.60, 0.69, 1.82, 0.25, 'slit'),
    arch(4.32, 3.56, 0.64, 1.37, 0.2),
  ], 51, mixedCourses, 0, 32);
  const east = P.wall([b, s], [b, n]);
  wall(east, (u) => CHAPEL.eave + CHAPEL.rise * (1 - Math.abs(1 - 2 * u / east.length)), [], 52, brickCourses, 0, 2);
  apseWall(P, { x: b - 0.06, y: -0.65, r: 0.81, stretch: 1.18, eave: 6.05 }, 4.12);
  roof(P, CHAPEL, 72);

  const cx = 0.26, cy = -0.65, side = 2.67, shoulder = 7.59;
  const corners = [[cx - side / 2, cy - side / 2], [cx + side / 2, cy - side / 2],
    [cx + side / 2, cy + side / 2], [cx - side / 2, cy + side / 2]];
  for (let i = 0; i < corners.length; i++) {
    const f = P.wall(corners[i], corners[(i + 1) % corners.length]);
    wall(f, (u) => shoulder + (i % 2 ? 0 : 0.47 * (1 - Math.abs(1 - 2 * u / f.length))),
      [], 100 + i, brickCourses, 6.40, 2);
  }
  roof(P, { x: [cx - side / 2, cx + side / 2], y: [cy - side / 2, cy + side / 2], eave: shoulder, rise: 0.55 }, 73);
  drum(P, cx, cy, 1.21, 7.98, 9.14, true);
}

function naos(P) {
  const [[a, b], [s, n]] = [NAOS.x, NAOS.y];
  for (const [f, from, sign, seed] of [[P.wall([a, s], [b, s]), a, 1, 61], [P.wall([b, n], [a, n]), b, -1, 62]]) {
    const openings = [[1.0, 1.25, 2.27], [2.86, 1.40, 3.54], [4.67, 1.34, 2.35]]
      .map(([x, w, h], i) => arch(sign > 0 ? x : f.length - x, 0.12, w, h, i === 1 ? 0.29 : 0.23, i === 1 ? 'slit' : 'blind'));
    wall(f, (u) => NAOS.eave + wave(from + sign * u, NAOS.crest) * 0.78, openings, seed, brickCourses, 0, 32);
  }
  const east = P.wall([b, s], [b, n]);
  wall(east, (u) => NAOS.eave + NAOS.rise * (1 - Math.abs(1 - 2 * u / east.length)), [], 63, brickCourses, 0, 2);
  roof(P, NAOS, 74);
  drum(P, 6.31, -0.65, 1.43, 4.64, 6.43, false);

  apseWall(P, APSE, 0);
}

function apseWall(P, { x, y, r, stretch, eave }, base) {
  const apse = ring(x, y, r, 18, -Math.PI / 2, Math.PI, stretch);
  P.prism('brick', [apse], base, eave - base);
  for (let i = 1; i < apse.length; i++) {
    const f = P.wall(apse[i - 1], apse[i]);
    masonry(f, () => eave, eave, [], 74 + i, { bottom: base, courses: brickCourses });
  }
  if (base === 0) {
    const centre = P.wall([x + r + 0.009, y - 0.26], [x + r + 0.009, y + 0.26]);
    const slit = arch(centre.length / 2, 1.28, 0.19, 0.90, 0.12, 'window');
    centre.arch('shadow', slit.u, slit.z, slit.w, slit.h, 0.022, 0.012);
    archBricks(centre, slit);
  }
  for (const drop of [0.05, 0.14]) polyline(P, 'brickDark',
    ring(x, y, r + 0.045, 25, -Math.PI / 2, Math.PI, stretch).map(([xx, yy]) => [xx, yy, eave - drop]), 0.05);
  radialRoof(P, { x, y, z: eave + 0.04, r: r + 0.13, rise: r * 0.43, stretch, span: Math.PI });
}

function stairs(P) {
  const { x0, x1, y, foot, landing } = STAIR;
  const width = 0.90, deckX = -0.63, deckY = -4.04;
  const stepCount = 17, run = x1 - x0, rise = landing - foot;
  P.box('stone', x0, y, foot - 0.34, 0.61, 1.02, 0.38);
  P.box('wood', deckX, deckY, landing - 0.16, 1.59, 1.30, 0.135);
  for (let i = 0; i < 8; i++) P.box(i % 3 === 0 ? 'woodLight' : 'wood', deckX + (i - 3.5) * 0.20,
    deckY, landing - 0.050, 0.193, 1.30, 0.05);
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const z = foot + rise * (i + 1) / stepCount;
    P.box(i % 3 === 0 ? 'woodLight' : 'wood', x0 + run * t, y, z - 0.062, run / stepCount + 0.035, width, 0.062);
  }
  for (const side of [-1, 1]) {
    const yy = y + side * 0.39;
    P.rod('wood', [x0, yy, foot + 0.05], [x1, yy, landing - 0.13], 0.068);
    const edge = y + side * 0.45;
    const points = [[x0, edge, foot + 0.88], [x1, edge, landing + 0.88]];
    P.rod('iron', ...points, 0.025);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = x0 + t * run, z = foot + t * rise;
      P.rod('iron', [x, edge, z - 0.035], [x, edge, z + 0.88], 0.021);
    }
  }
  const rail = [[x1, y - 0.45], [0.17, deckY - 0.65], [0.17, -3.48]];
  for (const height of [0.32, 0.88]) {
    const [a, b, c] = rail.map(([x, y]) => [x, y, landing + height]);
    P.rod('iron', a, b, 0.023);
    P.rod('iron', b, c, 0.023);
  }
  for (const [x, y] of [...rail, [-0.58, deckY - 0.65]]) P.rod('iron', [x, y, landing - 0.10], [x, y, landing + 0.88], 0.024);
  for (const x of [-1.15, 0.06]) P.rod('wood', [x, -3.42, landing - 0.77], [x, -4.62, landing - 0.13], 0.051);
}

export function build(footprint) {
  const P = new Parts(palette);
  westAnnexe(P);
  chapel(P);
  naos(P);
  stairs(P);

  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  body.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  model.add(body);
  const [[a, b], [s, n]] = [WEST.x, WEST.y];
  const [[, e], [ss, nn]] = [NAOS.x, NAOS.y];
  const apse = ring(APSE.x, APSE.y, APSE.r, 18, -Math.PI / 2, Math.PI, APSE.stretch);
  fitChurchTerrain(model, [[a, s], [b, s], [b, ss], [e, ss], ...apse, [e, nn], [b, nn], [b, n], [a, n]], ENTRANCE);
  model.userData.height = 10.6;
  return model;
}

export const view = { bearing: 16, pitch: 60, maxZoom: 19.5 };
