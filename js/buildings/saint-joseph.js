// Катедралата „Св. Йосиф“: входът е на запад, камбанарията е до северната стена.
// Мерките са в метри от опорната точка на контура 68134.300.562.1.
import * as THREE from '../../vendor/three/three.module.js';
import { localPlan, metresFrom } from '../frame.js?v=5b881977';
import { Parts, lathe } from './kit.js?v=5b881977';

export const view = { bearing: 58, pitch: 70, maxZoom: 18.4 };

const AXIS = -12.9;
const ANCHOR = [23.3198016, 42.6986663];
const WEST = -13.6, EAST = 14.0, SOUTH = -9.57, NORTH = 6.32;
const MID = (SOUTH + NORTH) / 2;
const EAVES = 15.9, UPPER_HALF = 5.73, RIDGE = 20.25, CROSS_TOP = 33;
const PLINTH = 0.32;
const BAYS = [-9.21, -6.19, -3.17, -0.15, 2.87, 5.89, 8.91];

const palette = {
  stone: '#d3c4a8', course: '#b2a28d', joint: '#bbb1a0', base: '#aa9e8a',
  pale: '#dfd6c3', trim: '#a4abb2', trimEdge: '#78828b',
  roof: '#41474c', roofSeam: '#555b60', wood: '#633c2c', shadow: '#302d30',
  glass: '#29414f', blue: '#344e6a', red: '#65363c', amber: '#83633c', turquoise: '#3b5557',
  iron: '#464a49', bronze: '#806645', brass: '#c4a354', dial: '#693527',
};

const bellMetal = lathe([[0, -0.02], [0.19, 0], [0.27, 0.11], [0.31, 0.29],
  [0.40, 0.47], [0.46, 0.5], [0.46, 0.55], [0.39, 0.55], [0.34, 0.46],
  [0.26, 0.26], [0.23, 0.1], [0, 0.05]].map(([r, z]) => [r, 0.58 - z]).reverse(), 28);

const rect = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z],
  [u + w / 2, z + h], [u - w / 2, z + h]];
const opening = (u, z, w, h, door = false) => ({ u, z, w, h, door });
const midOf = (f) => f.length / 2;

function arch({ u, z, w, h }) {
  const r = w / 2, spring = z + h - r;
  return [[u - r, z], [u + r, z], ...Array.from({ length: 17 }, (_, n) => {
    const a = n * Math.PI / 16;
    return [u + r * Math.cos(a), spring + r * Math.sin(a)];
  })];
}

function arc(u, z, r, from = 0, to = 2 * Math.PI, segments = 48) {
  return Array.from({ length: segments + 1 }, (_, n) => {
    const a = from + (to - from) * n / segments;
    return [u + r * Math.cos(a), z + r * Math.sin(a)];
  });
}

const circle = (u, z, r) => arc(u, z, r).slice(0, -1);

function rail(f, material, a, b, depth, width) {
  f.parts.rod(material, [...f.point(a[0], depth), a[1]], [...f.point(b[0], depth), b[1]], width);
}

// Фугите следват каменните редове и прекъсват при арките и розетата.
function masonry(f, maxZ, cutouts, edges = [0.10, f.length - 0.10], striped = true) {
  const [left, right] = edges;
  for (let row = 1, z = 0.67; z < maxZ; row++, z += 0.38) {
    const belt = striped && row % 3 === 0;
    const gaps = cutouts.filter((win) => z > win.z - 0.09 && z < win.z + win.h + 0.14)
      .map((win) => [win.u - win.w / 2 - 0.09, win.u + win.w / 2 + 0.09])
      .sort((a, b) => a[0] - b[0]);
    let start = left;
    for (const [a, b] of [...gaps, [right, right]]) {
      const end = Math.min(a, right);
      if (end > start) {
        f.box(belt ? 'course' : 'joint', (start + end) / 2, 0.006, z, end - start, 0.016, belt ? 0.09 : 0.016);
        for (let u = (row % 2 ? 0.63 : 1.20); u < end - 0.1; u += 1.16) {
          if (u > start + 0.1) f.box('joint', u, 0.007, z - 0.36, 0.012, 0.018, 0.35);
        }
      }
      start = Math.max(start, b);
    }
  }
}

function archWindow(f, win, stained = false) {
  const { u, z, w, h, door } = win;
  const spring = z + h - w / 2;
  f.archFrame('pale', u, z, w, h, 0.082, 0, 0.06);
  f.arch('wood', u, z + 0.015, w - 0.07, h - 0.05, -0.30, 0.10);
  f.arch(stained ? 'glass' : 'shadow', u, z + 0.10, w - 0.22, h - 0.25, -0.196, 0.015);
  const cols = door ? 3 : 2;
  const step = (w - 0.24) / cols;
  const glassBase = z + (door ? 1.08 : 0.17);
  const rows = Math.max(1, Math.round((spring - glassBase) / (door ? 0.55 : 0.50)));
  const pitch = (spring - glassBase) / rows;
  const tones = stained ? ['glass', 'blue', 'glass', 'turquoise', 'amber', 'glass', 'red', 'glass'] : ['glass', 'shadow'];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = u - (cols - 1) * step / 2 + col * step;
      f.box(tones[(row * 3 + col * 5 + Math.round(u * 3)) % tones.length], x, -0.17,
        glassBase + row * pitch + 0.037, step - 0.049, 0.025, pitch - 0.064);
    }
    f.box('wood', u, -0.139, glassBase + row * pitch, w - 0.13, 0.08, row % 4 === 0 ? 0.065 : 0.039);
  }
  for (let i = 1; i < cols; i++) {
    f.box('wood', u + (i - cols / 2) * step, -0.138, glassBase, 0.045, 0.09, spring - glassBase + 0.04);
  }
  f.box('wood', u, -0.136, spring - 0.026, w - 0.105, 0.092, 0.065);
  rail(f, 'wood', [u, spring], [u, z + h - 0.13], -0.132, 0.027);
  if (door) {
    f.box('wood', u, -0.133, z + 0.04, w - 0.15, 0.09, 0.98);
    for (const s of [-1, 1]) {
      f.box('bronze', u + s * 0.08, -0.071, z + 0.93, 0.026, 0.055, 0.26);
      f.box('shadow', u + s * w * 0.22, -0.077, z + 0.14, w * 0.29, 0.026, 0.64);
    }
  } else {
    f.box('trimEdge', u, 0.09, z - 0.106, w + 0.17, 0.28, 0.08);
    f.box('pale', u, 0.114, z - 0.044, w + 0.23, 0.32, 0.064);
  }
}

function rosette(f, u, z, r) {
  for (const [inside, outside, offset, thick, material] of [
    [r - 0.03, r + 0.26, -0.025, 0.13, 'pale'],
    [r - 0.14, r + 0.015, -0.17, 0.15, 'stone'],
    [r - 0.26, r - 0.11, -0.31, 0.14, 'pale'],
    [r - 0.31, r - 0.23, -0.37, 0.083, 'wood'],
  ]) {
    f.panel(material, circle(u, z, outside), offset, thick, 0, [circle(u, z, inside)]);
  }
  const colors = ['blue', 'red', 'turquoise', 'amber', 'blue', 'red', 'blue', 'amber'];
  f.panel('shadow', circle(u, z, r - 0.245), -0.43, 0.055);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, b = a + Math.PI / 6;
    for (const [j, inner, outer] of [[0, 0.30, 0.61], [1, 0.64, r - 0.32]]) {
      const d = 0.014 / inner;
      const outerArc = arc(u, z, outer, a + d, b - d, 4);
      const innerArc = arc(u, z, inner, a + d, b - d, 4).reverse();
      f.panel(colors[(i + 3 * j) % colors.length], [...outerArc, ...innerArc], -0.374, 0.021);
      if (j === 1) rail(f, 'bronze', outerArc[2], innerArc[2], -0.345, 0.013);
    }
  }
  f.panel('amber', circle(u, z, 0.28), -0.37, 0.02);
  f.box('wood', u, -0.30, z - 0.18, 0.038, 0.056, 0.36);
  f.box('wood', u, -0.30, z + 0.041, 0.26, 0.056, 0.038);
}

function endOutline(f, width, eaves, crown) {
  const u = midOf(f), shoulder = eaves + 0.36;
  return [[u - width / 2, PLINTH], [u + width / 2, PLINTH],
    [u + width / 2, eaves], [u + width * 0.46, eaves], [u + width * 0.46, shoulder],
    [u, crown], [u - width * 0.46, shoulder], [u - width * 0.46, eaves], [u - width / 2, eaves]];
}

function ends(P) {
  const front = P.wall([WEST, NORTH], [WEST, SOUTH]);
  const rear = P.wall([EAST, SOUTH], [EAST, NORTH]);
  for (const [f, entry] of [[front, true], [rear, false]]) {
    const u = midOf(f);
    const wings = [-1, 1].map((s) => opening(u + s * 6.53, entry ? 0.75 : 0.94, 0.72, 12.26));
    const width = entry ? 9.47 : 9.33;
    const edge = (f.length - width) / 2;
    masonry(f, EAVES, wings, [0.20, edge - 0.04]);
    masonry(f, EAVES, wings, [f.length - edge + 0.04, f.length - 0.20]);
    for (const win of wings) archWindow(f, win, true);
    const crown = endOutline(f, width, 18.26, 21.02);
    if (entry) {
      const doors = [-2.66, 0, 2.66].map((d) => opening(u + d, PLINTH, 1.61, 4.65));
      const z = 12.12, r = 1.43;
      const holes = [...doors.map(arch), circle(u, z, r)];
      for (const [i, edgeU] of [0, f.length].entries()) {
        const inner = i === 0 ? edge : f.length - edge;
        const shoulder = u + (i === 0 ? -1 : 1) * (UPPER_HALF + 0.08);
        const wing = [[edgeU, PLINTH], [inner, PLINTH], [inner, 18.54], [shoulder, 18.24],
          [shoulder, 16.56], [edgeU, EAVES + 0.20]];
        f.panel('stone', wing, -0.49, 0.49, 0, [arch(wings[i])]);
      }
      const screen = crown.map(([x, h]) => [x, h === PLINTH ? h - 0.035 : h]);
      f.panel('pale', screen, -0.52, 0.98, 0, holes);
      const portico = f.wall(edge, 0.46, f.length - edge, 0.46);
      const facadeDoors = doors.map((win) => ({ ...win, u: win.u - edge }));
      for (const win of facadeDoors) archWindow(portico, win);
      rosette(portico, midOf(portico), z, r);
      const roseOpening = opening(midOf(portico), z - r - 0.14, 2 * r + 0.41, 2 * r + 0.28);
      masonry(portico, 18.20, [...facadeDoors, roseOpening], undefined, false);
      for (const [d, w, z0, h] of [[0.59, 9.67, 0.01, 0.12], [0.48, 9.55, 0.13, 0.12], [0.36, 9.45, 0.25, 0.07]]) {
        f.box('base', u, d, z0, w, 0.66, h);
      }
      f.box('pale', u, 0.44, 21.0, 0.16, 0.16, 0.87);
      f.box('pale', u, 0.44, 21.53, 0.54, 0.16, 0.15);
    } else {
      f.panel('stone', endOutline(f, f.length, EAVES + 0.20, RIDGE + 0.10), -0.49, 0.49, 0, wings.map(arch));
      f.panel('pale', crown.map(([x, z]) => [x, z === PLINTH ? 3.24 : z]), -0.04, 0.39);
      f.box('base', u, 0.21, 3.13, width + 0.08, 0.49, 0.13);
      f.box('iron', u, 0.47, 11.57, 0.19, 0.20, 4.88);
      f.box('iron', u, 0.47, 14.88, 2.48, 0.20, 0.19);
      for (const d of [-1.76, -0.59, 0.59, 1.76]) {
        f.box('base', u + d, 0.034, 0.89, 0.83, 0.15, 1.62);
        f.box('wood', u + d, 0.113, 1.01, 0.66, 0.061, 1.37);
        f.box('glass', u + d, 0.151, 1.08, 0.53, 0.04, 1.22);
        f.box('wood', u + d, 0.18, 1.62, 0.56, 0.042, 0.048);
      }
    }
  }
}

function naveSide(P, north) {
  const y = north ? NORTH : SOUTH;
  const f = north ? P.wall([EAST, y], [WEST, y]) : P.wall([WEST, y], [EAST, y]);
  const uAt = (x) => north ? EAST - x : x - WEST;
  const high = BAYS.map((x) => opening(uAt(x), 5.69, 1.02, 8.70));
  const low = BAYS.map((x, i) => opening(uAt(x), north && i === 5 ? PLINTH : 0.83, 1.04,
    north && i === 5 ? 3.12 : 2.55, north && i === 5));
  const windows = [...high, ...low];
  f.panel('stone', rect(midOf(f), PLINTH - 0.035, f.length, EAVES - PLINTH + 0.035),
    -0.42, 0.42, 0, windows.map(arch));
  f.box('base', midOf(f), 0.026, 0, f.length, 0.22, PLINTH);
  masonry(f, EAVES - 0.75, windows);
  for (const win of windows) archWindow(f, win, win.h > 4);
  for (const [z, d, h, material] of [[15.00, 0.14, 0.17, 'stone'], [15.17, 0.25, 0.16, 'pale'],
    [15.33, 0.35, 0.24, 'pale'], [15.57, 0.21, 0.19, 'base'], [15.76, 0.27, 0.17, 'roof']]) {
    f.box(material, midOf(f), d / 3, z, f.length, d, h);
  }
  for (const x of [-13.28, -10.72, ...BAYS.map((centre) => centre + 1.51), 13.72]) {
    const u = uAt(x);
    f.box('trim', u, 0.15, PLINTH, 0.40, 0.39, 17.63);
    f.box('trimEdge', u, 0.152, PLINTH, 0.045, 0.405, 17.64);
    f.box('trim', u, 0.16, 17.95, 0.49, 0.48, 0.094);
    for (let z = 1.5; z < 17.9; z += 1.05) f.box('trimEdge', u, 0.35, z, 0.41, 0.013, 0.024);
    const side = north ? 1 : -1;
    const fin = P.wall([x, y + side * 0.26], [x, y - side * 2.28]);
    const hole = circle(fin.length * 0.50, 16.77, 0.29);
    fin.panel('trim', [[0, 15.70], [fin.length, 16.18], [fin.length, 17.86], [0, 17.97]],
      -0.15, 0.30, 0, [hole]);
  }
  for (const x of [WEST + 1.0, WEST + 2.12, EAST - 1.01, EAST - 2.11]) {
    f.box('trimEdge', uAt(x), 0.03, 14.34, 0.69, 0.067, 0.21);
  }
}

function roofs(P) {
  const rim = 18.10, span = EAST - WEST;
  const inset = 0.12;
  P.gableRoof('roof', (WEST + EAST) / 2, MID, rim, span - 2 * inset, 2 * UPPER_HALF, RIDGE - rim);
  for (const sign of [-1, 1]) {
    const inner = MID + sign * UPPER_HALF;
    const outer = sign > 0 ? NORTH + 0.19 : SOUTH - 0.19;
    const f = sign > 0 ? P.wall([EAST, inner], [WEST, inner]) : P.wall([WEST, inner], [EAST, inner]);
    f.box('stone', midOf(f), -0.07, 16.24, span, 0.15, 1.92);
    f.box('roofSeam', midOf(f), 0.045, 17.99, span - 2 * inset, 0.22, 0.14);
    const slope = P.wall([WEST, inner], [WEST, outer]);
    slope.panel('roof', [[0, 16.33], [slope.length, 15.80], [slope.length, 15.94], [0, 16.48]],
      sign > 0 ? inset : -span + inset, span - 2 * inset);
    for (const x of BAYS) {
      const u = sign > 0 ? EAST - x : x - WEST;
      for (const d of [-0.31, 0.31]) {
        f.box('pale', u + d, 0.025, 16.56, 0.51, 0.12, 1.20);
        f.box('wood', u + d, 0.10, 16.61, 0.39, 0.061, 1.09);
        f.box('blue', u + d, 0.14, 16.65, 0.29, 0.037, 0.98);
      }
    }
    for (let x = WEST + 0.36; x < EAST; x += 0.69) {
      P.rod('roofSeam', [x, inner, rim + 0.01], [x, MID, RIDGE + 0.01], 0.021);
      P.rod('roofSeam', [x, outer, 15.95], [x, inner, 16.49], 0.021);
    }
  }
  P.rod('roofSeam', [WEST + inset, MID, RIDGE + 0.04], [EAST - inset, MID, RIDGE + 0.04], 0.081);
}

function clock(f, u, z) {
  f.panel('trimEdge', circle(u, z, 0.94), 0.01, 0.062);
  f.panel('bronze', circle(u, z, 0.79), 0.075, 0.049);
  f.panel('dial', circle(u, z, 0.70), 0.126, 0.035);
  for (let tick = 0; tick < 12; tick++) {
    const a = tick * Math.PI / 6;
    rail(f, 'brass', [u + 0.51 * Math.sin(a), z + 0.51 * Math.cos(a)],
      [u + 0.63 * Math.sin(a), z + 0.63 * Math.cos(a)], 0.169, tick % 3 ? 0.020 : 0.031);
  }
  rail(f, 'brass', [u, z], [u - 0.36, z + 0.27], 0.192, 0.035);
  rail(f, 'brass', [u, z], [u + 0.12, z + 0.53], 0.192, 0.026);
  f.sphere('brass', u, 0.195, z, 0.065, 0.032, 0.065);
}

function bellTower(P) {
  const x = -8.67, y = 7.19, a = 1.23, b = 1.31, cap = 29.61;
  const corners = [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]];
  const levels = [18.12, 20.60, 23.08, 25.56];
  for (let i = 0; i < 4; i++) {
    const f = P.wall(corners[i], corners[(i + 1) % 4]), u = midOf(f);
    const gate = opening(u, 0.26, 1.15, 3.21, true);
    const holes = levels.map((z) => rect(u, z, 1.35, 1.51));
    if (i !== 0) holes.push(arch(gate));
    f.panel('stone', rect(u, 0, f.length, cap - 0.28), -0.34, 0.34, 0, holes);
    f.segment('trim', u, cap - 0.38, f.length + 0.13, 0.51, 0.32, -0.02, 0.14);
    if (i !== 0) archWindow(f, gate);
    clock(f, u, 28.12);
    for (const z of levels) {
      f.box('base', u, -0.08, z - 0.06, 1.43, 0.40, 0.10);
      const lo = z + 0.08, hi = z + 1.37, setback = -0.33;
      for (const s of [-1, 1]) {
        rail(f, 'iron', [u + s * 0.58, lo], [u + s * 0.58, hi], setback, 0.026);
        rail(f, 'iron', [u + s * 0.57, lo], [u - s * 0.57, hi], setback, 0.017);
      }
    }
    f.box('trim', 0.10, 0.037, 0.05, 0.26, 0.19, cap - 0.38);
    f.box('trim', f.length - 0.10, 0.037, 0.05, 0.26, 0.19, cap - 0.38);
    for (let z = 1.1; z < cap - 0.5; z += 1.03) {
      for (const edge of [0.10, f.length - 0.10]) f.box('trimEdge', edge, 0.136, z, 0.257, 0.011, 0.014);
    }
  }
  for (const [i, z] of levels.entries()) {
    const scale = 1.19 - i * 0.12;
    P.box('stone', x, y, z - 0.17, 2 * a - 0.16, 2 * b - 0.16, 0.16);
    P.box('iron', x, y, z + 1.27, 2.1, 0.18, 0.17);
    P.rod('iron', [x, y, z + 0.87], [x, y, z + 1.28], 0.056);
    P.at('bronze', bellMetal, x, y, z + 0.60, scale);
    P.rod('iron', [x, y, z + 0.46], [x, y, z + 0.70], 0.070);
  }
  P.hip('trim', x, y, cap - 0.18, 2 * a + 0.20, 2 * b + 0.20, 0.36, 1.04, 1.12);
  P.box('base', x, y, cap + 0.12, 0.46, 0.46, 0.22);
  const crossBase = cap + 0.31, bar = 31.95;
  for (const d of [-0.125, 0.125]) {
    P.box('iron', x + d, y, crossBase, 0.065, 0.15, CROSS_TOP - crossBase);
    P.box('iron', x, y, bar + d, 1.89, 0.15, 0.066);
  }
  for (let z = crossBase; z < 32.95; z += 0.31) P.box('brass', x, y, z, 0.23, 0.12, 0.060);
  for (let d = -0.85; d < 0.9; d += 0.24) P.box('brass', x + d, y, bar - 0.12, 0.049, 0.11, 0.26);
  P.box('brass', x, y, CROSS_TOP - 0.06, 0.31, 0.16, 0.06);
}

export function build(footprint, project = metresFrom(footprint.at)) {
  const P = new Parts(palette);
  const plan = localPlan({ at: ANCHOR, rings: footprint.rings }, AXIS);
  if (plan) P.prism('base', plan, 0, PLINTH - 0.025);
  ends(P);
  naveSide(P, false);
  naveSide(P, true);
  roofs(P);
  bellTower(P);

  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const [x, y] = project(footprint.at), [a, b] = project(ANCHOR);
  body.position.set(a - x, b - y, 0);
  const model = new THREE.Group();
  model.add(body);
  model.userData.height = CROSS_TOP;
  return model;
}
