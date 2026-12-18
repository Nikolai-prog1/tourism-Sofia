// Централни хали: порталите и кулата с часовника. Порталите са в рамката на стената (kit.js):
// u по стената, o навън от лицето на крилата, z нагоре, метри; c е средата на портала.
//
// Главният портал (към „Мария Луиза“, Commons 2026 2, 2026 3, 2012 PD 07) и задният (Sofia001) са еднакви:
// два каменни стълба, голяма арка с три архиволти и арковиден корниз с конзоли, герб на София в
// тимпана, трилистен прозорец под вътрешна арка и три врати над три стъпала. Над главния стои
// кулата с часовника, над задния има каменна табла с годината 1909.
// Страничните портали (север и юг, 07 и 09 от object-photos) имат две колони с акантови капители, по
// врата и прозорец отстрани, двоен прозорец под стъпаловидна арка и арковиден фронтон.
import { inscription, lathe } from './kit.js?v=78e0b4f0';
import { stroke } from '../theatre-sculpture.js?v=78e0b4f0';
import { dome } from './nevsky-domes.js?v=78e0b4f0';
import {
  DEEP, FRIEZE, GLASS, arc, archPts, ringPts, block, radial, rosette, arcature, modillions,
  courses, muntins, shaft, capitalGeom, knobGeom, petal, ball, disc,
} from './halls-facade.js?v=78e0b4f0';

const PIER = 0.4; // стълбовете излизат пред стената: 32,9 срещу 32,5 м в кадастъра
const SIDES = [-1, 1];
const bell = lathe([[0.02, 0], [0.5, 0], [0.48, 0.07], [0.4, 0.25], [0.31, 0.6], [0.28, 0.85],
  [0.2, 0.97], [0.03, 1]], 12);
const drum = lathe([[0.92, 0], [0.92, 0.12], [0.86, 0.18], [0.86, 0.25]], 24);

/** Отсечката от a до b вдясно от средата c (k = 1) или огледално вляво (k = −1). */
export const span = (c, k, a, b) => (k > 0 ? [c + a, c + b] : [c - b, c - a]);

/** Пръстен на арка с център (c, zc) между r0 и r1, от o0 до o1, в ъглите from–to. */
function ring(f, mat, c, zc, r0, r1, o0, o1, from = 0, to = Math.PI, n = 24) {
  f.panel(mat, ringPts(c, zc, r0, r1, from, to, n), o0, o1 - o0);
}

/** Остъклена врата с каса, надвратник, ритник и две крила. */
function door(f, u, w, z0, z1, o) {
  block(f, 'glass', u - w / 2, u + w / 2, o, o + 0.03, z0, z1);
  for (const j of SIDES) block(f, 'iron', u + j * w / 2 - 0.05, u + j * w / 2 + 0.05, o, o + 0.07, z0, z1);
  block(f, 'iron', u - w / 2, u + w / 2, o, o + 0.07, z1 - 0.06, z1);
  block(f, 'iron', u - w / 2, u + w / 2, o, o + 0.07, z1 - 0.66, z1 - 0.58);
  block(f, 'iron', u - 0.03, u + 0.03, o, o + 0.07, z0, z1 - 0.62);
  block(f, 'iron', u - w / 2, u + w / 2, o, o + 0.07, z0 + 0.85, z0 + 0.93);
}

/** Арковиден прозорец с делби и каменна рамка: ширина w, от z0 до темето top. */
function arched(f, u, w, z0, top, us, o) {
  const r = w / 2, spring = top - r, zs = [];
  for (let z = z0 + 0.55; z < spring - 0.15; z += 0.55) zs.push(z);
  zs.push(spring);
  f.panel('glass', archPts(u, z0, w, top, 14), o, 0.03);
  muntins(f, u, spring, r, z0, us, zs, o + 0.03);
  f.panel('trim', ringPts(u, spring, r, r + 0.12, 0, Math.PI, 14), o, 0.1);
  for (const j of SIDES) block(f, 'trim', u + j * r - (j < 0 ? 0.12 : 0), u + j * r + (j < 0 ? 0 : 0.12), o, o + 0.1, z0, spring);
}

/** Колонка с капител и импост между прозорците на главния портал. */
function colonnette(f, u, o, z0, z1) {
  f.shape('trim', shaft, u, o, (z0 + z1) / 2, [0.1, 0.1, z1 - z0]);
  f.shape('trim', capitalGeom, u, o, z1, [0.18, 0.18, 0.25]);
  block(f, 'trim', u - 0.2, u + 0.2, o - 0.2, o + 0.2, z1 + 0.25, z1 + 0.33);
}

/** Спирала на волута: от ъгъл t0 по посока dir (−1 по часовника), радиусът намалява към окото. */
function spiral(uc, zc, r0, t0, dir, n) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n, a = t0 + dir * 2 * Math.PI * 1.1 * t, r = r0 * (1 - 0.75 * t);
    return [uc + r * Math.cos(a), zc + r * Math.sin(a)];
  });
}

/** Гербът на София в тимпана: щит с четири полета, стенна корона, акантови волути и лента. */
function arms(f, c, o, z) {
  const shield = [[-0.55, 0.62], [0.55, 0.62], [0.55, -0.12], ...arc(0, -0.12, 0.55, 0, -Math.PI, 10).slice(1, -1), [-0.55, -0.12]];
  const at = (s) => shield.map(([a, b]) => [c + a * s, z + b * s]);
  f.panel('trim', at(1.1), o, 0.14);
  f.panel('stone', at(0.94), o + 0.14, 0.03);
  block(f, 'trim', c - 0.025, c + 0.025, o + 0.17, o + 0.2, z - 0.62, z + 0.58);
  block(f, 'trim', c - 0.52, c + 0.52, o + 0.17, o + 0.2, z + 0.17, z + 0.22);
  // знаците в полетата: храм, планина, статуя и кръг
  block(f, 'trim', c - 0.38, c - 0.14, o + 0.17, o + 0.23, z + 0.27, z + 0.43);
  f.shape('trim', ball, c - 0.26, o + 0.2, z + 0.45, [0.07, 0.03, 0.07]);
  f.panel('trim', [[c + 0.1, z + 0.27], [c + 0.46, z + 0.27], [c + 0.3, z + 0.5], [c + 0.22, z + 0.42]], o + 0.17, 0.05);
  block(f, 'trim', c - 0.29, c - 0.21, o + 0.17, o + 0.23, z - 0.45, z - 0.02);
  f.shape('trim', ball, c - 0.25, o + 0.2, z + 0.04, [0.06, 0.03, 0.06]);
  f.shape('trim', disc, c + 0.26, o + 0.2, z - 0.2, [0.15, 0.05, 0.15]);
  // стенната корона
  block(f, 'trim', c - 0.45, c + 0.45, o, o + 0.2, z + 0.68, z + 0.86);
  for (let i = -2; i <= 2; i++) block(f, 'trim', c + i * 0.2 - 0.06, c + i * 0.2 + 0.06, o, o + 0.2, z + 0.86, z + 0.98);
  // акантовите волути от двете страни и лентата под щита
  for (const k of SIDES) {
    const upper = [[0.58, 0.35], [0.82, 0.52], [1.1, 0.6], ...spiral(1.42, 0.24, 0.38, Math.PI / 2, -1, 16)];
    const lower = [[0.5, -0.5], [0.78, -0.7], [1.08, -0.74], ...spiral(1.36, -0.44, 0.3, -Math.PI / 2, 1, 14)];
    for (const path of [upper, lower]) {
      stroke(f, 'trim', path.map(([du, dz], i) => [c + k * du, o + 0.12, z + dz, 0.08 - 0.05 * i / path.length]), 6);
    }
    for (const [du, dz] of [[0.7, 0.6], [0.97, 0.72], [1.25, 0.74], [1.78, 0.18], [1.7, -0.12], [0.64, -0.78],
      [0.93, -0.86], [1.62, -0.62], [1.7, -0.36]]) {
      f.shape('trim', petal, c + k * du, o + 0.13, z + dz, [0.16, 0.05, 0.1]);
    }
  }
  stroke(f, 'trim', [[-0.98, -0.8], [-0.5, -0.95], [0, -0.9], [0.5, -0.95], [0.98, -0.8]]
    .map(([du, dz]) => [c + du, o + 0.1, z + dz, 0.055]), 6);
}

/** Голямата арка: петата и темето на арковидния корниз (за кулата и таблата отгоре). */
export const GRAND = { zc: 8.9, top: 8.9 + 4.72 };

/** Главният или задният портал със средата c. */
export function grandPortal(f, c) {
  const { zc } = GRAND, FLOOR = 0.47, BACK = -0.12, DOOR = 3.15;
  for (let i = 0; i < 3; i++) block(f, 'granite', c - 3.2, c + 3.2, BACK, 1.2 - i * 0.4, i * 0.157, (i + 1) * 0.157);
  // стълбовете: гранитен цокъл, рустика, ниша с табло, аркатура и рамене с прав корниз
  for (const k of SIDES) {
    const [a, b] = span(c, k, 3.2, 5.0), u = c + k * 4.35;
    block(f, 'granite', a, b, -DEEP, PIER + 0.1, 0, 1.1);
    block(f, 'stone', a, b, -DEEP, PIER, 1.1, 9.67);
    courses(f, a, b, PIER, 1.1, 3.95, 0.57, 0.05);
    block(f, 'trim', a, b, -DEEP, PIER + 0.13, 3.95, 4.12);
    courses(f, a, b, PIER, 4.12, FRIEZE, 0.6, 0.012);
    f.panel('recess', archPts(u, 1.35, 0.8, 3.75), PIER, 0.02);
    f.panel('trim', ringPts(u, 3.35, 0.4, 0.5, 0, Math.PI, 10), PIER, 0.08);
    for (const j of SIDES) block(f, 'trim', u + j * 0.45 - 0.05, u + j * 0.45 + 0.05, PIER, PIER + 0.08, 1.35, 3.35);
    block(f, 'trim', u - 0.55, u + 0.55, PIER, PIER + 0.14, 1.22, 1.35);
    block(f, 'stone', u - 0.25, u + 0.25, PIER + 0.02, PIER + 0.07, 1.75, 2.95);
    const [p, q] = span(c, k, 3.7, 5.0);
    arcature(f, p, q, PIER, FRIEZE);
    block(f, 'trim', p, q, PIER - 0.1, PIER + 0.14, FRIEZE + 0.43, FRIEZE + 0.55);
    const [s0, s1] = span(c, k, 4.15, 5.4);
    block(f, 'trim', s0, s1, -DEEP, PIER + 0.2, 9.67, 9.85);
    modillions(f, s0, s1, PIER + 0.1, PIER + 0.5, 9.85, 0.25, 0.4);
    block(f, 'stone', s0, s1, -DEEP, PIER + 0.55, 10.1, 10.28);
    block(f, 'trim', s0, s1, -DEEP, PIER + 0.62, 10.28, 10.4);
  }
  // задната стена под арката, вратите с пиластрите и поясът над тях
  f.panel('stone', archPts(c, 0, 6.4, zc + 3.2, 16), -0.7, 0.58);
  for (const [u, w] of [[c, 1.58], [c - 1.755, 1.03], [c + 1.755, 1.03]]) door(f, u, w, FLOOR, DOOR, BACK);
  for (const k of SIDES) {
    for (const [a0, b0] of [[0.79, 1.24], [2.27, 2.95]]) {
      const [a, b] = span(c, k, a0, b0);
      block(f, 'stone', a, b, BACK, 0.12, FLOOR, DOOR - 0.16);
      block(f, 'trim', a - 0.03, b + 0.03, BACK, 0.17, DOOR - 0.16, DOOR);
    }
  }
  block(f, 'stone', c - 2.95, c + 2.95, BACK, 0.1, DOOR, 3.65);
  block(f, 'trim', c - 2.95, c + 2.95, BACK, 0.2, 3.65, 3.8);
  block(f, 'trim', c - 2.4, c + 2.4, BACK, 0.16, 4.06, 4.2);
  // трилистният прозорец с колонките и вътрешната арка (петата 6,27 м)
  arched(f, c, 1.36, 4.3, 7.95, [-0.34, 0, 0.34], BACK);
  for (const k of SIDES) arched(f, c + k * 1.67, 0.85, 4.3, 6.9, [0], BACK);
  for (const k of SIDES) for (const d of [0.9625, 2.29]) colonnette(f, c + k * d, 0.0, 4.2, 6.0);
  for (const [r0, r1, o1, mat] of [[2.2, 2.33, 0.0, 'trim'], [2.33, 2.47, 0.08, 'stone']]) {
    ring(f, mat, c, 6.27, r0, r1, BACK, o1);
    for (const k of SIDES) block(f, mat, ...span(c, k, r0, r1), BACK, o1, 4.2, 6.27);
  }
  arms(f, c, BACK, 10.35);
  // трите архиволти; първите две слизат до земята покрай стълбовете
  [[2.95, 3.3, 0.15, 'trim'], [3.3, 3.7, 0.48, 'stone'], [3.7, 4.1, 0.55, 'trim']].forEach(([r0, r1, o1, mat], i) => {
    ring(f, mat, c, zc, r0, r1, -0.7, o1, 0, Math.PI, 28);
    if (i < 2) for (const k of SIDES) block(f, mat, ...span(c, k, r0, r1), BACK, o1, i ? 0 : FLOOR, zc);
  });
  // арковидният корниз над раменете: фриз, конзоли, корона и профил
  const a0 = Math.asin(1.5 / 4.27);
  for (let i = 0; i <= 34; i++) radial(f, 'trim', c, zc, 4.27, a0 + (Math.PI - 2 * a0) * i / 34, 0.72, 0.14, 0.36, 0.3);
  for (const [r0, r1, o1, mat] of [[4.1, 4.45, 0.55, 'stone'], [4.45, 4.62, 0.95, 'trim'], [4.62, 4.72, 0.9, 'stone']]) {
    const a = Math.asin((10.4 - zc) / r0);
    ring(f, mat, c, zc, r0, r1, -0.7, o1, a, Math.PI - a, 28);
  }
}

/** Каменната табла с годината над задния портал (Sofia001). Връща надписа за довършване. */
export function attic(f, c) {
  const o0 = -1.3, o1 = 0.8, z0 = GRAND.top - 0.45;
  f.panel('stone', [[c - 1.3, z0], [c + 1.3, z0], [c + 1.3, 14.0], [c, 14.55], [c - 1.3, 14.0]], o0, o1 - o0);
  block(f, 'trim', c - 1.4, c + 1.4, o0 - 0.05, o1 + 0.1, 13.95, 14.07);
  f.panel('trim', [[c - 1.42, 14.02], [c, 14.6], [c, 14.72], [c - 1.42, 14.14]], o0 - 0.05, o1 - o0 + 0.15);
  f.panel('trim', [[c, 14.6], [c + 1.42, 14.02], [c + 1.42, 14.14], [c, 14.72]], o0 - 0.05, o1 - o0 + 0.15);
  block(f, 'trim', c - 1.32, c + 1.32, o0, o1 + 0.06, z0 + 0.4, z0 + 0.48);
  return (group) => inscription(group, f, '1909', c, o1 + 0.03, 14.24, 0.95, 0.3, '#6a6153');
}

/** Колона на страничния портал: пиедестал, база, стъбло и акантов капител с абак. */
function column(f, u, o, cap) {
  block(f, 'granite', u - 0.58, u + 0.58, -0.4, o + 0.4, 0, 0.35);
  block(f, 'stone', u - 0.55, u + 0.55, -0.4, o + 0.37, 0.35, 1.75);
  block(f, 'trim', u - 0.6, u + 0.6, -0.4, o + 0.42, 1.75, 1.9);
  f.shape('trim', shaft, u, o, 1.99, [0.43, 0.43, 0.18]);
  f.shape('trim', shaft, u, o, 3.44, [0.34, 0.34, 2.72]);
  f.shape('trim', capitalGeom, u, o, 4.8, [0.56, 0.56, 1.0]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i % 2 ? 0.36 : 0.44, z = i % 2 ? 5.05 : 5.4;
    f.shape('trim', petal, u + r * Math.cos(a), o + r * Math.sin(a), z, [0.15, 0.15, 0.28]);
  }
  block(f, 'trim', u - 0.6, u + 0.6, o - 0.55, o + 0.6, 5.8, cap);
}

/** Страничният портал (север и юг) със средата c. */
export function sidePortal(f, c) {
  const BACKW = -0.4, FRONT = 0.2, CAP = 5.95, DOOR = 2.9, zc = 8.11;
  // външните стълбове
  for (const k of SIDES) {
    const [a, b] = span(c, k, 4.5, 6.0);
    block(f, 'granite', a, b, -DEEP, PIER + 0.1, 0, 1.1);
    block(f, 'stone', a, b, -DEEP, PIER, 1.1, 10.3);
    courses(f, a, b, PIER, 1.1, 3.95, 0.57, 0.05);
    block(f, 'trim', a, b, -DEEP, PIER + 0.13, 3.95, 4.12);
    courses(f, a, b, PIER, 4.12, FRIEZE, 0.6, 0.012);
    block(f, 'trim', ...span(c, k, 4.62, 5.02), PIER, PIER + 0.14, 5.9, 6.3);
  }
  // задната стена, стълбовете зад колоните и колоните
  block(f, 'stone', c - 4.5, c + 4.5, -0.6, BACKW, 0, CAP);
  for (const k of SIDES) {
    block(f, 'stone', ...span(c, k, 1.6, 2.7), BACKW, 0.0, 0, CAP);
    column(f, c + k * 2.15, -0.02, CAP);
  }
  // врати, поясът над тях с филенги и прозорците
  for (const k of SIDES) door(f, c + k * 3.45, 1.4, 0, DOOR, BACKW);
  door(f, c, 2.43, 0, DOOR, BACKW);
  block(f, 'stone', c - 4.5, c + 4.5, BACKW, -0.3, DOOR, GLASS);
  block(f, 'trim', c - 4.5, c + 4.5, BACKW, -0.22, DOOR, DOOR + 0.12);
  block(f, 'trim', c - 4.5, c + 4.5, BACKW, -0.2, GLASS - 0.12, GLASS);
  for (const u of [-3.8, -3.1, -0.8, 0, 0.8, 3.1, 3.8]) block(f, 'stone', c + u - 0.28, c + u + 0.28, -0.3, -0.26, 3.18, 3.82);
  for (const k of SIDES) {
    arched(f, c + k * 3.45, 1.4, GLASS, 7.0, [-0.35, 0, 0.35], BACKW);
    arched(f, c + k * 0.69, 0.97, GLASS, 7.85, [0], BACKW);
  }
  block(f, 'stone', c - 0.2, c + 0.2, BACKW, -0.22, GLASS, 7.37);
  rosette(f, c, BACKW, 8.55, 0.3);
  // горната стена с отворите на арките
  const notch = (u, w, top) => {
    const r = w / 2;
    return [[u - r, CAP], ...arc(u, top - r, r, Math.PI, 0, 14), [u + r, CAP]];
  };
  f.panel('stone', [[c - 4.5, CAP], ...notch(c - 3.45, 1.4, 7.0), ...notch(c, 2.92, 9.36), ...notch(c + 3.45, 1.4, 7.0),
    [c + 4.5, CAP], [c + 4.5, 10.3], [c - 4.5, 10.3]], BACKW, FRONT - BACKW);
  for (const k of SIDES) {
    for (const [r0, r1, o1, mat] of [[0.7, 0.85, FRONT + 0.1, 'trim'], [0.85, 1.2, FRONT + 0.2, 'stone'], [1.2, 1.38, FRONT + 0.3, 'trim']]) {
      ring(f, mat, c + k * 3.45, 6.3, r0, r1, FRONT - 0.1, o1, 0, Math.PI, 16);
    }
  }
  for (const [r0, r1, o1, mat] of [[1.46, 1.7, 0.28, 'trim'], [1.7, 2.0, 0.34, 'stone'], [2.0, 2.25, 0.4, 'trim'], [2.25, 2.4, 0.46, 'stone']]) {
    ring(f, mat, c, 7.9, r0, r1, 0.1, o1, 0, Math.PI, 20);
    for (const k of SIDES) block(f, mat, ...span(c, k, r0, r1), 0.1, o1, CAP, 7.9);
  }
  // аркатура, междинен корниз и прав корниз с конзоли
  for (const k of SIDES) {
    arcature(f, ...span(c, k, 2.45, 6.0), PIER, FRIEZE);
    const [p, q] = span(c, k, 2.2, 6.0);
    block(f, 'trim', p, q, -0.2, PIER + 0.3, 9.05, 9.2);
    block(f, 'stone', p, q, -0.2, PIER + 0.38, 9.2, 9.35);
    block(f, 'trim', p, q, -0.2, PIER + 0.42, 9.35, 9.45);
    const [s0, s1] = span(c, k, 3.3, 6.25);
    block(f, 'trim', s0, s1, -DEEP, PIER + 0.15, 10.3, 10.45);
    modillions(f, s0, s1, PIER + 0.1, PIER + 0.55, 10.45, 0.3, 0.42, 0.15);
    block(f, 'stone', s0, s1, -DEEP, PIER + 0.6, 10.75, 11.05);
    block(f, 'trim', s0, s1, -DEEP, PIER + 0.7, 11.05, 11.3);
  }
  // арковидният фронтон: поле със сляпа арка, конзоли, корона, профил и кълбо
  const af = Math.asin((10.3 - zc) / 3.7), hw = 3.7 * Math.cos(af);
  f.panel('stone', [[c - hw, 10.3], [c + hw, 10.3], ...arc(c, zc, 3.7, af, Math.PI - af, 16).slice(1, -1)], -0.5, FRONT + 0.5);
  const am = Math.asin((10.3 - zc) / 2.95);
  ring(f, 'trim', c, zc, 2.95, 3.08, FRONT, FRONT + 0.07, am, Math.PI - am, 16);
  const a1 = Math.asin((10.45 - zc) / 3.85);
  for (let i = 0; i <= 18; i++) radial(f, 'trim', c, zc, 3.85, a1 + (Math.PI - 2 * a1) * i / 18, PIER + 0.325, 0.15, 0.45, 0.26);
  for (const [r0, r1, o1, mat] of [[3.7, 4.0, PIER + 0.1, 'stone'], [4.0, 4.45, PIER + 0.6, 'stone'], [4.45, 4.64, PIER + 0.7, 'trim']]) {
    const a = Math.asin((10.3 - zc) / r0);
    ring(f, mat, c, zc, r0, r1, -0.5, o1, a, Math.PI - a, 24);
  }
  const top = zc + 4.64;
  block(f, 'stone', c - 0.3, c + 0.3, -0.2, PIER + 0.4, top - 0.1, top + 0.18);
  f.shape('stone', knobGeom, c, PIER + 0.1, top + 0.18, [0.4, 0.4, 0.85]);
}

/**
 * Кулата с часовника над главния портал (Commons 2026 3, 2012 PD 12 и PD 13), в оста на сградата; (x, y) е
 * средата ѝ. Стъпаловиден пиедестал, открита камбанария с по две колонки на ъглите, четири
 * циферблата под сегментни арки, топки на ъглите и малък купол с връх и гръмоотвод.
 */
export function clockTower(P, x, y) {
  const H = 1.125, base = GRAND.top - 0.4;
  P.box('stone', x, y, base, 2.9, 2.9, 13.7 - base);
  P.box('trim', x, y, 13.7, 3.0, 3.0, 0.1);
  P.box('stone', x, y, 13.8, 2.6, 2.6, 0.22);
  P.box('trim', x, y, 14.02, 2.7, 2.7, 0.13);
  const faces = [[[x + H, y - H], [x + H, y + H]], [[x + H, y + H], [x - H, y + H]],
    [[x - H, y + H], [x - H, y - H]], [[x - H, y - H], [x + H, y - H]]].map(([a, b]) => P.wall(a, b));
  // камбанарията
  for (const sx of SIDES) {
    for (const sy of SIDES) {
      P.box('stone', x + sx * 0.97, y + sy * 0.97, 14.15, 0.32, 0.32, 1.05);
      for (const [dx, dy] of [[0.2, 0], [0, 0.2]]) {
        const cx = x + sx * (0.97 + dx), cy = y + sy * (0.97 + dy);
        P.at('trim', shaft, cx, cy, 14.63, [0.06, 0.06, 0.9]);
        P.box('trim', cx, cy, 15.06, 0.16, 0.16, 0.1);
      }
    }
  }
  const R = 1.284, zr = 15.2 - R, a = Math.asin((14.9 - zr) / R);
  for (const f of faces) {
    block(f, 'stone', 0.25, 2 * H - 0.25, -0.12, 0, 14.15, 14.5);
    block(f, 'trim', 0.2, 2 * H - 0.2, -0.14, 0.03, 14.5, 14.56);
    f.panel('stone', [[0.16, 14.9], ...arc(H, zr, R, Math.PI - a, a, 10), [2 * H - 0.16, 14.9], [2 * H - 0.16, 15.3], [0.16, 15.3]], -0.16, 0.16);
    f.panel('trim', ringPts(H, zr, R, R + 0.07, a, Math.PI - a, 10), 0, 0.04);
  }
  P.at('copper', bell, x, y, 14.6, [0.36, 0.36, 0.55]);
  for (const s of SIDES) P.at('copper', bell, x + s * 0.55, y, 14.85, [0.2, 0.2, 0.3]);
  P.rod('iron', [x - 0.9, y, 15.22], [x + 0.9, y, 15.22], 0.04);
  P.box('trim', x, y, 15.3, 2.45, 2.45, 0.1);
  // часовникът: плътен обем с пиластри на ъглите, циферблати и корниз с топки
  P.box('stone', x, y, 15.4, 2 * H, 2 * H, 1.35);
  for (const sx of SIDES) {
    for (const sy of SIDES) {
      P.box('trim', x + sx * (H - 0.1), y + sy * (H - 0.1), 15.4, 0.3, 0.3, 1.35);
      P.box('trim', x + sx * 1.15, y + sy * 1.15, 16.86, 0.2, 0.2, 0.05);
      P.at('trim', ball, x + sx * 1.15, y + sy * 1.15, 17.03, 0.13);
    }
  }
  P.box('trim', x, y, 16.72, 2.5, 2.5, 0.14);
  const RH = 1.3547, zh = 17.45 - RH, ah = Math.asin((16.86 - zh) / RH);
  for (const f of faces) {
    f.shape('iron', disc, H, 0.02, 16.05, [0.56, 0.04, 0.56]);
    f.shape('dial', disc, H, 0.05, 16.05, [0.5, 0.04, 0.5]);
    for (let i = 0; i < 12; i++) radial(f, 'iron', H, 16.05, 0.41, i * Math.PI / 6, 0.075, i % 3 ? 0.03 : 0.06, 0.02, 0.12);
    radial(f, 'iron', H, 16.05, 0.12, 5 * Math.PI / 6, 0.085, 0.05, 0.015, 0.25);
    radial(f, 'iron', H, 16.05, 0.17, Math.PI / 6, 0.09, 0.035, 0.015, 0.36);
    // сегментната арка над циферблата
    f.panel('stone', arc(H, zh, RH, ah, Math.PI - ah, 12), -H, H + 0.02);
    f.panel('trim', ringPts(H, zh, RH, RH + 0.1, ah, Math.PI - ah, 12), -H, H + 0.1);
  }
  P.at('trim', drum, x, y, 17.1, 1);
  dome(P, 'slate', x, y, 17.3, 0.85, 1.0, { ribs: 8, rib: 'iron' });
  P.at('iron', ball, x, y, 18.42, 0.11);
  P.rod('iron', [x, y, 18.3], [x, y, 19.1], 0.04);
  P.rod('iron', [x, y, 19.1], [x, y, 20.0], 0.015);
}
