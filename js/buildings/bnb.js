// Българска народна банка (арх. Иван Васильов и Димитър Цолов, 1934–1939).
// Главната фасада с портика гледа към пл. „Княз Александър I“ (+Y в собствената ос), +X е
// източното крило, часовниковата кула е на северозападния ъгъл.
//
// Планът е от кадастралния контур. Височините, осите на прозорците и кулата са измерени по
// три снимки от Commons с общо решена камера (грешка около 5 px при ширина 1000 px).
// Крилата обграждат двор с ниска банкова зала под стъклен покрив (ортофото).
// Портикът, балконът, статуите и часовникът са в bnb-parts.js.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, inscription, spread } from './kit.js?v=62aba3a5';
import { ashlar, glaze, pierced, slab, slope, string, sweep, trim, tricolor } from './facade-parts.js?v=62aba3a5';
import { crest, wallFlag } from './facade-ornament.js?v=62aba3a5';
import { clock, cornerPorch, lanternBalcony, portico, pylon } from './bnb-parts.js?v=62aba3a5';

const AXIS = -38.4;
export const view = { bearing: 218, pitch: 60, maxZoom: 18.7 };

const palette = {
  wall: { color: '#e6dfcf', roughness: 0.86 }, trim: { color: '#e9e2d3', roughness: 0.84 },
  granite: { color: '#8b8782', roughness: 0.86 }, step: '#a8a39b', pave: '#8d897f',
  roof: { color: '#6f8c80', roughness: 0.72 }, seam: '#597369', flash: { color: '#3f4a47', roughness: 0.6 },
  glass: { color: '#4b5a62', roughness: 0.28, metalness: 0.12 }, frame: '#4c3a30', blind: '#5f5249',
  dark: '#26231f', door: { color: '#3a2a20', roughness: 0.6 }, bronze: { color: '#37332c', roughness: 0.5, metalness: 0.35 },
  iron: { color: '#22262a', roughness: 0.55 }, lamp: { color: '#efe9d6', roughness: 0.35, emissive: '#5a5138', emissiveIntensity: 0.4 },
  skylight: { color: '#54686a', roughness: 0.36, metalness: 0.1 },
  white: { color: '#f3f2ec', side: THREE.DoubleSide }, green: { color: '#1f7d55', side: THREE.DoubleSide },
  red: { color: '#c2352f', side: THREE.DoubleSide }, blue: { color: '#22388a', side: THREE.DoubleSide },
};

const PL = 2.82, STR = 18.55, TOPFLOOR = 18.97, WALL = 20.35, EAVE = 21.5, TOWER = 31.6;
const ROW1 = [4.0, 2.62], ROW2 = [9.46, 2.5], ROW3 = [14.38, 2.46]; // [долен ръб, височина]
const W = 1.3;
const X = { w: -34.3, e: 17.7, block: 20.6, tower: -17.3, nw: -22.4, court: 9.8 };
const Y = { s: -42.8, n: 42.3, block: -28.9, south: -27.5, tower: 36.4, back: 18.8, north: 24 };

// ——— Прозорци

/** Прозорец с тънка каменна рамка, перваз на две конзолки, кафява дограма и ролетка. */
export function stoneWindow(f, u, [z, h], w = W, { hood = false, plain = false, blind = 'blind' } = {}) {
  const op = { u, z, w, h };
  glaze(f, op, { o: -0.26, cols: 2, rows: [0.72], t: 0.07, blind, chance: 0.42 });
  if (blind) f.box('frame', u, -0.2, z + h - 0.16, w, 0.12, 0.16);
  if (plain) return op;
  trim(f, 'trim', op, 0.02, 0.2, 0, 0.055, 0);
  f.box('trim', u, 0.13, z - 0.15, w + 0.52, 0.26, 0.13);
  for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.02), 0.08, z - 0.27, 0.2, 0.16, 0.12);
  if (hood) {
    f.box('trim', u, 0.05, z + h + 0.2, w + 0.5, 0.1, 0.16);
    f.box('trim', u, 0.13, z + h + 0.36, w + 0.8, 0.26, 0.12);
  }
  return op;
}

/** Прозорче в гранитния цокъл с решетка. */
function cellar(f, u, w = 1.05) {
  const op = { u, z: 0.62, w, h: 1.2 };
  f.box('dark', u, -0.22, 0.62, w, 0.05, 1.2);
  for (let i = 1; i < 6; i++) f.box('iron', u - w / 2 + (w * i) / 6, -0.12, 0.62, 0.03, 0.03, 1.2);
  f.box('iron', u, -0.12, 1.2, w, 0.03, 0.03);
  return op;
}

/** Горният етаж: дълбоки отвори между пиластри през 1,52 м. */
function attic(f, { margin = 2.57, count = null, from = 0, to = f.length } = {}) {
  const n = count ?? Math.round((to - from - 2 * margin) / 1.523) + 1;
  if (n < 1) { pierced(f, 'wall', TOPFLOOR, WALL, [], { from, to, depth: 0.6 }); return; }
  const ops = spread(from + margin, to - margin, n).map((u) => ({ u, z: TOPFLOOR + 0.04, w: 0.94, h: 1.4 }));
  for (const op of ops) glaze(f, op, { o: -0.5, cols: 1, rows: [0.62], t: 0.06 });
  pierced(f, 'wall', TOPFLOOR, WALL, ops, { from, to, depth: 0.6 });
}

/** Високите прозорци на операционните зали: каменни стълбове, решетки и парапет с розетки. */
function tallBays(f, us, step) {
  const z = 3.45, h = 3.5, ops = [];
  for (const u of us) {
    const op = { u, z, w: step - 0.92, h };
    ops.push(op);
    glaze(f, op, { o: -0.52, cols: 3, rows: [0.72], t: 0.07 });
    f.box('trim', u, -0.3, z, op.w, 0.3, 0.42);
    f.box('trim', u, 0.05, z - 0.2, step - 0.3, 0.3, 0.14);
    for (const s of [-1, 1]) f.shape('trim', disc, u + s * 0.55, -0.15, z + 0.21, [0.14, 0.06, 0.14]);
    for (let i = 1; i < 8; i++) f.box('iron', u - op.w / 2 + (op.w * i) / 8, -0.36, z + 0.42, 0.035, 0.035, h - 0.44);
    f.box('iron', u, -0.36, z + 1.9, op.w, 0.04, 0.05);
  }
  return ops;
}
const disc = new THREE.CylinderGeometry(1, 1, 1, 14);

// ——— Крилата

function wings(P) {
  const south = P.wall([X.w, Y.s], [X.block, Y.s]), block = P.wall([X.block, Y.s], [X.block, Y.block]);
  const notch = P.wall([X.block, Y.block], [X.e, Y.block]), east = P.wall([X.e, Y.block], [X.e, Y.n]);
  const front = P.wall([X.e, Y.n], [X.nw, Y.n]), west = P.wall([X.nw, Y.n], [X.nw, Y.tower]), end = P.wall([X.w, Y.south], [X.w, Y.s]);
  const body = (f, ops, low, depth = 0.55, low0 = 0) => {
    pierced(f, 'granite', low0, PL, low, { depth: 0.55 });
    pierced(f, 'wall', PL, TOPFLOOR, ops, { depth });
  };

  // Юг: 14 оси през 3,12 м, пилон със скулптурната група и глух ъгъл.
  const step = 3.12, su = Array.from({ length: 14 }, (_, i) => 8 - step * i - X.w);
  body(south, [...su.flatMap((u) => [stoneWindow(south, u, ROW2), stoneWindow(south, u, ROW3)]), ...tallBays(south, su, step)], su.map((u) => cellar(south, u)));
  attic(south, { from: 0, to: 44.2, margin: 1.7 });
  attic(south, { from: 44.2, to: south.length, margin: 2.2 });
  // Ъгловото тяло към градината: четири оси над открит гранитен портик.
  const bu = [2.35, 5.45, 8.6, 11.8];
  body(block, bu.flatMap((u) => [stoneWindow(block, u, [3.95, 2.95]), stoneWindow(block, u, ROW2), stoneWindow(block, u, ROW3)]), [{ u: 7.45, z: 0, w: 12.6, h: 2.55 }]);
  attic(block, { margin: 1.35, count: 8 });
  block.shape('trim', crest, 9.9, 0.02, 3.35, [0.42, 0.6, 0.42]);
  body(notch, [], []);
  attic(notch, { margin: 1.4, count: 1 });
  // Изток: 22 оси; четирите до площада са с обикновени прозорци, останалите са на залата.
  const eu = spread(3.0, east.length - 3.4, 22), es = eu[1] - eu[0];
  body(east, [...eu.flatMap((u) => [stoneWindow(east, u, ROW2), stoneWindow(east, u, ROW3)]),
    ...tallBays(east, eu.slice(0, 18), es), ...eu.slice(18).map((u) => stoneWindow(east, u, ROW1, W, { hood: true }))], eu.map((u) => cellar(east, u)));
  attic(east, { margin: 1.6, count: 45 });
  // Остъкленият вход към градината.
  glassPorch(P, east, eu[11]);

  // Площадът: портикът, 11 оси, надписът, гербът и знамената.
  const fu = [14.32, 10.14, 7.03, 3.91, 0.8, -2.31, -5.42, -8.54, -11.65, -14.77, -19.03].map((x) => X.e - x);
  const loggia = { u: X.e + 2.35, z: PL, w: 27.5, h: 4.1 };
  body(front, [...fu.flatMap((u) => [stoneWindow(front, u, ROW2), stoneWindow(front, u, ROW3)]),
    ...[fu[0], fu[10]].map((u) => stoneWindow(front, u, ROW1, 1.42, { hood: true })), loggia], [cellar(front, fu[0]), cellar(front, fu[10])]);
  attic(front, { margin: 2.57, count: 24 });
  portico(P, front, loggia, fu);
  for (const [i, colors] of [[4, ['white', 'green', 'red']], [5, ['blue', 'blue', 'blue']]]) wallFlag(front, (fu[i] + fu[i + 1]) / 2, 0.3, 9.7, { colors, length: 2.4, cloth: 1.9 });
  // Запад до кулата и глухият край на южното крило.
  body(west, [ROW1, ROW2, ROW3].map((r) => stoneWindow(west, west.length / 2, r, W, { hood: r === ROW1 })), []);
  attic(west, { margin: 1.9, count: 2 });
  body(end, [3.4, 7.6, 11.8].flatMap((u) => [ROW2, ROW3].map((r) => stoneWindow(end, u, r))), []);
  attic(end, { margin: 1.7 });

  // Към двора: същите редове без каменни рамки.
  const court = [P.wall([X.court, Y.south], [X.w, Y.south]), P.wall([X.court, Y.north], [X.court, Y.south]), P.wall([X.tower, Y.north], [X.court, Y.north])];
  court.forEach((f, i) => {
    const us = spread(2.4, f.length - 2.4, Math.round((f.length - 4.8) / 3.12) + 1), top = i === 2 ? 18.9 : 22.0;
    const ops = us.flatMap((u) => [ROW1, ROW2, ROW3].map((r) => stoneWindow(f, u, r, W, { plain: true })));
    pierced(f, 'trim', 0, top, ops);
    f.box('trim', f.length / 2, 0.16, top - 0.2, f.length, 0.32, 0.2);
    f.box('flash', f.length / 2, 0.2, top, f.length, 0.44, 0.06);
  });
  pylon(P);

  // Профилите по улиците: цокъл, пояс под горния етаж и дълбоката стряха.
  const street = [[X.w, Y.south], [X.w, Y.s], [X.block, Y.s], [X.block, Y.block], [X.e, Y.block], [X.e, Y.n], [X.nw, Y.n], [X.nw, Y.tower]];
  const run = (mat, profile, path = street) => sweep(P, mat, path, profile, { closed: false });
  run('granite', [[0, PL - 0.02], [0.1, PL - 0.02], [0.1, PL + 0.1], [0, PL + 0.14]], [[X.w, Y.south], [X.w, Y.s], [X.block, Y.s], [X.block, Y.block], [X.e, Y.block], [X.e, Y.n], [11.45, Y.n]]);
  run('granite', [[0, PL - 0.02], [0.1, PL - 0.02], [0.1, PL + 0.1], [0, PL + 0.14]], [[-16.05, Y.n], [X.nw, Y.n], [X.nw, Y.tower]]);
  run('trim', string(STR - 0.04, 0.46, 0.34));
  run('trim', [[0, WALL - 0.1], [0.1, WALL - 0.1], [0.14, WALL + 0.02], [0.24, WALL + 0.1], [1.06, EAVE - 0.42], [1.12, EAVE - 0.44], [1.16, EAVE - 0.38], [1.22, EAVE - 0.36], [1.22, EAVE - 0.08], [0, EAVE - 0.02]]);
  run('flash', [[0, EAVE], [1.22, EAVE - 0.08], [1.29, EAVE - 0.1], [1.29, EAVE], [0, EAVE + 0.12]]);
}

/** Стъклено преддверие с метален покрив. */
function glassPorch(P, f, u) {
  f.box('iron', u, 1.3, 0, 3.4, 2.6, 0.12);
  f.box('glass', u, 1.28, 0.12, 3.2, 2.4, 2.5);
  f.box('flash', u, 1.4, 2.62, 3.8, 3.0, 0.14);
  for (const s of [-1, -0.33, 0.33, 1]) { f.box('iron', u + s * 1.62, 2.52, 0.1, 0.09, 0.09, 2.54); }
  for (const s of [-1, 1]) for (const o of [0.1, 1.3]) f.box('iron', u + s * 1.64, o, 0.1, 0.08, 0.09, 2.54);
  for (const z of [0.12, 2.1]) f.box('iron', u, 2.52, z, 3.3, 0.08, 0.08);
}

// ——— Кулата

function towerBlock(P) {
  const north = P.wall([X.tower, Y.tower], [X.w, Y.tower]), west = P.wall([X.w, Y.tower], [X.w, Y.back]);
  const south = P.wall([X.w, Y.back], [X.tower, Y.back]), east = P.wall([X.tower, Y.back], [X.tower, Y.tower]);
  const at = (x) => X.tower - x, down = (y) => Y.tower - y;
  // Ъгловият вход е с две арки върху гранитна колона.
  const archN = { u: at(-32.72), z: 0, w: 2.34, h: 4.12, top: 'arch' }, archW = { u: down(34.82), z: 0, w: 2.34, h: 4.12, top: 'arch' };
  const columns = [-24.25, -27.06, -29.86, -32.66].map(at), trio = [26.05, 1.66];
  const ops = [];
  columns.forEach((u, i) => {
    ops.push(...[[9.55, 2.4], [14.32, 2.42], [19.05, 2.35]].map((r) => stoneWindow(north, u, r)));
    if (i < 3) ops.push(stoneWindow(north, u, [4.15, 2.5]));
  });
  for (const x of [-30.05, -31.55, -33.05]) ops.push(stoneWindow(north, at(x), trio, 0.84));
  const split = (f, arch, all) => {
    // Арката минава през цокъла и стената: двата материала се режат на PL.
    const spring = arch.z + arch.h - arch.w / 2, low = columns.slice(0, 3).map((u) => (f === north ? cellar(f, u) : null)).filter(Boolean);
    pierced(f, 'granite', 0, PL, [...low, { u: arch.u, z: 0, w: arch.w, h: PL }], { depth: 0.55 });
    pierced(f, 'wall', PL, TOWER - 0.4, [...all, { u: arch.u, z: PL, w: arch.w, h: arch.h - PL, top: 'arch' }], { depth: 0.55 });
    trim(f, 'trim', { ...arch, z: spring, h: arch.w / 2 }, 0, 0.26, 0, 0.03, 0);
  };
  split(north, archN, ops);
  const wo = [];
  for (const y of [34.2, 32.45, 30.7]) for (const r of [[26.15, 1.75], [22.6, 1.75]]) wo.push(stoneWindow(west, down(y), r, 0.95));
  for (const z of [25.4, 19.1, 16.05, 13.5, 11]) wo.push(stoneWindow(west, down(20.55), [z, 1.45], 0.78));
  wo.push({ u: down(29.75), z: 19.5, w: 0.2, h: 0.65 });
  west.box('dark', down(29.75), -0.3, 19.5, 0.2, 0.05, 0.65);
  const balcony = { u: down(34.82), z: 8.35, w: 1.0, h: 2.95 };
  glaze(west, balcony, { o: -0.24, cols: 2, rows: [0.33, 0.66], t: 0.07 });
  wo.push(balcony);
  split(west, archW, wo);
  lanternBalcony(P, west, balcony.u, balcony.z);
  cornerPorch(P);

  // Гърбовете към двора и покривите.
  const so = spread(2.6, south.length - 2.6, 5).flatMap((u) => [[9.55, 2.4], [14.32, 2.42], [19.05, 2.35], [24.6, 1.8]].map((r) => stoneWindow(south, u, r, W, { plain: true })));
  pierced(south, 'wall', 0, TOWER - 0.4, so);
  pierced(east, 'wall', 0, TOWER - 0.4, []);
  for (const f of [north, east]) clock(P, f, f === north ? at(-19.5) : f.length - 2.35, 28.7, 1.42);

  const ring = [[X.w, Y.back], [X.tower, Y.back], [X.tower, Y.tower], [X.w, Y.tower]];
  sweep(P, 'trim', ring, [[0, TOWER - 0.42], [0.08, TOWER - 0.42], [0.2, TOWER - 0.28], [0.42, TOWER - 0.24], [0.42, TOWER - 0.04], [0, TOWER]]);
  sweep(P, 'flash', ring, [[0, TOWER + 0.02], [0.47, TOWER - 0.05], [0.47, TOWER + 0.04], [0, TOWER + 0.12]]);
  const cx = (X.w + X.tower) / 2, cy = (Y.back + Y.tower) / 2, z = TOWER + 0.08, t = z + 1.1, a = 0.3;
  const c = [[X.w - a, Y.back - a, z], [X.tower + a, Y.back - a, z], [X.tower + a, Y.tower + a, z], [X.w - a, Y.tower + a, z]];
  c.forEach((p, i) => { slope(P, 'roof', 'seam', p, c[(i + 1) % 4], [cx, cy, t]); P.rod('seam', p, [cx, cy, t], 0.05); });
  P.box('wall', -28.5, 24.5, TOWER, 2.6, 1.6, 2.1); P.box('trim', -28.5, 24.5, TOWER + 2.1, 2.9, 1.9, 0.16);
  P.box('wall', -21, 28, TOWER, 1.4, 2.4, 1.7); P.box('flash', -21, 28, TOWER + 1.7, 1.7, 2.7, 0.12);
  tricolor(P, cx - 0.6, 33, TOWER, 6.6, { size: 1.7, dir: 2.6, r: 0.06 });
  for (const [x, y, h] of [[-33.4, 35.6, 3.2], [-19, 21, 4.5], [-24, 22, 3.6]]) P.rod('iron', [x, y, TOWER], [x, y, TOWER + h], 0.03);
}

// ——— Покривите

function roofs(P) {
  const z = EAVE + 0.12, ridge = z + 1.35;
  // Нисък парапет с решетъчни полета, отдръпнат от стряхата.
  const path = [[X.w, Y.south], [X.w, Y.s], [X.block, Y.s], [X.block, Y.block], [X.e, Y.block], [X.e, Y.n], [X.nw, Y.n], [X.nw, Y.tower]];
  for (let i = 0; i + 1 < path.length; i++) {
    const f = P.wall(path[i], path[i + 1]), L = f.length;
    f.box('trim', L / 2, 0.35, EAVE, L + (L > 4 ? 1.1 : 0), 0.2, 0.3);
    f.box('trim', L / 2, 0.35, EAVE + 0.78, L + (L > 4 ? 1.1 : 0), 0.26, 0.12);
    if (L < 4) continue;
    const n = Math.max(1, Math.round(L / 6.1)), s = L / n;
    for (let k = 0; k <= n; k++) f.box('trim', Math.min(L, Math.max(0, k * s)), 0.35, EAVE + 0.3, k % n ? 2.7 : 1.35, 0.2, 0.48);
    for (let k = 0; k < n; k++) for (const u of spread(k * s + 1.75, (k + 1) * s - 1.75, 6)) f.box('trim', u, 0.35, EAVE + 0.3, 0.14, 0.18, 0.48);
  }
  const r = { x: 13.7, s: -35.1, n: 37.3 };
  const a = [X.w, Y.s - 0.4, z], b = [X.e, Y.s - 0.4, z], c = [X.e + 0.4, Y.n + 0.4, z], d = [X.tower, Y.n + 0.4, z];
  const R0 = [X.w, r.s, ridge], R1 = [r.x, r.s, ridge], R2 = [r.x, r.n, ridge], R3 = [X.tower, r.n, ridge];
  slope(P, 'roof', 'seam', a, [X.e + 0.4, Y.s - 0.4, z], R1, R0);
  slope(P, 'roof', 'seam', [X.e + 0.4, Y.s - 0.4, z], c, R2, R1);
  slope(P, 'roof', 'seam', c, d, R3, R2);
  slope(P, 'roof', 'seam', [X.court - 0.3, Y.south + 0.3, z], [X.w, Y.south + 0.3, z], R0, R1);
  slope(P, 'roof', 'seam', [X.court - 0.3, 32.2, z], [X.court - 0.3, Y.south + 0.3, z], R1, R2);
  slope(P, 'roof', 'seam', [X.tower, 32.2, z], [X.court - 0.3, 32.2, z], R2, R3);
  slope(P, 'roof', 'seam', [X.e, Y.s - 0.4, z + 0.02], [X.block + 0.4, Y.s - 0.4, z], [X.block + 0.4, Y.block, z], [X.e, Y.block, z + 0.02]);
  slope(P, 'roof', 'seam', d, [X.nw, Y.n + 0.4, z], [X.nw, Y.tower, z + 0.5], [X.tower, Y.tower, z + 0.5]);
  for (const [p, q] of [[R0, R1], [R1, R2], [R2, R3], [[X.e + 0.4, Y.s - 0.4, z], R1], [c, R2]]) P.rod('seam', p, q, 0.07);
  // Терасата зад северното крило: сива настилка, капандури и шахта.
  const back = P.wall([X.tower, 32.2], [X.court, 32.2]);
  pierced(back, 'trim', 18.9, z, spread(2.4, back.length - 2.4, 8).map((u) => stoneWindow(back, u, [19.6, 1.6], 1.2, { plain: true })));
  P.box('pave', (X.tower + X.e) / 2 - 3.9, 28.1, 18.6, X.court - X.tower, 8.3, 0.32);
  for (const x of [-13, -8, -3, 2]) { P.box('trim', x, 27.6, 18.9, 1.5, 1.5, 0.5); P.hip('skylight', x, 27.6, 19.4, 1.4, 1.4, 0.4); }
  P.box('pave', 6.4, 28.4, 18.9, 2.6, 3.2, 1.6); P.box('flash', 6.4, 28.4, 20.5, 2.9, 3.5, 0.12);
  // Комини и отдушници.
  for (const [x, y] of [[-20, -33], [-6, -33.4], [5, -36.6], [12.2, -20], [12.4, 3], [15, 22], [4, 39.2], [-9, 35.6]]) {
    P.box('trim', x, y, ridge - 0.7, 0.9, 0.7, 1.7); P.box('flash', x, y, ridge + 1, 1.1, 0.9, 0.1);
  }
  P.box('pave', -26, -30.5, ridge - 1, 3.4, 2.2, 1.7);

  // Дворът: банковата зала с фалцов стъклен покрив и ивица със стъклени тухли.
  const h = 8.1, x0 = -17.6, x1 = X.court, y0 = Y.south, y1 = Y.north;
  for (const [p, q] of [[[x0, y1 - 5.2], [x0, y0]], [[x0, y0], [x1, y0]]]) {
    const f = P.wall(p, q);
    pierced(f, 'trim', 0, h, spread(2.6, f.length - 2.6, Math.round((f.length - 5.2) / 3.4) + 1).map((u) => stoneWindow(f, u, [4.4, 2.4], 1.6, { plain: true })));
  }
  P.box('pave', (x0 + x1) / 2, (y0 + y1) / 2, h - 0.4, x1 - x0, y1 - y0, 0.4);
  sweep(P, 'trim', [[x0, y1 - 5.2], [x0, y0], [x1, y0]], slab(h - 0.3, 0.9, 0.12), { closed: false });
  // Шахматната ивица: стъклени призми в бетонна скара.
  const bx = -16.4, w = 8.8, by = -19.6, L = 38.4;
  P.box('trim', bx + w / 2, by + L / 2, h, w, L, 0.2);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 40; j++) if ((i + j) % 2) P.box('skylight', bx + (i + 0.5) * w / 9, by + (j + 0.5) * L / 40, h + 0.2, w / 9 - 0.12, L / 40 - 0.12, 0.05);
  // Стъкленият покрив с ребра.
  const gx = -6.6, gw = 14.6, gy = -21, gl = 41.5, top = h + 2.6, mid = gx + gw / 2, base = h + 0.55;
  P.box('trim', mid, gy + gl / 2, h, gw, gl, 0.55);
  slope(P, 'skylight', 'flash', [gx + gw, gy, base], [gx + gw, gy + gl, base], [mid, gy + gl, top], [mid, gy, top], { step: 0.86, r: 0.045 });
  slope(P, 'skylight', 'flash', [gx, gy + gl, base], [gx, gy, base], [mid, gy, top], [mid, gy + gl, top], { step: 0.86, r: 0.045 });
  for (const s of [0, 1]) {
    const y = gy + s * gl, f = s ? P.wall([gx + gw, y], [gx, y]) : P.wall([gx, y], [gx + gw, y]);
    f.gable('skylight', gw / 2, base, gw, top - base, -0.05, 0.05);
    for (const k of [0.25, 0.5, 0.75]) f.box('flash', gw * k, 0.02, base, 0.08, 0.06, (top - base) * (1 - Math.abs(k - 0.5) * 2));
  }
  P.rod('flash', [mid, gy, top], [mid, gy + gl, top], 0.12);
  for (const q of [0.33, 0.66]) for (const s of [-1, 1]) { const x = mid + s * (gw / 2) * (1 - q), zz = base + (top - base) * q + 0.03; P.rod('flash', [x, gy, zz], [x, gy + gl, zz], 0.05); }
}

export function build() {
  const P = new Parts(palette);
  ashlar(P.materials.wall, { course: 0.605, block: 1.36, joint: 0.014, tint: 0.085, dark: 0.2, shift: -PL });
  ashlar(P.materials.granite, { course: 0.47, block: 0.98, joint: 0.014, tint: 0.12, dark: 0.24 });
  wings(P);
  towerBlock(P);
  roofs(P);
  const body = P.build({ indexed: true });
  const front = P.wall([X.e, Y.n], [X.nw, Y.n]);
  if (typeof document !== 'undefined') inscription(body, front, 'БЪЛГАРСКА   НАРОДНА   БАНКА', X.e + 2.3, 0.05, 17.72, 14.4, 1.0, '#2b2723', '700 54px "Gill Sans", "Trebuchet MS", Arial, sans-serif');
  body.rotation.z = AXIS * Math.PI / 180;
  const model = new THREE.Group();
  model.add(body);
  return model;
}
