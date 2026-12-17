// Партийният дом, днес Народно събрание (арх. Пецо Златев и колектив, завършен 1954–1955).
//
// Ос по дължината на крилата (AXIS = 167,6° от изток): +x към Ларгото (запад), +y на юг, +z нагоре,
// метри от footprint.at. Контурът е кадастралният 68134.405.3.4 (node scripts/dev/plan.mjs
// arhitektura:20=167.6) с разредени точки по дъгите. Главната фасада с портика и кулата гледа към
// Ларгото (x = 40,5). Северното крило е по бул. „Дондуков“ (105 м), южното към пл. „Атанас Буров“
// (108,4 м), а източното с главния вход към пл. „Княз Александър I“ (76,7 м). Във вътрешния двор
// са извитата стена към залата и ниска пристройка.
//
// Обемите отдолу нагоре: гранитен цокъл до 9 м с два реда прозорци; три етажа, главен корниз до
// 23,6 м и атика до 27,7 м; по средата на дългите фасади ризалит с шест гигантски коринтски
// пиластъра и вход с арка, а по източната 14 пиластъра и главният вход. Портикът и кулата са в
// party-house-parts.js. Между крилата зад портика е залата със стъклен покрив.
//
// Осите са по снимки от Commons (южната фасада отвисоко, източният вход, далечна фронтална снимка)
// и проектните снимки в object-photos. Нивата на етажите са ±0,8 м: двете снимки, по които са
// мерени, се разминават с толкова. Северната фасада и дворът не се виждат добре на снимките и
// повтарят южната; стъкленият покрив на залата е по сателитната снимка, а височината му (24 м)
// е приблизителна.
import * as THREE from 'three';
import { Parts, bays, inscription, outline } from './kit.js?v=6785295';
import { arcBand } from './nevsky-domes.js?v=6785295';
import {
  ATTIC, BASE, CY, EAVE, PORTICO_WALL, balustrade, flag, flatCapital, front, masonry, pane, steps, voussoirs,
} from './party-house-parts.js?v=6785295';

const AXIS = 167.6;
export const view = { bearing: 102, pitch: 58, maxZoom: 18.2 };

const palette = {
  wall: '#dad2c1', trim: '#e8e2d4', shade: '#c6bca8',
  granite: '#5f5b56', rough: '#6b6660', joint: '#2c2a28',
  roof: '#c4c1b9', lead: '#6b6f6f',
  glass: { color: '#36444b', metalness: 0.15, roughness: 0.3 },
  door: '#4f3424',
  metal: { color: '#2d3233', metalness: 0.55, roughness: 0.4 },
  copper: { color: '#6f9c86', metalness: 0.15, roughness: 0.6 },
  white: { color: '#f4f4f2', side: THREE.DoubleSide },
  green: { color: '#00966e', side: THREE.DoubleSide },
  red: { color: '#d62612', side: THREE.DoubleSide },
};

// Кадастралният контур, обходен с външната страна вдясно: външните фасади и отделно дворът.
const OUTER = [[-62.7, -65.7], [-62.5, -66.3], [-26.2, -53.1], [-26, -53.8], [-4.3, -45.8], [-4.5, -45.1],
  [36.1, -30.3], [36.4, -25.8], [40.5, -25.6], [40.5, -23.1], [40.6, -2.7], [40.6, -0.2], [36.7, 0], [36.1, 4.8],
  [8.3, 12.6], [-5.7, 16.5], [-5.5, 17.2], [-15, 19.9], [-18.2, 20.8], [-27.7, 23.4], [-27.9, 22.8], [-68.3, 34.1],
  [-70.8, 25.2], [-71.8, 25.5], [-79.2, -1.1], [-80, -4.1], [-87.4, -30.7], [-86.2, -31], [-88.7, -39.8],
  [-83.8, -41.3], [-78.8, -42.3], [-78.7, -42.1], [-73.3, -43.5], [-73.4, -43.8], [-73.2, -44.8], [-72.9, -46],
  [-72.5, -47.2], [-71.9, -48.3], [-71.3, -49.1], [-70.1, -50.3], [-68.9, -51.1], [-67.9, -51.6], [-67.8, -51.7],
  [-67.6, -52.2], [-67.6, -52.3], [-67.1, -52.1], [-65.8, -56.1], [-65.8, -56.2], [-66.1, -56.4], [-64.9, -59.7],
  [-64.8, -60.1], [-62.7, -65.7]];
const COURT = [[-51.5, -45.1], [-52.4, -42.8], [-53.4, -40.7], [-55.1, -38.2], [-56.4, -36.7], [-57.9, -34.9],
  [-59.8, -33.3], [-61.3, -32.1], [-64.2, -30.7], [-60.8, -19], [-56.6, -20.4], [-50.8, 0.7], [-55, 2],
  [-52.3, 12.3], [-23.5, 4.6], [-23.6, 2.9], [-19.7, 2.1], [-20.2, -0.1], [-26.9, 1.4], [-27, 1.2], [-27.3, -0.4],
  [-27.6, -2], [-27.9, -3.6], [-28.1, -5.3], [-28.3, -6.9], [-28.5, -8.5], [-28.6, -10.2], [-28.7, -11.8],
  [-28.7, -13.5], [-28.7, -15.1], [-28.7, -16.7], [-28.6, -18.4], [-28.4, -20], [-28.3, -21.6], [-28, -23.3],
  [-27.9, -24.1], [-26.6, -30.8], [-20.1, -29.3], [-19.7, -31.2], [-23.8, -32.7], [-23.4, -34.4], [-51.5, -45.1]];
// Над цокъла портикът е отдръпнат до стената зад колоните, а пристройката в двора свършва.
const ANNEX = [[-60.8, -19], [-56.6, -20.4], [-50.8, 0.7], [-55, 2], [-60.8, -19]];
const UPPER = OUTER.map(([x, y]) => [Math.min(x, PORTICO_WALL), y]);
const COURT_UP = COURT.filter(([x, y]) => !(x > -57 && x < -50.7 && y > -21 && y < 1));
// Залата между крилата: от x = 13 (зад кулата) до лентата с машините пред извитата стена,
// по продълженията на вътрешните страни на крилата към двора.
const HALL = [[13, -20.53], [13, -5.16], [-17, 2.86], [-17, -31.96], [13, -20.53]];
const HALL_TOP = 24;

// Фасадите: отсечки с разстояние s от западния ъгъл. Северните са обърнати (flip), за да е
// външната страна вдясно. Ризалитите излизат 0,7 м пред фасадата.
const SOUTH = [
  { a: [36.1, 4.8], b: [-5.7, 16.5], s: 0 },
  { a: [-5.5, 17.2], b: [-27.7, 23.4], s: 43.41, risalit: true },
  { a: [-27.9, 22.8], b: [-68.3, 34.1], s: 66.46 },
];
const NORTH = [
  { a: [36.1, -30.3], b: [-4.5, -45.1], s: 0 },
  { a: [-4.3, -45.8], b: [-26, -53.8], s: 43.21, risalit: true },
  { a: [-26.2, -53.1], b: [-62.5, -66.3], s: 66.34 },
];
const EAST = [
  { a: [-68.3, 34.1], b: [-70.8, 25.2] }, // югоизточен ъгъл
  { a: [-71.8, 25.5], b: [-87.4, -30.7] }, // ризалит с главния вход
  { a: [-86.2, -31], b: [-88.7, -39.8] }, // североизточен ъгъл
];

// Нивата на прозорците над цокъла (долен ръб и височина) и на антаблемента.
const ROW1 = [9.35, 2.75], ROW2 = [14.1, 2.4], ROW3 = [18.4, 1.8], LOFT = [24.3, 1.35];
const CAPITAL = 19.4, ARCHITRAVE = 21;

/**
 * Осите по дългите фасади по снимките на южната: от западния ъгъл прозорец на 7 м, едикула,
 * седем оси през 3,6 м, ризалит с пет оси през 4,42 м (средната е входът) и огледално.
 */
function sideAxes(c) {
  const list = [[7, 'wing'], [12.6, 'aedicule']];
  for (let k = 0; k < 7; k++) list.push([18.2 + 3.6 * k, 'wing'], [2 * c - 39.8 + 3.6 * k, 'wing']);
  for (let k = -2; k <= 2; k++) list.push([c + 4.42 * k, k ? 'risalit' : 'gate']);
  list.push([2 * c - 12.6, 'aedicule'], [2 * c - 7, 'wing']);
  return list;
}

/** Отворите в цокъла за една ос, за да ги заобиколи зидарията. */
function openings(u, kind) {
  if (kind === 'gate') return [{ u, w: 3.2, z0: 0, z1: 9, spring: 4.8, r: 2.4 }];
  if (kind === 'door') return [{ u, w: 2.8, z0: 0, z1: 9, spring: 5.2, r: 2.2 }];
  const vent = { u, w: 1.2, z0: 0.6, z1: 1.05 };
  if (kind === 'arched') return [vent, { u, w: 2.1, z0: 1.8, z1: 9, spring: 5.35, r: 1.7 }];
  if (kind === 'east') return [vent, { u, w: 2.0, z0: 1.8, z1: 5.75 }];
  return [{ u, w: 1.75, z0: 2, z1: 4.25 }, { u, w: 1.75, z0: 5.4, z1: 7.5 }];
}

/**
 * Гранитният цокъл на отсечка: пояс, зидария (гладка или рустик) и корниз. Зидарията излиза
 * колкото е дебела зад двата края, за да обиколи изпъкналите ъгли без фуга.
 */
function socle(f, L, holes, rough = false) {
  f.box('granite', L / 2, 0.25, 0, L + 1, 0.5, 0.6);
  const e = rough ? 0.45 : 0.35;
  masonry(f, -e, L + e, 0.6, BASE - 0.45, holes, rough
    ? { course: 0.9, block: 1.6, o: 0.25, out: 0.2, mat: 'rough' } : { course: 0.6, block: 1.4, o: 0.3, out: 0.05 });
  f.box('granite', L / 2, 0.25, BASE - 0.45, L + 0.7, 0.5, 0.25);
  f.box('granite', L / 2, 0.3, BASE - 0.2, L + 1, 0.6, 0.2);
}

/** Главният антаблемент: архитрав на две ленти, фриз, зъбци, конзоли и корона до 23,6 м. */
function entablature(f, u0, u1) {
  const L = u1 - u0, m = (u0 + u1) / 2;
  f.box('trim', m, 0.07, ARCHITRAVE, L + 0.14, 0.14, 0.3);
  f.box('trim', m, 0.11, ARCHITRAVE + 0.3, L + 0.22, 0.22, 0.3);
  f.box('trim', m, 0.17, 22.45, L + 0.34, 0.34, 0.2);
  f.box('trim', m, 0.2, 22.65, L + 0.4, 0.4, 0.55);
  for (let u = u0 + 0.15; u < u1 - 0.05; u += 0.3) f.box('trim', u, 0.46, 22.65, 0.15, 0.12, 0.2);
  for (let u = u0 + 0.45; u < u1 - 0.2; u += 0.8) f.box('trim', u, 0.72, 22.85, 0.24, 0.64, 0.35);
  f.box('trim', m, 0.62, 23.2, L + 1.24, 1.24, 0.26);
  f.box('trim', m, 0.67, 23.46, L + 1.34, 1.34, EAVE - 23.46);
}

/** Атиката: корниз под горния ръб и покривна плоча; top е горният ръб. */
function loftBands(f, u0, u1, top = ATTIC) {
  const L = u1 - u0, m = (u0 + u1) / 2;
  f.box('trim', m, 0.03, EAVE, L, 0.06, 0.25);
  f.box('trim', m, 0.17, top - 1.5, L + 0.34, 0.34, 0.38);
  f.box('trim', m, 0.09, top - 0.22, L + 0.18, 0.18, 0.26);
}

/** Гигантски пиластър от цокъла до архитрава с коринтски капител. */
function giant(f, u, w = 1.25) {
  f.box('trim', u, 0.25, BASE, w + 0.24, 0.5, 0.45);
  f.box('wall', u, 0.2, BASE + 0.45, w, 0.4, CAPITAL - BASE - 0.45);
  f.shape('trim', flatCapital, u, 0.4, CAPITAL, [w, w, (ARCHITRAVE - CAPITAL) / 1.17]);
}

/** Решетка на отдушник под перваза. */
function grille(f, u, z) {
  f.box('joint', u, 0.04, z - 0.62, 0.8, 0.05, 0.24);
}

/** Една ос от цокъла до атиката; kind определя цокъла и рамките на прозорците. */
function axis(f, u, kind) {
  if (kind === 'gate') gate(f, u, 3.2, 4.8, 0.25);
  else if (kind === 'door') entrance(f, u);
  else if (kind === 'arched' || kind === 'east') {
    f.box('joint', u, 0.27, 1.9, 1.3, 0.04, 0.95);
    pane(f, u, 3, kind === 'arched' ? 1.7 : 1.6, kind === 'arched' ? 3.2 : 2.5,
      { frame: 'granite', o: 0.25, top: kind === 'arched' ? 'arch' : null });
    if (kind === 'arched') voussoirs(f, 'rough', u, 5.35, 1.05, 1.8, 0.25, 0.22);
    f.box('joint', u, 0.27, 0.62, 1.1, 0.04, 0.4);
  } else {
    pane(f, u, 2.2, 1.25, 1.8, { frame: 'rough', o: 0.3 });
    pane(f, u, 5.6, 1.25, 1.7, { frame: 'rough', o: 0.3, sill: false });
    f.box('joint', u, 0.51, 0.12, 0.9, 0.02, 0.32);
  }
  const rich = !['wing', 'corner', 'aedicule'].includes(kind);
  const w = rich ? 1.5 : 1.45;
  pane(f, u, ROW1[0], w, ROW1[1], { top: 'cornice', ears: rich });
  if (rich) {
    const top = ROW1[0] + ROW1[1];
    f.box('trim', u, 0.22, top + 0.34, w + 1.3, 0.44, 0.16);
    for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.52), 0.18, top - 0.3, 0.2, 0.36, 0.64);
  }
  pane(f, u, LOFT[0], 1.2, LOFT[1], { sill: false });
  if (kind === 'aedicule') return aedicule(f, u);
  pane(f, u, ROW2[0], w, ROW2[1], { top: rich ? 'cornice' : null });
  grille(f, u, ROW2[0]);
  pane(f, u, ROW3[0], w, ROW3[1]);
  grille(f, u, ROW3[0]);
}

/** Едикулата: балкон на конзоли с балюстрада, врата в рамка с антаблемент и разкъсан фронтон. */
function aedicule(f, u) {
  const z = ROW2[0] - 0.25;
  f.box('trim', u, 0.45, z - 0.25, 3, 0.9, 0.25);
  for (const s of [-1, 1]) f.box('trim', u + s * 1.15, 0.3, z - 0.95, 0.3, 0.6, 0.7);
  balustrade(f, u - 1.4, u + 1.4, z, 0.95, 0.78, 0.22);
  pane(f, u, z, 1.4, ROW2[1] + 0.25, { sill: false });
  for (const s of [-1, 1]) f.box('trim', u + s * 1.1, 0.12, z, 0.36, 0.24, ROW2[1] + 0.45);
  f.box('trim', u, 0.16, ROW2[0] + ROW2[1] + 0.2, 2.9, 0.32, 0.4);
  f.box('trim', u, 0.22, ROW2[0] + ROW2[1] + 0.6, 3.1, 0.44, 0.18);
  pane(f, u, ROW3[0], 1.45, ROW3[1]);
  const zc = ROW3[0] + ROW3[1] - 0.4;
  f.box('trim', u, 0.18, ROW3[0] + ROW3[1] + 0.1, 2.2, 0.36, 0.12);
  arcBand(f, 'trim', u, zc, 0.85, 1.05, 0, 0.3, 1.9, 2.6, 6);
  arcBand(f, 'trim', u, zc, 0.85, 1.05, 0, 0.3, 0.54, 1.24, 6);
  for (const s of [-1, 1]) f.shape('trim', ballGeo, u + s * 0.33, 0.2, zc + 0.9, 0.13);
  f.shape('trim', ballGeo, u, 0.2, zc + 0.75, [0.16, 0.12, 0.26]);
}
const ballGeo = new THREE.SphereGeometry(1, 10, 7);

/** Вход с арка в цокъла: стъпала, двукрила врата, стъклен полукръг и клинови камъни. */
function gate(f, u, w, spring, o, sill = 0.3) {
  f.arch('shade', u, sill, w, spring + w / 2 - sill, o - 0.25, 0.02);
  f.box('door', u, o - 0.2, sill, w - 0.3, 0.08, spring - sill);
  for (const s of [-1, 1]) f.box('shade', u + s * (w - 0.3) / 4, o - 0.15, sill + 0.4, (w - 0.3) / 2 - 0.3, 0.02, spring - sill - 0.9);
  f.arch('glass', u, spring - 0.1, w - 0.3, (w - 0.3) / 2 + 0.1, o - 0.21, 0.04);
  for (let k = 1; k < 4; k++) {
    const a = (Math.PI * k) / 4, r = (w - 0.3) / 2;
    f.parts.rod('door', [...f.point(u, o - 0.16), spring], [...f.point(u + r * Math.cos(a), o - 0.16), spring + r * Math.sin(a)], 0.03);
  }
  voussoirs(f, 'rough', u, spring, w / 2 + 0.05, w / 2 + 0.95, o, 0.24, 11);
  if (sill < 0.5) steps(f, u, w + 1.6, 2, sill / 2, 0.35, 0.5);
}

/** Главният вход откъм пл. „Княз Александър I“: висока арка, широко стълбище и вази. */
function entrance(f, u) {
  gate(f, u, 2.6, 5.2, 0.25, 1.15);
  steps(f, u, 14, 7, 1.15 / 7, 0.33, 0.5);
  for (const s of [-1, 1]) {
    f.box('granite', u + s * 7.6, 1.2, 0, 1.4, 1.4, 1.0);
    f.box('granite', u + s * 7.6, 1.2, 1.0, 1.0, 1.0, 0.45);
  }
}

/** Права отсечка от фасада: цокъл, антаблемент, атика, пиластри и осите [u, вид]. */
function stretch(f, axes, { rough = false, pilasters = [], top = ATTIC } = {}) {
  const L = f.length;
  socle(f, L, axes.flatMap(([u, kind]) => openings(u, kind)), rough);
  entablature(f, 0, L);
  loftBands(f, 0, L, top);
  for (const u of pilasters) giant(f, u);
  for (const [u, kind] of axes) axis(f, u, kind);
}

/** Дълга фасада: отсечките с осите и пиластрите на ризалита по разстоянието от запада. */
function side(P, segments, flip) {
  const L = segments.at(-1).s + Math.hypot(segments.at(-1).b[0] - segments.at(-1).a[0], segments.at(-1).b[1] - segments.at(-1).a[1]);
  const risalit = segments.find((x) => x.risalit);
  const c = risalit.s + Math.hypot(risalit.b[0] - risalit.a[0], risalit.b[1] - risalit.a[1]) / 2;
  const axes = sideAxes(c).filter(([s]) => s < L - 1.6);
  const pilasters = [-10.9, -6.63, -2.21, 2.21, 6.63, 10.9].map((d) => c + d);
  return segments.map(({ a, b, s, risalit: r }) => {
    const f = flip ? P.wall(b, a) : P.wall(a, b);
    const at = (x) => (flip ? s + f.length - x : x - s);
    const inside = (x) => x > s && x < s + f.length;
    stretch(f, axes.filter(([x]) => inside(x)).map(([x, kind]) => [at(x), kind]),
      { pilasters: r ? pilasters.map(at) : [] });
    return { f, s, at };
  });
}

/** Източната фасада: ъглови павилиони с по-висока атика и ризалит с 13 оси между 14 пиластъра. */
function east(P) {
  const walls = EAST.map(({ a, b }) => P.wall(a, b));
  const [corner1, main, corner2] = walls;
  for (const f of [corner1, corner2]) {
    stretch(f, [[f.length / 2, 'corner']], { top: ATTIC + 0.6 });
    f.box('wall', f.length / 2, -0.8, ATTIC, f.length, 1.6, 0.6);
  }
  const step = 4.41, first = (main.length - 13 * step) / 2;
  const axes = Array.from({ length: 13 }, (_, k) => [first + step * (k + 0.5), k === 6 ? 'door' : k === 4 || k === 8 ? 'arched' : 'east']);
  const pilasters = Array.from({ length: 14 }, (_, k) => Math.min(Math.max(first + step * k, 0.7), main.length - 0.7));
  stretch(main, axes, { rough: true, pilasters });
  return { main, door: axes[6][0] };
}

/** Отсечка без собствени оси: скосявания, ъгли и краищата на крилата. */
function plain(f, windows) {
  socle(f, f.length, windows ? bays(f.length, 3.6, 1.6).flatMap((u) => openings(u, 'wing')) : []);
  entablature(f, 0, f.length);
  loftBands(f, 0, f.length);
  if (windows) for (const u of bays(f.length, 3.6, 1.6)) axis(f, u, 'wing');
}

/** Дали отсечката p–q лежи върху някоя от фасадите с оси. */
function onFacade(p, q) {
  const near = (pt, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(pt[0] - a[0] - t * dx, pt[1] - a[1] - t * dy) < 0.3;
  };
  return [...SOUTH, ...NORTH, ...EAST].some(({ a, b }) => near(p, a, b) && near(q, a, b));
}

/** Опростява ломена линия (Дъглас–Пойкер) с допуск tol: за прозорците по извитите стени. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  let far = 0, at = 0;
  pts.forEach((p, i) => {
    const d = len ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / len : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [far, at] = [d, i];
  });
  if (far <= tol) return [a, b];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

/** Фасадите към двора: измазани, с пет реда прозорци, прост корниз и атика. */
function courtyard(P) {
  for (const f of outline(P, simplify(COURT_UP, 0.2), 0.3, true)) {
    const L = f.length;
    f.box('granite', L / 2, 0.15, 0, L + 0.3, 0.3, 0.5);
    f.box('trim', L / 2, 0.1, BASE - 0.2, L + 0.2, 0.2, 0.25);
    f.box('trim', L / 2, 0.25, 22.9, L + 0.5, 0.5, 0.35);
    f.box('trim', L / 2, 0.4, 23.25, L + 0.8, 0.8, EAVE - 23.25);
    f.box('trim', L / 2, 0.08, ATTIC - 0.25, L + 0.16, 0.16, 0.25);
    if (L < 3) continue;
    for (const u of bays(L, 3.6, 1.5)) {
      for (const [z, h] of [[1.3, 1.7], [4.9, 1.7], ROW1, ROW2, ROW3, LOFT]) pane(f, u, z, 1.3, h, { sill: z !== LOFT[0] });
    }
  }
  for (const f of ANNEX.slice(0, 4).map((p, i, a) => a[i + 1] && P.wall(p, a[i + 1])).filter(Boolean)) {
    f.box('trim', f.length / 2, 0.12, BASE - 0.25, f.length + 0.24, 0.24, 0.25);
    for (const u of bays(f.length, 3.6, 1.2)) for (const [z, h] of [[1.3, 1.7], [4.9, 1.7]]) pane(f, u, z, 1.3, h);
  }
  P.prism('roof', [ANNEX], BASE, 0.05);
}

/** Покривите: светли плочи с ниски скатове по крилата, тъмна около кулата и стъклото на залата. */
function roofs(P) {
  P.prism('roof', [UPPER, COURT_UP, HALL], ATTIC, 0.05);
  P.box('lead', 24.6, CY, ATTIC + 0.05, 23.2, 24.6, 0.06);
  const ridge = (a, b, from, to, depth) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    const m = (from + to) / 2, w = to - from, d = depth - 1.6;
    P.hip('roof', a[0] + dx * m - dy * depth / 2, a[1] + dy * m + dx * depth / 2, ATTIC - 0.4, w, d, 1.05, w - d, 0.3,
      Math.atan2(dy, dx));
  };
  ridge([36.1, 4.8], [-68.3, 34.1], 24, 107.4, 16.3);
  ridge([-62.5, -66.3], [36.1, -30.3], 1, 81, 16.5);
  ridge([-68.3, 34.1], [-88.7, -39.8], 1, 75.7, 21.2);
  for (const f of outline(P, HALL, 1, true)) {
    f.box('trim', f.length / 2, 0.08, ATTIC - 0.25, f.length + 0.16, 0.16, 0.25);
    for (const u of bays(f.length, 3.6, 1.5)) pane(f, u, HALL_TOP + 0.5, 1.2, 1.3, { sill: false });
  }
  P.prism('glass', [HALL], HALL_TOP, 0.12);
  for (let x = 10; x > -17; x -= 3) {
    const yN = -34.4 + (x + 23.4) * 0.381, yS = 4.6 - (x + 23.5) * 0.2674;
    P.box('metal', x, (yN + yS) / 2, HALL_TOP + 0.12, 0.12, yS - yN - 0.2, 0.1);
  }
  for (let y = -29; y < 2; y += 3) {
    const hi = Math.min(12.9, (y + 34.4) / 0.381 - 23.4, (4.6 - y) / 0.2674 - 23.5);
    if (hi > -16.9) P.box('metal', (hi - 16.9) / 2, y, HALL_TOP + 0.12, hi + 16.9, 0.12, 0.1);
  }
  // Машините в лентата между залата и двора, комин и пилон със знаме на южното крило.
  for (const [x, y, w, d, h, mat] of [[-20, -26, 3, 2.2, 1.6, 'shade'], [-23.5, -21, 2.5, 4, 1.8, 'lead'],
    [-20.5, -15, 2.6, 3.5, 2.2, 'shade'], [-24, -9, 3, 3, 1.5, 'lead'], [-20.8, -3.5, 2.4, 4.2, 1.9, 'shade'],
    [-24.5, 0, 2, 2, 1.2, 'lead']]) P.box(mat, x, y, ATTIC, w, d, h);
  const south = P.wall([36.1, 4.8], [-68.3, 34.1]);
  const [cx, cy] = south.point(56, -7);
  P.turned('wall', cx, cy, ATTIC, 4.5, 3, 3.8, Math.atan2(south.t[1], south.t[0]));
  P.turned('trim', cx, cy, ATTIC + 3.8, 4.8, 3.3, 0.25, Math.atan2(south.t[1], south.t[0]));
  const [fx, fy] = south.point(96, -3.5);
  P.column('metal', fx, fy, ATTIC, 0.06, 9.5);
  flag(P, fx, fy, ATTIC + 7.9, 2.2, 1.5, Math.atan2(south.t[1], south.t[0]));
}

export function build(footprint) {
  const P = new Parts(palette);
  P.prism('wall', [OUTER, COURT], 0, BASE);
  P.prism('wall', [UPPER, COURT_UP], BASE, HALL_TOP - BASE);
  P.prism('wall', [UPPER, COURT_UP, HALL], HALL_TOP, ATTIC - HALL_TOP);
  side(P, SOUTH, false);
  side(P, NORTH, true);
  const { main, door } = east(P);
  const outer = simplify(OUTER, 0.12);
  for (let i = 1; i < outer.length; i++) {
    const p = outer[i - 1], q = outer[i];
    const portico = p[0] > 36.3 && q[0] > 36.3;
    if (portico || Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3 || onFacade(p, q)) continue;
    plain(P.wall(p, q), Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.8 && Math.max(p[0], q[0]) < 30);
  }
  courtyard(P);
  roofs(P);
  const label = front(P);
  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = (AXIS * Math.PI) / 180;
  model.add(body);
  label(body);
  inscription(body, main, 'НАРОДНО СЪБРАНИЕ', door, 0.53, 8.12, 7, 0.6, '#c9a85e', 'bold 54px Georgia, serif');
  model.userData.height = 65.2;
  return model;
}
