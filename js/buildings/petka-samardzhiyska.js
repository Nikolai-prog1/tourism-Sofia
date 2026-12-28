// „Св. Петка Самарджийска“ в подлеза на Сердика. +X към апсидата, +Y към ЦУМ.
// Контур 68134.405.1.1. Височините са оценени по западната фасада и снимките от двете страни.
import * as THREE from '../../vendor/three/three.module.js';
import { metresFrom } from '../frame.js?v=a4b34140';
import { inscription, Parts } from './kit.js?v=a4b34140';

const AXIS = 10.5;
const ANCHOR = [23.3221749, 42.6978612];
const WEST = -5.49, EAST = 4.44, SOUTH = -3.49, NORTH = 4.24;
const MID = (SOUTH + NORTH) / 2;
const DECK = 1.72, EAVES = 5.02, RIDGE = 6.72;
const CROSS_TOP = 7.30;
const OVERHANG = 0.26;
const HALF_ROOF = NORTH - MID + OVERHANG;
const DOOR_Y = MID - 0.25;
const palette = {
  mortar: '#746c5d', plaster: '#a99b80', limestone: '#b6ab95',
  gray: '#858782', slate: '#616d6a', olive: '#787b66', ochre: '#9b8064', rose: '#987564',
  brick: '#8b4f39', brickDark: '#704333', brickLight: '#a56149',
  tile: '#8a4c34', tileDark: '#713d2d', tileLight: '#a35f42', lead: '#777c80',
  concrete: '#999180', paving: '#5f5e56', iron: '#282c28', timber: '#342d25',
  recess: '#302a25', enamel: '#58605c', gilt: '#c4b38e',
};
const STONES = ['gray', 'slate', 'olive', 'ochre', 'rose', 'gray', 'limestone'];
const BRICKS = ['brick', 'brick', 'brickDark', 'brickLight', 'brick'];
const TILES = ['tile', 'tile', 'tile', 'tileDark', 'tileLight', 'tile'];
const STUD = new THREE.SphereGeometry(1, 7, 4);
const { cos, sin, PI } = Math;
const mix = THREE.MathUtils.lerp;

export const view = { bearing: 99, pitch: 39, maxZoom: 19.7 };

function random(seed) {
  let state = seed;
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
}

const sample = (items, next) => items[Math.floor(next() * items.length)];
const roofZ = (y) => RIDGE - (RIDGE - EAVES) * Math.abs(y - MID) / HALF_ROOF;
const rectangle = (a, b, low, high) => [[a, low], [b, low], [b, high], [a, high]];

function arch(u, z, width, height) {
  const radius = width / 2;
  const arc = Array.from({ length: 17 }, (_, i) => {
    const angle = PI * i / 16;
    return [u + radius * cos(angle), z + height - radius + radius * sin(angle)];
  });
  return [[u - radius, z], [u + radius, z], ...arc];
}

// Лицата на камъните, клинците и керемидите се предават на Parts на партиди по материал.
function surfaces(P) {
  const batches = new Map();
  return {
    face(material, a, b, c, d) {
      if (!batches.has(material)) batches.set(material, { points: [], indices: [] });
      const { points, indices } = batches.get(material);
      const start = points.length / 3;
      points.push(...a, ...b, ...c);
      indices.push(start, start + 1, start + 2);
      if (d) {
        points.push(...d);
        indices.push(start, start + 2, start + 3);
      }
    },
    finish() {
      for (const [material, { points, indices }] of batches) {
        const mesh = new THREE.BufferGeometry();
        mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        mesh.setIndex(indices);
        mesh.computeVertexNormals();
        P.own(material, mesh, new THREE.Matrix4());
      }
    },
  };
}

function wallPoint(frame) {
  return (u, z, offset = 0) => [...frame.point(u, offset), z];
}

function strip(Q, material, point, a, b, bottom, top, out = 0) {
  Q.face(material, point(a, bottom, out), point(b, bottom, out), point(b, top, out), point(a, top, out));
}

function stone(Q, material, point, a, b, bottom, top, next, relief) {
  // Грубо заоблени ломени камъни. Лицето и скосените ръбове излизат пред фугата.
  const corners = [[0.18, 0.03], [0.72, 0.03], [0.97, 0.24], [0.98, 0.69],
    [0.78, 0.96], [0.29, 0.97], [0.05, 0.76], [0.02, 0.31]];
  const center = [(a + b) / 2, (bottom + top) / 2];
  const shape = corners.map(([u, w]) => [mix(a, b, u + 0.19 * (next() - 0.5)),
    mix(bottom, top, w + 0.16 * (next() - 0.5))]);
  const edge = shape.map(([u, z]) => point(u, z, 0.008));
  const face = shape.map(([u, z]) => point(mix(center[0], u, 0.77), mix(center[1], z, 0.74), relief * mix(0.52, 1, next())));
  const tip = point(center[0], center[1], relief);
  for (let i = 0; i < shape.length; i++) {
    const j = (i + 1) % shape.length;
    Q.face(material, edge[i], edge[j], face[j], face[i]);
    Q.face(material, face[i], face[j], tip);
  }
}

function rubble(Q, point, length, bottom, top, { seed, step = 0.23, span = 0.32, visible = () => true,
  colors = STONES, limit = () => top, relief = 0.06 }) {
  const next = random(seed);
  let low = bottom;
  for (let row = 0; low < top - 0.02; row++) {
    const high = Math.min(top, low + step * mix(0.78, 1.23, next()));
    for (let start = row % 2 ? -0.5 * span : 0; start < length;) {
      const end = start + span * mix(0.54, 1.6, next());
      const a = Math.max(0, start) + 0.008, b = Math.min(length, end) - 0.009;
      const joint = mix(-0.027, 0.033, next());
      const cap = Math.min(high - joint, limit(a), limit(b));
      const base = Math.max(bottom + 0.014, low - joint * 0.64);
      if (b - a > 0.035 && cap - base > 0.035 && visible(a, b, base, cap)) {
        stone(Q, sample(colors, next), point, a, b, base, cap, next, relief * mix(0.52, 1.4, next()));
      }
      start = end;
    }
    low = high;
  }
}

function brickCourse(Q, point, length, z, depth, seed, tooth = false) {
  const next = random(seed);
  const pitch = tooth ? 0.205 : 0.253;
  const h = tooth ? 0.085 : 0.048;
  const count = Math.ceil(length / pitch);
  for (let i = 0; i < count; i++) {
    const a = length * i / count, b = length * (i + 1) / count;
    const p0 = a + 0.004, p1 = b - 0.004;
    const material = sample(BRICKS, next);
    strip(Q, 'brickDark', point, a, b, z - 0.007, z + h + 0.007, depth - 0.018);
    if (tooth) {
      const peak = (a + b) / 2;
      Q.face(material, point(p1, z, depth), point(peak, z, depth + 0.095), point(p0, z, depth));
      Q.face(material, point(p0, z, depth), point(peak, z, depth + 0.095),
        point(peak, z + h, depth + 0.095), point(p0, z + h, depth));
      Q.face(material, point(peak, z, depth + 0.095), point(p1, z, depth),
        point(p1, z + h, depth), point(peak, z + h, depth + 0.095));
    } else {
      strip(Q, material, point, p0, p1, z, z + h, depth);
      Q.face(material, point(p0, z + h, depth - 0.025), point(p0, z + h, depth),
        point(p1, z + h, depth), point(p1, z + h, depth - 0.025));
    }
  }
}

function cornice(Q, point, length, seed) {
  // Два реда косо поставени тухли под горните два стъпаловидни реда.
  const rows = [[-0.39, 0.039, false], [-0.337, 0.065, false], [-0.282, 0.072, true],
    [-0.192, 0.103, false], [-0.139, 0.13, true], [-0.049, 0.178, false]];
  rows.forEach(([z, depth, tooth], i) => brickCourse(Q, point, length, z, depth, seed + i, tooth));
}

function longWall(Q, f, seed, north) {
  const point = wallPoint(f);
  f.panel('mortar', rectangle(0, f.length, 0, EAVES + 0.10), -0.15, 0.15);
  rubble(Q, point, f.length, 0.04, 1.42, { seed: seed + 9, step: 0.28, span: 0.4, relief: 0.075,
    colors: ['gray', 'slate', 'olive', 'mortar', 'ochre', 'mortar'] });
  rubble(Q, point, f.length, 1.39, 3.13, { seed, step: 0.29, span: 0.38, relief: 0.06 });

  // Варовиковите блокове в долната зидария са различни на север и на юг.
  const blocks = north ? [[2.3, 2.64, 0.82, 0.53], [3.15, 2.43, 0.65, 0.66], [3.92, 2.46, 0.61, 0.51],
    [4.57, 2.63, 0.89, 0.62], [5.43, 2.33, 0.75, 0.49], [3.48, 1.94, 1.03, 0.52],
    [4.47, 1.91, 0.63, 0.44], [5.19, 1.89, 0.83, 0.48], [5.96, 2.51, 0.53, 0.54], [7.77, 2.33, 0.55, 0.47]] :
    [[0.34, 1.9, 0.54, 0.37], [1.01, 1.86, 0.57, 0.46], [1.62, 1.93, 0.65, 0.45],
      [2.28, 1.81, 0.74, 0.41], [3.17, 1.83, 0.82, 0.55], [4.03, 1.89, 1.00, 0.63],
      [5.02, 1.91, 0.86, 0.51], [5.92, 1.88, 0.67, 0.57], [6.63, 1.94, 0.78, 0.46]];
  const next = random(seed + 500);
  const raised = (u, z, offset) => point(u, z, offset + 0.08);
  blocks.forEach(([u, z, w, h]) => stone(Q, 'limestone', raised, u, u + w, z, z + h, next, 0.052));
  const bands = [3.16, 3.216];
  bands.forEach((z, i) => brickCourse(Q, point, f.length, z, 0.052, seed + i));
  rubble(Q, point, f.length, 3.28, EAVES - 0.32, { seed: seed + 1, step: 0.209, span: 0.27 });
  const end = north ? f.length : 0;
  const plinth = (u, z, o) => point(end + (north ? -1.65 + u : u), z, o);
  for (let i = 0; i < 6; i++) brickCourse(Q, plinth, 1.65, DECK + 0.054 * i, 0.105, seed + i + 99);

  // Близо до източния ръб има редове от възстановена тухлена зидария и камък.
  const seam = (u, z, o) => point((north ? 0 : f.length - 0.82) + u, z, o);
  for (const z of [2.77, 2.834, 2.9, 3.49, 3.55, 3.78, 3.84]) brickCourse(Q, seam, 0.82, z, 0.088, seed + Math.round(z * 100));
}

function pointInPatch(u, z, patch) {
  let inside = false;
  for (let i = 0, j = patch.length - 1; i < patch.length; j = i++) {
    const [a, za] = patch[i], [b, zb] = patch[j];
    if ((za > z) !== (zb > z) && u < a + (b - a) * (z - za) / (zb - za)) inside = !inside;
  }
  return inside;
}

function westernFront(P, Q, front) {
  const u = NORTH - DOOR_Y;
  const frame = wallPoint(front);
  const base = DECK + 0.02;
  const doorW = 0.90, doorH = 1.58;
  const door = rectangle(u - doorW / 2, u + doorW / 2, base, base + doorH);
  const iconZ = base + doorH + 0.49, iconW = 0.85, iconH = 1.29;
  const niche = arch(u, iconZ, iconW + 0.07, iconH + 0.04);
  const profile = [[0, DECK], [front.length, DECK], [front.length, roofZ(SOUTH)],
    [NORTH - MID, RIDGE - 0.035], [0, roofZ(NORTH)]];
  // Голямата неравна кръпка около портала следва западната фасада на снимките.
  const patch = [[0.77, DECK], [front.length - 0.79, DECK], [front.length - 1.0, DECK + 0.44],
    [front.length - 0.91, DECK + 1.08], [front.length - 1.2, DECK + 1.88],
    [front.length - 1.58, DECK + 2.29], [u + 1.63, DECK + 2.88], [u + 0.77, DECK + 3.13],
    [u + 0.37, DECK + 3.12], [u + 0.2, DECK + 3.44], [u - 0.37, DECK + 3.46],
    [u - 0.66, DECK + 3.19], [u - 1.13, DECK + 3.17], [u - 1.64, DECK + 2.88],
    [1.34, DECK + 2.5], [1.44, DECK + 2.1], [1.21, DECK + 1.94], [0.88, DECK + 1.1]];
  front.panel('mortar', profile, -0.18, 0.18, 0, [door, niche]);
  front.panel('plaster', patch, 0.004, 0.022, 0, [door, niche]);
  rubble(Q, frame, front.length, DECK, RIDGE, { seed: 39, span: 0.28, step: 0.2,
    limit: (s) => roofZ(NORTH - s) - 0.045,
    visible: (a, b, low, high) => !pointInPatch((a + b) / 2, (low + high) / 2, patch) &&
      (b < u - 0.53 || a > u + 0.53 || low > iconZ + iconH + 0.12 || high < iconZ - 0.02),
  });
  // Следи от стара мазилка по северния ъгъл и оголени тухли при южния цокъл.
  front.panel('limestone', [[0.35, DECK + 0.025], [0.83, DECK + 0.03], [0.94, DECK + 0.36],
    [0.86, DECK + 0.74], [1.01, DECK + 1.19], [0.73, DECK + 1.35], [0.43, DECK + 1.20],
    [0.47, DECK + 0.8], [0.29, DECK + 0.53]], 0.033, 0.027);
  for (let i = 0; i < 3; i++) {
    brickCourse(Q, (s, z, o) => frame(s + u + 1.08, z, o), 0.92 - i * 0.17, DECK + 0.008 + i * 0.049, 0.046, 831 + i);
  }
  // Каменен праг, порта на дъски и железни гвоздеи.
  front.box('limestone', u, 0.02, DECK, 1.12, 0.37, 0.065);
  front.box('limestone', u, 0.008, base + doorH, 1.16, 0.26, 0.23);
  front.box('recess', u, -0.29, base, doorW + 0.03, 0.12, doorH + 0.035);
  for (let i = 0; i < 5; i++) front.box('timber', u + (i - 2) * 0.167, -0.217, base, 0.161, 0.045, doorH - 0.018);
  for (let row = 0; row < 17; row++) {
    for (let col = 0; col < 9; col++) {
      const x = u + (col - 4 + (row % 2) * 0.43) * 0.086;
      front.shape('iron', STUD, x, -0.192, base + 0.09 + row * 0.083, [0.014, 0.008, 0.014]);
    }
  }
  const handle = new THREE.TorusGeometry(0.05, 0.009, 5, 14).rotateX(PI / 2);
  front.shape('iron', handle, u + 0.28, -0.16, base + 0.85);
  handle.dispose();

  const radius = (iconW + 0.07) / 2;
  const spring = iconZ + iconH + 0.04 - radius;
  const next = random(72);
  const wedge = (a, r) => [u + r * cos(a), spring + r * sin(a)];
  for (let i = 0; i < 15; i++) {
    const a = PI * (i + 0.045) / 15, b = PI * (i + 0.955) / 15;
    const outer = radius + 0.14 + next() * 0.025;
    front.panel(sample(BRICKS, next), [wedge(a, radius), wedge(a, outer), wedge(b, outer), wedge(b, radius)], 0.02, 0.061);
  }
  front.arch('iron', u, iconZ - 0.01, iconW, iconH, -0.086, 0.064);
  front.arch('lead', u, iconZ + 0.017, iconW - 0.055, iconH - 0.059, -0.027, 0.012);
  front.arch('enamel', u, iconZ + 0.045, iconW - 0.095, iconH - 0.124, -0.016, 0.01);
  // Схематичен образ по иконата: нимб, одежда, кръст и свитък в арковидната рамка.
  front.sphere('gilt', u - 0.017, -0.003, iconZ + 0.79, 0.146, 0.009, 0.157);
  front.arch('ochre', u - 0.018, iconZ + 0.67, 0.182, 0.222, 0.007, 0.008);
  front.sphere('limestone', u - 0.023, 0.018, iconZ + 0.785, 0.047, 0.009, 0.069);
  front.panel('gilt', [[u - 0.218, iconZ + 0.163], [u + 0.212, iconZ + 0.163], [u + 0.222, iconZ + 0.5],
    [u + 0.116, iconZ + 0.659], [u + 0.047, iconZ + 0.694], [u - 0.11, iconZ + 0.66],
    [u - 0.219, iconZ + 0.521]], 0.008, 0.011);
  front.box('limestone', u - 0.155, 0.026, iconZ + 0.52, 0.013, 0.013, 0.275);
  for (const z of [0.7, 0.75]) front.box('limestone', u - 0.155, 0.026, iconZ + z, 0.082, 0.013, 0.012);
  front.panel('limestone', [[u + 0.012, iconZ + 0.42], [u + 0.079, iconZ + 0.396],
    [u + 0.197, iconZ + 0.629], [u + 0.137, iconZ + 0.662]], 0.023, 0.008);
  const iconDetail = (material, points) => front.panel(material,
    points.map(([x, z]) => [u + x, iconZ + z]), 0.033, 0.003);
  iconDetail('ochre', [[-0.123, 0.651], [-0.058, 0.614], [0.061, 0.633], [0.021, 0.53],
    [-0.024, 0.47], [-0.073, 0.548]]);
  iconDetail('limestone', [[-0.025, 0.17], [-0.011, 0.17], [0.002, 0.59], [-0.016, 0.582]]);
  for (let i = 0; i < 5; i++) {
    const z = 0.455 + i * 0.035, x = 0.048 + i * 0.017;
    iconDetail('ochre', [[x, z], [x + 0.045, z - 0.021], [x + 0.049, z - 0.013], [x + 0.004, z + 0.008]]);
  }
  front.box('iron', u, 0.053, iconZ - 0.355, 0.89, 0.055, 0.306);
  return (body) => {
    inscription(body, front, 'ХРАМ „СВЕТА ПЕТКА', u, 0.083, iconZ - 0.118, 0.85, 0.103, '#e1cfae');
    inscription(body, front, 'САМАРДЖИЙСКА“', u, 0.083, iconZ - 0.205, 0.85, 0.106, '#e1cfae');
  };
}

function apse(Q, east) {
  const cap = 5.1;
  const radiusX = 1.42, radiusY = 2.29, arc = 5.96;
  const point = (u, z, offset = 0) => {
    const angle = PI * (u / arc - 0.5);
    return [EAST - 0.025 + (radiusX + offset) * cos(angle), MID + (radiusY + offset) * sin(angle), z];
  };
  const edge = wallPoint(east);
  east.panel('mortar', [[0, 0.0], [east.length, 0.0], [east.length, roofZ(NORTH)],
    [MID - SOUTH, RIDGE - 0.035], [0, roofZ(SOUTH)]], -0.17, 0.17);
  rubble(Q, edge, east.length, 0.32, RIDGE, { seed: 82, step: 0.21, span: 0.29,
    limit: (u) => roofZ(SOUTH + u) - 0.055,
    visible: (a, b, z) => b < MID - SOUTH - radiusY + 0.07 || a > MID - SOUTH + radiusY - 0.07 || z > cap + 0.02,
  });
  for (let i = 0; i < 37; i++) strip(Q, 'mortar', point, i * arc / 37, (i + 1) * arc / 37, 0, cap);
  rubble(Q, point, arc, 0.015, 3.02, { seed: 90, step: 0.224, span: 0.3 });
  for (let i = 0; i < 4; i++) {
    const z = 3.065 + 0.401 * i;
    brickCourse(Q, point, arc, z, 0.031, 91 + i);
    brickCourse(Q, point, arc, z + 0.055, 0.037, 95 + i);
    rubble(Q, point, arc, z + 0.117, z + 0.386, { seed: 95 + i, step: 0.133, span: 0.26, relief: 0.046 });
  }
  for (let i = 0; i < 5; i++) brickCourse(Q, point, arc, 4.68 + i * 0.056, 0.058 + i * 0.009, 155 + i);
  brickCourse(Q, point, arc, 4.964, 0.11, 177, true);
  brickCourse(Q, point, arc, 5.056, 0.17, 178);

  // Късият скат над апсидата е от оловни листове с радиални и напречни шевове.
  const flashing = (angle, t, lift = 0) => [EAST - 0.047 + (radiusX + 0.2) * t * cos(angle),
    MID + (radiusY + 0.2) * t * sin(angle), cap + 0.055 + 0.73 * (1 - t) + lift];
  for (let sector = 0; sector < 32; sector++) {
    const a = PI * (sector / 32 - 0.5), b = a + PI / 32;
    const next = random(362 + sector);
    const edgeZ = next() * 0.014;
    for (let row = 0; row < 5; row++) {
      const t = row / 5, nextT = (row + 1) / 5;
      const raised = edgeZ + 0.016 * row;
      if (row === 0) Q.face('lead', flashing(a, 0, raised), flashing(a, nextT, raised), flashing(b, nextT, raised));
      else Q.face('lead', flashing(a, t, raised), flashing(a, nextT, raised), flashing(b, nextT, raised), flashing(b, t, raised));
      if (sector % 4 === 0) Q.face('lead', flashing(a, t, raised), flashing(a, nextT, raised),
        flashing(a, nextT, raised + 0.026), flashing(a, t, raised + 0.026));
    }
  }
}

function roofs(P, Q, sides, gables) {
  for (const [i, f] of [...sides, ...gables].entries()) {
    const point = wallPoint(f);
    const top = i < 2 ? () => EAVES + 0.02 : (u) => roofZ(f.point(u, 0)[1]);
    cornice(Q, (u, z, o) => point(u, z + top(u), o), f.length, 300 + 29 * i);
    const ends = i < 2 ? [0, f.length] : [0, f.length / 2, f.length];
    for (let j = 1; j < ends.length; j++) {
      const a = ends[j - 1], b = ends[j];
      Q.face('tileDark', point(a, top(a) - 0.013, 0.14), point(b, top(b) - 0.013, 0.14),
        point(b, top(b) - 0.013, OVERHANG), point(a, top(a) - 0.013, OVERHANG));
      Q.face('tileDark', point(a, top(a) - 0.043, OVERHANG - 0.013), point(b, top(b) - 0.043, OVERHANG - 0.013),
        point(b, top(b) + 0.016, OVERHANG - 0.013), point(a, top(a) + 0.016, OVERHANG - 0.013));
    }
  }
  const x = WEST - OVERHANG, length = EAST - WEST + 2 * OVERHANG;
  for (const y of [MID - HALF_ROOF, MID + HALF_ROOF]) {
    const points = [[x, MID, RIDGE], [x + length, MID, RIDGE], [x + length, y, EAVES], [x, y, EAVES]];
    Q.face('tileDark', ...(y > MID ? points : points.reverse()));
  }
  const next = random(202);
  const columns = 36, rows = 15, pitch = length / columns;
  for (const side of [-1, 1]) {
    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const across = x + (col + 0.5) * pitch + (next() - 0.5) * 0.018;
        const start = row * HALF_ROOF / rows, end = (row + 1.03) * HALF_ROOF / rows;
        const crown = mix(0.078, 0.111, next());
        const point = (s, r, lip) => {
          const y = MID + side * r;
          return [across + s * pitch, y, roofZ(y) + 0.024 + crown * Math.max(0, cos(s * PI)) ** 1.25 + lip];
        };
        const material = sample(TILES, next);
        for (let rib = 0; rib < 6; rib++) {
          const a = -0.5 + rib / 6, b = a + 1 / 6;
          const points = [point(a, start, 0), point(b, start, 0), point(b, end, 0.032), point(a, end, 0.032)];
          Q.face(material, ...(side > 0 ? points : points.reverse()));
          const lip = [point(a, end, 0.032), point(b, end, 0.032), point(b, end, 0.007), point(a, end, 0.007)];
          Q.face(material, ...(side > 0 ? lip : lip.reverse()));
        }
      }
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = x + i * length / 28, b = x + (i + 1.04) * length / 28;
    const cap = (u, theta) => [u, MID - 0.19 * cos(theta), RIDGE + 0.027 + 0.147 * sin(theta)];
    const material = sample(TILES, next);
    for (let s = 0; s < 10; s++) {
      const t = PI * s / 10, end = PI * (s + 1) / 10;
      Q.face(material, cap(a, t), cap(b, t), cap(b, end), cap(a, end));
    }
  }

  const cross = P.wall([WEST - 0.245, MID + 0.6], [WEST - 0.245, MID - 0.6]);
  const crossBase = CROSS_TOP - 0.565;
  cross.panel('limestone', [[-0.24, 0], [0.24, 0], [0.21, 0.1], [0.12, 0.22], [0.083, 0.39],
    [0.15, 0.33], [0.2, 0.355], [0.21, 0.434], [0.15, 0.478], [0.08, 0.443], [0.09, 0.52],
    [0.051, 0.565], [-0.051, 0.565], [-0.09, 0.52], [-0.08, 0.443], [-0.15, 0.478], [-0.21, 0.434],
    [-0.2, 0.355], [-0.15, 0.33], [-0.083, 0.39], [-0.12, 0.22], [-0.21, 0.1]]
    .map(([u, z]) => [u + 0.6, z + crossBase]), -0.054, 0.102, 0,
  [[[0.56, crossBase + 0.380], [0.6, crossBase + 0.349], [0.64, crossBase + 0.380], [0.6, crossBase + 0.418]]]);
}

function approach(P, Q) {
  const landingX = WEST - 1.9;
  const width = 9.35;
  const front = P.wall([landingX, MID + width / 2], [landingX, MID - width / 2]);
  P.box('concrete', (WEST + landingX) / 2 + 0.035, MID, DECK - 0.51, 1.97, width, 0.49);
  P.box('recess', (WEST + landingX) / 2 + 0.035, MID, DECK - 0.028, 1.93, width - 0.12, 0.028);
  const next = random(810);
  for (let row = 0; row < 17; row++) {
    for (let y = MID - width / 2 + 0.07 + (row % 2) * 0.048; y < MID + width / 2 - 0.15; y += 0.11) {
      const x = landingX + 0.075 + row * 0.109;
      const z = DECK + mix(0.001, 0.012, next());
      Q.face(next() < 0.08 ? 'gray' : 'paving', [x, y, z], [x + 0.095, y, z],
        [x + 0.095, y + 0.098, z], [x, y + 0.098, z]);
    }
  }
  for (const u of [1.6, 3.35, 5.84, 6.96, 7.93]) front.box('limestone', u, -1.31, DECK + 0.008, 0.71, 0.88, 0.025);
  front.box('concrete', 5.58, -0.55, 0.0, 2.22, 0.94, DECK - 0.51);
  front.box('recess', 3.12, -1.16, 0.0, 1.45, 0.08, DECK - 0.50);
  for (let i = 0; i < 9; i++) front.box('timber', 2.57 + 0.136 * i, -0.65, 0, 0.054, 0.055, 1.23);
  for (let i = 0; i < 8; i++) front.box('timber', 3.12, -0.64, 0.08 + 0.14 * i, 1.17, 0.058, 0.04);
  front.box('ochre', 5.75, 0.02, DECK - 0.35, 0.48, 0.041, 0.2);

  const steps = 12, run = 3.32, tread = run / steps, rise = DECK / steps;
  for (let s = 0; s < steps; s++) {
    P.box('iron', landingX - run + (s + 0.5) * tread, DOOR_Y, (s + 1) * rise - 0.047, tread + 0.036, 1.89, 0.047);
    P.box('gray', landingX - run + (s + 0.09) * tread, DOOR_Y, (s + 1) * rise - 0.011, 0.032, 1.84, 0.013);
  }
  for (const y of [DOOR_Y - 0.99, DOOR_Y + 0.99]) {
    for (const h of [-0.09, 0.22, 0.91]) P.rod('iron', [landingX - run, y, rise + h],
      [landingX, y, DECK + h], h < 0 ? 0.055 : 0.026);
    P.rod('iron', [landingX, y, DECK + 0.91], [landingX + 0.64, y, DECK + 0.91], 0.026);
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, x = landingX - run + t * run, z = mix(rise, DECK, t);
      P.box('iron', x, y, z - 0.075, 0.025, 0.025, 0.98);
    }
    P.box('iron', landingX + 0.64, y, DECK, 0.034, 0.034, 0.92);
  }
}

function exposedFoundations(P, Q) {
  // Зидове около основите на апсидата и пред решетката под входната площадка.
  const fragments = [
    { a: [5.24, 2.9], b: [5.90, 1.99], z: [0.48, 1.42], width: 0.45 },
    { a: [5.92, -0.76], b: [6.07, -2.13], z: [1.13, 0.38], width: 0.52 },
    { a: [-8.45, 2.94], b: [-6.83, 3.35], z: [0.27, 1.42], width: 0.54 },
  ];
  for (const [i, { a, b, z, width }] of fragments.entries()) {
    const frame = P.wall(a, b);
    const exteriors = [a, frame.point(0, width), frame.point(frame.length, width), b];
    const heights = [z[0], Math.max(0.13, z[0] - 0.08), z[1] - 0.10, z[1]];
    for (const [side, start] of exteriors.entries()) {
      const end = (side + 1) % exteriors.length;
      const f = P.wall(start, exteriors[end]);
      const rise = (u) => mix(heights[side], heights[end], u / f.length);
      f.panel('mortar', [[0, 0], [f.length, 0], [f.length, rise(f.length)], [0, rise(0)]], -0.027, 0.027);
      rubble(Q, wallPoint(f), f.length, 0, Math.max(heights[side], heights[end]),
        { seed: 569 + i * 31 + side * 13, step: 0.15, span: 0.21, limit: rise, relief: 0.091 });
    }
    const top = (u, d, offset = 0) => {
      const t = u / frame.length, share = d / width;
      return [...frame.point(u, d), mix(mix(heights[0], heights[3], t), mix(heights[1], heights[2], t), share) + offset];
    };
    Q.face('mortar', top(0, width), top(frame.length, width), top(frame.length, 0), top(0, 0));
    rubble(Q, (u, d, o) => top(u, width - d, o), frame.length, 0, width,
      { seed: 795 + i, step: 0.145, span: 0.2, relief: 0.123 });
  }
}

export function build(footprint) {
  const P = new Parts(palette), Q = surfaces(P);
  const west = P.wall([WEST, NORTH], [WEST, SOUTH]);
  const east = P.wall([EAST, SOUTH], [EAST, NORTH]);
  const south = P.wall([WEST, SOUTH], [EAST, SOUTH]);
  const north = P.wall([EAST, NORTH], [WEST, NORTH]);
  // Корабът стъпва на площадката на запад и се разкрива до основата около апсидата.
  longWall(Q, north, 177, true);
  longWall(Q, south, 244, false);
  const decorate = westernFront(P, Q, west);
  west.box('mortar', west.length / 2, -0.71, 0, west.length, 1.35, DECK);
  apse(Q, east);
  approach(P, Q);
  exposedFoundations(P, Q);
  roofs(P, Q, [south, north], [west, east]);
  Q.finish();

  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = AXIS * PI / 180;
  body.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  decorate(body);
  model.add(body);
  model.userData.height = CROSS_TOP;
  return model;
}
