// Хотел „София Балкан Палас“ (1954–1956, арх. Димитър Цолов), западното крило на южната сграда
// на Ларгото. Главната фасада гледа на запад, казиното е откъм Ларгото, а дворът с Ротондата е на
// изток, където пред крилото стои двуетажен корпус със залата „Роаял“.
//
// Планът е от кадастралния контур. Височините и осите на прозорците, лоджиите и еркерите са от общо
// решение за четири снимки от Commons (средна грешка 1,9 px при ширина 1000 px): гранит до 7,65 м,
// междинен корниз на 20,4 м и главен корниз на 28,7 м. От същите камери са арките на казиното
// (отвор с радиус 1,9 м, връх на 5,95 м) и порталът с герба в северния край. Източната фасада е по
// снимка от двора. По преценка са източният калкан, стъпалата, южният партер зад дърветата и
// съдържанието на витрините. Релефът на картата тук е равен, а улицата се качва на юг с около 2 м.
// Затова трите врати в южния край стигат по-ниско, отколкото в действителност.
// Леките геометрии са в balkan-detail.js, частите на хотела – в balkan-parts.js.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, localPlan, spread } from './kit.js?v=efaa036e';
import { ashlar, downpipe, quad, sweep } from './facade-parts.js?v=efaa036e';
import { BASE, DECK, EAVE, FLOORS, SPRING, arcade, awning, balcony, bay, carvedWindow, casino, crest, crownHood, entrance, flutes, northDoor, plainWindow, plazaDoor, portal, royal, shellHood, shops, wide, zone } from './balkan-parts.js?v=efaa036e';
import { brackets, cornice, glaze, limestone, metalRoof, pane, pierced, plate, railing, rustic, sheet, skylight, trim, wreath } from './balkan-detail.js?v=efaa036e';
import { letters, rooflight } from './largo-parts.js?v=efaa036e';

const AXIS = -12.8;
export const view = { bearing: 100, pitch: 58, maxZoom: 18.2 };

const palette = {
  wall: { color: '#dfdad0', roughness: 0.92 }, trim: { color: '#d0c9bb', roughness: 0.9 }, ornament: { color: '#ab9d86', roughness: 0.94 }, recess: { color: '#b9af9e', roughness: 0.95 },
  plaster: { color: '#ddd5bd', roughness: 0.93 }, granite: { color: '#6a5e56', roughness: 0.92 }, boss: { color: '#75685f', roughness: 0.95 }, dark: { color: '#2b2624', roughness: 0.5 },
  glass: { color: '#62727a', roughness: 0.28, metalness: 0.12 }, drape: { color: '#b3bab5', roughness: 0.85 }, frame: { color: '#eceae3', roughness: 0.6 }, iron: { color: '#23272a', roughness: 0.55 },
  zinc: { color: '#929b9a', roughness: 0.6, metalness: 0.12 }, tin: { color: '#93857a', roughness: 0.7, metalness: 0.08 }, rust: { color: '#7d675b', roughness: 0.8 }, steel: { color: '#8b8f8e', roughness: 0.45, metalness: 0.28 },
  shop: { color: '#39444a', roughness: 0.3, metalness: 0.15 }, shopGlass: { color: '#a9c6c3', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false },
  gold: { color: '#c79a3e', roughness: 0.4, metalness: 0.35 }, sign: { color: '#1b4a3d', roughness: 0.6, side: THREE.DoubleSide }, plant: { color: '#465839', roughness: 1 },
  red: { color: '#74222b', roughness: 0.8, side: THREE.DoubleSide }, blue: { color: '#2d4c8c', side: THREE.DoubleSide }, white: { color: '#e4e2da', side: THREE.DoubleSide },
};

const NW = [-20, 42.3], SW = [-19.6, -43.1], SE = [11.05, -44], NE = [20.9, 42.9];
const EAST = 3.0, COURT = [-27.6, 22.5];
const STEP = 3.67;

/** Прозорците на трите средни етажа по осите us; rich са осите с балкон и фронтон, plain – само с балкон, bare – балконите над входа. */
function floors(f, us, { rich = [], plain = [], bare = [] } = {}) {
  return us.flatMap((u, i) => {
    const two = { u, w: 1.36, ...FLOORS.two }, three = { u, w: wide, ...FLOORS.three }, four = { u, w: wide, ...FLOORS.four };
    carvedWindow(f, two, { apron: !bare.includes(i) }); plainWindow(f, three, { hood: !rich.includes(i) }); plainWindow(f, four);
    if (rich.includes(i)) crownHood(f, u, three.z + three.h, wide);
    if (rich.includes(i) || plain.includes(i)) balcony(f, u, 12.0, 2.5, { solid: !plain.includes(i) && !bare.includes(i), plants: bare.includes(i) });
    return [two, three, four];
  });
}
/** Двата горни прозореца извън аркадите. */
const upper = (f, us) => us.flatMap((u) => {
  const five = { u, w: 1.3, ...FLOORS.five }, six = { u, w: 1.3, ...FLOORS.six };
  plainWindow(f, five, { hood: false, outer: true }); plainWindow(f, six, { hood: false }); shellHood(f, six);
  return [five, six];
});
/** Фризът под междинния корниз: канелюри и венчета под колоните. */
function frieze(f, marks, from = 0.35, to = f.length - 0.35) {
  const stops = [from, ...marks.filter((u) => u > from && u < to), to];
  for (let i = 0; i + 1 < stops.length; i++) flutes(f, stops[i] + (i ? 0.42 : 0), stops[i + 1] - (i + 2 < stops.length ? 0.42 : 0));
  for (const u of marks) f.shape('trim', wreath, u, 0, 19.62, [0.27, 0.6, 0.27]);
}
/** Каменният зид над гранита с всички отвори; hole е аркадата. */
const stone = (f, ops, hole = null) => pierced(f, 'wall', BASE, EAVE - 0.6, ops, { depth: 0.36, holes: hole ? [hole] : [] });
/** Гранитът: зид с отвори, бучарден камък и цокъл, прекъснат при вратите. gaps са ивици [от, до] без цокъл. */
function socle(f, gaps, from = 0, to = f.length) {
  let at = from;
  for (const [a, b] of [...gaps.slice().sort((p, q) => p[0] - q[0]), [to, to]]) {
    if (a - at > 0.05) { plate(f, 'granite', (at + a) / 2, 0.13, 0, a - at, 0.26, 0.46); plate(f, 'granite', (at + a) / 2, 0.08, 0.46, a - at, 0.16, 0.1); }
    at = Math.max(at, b);
  }
}
const slot = ({ u, z, w, h }) => ({ u, half: w / 2 + 0.05, z0: z, z1: z + h });
/** Врата в гранита с горно стъкло и стъпала. */
function door(f, op, frame) {
  glaze(f, op, { o: -0.36, glass: 'shop', frame, rows: [0.7], drape: null }); trim(f, 'granite', op, 0, 0.2, 0, 0.12);
  for (let k = 0; k < 3; k++) plate(f, 'granite', op.u, 0.2 + 0.16 * (3 - k), 0, op.w + 0.7, 0.4 + 0.32 * (3 - k), (op.z * (k + 1)) / 3);
}

function west(P) {
  const f = P.wall(NW, SW), c = f.length / 2, us = spread(c - 7 * STEP, c + 7 * STEP, 15);
  const ends = [-37.0, -33.1, -29.3, 29.3, 33.1, 37.0].map((q) => c + q), all = [...ends.slice(0, 3), ...us, ...ends.slice(3)];
  const ops = floors(f, all, { rich: [1, 9, 10, 11, 19], bare: [9, 10, 11] }), tops = upper(f, [ends[0], ends[2], ends[3], ends[5]]);
  const recess = (u) => ({ u, z: DECK, w: 2.92, h: SPRING + 1.46 - DECK, top: 'arch' });
  stone(f, [...ops, ...tops, recess(ends[1]), recess(ends[4])], arcade(f, us, STEP));
  bay(f, ends[1]); bay(f, ends[4]);
  frieze(f, [...us.slice(0, -1).map((u) => u + STEP / 2), us[0] - STEP / 2, us[14] + STEP / 2], ends[1] + 2.6, ends[4] - 2.6);
  frieze(f, [], 0.35, ends[1] - 2.6); frieze(f, [], ends[4] + 2.6, f.length - 0.35);
  for (const [from, to] of [[ends[1] + 2.4, ends[4] - 2.4], [0.2, ends[1] - 2.4], [ends[4] + 2.4, f.length - 0.2]]) brackets(f, EAVE, { from, to });
  // Знакът „S“ в краищата, водосточните тръби до средата.
  for (const u of [1.75, f.length - 1.75]) { letters(f, 'dark', 'S', u, 0.06, 24.0, 1.25, { weight: 0.19, d: 0.1, width: 0.86 }); for (const s of [-1, 1]) plate(f, 'dark', u + s * 0.42, 0.1, 24.0 + (s > 0 ? 0.92 : 0), 0.09, 0.1, 0.34); }
  downpipe(f, c - 5.6, BASE, 19.2, { mat: 'ornament', o: 0.1, r: 0.05, hopper: false });
  // Гранитът: в северния край са порталът с арка, гербът на София и врата, в средата е входът
  // между двата магазина, а в южния край има три врати с бели сенници.
  const arch = northDoor(ends[0]), doors = [{ u: ends[2], z: 0.3, w: 1.7, h: 3.7 }, ...ends.slice(3).map((u) => ({ u, z: 0.75, w: 1.95, h: 4.35 }))];
  pierced(f, 'granite', 0, 6.75, [portal(arch), ...doors], { depth: 0.9 });
  plazaDoor(f, arch); crest(f, 10.0, 5.5);
  doors.forEach((op, i) => { door(f, op, i ? 'frame' : 'red'); if (i) awning(f, op.u, 5.65, 2.35, 1.0, 1.1); });
  rustic(f, 'boss', 0.55, 6.72, [zone(arch), ...doors.map((op) => slot({ ...op, w: op.w + 0.4, h: op.h + 0.2 })), { u: c, half: 5.9, z0: 0, z1: 6.75 }, { u: c - 16.1, half: 10.3, z0: 0, z1: 4.75 }, { u: c + 16.3, half: 10.3, z0: 0, z1: 4.75 }]);
  const gap = (u, half) => [u - half, u + half];
  socle(f, [gap(arch.u, 2.7), ...doors.map((op) => gap(op.u, op.w / 2 + 0.36)), [c - 26.4, c + 26.6]]);
  entrance(f, c + 0.1);
  // Двата надписа на покрива върху стоманена скара.
  const g = P.wall([NW[0] + 0.2, NW[1]], [SW[0] + 0.2, SW[1]]);
  for (const [text, a, b] of [['СОФИЯ  ХОТЕЛ  БАЛКАН', c - 22.2, c - 3.2], ['SOFIA  HOTEL  BALKAN', c + 2.7, c + 21.8]]) {
    letters(g, 'sign', text, (a + b) / 2, 0, EAVE + 1.25, 1.25, { width: b - a, weight: 0.15, d: 0.16 });
    for (const z of [EAVE + 1.02, EAVE + 1.45, EAVE + 2.3]) g.box('steel', (a + b) / 2, -0.08, z, b - a + 0.6, 0.05, 0.05);
    for (const u of spread(a, b, 9)) { g.box('steel', u, -0.1, EAVE, 0.05, 0.05, 2.35); g.wall(u, -1.4, u, -0.1).box('steel', 0.65, 0, EAVE + 1.0, 1.3, 0.04, 0.04); }
  }
}

function north(P) {
  const f = P.wall(NE, NW), c = f.length / 2, s = 3.55, us = spread(c - 3 * s, c + 3 * s, 7), ends = [c - 15.4, c + 15.4], all = [ends[0], ...us, ends[1]];
  const ops = floors(f, all, { rich: [0, 8], plain: [3, 4, 5] }), tops = upper(f, ends);
  stone(f, [...ops, ...tops], arcade(f, us, s));
  frieze(f, [us[0] - s / 2, ...us.map((u) => u + s / 2)]); brackets(f, EAVE, { from: 0.1, to: f.length - 0.2 });
  const arches = [-15.15, -8.45, 0.2, 9.0, 15.55].map((q) => c + q);
  casino(f, arches); socle(f, arches.map((u) => [u - 2.78, u + 2.78]));
}

function south(P) {
  const f = P.wall(SW, SE), us = spread(8.15, 24.25, 5), s = us[1] - us[0], ends = [3.55, 29.1], all = [ends[0], ...us, ends[1]];
  const ops = floors(f, all, { rich: [0] }), tops = upper(f, ends);
  stone(f, [...ops, ...tops], arcade(f, us, s, { radius: 1.5 }));
  frieze(f, [us[0] - s / 2, ...us.map((u) => u + s / 2)]); brackets(f, EAVE, { from: 0.2 });
  const low = [3.6, 8.2, 12.2, 16.2, 20.2, 24.2, 28.2].map((u, i) => (i === 0 ? { u, z: 1.4, w: 2.1, h: 4.0 } : i % 2 ? { u, z: 0.45, w: 1.6, h: 3.4 } : { u, z: 1.1, w: 1.5, h: 2.6 }));
  pierced(f, 'granite', 0, 6.75, low, { depth: 0.45 });
  low.forEach((op, i) => (i % 2 ? door(f, op, 'red') : glaze(f, op, { o: -0.36, glass: 'shop', frame: i ? 'dark' : 'frame', rows: [0.72], drape: null })));
  awning(f, low[0].u, 5.95, 2.4, 1.0, 1.1);
  rustic(f, 'boss', 0.55, 6.72, low.map((op, i) => slot(i % 2 ? { ...op, w: op.w + 0.4, h: op.h + 0.2 } : op)));
  socle(f, low.filter((_, i) => i % 2).map(({ u, w }) => [u - w / 2 - 0.36, u + w / 2 + 0.36]));
}

/** Дворната страна: глухи арки около прозорците на последния етаж, балкончета, плитки пиластри. */
function court(P, a, b, us, from = 9, singles = []) {
  const f = P.wall(a, b), ops = [], six = { z: 22.98, h: 2.72, w: 1.24, top: 'arch' };
  for (const u of [...us, ...singles]) {
    for (const [k, w] of [['two', 1.3], ['three', wide], ['four', wide]]) if (FLOORS[k].z > from) { const op = { u, w, ...FLOORS[k] }; plainWindow(f, op); ops.push(op); }
    const five = { u, w: 1.28, ...FLOORS.five }; plainWindow(f, five, { hood: false, outer: true }); ops.push(five);
    if (singles.includes(u)) { const op = { u, w: 1.28, ...FLOORS.six }; plainWindow(f, op); ops.push(op); continue; }
    const op = { u, ...six }, blind = { u, z: 24.1, w: 2.5, h: 2.5, top: 'arch' }; ops.push(op); glaze(f, op, { o: -0.28, rows: [0.7] });
    trim(f, 'trim', op, 0, 0.13, 0, 0.06, { n: 10 }); trim(f, 'trim', blind, 0, 0.22, 0, 0.1); trim(f, 'trim', blind, 0.22, 0.28, 0, 0.14);
    plate(f, 'trim', u, 0.24, 22.8, 1.76, 0.5, 0.13); plate(f, 'trim', u, 0.18, 22.66, 0.6, 0.34, 0.14); railing(f, u, 0, 22.93, 1.6, 0.44, 0.9);
    for (const s of [-1, 1]) { plate(f, 'trim', u + s * 1.36, 0.08, 24.44, 0.38, 0.17, 0.1); plate(f, 'trim', u + s * 1.36, 0.06, 23.9, 0.22, 0.1, 0.54); plate(f, 'trim', u + s * 1.36, 0.08, 23.78, 0.3, 0.14, 0.12); }
  }
  stone(f, ops); brackets(f, EAVE, { from: 0.9, to: f.length - 0.9, arcade: false });
}

/** Вентилационен ръкав от ръждива ламарина: четвърт дъга с правоъгълно сечение. */
function duct(P, x, y, z, angle, k = 1) {
  const n = 7, at = (i, r, w) => { const a = (i / n) * Math.PI * 0.62; return [w, -r * Math.cos(a) + 1.1, r * Math.sin(a)]; }, q = [];
  for (let i = 0; i < n; i++) {
    for (const [r, w, r2, w2] of [[1.7, -0.6, 1.7, 0.6], [0.6, 0.6, 0.6, -0.6], [1.7, 0.6, 0.6, 0.6], [0.6, -0.6, 1.7, -0.6]]) q.push([at(i, r, w), at(i, r2, w2), at(i + 1, r2, w2), at(i + 1, r, w)]);
  }
  q.push([at(n, 1.7, -0.6), at(n, 1.7, 0.6), at(n, 0.6, 0.6), at(n, 0.6, -0.6)]);
  const both = [...q, ...q.map((p) => p.slice().reverse())];
  P.own('rust', sheet(both), new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(angle)).multiply(new THREE.Matrix4().makeScale(k, k, k)));
}

function roofs(P) {
  const e = EAVE + 0.03, t = 31.9, o = 1.1;
  const nw = [NW[0] - o, NW[1] + o, e], sw = [SW[0] - o, SW[1] - o, e], se = [SE[0], SE[1] - o, e], ne = [NE[0], NE[1] + o, e];
  const rn = [-8.6, 32.7, t], rs = [-8.4, -35.6, t], re = [NE[0], 32.8, t], rw = [22.5, -35.0, t], rs2 = [SE[0], -35.4, t];
  const cn = [EAST + o, COURT[1] - o, e], cs = [EAST + o, COURT[0] + o, e], cne = [NE[0], COURT[1] - o, e], cse = [22.5, COURT[0] + o, e];
  // Ламарината е сиво-синя към площада и ръждивокафява на петна към Ларгото, юг и двора (по въздушната снимка).
  const grey = [['zinc', 0.86], ['tin', 0.14]], mixed = [['zinc', 0.18], ['tin', 0.5], ['rust', 0.32]], brown = [['tin', 0.4], ['rust', 0.6]];
  metalRoof(P, nw, sw, rs, rn, grey); metalRoof(P, ne, nw, rn, re, brown); metalRoof(P, sw, se, rs2, rs, mixed);
  metalRoof(P, cs, cn, rn, rs, mixed); metalRoof(P, cn, cne, re, rn, brown); metalRoof(P, cse, cs, rs, rw, mixed);
  for (const [a, b] of [[rn, rs], [rn, re], [rs, rw], [nw, rn], [sw, rs]]) P.rod('zinc', a, b, 0.07);
  // Калканите към съседите и ниската част над източния край на южното крило.
  quad(P, 'plaster', [SE[0], SE[1], e], [SE[0], -35.4, e], rs2, rs2); quad(P, 'plaster', cne, [NE[0], NE[1], e], re, re); quad(P, 'plaster', [22.5, -35, e], [22.5, COURT[0], e], [22.5, -35, t]); quad(P, 'plaster', [22.5, -35.1, e - 1], [SE[0], -35.1, e - 1], rs2, rw); quad(P, 'plaster', [SE[0], -35.1, e - 1], [22.5, -35.1, e - 1], rw, rs2);
  // Големите покривни прозорци от новото преустройство: по двойки към площада, в две групи към двора и три към Ларгото.
  const L = nw[1] - sw[1];
  for (const y of [25.8, 18.7, 15.1, 8, 4.3, -10, -13.6, -20.7, -24.4, -31.3]) skylight(P, nw, sw, rn, (nw[1] - y) / L, 0.43, 3.3, 3.9);
  for (const y of [18.4, 14.8, 11.2, 7.6, -10.2, -13.8, -17.3, -20.8, -24.3]) skylight(P, cs, cn, rs, (y - cs[1]) / (cn[1] - cs[1]), 0.36, 3.2, 3.6);
  for (const x of [-7.9, -4.4, -0.9]) skylight(P, ne, nw, re, (ne[0] - x) / (ne[0] - nw[0]), 0.47, 3.3, 3.9);
  rooflight(P, ne, nw, re, (ne[0] + 14) / (ne[0] - nw[0]), 0.62, 1.2, 1.5, { frame: 'frame' });
  for (const [x, y, z, a, k] of [[8.6, 38.4, 30.1, 0, 1.2], [15.6, 29, 30.6, Math.PI, 1.05], [10.8, 27.2, 30.2, Math.PI, 1], [6, 28.4, 30.6, Math.PI / 2, 1.1], [-14.8, -40.8, 29.7, -0.6, 1.15], [-3.4, -40.6, 29.7, 2.2, 1.2]]) duct(P, x, y, z, a, k);
  for (const [x, y] of [[-6, -29.8], [-5.2, 24.6], [17.5, 32.8], [5.4, -35.4], [-8.5, 3], [-8.5, -6]]) { P.box('plaster', x, y, 30.6, 1.3, 0.8, 2.3); P.box('zinc', x, y, 32.9, 1.5, 1.0, 0.1); }
  P.box('plaster', 8, -41.6, EAVE + 0.4, 4.6, 1.6, 1.9); P.box('zinc', 8, -41.6, EAVE + 2.3, 4.9, 1.9, 0.12);
  for (const [x, y] of [[-6.4, -41], [2.4, -41.4], [-14, 38]]) P.rod('iron', [x, y, 29], [x, y, 35], 0.025);
}

function cornices(P) {
  const f = P.wall(NW, SW), c = f.length / 2, [a, b] = [c - 33.1, c + 33.1], q = 0.78, at = (u, o = 0) => f.point(u, o);
  const step = (u, s) => [at(u + s * 2.2, q), at(u + s * 2.28, q), at(u + s * 2.28, 0)];
  const paths = [[...step(a, 1), ...step(b, -1).reverse()], [...step(b, 1), SW, SE], [NE, NW, ...step(a, -1).reverse()]];
  paths.push([[22.5, COURT[0]], [EAST, COURT[0]], [EAST, COURT[1]], [NE[0], COURT[1]]]);
  for (const path of paths) for (const [mat, profile] of cornice) sweep(P, mat, path, profile(EAVE), { closed: false });
  const waist = [[0, 20.0], [0.1, 20.0], [0.14, 20.08], [0.3, 20.14], [0.46, 20.2], [0.46, 20.34], [0.5, 20.36], [0.5, 20.42], [0, 20.5]];
  for (const path of [[NE, NW, at(a - 2.5)], [at(a + 2.5), at(b - 2.5)], [at(b + 2.5), SW, SE], [[22.5, COURT[0]], [EAST, COURT[0]], [EAST, COURT[1]], [NE[0], COURT[1]]]]) {
    sweep(P, 'trim', path, waist, { closed: false }); sweep(P, 'trim', path, [[0, 19.18], [0.05, 19.18], [0.05, 19.27], [0, 19.3]], { closed: false });
    sweep(P, 'trim', path, [[0, DECK], [0.07, DECK], [0.07, DECK + 0.3], [0, DECK + 0.34]], { closed: false });
  }
  // Горният ръб на гранита: тънък пояс, гладка лента и скосена плоча.
  const crown = [[0, 6.72], [0.17, 6.72], [0.2, 6.82], [0.13, 6.92], [0.13, 7.3], [0.26, 7.38], [0.3, 7.5], [0.3, 7.6], [0.02, 7.72]];
  for (const path of [[NE, NW, at(c - 5.7)], [at(c + 5.7), SW, SE]]) { sweep(P, 'granite', path, crown, { closed: false }); }
}

function back(P) {
  const y0 = COURT[0], y = (v) => v - y0;
  court(P, [EAST, y0], [EAST, COURT[1]], [-25.6, -22.2, -18.8, -15.4, -12.0, -4.0, -0.4, 3.2, 10.6, 14.0, 17.4, 20.8].map(y), 14);
  court(P, [22.5, y0], [EAST, y0], [6.9, 10.4, 13.9, 17.4], 9, [2.1]);
  court(P, [EAST, COURT[1]], [NE[0], COURT[1]], [2.2, 5.7, 9.2, 12.7], 9, [16.2]);
  // Калканите, ниският светлик и залата към Ротондата.
  const party = (a, b, z1) => { const f = P.wall(a, b); pane(f, 'plaster', f.length / 2, 0, 0, f.length, z1); return f; };
  party(SE, [11.05, -35.0], EAVE); party([11.05, -35.0], [22.5, -35.0], EAVE); party([22.5, -35.0], [22.5, y0], EAVE); party([22.5, y0], [19.7, y0], BASE); party([19.7, COURT[1]], [NE[0], COURT[1]], BASE); party([NE[0], COURT[1]], NE, EAVE);
  P.box('plaster', 25.7, -30.05, 0, 6.4, 2.9, 9.3); P.box('zinc', 25.7, -30.05, 9.3, 6.6, 3.1, 0.15);
  P.box('zinc', 4.6, (y0 + COURT[1]) / 2, 11.9, 3.3, COURT[1] - y0, 0.12); P.box('rust', 13, (y0 + COURT[1]) / 2, 15.18, 14.6, COURT[1] - y0 - 0.1, 0.14);
  const inner = P.wall([5.8, COURT[1]], [5.8, y0]); pane(inner, 'plaster', inner.length / 2, 0, 12, inner.length, 3.3); for (const u of spread(2, inner.length - 2, 14)) plate(inner, 'glass', u, 0.02, 13, 1.5, 0.05, 1.4);
  const f = P.wall([19.9, y0], [19.9, COURT[1]]), L = f.length, s = L / 14;
  royal(f, Array.from({ length: 14 }, (_, i) => s * (i + 0.5)).filter((_, i) => i !== 5 && i !== 9), [s * 5.5, s * 9.5]);
}

export function build(footprint) {
  const P = new Parts(palette), plan = localPlan(footprint, AXIS)[0];
  limestone(P.materials.wall); ashlar(P.materials.granite, { course: 0.56, block: 1.6, joint: 0.014, tint: 0.1, dark: 0.25 });
  west(P); north(P); south(P); back(P); cornices(P); roofs(P);
  // Двата остъклени павилиона по точките на кадастъра.
  const pick = (from, to) => plan.filter(([x, y]) => x < -19.4 && y <= from + 0.05 && y >= to - 0.05).sort((a, b) => b[1] - a[1]);
  const ring = (pts) => { const [a, b, ...rest] = pts; return [a, b, ...rest].slice().sort((p, q) => q[1] - p[1] || q[0] - p[0]); };
  shops(P, ring(pick(26.2, 5.3)), 1); shops(P, ring(pick(-6.4, -27.2)), 2);
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const model = new THREE.Group();
  model.add(body);
  return model;
}
