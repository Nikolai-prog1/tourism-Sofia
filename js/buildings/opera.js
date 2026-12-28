// Софийска опера и балет (арх. Лазар Парашкеванов, проект от 1921 г., завършена 1953 г.).
// Главната фасада с десетте йонийски колони гледа към ул. „Врабча“ (юг, −Y в собствената ос).
// Гърбът е към бул. „Дондуков“ (+Y) с осем гигантски пиластъра над магазините, западното крило
// е към ул. „Раковски“ и е с един етаж по-високо от източното.
//
// Планът е от кадастралния контур. Височините и осите на прозорците са измерени по три снимки
// от Commons с общо решена камера (грешка около 5 px при ширина 1000 px), а обемите на покрива са
// от въздушна снимка и ортофото. „Дондуков“ е с 2–3 м по-ниско от „Врабча“; тук и двете са на
// нулата, затова етажите на задната фасада са малко сбити.
// Колонадата, фризът и маските са в opera-parts.js.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, inscription, spread } from './kit.js?v=a4b34140';
import { ashlar, downpipe, glaze, pierced, quad, sill, slope, sweep, trim } from './facade-parts.js?v=a4b34140';
import { halfIonic, modillion, portico, redDoor } from './opera-parts.js?v=a4b34140';

const AXIS = 8.0;
export const view = { bearing: 340, pitch: 58, maxZoom: 18.6 };

const palette = {
  wall: { color: '#e2dac9', roughness: 0.88 }, trim: { color: '#e6decf', roughness: 0.85 }, cornice: { color: '#c6baa6', roughness: 0.9 },
  relief: { color: '#dccfba', roughness: 0.92 }, step: '#9b968d', plaster: { color: '#b1a290', roughness: 0.95 },
  door: { color: '#54262a', roughness: 0.5 }, glass: { color: '#36434a', roughness: 0.26, metalness: 0.12 },
  curtain: { color: '#8b9aa0', roughness: 0.4 }, lit: { color: '#d8c48a', roughness: 0.5, emissive: '#6a5420', emissiveIntensity: 0.35 },
  verdigris: { color: '#8aa68c', roughness: 0.75 }, metal: { color: '#98a1a4', roughness: 0.55, metalness: 0.15 },
  pale: { color: '#d9dcda', roughness: 0.5, metalness: 0.12 }, iron: { color: '#3a4043', roughness: 0.6 },
  rust: { color: '#7d4a38', roughness: 0.9 }, red: { color: '#85433b', roughness: 0.92, side: THREE.DoubleSide }, felt: { color: '#8b8079', roughness: 0.96 },
  gold: { color: '#b08a45', roughness: 0.45, metalness: 0.3 },
  white: { color: '#eeece5', side: THREE.DoubleSide }, green: { color: '#1f7d55', side: THREE.DoubleSide }, blue: { color: '#2a3f94', side: THREE.DoubleSide },
};

export const FLOOR = 0.9, MAIN = 18.7;
const WEST = 22.1, WALLS = 17.55, STAGE = 28.5, APEX = 35.2, REAR = 38.45;
export const X = { w: -26.7, pw: -19.3, pe: 10.3, in: -12, e: 17.7, ee: 27.0, court: 4 };
export const Y = { wall: -32.3, ent: -34.95, floor: -36.0, notch: -5.9 };
const ROW = { top: 18.95, a: 15.5, b: 12.15, c: 8.8, d: 5.6, g: 1.75 }, H = 1.85, W = 1.36;

// ——— Прозорци и корнизи

/** Прозорец с каменна рамка, перваз с профил и бяла дограма с надсветник. */
function plainWindow(f, u, z, { w = W, h = H, hood = false, bare = false } = {}) {
  const op = { u, z, w, h };
  glaze(f, op, { o: -0.24, frame: 'white', cols: 2, rows: [0.66], t: 0.075, blind: 'curtain', chance: 0.3 });
  if (bare) return op;
  trim(f, 'trim', op, 0.02, 0.17, 0, 0.06, 0);
  sill(f, op, { mat: 'cornice', over: 0.3, out: 0.22, h: 0.11 });
  if (hood) {
    f.box('wall', u, 0.04, z + h + 0.17, w + 0.5, 0.08, 0.34);
    for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.24), 0.1, z + h + 0.02, 0.16, 0.2, 0.5);
    f.box('cornice', u, 0.13, z + h + 0.51, w + 0.84, 0.26, 0.09);
    f.box('cornice', u, 0.17, z + h + 0.6, w + 0.98, 0.34, 0.1);
  }
  return op;
}

/** Главният корниз по пътя: гуша, конзоли, плоча, зелена ламарина и парапет зад нея. */
function crown(P, path, top, { bed = true, parapet = 1.2, cover = 'verdigris', step = 0.98, closed = false } = {}) {
  const z = top - 1.18, run = (mat, profile) => sweep(P, mat, path, profile, { closed });
  if (bed) run('trim', [[0, z - 0.08], [0.07, z - 0.08], [0.07, z + 0.04], [0.2, z + 0.24], [0.2, z + 0.34], [0, z + 0.36]]);
  run('cornice', [[0, z + 0.34], [0.12, z + 0.35], [0.12, z + 0.72], [1.02, z + 0.72], [1.02, z + 0.94], [1.08, z + 0.96], [1.12, z + 1.04], [1.24, z + 1.13], [1.24, top], [0, top]]);
  run(cover, [[-0.42, top + 0.16], [-0.42, top + 0.02], [1.27, top - 0.03], [1.28, top + 0.05], [-0.42, top + 0.17]].slice(1));
  for (let i = 0; i + (closed ? 0 : 1) < path.length; i++) {
    const f = P.wall(path[i], path[(i + 1) % path.length]), n = Math.round(f.length / step);
    if (f.length < 0.9) continue;
    for (const u of n > 1 ? spread(0.3, f.length - 0.3, n) : [f.length / 2]) f.shape('cornice', modillion, u, 0.1, z + 0.71, 1);
    for (let u = 0.6; u < f.length; u += 0.95) f.box(cover, u, 0.42, top + 0.05, 0.03, 1.66, 0.06);
  }
  if (!parapet) return;
  run('wall', [[-0.42, top], [-0.42, top + parapet * 0.42], [-0.38, top + parapet * 0.44], [-0.38, top + parapet * 0.5], [-0.42, top + parapet * 0.52], [-0.42, top + parapet - 0.16], [-0.34, top + parapet - 0.13], [-0.34, top + parapet], [-0.9, top + parapet + 0.02], [-0.9, top]]);
  run(cover, [[-0.95, top + parapet + 0.01], [-0.3, top + parapet - 0.01], [-0.3, top + parapet + 0.05], [-0.95, top + parapet + 0.08]]);
}

/** Плоският пиластър с база и йонийски капител. */
function giant(f, u, z0, z1, w = 1.3, d = 0.42) {
  const c = 0.95;
  f.box('trim', u, d / 2 + 0.1, z0, w + 0.62, d + 0.2, 0.22);
  f.box('trim', u, d / 2 + 0.07, z0 + 0.22, w + 0.5, d + 0.14, 0.16);
  f.box('trim', u, d / 2 + 0.03, z0 + 0.38, w + 0.22, d + 0.06, 0.12);
  f.box('trim', u, d / 2 + 0.05, z0 + 0.5, w + 0.34, d + 0.1, 0.12);
  f.box('wall', u, d / 2, z0 + 0.62, w, d, z1 - z0 - 0.62 - c);
  f.box('wall', u, d / 2 + 0.04, z0 + 0.62, w - 0.5, d + 0.08, z1 - z0 - 0.62 - c);
  f.box('trim', u, d / 2 + 0.03, z1 - c - 0.16, w + 0.12, d + 0.06, 0.09);
  f.shape('trim', halfIonic, u, d - 0.18, z1 - c, [w * 0.37, 0.27, c / 1.3]);
  f.box('trim', u, d / 2, z1 - c, w, d, c - 0.1);
}

// ——— Крилата към „Врабча“

/** Входът с двата прозореца над него: пиластри, корниз, фриз за надпис. */
function sideEntrance(f, [win, door], shop) {
  const c = (win + door) / 2, w = 6.5, ops = [];
  ops.push(redDoor(f, door, FLOOR, 1.7, 2.75, 2.2));
  const op = { u: win, z: 1.55, w: 1.75, h: 2.1 };
  glaze(f, op, { o: -0.24, frame: 'door', glass: shop ? 'lit' : 'glass', cols: 2, rows: [], t: 0.08 });
  ops.push(op);
  for (const o of ops) { trim(f, 'trim', o, 0.02, 0.16, 0, 0.08, 0); trim(f, 'trim', o, 0.16, 0.36, 0, 0.15, 0); }
  for (const u of [c - w / 2 + 0.2, c, c + w / 2 - 0.2]) f.box('trim', u, 0.09, 0, 0.42, 0.18, 4.05);
  f.box('cornice', c, 0.2, 4.05, w + 0.2, 0.4, 0.12); f.box('cornice', c, 0.27, 4.17, w + 0.4, 0.54, 0.13);
  f.box('rust', c, 0.28, 4.3, w + 0.44, 0.58, 0.05);
  f.box('wall', c, 0.07, 4.35, w - 0.1, 0.14, 0.8); f.box('cornice', c, 0.14, 5.12, w, 0.28, 0.13);
  // Вторият етаж е между лопатки, под корниз с фриз.
  const z = 5.38, h = 1.78;
  for (const u of [win, door]) ops.push(plainWindow(f, u, z, { bare: true, h, w: 1.5 }));
  for (const u of [win - 1.18, win + 1.18, door - 1.18, door + 1.18]) {
    f.box('trim', u, 0.08, z - 0.13, 0.36, 0.16, 0.12); f.box('trim', u, 0.06, z, 0.28, 0.12, h); f.box('trim', u, 0.09, z + h, 0.38, 0.18, 0.11);
  }
  f.box('trim', c, 0.08, z + h + 0.11, w - 0.35, 0.16, 0.18);
  f.box('wall', c, 0.05, z + h + 0.29, w - 0.45, 0.1, 0.42);
  f.box('cornice', c, 0.13, z + h + 0.71, w - 0.1, 0.26, 0.1); f.box('cornice', c, 0.19, z + h + 0.81, w + 0.1, 0.38, 0.12);
  return ops;
}

function south(P) {
  const west = P.wall([X.w, Y.wall], [X.pw, Y.wall]), east = P.wall([X.pe, Y.wall], [X.e, Y.wall]);
  const wu = [2.75, 5.75], eu = [4.65, 1.65];
  const rows = (f, us, list) => us.flatMap((u) => list.map((z) => plainWindow(f, u, z)));
  pierced(west, 'wall', 0, WEST - 1, [...rows(west, wu, [ROW.top, ROW.a, ROW.b, ROW.c]), ...sideEntrance(west, wu, false)]);
  pierced(east, 'wall', 0, WALLS, [...rows(east, eu, [ROW.a, ROW.b, ROW.c]), ...sideEntrance(east, eu, true)]);
  // Над каса „Билети“ има тъмночервен сенник.
  for (let i = 0; i < 9; i++) east.box('red', eu[0] - 1.05 + i * 0.262, 0.75, 3.62 - 0.05 * (i % 2), 0.25, 0.9, 0.34);
  // Над покрива на колонадата: стената на западното крило.
  const over = P.wall([X.pw, Y.wall], [X.in, Y.wall]);
  pierced(over, 'wall', MAIN, WEST - 1, spread(2, over.length - 1.6, 2).map((u) => plainWindow(over, u, 19.9, { h: 1.1 })));
  downpipe(west, west.length - 0.16, 0.2, WEST - 1.2, { mat: 'verdigris', o: 0.14, r: 0.08 });
  downpipe(east, 0.16, 0.2, MAIN - 1.3, { mat: 'verdigris', o: 0.14, r: 0.08 });
  return west;
}

// ——— Страничните и задната фасада

/** Към „Раковски“: по две оси в краищата и йонийски ред между тях, отгоре два прости етажа. */
function rakovski(P) {
  const f = P.wall([X.w, 6.3], [X.w, Y.wall]), L = f.length, us = spread(2.1, L - 2.3, 11), s = us[1] - us[0], ops = [];
  us.forEach((u, i) => {
    for (const z of [ROW.top, ROW.a, ROW.b, ROW.c]) ops.push(plainWindow(f, u, z, { bare: z < 13 && i > 1 && i < 9 }));
    ops.push(plainWindow(f, u, ROW.d, { hood: true }), plainWindow(f, u, ROW.g, { h: 2.1, w: 1.5 }));
  });
  pierced(f, 'wall', 0, WEST - 1, ops);
  for (let i = 1; i < 9; i++) giant(f, us[i] + s / 2, 4.55, 14.3, 1.05, 0.34);
  const a = us[1] + s / 2 - 0.75, b = us[8] + s / 2 + 0.75, c = (a + b) / 2;
  f.box('trim', c, 0.17, 14.3, b - a, 0.34, 0.42); f.box('trim', c, 0.2, 14.72, b - a + 0.05, 0.4, 0.2);
  f.box('cornice', c, 0.3, 14.92, b - a + 0.3, 0.6, 0.14); f.box('cornice', c, 0.36, 15.06, b - a + 0.45, 0.72, 0.12);
  f.box('cornice', L / 2, 0.16, 4.15, L, 0.32, 0.16); f.box('cornice', L / 2, 0.24, 4.31, L, 0.48, 0.14);
  f.box('trim', L / 2, 0.06, 0, L, 0.12, 0.95);
  // Ниското тяло към съседа: глуха южна стена, лопатки към улицата, остъклен горен етаж и керемиди.
  const x = -30.35, y0 = 6.3, y1 = 18.8, h = 16.4, front = P.wall([x, y1], [x, y0]), side = P.wall([x, y0], [X.w, y0]);
  const fu = [2.15, 6.25, 10.35];
  const lo = [ROW.g, ROW.d, ROW.c, ROW.b].flatMap((z) => fu.flatMap((u) => [-0.95, 0.95].map((d) => plainWindow(front, u + d, z, { w: 1.2 }))));
  pierced(front, 'wall', 0, h, lo);
  pierced(side, 'wall', 0, h, []);
  for (const u of [0.35, 4.2, 8.3, 12.15]) front.box('wall', u, 0.12, 0, 0.7, 0.24, h - 0.5);
  sweep(P, 'cornice', [[X.w, y1], [x, y1], [x, y0], [X.w, y0]].slice(1), [[0, h - 0.45], [0.14, h - 0.42], [0.2, h - 0.2], [0.5, h - 0.12], [0.5, h + 0.08], [0, h + 0.1]], { closed: false });
  const up = P.wall([x + 0.6, y1], [x + 0.6, y0 + 0.5]), us2 = P.wall([x + 0.6, y0 + 0.5], [X.w, y0 + 0.5]);
  pierced(up, 'wall', h, 19.0, fu.map((u) => plainWindow(up, u, h + 0.75, { w: 2.5, h: 1.45, bare: true })));
  pierced(us2, 'wall', h, 19.0, [plainWindow(us2, 1.55, h + 0.75, { w: 1.9, h: 1.45, bare: true })]);
  // Към съседната сграда на север: глуха стена до ската.
  P.wall([X.w, y1], [x, y1]).panel('plaster', [[0, 0], [X.w - x, 0], [X.w - x, h], [X.w - x - 0.6, h], [X.w - x - 0.6, 18.95], [0, 20.8]], -0.3, 0.3);
  for (const f2 of [front, side]) { f2.box('iron', f2.length / 2, 0.3, h + 0.95, f2.length, 0.05, 0.05); for (let u = 0.1; u < f2.length; u += 0.42) f2.box('iron', u, 0.3, h + 0.08, 0.03, 0.03, 0.9); }
  slope(P, 'rust', 'rust', [x - 0.35, y1, 19.0], [x - 0.35, y0 - 0.4, 19.0], [X.w, y0 - 0.4, 20.9], [X.w, y1, 20.9], { step: 0.42, r: 0.05 });
  quad(P, 'iron', [x - 0.35, y0 - 0.4, 18.97], [x - 0.35, y1, 18.97], [X.w, y1, 18.97], [X.w, y0 - 0.4, 18.97]);
  us2.panel('wall', [[-0.3, 18.98], [3.05, 18.98], [3.05, 20.85]], -0.1, 0.1);
}

/** Източната страна към паркинга: прости редове прозорци. */
function eastSide(P) {
  const list = [ROW.a, ROW.b, ROW.c, ROW.d, ROW.g];
  const a = P.wall([X.e, Y.wall], [X.e, Y.notch]), b = P.wall([X.e, Y.notch], [X.ee, Y.notch]), c = P.wall([X.ee, Y.notch], [X.ee, REAR]);
  const place = (f, us) => {
    pierced(f, 'wall', 0, WALLS, us.flatMap((u) => list.map((z) => plainWindow(f, u, z))));
    f.box('trim', f.length / 2, 0.06, 0, f.length, 0.12, 0.95);
  };
  place(a, spread(2.2, a.length - 1.75, 8)); place(b, [1.75, 4.6, 7.4]); place(c, spread(2.3, c.length - 2.6, 13));
  downpipe(a, a.length - 0.18, 0.2, MAIN - 1.3, { mat: 'iron', o: 0.16, r: 0.09 });
  downpipe(c, c.length / 2 + 0.2, 0.2, MAIN - 1.3, { mat: 'iron', o: 0.16, r: 0.08 });
  // Климатиците върху конзоли при ъгъла и двата служебни входа.
  a.box('white', 2.2, 0.62, 5.0, 2.6, 0.9, 1.5);
  for (const u of [1.5, 2.2, 2.9]) a.shape('iron', fan, u, 1.08, 5.75, [0.32, 0.04, 0.32]);
  for (const u of [1.2, 3.2]) a.box('iron', u, 0.55, 4.86, 0.1, 1.1, 0.12);
}
const fan = new THREE.CylinderGeometry(1, 1, 1, 18);

/** Гърбът към „Дондуков“: магазини под корниз с конзолки и осем пиластъра през пет етажа. */
function dondukov(P) {
  const f = P.wall([X.ee, REAR], [-8.45, REAR]), L = f.length, at = (x) => X.ee - x, d = 0.12;
  const px = [23.05, 19.2, 15.35, 11.5, 7.35, 3.5, -0.3, -4.05].map(at), wx = [25.35, 21.12, 17.28, 13.42, 9.42, 5.42, 1.6, -2.18, -6.45].map(at);
  const rows = [15.45, 12.6, 9.75, 6.9], ops = [], shops = [];
  for (const u of wx) {
    for (const z of rows) ops.push(plainWindow(f, u, z, { h: 1.72, w: 1.3 }));
    ops.push(plainWindow(f, u, 4.05, { h: 1.62, w: 1.3, hood: true }));
    const op = { u, z: 0.35, w: 2.5, h: 2.35 };
    glaze(f, op, { o: -0.24, frame: 'door', cols: 3, rows: [0.78], t: 0.08 });
    shops.push(op);
  }
  pierced(f, 'wall', 3.6, WALLS, ops);
  pierced(f, 'trim', 0, 3.6, shops);
  for (const u of px) { f.box('trim', u, 0.14, 0, 1.0, 0.28, 2.85); f.box('trim', u, 0.18, 2.6, 1.14, 0.36, 0.25); giant(f, u, 3.78, 17.02); }
  // Корнизът над магазините.
  f.box('trim', L / 2, 0.2, 2.85, L, 0.4, 0.28);
  for (const u of spread(0.4, L - 0.4, Math.round(L / 0.62))) f.box('cornice', u, 0.44, 3.14, 0.2, 0.46, 0.2);
  f.box('cornice', L / 2, 0.42, 3.34, L + 0.3, 0.84, 0.16); f.box('cornice', L / 2, 0.47, 3.5, L + 0.4, 0.94, 0.14);
  f.box('iron', L / 2, 0.47, 3.64, L + 0.42, 0.96, 0.03);
  f.box('trim', L / 2, d + 0.1, 17.02, L, 0.5, 0.3); f.box('trim', L / 2, d + 0.13, 17.32, L, 0.56, 0.26);
}

// ——— Сценичната кула

function stage(P) {
  const x0 = -14.5, x1 = 14.5, y0 = 1, y1 = 22.4, ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0 = MAIN - 0.6;
  const e = 1.2, eave = STAGE, rise = APEX - eave;
  const [front, right, back, left] = ring.map((a, i) => P.wall(a, ring[(i + 1) % 4]));
  const small = (f, us, zs) => us.flatMap((u) => zs.map((z) => { const op = { u, z, w: 1.0, h: 1.35 }; glaze(f, op, { o: -0.24, frame: 'white', cols: 2, rows: [], t: 0.07 }); trim(f, 'trim', op, 0.02, 0.14, 0, 0.05); return op; }));
  pierced(front, 'plaster', z0, STAGE - 1, small(front, [front.length - 2.2], [22.3, 25.1]));
  pierced(right, 'plaster', z0, STAGE - 1, small(right, spread(2.4, right.length - 2.4, 5), [22.3, 25.1]));
  pierced(back, 'plaster', z0, STAGE - 1, small(back, [2.2, 9, 20, 26.8], [22.3]));
  pierced(left, 'plaster', z0, STAGE - 1, []);
  // Ъгловите лопатки и поясът под корниза.
  for (const f of [front, right, back, left]) for (const u of [0.75, f.length - 0.75]) { f.box('trim', u, 0.07, z0, 1.5, 0.14, STAGE - 1.2 - z0); f.box('trim', u, 0.12, STAGE - 1.62, 1.66, 0.24, 0.24); }
  for (const f of [front, right, back, left]) f.box('trim', f.length / 2, 0.08, STAGE - 2.5, f.length, 0.16, 0.2);
  crown(P, ring, STAGE, { parapet: 0, cover: 'metal', closed: true });
  // Фронтоните с наклонените корнизи.
  const half = 14.5 + e, a = Math.atan2(rise, half);
  for (const f of [front, back]) {
    const m = f.length / 2;
    f.panel('plaster', [[m - half + 1.0, eave], [m + half - 1.0, eave], [m, APEX - 0.55]], -0.05, 0.1);
    for (const s of [-1, 1]) {
      const rake = (lo, hi, o, d, mat) => f.panel(mat, s > 0 ? [[m + half, eave + lo], [m + half, eave + hi], [m, APEX + hi], [m, APEX + lo]] : [[m, APEX + lo], [m, APEX + hi], [m - half, eave + hi], [m - half, eave + lo]], o, d);
      rake(-0.62, -0.42, -0.05, 0.3, 'trim'); rake(-0.42, 0.0, -0.05, 1.29, 'cornice');
      for (let k = 1; k < 15; k++) {
        const q = k / 15.2;
        f.parts.add('cornice', modillion, f.matrix(m + s * half * (1 - q), 0.1, eave + rise * q - 0.42).multiply(new THREE.Matrix4().makeRotationY(s * a)));
      }
    }
  }
  // Светлият ламаринен покрив с билото по Y, капаците и пътеката напреко.
  const E = half + 0.05, ya = y0 - e - 0.05, yb = y1 + e + 0.05, z = eave + 0.04, t = APEX + 0.06;
  slope(P, 'pale', 'metal', [E, ya, z], [E, yb, z], [0, yb, t], [0, ya, t], { step: 0.68, r: 0.024 });
  slope(P, 'pale', 'metal', [-E, yb, z], [-E, ya, z], [0, ya, t], [0, yb, t], { step: 0.68, r: 0.024 });
  P.rod('metal', [0, ya, t], [0, yb, t], 0.11);
  const on = (x) => t - (Math.abs(x) / E) * (t - z), tilt = (mat, x, y, w, d, h) => P.add(mat, box1, new THREE.Matrix4().makeTranslation(x, y, on(x) + h / 2).multiply(new THREE.Matrix4().makeRotationY(Math.sign(x) * a)).scale(new THREE.Vector3(w, d, h)));
  for (const [x, y] of [[-4.6, 11.5], [4.6, 11.5]]) { tilt('metal', x, y, 3.0, 3.4, 0.22); tilt('pale', x, y, 2.7, 3.1, 0.28); }
  for (const [x, y] of [[13, 3.4], [12.2, 9.2], [11.6, 15.6]]) { tilt('metal', x, y, 1.0, 1.5, 0.3); tilt('glass', x, y, 0.8, 1.3, 0.34); }
  tilt('rust', -7.4, 9, 1.6, 0.8, 0.5); tilt('plaster', -11.6, 1.3, 2.6, 1.0, 0.5);
  for (const s of [-1, 1]) for (const zz of [0.18, 0.4]) P.rod('iron', [s * 15.2, 6, on(15.2) + zz], [0, 9.4, t + zz], 0.035);
  for (const [x, y, h] of [[-12.6, 2.6, 5], [-12, 4.4, 3.4], [0, 8, 1.6]]) P.rod('iron', [x, y, on(x)], [x, y, on(x) + h], 0.03);
}
const box1 = new THREE.BoxGeometry(1, 1, 1);

// ——— Останалите покриви

/** Капандура (покривен прозорец) върху наклонена равнина: наклонът е slopeY около X или slopeX около Y. */
function skylight(P, x, y, z, w, d, { ry = 0, rx = 0, mat = 'metal' } = {}) {
  const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(rx));
  P.add(mat, box1, m.clone().scale(new THREE.Vector3(w + 0.22, d + 0.22, 0.2)));
  P.add('glass', box1, m.clone().scale(new THREE.Vector3(w, d, 0.28)));
  P.add('white', box1, m.clone().scale(new THREE.Vector3(0.07, d, 0.31)));
}

function roofs(P) {
  // Западното крило: сив мушамен покрив с било навътре, двойни капандури с климатици.
  const w0 = X.w + 0.9, wy = Y.wall + 0.9, wn = 18.8, lo = WEST + 0.95, hi = WEST + 2.5, r = -17.6, back = WEST + 1.75, rs = Y.wall + 7.6;
  quad(P, 'felt', [w0, wn, lo], [w0, wy, lo], [r, rs, hi], [r, wn, hi]);
  quad(P, 'felt', [w0, wy, lo], [X.in, wy, lo], [r, rs, hi]);
  quad(P, 'felt', [X.in, wy, lo], [X.in, wn, back], [r, wn, hi], [r, rs, hi]);
  P.rod('iron', [r, rs, hi], [r, wn, hi], 0.05);
  const inner = P.wall([X.in, Y.wall], [X.in, wn]), north = P.wall([X.in, wn], [X.w, wn]);
  pierced(inner, 'plaster', 17, lo, []);
  inner.panel('plaster', [[0.9, lo], [inner.length, lo], [inner.length, back]], -0.3, 0.3);
  pierced(north, 'plaster', 0, lo, []);
  north.panel('plaster', [[0, lo], [north.length - 0.9, lo], [north.length - (r - X.w), hi], [0, back]], -0.3, 0.3);
  const ry = -Math.atan2(hi - lo, r - w0);
  for (let i = 0; i < 11; i++) {
    const y = -26.5 + i * 4.15, x = -22.3, z = lo + (x - w0) * (hi - lo) / (r - w0) + 0.06;
    for (const q of [-0.62, 0.62]) skylight(P, x + q, y, z + q * 0.18, 1.05, 1.7, { ry });
    P.box('white', x + 1.95, y + 0.7, z + 0.2, 0.36, 0.95, 0.75); P.box('iron', x + 1.95, y + 0.7, z + 0.05, 0.3, 0.8, 0.18);
  }
  for (const x of [-22.4, -19.6, -16.6]) skylight(P, x, wy + 1.7, lo + 0.42, 0.95, 1.2, { rx: Math.atan2(hi - lo, rs - wy) });
  P.box('plaster', -24.6, -28.6, lo, 0.9, 1.5, 1.9); P.box('metal', -24.6, -28.6, lo + 1.9, 1.1, 1.7, 0.14); P.column('metal', -24.9, -26.9, lo, 0.24, 1.5);
  P.box('red', -14.2, -1.8, back - 0.2, 1.8, 1.5, 1.4); P.box('metal', -13.2, 0.2, back - 0.3, 3, 2.2, 1.7);

  // Над фоайето: два реда ръждива ламарина с по пет капандури.
  const top = MAIN + 0.55, a0 = Y.ent + 0.9, a1 = -28.8, a2 = -22.2, c = X.court;
  slope(P, 'rust', 'rust', [X.in, a0, top - 0.2], [c, a0, top - 0.2], [c, a1, top + 0.75], [X.in, a1, top + 0.75], { step: 0.85 });
  const riser = P.wall([X.in, a1], [c, a1]);
  riser.box('gold', riser.length / 2, -0.1, top + 0.7, riser.length, 0.2, 0.5);
  slope(P, 'rust', 'rust', [X.in, a1, top + 1.2], [c, a1, top + 1.2], [c, a2, top + 1.95], [X.in, a2, top + 1.95], { step: 0.85 });
  const rear = P.wall([c, a2], [X.in, a2]);
  rear.box('plaster', rear.length / 2, -0.12, 17, rear.length, 0.24, top + 1.95 - 17);
  for (const x of spread(-10.5, 2.4, 5)) { skylight(P, x, -31.4, top + 0.42, 0.85, 1.7, { rx: 0.17 }); skylight(P, x, -25.4, top + 1.66, 0.85, 1.35, { rx: 0.11 }); }
  // Светлият навес при западното крило.
  slope(P, 'pale', 'metal', [X.pw + 0.8, a0, top - 0.1], [X.in, a0, top - 0.1], [X.in, Y.wall, top + 0.5], [X.pw + 0.8, Y.wall, top + 0.5], { step: 1.6 });

  // Червеният покрив на залата, хлътнал между крилата.
  const g = [X.in, a2, c, -4.4], z = MAIN - 0.55, m = [(g[0] + g[2]) / 2, (g[1] + g[3]) / 2 + 2, z + 0.75];
  const q = [[g[0], g[1], z], [g[2], g[1], z], [g[2], g[3], z + 0.2], [g[0], g[3], z + 0.2]];
  q.forEach((p, i) => quad(P, 'red', p, q[(i + 1) % 4], m));
  for (const [x, y] of [[-6.6, -9], [-1.9, -9], [-4.2, -18]]) { P.box('rust', x, y, z + 0.3, 1.1, 0.75, 0.75); P.box('iron', x, y, z + 1.05, 1.2, 0.85, 0.06); }
  // Към сцената: две стъпала с осветени прозорци.
  const step = (y, z0, z1, n, wide, mat) => {
    const f = P.wall([X.in, y], [c, y]), us = spread(1.8, f.length - 1.8, n);
    pierced(f, 'plaster', z0, z1, us.map((u) => { const op = { u, z: z0 + (z1 - z0) * 0.28, w: wide, h: (z1 - z0) * 0.52 }; glaze(f, op, { o: -0.2, glass: mat, frame: 'white', cols: 2, rows: [], t: 0.06 }); return op; }));
  };
  step(-4.4, z, 20.8, 5, 1.3, 'lit');
  slope(P, 'metal', 'iron', [X.in, -4.75, 20.75], [c, -4.75, 20.75], [c, -2.9, 21.5], [X.in, -2.9, 21.5], { step: 0.7 });
  step(-2.9, 21.4, 22.7, 4, 1.0, 'glass');
  slope(P, 'metal', 'iron', [X.in, -3.2, 22.65], [c, -3.2, 22.65], [c, 1, 23.9], [X.in, 1, 23.9], { step: 0.7 });

  // Източното крило: ламаринен покрив с фалцове, било по Y и чупка към „Врабча“.
  const E = X.e - 0.9, base = MAIN + 0.95, ridge = MAIN + 2.7, rx = 10.6, s0 = Y.wall + 0.9, s1 = 1;
  slope(P, 'metal', 'iron', [E, s0, base], [E, Y.notch, base], [rx, Y.notch + 1, ridge], [rx, s0 + 6.6, ridge]);
  slope(P, 'metal', 'iron', [c, s1, base + 0.7], [c, s0 + 1, base + 0.7], [rx, s0 + 6.6, ridge], [rx, s1, ridge]);
  slope(P, 'metal', 'iron', [c, s0, base + 0.1], [E, s0, base], [rx, s0 + 6.6, ridge]);
  slope(P, 'metal', 'iron', [c, a0, base], [X.pe - 0.9, a0, base], [X.pe - 0.9, s0 + 0.4, base + 0.25], [c, s0 + 0.4, base + 0.25]);
  quad(P, 'metal', [c, s0 + 1, base + 0.7], [c, s0, base + 0.1], [rx, s0 + 6.6, ridge]);
  P.rod('iron', [rx, s0 + 6.6, ridge], [rx, s1, ridge], 0.06); P.rod('iron', [E, s0, base], [rx, s0 + 6.6, ridge], 0.05);
  const wellE = P.wall([c, 1], [c, a0]);
  wellE.box('plaster', wellE.length / 2, -0.12, 17, wellE.length, 0.24, base + 0.7 - 17);
  for (const [x, y, w, d, h] of [[5.4, -5.2, 2.4, 1.8, 1.9], [8.6, -4.0, 2.6, 2.2, 2.4], [12.6, -14.5, 1.5, 3.4, 1.0]]) { P.box('plaster', x, y, base + 0.6, w, d, h); P.gableRoof('metal', x, y, base + 0.6 + h, d + 0.6, w + 0.6, 0.55, Math.PI / 2); }
  P.box('rust', 9.4, -12.4, ridge - 0.5, 1.6, 0.5, 0.75); skylight(P, 14.6, -20.6, base + 0.72, 2, 1.7, { ry: Math.atan2(ridge - base, E - rx), mat: 'pale' });

  // Тялото на изток от сцената и сградата към „Дондуков“.
  const N = REAR - 0.9, F = X.ee - 0.9, n0 = Y.notch + 0.9, sx = 14.5, h1 = MAIN + 3.6;
  slope(P, 'metal', 'iron', [F, n0, base], [F, 21.6, base], [sx, 21.6, h1], [sx, n0 + 7, h1]);
  slope(P, 'metal', 'iron', [X.e - 0.9, n0, base], [F, n0, base], [sx, n0 + 7, h1]);
  quad(P, 'metal', [sx, n0 + 7, h1], [sx, s1 - 5, base + 0.6], [X.e - 0.9, n0, base]);
  quad(P, 'metal', [rx, Y.notch + 1, ridge], [X.e - 0.9, Y.notch, base], [sx, s1, base + 0.7], [rx, s1, ridge]);
  P.rod('iron', [F, n0, base], [sx, n0 + 7, h1], 0.05); skylight(P, 20.4, -1.6, base + 1.35, 1.3, 1.5, { ry: 0.28 });
  const yr = 29.6, zr = MAIN + 2.6;
  slope(P, 'metal', 'iron', [F, N, base], [-8.45, N, base], [-8.45, yr, zr], [F - 6, yr, zr]);
  slope(P, 'metal', 'iron', [-8.45, 21.6, base + 0.4], [F, 21.6, base], [F - 6, yr, zr], [-8.45, yr, zr]);
  slope(P, 'metal', 'iron', [F, 21.6, base], [F, N, base], [F - 6, yr, zr]);
  P.rod('iron', [-8.45, yr, zr], [F - 6, yr, zr], 0.06);
  for (const x of [-4, 6, 16]) { P.box('plaster', x, yr - 2.2, zr - 0.8, 1.1, 0.8, 1.9); P.box('metal', x, yr - 2.2, zr + 1.1, 1.3, 1, 0.1); }
  // Стъпаловидният северозападен ръб към съседната сграда: глухи стени и плосък покрив.
  const nw = [[-8.45, REAR], [-8.5, 27.6], [-15.4, 27.6], [-15.3, 24.25], [-18.7, 24.2], [-18.7, 18.8]];
  for (let i = 0; i + 1 < nw.length; i++) { const f = P.wall(nw[i], nw[i + 1]); pierced(f, 'plaster', 0, base, []); f.box('metal', f.length / 2, 0, base, f.length, 0.4, 0.08); }
  const gable = P.wall([-8.45, N], [-8.45, 21.6]);
  gable.panel('plaster', [[0, base - 0.1], [gable.length, base + 0.3], [N - yr, zr]], -0.1, 0.1);
  P.prism('felt', [[[-18.7, 18.8], [-14.4, 18.8], [-14.4, 21.6], [-8.4, 21.6], [-8.4, 27.6], [-15.4, 27.6], [-15.3, 24.25], [-18.7, 24.2]]], base - 0.4, 0.3);
  P.box('plaster', -13.2, 25.6, base - 0.2, 2.6, 2.6, 2.4); P.box('metal', -13.2, 25.6, base + 2.2, 2.9, 2.9, 0.12);
}

export function build() {
  const P = new Parts(palette);
  ashlar(P.materials.wall, { course: 0.62, block: 1.5, joint: 0.012, tint: 0.075, dark: 0.17 });
  portico(P);
  const west = south(P);
  rakovski(P);
  eastSide(P);
  dondukov(P);
  crown(P, [[X.pw, Y.wall], [X.pw, Y.ent], [X.pe, Y.ent], [X.pe, Y.wall], [X.e, Y.wall], [X.e, Y.notch], [X.ee, Y.notch], [X.ee, REAR], [-8.45, REAR]], MAIN);
  crown(P, [[X.w, 18.8], [X.w, Y.wall], [X.in, Y.wall]], WEST);
  // Стената между прозорците и конзолите.
  for (const [a, b, z] of [[[X.pe, Y.wall], [X.e, Y.wall], WALLS], [[X.e, Y.wall], [X.e, Y.notch], WALLS], [[X.e, Y.notch], [X.ee, Y.notch], WALLS], [[X.ee, Y.notch], [X.ee, REAR], WALLS], [[X.ee, REAR], [-8.45, REAR], WALLS]]) {
    const f = P.wall(a, b); f.box('wall', f.length / 2, -0.17, z, f.length, 0.34, 0.75);
  }
  for (const [a, b] of [[[X.w, 18.8], [X.w, Y.wall]], [[X.w, Y.wall], [X.in, Y.wall]]]) { const f = P.wall(a, b); f.box('wall', f.length / 2, -0.17, WEST - 1, f.length, 0.34, 0.6); }
  const hidden = P.wall([X.w, 18.8], [X.w, 6.3]);
  pierced(hidden, 'wall', 18, WEST - 1, []);
  stage(P);
  roofs(P);
  const body = P.build({ indexed: true });
  if (typeof document !== 'undefined') inscription(body, west, 'БЪЛГАРСКИ ЗЕМЕДЕЛСКИ НАРОДЕН СЪЮЗ', 4.25, 0.115, 7.66, 5.9, 0.42, '#a07c36', '700 54px "Trebuchet MS", Arial, sans-serif');
  body.rotation.z = AXIS * Math.PI / 180;
  const model = new THREE.Group();
  model.add(body);
  return model;
}
