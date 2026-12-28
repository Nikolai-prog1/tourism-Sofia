// Народно събрание (арх. Константин Йованович, 1884–1886; северното крило е от 1925–1928).
// Главната фасада гледа към пл. „Народно събрание“ (−Y в собствената ос), +X е на изток.
//
// Планът е от кадастралния контур. Височините и осите на западната фасада са от камера,
// възстановена по снимка от Commons (грешка около 3 px), залата и покривите са сверени с
// ортофото. Източната фасада е огледална на западната: снимка към нея няма.
// Порталът, гербът и стълбището са в parliament-portal.js.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, inscription, spread } from './kit.js?v=9d1bca7c';
import { contour, corona, downpipe, gapped, glaze, outward, panelled, pediment, pierced, slab, slope, string, sweep, torus, tricolor, trim, walls } from './facade-parts.js?v=9d1bca7c';
import { krater } from './facade-ornament.js?v=9d1bca7c';
import { northPorch, portal, tower, crown } from './parliament-portal.js?v=9d1bca7c';

const AXIS = -26.6;
export const view = { bearing: 26, pitch: 62, maxZoom: 18.9 };

const palette = {
  wall: '#f4f1e8', trim: '#f8f6ee', field: '#ece8dc', stone: '#bdb9af', granite: '#a19c96',
  roof: { color: '#84a18d', roughness: 0.7 }, seam: '#6c8a77', flash: '#46544e',
  dome: { color: '#3c4b43', roughness: 0.5, metalness: 0.2 },
  glass: { color: '#5b6a70', roughness: 0.3, metalness: 0.1 }, frame: '#dfe0dc', blind: '#cfcbbd',
  skylight: { color: '#8d7d69', roughness: 0.42 },
  wood: { color: '#7d4a2e', roughness: 0.6 }, woodDark: '#4a2917',
  bronze: { color: '#3f3b31', roughness: 0.5, metalness: 0.35 }, iron: { color: '#23282a', roughness: 0.6 },
  lamp: { color: '#e8e4d4', roughness: 0.35, emissive: '#5a5138', emissiveIntensity: 0.35 },
  white: { color: '#f3f2ec', side: THREE.DoubleSide }, green: { color: '#1f7d55', side: THREE.DoubleSide },
  red: { color: '#c2352f', side: THREE.DoubleSide }, blue: { color: '#22388a', side: THREE.DoubleSide },
};

const CX = 1.3; // оста на симетрия
const PLINTH = 1.41, SILL = 2.14, STRING = 7.11, WING = 8.85, PARAPET = 9.46;
const HALL = 15.4, ATTIC = 17.3;
const REAR = 15.62;

const WINGS = [[-21.6, -32.9], [-13.5, -32.9], [-13.5, -30.35], [16.1, -30.35], [16.1, -32.9], [24.2, -32.9],
  [24.2, -23.2], [24, -23.2], [24, -3.2], [24.6, -3.2], [24.6, 5.8], [21.6, 5.8], [21.6, 18.6],
  [-19.2, 18.6], [-19.2, 5.7], [-22, 5.7], [-22, -2.7], [-21.4, -2.7], [-21.4, -23.1], [-21.6, -23.1]];
const NORTH = [[-21.9, 18.5], [24, 18.5], [24, 25.8], [23.3, 25.8], [23.3, 36.4], [24, 36.4], [24, 44.75],
  [-21.75, 35.4], [-21.75, 30.7], [-22.35, 30.7], [-22.35, 23.4], [-21.9, 23.4]];
const HX = 14.8, HY0 = -23.1, HY1 = -2.0; // стените на залата

// ——— Прозорци

/** Висок прозорец с обрамчване, „уши“, фриз и сандрик или фронтон. */
function tall(f, u, { z = 2.3, w = 1.15, h = 2.95, hood = 'flat', ears = false } = {}) {
  const op = { u, z, w, h };
  glaze(f, op, { cols: 2, rows: [0.76], blind: 'blind', chance: 0.45 });
  trim(f, 'trim', op, 0, 0.1, -0.1, 0.17, 0);
  trim(f, 'trim', op, 0.1, 0.24, 0, 0.09, 0);
  if (ears) for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.3), 0.05, z + h * 0.72, 0.12, 0.1, h * 0.28 + 0.24);
  f.box('trim', u, 0.13, z - 0.16, w + 0.62, 0.26, 0.14);
  const top = z + h + 0.24;
  f.box('field', u, 0.03, top, w + 0.42, 0.06, 0.24);
  pediment(f, u, top + 0.24, w + 1.02, hood, { rise: hood === 'seg' ? 0.36 : 0.5, out: 0.4, cover: 'flash', field: 'field' });
  return op;
}

/** Група тесни светли отвори с каменни пиластри и общ фронтон. */
function lights(f, u, n, { z = 2.3, w = 0.62, gap = 0.44, h = 2.9, hood = 'tri', rise = 0.62 } = {}) {
  const span = n * w + (n - 1) * gap, ops = [];
  for (let i = 0; i < n; i++) {
    const op = { u: u - span / 2 + w / 2 + i * (w + gap), z, w, h };
    glaze(f, op, { cols: 1, rows: [0.76], blind: 'blind', chance: 0.35 });
    ops.push(op);
  }
  for (let i = 0; i <= n; i++) {
    const edge = i === 0 || i === n;
    const c = u - span / 2 + i * (w + gap) - gap / 2 + (i === 0 ? 0.04 : i === n ? -0.04 : 0);
    const wide = edge ? gap - 0.08 : gap;
    f.box('trim', c, 0.07, z, wide - 0.1, 0.14, h);
    f.box('trim', c, 0.09, z - 0.02, wide, 0.18, 0.16);
    f.box('trim', c, 0.09, z + h - 0.3, wide - 0.04, 0.18, 0.05);
    f.box('trim', c, 0.1, z + h - 0.16, wide, 0.2, 0.08);
    f.box('trim', c, 0.12, z + h - 0.08, wide + 0.08, 0.24, 0.08);
  }
  const full = span + 2 * gap - 0.1;
  f.box('trim', u, 0.13, z - 0.16, full + 0.2, 0.26, 0.14);
  f.box('trim', u, 0.08, z + h, full, 0.16, 0.16);
  f.box('field', u, 0.05, z + h + 0.16, full - 0.06, 0.1, 0.22);
  pediment(f, u, z + h + 0.38, full + 0.5, hood, { rise, out: 0.42, cover: 'flash', field: 'field' });
  return ops;
}

/** Нисък прозорец във фриза с профилирана каса. */
function low(f, u, z, w = 1.0, h = 0.62, border = 0.13) {
  const op = { u, z, w, h };
  glaze(f, op, { o: -0.2, cols: 2, rows: [], t: 0.06 });
  trim(f, 'trim', op, 0, border * 0.45, -0.1, 0.15);
  trim(f, 'trim', op, border * 0.45, border, 0, 0.07);
  return op;
}

/** Стена на един етаж: фриз с прозорчета над осите axes и филенги между тях, после отворите. */
function wingWall(f, axes, openings, { from = 0, to = f.length } = {}) {
  const ops = [...openings];
  const edges = [from + 0.25, ...axes.flatMap((u) => [u - 0.86, u + 0.86]), to - 0.25];
  for (const u of axes) ops.push(low(f, u, 7.42));
  for (let i = 0; i < edges.length; i += 2) {
    const w = edges[i + 1] - edges[i];
    if (w < 0.5) continue;
    const n = Math.max(1, Math.round(w / 3.4)), s = w / n;
    for (let k = 0; k < n; k++) panelled(f, 'trim', edges[i] + s * (k + 0.5), 7.4, s - 0.16, 0.66);
  }
  pierced(f, 'wall', 0, PARAPET, ops, { from, to });
}

/** Страничният вход към улицата: врата с пиластри и фронтон, прозорче от двете страни. */
function sideDoor(f, u) {
  const door = { u, z: 0.5, w: 1.45, h: 4.1 };
  f.box('woodDark', u, -0.3, 0.5, 1.45, 0.06, 4.1);
  f.box('glass', u, -0.25, 3.35, 1.25, 0.05, 1.1);
  f.box('wood', u, -0.22, 3.2, 1.45, 0.12, 0.12);
  for (const s of [-1, 1]) {
    f.box('wood', u + s * 0.35, -0.25, 0.5, 0.64, 0.06, 2.7);
    for (const [z, h] of [[0.68, 0.7], [1.55, 0.95], [2.65, 0.4]]) f.box('wood', u + s * 0.35, -0.2, z, 0.44, 0.06, h);
    f.box('wood', u + s * 0.68, -0.22, 0.5, 0.09, 0.12, 4.1);
    f.box('trim', u + s * 1.0, 0.13, 0, 0.42, 0.26, 4.62);
    f.box('stone', u + s * 1.0, 0.19, 0, 0.56, 0.38, PLINTH);
    f.box('trim', u + s * 1.0, 0.16, PLINTH, 0.54, 0.32, 0.18);
    f.box('trim', u + s * 1.0, 0.17, 4.62, 0.52, 0.34, 0.1);
    f.box('trim', u + s * 1.0, 0.2, 4.72, 0.6, 0.4, 0.12);
  }
  f.box('wood', u, -0.22, 0.5, 0.06, 0.12, 2.7);
  for (let i = 0; i < 3; i++) f.box('granite', u, 0.32 - i * 0.16, 0, 1.55, 0.64 - i * 0.32 + 0.3, 0.16 * (i + 1));
  f.box('trim', u, 0.12, 4.84, 2.5, 0.24, 0.16);
  f.box('field', u, 0.1, 5.0, 2.4, 0.2, 0.42);
  pediment(f, u, 5.42, 3.1, 'tri', { rise: 0.78, out: 0.55, cover: 'flash', field: 'field' });
  const small = [-1, 1].map((s) => {
    const op = { u: u + s * 2.7, z: 2.42, w: 0.72, h: 1.95 };
    glaze(f, op, { cols: 1, rows: [], blind: 'blind' });
    trim(f, 'trim', op, 0, 0.16, 0, 0.09);
    f.box('field', op.u, 0.03, 4.53, 0.95, 0.06, 0.2);
    pediment(f, op.u, 4.73, 1.45, 'flat', { out: 0.36, cover: 'flash' });
    return op;
  });
  return [door, ...small];
}

/** Дългата улична фасада между павилиона и ризалита: седем прозореца с различни сандрици. */
const HOODS = ['flat', 'flat', 'tri', 'seg', 'tri', 'flat', 'flat'];

function wings(P) {
  const ring = outward(WINGS), faces = walls(P, ring), doors = [];
  for (const f of faces) {
    const [mx, my] = f.mid, west = f.n[0] < -0.9, east = f.n[0] > 0.9, south = f.n[1] < -0.9;
    const at = (y) => (west ? f.origin[1] - y : y - f.origin[1]);
    if (south && my < -32) {
      wingWall(f, [f.length / 2], [tall(f, f.length / 2, { w: 1.3, h: 2.95, hood: 'tri', ears: true })]);
    } else if (south && f.length > 20) {
      // Двете ниши до портала; зад него стената е само гърб.
      for (const s of [-1, 1]) {
        const c = f.length / 2, a = c + s * 7.6, b = c + s * f.length / 2;
        const axes = [c + s * 9.55, c + s * 13.05];
        const ops = axes.flatMap((u) => lights(f, u, 2, { w: 0.62, gap: 0.46 }));
        wingWall(f, axes, ops, { from: Math.min(a, b), to: Math.max(a, b) });
      }
      f.box('wall', f.length / 2, -0.17, 0, 15.4, 0.34, PARAPET);
    } else if ((west || east) && my < -24 && f.length > 9) {
      const u = at(-28);
      doors.push([faces.indexOf(f), u - 1.28, u + 1.28]);
      wingWall(f, [u - 2.3, u, u + 2.3], sideDoor(f, u));
    } else if ((west || east) && f.length > 18) {
      const axes = [-21.2, -18.55, -15.95, -13.25, -10.45, -7.7, -4.95].map(at);
      wingWall(f, [], axes.map((u, i) => tall(f, u, { z: 2.42, w: 1.08, h: 2.86, hood: HOODS[i] })));
      f.box('trim', f.length / 2, 0.06, SILL + 0.02, f.length, 0.12, 0.12);
      downpipe(f, west ? 0.3 : f.length - 0.3, 0.2, 8.1);
    } else if ((west || east) && f.length > 8 && f.length < 10) {
      wingWall(f, [f.length / 2], lights(f, f.length / 2, 4, { w: 0.6, gap: 0.42, rise: 0.8 }));
    } else if ((west || east) && my > 6 && f.length > 10) {
      const axes = spread(2.3, f.length - 2.3, 3);
      wingWall(f, axes, axes.map((u) => tall(f, u, { z: 2.42, w: 1.08, h: 2.75 })));
    } else if (my < 18) wingWall(f, [], []);
  }
  for (const path of gapped(ring, doors)) {
    sweep(P, 'stone', path, slab(0, PLINTH - 0.18, 0.24), { closed: false });
    sweep(P, 'stone', path, torus(PLINTH - 0.18, 0.36, 0.24), { closed: false });
    sweep(P, 'trim', path, string(SILL - 0.2, 0.2, 0.14), { closed: false });
  }
  sweep(P, 'trim', ring, [[0, STRING - 0.16], [0.05, STRING - 0.16], [0.05, STRING - 0.04], [0.09, STRING - 0.02], [0.09, STRING + 0.1], [0.17, STRING + 0.18], [0.17, STRING + 0.24], [0, STRING + 0.27]]);
  sweep(P, 'trim', ring, corona(8.2, WING - 8.2, 0.55));
  sweep(P, 'flash', ring, [[0, WING + 0.03], [0.57, WING - 0.01], [0.57, WING + 0.03], [0, WING + 0.09]]);
  sweep(P, 'flash', ring, [[-0.36, PARAPET], [0.07, PARAPET - 0.02], [0.07, PARAPET + 0.05], [-0.36, PARAPET + 0.08]]);
}

// ——— Залата

function hall(P) {
  const ring = [[CX - HX, HY0], [CX + HX, HY0], [CX + HX, HY1], [CX - HX, HY1]];
  const [front, east, back, west] = walls(P, ring);
  const Z0 = PARAPET - 0.3, WZ = 10.85, WH = 2.75;
  const pair = (f, u) => {
    const ops = [-1, 1].map((s) => ({ u: u + s * 0.72, z: WZ, w: 1.02, h: WH }));
    for (const op of ops) glaze(f, op, { cols: 1, rows: [], blind: 'blind', chance: 0.75, o: -0.22 });
    f.box('field', u, -0.02, WZ, 0.36, 0.22, WH);
    f.box('trim', u, 0.05, WZ + WH - 0.16, 0.44, 0.22, 0.12);
    for (const s of [-1, 1]) {
      f.box('trim', u + s * 1.41, 0.05, WZ - 0.1, 0.32, 0.1, WH + 0.1);
      f.box('trim', u + s * 1.41, 0.08, WZ + WH - 0.16, 0.4, 0.16, 0.12);
      f.box('trim', u + s * 1.41, 0.08, WZ - 0.1, 0.4, 0.16, 0.18);
    }
    f.box('trim', u, 0.1, WZ - 0.18, 3.3, 0.2, 0.12);
    return ops;
  };
  const side = (f) => {
    const ops = (f === west ? [3.1, 6.85, 10.6, 14.35, 18.0].map((u) => f.length - u) : [3.1, 6.85, 10.6, 14.35, 18.0]).flatMap((u) => pair(f, u));
    pierced(f, 'wall', Z0, HALL, ops);
    for (const u of [1.25, f.length - 1.0]) downpipe(f, u, PARAPET + 0.3, HALL - 0.4, { hopper: false });
  };
  side(east); side(west);
  // Към площада: по две двойки прозорци, пиластри и сляпа люнета зад портала.
  const c = front.length / 2, ops = [3.35, 6.95].flatMap((d) => [...pair(front, d), ...pair(front, front.length - d)]);
  pierced(front, 'wall', Z0, HALL, ops);
  for (const s of [-1, 1]) {
    downpipe(front, c + s * 6.05, PARAPET + 0.3, HALL - 0.4, { hopper: false });
    front.box('trim', c + s * 5.15, 0.05, Z0, 1.15, 0.1, HALL - Z0 - 0.7);
    panelled(front, 'trim', c + s * 5.15, WZ, 0.75, WH - 0.1, 0.1);
  }
  const lunette = { u: c, z: 9.3, w: 6.6, h: 4.0, top: 'arch' };
  front.panel('field', contour({ u: c, z: 10.1, w: 6.2, h: 3.35, top: 'arch' }), 0, 0.03);
  for (const [a, b, d] of [[0, 0.16, 0.08], [0.16, 0.34, 0.14]]) trim(front, 'trim', { ...lunette, z: 10.2, h: 3.3 }, a - 0.3, b - 0.3, 0, d, 0);
  for (const x of [-1.05, 1.05]) front.box('trim', c + x, 0.06, 10.2, 0.14, 0.08, 2.9);
  // Гърбът е над покрива на средното тяло, с по една двойка прозорци встрани.
  pierced(back, 'wall', Z0, HALL, [...pair(back, 2.9), ...pair(back, back.length - 2.9)]);

  sweep(P, 'trim', ring, string(13.85, 0.24, 0.16));
  sweep(P, 'trim', ring, corona(14.5, HALL - 14.5, 0.85));
  sweep(P, 'flash', ring, [[0, HALL + 0.05], [0.88, HALL - 0.02], [0.88, HALL + 0.03], [0, HALL + 0.12]]);
  for (const f of [front, east, back, west]) for (let u = 1.9; u < f.length; u += 3.1) f.box('flash', u, 0.76, HALL + 0.02, 0.16, 0.16, 0.2);

  // Атиката: таблени полета между постаменти и кулички по ъглите.
  const attic = ring.map(([x, y]) => [x - Math.sign(x - CX) * 0.25, y + (y < -10 ? 0.25 : -0.25)]);
  const faces = walls(P, attic);
  faces.forEach((f, k) => {
    f.box('wall', f.length / 2, -0.2, HALL, f.length, 0.4, ATTIC - HALL);
    const flank = k % 2 === 1;
    const posts = flank ? spread(1.9 + 3.6, f.length - 1.9 - 3.6, 4) : [];
    if (flank) {
      const stops = [2.35, ...posts, f.length - 2.35];
      for (let i = 0; i + 1 < stops.length; i++) panelled(f, 'trim', (stops[i] + stops[i + 1]) / 2, HALL + 0.55, stops[i + 1] - stops[i] - 1.15, 0.85, 0, 0.09, 0.05);
      for (const u of posts) {
        f.box('wall', u, 0.05, HALL, 0.86, 0.5, ATTIC - HALL + 0.3);
        f.box('trim', u, 0.05, ATTIC + 0.3, 1.02, 0.64, 0.1);
        f.segment('wall', u, ATTIC + 0.4, 0.98, 0.18, 0.3, -0.25, 0.6);
        f.segment('flash', u, ATTIC + 0.62, 1.1, 0.02, 0.32, -0.3, 0.7);
      }
    } else if (k === 2) {
      for (const u of spread(4.4, f.length - 4.4, 5)) panelled(f, 'trim', u, HALL + 0.55, 3.9, 0.85, 0, 0.09, 0.05);
    }
  });
  sweep(P, 'trim', attic, [[0, HALL], [0.14, HALL], [0.14, HALL + 0.3], [0.05, HALL + 0.4], [0, HALL + 0.4]]);
  sweep(P, 'trim', attic, string(ATTIC - 0.26, 0.26, 0.2));
  sweep(P, 'flash', attic, [[-0.4, ATTIC], [0.22, ATTIC - 0.01], [0.22, ATTIC + 0.04], [-0.4, ATTIC + 0.08]]);
  // Към площада: постаменти с широки чаши и полукръглият щипец с герба.
  const f = faces[0], m = f.length / 2;
  for (const s of [-1, 1]) {
    for (const d of [4.35, 6.75]) {
      f.box('wall', m + s * d, 0.06, HALL, 1.15, 0.6, ATTIC - HALL + 0.08);
      f.box('trim', m + s * d, 0.06, ATTIC + 0.08, 1.35, 0.8, 0.14);
      f.shape('bronze', krater, m + s * d, 0.06, ATTIC + 0.22, 1.18);
    }
    panelled(f, 'trim', m + s * 5.55, HALL + 0.55, 0.95, 0.85, 0, 0.08, 0.05);
    for (const d of [8.55, 11.0]) panelled(f, 'trim', m + s * d, HALL + 0.55, 2.1, 0.85, 0, 0.09, 0.05);
  }
  crown(f, m, HALL);
  for (const x of [-1, 1]) for (const y of [HY0 + 1.32, HY1 - 1.32]) tower(P, CX + x * (HX - 1.32), y, HALL);

  // Четирискатен покрив с фалцове, отдушници и пилонът за знамето.
  const x0 = CX - HX + 0.6, x1 = CX + HX - 0.6, y0 = HY0 + 0.6, y1 = HY1 - 0.6, z = ATTIC - 0.35, top = z + 1.75;
  const r0 = CX - 5.2, r1 = CX + 5.2, ym = (y0 + y1) / 2;
  slope(P, 'roof', 'seam', [x0, y0, z], [x1, y0, z], [r1, ym, top], [r0, ym, top]);
  slope(P, 'roof', 'seam', [x1, y1, z], [x0, y1, z], [r0, ym, top], [r1, ym, top]);
  slope(P, 'roof', 'seam', [x1, y0, z], [x1, y1, z], [r1, ym, top]);
  slope(P, 'roof', 'seam', [x0, y1, z], [x0, y0, z], [r0, ym, top]);
  P.rod('seam', [r0, ym, top], [r1, ym, top], 0.07);
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) P.rod('seam', [x, y, z], [x < CX ? r0 : r1, ym, top], 0.06);
  for (const [x, y] of [[-9.5, -17.5], [-9.3, -11.3], [-3.2, -8], [3.6, -8], [10.2, -11.5], [9.8, -18], [-4.8, -19.5], [4.6, -19.5]]) vent(P, CX + x, y, ATTIC + 0.1);
  tricolor(P, CX, HY0 + 2.6, ATTIC, 8.2, { size: 1.35, dir: 0.35, r: 0.07 });
}

/** Метален комин-отдушник с шапка. */
function vent(P, x, y, z, s = 1) {
  P.box('flash', x, y, z - 0.5, 0.42 * s, 0.42 * s, 1.05 * s);
  P.box('flash', x, y, z + 0.62 * s, 0.6 * s, 0.6 * s, 0.07);
}

// ——— Ниските покриви и средното тяло

function lowRoofs(P) {
  const z0 = PARAPET - 0.12, z1 = z0 + 0.95;
  const [hx0, hx1] = [CX - HX, CX + HX];
  slope(P, 'roof', 'seam', [-21.2, -30, z0], [23.8, -30, z0], [hx1, HY0, z1], [hx0, HY0, z1]);
  slope(P, 'roof', 'seam', [-21.2, 18.5, z0], [-21.2, -30, z0], [hx0, HY0, z1], [hx0, 18.5, z1]);
  slope(P, 'roof', 'seam', [23.8, -30, z0], [23.8, 18.5, z0], [hx1, 18.5, z1], [hx1, HY0, z1]);
  for (const s of [-1, 1]) {
    const a = CX + s * 14.9, b = CX + s * 22.7;
    slope(P, 'roof', 'seam', [Math.min(a, b), -32.6, z0 - 0.02], [Math.max(a, b), -32.6, z0 - 0.02], [Math.max(a, b), -29.9, z0 + 0.01], [Math.min(a, b), -29.9, z0 + 0.01]);
    P.rod('seam', [CX + s * 22.5, -30, z0], [CX + s * HX, HY0, z1], 0.05);
  }
  // Двата ниски плоски покрива между залата и северното крило.
  for (const [a, b] of [[hx0, CX - 8.3], [CX + 8.3, hx1]]) {
    slope(P, 'roof', 'seam', [a, HY1, z1], [b, HY1, z1], [b, 18.5, z1], [a, 18.5, z1], { step: 1.1 });
  }
  for (const [x, y] of [[-17.5, -27.8], [-9.5, -28.2], [12, -28.2], [20, -27.6], [-18.4, -15], [21, -17], [21.2, -8], [-18.2, -6.5], [-17.8, 2]]) vent(P, x, y, z0 + 0.72, 0.85);
  // Климатици и шахти по плоските покриви.
  for (const [x, y, w, d, h] of [[-10.6, 15.6, 1.1, 2.4, 1.2], [-11.4, 9.5, 1, 4.2, 1.1], [-14.8, 13, 0.9, 0.9, 0.8], [12.6, 15.8, 1.1, 2.6, 1.3], [-8.4, 15.2, 1.2, 0.8, 0.9]]) {
    P.box('stone', x, y, z1, w, d, h); P.box('flash', x, y, z1 + h, w * 0.8, d * 0.8, 0.06);
  }

  // Средното тяло: двускатен покрив с било по дължина и застъклена ивица.
  const x0 = CX - 8.3, x1 = CX + 8.3, y0 = HY1, y1 = 18.5, wz = 11.7, ridge = 13.1;
  for (const [x, a, b] of [[x0, [x0, y1], [x0, y0]], [x1, [x1, y0], [x1, y1]]]) {
    const f = P.wall(a, b);
    const ops = spread(3.2, f.length - 3.2, 5).map((u) => low(f, u, 10.55, 1.1, 0.6, 0.12));
    pierced(f, 'wall', 9.6, wz, ops);
    f.box('trim', f.length / 2, 0.16, wz - 0.16, f.length, 0.32, 0.18);
  }
  const g0 = 2.9, g1 = 8;
  const at = (x, y) => [x, y, x === CX ? ridge : wz + 0.02];
  for (const [ya, yb] of [[y0, g0], [g1, y1]]) {
    slope(P, 'roof', 'seam', at(x1 + 0.3, ya), at(x1 + 0.3, yb), at(CX, yb), at(CX, ya));
    slope(P, 'roof', 'seam', at(x0 - 0.3, yb), at(x0 - 0.3, ya), at(CX, ya), at(CX, yb));
  }
  for (const s of [-1, 1]) {
    const e = CX + s * 8.6, t = CX + s * 7.4, k = (ridge - wz) / 8.6, zt = wz + 1.2 * k;
    const face = (mat, seam, ...p) => slope(P, mat, seam, ...(s > 0 ? p : [p[1], p[0], p[3], p[2]]), { step: 0.62, r: 0.03 });
    face('roof', 'seam', [e, g0, wz], [e, g1, wz], [t, g1, zt], [t, g0, zt]);
    face('skylight', 'flash', [t, g0, zt + 0.1], [t, g1, zt + 0.1], [CX, g1, ridge + 0.12], [CX, g0, ridge + 0.12]);
    for (const y of [g0, g1]) P.rod('flash', [t, y, zt + 0.08], [CX, y, ridge + 0.1], 0.09);
    P.rod('flash', [t, g0, zt + 0.08], [t, g1, zt + 0.08], 0.08);
    for (let i = 1; i < 6; i++) { const q = i / 6; P.rod('flash', [t + (CX - t) * q, g0, zt + (ridge - zt) * q + 0.13], [t + (CX - t) * q, g1, zt + (ridge - zt) * q + 0.13], 0.025); }
  }
  P.rod('seam', [CX, y0, ridge], [CX, y1, ridge], 0.07);
  for (const [x, y] of [[-5, 14], [5, 14.5], [0.8, 11.5], [-6, 0], [6, 0.4]]) vent(P, CX + x, y, 12.6, 0.8);
}

// ——— Северното крило (1928): три етажа

const S1 = 5.99, S2 = 11.47;

function north(P) {
  const ring = outward(NORTH), faces = walls(P, ring), doors = [];
  const small = (f, u, z, w, h) => {
    const op = { u, z, w, h };
    glaze(f, op, { cols: w > 0.8 ? 2 : 1, rows: h > 1.5 ? [0.74] : [], blind: 'blind' });
    trim(f, 'trim', op, 0, 0.17, 0, 0.08);
    f.box('trim', u, 0.09, z - 0.27, w + 0.5, 0.18, 0.11);
    return op;
  };
  /** Ос на трите етажа: n светли отвора в група, сандрик над втория етаж. */
  const axis = (f, u, n, hood, lower = true) => {
    const w = n > 1 ? 0.66 : 1.12, gap = 0.42, span = n * w + (n - 1) * gap;
    const us = spread(u - span / 2 + w / 2, u + span / 2 - w / 2, n);
    const ops = us.map((x) => small(f, x, 12.05, w, 1.72));
    if (lower) ops.push(...us.map((x) => small(f, x, 2.05, w, 2.5)));
    if (n > 1) ops.push(...lights(f, u, n, { z: 7.05, w, gap, h: 2.45, hood, rise: 0.6 }));
    else ops.push(tall(f, u, { z: 7.05, w, h: 2.45, hood }));
    return ops;
  };
  for (const f of faces) {
    const [mx, my] = f.mid, L = f.length;
    if (L < 1) pierced(f, 'wall', 0, REAR, []);
    else if (f.n[1] < -0.9) {
      // Към залата: долните етажи се виждат само над двете ниши.
      const ops = [];
      for (const s of [-1, 1]) {
        const c = CX - f.origin[0];
        for (const d of [19.05, 13.7, 10.05]) {
          const n = d > 18 ? 3 : 2;
          for (const x of spread(-(n - 1) * 0.62, (n - 1) * 0.62, n)) ops.push(small(f, c + s * d + x, 12.05, 0.72, 1.72));
        }
        ops.push(small(f, c + s * 21.6, 2.05, 0.9, 2.4), small(f, c + s * 21.6, 7.05, 0.9, 2.3));
      }
      pierced(f, 'wall', 0, REAR, ops);
    } else if (f.n[1] > 0.9) {
      const c = L - (CX + 0.0 + 21.75) / Math.cos(0.2017), ops = [];
      ops.push(...axis(f, c, 3, 'seg', false));
      for (const s of [-1, 1]) {
        for (const d of [5.6, 9.1, 12.6]) ops.push(...axis(f, c + s * d, 1, d === 9.1 ? 'tri' : 'flat'));
        ops.push(...axis(f, c + s * 18.9, 4, 'seg'));
        downpipe(f, c + s * 15.4, 0.3, REAR - 0.9);
        downpipe(f, c + s * 3.5, 6.6, REAR - 0.9, { hopper: false });
      }
      ops.push(northPorch(P, f, c));
      doors.push([faces.indexOf(f), c - 1.0, c + 1.0]);
      pierced(f, 'wall', 0, REAR, ops);
    } else if (L > 7 && L < 11) {
      pierced(f, 'wall', 0, REAR, axis(f, L / 2, my > 26 && my < 34 ? 4 : 2, my > 26 && my < 34 ? 'tri' : 'flat'));
    } else if (L > 4) {
      pierced(f, 'wall', 0, REAR, axis(f, L / 2, 2, 'flat'));
    } else pierced(f, 'wall', 0, REAR, []);
  }
  for (const path of gapped(ring, doors)) {
    sweep(P, 'stone', path, slab(0, 0.72, 0.2), { closed: false });
    sweep(P, 'stone', path, torus(0.72, 0.3, 0.2), { closed: false });
  }
  sweep(P, 'trim', ring, string(S1 - 0.2, 0.4, 0.24));
  sweep(P, 'trim', ring, string(6.62, 0.18, 0.14));
  sweep(P, 'trim', ring, string(S2 - 0.2, 0.3, 0.2));
  sweep(P, 'trim', ring, string(14.2, 0.16, 0.1));
  sweep(P, 'trim', ring, corona(14.72, REAR - 14.72, 0.8));
  sweep(P, 'flash', ring, [[0, REAR + 0.03], [0.83, REAR - 0.02], [0.83, REAR + 0.04], [0, REAR + 0.1]]);

  // Скатният покрив: билото е по-близо до южния край, задният ръб е наклонен.
  const z = REAR + 0.12, top = z + 2.75;
  const a = [-22.7, 17.8, z], b = [24.7, 17.8, z], c = [24.7, 45.6, z], d = [-22.7, 35.9, z];
  const e = [-12, 27.8, top], g = [11.2, 30, top];
  const line = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  slope(P, 'roof', 'seam', b, c, g);
  slope(P, 'roof', 'seam', c, d, e, g);
  slope(P, 'roof', 'seam', d, a, e);
  // Южният скат носи голям капандурен светлик.
  slope(P, 'roof', 'seam', a, b, g, e);
  const lift = 0.16, n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...e).sub(new THREE.Vector3(...a))).normalize();
  const on = (x, y) => [x, y, a[2] - (n.x * (x - a[0]) + n.y * (y - a[1])) / n.z + lift];
  slope(P, 'skylight', 'flash', on(-6.2, 20.6), on(10.6, 20.6), on(10.6, 27.2), on(-6.2, 27.2), { step: 0.75, r: 0.035 });
  for (let i = 0; i <= 5; i++) { const y = 20.6 + i * 1.32; P.rod('flash', on(-6.2, y), on(10.6, y), i % 5 ? 0.03 : 0.1); }
  for (const x of [-6.2, 10.6]) P.rod('flash', on(x, 20.6), on(x, 27.2), 0.1);
  for (const [p, q] of [[a, e], [b, g], [c, g], [d, e], [e, g]]) P.rod('seam', p, q, 0.07);
  for (const [x, y, zz] of [[-17, 32.8, 17.3], [-10, 33.6, 18], [-3, 36.8, 17.8], [6, 38, 17.9], [15, 36, 18.1], [18, 29, 17.8], [-17.5, 23, 17.4], [16.5, 22.4, 17.5], [21.5, 38, 16.9], [-14.5, 20.5, 16.8], [13.6, 20.5, 16.9]]) vent(P, x, y, zz);
  P.box('wall', -2.2, 38.2, 16.4, 2, 1, 1.6); P.box('trim', -2.2, 38.2, 18, 2.2, 1.2, 0.14);
  for (const x of [-2.7, -1.7]) P.column('flash', x, 38.2, 18.14, 0.16, 0.5);
}

export function build() {
  const P = new Parts(palette);
  wings(P);
  const front = portal(P, CX);
  hall(P);
  lowRoofs(P);
  north(P);
  const body = P.build({ indexed: true });
  if (typeof document !== 'undefined') {
    inscription(body, front.sign, 'СЪЕДИНЕНИЕТО  ПРАВИ  СИЛАТА', front.sign.length / 2, 0.075, 9.82, 7.6, 0.6, '#2f2c26', '600 54px "Times New Roman", Georgia, serif');
    const p = P.wall(...northPorch.sign);
    inscription(body, p, 'НАРОДНО СЪБРАНИЕ', p.length / 2, 0.03, 5.2, 4.7, 0.42, '#2f2c26', '600 54px "Times New Roman", Georgia, serif');
  }
  body.rotation.z = AXIS * Math.PI / 180;
  const model = new THREE.Group();
  model.add(body);
  return model;
}
