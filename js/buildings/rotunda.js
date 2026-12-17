// Ротонда „Св. Георги“ в сегашния ѝ вид. +X към олтара, +Y към северния кораб.
// Мерките са от кадастралния контур №73, плана на храма и снимките на фасадите.
import * as THREE from 'three';
import { metresFrom, toAxis } from '../frame.js?v=6785295';
import { Parts, lathe } from './kit.js?v=6785295';

const AXIS = -17.9;
const ANCHOR = [23.3228038, 42.6969117];
const CENTRE = [4.15, 1.15];
const DRUM = 5.85;
const EAVES = 11.9;
const ROOF_TOP = 14.72;
const HEIGHT = 15.58;
const TAU = 2 * Math.PI;
const palette = {
  mortar: '#978374', brick: '#965d47', warm: '#a3674f', pale: '#ad775c', darkBrick: '#86513e',
  stone: '#827972', wornStone: '#a69a87', reveal: '#61483a',
  tile: '#ae6c4a', darkTile: '#9e5e43', lightTile: '#bb7953',
  flashing: '#626660', canopy: '#42443f', iron: '#39342e',
  shade: '#302622', glass: '#383e3c', lattice: '#c4b8a0',
  timber: '#634535', panel: '#865b3b',
};
const BRICKS = ['brick', 'brick', 'brick', 'warm', 'warm', 'pale', 'darkBrick'];
const OLD_BRICKS = ['brick', 'brick', 'darkBrick', 'pale', 'warm', 'darkBrick'];
const TILES = ['tile', 'tile', 'tile', 'lightTile', 'darkTile'];
const GRILLE_RING = new THREE.TorusGeometry(1, 0.16, 5, 12).rotateX(Math.PI / 2);
function noise(seed) {
  const hash = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  return ((Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 12) & 1023) / 1024;
}
const choose = (list, seed) => list[Math.floor(noise(seed) * list.length)];
export const view = { bearing: 320, pitch: 38, maxZoom: 19.25 };

function line([x, y], [ex, ey]) {
  const length = Math.hypot(ex - x, ey - y), dx = (ex - x) / length, dy = (ey - y) / length;
  return { length, point: (u, z, offset = 0) => [x + dx * u + dy * offset, y + dy * u - dx * offset, z] };
}

function arc([x, y], radius, start, end) {
  return { length: radius * (end - start), curved: true, point(u, z, offset = 0) {
    const a = start + u / radius;
    return [x + (radius + offset) * Math.cos(a), y + (radius + offset) * Math.sin(a), z];
  } };
}

// Видимите лица на тухлите, фугите, клинците и керемидите се събират по материал.
function surfaces(P) {
  const batches = new Map();
  return {
    face(material, a, b, c, d) {
      if (!batches.has(material)) batches.set(material, { vertices: [], indices: [] });
      const { vertices, indices } = batches.get(material);
      const first = vertices.length / 3;
      vertices.push(...a, ...b, ...c);
      indices.push(first, first + 1, first + 2);
      if (d) {
        vertices.push(...d);
        indices.push(first, first + 2, first + 3);
      }
    },
    build() {
      for (const [material, { vertices, indices }] of batches) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        P.own(material, geometry, new THREE.Matrix4());
      }
    },
  };
}

function band(Q, material, wall, a, b, za, zb, offset = 0) {
  if (b <= a || zb <= za) return;
  Q.face(material, wall.point(a, za, offset), wall.point(b, za, offset),
    wall.point(b, zb, offset), wall.point(a, zb, offset));
}

// Полукръглата горна част и правите страници имат общ отвор през тухлите и фугите.
function openingWidth({ z, h, r }, bottom, top) {
  if (top <= z || bottom >= z + h) return 0;
  const rise = Math.max(0, bottom - (z + h - r));
  return Math.sqrt(Math.max(0, r * r - rise * rise));
}

function masonry(Q, wall, { base = 0, top, openings = [], old = false, offset = 0, reverse = false }) {
  const height = 0.106;
  const maxHeight = typeof top === 'number' ? top : Math.max(...top.map(([, z]) => z));
  const courses = Math.ceil((maxHeight - base) / height);
  const overlap = wall.curved ? 0.003 : 0;
  const roof = typeof top === 'number' ? () => top : (u) => {
    const i = top.findIndex(([end]) => end >= u);
    if (i <= 0) return top[i < 0 ? top.length - 1 : 0][1];
    const [a, za] = top[i - 1], [b, zb] = top[i];
    return THREE.MathUtils.lerp(za, zb, (u - a) / (b - a));
  };
  const face = reverse ? { point: (u, z, d) => wall.point(wall.length - u, z, offset - d) } :
    { point: (u, z, d) => wall.point(u, z, offset + d) };
  for (let row = 0; row < courses; row++) {
    const z = base + row * height;
    const gaps = openings.map((o) => [o.u, openingWidth(o, z, z + height)]).filter(([, r]) => r > 0);
    const brickLength = old && row < 7 ? 0.64 : 0.51;
    for (let column = 0, start = row % 2 ? -brickLength / 2 : 0; start < wall.length; column++, start += brickLength) {
      const seed = row * 73 + column * 17;
      const left = Math.max(0, start), right = Math.min(wall.length, start + brickLength);
      const cap = Math.min(z + height, roof(reverse ? wall.length - (left + right) / 2 : (left + right) / 2));
      if (cap <= z) continue;
      let a = left;
      const block = (b) => {
        if (b <= a) return;
        const joint = 0.005 + 0.006 * noise(seed);
        const stone = old && base === 0 && row < 8 && row % 4 < 3;
        const material = stone ? (noise(seed) > 0.27 ? 'stone' : 'wornStone') :
          choose(old ? OLD_BRICKS : BRICKS, seed);
        const depth = 0.012 + 0.017 * noise(seed + 13);
        // Разминаването на тухлите по дъгата не трябва да оставя процеп между редовете.
        band(Q, 'mortar', face, a, b, Math.max(base, z - overlap), Math.min(maxHeight, cap + overlap), row % 2 * overlap / 3);
        band(Q, material, face, a + joint, b - joint, z + joint, cap - joint, depth);
        if (b - a > 2 * joint && cap - z > 2 * joint) {
          Q.face(material, face.point(a + joint, cap - joint, 0), face.point(a + joint, cap - joint, depth),
            face.point(b - joint, cap - joint, depth), face.point(b - joint, cap - joint, 0));
        }
      };
      for (const [u, radius] of gaps) {
        if (u + radius <= a || u - radius >= right) continue;
        block(u - radius);
        a = u + radius;
      }
      block(right);
    }
  }
}

function frame(Q, wall, { u, z, h, r }, width, depth = 0.28) {
  const spring = z + h - r;
  const p = (a, radius, o) => wall.point(u + Math.cos(a) * radius, spring + Math.sin(a) * radius, o);
  const count = Math.ceil(Math.PI * (r + width) / 0.115);
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI / count, b = (i + 1) * Math.PI / count;
    Q.face(choose(BRICKS, i), p(b - 0.005, r, 0.057), p(a + 0.005, r, 0.057),
      p(a + 0.005, r + width * (1 + 0.09 * noise(i)), 0.057),
      p(b - 0.005, r + width * (1 + 0.09 * noise(i + 1)), 0.057));
    Q.face('reveal', p(a, r, 0.055), p(b, r, 0.055), p(b, r, -depth), p(a, r, -depth));
  }
  for (const side of [-1, 1]) {
    const edge = u + side * r;
    const a = side > 0 ? depth * -1 : 0.055;
    const b = side > 0 ? 0.055 : depth * -1;
    Q.face('reveal', wall.point(edge, z, a), wall.point(edge, z, b),
      wall.point(edge, spring, b), wall.point(edge, spring, a));
  }
}

function fillArch(Q, wall, { u, z, h, r }, material, offset) {
  const spring = z + h - r;
  for (let i = 0; i < 12; i++) {
    const a = -r + i * r / 6, b = a + r / 6;
    Q.face(material, wall.point(u + a, z, offset), wall.point(u + b, z, offset),
      wall.point(u + b, spring + Math.sqrt(Math.max(0, r * r - b * b)), offset),
      wall.point(u + a, spring + Math.sqrt(Math.max(0, r * r - a * a)), offset));
  }
}

function window(P, Q, wall, opening, grille) {
  const { u, z, h, r } = opening;
  frame(Q, wall, opening, grille ? 0.27 : 0.21, 0.4);
  fillArch(Q, wall, { u, z: z - 0.07, h: h + 0.14, r: r + 0.06 }, 'shade', -0.42);
  fillArch(Q, wall, opening, 'glass', -0.39);
  const a = u - r - 0.04, b = u + r + 0.04;
  band(Q, 'wornStone', wall, a, b, z - 0.07, z, 0.09);
  Q.face('wornStone', wall.point(a, z, -0.41), wall.point(a, z, 0.09),
    wall.point(b, z, 0.09), wall.point(b, z, -0.41));
  if (grille) {
    // Светлата решетка следва кръглите отвори, които се виждат по олтара и двете ниши.
    P.rod('lattice', wall.point(u - r, z + 0.035, -0.14), wall.point(u + r, z + 0.035, -0.14), 0.035);
    for (let v = z + 0.27; v < z + h - 0.22; v += 0.30) {
      const reach = openingWidth(opening, v, v + 0.01) - 0.06;
      for (const side of [-1, 1]) {
        const center = u + side * Math.min(r * 0.45, reach * 0.52);
        const radius = Math.min(r * 0.49, reach * 0.52, 0.15);
        const tangent = P.wall(wall.point(center, 0, -0.13), wall.point(center + 0.01, 0, -0.13));
        tangent.shape('lattice', GRILLE_RING, 0, 0, v, radius);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      P.rod('iron', wall.point(u + side * r * 0.35, z, -0.25),
        wall.point(u + side * r * 0.35, z + h - 0.11, -0.25), 0.019);
    }
  }
}

function naveAndAltar(P, Q) {
  const level = 7.72;
  const southBay = arc([10.95, -3.76], 2.45, -1.60, 0.75);
  const northBay = arc([11.14, 5.97], 2.46, -0.73, 1.61);
  const southTip = southBay.point(0, 0), northTip = northBay.point(northBay.length, 0);
  const altarSouth = [18.12, -1.77], altarNorth = [17.96, 4.43];
  const outline = [[-4.85, -5.95], southTip, southBay.point(southBay.length, 0), altarSouth, altarNorth,
    northBay.point(0, 0), northTip, [-4.75, 8.42]];
  const walls = [line(outline[0], outline[1]), southBay, line(outline[2], outline[3]),
    line(altarSouth, altarNorth), line(outline[4], outline[5]), northBay, line(outline[6], outline[7]),
    line(outline[7], outline[0])];
  const archAt = (wall, z, h, r, share = 0.5) => ({ u: wall.length * share, z, h, r });
  const openings = new Map([
    [0, [archAt(walls[0], 0.23, 3.13, 0.92, 0.42)]],
    [1, [archAt(southBay, 3.06, 2.84, 0.44, 0.61)]],
    [3, [archAt(walls[3], 4.49, 1.91, 0.52)]],
    [5, [archAt(northBay, 3.06, 2.84, 0.44, 0.39)]],
    [6, [archAt(walls[6], 0.23, 3.13, 0.91, 0.58)]],
    [7, [archAt(walls[7], 0, 3.23, 0.96), archAt(walls[7], 4.28, 1.62, 0.42, 0.51)]],
  ]);
  walls.forEach((wall, i) => {
    const openingsHere = openings.get(i) ?? [];
    masonry(Q, wall, { top: i >= 2 && i <= 4 ? level + 0.36 : level, openings: openingsHere });
    for (const o of openingsHere) {
      if (o.z >= 3) window(P, Q, wall, o, i !== 7);
      else {
        frame(Q, wall, o, 0.34, 0.58);
        fillArch(Q, wall, o, i === 7 ? 'timber' : 'shade', -0.56);
        if (i === 7) for (const s of [-1, 1]) for (const z of [0.46, 1.25, 2.02]) {
          band(Q, 'panel', wall, o.u + s * 0.47 - 0.31, o.u + s * 0.47 + 0.31, z, z + 0.49, -0.54);
        }
      }
    }
  });
  // Зазидана арка под източния прозорец и нисък отдушник при основата.
  for (const [z, h, r] of [[2.24, 1.18, 0.91], [0.12, 0.54, 0.38]]) {
    frame(Q, walls[3], { u: walls[3].length / 2, z, h, r }, 0.34);
  }
  const trace = (wall) => Array.from({ length: 19 }, (_, i) => wall.point(i * wall.length / 18, 0).slice(0, 2));
  const lowerRoof = [outline[0], ...trace(southBay), ...trace(northBay), outline[7]];
  P.prism('flashing', [lowerRoof], level - 0.02, 0.14);
  const altarRoof = [[10.8, -1.93], [18.29, -1.97], [18.13, 4.62], [10.8, 4.61]];
  P.prism('wornStone', [altarRoof], level + 0.31, 0.12);
  P.prism('flashing', [altarRoof], level + 0.43, 0.048);
}

function drumAndRoof(P, Q) {
  const cylinder = arc(CENTRE, DRUM, -Math.PI / 8, TAU - Math.PI / 8);
  const openings = Array.from({ length: 8 }, (_, i) => ({
    u: (i + 0.5) * cylinder.length / 8, z: 8.38 + (i % 2) * 0.07, h: 1.88, r: 0.39,
  }));
  masonry(Q, cylinder, { base: 7.76, top: EAVES, openings, old: true });
  openings.forEach((o) => window(P, Q, cylinder, o, false));
  const [x, y] = CENTRE;
  const profile = (material, points, count) => P.own(material, lathe(points, count), new THREE.Matrix4().makeTranslation(x, y, 0));
  profile('darkBrick', [[DRUM, EAVES - 0.19], [6.00, EAVES - 0.12], [6.08, EAVES]], 128);
  const rise = ROOF_TOP - EAVES;
  const roofZ = (r) => EAVES + rise * (1 - (r / 6.08) ** 0.86);
  const roofPoint = (r, a, offset = 0) => [x + r * Math.cos(a), y + r * Math.sin(a), roofZ(r) + offset];
  profile('darkTile', Array.from({ length: 24 }, (_, i) => {
    const r = 6.08 - i * 6.079 / 23;
    return [r, roofZ(r) - 0.035];
  }), 128);
  for (let row = 0; row < 22; row++) {
    const outer = 6.08 - row * 0.27, inner = outer - 0.30;
    const count = Math.round(outer * TAU / 0.23);
    for (let i = 0; i < count; i++) {
      const start = (i + (row % 2) * 0.36) * TAU / count;
      const end = start + TAU / count;
      const seed = row * 191 + i * 13;
      const height = 0.042 + 0.016 * noise(seed);
      const profile = [[0, 0.005], [0.25, 0.02], [0.58, height], [0.82, 0.034], [1, 0.005]];
      for (let j = 1; j < profile.length; j++) {
        const [a, za] = profile[j - 1], [b, zb] = profile[j];
        const ta = THREE.MathUtils.lerp(start, end, a), tb = THREE.MathUtils.lerp(start, end, b);
        Q.face(choose(TILES, seed), roofPoint(outer, ta, za), roofPoint(outer, tb, zb),
          roofPoint(inner, tb, zb * 0.65), roofPoint(inner, ta, za * 0.65));
      }
    }
  }
  profile('tile', [[0.38, ROOF_TOP - 0.27], [0.29, ROOF_TOP - 0.18], [0.13, ROOF_TOP - 0.04], [0.05, ROOF_TOP]], 24);
  P.column('iron', x, y, ROOF_TOP - 0.04, 0.034, HEIGHT - ROOF_TOP + 0.04);
  P.rod('iron', [x, y - 0.37, 15.32], [x, y + 0.37, 15.32], 0.027);
}

function ruin(Q, path, width, heights) {
  const profile = heights.map(([fraction, z]) => [fraction * path.length, z]);
  masonry(Q, path, { top: profile, old: true });
  masonry(Q, path, { top: profile, old: true, offset: -width, reverse: true });
  for (let i = 1; i < profile.length; i++) {
    const [a, za] = profile[i - 1], [b, zb] = profile[i];
    const count = Math.ceil((b - a) / 0.30);
    for (let j = 0; j < count; j++) {
      const f = j / count, g = (j + 1) / count;
      const u = THREE.MathUtils.lerp(a, b, f), v = THREE.MathUtils.lerp(a, b, g);
      const h0 = THREE.MathUtils.lerp(za, zb, f), h1 = THREE.MathUtils.lerp(za, zb, g);
      const seed = i * 31 + j;
      const material = choose(['wornStone', 'mortar', 'stone', 'brick'], seed);
      const mid = (h0 + h1) / 2 + noise(seed) * 0.10;
      const peak = path.point((u + v) / 2, mid, -width * 0.46);
      const edgeA = path.point(u, h0), edgeB = path.point(v, h1);
      const backA = path.point(u, h0, -width), backB = path.point(v, h1, -width);
      Q.face(material, edgeA, edgeB, peak);
      Q.face('mortar', backB, backA, peak);
      Q.face(material, edgeB, backB, peak);
      Q.face('stone', backA, edgeA, peak);
    }
  }
  for (const [u, z] of [profile[0], profile.at(-1)]) {
    const front = path.point(u, 0), back = path.point(u, 0, -width);
    const end = u > 0 ? line(front, back) : line(back, front);
    masonry(Q, end, { top: z, old: true });
  }
}

function westPorch(P, Q) {
  const front = line([-6.51, 4.77], [-6.51, -2.42]);
  const arches = [{ u: 2.24, z: 0.44, h: 2.98, r: 0.88 }, { u: 4.83, z: 0.44, h: 2.97, r: 0.88 }];
  masonry(Q, front, { base: 0.44, top: 4.03, openings: arches, old: true });
  for (const o of arches) {
    frame(Q, front, o, 0.42, 0.84);
    fillArch(Q, front, o, 'shade', -1.56);
  }
  for (const [a, b] of [[[-6.51, -2.42], [-4.84, -2.42]], [[-4.77, 4.77], [-6.51, 4.77]]]) {
    masonry(Q, line(a, b), { base: 0.44, top: 4.02, old: true });
  }
  const flashing = (u, back, rise = 0) => front.point(u, back ? 4.58 + rise : 4.04 + rise, back ? -1.67 : 0.05);
  Q.face('flashing', flashing(0, false), flashing(front.length, false),
    flashing(front.length, true), flashing(0, true));
  for (let u = 0.20; u < front.length; u += 0.63) P.rod('flashing', flashing(u, false, 0.018), flashing(u, true, 0.018), 0.018);
  P.box('timber', -6.55, 1.24, 2.28, 0.058, 0.44, 0.58);
  P.box('panel', -6.59, 1.24, 2.68, 0.025, 0.033, 0.11);
  P.box('panel', -6.59, 1.24, 2.75, 0.025, 0.081, 0.028);
  // Дребни каменни плочи в преддверието, между съхранените зидове.
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 14; col++) {
      const seed = row * 43 + col;
      const x = -13.49 + row * 0.46;
      const y = -2.05 + col * 0.48 + (row % 2) * 0.12;
      P.turned(choose(['stone', 'wornStone', 'mortar'], seed), x, y, 0, 0.43, 0.45,
        0.043 + noise(seed) * 0.032, (noise(seed + 61) - 0.5) * 0.08);
    }
  }
  for (let i = 0; i < 4; i++) P.box('stone', -7.87 + i * 0.37, 1.15, 0, 0.43, 5.54, 0.11 * (i + 1));
  P.box('stone', -5.67, 1.17, 0, 1.69, 7.24, 0.44);
}

function ruinsAndCanopy(P, Q) {
  const low = [[0, 1.25], [0.18, 1.36], [0.56, 1.23], [0.81, 1.37], [1, 1.32]];
  // Страничните открити кораби с полукръгли източни апсиди.
  for (const side of [-1, 1]) {
    const y = side < 0 ? -8.23 : 10.72;
    const edge = side < 0 ? -12.02 : 14.59;
    const outer = side < 0 ? line([-4.4, edge], [10.45, edge]) : line([10.45, edge], [-4.2, edge]);
    ruin(Q, outer, 0.98, low);
    const apse = arc([9.19, y], 3.40, -1.25, 1.25);
    const shape = [[0, 1.42], [0.26, 1.55], [0.48, 1.66], [0.68, 2.78], [0.82, 3.22], [1, 4.04]];
    ruin(Q, apse, 1.02, side < 0 ? shape : shape.map(([u, z], i) => [u, shape[shape.length - 1 - i][1]]));
    const back = side < 0 ? line([-4.8, -6.05], [-4.4, edge]) : line([-4.2, edge], [-4.73, 8.40]);
    ruin(Q, back, 0.99, [[0, 2.09], [0.38, 2.62], [0.66, 2.24], [1, 1.37]]);
  }
  const vestibule = [
    [[-4.82, -4.74], [-6.91, -4.69], [-6.91, -7.55], [-12.11, -7.54], [-12.11, -4.62], [-14.45, -4.62]],
    [[-5.01, 7.11], [-6.71, 7.11], [-6.68, 9.79], [-11.79, 9.87], [-11.79, 7.04], [-15.03, 6.92]],
  ];
  for (const path of vestibule) {
    path.slice(1).forEach((b, i) => {
      const south = path === vestibule[0];
      const wall = south ? line(b, path[i]) : line(path[i], b);
      const height = [3.51, 2.65, 1.56, 1.31, 1.27, 1.22];
      const a = height[i], end = height[i + 1];
      ruin(Q, wall, 0.76, [[0, south ? end : a], [0.5, (a + end) / 2 + 0.11], [1, south ? a : end]]);
    });
  }
  for (const [a, b] of [[[-14.45, -4.62], [-14.45, -1.35]], [[-15.03, 3.66], [-15.03, 6.92]]]) {
    ruin(Q, line(b, a), 1.03, low);
  }
  P.box('wornStone', -14.15, 1.1, 0, 1.43, 4.93, 0.14);
  P.box('stone', -13.46, 1.1, 0.14, 0.60, 4.46, 0.13);
  westPorch(P, Q);

  // Тънък съвременен навес, отворен към руините.
  const roof = [[-8.73, -7.2], [6.33, -7.2], [6.33, 9.32], [-8.73, 9.32]];
  P.prism('canopy', [roof.slice(0, 2).concat([[6.33, -5.96], [-4.79, -5.96], [-4.79, 8.42], [6.33, 8.42]],
    roof.slice(2))], 6.46, 0.17);
  for (const [x, y, z] of [[-8.26, -6.84, 1.61], [-8.26, 8.96, 1.62],
    [-4.85, -6.84, 2.1], [-4.85, 8.96, 2.27], [4.42, -6.84, 0.13], [4.42, 8.96, 0.13]]) {
    P.box('iron', x, y, z, 0.13, 0.14, 6.47 - z);
  }
  for (const y of [-6.98, 9.09]) P.box('iron', -1.27, y, 6.33, 14.68, 0.14, 0.14);
}

export function build(footprint) {
  const P = new Parts(palette), Q = surfaces(P);
  naveAndAltar(P, Q);
  drumAndRoof(P, Q);
  ruinsAndCanopy(P, Q);
  Q.build();
  const shell = P.build({ indexed: true });
  const [x, y] = toAxis(metresFrom(footprint.at)(ANCHOR), AXIS);
  shell.position.set(x, y, 0);
  const group = new THREE.Group();
  group.rotation.z = THREE.MathUtils.degToRad(AXIS);
  group.add(shell);
  group.userData.height = HEIGHT;
  return group;
}
