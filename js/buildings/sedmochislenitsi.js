// „Св. Седмочисленици“: ос от кадастралния контур, +x към олтара, +z нагоре.
// Метрите са от представителната точка в кадастралния атлас.
import * as THREE from 'three';
import { Parts, band, lathe, localPlan, outline, spread } from './kit.js?v=6785295';
import { arcBand, archPoints, cross, ring, turn } from './nevsky-domes.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';
import { colors, height as mosaicHeight, pixels, width as mosaicWidth } from './sedmochislenitsi-mosaic.js?v=6785295';

const AXIS = -44.1;
const ANCHOR = [23.3275998, 42.6899305];
const TAU = 2 * Math.PI;
const DOME_TOP = 22;
const TOWER_TOP = 21.83;
const CROSS_SCALE = 0.63;
const DOME_CROSS_SCALE = 0.72;
export const view = { bearing: 94, pitch: 60, maxZoom: 19.1 };

const palette = {
  mortar: '#8b7666',
  stone: '#ad9677',
  pale: '#b8a489',
  brick: '#a17259',
  brickDark: '#895f4e',
  limestone: '#d8ccb4',
  shadowStone: '#ada18b',
  granite: '#68635b',
  lead: { color: '#8c9497', metalness: 0.18, roughness: 0.56 },
  seam: { color: '#778186', metalness: 0.20, roughness: 0.63 },
  glass: { color: '#282e32', roughness: 0.31 },
  iron: '#393835',
  wood: '#50372c',
  dark: '#28241f',
  bronze: { color: '#9e8051', metalness: 0.52, roughness: 0.47 },
};

const column = lathe([
  [0, 0], [1.32, 0], [1.32, 0.045], [1.10, 0.065], [1.10, 0.1],
  [0.93, 0.12], [0.82, 0.82], [0.97, 0.85], [0.97, 0.89],
  [1.23, 0.93], [1.32, 0.965], [1.32, 1], [0, 1],
], 12);
const bell = lathe([[0, 0], [1, 0], [1, 0.07], [0.78, 0.17], [0.57, 0.52],
  [0.51, 0.82], [0.34, 0.92], [0.13, 1], [0, 1]], 16);
const facing = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const hemispherical = Array.from({ length: 19 }, (_, i) => {
  const a = i * Math.PI / 36;
  return [Math.cos(a), Math.sin(a)];
});
const shallow = hemispherical.map(([, z]) => [Math.sqrt(1 - (0.32 + z * 0.68) ** 2) / Math.sqrt(1 - 0.32 ** 2), z]);
let mosaicMaterial;

function iconMaterial() {
  if (mosaicMaterial) return mosaicMaterial;
  const palette = atob(colors);
  const indices = atob(pixels);
  const rgba = new Uint8Array(4 * indices.length);
  for (let i = 0; i < indices.length; i++) {
    const color = 3 * indices.charCodeAt(i);
    rgba.set([palette.charCodeAt(color), palette.charCodeAt(color + 1), palette.charCodeAt(color + 2), 255], 4 * i);
  }
  const map = new THREE.DataTexture(rgba, mosaicWidth, mosaicHeight);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  mosaicMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.78 });
  return mosaicMaterial;
}

function rectangle(x0, x1, y0, y1) {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
}

function polygon(x, y, radius, sides, phase = 0) {
  const points = Array.from({ length: sides }, (_, i) => {
    const a = phase + TAU * i / sides;
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
  });
  return [...points, points[0]];
}

// Редовете спират пред отворите. Едрите квадри и по-тънките тухли имат разместени фуги.
function masonry(f, z0, z1, openings = [], edges = () => [0, f.length]) {
  const course = 0.16;
  for (let row = Math.ceil(z0 / course); row * course + 0.019 < z1; row++) {
    const z = row * course + 0.014;
    const [left, right] = edges(z);
    const brick = row % 4 >= 2;
    const step = brick ? 0.43 : 0.72;
    const blocked = openings.flatMap(({ u, sill, w, h }) => {
      if (z + course < sill || z > sill + h) return [];
      const r = w / 2;
      const rise = Math.max(0, z - (sill + h - r));
      const half = Math.sqrt(Math.max(0, r * r - rise * rise)) + 0.025;
      return [[u - half, u + half]];
    });
    for (let i = 0, u = left - (row % 2) * step / 2; u < right; i++, u += step) {
      let spans = [[Math.max(left, u + 0.011), Math.min(right, u + step - 0.011)]];
      for (const [a, b] of blocked) {
        spans = spans.flatMap(([l, r]) => [[l, Math.min(a, r)], [Math.max(b, l), r]]);
      }
      const varied = (i * 13 + row * 7) % 17 < 5;
      const material = brick ? (varied ? 'brickDark' : 'brick') : (varied ? 'pale' : 'stone');
      for (const [l, r] of spans) {
        if (r - l <= 0.038) continue;
        const height = Math.min(course - 0.026, z1 - z);
        f.shape(material, facing, (l + r) / 2, 0.012, z + height / 2, [r - l, 1, height]);
      }
    }
  }
}

function cornice(f, z, projection = 0.28) {
  band(f, 'shadowStone', z - 0.34, 0.09, projection * 0.54);
  band(f, 'stone', z - 0.25, 0.16, projection * 0.76);
  band(f, 'limestone', z - 0.10, 0.10, projection);
  band(f, 'seam', z, 0.075, projection + 0.06);
}

function dentils(f, z) {
  for (const u of spread(0.13, f.length - 0.13, Math.round(f.length / 0.27))) {
    f.box('brickDark', u, 0.073, z, 0.13, 0.15, 0.10);
    f.box('brick', u, 0.09, z + 0.09, 0.21, 0.18, 0.095);
  }
}

function strip(f, material, a, b, o, thickness) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const turn = new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx));
  f.parts.add(material, facing, f.matrix((a[0] + b[0]) / 2, o, (a[1] + b[1]) / 2)
    .multiply(turn).scale(new THREE.Vector3(Math.hypot(dx, dz) + thickness, 1, thickness * 2)));
}

function frieze(f, z) {
  const cells = Math.round(f.length / 0.39);
  const step = f.length / cells;
  const bottom = z - 0.50, top = z - 0.28;
  band(f, 'shadowStone', bottom - 0.029, 0.24, 0.145);
  for (let i = 0; i < cells; i++) {
    const a = i * step + 0.02, b = a + step - 0.04, m = (a + b) / 2;
    for (const end of [a, b]) {
      strip(f, 'limestone', [end, bottom], [m, top], 0.15, 0.015);
      strip(f, 'limestone', [end, top], [m, bottom], 0.15, 0.012);
    }
  }
}

const light = (u, sill, w, h) => ({ u, sill, w, h });

function glazed(f, { u, sill, w, h }, ornate = true) {
  const r = w / 2, spring = sill + h - r;
  f.arch('glass', u, sill, w, h, -0.29, 0.04);
  f.archFrame('shadowStone', u, sill, w, h, 0.095, -0.26, 0.28);
  f.archFrame('limestone', u, sill, w + 0.17, h + 0.10, 0.118, 0.026, 0.09);
  f.box('limestone', u, 0.07, sill - 0.15, w + 0.42, 0.35, 0.13);
  f.box('iron', u, -0.22, sill, 0.04, 0.035, h - 0.08);
  if (!ornate) return;
  const count = Math.max(2, Math.floor((spring - sill) / 0.34));
  const step = (spring - sill) / count;
  for (let i = 0; i < count; i++) {
    const z = sill + i * step;
    for (const side of [-1, 1]) {
      strip(f, 'iron', [u, z], [u + side * r * 0.9, z + step / 2], -0.21, 0.019);
      strip(f, 'iron', [u + side * r * 0.9, z + step / 2], [u, z + step], -0.21, 0.019);
    }
  }
  for (const dx of [-r * 0.49, r * 0.49]) {
    f.box('iron', u + dx, -0.23, sill, 0.025, 0.035, h - r * 0.2);
  }
}

function facade(f, z0, z1, openings = []) {
  const panel = [[0, z0], [f.length, z0], [f.length, z1], [0, z1]];
  f.panel('mortar', panel, -0.34, 0.34, 0,
    openings.map(({ u, sill, w, h }) => archPoints(u, sill, w, h).reverse()));
  masonry(f, z0, z1, openings);
}

// Ламаринен свод с фалцове по дъгата и по двата надлъжни ръба.
function vault(f, u, spring, radius, back, front, rise = radius) {
  const steps = 28;
  const indices = [];
  for (let i = 0; i < steps; i++) {
    const k = 2 * i;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  function sheet(width, offset) {
    const positions = [];
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * i / steps;
      const x = (radius + offset) * Math.cos(a);
      const z = (rise + offset) * Math.sin(a);
      positions.push(x, 0, z, x, width, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  f.parts.own('lead', sheet(front - back, 0), f.matrix(u, back, spring));
  const seam = sheet(0.040, 0.025);
  f.parts.own('seam', seam, f.matrix(u, back - 0.02, spring));
  for (const o of spread(back, front, Math.max(2, Math.ceil((front - back) / 0.7) + 1)).slice(1)) {
    f.parts.add('seam', seam, f.matrix(u, o - 0.02, spring));
  }
  for (const side of [-1, 1]) {
    const a = u + side * radius;
    f.parts.rod('seam', [...f.point(a, back), spring], [...f.point(a, front), spring], 0.045);
  }
}

// Фалцовете върху обшивката са тесни извити ленти, положени по меридианите на купола.
function leadedDome(P, x, y, z, radius, rise, ribs, { from = 0, span = TAU, stretch = 1, profile = hemispherical } = {}) {
  const matrix = new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(1, stretch, 1));
  const section = profile.map(([r, h]) => [r * radius, h * rise]);
  P.own('lead', turn(section, from, span, Math.max(24, Math.round(64 * span / TAU))), matrix);

  const positions = [], indices = [];
  const full = span === TAU;
  const count = full ? ribs : Math.round(ribs * span / TAU) + 1;
  for (let i = 0; i < count; i++) {
    const angle = from + span * i / (full ? count : count - 1);
    const offset = positions.length / 3;
    for (const [j, [r, h]] of section.entries()) {
      const wing = Math.min(0.08, 0.032 / Math.max(r, 0.01));
      for (const a of [angle - wing, angle + wing]) {
        positions.push((r + 0.018) * Math.cos(a), (r + 0.018) * Math.sin(a), h + 0.025);
      }
      if (j === 0) continue;
      const k = offset + 2 * (j - 1);
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  P.own('seam', g, matrix);
}

function archivolt(f, u, spring, r) {
  arcBand(f, 'shadowStone', u, spring, r, r + 0.18, 0.02, 0.24);
  arcBand(f, 'limestone', u, spring, r + 0.17, r + 0.30, 0.03, 0.34);
  arcBand(f, 'limestone', u, spring, r + 0.34, r + 0.43, 0.02, 0.22);
}

function portalArch(f, u, spring, r, width) {
  arcBand(f, 'shadowStone', u, spring, r, r + width * 0.29, 0.02, 0.25, 0, Math.PI, 24);
  arcBand(f, 'limestone', u, spring, r + width * 0.12, r + width * 0.79, 0.04, 0.31, 0, Math.PI, 24);
  arcBand(f, 'limestone', u, spring, r + width * 0.26, r + width * 0.36, 0.32, 0.16, 0, Math.PI, 24);
  arcBand(f, 'shadowStone', u, spring, r + width * 0.79, r + width, 0.03, 0.20, 0, Math.PI, 24);
}
function archedCrown(f, u, spring, radius, back) {
  f.arch('mortar', u, spring - 0.12, radius * 2, radius + 0.12, -0.32, 0.32);
  masonry(f, spring, spring + radius, [], (z) => {
    const width = Math.sqrt(Math.max(0, (radius - 0.04) ** 2 - (z + 0.12 - spring) ** 2));
    return [u - width, u + width];
  });
  archivolt(f, u, spring, radius - 0.43);
  vault(f, u, spring, radius + 0.04, back, 0.36);
}

function tripleLight(u, z, w, h) {
  return [-1, 0, 1].map((i) => light(u + i * w * 1.15, z, w, h - Math.abs(i) * 0.63));
}

function door(f, u, sill, w, h) {
  f.arch('dark', u, sill, w, h, -0.28, 0.09);
  const spring = sill + h - w / 2;
  for (const side of [-1, 1]) {
    const centre = u + side * w / 4;
    f.box('wood', centre, -0.20, sill, w / 2 - 0.045, 0.19, spring - sill);
    for (const fraction of [0.22, 0.67]) {
      f.box('dark', centre, -0.095, sill + (spring - sill) * fraction, w * 0.35, 0.034, 0.09);
    }
    f.sphere('bronze', u + side * 0.12, -0.063, sill + 0.97, 0.039);
  }
  for (const dx of [-0.36, -0.18, 0, 0.18, 0.36]) {
    const x = dx * w;
    f.box('iron', u + x, -0.12, spring, 0.035, 0.05, Math.sqrt((w / 2) ** 2 - x * x));
  }
}

function portico(f, u, w, sill, spring, depth) {
  const r = w / 2, cap = spring - 0.13;
  for (const side of [-1, 1]) {
    const at = u + side * (r + 0.10);
    f.box('granite', at, depth, sill, 0.69, 0.7, 0.20);
    f.box('shadowStone', at, depth, sill + 0.20, 0.52, 0.56, 0.42);
    f.shape('limestone', column, at, depth, sill + 0.62, [0.22, 0.22, cap - sill - 0.62]);
    f.box('limestone', at, depth, cap - 0.04, 0.60, 0.57, 0.22);
  }
  vault(f, u, spring, r + 0.43, 0.02, depth + 0.27);
  arcBand(f, 'shadowStone', u, spring, r - 0.015, r + 0.40, 0.0, depth + 0.14);
  arcBand(f, 'limestone', u, spring, r - 0.018, r + 0.28, depth + 0.10, 0.18);
  arcBand(f, 'limestone', u, spring, r + 0.31, r + 0.42, depth + 0.10, 0.26);
  for (let i = 0; i < 3; i++) {
    f.box('granite', u, depth * 0.47, 0.095 * i, w + 0.98 - i * 0.15, depth + 0.64 - i * 0.18, 0.095);
  }
}

function mosaic(f, u, z) {
  const width = 2.65, height = 1.89, shoulder = 1.15;
  const radius = 0.83;
  const crown = Array.from({ length: 21 }, (_, i) => {
    const a = i * Math.PI / 20;
    return [radius * Math.cos(a), shoulder + (height - shoulder) * Math.sin(a)];
  });
  const outline = [[-width / 2, 0], [width / 2, 0], [width / 2, shoulder], ...crown, [-width / 2, shoulder]];
  f.panel('shadowStone', outline.map(([x, y]) => [x * 1.10, z + y * 1.09 - 0.12]), 0.09, 0.19, u);
  f.box('limestone', u, 0.18, z - 0.15, width + 0.28, 0.29, 0.14);
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, -y)));
  const geometry = new THREE.ShapeGeometry(shape);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, -position.getY(i) / height);
  }
  geometry.rotateX(-Math.PI / 2);
  const icon = new THREE.Mesh(geometry, iconMaterial());
  icon.matrix.copy(f.matrix(u, 0.288, z));
  icon.matrixAutoUpdate = false;
  return icon;
}

function clock(f, u, z) {
  const r = 0.44;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const tick = (s) => [u + s * Math.sin(a), z + s * Math.cos(a)];
    strip(f, 'bronze', tick(r - (i % 3 === 0 ? 0.10 : 0.06)), tick(r), 0.037, 0.024);
  }
  strip(f, 'bronze', [u, z], [u + 0.28, z + 0.28], 0.044, 0.028);
  strip(f, 'bronze', [u, z], [u - 0.18, z + 0.12], 0.052, 0.035);
  f.sphere('bronze', u, 0.062, z, 0.058);
}

// Многолицев барабан. Отворите на камбанарията минават през стената.
function arcadedDrum(P, x, y, r, z, h, count, { open = false, louvres = false, phase = 0 } = {}) {
  const walls = outline(P, polygon(x, y, r, count, phase));
  const central = count >= 20;
  for (const [i, f] of walls.entries()) {
    const blind = central && i % 2 === 1;
    const u = f.length / 2, w = f.length * (central ? (blind ? 0.52 : 0.67) : 0.64);
    const opening = light(u, z + (blind ? h * 0.67 : 0.21), w, h * (blind ? 0.25 : 1) - (blind ? 0 : 0.36));
    facade(f, z, z + h, [opening]);
    if (blind) f.arch('dark', u, opening.sill, w, opening.h, -0.27, 0.035);
    else if (!open) glazed(f, opening);
    const spring = opening.sill + opening.h - w / 2;
    archivolt(f, u, spring, w / 2 + 0.12);
    if (central) vault(f, u, spring, w / 2 + 0.59, -0.40, 0.30);
    for (const side of [-1, 1]) {
      f.shape('limestone', column, u + side * (w / 2 + 0.13), 0.12, z + 0.08,
        [0.125, 0.125, spring - z - 0.07]);
    }
    if (louvres) {
      for (let level = z + 0.32; level < spring + w * 0.29; level += 0.25) {
        const width = 2 * Math.sqrt((w / 2) ** 2 - Math.max(0, level + 0.08 - spring) ** 2);
        f.box('iron', u, -0.24, level, width, 0.12, 0.077);
      }
    }
    band(f, 'shadowStone', z - 0.11, 0.11, 0.19);
    band(f, 'limestone', z, 0.13, 0.23);
  }
  const inset = r * Math.cos(Math.PI / count);
  const edge = central ? inset - 0.35 : r + 0.10;
  ring(P, 'seam', x, y, z + h,
    [[inset - 0.45, 0], [edge, 0], [edge, 0.15], [edge - 0.1, 0.24], [0, 0.24]]);
}

function cappedLantern(P, x, y, z, radius, height, rise, count, louvres = false) {
  const phase = Math.PI / count;
  arcadedDrum(P, x, y, radius, z, height, count, { open: true, louvres, phase });
  if (!louvres) P.at('bronze', bell, x, y, z + 0.44, [radius * 0.31, radius * 0.31, height * 0.57]);
  const eave = z + height + 0.16;
  leadedDome(P, x, y, eave, radius + 0.12, rise, 2 * count);
  cross(P, 'bronze', x, y, eave + rise, louvres ? CROSS_SCALE : 0.38, [0, 1]);
}

function west(P) {
  const front = P.wall([-19.48, 3.42], [-19.60, -3.50]);
  const u = front.length / 2;
  const windows = tripleLight(u, 7.07, 0.77, 4.12);
  const entry = light(u, 0.30, 2.93, 4.35);
  facade(front, 0.22, 11.52, [...windows, entry]);
  for (const opening of windows) glazed(front, opening);
  door(front, entry.u, entry.sill, entry.w, entry.h);
  portico(front, u, 3.0, 0.28, 3.50, 0.93);
  const icon = mosaic(front, u, 5.31);
  archedCrown(front, u, 11.52, 3.45, -3.2);
  portalArch(front, u, 10.37, 2.43, 0.50);

  const towerX = -16.57, towerY = -0.10;
  const base = polygon(towerX, towerY, 2.87, 8, Math.PI / 8);
  for (const [i, f] of outline(P, base).entries()) {
    facade(f, 11.65, 16.29);
    dentils(f, 16.01);
    cornice(f, 16.29, 0.20);
    if (i === 3) clock(f, f.length / 2, 15.51);
  }
  cappedLantern(P, towerX, towerY, 16.37, 2.96, 3.93, TOWER_TOP - 20.46, 8, true);
  P.box('mortar', -15.65, 0, 0.22, 6.74, 6.7, 11.1);
  P.hip('lead', -14.50, -0.07, 11.30, 7.9, 6.88, 1.41, 5.85, 0.19);

  for (const side of [-1, 1]) {
    const limits = side < 0 ? [-6.73, -3.43] : [3.36, 6.51];
    const wing = rectangle(-19.43, -14.79, ...limits);
    for (const [i, f] of outline(P, wing).entries()) {
      const windows = i === (side < 0 ? 0 : 2)
        ? [-0.49, 0.49].map((dx) => light(f.length / 2 + dx, 1.91, 0.67, 1.94)) : [];
      facade(f, 0.22, 5.10, windows);
      for (const opening of windows) glazed(f, opening);
      cornice(f, 5.05);
    }
    P.hip('lead', -17.11, (limits[0] + limits[1]) / 2, 5.13, 4.9, 3.55, 0.87, 2.4, 1.65);
    const y = side < 0 ? -4.65 : 4.50;
    const turret = polygon(-16.42, y, 2.08, 8, Math.PI / 8);
    for (const f of outline(P, turret)) facade(f, 5.43, 7.75);
    arcadedDrum(P, -16.42, y, 2.08, 7.75, 2.97, 8, { phase: Math.PI / 8 });
    leadedDome(P, -16.42, y, 10.88, 2.19, 1.22, 14);
  }
  return icon;
}

function annex(P, side) {
  const [y0, y1] = side < 0 ? [-8.85, -4.55] : [4.35, 8.38];
  const x0 = side < 0 ? -15.32 : -14.93;
  const x1 = side < 0 ? -9.83 : -9.43;
  for (const [i, f] of outline(P, rectangle(x0, x1, y0, y1)).entries()) {
    const lights = i === (side < 0 ? 0 : 2)
      ? spread(0.93, f.length - 0.93, 4).map((u) => light(u, 1.89, 0.62, 2.26)) : [];
    facade(f, 0.22, 4.99, lights);
    for (const opening of lights) glazed(f, opening);
    cornice(f, 4.92, 0.21);
  }
  const arc = P.wall([x0, y1], [x0, y0]);
  const radius = arc.length / 2 + 0.16;
  const rise = 1.13;
  const cap = Array.from({ length: 19 }, (_, i) => {
    const t = Math.PI * i / 18;
    return [arc.length / 2 + radius * Math.cos(t), 4.99 + rise * Math.sin(t)];
  });
  arc.panel('mortar', cap, -0.12, 0.12);
  vault(arc, arc.length / 2, 4.99, radius, x0 - x1 - 0.05, 0.13, rise);

  const gallery = side < 0 ? P.wall([x0, y0 + 1.1], [x1, y0 + 1.1])
    : P.wall([x1, y1 - 1.1], [x0, y1 - 1.1]);
  const lights = spread(1.05, gallery.length - 1.05, 3).map((u) => light(u, 7.28, 0.63, 1.85));
  facade(gallery, 6.0, 9.84, lights);
  for (const opening of lights) glazed(gallery, opening);
  cornice(gallery, 9.84, 0.23);
  P.hip('lead', (x0 + x1) / 2, side * 6.3, 9.9, x1 - x0 + 0.35, 4.0, 1.26, 4.2, 0.04);
}

function transept(P, side) {
  const y = side < 0 ? -11.62 : 10.60;
  const a = side < 0 ? -9.98 : -9.51, b = 12.39;
  const f = side < 0 ? P.wall([a, y], [b, y]) : P.wall([b, y], [a, y]);
  const u = f.length / 2;
  for (const [from, to, windowAt] of [[0, u - 4.73, u - 6.32], [u + 4.73, f.length, u + 6.32]]) {
    const wing = f.wall(from, 0, to, 0);
    const m = windowAt - from;
    const lights = [light(m - 0.37, 2.31, 0.54, 2.39), light(m + 0.37, 2.31, 0.54, 2.39),
      light(m, 6.12, 0.79, 2.24)];
    facade(wing, 0.22, 10.12, lights);
    for (const opening of lights) glazed(wing, opening);
    archivolt(wing, m, 4.22, 0.74);
    frieze(wing, 9.88);
    cornice(wing, 9.88, 0.44);
  }

  const doorWall = f.wall(u - 4.73, 0.19, u + 4.73, 0.19);
  const mid = doorWall.length / 2;
  const entry = light(mid, 0.31, 2.74, 4.28);
  const upper = tripleLight(mid, 5.38, 0.79, 4.36);
  const spring = 10.22, r = 4.24;
  facade(doorWall, 0.22, spring, [...upper, entry]);
  for (const opening of upper) glazed(doorWall, opening);
  door(doorWall, entry.u, entry.sill, entry.w, entry.h);
  sidePorch(doorWall, mid);
  archedCrown(doorWall, mid, spring, r, -5.2);
  portalArch(doorWall, mid, 8.19, 2.69, 0.86);
  for (const sign of [-1, 1]) {
    const col = mid + sign * 3.21;
    doorWall.box('granite', col, 0.32, 1.24, 0.84, 0.76, 0.28);
    doorWall.shape('limestone', column, col, 0.31, 1.49, [0.26, 0.26, 6.81]);
    const q = mid + sign * (r + 0.30);
    doorWall.arch('shadowStone', q - sign * 0.12, 10.02, 0.77, 1.63, -0.55, 0.50);
  }
}

// Страничните входове са открити от три страни, с решетки, клъстери от колони и куполче.
function sidePorch(f, u) {
  const width = 3.51, depth = 1.77, back = -0.36;
  const r = 1.31, spring = 2.86;
  const front = f.wall(u - width / 2, depth, u + width / 2, depth);
  const left = f.wall(u - width / 2, back, u - width / 2, depth);
  const right = f.wall(u + width / 2, depth, u + width / 2, back);
  for (const face of [front, left, right]) {
    const m = face.length / 2;
    const radius = face === front ? r : (depth - back) / 2 - 0.14;
    arcBand(face, 'shadowStone', m, spring, radius, radius + 0.44, -0.27, 0.34);
    archivolt(face, m, spring, radius + 0.04);
    vault(face, m, spring, radius + 0.47, -0.69, 0.30);
    for (const at of spread(m - radius + 0.10, m + radius - 0.10, Math.round(radius * 13))) {
      const top = spring + Math.sqrt(radius ** 2 - (at - m) ** 2);
      face.box('iron', at, -0.22, 0.34, 0.031, 0.037, top - 0.34);
    }
    for (const z of [0.61, 1.37, 2.38, 2.56]) {
      face.box('iron', m, -0.22, z, radius * 2 - 0.10, 0.043, 0.055);
    }
  }
  for (const side of [-1, 1]) {
    const a = u + side * (width / 2 - 0.02);
    for (const o of [depth - 0.11, back + 0.10]) {
      f.box('granite', a, o, 0.23, 0.69, 0.68, 0.28);
      f.box('shadowStone', a, o, 0.51, 0.58, 0.57, 0.25);
      for (const shift of [-0.12, 0.12]) {
        f.shape('limestone', column, a + shift, o, 0.75, [0.135, 0.145, spring - 0.75]);
      }
    }
  }
  const [x, y] = f.point(u, 0.78);
  leadedDome(f.parts, x, y, 4.13, 1.63, 1.14, 12);
  cross(f.parts, 'bronze', x, y, 5.27, 0.31);
  f.box('granite', u, 1.15, 0.0, 3.8, 2.59, 0.16);
  f.box('granite', u, 1.04, 0.16, 3.6, 2.34, 0.13);
}

function sanctuary(P) {
  const wallX = 12.42;
  const rear = P.wall([wallX, -11.62], [wallX, 10.60]);
  const u = rear.length / 2;
  const lights = [u - 6.8, u + 6.8].map((x) => light(x, 6.25, 0.89, 2.45));
  facade(rear, 0.22, 10.2, lights);
  for (const opening of lights) glazed(rear, opening);
  frieze(rear, 9.91);
  cornice(rear, 9.91, 0.33);
  const centre = u - 0.51;
  archedCrown(rear, centre, 9.97, 4.93, -3.18);
  for (const side of [-1, 1]) {
    rear.arch('shadowStone', centre + side * 4.89, 10.23, 0.87, 2.09, -0.15, 0.33);
  }

  // Олтарът има плътна зидана долна част и пояс от високи арки под полукупол.
  const apse = [[12.26, -5.05], [16.28, -4.28], [17.90, -2.40], [17.88, 0.09],
    [16.48, 2.18], [13.23, 2.93], [12.26, 2.93], [12.26, -5.05]];
  for (const [i, f] of outline(P, apse).slice(0, 5).entries()) {
    const m = f.length / 2;
    const opening = light(m, 6.44, Math.min(1.48, f.length * 0.59), i === 2 ? 3.66 : 3.26);
    const access = light(m - 0.37, 0.30, 0.85, 3.65);
    const opens = i === 0 || i === 4;
    facade(f, 0.22, 6.30, opens ? [access] : []);
    dentils(f, 5.89);
    cornice(f, 6.30, 0.31);
    if (opens) {
      door(f, access.u, access.sill, access.w, access.h);
      archivolt(f, access.u, access.sill + access.h - access.w / 2, access.w / 2 + 0.06);
    }

    facade(f, 6.38, 10.53, [opening]);
    glazed(f, opening);
    const spring = opening.sill + opening.h - opening.w / 2;
    const r = opening.w / 2 + 0.16;
    archivolt(f, m, spring, r);
    for (const sign of [-1, 1]) {
      f.shape('limestone', column, m + sign * (r + 0.14), 0.15, 6.45, [0.19, 0.19, spring - 6.45]);
    }
    vault(f, m, spring, r + 0.48, -0.73, 0.28);
  }

  const apseX = 12.22, apseY = -1.08, roofZ = 10.45;
  const radius = 5.91, rise = 2.72;
  leadedDome(P, apseX, apseY, roofZ, radius, rise, 24, { from: -Math.PI / 2, span: Math.PI, stretch: 0.74 });
  cross(P, 'bronze', apseX + 0.29, apseY, roofZ + rise - 0.04, 0.38, [0, 1]);
  for (const [y0, y1] of [[-6.64, -4.91], [2.77, 4.38]]) {
    for (const [i, f] of outline(P, rectangle(11.98, 13.26, y0, y1)).entries()) {
      const openings = i === 1 ? [light(f.length / 2, 2.56, 0.48, 2.64)] : [];
      facade(f, 0.22, 5.24, openings);
      for (const opening of openings) glazed(f, opening);
      cornice(f, 5.2, 0.15);
    }
    P.hip('lead', 12.64, (y0 + y1) / 2, 5.26, 1.53, y1 - y0 + 0.20, 0.69, 0.41, 0.30);
  }
}

function nave(P) {
  const x = 1.39, y = -0.43;
  const westWall = P.wall([-9.59, 10.59], [-9.95, -11.60]);
  facade(westWall, 0.22, 10.18);
  cornice(westWall, 9.91, 0.33);
  const shoulder = rectangle(-8.04, 10.86, -9.67, 8.83);
  for (const f of outline(P, shoulder)) {
    facade(f, 9.3, 14.16);
    dentils(f, 13.57);
    cornice(f, 14.16, 0.30);
  }
  P.prism('mortar', [shoulder], 9.27, 0.1);
  P.hip('lead', x, y, 14.20, 19.43, 19.03, 0.70, 13.10, 13.10);

  for (const tx of [-6.59, 9.63]) {
    for (const ty of [-9.0, 7.97]) {
      const pedestal = rectangle(tx - 1.72, tx + 1.72, ty - 1.64, ty + 1.64);
      for (const f of outline(P, pedestal)) {
        facade(f, 9.65, 13.03);
        cornice(f, 13.03, 0.19);
        const m = f.length / 2;
        f.box('shadowStone', m, 0.06, 10.40, 0.22, 0.15, 0.87);
        f.box('shadowStone', m, 0.06, 10.91, 0.66, 0.15, 0.18);
      }
      cappedLantern(P, tx, ty, 13.10, 1.66, 2.63, 0.87, 8);
    }
  }

  arcadedDrum(P, x, y, 8.70, 14.53, 2.90, 24, { phase: Math.PI / 24 });
  const eave = 17.60;
  leadedDome(P, x, y, eave, 8.83, DOME_TOP - eave, 28, { profile: shallow });
  cross(P, 'bronze', x, y, DOME_TOP, DOME_CROSS_SCALE, [0, 1]);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan({ at: ANCHOR, rings: footprint.rings }, AXIS);
  if (plan) P.prism('granite', plan, 0, 0.22);
  const icon = west(P);
  annex(P, -1);
  annex(P, 1);
  transept(P, -1);
  transept(P, 1);
  sanctuary(P);
  nave(P);
  const shell = P.build({ indexed: true });
  // Тънката облицовка приема сенки. Плътните стени зад нея хвърлят сянката на сградата.
  const veneer = new Set([P.materials.brick, P.materials.brickDark, P.materials.stone, P.materials.pale]);
  for (const mesh of shell.children) {
    if (!veneer.has(mesh.material)) continue;
    mesh.receiveShadow = true;
    mesh.userData.shadowMarked = true;
  }
  shell.add(icon);
  shell.rotation.z = THREE.MathUtils.degToRad(AXIS);
  shell.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  const model = new THREE.Group();
  model.add(shell);
  model.userData.height = Number((DOME_TOP + 2.2 * DOME_CROSS_SCALE).toFixed(1));
  return model;
}
