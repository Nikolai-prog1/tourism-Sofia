// Джамията „Баня Баши“, кадастрален контур 68134.402.53.2.
// +X е към градината, +Y към входа от северозапад. Залата и ниското крило
// следват контура. Откритият портик продължава на северозапад от него.
import * as THREE from '../../vendor/three/three.module.js';
import { metresFrom } from '../frame.js?v=1337b760';
import { Parts, band, lathe, localPlan, outline } from './kit.js?v=1337b760';

const AXIS = 42.8;
const ANCHOR = [23.3225446, 42.6994991];
export const view = { bearing: 132, pitch: 56, maxZoom: 18.9 };

const palette = {
  mortar: '#b1a08a', stone: '#92816d', stoneLight: '#a9957d', stoneDark: '#7f705e',
  brick: '#a1644c', brickDark: '#92543e', brickLight: '#b7795e',
  limestone: '#d8ccb4', marble: '#e3ded2', reveal: '#aca18e', plaster: '#af8377',
  vault: { color: '#bdab94', side: THREE.BackSide },
  lead: { color: '#808990', metalness: 0.28, roughness: 0.67 },
  seam: { color: '#767f85', metalness: 0.28, roughness: 0.67, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 },
  iron: '#393735', glass: { color: '#292828', roughness: 0.6 }, wood: '#50372c',
  gold: { color: '#ad9050', metalness: 0.3, roughness: 0.58 },
  shaft: '#ae6149', paving: '#9e9283',
};

const TAU = 2 * Math.PI;
const HALL = { west: -7.63, east: 11.06, rear: -9.06, front: 9.55 };
const CENTRE = [(HALL.west + HALL.east) / 2, (HALL.rear + HALL.front) / 2];
const WALL_TOP = 7.30;
const UPPER_TOP = 11.02;
const DOME_RIM = 13.48;
const DOME_RISE = 4.44;
const MINARET_TIP = 29.43;
const FINIAL_HEIGHT = 1.07;

const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]];
const circle = (u, z, r, sides = 16) => Array.from({ length: sides }, (_, i) => {
  const a = i * TAU / sides;
  return [u + r * Math.cos(a), z + r * Math.sin(a)];
});

function octagon(x0, y0, x1, y1, corner) {
  return [[x0 + corner, y0], [x1 - corner, y0], [x1, y0 + corner], [x1, y1 - corner],
    [x1 - corner, y1], [x0 + corner, y1], [x0, y1 - corner], [x0, y0 + corner], [x0 + corner, y0]];
}

// Две кръгови дъги със същата пета и общ връх. Точките вървят отляво надясно.
function ogive(u, spring, width, rise, steps = 20) {
  const half = width / 2;
  const height = Math.max(rise, half * 1.07);
  const centre = (half * half - height * height) / (2 * half);
  const radius = half - centre;
  const sweep = Math.acos(-centre / radius);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const side = 2 * i / steps - 1;
    const a = sweep * (1 - Math.abs(side));
    return [u + Math.sign(side) * (centre + radius * Math.cos(a)), spring + rise / height * radius * Math.sin(a)];
  });
}

function opening(u, z, width, height) {
  const rise = width * 0.58;
  return [[u - width / 2, z], ...ogive(u, z + height - rise, width, rise), [u + width / 2, z]];
}

function trimArch(f, name, inner, outer, o, thickness) {
  f.panel(name, [...inner, ...[...outer].reverse()], o, thickness);
}

function surface(positions, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const brickTile = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const stoneTiles = [
  [[-.50, -.20], [-.40, -.48], [.26, -.50], [.50, -.31], [.43, .30], [.22, .48], [-.32, .42]],
  [[-.49, -.34], [-.18, -.50], [.37, -.42], [.50, -.05], [.36, .44], [-.33, .50], [-.50, .26]],
  [[-.48, -.35], [.24, -.50], [.48, -.29], [.48, .34], [.30, .49], [-.33, .46], [-.50, .11]],
].map((points) => {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))));
  return geometry.rotateX(-Math.PI / 2);
});

function noise(i) {
  const n = Math.sin(i * 83.17 + 14.23) * 43758.5453;
  return n - Math.floor(n);
}

// Прекъсва зида около отвори, включително в най-горния ред на заострената арка.
function brickRuns(length, holes, bottom, top) {
  const gaps = [];
  for (const hole of holes) {
    const hits = [];
    for (let i = 0; i < hole.length; i++) {
      const [x0, z0] = hole[i], [x1, z1] = hole[(i + 1) % hole.length];
      if (z0 >= bottom && z0 <= top) hits.push(x0);
      for (const z of [bottom, top]) {
        if ((z0 < z && z1 > z) || (z1 < z && z0 > z)) hits.push(x0 + (x1 - x0) * (z - z0) / (z1 - z0));
      }
    }
    if (hits.length) gaps.push([Math.min(...hits) - 0.012, Math.max(...hits) + 0.012]);
  }
  gaps.sort((a, b) => a[0] - b[0]);
  let end = 0;
  const runs = [];
  for (const [left, right] of gaps) {
    if (left > end) runs.push([end, left]);
    end = Math.max(end, right);
  }
  if (end < length) runs.push([end, length]);
  return runs;
}

function masonry(f, bottom, top, holes = [], kind = 'mixed') {
  f.panel('mortar', [[0, bottom], [f.length, bottom], [f.length, top], [0, top]], -0.29, 0.29, 0, holes);
  courses(f, bottom, top, holes, kind);
}

function courses(f, bottom, top, holes, kind) {
  const allBrick = kind === 'brick';
  const cycle = allBrick ? [0.103] : [0.295, 0.095, 0.095];
  const seed = Math.round(f.origin[0] * 346 + f.origin[1] * 213);
  for (let z = bottom, row = 0; z < top - 0.025; row++) {
    const height = Math.min(cycle[row % cycle.length], top - z);
    const stone = !allBrick && row % cycle.length === 0;
    for (const [a, b] of brickRuns(f.length, holes, z, z + height)) {
      for (let u = a, i = 0; u < b - 0.028; i++) {
        const n = noise(seed + row * 193 + i * 19 + a);
        const nominal = stone ? 0.41 + 0.39 * n : 0.31 + 0.095 * n;
        const w = Math.min(b - u, nominal * (i === 0 && row % 2 ? 0.59 : 1));
        const name = stone ? (n < 0.27 ? 'stoneDark' : n < 0.69 ? 'stone' : 'stoneLight')
          : (n < 0.19 ? 'brickDark' : n < 0.80 ? 'brick' : 'brickLight');
        if (w > 0.038) {
          const tile = stone ? stoneTiles[i % stoneTiles.length] : brickTile;
          f.shape(name, tile, u + w / 2, 0.012 + n * 0.013, z + height / 2,
            [w - (stone ? 0.018 : 0.012), 1, height - 0.014]);
        }
        u += w;
      }
    }
    z += height;
  }
}

// Перфорирана каменна плоча. Тъмното остъкляване остава назад в отвора.
function lattice(f, points, u, z0, z1, width, round = false) {
  const holes = [];
  const pitch = Math.min(width / 3.9, 0.265);
  const rise = width * 0.58, spring = z1 - rise;
  const c = (width ** 2 / 4 - rise ** 2) / width;
  if (round) {
    const z = (z0 + z1) / 2;
    holes.push(circle(u, z, width * 0.116, 14));
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + i * TAU / 7;
      holes.push(circle(u + width * 0.29 * Math.cos(a), z + width * 0.29 * Math.sin(a), width * 0.106, 12));
    }
  }
  for (let z = z0 + pitch * 0.63, row = 0; !round && z < z1 - pitch * 0.50; z += pitch * 0.89, row++) {
    const radius = pitch * 0.355;
    const rim = z + radius + 0.030;
    const bound = c + Math.sqrt(Math.max(0, (width / 2 - c) ** 2 - Math.max(0, rim - spring) ** 2)) - radius - 0.035;
    for (let x = u - pitch * 3 + (row % 2) * pitch / 2; x <= u + pitch * 3 + 0.001; x += pitch) {
      if (Math.abs(x - u) <= bound) holes.push(circle(x, z, radius, 10));
    }
  }
  f.panel('limestone', points, -0.192, 0.075, 0, holes);
  f.panel('glass', points, -0.285, 0.015);
}

function archedLight(f, u, z, w, h, surround = true) {
  const points = opening(u, z, w, h);
  lattice(f, points, u, z, z + h, w);
  if (surround) {
    const spring = z + h - w * 0.58;
    const inner = ogive(u, spring, w, w * 0.58);
    const outer = ogive(u, spring, w + 0.30, w * 0.58 + 0.18);
    for (let i = 0; i < inner.length - 1; i++) {
      const mix = (a, b, t) => a.map((v, k) => THREE.MathUtils.lerp(v, b[k], t));
      f.panel(i % 4 === 2 ? 'brickDark' : 'brickLight', [
        mix(inner[i], inner[i + 1], 0.05), mix(inner[i], inner[i + 1], 0.95),
        mix(outer[i], outer[i + 1], 0.95), mix(outer[i], outer[i + 1], 0.05),
      ], 0.025, 0.035);
    }
    f.box('limestone', u, 0.05, z - 0.092, w + 0.20, 0.25, 0.09);
  }
  return points;
}

function cornice(f, z, depth = 0.18) {
  band(f, 'reveal', z - 0.18, 0.10, depth * 0.72);
  band(f, 'limestone', z - 0.08, 0.13, depth);
  band(f, 'lead', z + 0.05, 0.055, depth * 1.18);
}

function flashing(P, outer, inner, z, rise) {
  const positions = [], indices = [];
  for (let i = 0; i < outer.length; i++) {
    positions.push(...outer[i], z, ...inner[i], z + rise);
    if (i) {
      const k = 2 * (i - 1);
      indices.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    }
  }
  P.own('lead', surface(positions, indices), new THREE.Matrix4());
}

function onWall(f, openings) {
  return openings.map(([offset, z, w, h]) => archedLight(f, f.length * offset, z, w, h));
}

function hall(P) {
  const { west, east, rear, front } = HALL;
  const base = rect(west, rear, east, front);
  const middle = octagon(west + 0.52, rear + 0.52, east - 0.52, front - 0.52, 1.55);
  const drumBase = octagon(west + 0.37, rear + 0.37, east - 0.37, front - 0.37, 1.54);
  const walls = outline(P, base);
  const back = [[0.35, 1.45, 1.20, 2.67], [0.65, 1.45, 1.20, 2.67]];
  const side = [[0.27, 1.45, 1.16, 2.73], [0.5, 1.45, 1.16, 2.73], [0.73, 1.45, 1.16, 2.73]];
  for (const [i, f] of walls.entries()) {
    if (i === 2) continue;
    masonry(f, 0.22, WALL_TOP, onWall(f, i === 0 ? back : side));
    band(f, 'reveal', 0.12, 0.23, 0.12);
    cornice(f, WALL_TOP);
    // Тухлени разтоварващи арки ниско в цокъла от страната на банята.
    if (i === 1) for (const [offset] of side) {
      const u = offset * f.length;
      trimArch(f, 'brickLight', ogive(u, 0.34, 1.22, 0.78), ogive(u, 0.34, 1.54, 0.94), 0.020, 0.018);
    }
  }
  const lowerEave = octagon(west - 0.20, rear - 0.20, east + 0.20, front + 0.20, 0.10);
  flashing(P, lowerEave, middle, WALL_TOP + 0.085, 0.16);
  for (const f of outline(P, middle)) {
    const openings = f.length > 10 ? onWall(f, [[0.5, 8.00, 0.98, 1.94]]) : [];
    masonry(f, WALL_TOP, UPPER_TOP, openings);
    cornice(f, UPPER_TOP, 0.23);
  }
  for (const x of [west, east]) for (const y of [rear, front]) {
    P.box('iron', x + (x === west ? -0.10 : 0.10), y + (y === rear ? -0.08 : 0.08), 0.26, 0.09, 0.09, WALL_TOP - 0.16);
  }

  const [x, y] = CENTRE;
  const radius = 7.82;
  const phase = -11 * Math.PI / 16;
  const edge = (angle, r = radius) => [x + r * Math.cos(angle), y + r * Math.sin(angle)];
  const drum = Array.from({ length: 17 }, (_, i) => edge(phase + i * TAU / 16));
  const drumSkirt = drumBase.slice(0, -1).flatMap(([x0, y0], i) => {
    const [x1, y1] = drumBase[i + 1];
    return [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2]];
  });
  flashing(P, [...drumSkirt, drumSkirt[0]], drum, UPPER_TOP + 0.085, 0.23);
  for (const [i, f] of outline(P, drum).entries()) {
    const holes = i % 2 === 0 ? onWall(f, [[0.5, 11.34, 0.74, 1.40]]) : [];
    masonry(f, UPPER_TOP, DOME_RIM, holes, 'brick');
    cornice(f, DOME_RIM - 0.13, 0.14);
  }

  // Осем аркови контрафорса, с проход под свода и оловна шапка върху челото.
  for (let i = 0; i < 8; i++) {
    const a = phase + i * TAU / 8;
    const start = edge(a, 7.50), end = edge(a, 9.03);
    const f = P.wall(start, end);
    const u = f.length / 2;
    const arch = ogive(u, UPPER_TOP + 0.76, 1.43, 0.92);
    const voidShape = [...arch, [arch.at(-1)[0], UPPER_TOP], [arch[0][0], UPPER_TOP]];
    f.panel('brick', [...arch, [f.length, DOME_RIM], [0, DOME_RIM]], -0.25, 0.50);
    for (const sign of [-1, 1]) {
      const a = sign < 0 ? 0 : f.length, b = f.length - a;
      courses(f.wall(a, -0.25 * sign, b, -0.25 * sign), UPPER_TOP + 0.81, DOME_RIM, [voidShape], 'brick');
    }
    trimArch(f, 'brickLight', arch, ogive(u, UPPER_TOP + 0.76, 1.60, 1.04), -0.27, 0.54);
    f.box('brickDark', f.length - 0.09, 0, UPPER_TOP, 0.32, 0.57, 1.39);
    f.box('reveal', f.length - 0.12, 0, UPPER_TOP + 0.075, 0.39, 0.65, 0.13);
    f.box('lead', u - 0.16, 0, DOME_RIM - 0.065, f.length + 0.48, 0.73, 0.13);
  }
  const roof = DOME_RIM - 0.03;
  dome(P, x, y, roof, radius + 0.07, DOME_RISE, 52);
  finial(P, x, y, roof + DOME_RISE, 1.55);
}

function roofPoint(a, r, h) {
  return [r * Math.cos(a), r * Math.sin(a), h];
}

// Фалцове по меридианите и снадки на отделните листове върху оловните куполи.
function dome(P, x, y, z, radius, rise, seams) {
  const profile = Array.from({ length: 17 }, (_, i) => {
    const a = i * Math.PI / 32;
    return [Math.cos(a), Math.sin(a)];
  });
  P.dome('lead', x, y, z, radius, rise, profile, seams * 2);
  const positions = [], indices = [];
  const addSeam = (a, b, r0, r1, z0, z1) => {
    const k = positions.length / 3;
    positions.push(...roofPoint(a, r0, z0), ...roofPoint(b, r0, z0), ...roofPoint(a, r1, z1), ...roofPoint(b, r1, z1));
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  };
  for (let i = 0; i < seams; i++) {
    const angle = i * TAU / seams;
    for (let j = 0; j < profile.length - 1; j++) {
      const [r, h] = profile[j], [r1, h1] = profile[j + 1];
      const width = Math.min(0.026, 0.016 / Math.max(0.7, r * radius));
      addSeam(angle - width, angle + width, r * radius + 0.019, r1 * radius + 0.019, h * rise + 0.016, h1 * rise + 0.016);
    }
    for (let j = 3 + i % 2; j < 15; j += 3) {
      const [r, h] = profile[j], [r1, h1] = profile[j + 1];
      const step = TAU / seams / 3;
      for (let k = 0; k < 3; k++) {
        addSeam(angle + k * step, angle + (k + 1) * step, r * radius + 0.023, (r * .96 + r1 * .04) * radius + 0.023,
          h * rise + 0.021, (h * .96 + h1 * .04) * rise + 0.021);
      }
    }
  }
  P.own('seam', surface(positions, indices), new THREE.Matrix4().makeTranslation(x, y, z));
}

function finial(P, x, y, z, scale) {
  const stem = [[0.18, 0], [0.22, 0.04], [0.22, 0.08], [0.14, 0.10], [0.16, 0.22],
    [0.13, 0.29], [0.065, 0.35], [0.050, 0.48], [0.086, 0.52], [0.090, 0.59], [0.042, 0.64],
    [0.039, 0.74], [0.057, 0.79], [0.047, 0.84], [0.022, 0.87]];
  P.own('gold', lathe(stem, 20), new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(scale, scale, scale)));
  const f = P.wall([x, y], [x + 1, y]);
  const crescent = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + Math.PI * i / 16;
    crescent.push([Math.cos(a) * 0.105 * scale, z + scale * (FINIAL_HEIGHT + 0.105 * Math.sin(a))]);
  }
  for (let i = 15; i > 0; i--) {
    const a = Math.PI + Math.PI * i / 16;
    crescent.push([Math.cos(a) * 0.105 * scale, z + scale * (FINIAL_HEIGHT + 0.063 * Math.sin(a))]);
  }
  f.panel('gold', crescent, -0.018, 0.036);
}

function porchColumn(P, x, y, spring) {
  const profile = [[0.42, 0.22], [0.42, 0.32], [0.32, 0.36], [0.35, 0.42], [0.32, 0.49],
    [0.24, 0.54], [0.23, spring - 0.56], [0.26, spring - 0.51], [0.26, spring - 0.44],
    [0.31, spring - 0.27], [0.40, spring - 0.13], [0.44, spring - 0.05], [0.44, spring]];
  P.own('limestone', lathe(profile, 24), new THREE.Matrix4().makeTranslation(x, y, 0));
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const px = x + 0.32 * Math.cos(a), py = y + 0.32 * Math.sin(a);
    const f = P.wall([px, py], [px - Math.sin(a), py + Math.cos(a)]);
    f.panel('reveal', [[-.085, spring - .16], [0, spring - .43], [.085, spring - .16], [0, spring - .25]], 0.028, 0.035);
  }
}

function arcade(f, spaces, spring, top) {
  for (let i = 0; i < spaces; i++) {
    const step = f.length / spaces;
    const u = step * (i + 0.5);
    const width = step - 0.36;
    const rise = Math.min(width * 0.60, top - spring - 0.42);
    const arch = ogive(u, spring, width, rise);
    const outer = ogive(u, spring, width + 0.28, rise + 0.18);
    f.panel('plaster', [[i * step, spring], ...outer, [(i + 1) * step, spring],
      [(i + 1) * step, top], [i * step, top]], -0.45, 0.57);
    trimArch(f, 'limestone', arch, outer, -0.49, 0.66);
    const left = f.point(u - width / 2 - 0.07, -0.22), right = f.point(u + width / 2 + 0.07, -0.22);
    f.parts.rod('iron', [...left, spring - 0.12], [...right, spring - 0.12], 0.047);
  }
  cornice(f, top, 0.26);
}

function portal(f, centre) {
  const door = opening(centre, 0.29, 1.62, 3.06);
  const outside = [[centre - 1.31, 0.25], [centre - 1.31, 4.00], [centre + 1.31, 4.00], [centre + 1.31, 0.25]];
  const arch = opening(centre, 0.27, 2.30, 3.57);
  f.panel('reveal', outside, 0.012, 0.12, 0, [arch]);
  f.panel('limestone', arch, 0.035, 0.22, 0, [door]);
  f.panel('wood', door, -0.22, 0.08);
  f.box('reveal', centre, 0.17, 0.23, 2.62, 0.48, 0.11);
  f.box('reveal', centre, 0.14, 3.20, 1.35, 0.26, 0.32);
  f.box('limestone', centre, 0.29, 3.28, 1.04, 0.08, 0.16);
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    f.box('stoneLight', centre + side * 1.216, 0.134, 0.29 + 0.52 * i, 0.176, 0.022, 0.50);
  }
  for (const offset of [-0.74, -0.43, 0, 0.43, 0.74]) f.box('iron', centre + offset, -0.104, 0.34, 0.033, 0.03, 2.27);
  for (const z of [0.48, 1.16, 2.32]) f.box('wood', centre, -0.08, z, 1.54, 0.07, 0.11);
  for (const side of [-1, 1]) f.sphere('iron', centre + side * 0.13, -0.04, 1.28, 0.042);
  return door;
}

function porch(P) {
  const { west, east, front } = HALL;
  const left = west + 0.20, right = east - 0.45, end = front + 5.18;
  const middle = (left + right) / 2, depth = end - front, w = right - left;
  const top = 6.26, spring = 2.97, floor = 0.23;
  const back = P.wall([east, front], [west, front]), centre = back.length / 2;
  const openings = [-1, 1].map((sign) => archedLight(back, centre + sign * 5.25, 1.55, 1.29, 2.69, false));
  const oculus = circle(centre, 4.71, 0.47, 28);
  lattice(back, oculus, centre, 4.24, 5.18, 0.94, true);
  openings.push(oculus, portal(back, centre));
  for (const side of [-1, 1]) {
    const u = centre + side * 2.36;
    const voidShape = opening(u, 0.82, 0.68, 1.69);
    openings.push(voidShape);
    back.panel('reveal', voidShape, -0.27, 0.045);
    back.panel('limestone', opening(u, 0.75, 0.94, 1.92), 0.015, 0.07, 0, [voidShape]);
    for (const z of [2.05, 2.20, 2.34]) back.box('limestone', u, -0.05, z, (2.50 - z) * 1.16, 0.21, 0.065);
  }
  back.panel('plaster', [[0, floor], [back.length, floor], [back.length, top + 0.15], [0, top + 0.15]], -0.30, 0.30, 0, openings);
  back.panel('mortar', [[0, top + 0.15], [back.length, top + 0.15], [back.length, WALL_TOP], [0, WALL_TOP]], -0.31, 0.31);
  cornice(back, WALL_TOP);

  const face = P.wall([right, end], [left, end]);
  arcade(face, 3, spring, top);
  arcade(P.wall([right, front], [right, end]), 1, spring, top);
  arcade(P.wall([left, end], [left, front]), 1, spring, top);
  for (let i = 0; i <= 3; i++) porchColumn(P, left + w * i / 3, end, spring);
  P.box('paving', middle, (front + end) / 2, -0.15, w + 0.35, depth + 0.38, floor + 0.15);
  P.box('reveal', middle, end + 0.29, -0.12, w + 0.39, 0.49, 0.24);
  P.box('limestone', middle, end + 0.14, 0.09, w + 0.33, 0.36, 0.14);
  for (const offset of [-1.4, -0.70, 0, 0.70, 1.4]) {
    P.box('reveal', middle, (front + end) / 2 + offset, floor, w - 0.15, 0.016, 0.004);
  }

  const roofs = [], span = w / 3;
  const deck = rect(left - 0.26, front - 0.17, right + 0.26, end + 0.24);
  for (let i = 0; i < 3; i++) {
    const x = left + span * (i + 0.5);
    const y = front + depth * 0.50;
    const radius = i === 1 ? 2.48 : 2.30, rise = i === 1 ? 2.04 : 1.77;
    roofs.push(circle(x, y, radius - 0.045, 36));
    P.dome('vault', x, y, top - 0.07, radius - 0.038, rise - 0.09, null, 36);
    dome(P, x, y, top + 0.11, radius, rise, 28);
    finial(P, x, y, top + 0.10 + rise, 0.74);
    const u = face.length * ((i + 0.5) / 3);
    const shoulder = span * 0.74;
    face.box('plaster', u, -0.015, top + 0.07, shoulder, 0.27, 0.24);
    face.box('plaster', u, -0.015, top + 0.30, shoulder * 0.70, 0.27, 0.23);
    face.box('limestone', u, -0.015, top + 0.52, shoulder * 0.72, 0.33, 0.065);
  }
  P.prism('lead', [deck, ...roofs], top + 0.025, 0.10);
}

function annex(P) {
  const x = -12.43, inner = HALL.west + 0.06, from = -8.13, to = 7.47;
  const z = 3.59;
  const base = rect(x, from, inner, to);
  const f = P.wall([x, to], [x, from]);
  const span = f.length / 3;
  const holes = [];
  for (let i = 0; i < 3; i++) {
    const u = span * (i + 0.5);
    const arch = opening(u, 0.28, 3.79, 3.02);
    const oculus = circle(u, 2.51, 0.42, 24), window = opening(u, 0.68, 0.74, 1.18);
    trimArch(f, 'brickLight', ogive(u, 1.09, 3.79, 2.20), ogive(u, 1.09, 4.04, 2.33), 0.014, 0.062);
    f.panel('reveal', arch, -0.12, 0.10, 0, [oculus, window]);
    f.panel('glass', window, -0.26, 0.03);
    for (const offset of [-0.19, 0, 0.19]) f.box('iron', u + offset, -0.16, 0.68, 0.024, 0.042, 0.97);
    lattice(f, oculus, u, 2.09, 2.93, 0.84, true);
    holes.push(arch);
  }
  masonry(f, 0.14, z, holes);
  for (const end of [P.wall([x, from], [inner, from]), P.wall([inner, to], [x, to])]) {
    const u = end.length / 2, oculus = circle(u, 2.30, 0.49, 24);
    masonry(end, 0.14, z, [oculus]);
    lattice(end, oculus, u, 1.81, 2.79, 0.98, true);
  }
  for (const side of outline(P, base)) cornice(side, z, 0.18);
  P.box('lead', (x + inner) / 2, (from + to) / 2, z + 0.02, inner - x + 0.36, to - from + 0.34, 0.17);
  for (let i = 0; i < 3; i++) {
    const y = from + (i + 0.50) * span;
    const width = inner - x - 0.18;
    // Три плоски сводови полета с диагонални ръбове в общото оловно покритие.
    const positions = [], indices = [], steps = 14;
    for (let row = 0; row <= steps; row++) for (let col = 0; col <= steps; col++) {
      const u = 2 * col / steps - 1, v = 2 * row / steps - 1;
      const h = 1.10 * Math.sqrt(1 - Math.max(u * u, v * v));
      const k = positions.length / 3;
      positions.push(x + width * (u + 1) / 2 + 0.1, y + v * (span - 0.12) / 2, z + 0.17 + h);
      if (row && col) indices.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1);
    }
    P.own('lead', surface(positions, indices), new THREE.Matrix4());
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const at = (u) => [x + width * (1 + dx * u) / 2 + 0.1, y + dy * u * (span - 0.12) / 2,
          z + 0.188 + 1.10 * Math.sqrt(1 - u * u)];
        P.rod('seam', at(j / 7), at((j + 1) / 7), 0.019);
      }
    }
  }
}

function minaret(P) {
  const x = -8.79, y = 8.15, sides = 16;
  const balcony = 20.25, corniceZ = 24.55;
  const base = octagon(x - 1.24, y - 1.25, x + 1.24, y + 1.25, 0.34);
  P.prism('stone', [base], 0, 1.25);
  for (const f of outline(P, base)) masonry(f, 0.14, 1.27);
  const turn = (name, profile, count = sides) => {
    P.own(name, lathe(profile, count), new THREE.Matrix4().makeTranslation(x, y, 0));
  };
  turn('stone', [[1.23, 1.18], [1.23, 2.69], [1.17, 2.78], [1.10, 3.39], [0.90, 3.82], [0.84, 4.07]]);
  turn('reveal', [[1.24, 2.67], [1.25, 2.74], [1.19, 2.81], [1.17, 2.86]]);
  turn('reveal', [[1.12, 3.28], [1.15, 3.35], [1.13, 3.43], [1.09, 3.45]]);
  turn('limestone', [[0.88, 3.96], [0.90, 4.02], [0.90, 4.14], [0.84, 4.26]]);
  const shaftR = 0.835;
  const ring = Array.from({ length: sides + 1 }, (_, i) => roofPoint(-Math.PI / 2 + i * TAU / sides, shaftR, 0).slice(0, 2)
    .map((v, axis) => v + [x, y][axis]));
  for (const f of outline(P, ring)) masonry(f, 4.06, balcony - 2.99, [], 'brick');

  // Шерефето: три отстъпващи реда сталактитовидни конзоли и кух парапет.
  const gallery = [[0.84, -3.09], [0.92, -2.94], [0.92, -2.77], [1.02, -2.55],
    [1.02, -2.41], [1.16, -2.06], [1.16, -1.92], [1.30, -1.54],
    [1.30, -1.39], [1.37, -1.30], [1.39, -1.15], [1.38, -0.19], [1.44, -0.14], [1.44, 0],
    [1.24, 0], [1.22, -1.16], [0.74, -1.16]];
  turn('marble', gallery.map(([r, z]) => [r, balcony + z]), 32);
  for (const [row, [radius, drop]] of [[0.99, 2.81], [1.14, 2.34], [1.28, 1.88]].entries()) {
    const z = balcony - drop;
    for (let i = 0; i < sides; i++) {
      const a = (i + row * 0.5) * TAU / sides;
      const px = x + radius * Math.cos(a), py = y + radius * Math.sin(a);
      const f = P.wall([px, py], [px - Math.sin(a), py + Math.cos(a)]);
      f.panel('reveal', [[-.19, z + .37], [-.17, z + .15], [0, z], [.17, z + .15], [.19, z + .37]], -0.07, 0.18);
      f.panel('marble', [[-.13, z + .40], [0, z + .15], [.13, z + .40], [0, z + .37]], 0.09, 0.05);
    }
  }
  for (let i = 0; i < sides; i++) {
    const a = i * TAU / sides;
    P.turned('reveal', x + 1.39 * Math.cos(a), y + 1.39 * Math.sin(a), balcony - 1.15, 0.075, 0.09, 0.99, a);
  }
  turn('shaft', [[0.75, balcony - 1.18], [0.71, corniceZ]]);
  const door = P.wall([x - 0.75, y], [x - 0.75, y - 1]);
  door.arch('wood', 0, balcony - 1.14, 0.44, 1.50, 0.01, 0.018);
  turn('lead', [[0.77, corniceZ - 0.05], [0.76, corniceZ + 0.07], [0.72, corniceZ + 0.15],
    [0.08, MINARET_TIP], [0.045, MINARET_TIP]], 32);
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    P.rod('seam', [x + 0.754 * Math.cos(a), y + 0.754 * Math.sin(a), corniceZ + 0.09],
      [x + 0.079 * Math.cos(a), y + 0.079 * Math.sin(a), MINARET_TIP], 0.014);
  }
  finial(P, x, y, MINARET_TIP, 1);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan({ at: ANCHOR, rings: footprint.rings }, AXIS);
  if (plan) P.prism('paving', plan, -0.04, 0.18);
  hall(P);
  porch(P);
  annex(P);
  minaret(P);
  const shell = P.build({ indexed: true });
  // Релефът на зидарията приема сенки. Плътните стени хвърлят сянката.
  const veneer = new Set(['stone', 'stoneDark', 'stoneLight', 'brick', 'brickLight', 'brickDark', 'seam']
    .map((name) => P.materials[name]));
  for (const mesh of shell.children) {
    if (!veneer.has(mesh.material)) continue;
    mesh.receiveShadow = true;
    mesh.userData.shadowMarked = true;
  }
  shell.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  shell.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const model = new THREE.Group();
  model.add(shell);
  model.userData.height = MINARET_TIP + FINIAL_HEIGHT;
  return model;
}
