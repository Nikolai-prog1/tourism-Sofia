// Министерски съвет (1950-те), източната половина на северната сграда на Ларгото. Главният вход
// с портика гледа на юг към жълтите павета, на запад е долепен ЦУМ, а между тях е затворен двор,
// в който се влиза през двата прохода в западния край на аркадата.
//
// Планът е от кадастралния контур. Южната фасада е измерена с общо решение за четири снимки от
// Commons (средна грешка 1,1 px при ширина 1000 px): гранит до 9,2 м, междинен корниз на 22,1 м,
// главен корниз на 31,1 м и връх на фронтона на 33,6 м над тротоара. Дворът е по снимки оттам, а
// покривът, светликът и по-тясното северно крило са по ортофото. По преценка са северната
// фасада, източната след съседа и стените на светлика.
// Общите части за Ларгото са в largo-parts.js, а своите на сградата – в council-parts.js
// и council-detail.js (леки стени и дограма, капители и релефи).
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, spread } from './kit.js?v=b5f5cdc6';
import { ashlar, contour, downpipe, quad, sweep, tricolor } from './facade-parts.js?v=b5f5cdc6';
import { BASE, CAP, DECK, EAVE, FLOORS, PLINTH, RADIUS, SPRING, arcade, arched, brackets, cornice, court, hipped, ledge, loggia, middle, niche, nicheTrim, pair, porch, portal, stairTower, strips, waist, wide } from './council-parts.js?v=b5f5cdc6';
import { glaze, pane, pierced, plainWindow, stones } from './council-detail.js?v=b5f5cdc6';
import { rooflight, rustic, vault } from './largo-parts.js?v=b5f5cdc6';

const AXIS = -12.3;
export const view = { bearing: 338, pitch: 58, maxZoom: 17.9 };

const palette = {
  wall: { color: '#d9d4c6', roughness: 0.9 }, trim: { color: '#dcd7ca', roughness: 0.88 }, ornament: { color: '#c3b9a3', roughness: 0.92 }, plaster: { color: '#d3cbb8', roughness: 0.93 },
  granite: { color: '#8c7f77', roughness: 0.88 }, boss: { color: '#85776e', roughness: 0.96 }, dark: { color: '#2a2725', roughness: 0.55 },
  glass: { color: '#6b7a80', roughness: 0.3, metalness: 0.12 }, frame: { color: '#ebe9e2', roughness: 0.6 }, shop: { color: '#39434a', roughness: 0.3, metalness: 0.15 }, bronze: { color: '#5b452c', roughness: 0.5, metalness: 0.3 },
  roof: { color: '#c4c7c2', roughness: 0.62, metalness: 0.12 }, zinc: { color: '#9ba09e', roughness: 0.6, metalness: 0.15 }, dome: { color: '#d6c7a2', roughness: 0.45 }, iron: { color: '#d8d9d6', roughness: 0.5 },
  gold: { color: '#c79a3e', roughness: 0.4, metalness: 0.35 }, navy: { color: '#2c3a4a', roughness: 0.55 }, brick: { color: '#8f4a37', roughness: 0.9 },
  red: { color: '#a8323a', side: THREE.DoubleSide }, blue: { color: '#2b4a9b', side: THREE.DoubleSide }, white: { color: '#e6e4dc', side: THREE.DoubleSide }, green: { color: '#2f7350', side: THREE.DoubleSide },
};

const SW = [-92.3, -58.12], SE = [15.5, -58.8], NE = [15.5, 22.6], NORTH = 26.6;
const PORCH = [-9.1, 7.62], FRONT = -61.4, MID = -0.74;
const STEP = 3.44, windowX = (i) => -11.58 - STEP * i, archX = (i) => -13.5 - 2 * STEP * i * 1.0029;
const u = (x) => x - SW[0];

/** Галерията зад аркадата: гръб с арковидни витрини, таван, под и двата прохода към двора. */
function gallery(f, us, { from, to, deep = 4.6, open = [] }) {
  const g = f.wall(0, -deep, f.length, -deep), closed = us.filter((q) => !open.includes(q)), ops = closed.map((q) => ({ u: q, z: 0.5, w: 3.1, h: 5.9, top: 'arch' }));
  arched(g, 'granite', 7.7, open, { from, to, depth: 0.4, holes: ops });
  ops.forEach((op, i) => { glaze(g, op, { o: -0.25, glass: 'shop', frame: i % 3 === 1 ? 'bronze' : 'frame', cols: i % 3 === 1 ? 2 : 3, rows: [0.42, 0.68], t: 0.1 }); });
  f.box('plaster', (from + to) / 2, -deep / 2 - 0.4, 7.62, to - from, deep, 0.16); f.box('granite', (from + to) / 2, -deep / 2, 0, to - from, deep, 0.05);
  for (const q of [from, to]) f.box('granite', q, -deep / 2 - 0.4, 0, 0.3, deep - 0.6, 7.7);
}

function south(P) {
  const f = P.wall(SW, SE), wins = Array.from({ length: 24 }, (_, i) => u(windowX(i))), us = Array.from({ length: 12 }, (_, i) => u(archX(i)));
  const a = u(PORCH[0]), b = u(PORCH[1]), east = u(11.6);
  middle(f, wins, { to: a + 0.4 }); middle(f, [east], { from: b - 0.4 });
  loggia(f, wins, Array.from({ length: 24 }, (_, i) => u(windowX(i) + STEP / 2)), { from: 0, to: a + 0.4 });
  f.box('wall', 0.2, -0.45, DECK, 0.4, 0.9, CAP - DECK);
  pierced(f, 'wall', DECK - 0.1, EAVE - 0.5, pair(f, east, { hood: true }), { depth: 0.36, from: b - 0.4 });
  arcade(f, us, { to: a + 0.2 }); arcade(f, [u(11.62)], { from: b - 0.2 });
  gallery(f, us, { from: 0.2, to: a, open: us.slice(-2) });
  brackets(f, { from: 0.1, to: a - 0.1 }); brackets(f, { from: b + 0.1, to: f.length - 0.1 });
  // Проходите към двора: сводове и стени между тях.
  for (const q of us.slice(-2)) vault(f, 'granite', q, SPRING, RADIUS, -4.9, -11.1);
  const cuts = [0.15, us[11] - RADIUS, us[11] + RADIUS, us[10] - RADIUS, us[10] + RADIUS, us[10] + RADIUS + 0.6];
  for (let i = 0; i < 6; i += 2) f.box('granite', (cuts[i] + cuts[i + 1]) / 2, -8, 0, cuts[i + 1] - cuts[i], 6.3, SPRING);
  f.box('granite', (cuts[1] + cuts[4]) / 2, -8, 0, cuts[4] - cuts[1], 6.3, 0.05);
  // Източната ниша: гръб с кръгъл прозорец и врата.
  const g = f.wall(b, -4.4, f.length, -4.4); g.box('granite', g.length / 2, -0.2, 0, g.length, 0.4, 7.7); g.box('plaster', g.length / 2, 2, 7.62, g.length, 4.4, 0.16); g.box('granite', g.length / 2, 2, 0, g.length, 4.4, 0.05);
  g.parts.own('granite', new THREE.TorusGeometry(0.62, 0.1, 6, 24).rotateX(Math.PI / 2), g.matrix(5.4, 0.04, 5.2)); g.parts.own('shop', new THREE.CylinderGeometry(0.6, 0.6, 0.06, 24), g.matrix(5.4, 0.02, 5.2));
  glaze(g, { u: 5.4, z: 1.7, w: 1.3, h: 1.1 }, { o: 0.05, glass: 'shop' }); glaze(g, { u: 2.4, z: 0.06, w: 1.7, h: 3 }, { o: 0.05, glass: 'shop', frame: 'bronze', rows: [0.75] });
  downpipe(f, b + 0.5, BASE + 0.1, 20.9, { mat: 'zinc', o: 0.09, r: 0.05, hopper: false });
}

function portico(P) {
  // Гранитният ризалит с портала, двете ниши и страните му.
  const f = P.wall([PORCH[0], FRONT + 0.1], [PORCH[1], FRONT + 0.1]), c = MID - PORCH[0], niches = [c - 5.5, c + 5.5].map(niche);
  arched(f, 'granite', BASE - 0.2, [c], { r: 1.92, spring: 4.73, depth: 0.5, holes: niches });
  const cut = (z) => niches.map((q) => ({ u: q.u, half: z ? 1.0 : 0.56, ...(z ? { spring: q.z + q.h - q.w / 2 } : { z0: 0.7, z1: 3.4 }) }));
  rustic(f, 'boss', PLINTH, 3.46, [{ u: c, half: 2.86, z0: 0, z1: 5 }, ...cut(0)], { course: 0.54, block: 1.0, out: 0.21, stones });
  rustic(f, 'boss', 3.46, 8.3, [{ u: c, half: 2.86, z0: 0, z1: 4.73 }, { u: c, half: 4.06, spring: 4.73 }, ...cut(1).map((q) => ({ ...q, spring: 3.46 }))].flatMap((q) => (q.half === 4.06 ? [{ u: c, half: 4.06, z0: 4.75, z1: 5.4 }, { u: c, half: 3.75, z0: 5.4, z1: 6.5 }, { u: c, half: 3.1, z0: 6.5, z1: 7.55 }, { u: c, half: 2.0, z0: 7.55, z1: 8.4 }] : [q])), { course: 0.54, block: 1.0, out: 0.21, stones });
  for (const op of niches) nicheTrim(f, op);
  for (const s of [-1, 1]) { const x = c + s * (f.length / 4 + 1.43); f.box('granite', x, 0.02, 0, f.length / 2 - 2.86, 0.4, PLINTH - 0.08); f.box('granite', x, -0.02, PLINTH - 0.08, f.length / 2 - 2.86, 0.36, 0.08); }
  portal(f, c);
  for (const [a, b] of [[[PORCH[0], -58.4], [PORCH[0], FRONT + 0.1]], [[PORCH[1], FRONT + 0.1], [PORCH[1], -58.4]]]) { const g = P.wall(a, b); g.box('granite', g.length / 2, -0.2, 0, g.length, 0.4, BASE - 0.2); g.box('granite', g.length / 2, 0.02, 0, g.length + 0.1, 0.36, PLINTH); rustic(g, 'boss', PLINTH, 8.3, [], { course: 0.54, block: 1.1, out: 0.21, stones }); }
  porch(P, P.wall([PORCH[0], FRONT], [PORCH[1], FRONT]), c, 2.1);
  // Трите пилона пред входа и знамето над фронтона.
  for (const [x, colors] of [[-8.1, ['white', 'green', 'red']], [-6.0, null], [-3.9, ['blue']]]) {
    if (colors) tricolor(P, x, -63.0, 0, 7.9, { size: 1.15, dir: 0.5, colors, pole: 'iron', r: 0.05 }); else { P.rod('iron', [x, -63.0, 0], [x, -63.0, 7.9], 0.05); P.world.sphere('gold', x, -63.0, 7.95, 0.09); }
    P.column('iron', x, -63.0, 0, 0.14, 0.16);
  }
  for (let k = 0; k < 12; k++) {
    // Звездите следват вълната на платното от tricolor.
    const a = (k * Math.PI) / 6, q = 0.5 + 0.2 * Math.cos(a), side = 0.13 * 1.15 * Math.sin(q * 7.2 + 0.4) * Math.sqrt(q), z = 7.22 + 0.36 * Math.sin(a) - 0.16 * 1.15 * q * q;
    P.at('gold', new THREE.OctahedronGeometry(1), -3.9 + Math.cos(0.5) * 1.84 * q - Math.sin(0.5) * side, -63.0 + Math.sin(0.5) * 1.84 * q + Math.cos(0.5) * side, z, [0.05, 0.05, 0.05]);
  }
  tricolor(P, MID, -59.6, 33, 9.4, { size: 1.6, dir: 0.4, pole: 'iron', r: 0.07 });
}

/** Обикновена стена: гранитна основа с прозорци и пет реда над нея. */
function plain(P, a, b, us, { base = 'granite', low = us, from = 0 } = {}) {
  const f = P.wall(a, b), tops = us.flatMap((q) => pairOf(f, q));
  middle(f, us, { carved: false, from }); pierced(f, 'wall', DECK - 0.1, EAVE - 0.5, tops, { depth: 0.36, from });
  brackets(f, { rich: false, from: from + 0.2, to: f.length - 0.2 });
  if (!base) return f;
  const ops = low.map((q) => ({ u: q, z: 1.4, w: 1.9, h: 3.4 }));
  pierced(f, base, 0, BASE, ops, { depth: 0.45, from }); for (const op of ops) glaze(f, op, { o: -0.32, glass: 'shop', rows: [0.7] });
  rustic(f, base === 'granite' ? 'boss' : base, PLINTH, 8.3, ops.map(({ u: q, z, w, h }) => ({ u: q, half: w / 2 + 0.1, z0: z, z1: z + h })), { course: 0.54, block: 1.4, out: 0.16, from, stones }); f.box('granite', (from + f.length) / 2, 0.08, 0, f.length - from, 0.2, PLINTH);
  return f;
}
function pairOf(f, q) {
  const ops = [{ u: q, w: 1.36, ...FLOORS.five }, { u: q, w: 1.36, ...FLOORS.six }];
  for (const op of ops) plainWindow(f, op);
  return ops;
}

function outer(P) {
  // Изток: първата ос е с арка към галерията, а след съседната сграда стената е обикновена.
  const L = NE[1] - SE[1], us = Array.from({ length: 23 }, (_, i) => 2.75 + STEP * i).filter((q) => q < L - 1.6), f = plain(P, SE, NE, us, { base: null });
  arcade(f, [2.95], { to: 6.2, r: 1.75, ring: 0.6 });
  const ops = us.filter((q) => q > 20).map((q) => ({ u: q, z: 1.4, w: 1.9, h: 3.4 })); pierced(f, 'granite', 0, BASE, ops, { depth: 0.45, from: 6.2 }); for (const op of ops) glaze(f, op, { o: -0.32, glass: 'shop', rows: [0.7] });
  rustic(f, 'boss', PLINTH, 8.3, ops.map(({ u: q, z, w, h }) => ({ u: q, half: w / 2 + 0.1, z0: z, z1: z + h })), { course: 0.54, block: 1.6, stones, out: 0.16, from: 20 });
  plain(P, NE, [4.2, 22.4], [2.2, 5.65, 9.1]);
  plain(P, [4.2, 22.4], [4.2, 34], [3.2, 7.6]); plain(P, [4.2, 34], [-5.8, 34], [2.0, 5.0, 8.0]); plain(P, [-5.8, 34], [-5.8, NORTH], [3.8], { low: [] });
  plain(P, [-5.8, NORTH], [SW[0], NORTH], Array.from({ length: 25 }, (_, i) => 2 + STEP * i), { base: null });
  // Ниският корпус пред северното крило.
  const n = P.wall([-5.8, 33.0], [-92.0, 33.4]), low = Array.from({ length: 12 }, (_, i) => ({ u: 4.6 + 2 * STEP * i, z: 1.0, w: 3.6, h: 4.6 }));
  pierced(n, 'granite', 0, BASE, low, { depth: 0.45 }); for (const op of low) glaze(n, op, { o: -0.32, glass: 'shop', cols: 3, rows: [0.7] });
  rustic(n, 'boss', PLINTH, 8.3, low.map(({ u: q, z, w, h }) => ({ u: q, half: w / 2 + 0.1, z0: z, z1: z + h })), { course: 0.54, block: 1.6, stones, out: 0.16 });
  P.box('zinc', -49, 29.9, BASE - 0.1, 86.4, 6.9, 0.12); const w = P.wall([-92.0, 33.4], [-92.0, NORTH]); w.box('granite', w.length / 2, -0.2, 0, w.length, 0.4, BASE);
}

function yard(P) {
  const line = (from, to, n) => spread(from, to, n), y0 = -40.6, y1 = 15.85, X = [-15.1, -72.8, -79.1], back = -46.6;
  court(P, [X[0], y0], [X[1], y0], line(2.2, 55.9, 16)); court(P, [-15.35, y1], [X[0], y0], line(4.2, 52.25, 15)); court(P, [-73.2, y1], [-15.35, y1], line(1.95, 55.6, 16));
  stairTower(P, [X[1], -36.5], [X[2], -36.5], [[X[1], y0], [X[1], -36.5]], [[X[2], -36.5], [X[2], back]]);
  stairTower(P, [-79.6, 11.3], [-73.1, 11.3], [[-79.6, 21.8], [-79.6, 11.3]], [[-73.1, 11.3], [-73.15, y1]]);
  // Стените с по два прохода; северните проходи са затворени отзад.
  for (const [a, b, at] of [[[X[2], back], [SW[0], back], [archX(10), archX(11)].map((x) => X[2] - x)], [[SW[0], 21.8], [-79.6, 21.8], [3.1, 9.7]]]) {
    const wins = at[0] > 3.2 ? [windowX(21), windowX(22)].map((x) => X[2] - x) : [5.2, 8.64], f = court(P, a, b, wins, { ground: false });
    arcade(f, at, { mats: ['trim', 'wall'], ring: 0.5 });
    if (at[0] < 3.2) for (const q of at) { vault(f, 'granite', q, SPRING, RADIUS, -0.8, -3.6); f.panel('shop', contour({ u: q, z: 0, w: 4.2, h: SPRING + RADIUS, top: 'arch' }), -3.7, 0.1); for (const s of [-1, 1]) f.box('granite', q + s * 2.2, -2.2, 0, 0.2, 2.9, SPRING); }
  }
  // Светликът между източното и средното крило с остъклените куполчета над първия етаж.
  const [a, b, c, d] = [-4.1, 5.3, -38, 10.5], floors = Object.values(FLOORS);
  for (const [p, q] of [[[a, c], [a, d]], [[a, d], [b, d]], [[b, d], [b, c]], [[b, c], [a, c]]]) {
    const f = P.wall(p, q), n = Math.floor((f.length - 1.6) / STEP) + 1; f.box('plaster', f.length / 2, -0.15, BASE, f.length, 0.3, EAVE - BASE);
    for (const x of spread(f.length / 2 - ((n - 1) * STEP) / 2, f.length / 2 + ((n - 1) * STEP) / 2, n)) for (const { z, h } of floors) { pane(f, 'frame', x, 0.02, z, 1.4, h); for (const s of [-1, 1]) pane(f, 'glass', x + s * 0.33, 0.045, z + 0.08, 0.56, h - 0.16); }
  }
  P.box('zinc', (a + b) / 2, (c + d) / 2, BASE - 0.1, b - a, d - c, 0.12);
  const cap = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  for (const y of spread(-28, 7.6, 11)) if (Math.abs(y + 20.9) > 1 && Math.abs(y - 0.5) > 1) for (const x of [-1.2, 2.4]) { P.at('dome', cap, x, y, BASE + 0.35, [1.62, 1.6, 0.85]); P.box('zinc', x, y, BASE, 3.5, 3.4, 0.36); }
}

function trims(P) {
  const open = { closed: false }, a = [PORCH[0], -58.65], b = [PORCH[1], -58.75], base = FRONT + 0.1;
  const round = [[b[0], b[1]], SE, NE, [4.2, 22.4], [4.2, 34], [-5.8, 34], [-5.8, NORTH], [SW[0], NORTH]];
  const inner = [[SW[0], 21.8], [-79.6, 21.8], [-79.6, 11.3], [-73.1, 11.3], [-73.15, 15.85], [-15.35, 15.85], [-15.1, -40.6], [-72.8, -40.6], [-72.8, -36.5], [-79.1, -36.5], [-79.1, -46.6], [SW[0], -46.6]];
  cornice(P, [SW, a]); cornice(P, round); cornice(P, inner);
  waist(P, [SW, a]); waist(P, round); waist(P, inner, { rough: false, parapet: false });
  const string = [[0, 27.9], [0.05, 27.9], [0.09, 27.98], [0.09, 28.06], [0, 28.1]];
  for (const path of [[SW, a], round]) sweep(P, 'trim', path, string, open);
  sweep(P, 'granite', [SW, a, [PORCH[0], base], [PORCH[1], base], b, SE, NE, [4.2, 22.4], [4.2, 34], [-5.8, 34], [-5.8, 33], [-92, 33.4]], ledge, open);
  sweep(P, 'trim', inner, ledge.map(([o, z]) => [o * 0.75, z]), open);
}

function roofs(P) {
  const L = [-92.3, 16.62], S = [-59.55, -39.5];
  const main = hipped(P, -80.2, L[1], S[0], S[1]), west = hipped(P, L[0], -74, S[0], -45.5, { gable: 'w' });
  const east = hipped(P, 5.0, L[1], -59.85, 23.7), mid = hipped(P, -16.3, -3.9, -52, 25);
  const top = hipped(P, -80.7, 2, 14.75, NORTH + 1.1); hipped(P, L[0], -76, 20.7, NORTH + 1.1, { gable: 'w' });
  hipped(P, -6.9, 5.3, 10.2, 35.1); hipped(P, -80.2, -71.7, -50, -35.4); hipped(P, -80.7, -72.0, 10.2, 21);
  P.box('roof', 0.5, -39, EAVE - 0.1, 9.4, 2.2, 0.2);
  // Калканите към ЦУМ: на картата ги закрива той, но сградата е затворена и сама.
  for (const [a, b] of [[NORTH, 21.8], [-46.6, SW[1]]]) quad(P, 'plaster', [SW[0], a, 0], [SW[0], b, 0], [SW[0], b, EAVE], [SW[0], a, EAVE]);
  // Краищата на корниза там: полето между пояса и плочата, което профилите оставят открито.
  for (const [y, side] of [[SW[1], -1], [-46.6, 1], [21.8, -1], [NORTH, 1]]) { const p = [[0, -2.62], [0.98, -1.04], [0, 0.05]].map(([o, z]) => [SW[0], y + side * o, EAVE + z]); if (side > 0) p.reverse(); quad(P, 'trim', ...p); }
  // Скатовете на фронтона до билото и хоризонталните плочи в двата му края.
  const y = FRONT - 1.16, t = EAVE + 0.05, half = 6.41, peak = [MID, y, t + 2.46], end = [MID, -49.6, t + 2.46], l = MID - half, r = MID + half;
  quad(P, 'roof', [l, y, t], peak, end, [l, -49.6, t]); quad(P, 'roof', peak, [r, y, t], [r, -49.6, t], end); P.rod('zinc', peak, end, 0.07);
  P.box('zinc', (PORCH[0] - 1.16 + l) / 2, -59.6, t - 0.06, l - PORCH[0] + 1.16, 5.8, 0.07); P.box('zinc', (PORCH[1] + 1.16 + r) / 2, -59.6, t - 0.06, PORCH[1] + 1.16 - r, 5.8, 0.07);
  // Капандурите и отдушниците по ортофотото.
  const lights = (A, B, D, from, to, n, k = 0.42) => { const len = Math.hypot(B[0] - A[0], B[1] - A[1]); for (const q of spread(from, to, n)) rooflight(P, A, B, D, q / len, k, 0.95, 1.35); };
  lights(main.A, main.B, main.p, 4, 66, 19); lights(west.A, west.B, west.p, 1.8, 11, 3); lights(main.C, main.D, main.q, 36, 92, 17, 0.4);
  lights(east.B, east.C, east.p, 8, 76, 19, 0.5); lights(mid.D, mid.A, mid.q, 15, 62, 14, 0.5); lights(top.A, top.B, top.p, 11, 62, 16, 0.5);
  for (const x of spread(-70, -18, 9)) { P.box('zinc', x, -47.2, 33, 0.5, 0.5, 1.1); P.box('zinc', x, -47.2, 34.1, 0.9, 0.7, 0.1); }
  for (const x of spread(-88, -12, 12)) { P.box('zinc', x, 23.6, 32.3, 0.45, 0.45, 0.9); P.box('zinc', x, 23.6, 33.2, 0.8, 0.8, 0.08); }
  P.box('plaster', 7.4, 13.2, 31.6, 3.2, 5.6, 2.6); P.box('zinc', 7.4, 13.2, 34.2, 3.5, 5.9, 0.14); P.box('plaster', -11.4, 12.4, 31.8, 2.4, 1.4, 1.9); P.box('zinc', -11.4, 12.4, 33.7, 2.7, 1.7, 0.12); P.box('zinc', -11.8, -36.4, 31.8, 1.2, 3.2, 1.7);
}

export function build() {
  const P = new Parts(palette);
  ashlar(P.materials.wall, { course: 0.48, block: 1.2, joint: 0.01, tint: 0.13, dark: 0.13 });
  ashlar(P.materials.granite, { course: 0.56, block: 1.6, joint: 0.012, tint: 0.12, dark: 0.2 });
  south(P); portico(P); outer(P); yard(P); trims(P); roofs(P);
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const model = new THREE.Group();
  model.add(body);
  return model;
}
