// Партийният дом, днес Народно събрание (арх. Пецо Златев и колектив, завършен 1954–1955).
//
// Ос по дължината на крилата (AXIS = 167,6° от изток): +x към Ларгото (запад), +y на юг, +z нагоре,
// метри от footprint.at. Контурът е кадастралният 68134.405.3.4 (node scripts/dev/plan.mjs
// arhitektura:20=167.6) с разредени точки по дъгите. Главната фасада с портика и кулата гледа към
// Ларгото (x = 40,5). Северното крило е по бул. „Дондуков“ (105 м), южното към пл. „Атанас Буров“
// (108,4 м), а източното с главния вход към пл. „Княз Александър I“ (76,7 м).
//
// Обемите: гранитен цокъл до 9 м с два реда прозорци; три етажа, главен корниз до 23,6 м и атика до
// 27,7 м; по средата на дългите фасади ризалит с шест гигантски коринтски пиластъра и вход с арка,
// а по източната 14 пиластъра, главният вход и атика, по-висока с 0,6 м. Портикът и блокът под
// кулата са в party-house-front.js, кулата в party-house-tower.js, общите средства в
// party-house-kit.js.
//
// Мерките са от обща камерна задача по четири снимки от Commons (Spiritia 2018, Plamen Agov 2012,
// Kristian pp, Plamen Agov от бул. „Тодор Александров“): кадастралните ъгли са опорни точки, а
// височините са общи неизвестни. Повечето точки се наслагват до около 0,15 м, единични до 0,5 м.
// Теренът е наклонен: при Ларгото тротоарът е с около 1 м по-ниско от средата на южната
// фасада, която е нулата на модела. Северната фасада повтаря ритъма на южната: на снимките от
// запад тя се вижда само косо (същите редове и едикула) и осите ѝ не са измерени. Покривите и залата са по въздушната снимка на Esri,
// поправена за наклона ѝ; височините в двора са приблизителни (±2 м).
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, bays, inscription, outline } from './kit.js?v=5b881977';
import { arcBand } from './nevsky-domes.js?v=5b881977';
import { door as leaves, lantern, portico, PORTICO_WALL } from './party-house-front.js?v=5b881977';
import {
  ATTIC, BASE, CY, balustrade, bead, flatCapital, glaze, lid, masonry, openWall, plate, slab, steps, surround, voussoirs,
} from './party-house-kit.js?v=5b881977';
import { flag } from './party-house-parts.js?v=5b881977';
import { tower } from './party-house-tower.js?v=5b881977';

const AXIS = 167.6;
export const view = { bearing: 102, pitch: 58, maxZoom: 18.2 };

const palette = {
  wall: '#dad2c1', trim: '#e2dbcb', relief: '#cfc6b4', shade: '#b3a993',
  granite: '#8f867a', rough: '#867d71', joint: '#5d564d', step: '#a39c91', frame: '#5b5a58',
  roof: '#c4c1b9', flash: '#54534f',
  glass: { color: '#3b4a54', metalness: 0.15, roughness: 0.3 },
  sash: { color: '#e6e6e1', roughness: 0.6 },
  door: '#5e3527', leaf: '#5d7a45',
  metal: { color: '#2d3233', metalness: 0.55, roughness: 0.4 },
  spire: { color: '#4b5250', metalness: 0.25, roughness: 0.55 },
  copper: { color: '#7d9c8a', metalness: 0.15, roughness: 0.6 },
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
// Над цокъла портикът е отдръпнат до стената зад колоните. Пристройката в двора стига до ANNEX_TOP:
// на въздушната снимка покривът ѝ е изместен колкото за тази височина.
const ANNEX = [[-60.8, -19], [-56.6, -20.4], [-50.8, 0.7], [-55, 2], [-60.8, -19]];
const ANNEX_TOP = 18;
const UPPER = OUTER.map(([x, y]) => [Math.min(x, PORTICO_WALL), y]);
const COURT_UP = COURT.filter(([x, y]) => !(x > -57 && x < -50.7 && y > -21 && y < 1));
// Залата между крилата: тъмното стъкло с извита източна стена.
const HALL = [[10, -21.6], [10, -7.7], [-12.5, -1.6], [-14.2, -8], [-15, -15.5], [-14.3, -22.5], [-12.1, -29.7], [10, -21.6]];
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

// Долен ръб и височина на прозорците по редове.
const ROW1 = [9.3, 2.55], ROW2 = [14.35, 2.2], ROW3 = [18.5, 1.7], LOFT = [23.78, 1.3];
const LOW = [2, 1.65], MIDDLE = [5.75, 1.45];
const WIDTH = 1.3, CAPITAL = 19.55, ARCHITRAVE = 21.1, EAVE = 23.6;

/** Осите по дългите фасади, по снимката на южната: [разстояние от западния ъгъл, вид]. */
const LONG = [[8, 'wing'], [13.85, 'aedicule'], ...[19.4, 22.95, 26.5, 30.05, 33.6, 37.15, 40.7].map((s) => [s, 'wing']),
  ...[-2, -1, 0, 1, 2].map((k) => [54.5 + 4.18 * k, k ? 'risalit' : 'gate']),
  ...[68.9, 72.4, 75.95, 79.5, 83.05, 86.55, 90.05].map((s) => [s, 'wing']), [95.75, 'aedicule'], [101.45, 'wing']];
const GIANTS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => 54.5 + 4.18 * k);
const RICH = ['risalit', 'gate', 'east', 'arched', 'door'];

/** Отворите в гранитния цокъл за една ос. */
function lowOpenings(u, kind) {
  const arch = (w, z, spring, around, d = 0.5) => ({ u, z, w, h: spring + w / 2 - z, arch: true, around, d });
  if (kind === 'gate') return [arch(2.7, 0, 4.7, 2.3, 0.9)];
  if (kind === 'door') return [arch(2.8, 0, 5.1, 2.35, 0.9)];
  if (kind === 'arched') return [arch(2.1, 1.75, 5.35, 1.75)];
  if (kind === 'aedicule') return [arch(1.7, 2.5, 6.05, 1.6)];
  if (kind === 'east') return [{ u, z: 3, w: 1.6, h: 2.65, d: 0.4, edge: 0.1 }];
  return [LOW, MIDDLE].map(([z, h]) => ({ u, z, w: 1.15, h, d: 0.4, edge: 0.03 }));
}

/** Гранитният цокъл: пояс, зидария, корниз и дограмата в отворите. Излиза зад краищата, за да обиколи ъгъла. */
function socle(f, axes, rough) {
  const L = f.length, holes = axes.flatMap(([u, kind]) => lowOpenings(u, kind));
  slab(f, 'granite', L / 2, 0, L + 0.9, 1.1, 0.45);
  slab(f, 'granite', L / 2, 1.1, L + 0.8, 0.14, 0.4);
  masonry(f, -0.32, L + 0.32, 1.2, BASE - 0.45, holes, rough ? { course: 0.78, block: 1.55, rough } : {});
  slab(f, 'granite', L / 2, BASE - 0.45, L + 1, 0.45, 0.5);
  for (const [u, kind] of axes) {
    if (kind === 'gate') gate(f, u);
    else if (kind === 'door') entrance(f, u);
    else if (kind === 'arched' || kind === 'aedicule') archedWindow(f, lowOpenings(u, kind)[0], rough);
    else {
      for (const h of lowOpenings(u, kind)) {
        glaze(f, h, kind === 'east' ? 0 : -0.1);
        if (h.w > 1.5) surround(f, { ...h, w: 1.42 }, { mat: 'frame', b: 0.16, d: 0.12, o: 0.18 });
      }
      plate(f, 'frame', u, 0.35, 0.95, 0.36, 0.46); // отдушник към сутерена
    }
  }
}

/** Прозорец с арка в цокъла: тъмна рамка, бяла дограма и пано с конзоли под перваза. */
function archedWindow(f, { u, z, w, h }, rough) {
  const spring = z + h - w / 2, inner = w - 0.5, sill = rough ? 3 : z + 0.1;
  plate(f, 'frame', u, z, w, sill - z, 0.05);
  glaze(f, { u, z: sill, w: inner, h: spring + inner / 2 - sill, arch: true }, 0.02);
  arcBand(f, 'frame', u, spring, inner / 2, w / 2 + 0.02, 0, 0.12, 0, Math.PI, 10);
  for (const s of [-1, 1]) slab(f, 'frame', u + s * (inner / 2 + 0.13), sill, 0.26, spring - sill, 0.12);
  slab(f, 'frame', u, sill - 0.14, w + 0.2, 0.16, 0.5);
  if (rough) for (const s of [-1, 1]) slab(f, 'frame', u + s * 0.78, sill - 0.75, 0.22, 0.62, 0.3, 0.05);
  voussoirs(f, 'rough', u, spring, w / 2, rough ? 1.75 : 1.6, 0.25, 0.24);
}

/** Вход в средата на дълга фасада: арка с дървени врати, стъпало и фенери. */
function gate(f, u) {
  leaves(f, u, 0.3, 2.7, 4.7, -0.55);
  voussoirs(f, 'rough', u, 4.7, 1.35, 2.3, 0.25, 0.26, 11);
  steps(f, u, 4, 2, 0.15, 0.35, 0.3);
  for (const s of [-1, 1]) lantern(f, u + s * 2.5, 3.9);
}

/** Главният вход откъм пл. „Княз Александър I“: тъмен архиволт, площадка с шест стъпала и вази. */
function entrance(f, u) {
  leaves(f, u, 1.35, 2.2, 5.1, -0.35);
  arcBand(f, 'frame', u, 5.1, 1.1, 1.45, 0, 0.3, 0, Math.PI, 12);
  for (const s of [-1, 1]) {
    slab(f, 'frame', u + s * 1.27, 1.2, 0.34, 3.9, 0.3);
    lantern(f, u + s * 2.75, 5);
    slab(f, 'step', u + s * 7.6, 0, 2.1, 1.3, 1.5, 1.7);
    slab(f, 'step', u + s * 7.6, 1.3, 2.2, 0.14, 1.6, 1.65);
    f.shape('step', bead, u + s * 7.6, 2.45, 1.72, [0.95, 0.95, 0.3]);
    f.shape('leaf', bead, u + s * 7.6, 2.45, 1.95, [0.8, 0.8, 0.28]);
  }
  voussoirs(f, 'rough', u, 5.1, 1.45, 2.35, 0.25, 0.28, 11);
  steps(f, u, 13, 5, 0.19, 0.36, 1.5);
  slab(f, 'step', u, 0, 13, 0.95, 1.5);
  steps(f, u, 3.6, 2, 0.2 + 0.95 / 2, 0.36, 0.3);
}

/** Главният антаблемент: архитрав на две ленти, фриз, конзоли и корона до 23,6 м. */
function entablature(f) {
  const L = f.length, m = L / 2, band = (z, h, d) => slab(f, 'trim', m, z, L + 2 * d, h, d);
  band(ARCHITRAVE, 0.28, 0.08);
  band(ARCHITRAVE + 0.28, 0.26, 0.14);
  band(22.35, 0.2, 0.12);
  band(22.55, 0.3, 0.26);
  band(22.85, 0.36, 0.34);
  const n = Math.max(1, Math.round(L / 0.82));
  for (let i = 0; i <= n; i++) slab(f, 'trim', L * i / n, 22.88, 0.27, 0.32, 0.6, 0.34);
  band(23.21, 0.2, 1.18);
  band(23.41, EAVE - 23.41, 1.32);
  lid(f, m, EAVE, L + 2.7, 1.35);
}

/** Атиката: корниз на 26,2 м и отдръпнат парапет с обшивка; top е горният ръб. */
function loftBands(f, top) {
  const L = f.length, m = L / 2, band = (z, h, d) => slab(f, 'trim', m, z, L + 2 * d, h, d);
  band(top - 1.5, 0.12, 0.08);
  band(top - 1.38, 0.26, 0.3);
  lid(f, m, top - 1.12, L + 0.66, 0.33);
  band(top - 0.3, 0.3, 0.1);
  lid(f, m, top, L + 0.3, 0.15);
}

/** Прозорците на една ос над цокъла: отворите и после рамките им. */
const upperRows = (kind) => (kind === 'aedicule' ? [ROW1, [13.85, 2.95], [18.7, 1.5], LOFT] : [ROW1, ROW2, ROW3, LOFT]);
function dress(f, u, kind) {
  const rich = RICH.includes(kind), rows = upperRows(kind).map(([z, h]) => ({ u, z, w: WIDTH, h }));
  for (const h of rows) glaze(f, h, -0.24);
  const [first, second, third, loft] = rows, top = first.z + first.h, w = rich ? 2.9 : 2.1;
  surround(f, first, { sill: false });
  slab(f, 'trim', u, top + 0.2, w - 0.5, 0.42, 0.14);
  slab(f, 'trim', u, top + 0.62, w, 0.2, 0.4);
  lid(f, u, top + 0.82, w, 0.42);
  if (rich) {
    for (const s of [-1, 1]) {
      slab(f, 'trim', u + s * 1.02, BASE, 0.3, top - BASE, 0.14);
      slab(f, 'trim', u + s * 1.02, top - 0.05, 0.28, 0.67, 0.3);
    }
  }
  surround(f, loft, { b: 0.16, sill: false });
  slab(f, 'trim', u, loft.z + loft.h + 0.1, 0.26, 0.32, 0.17);
  if (kind === 'aedicule') return aedicule(f, u, third);
  for (const h of [second, third]) {
    surround(f, h);
    if (kind !== 'corner') for (let k = -2; k <= 2; k++) plate(f, 'shade', u + k * 0.15, h.z - 0.42, 0.08, 0.2, 0.02);
  }
  if (rich) {
    slab(f, 'trim', u, second.z + second.h + 0.38, 2.5, 0.2, 0.32);
    lid(f, u, second.z + second.h + 0.58, 2.5, 0.34);
  }
}

/** Едикулата: балкон на конзоли, врата между пиластри, антаблемент и разкъсан фронтон около прозореца над нея. */
function aedicule(f, u, above) {
  const z = 13.85, head = 17.3;
  slab(f, 'trim', u, z - 0.28, 4.6, 0.28, 1.05);
  lid(f, u, z, 4.6, 1.07);
  for (const s of [-1, 1]) {
    slab(f, 'trim', u + s * 1.75, z - 1.25, 0.42, 0.97, 0.7);
    slab(f, 'trim', u + s * 1.75, z - 1.65, 0.36, 0.42, 0.35);
    slab(f, 'trim', u + s * 2.05, z, 0.4, 0.95, 0.4, 0.62);
    slab(f, 'trim', u + s * 1.72, z, 0.62, head - z, 0.3);
    slab(f, 'trim', u + s * 1.72, head - 0.3, 0.74, 0.3, 0.38);
    slab(f, 'trim', u + s * 0.95, z, 0.5, 3.15, 0.14);
    // Двете дъги на фронтона с волута при прозореца.
    const q = s > 0 ? [0, Math.PI / 2] : [Math.PI / 2, Math.PI];
    arcBand(f, 'trim', u + s * 1.02, 18.62, 0.72, 0.98, 0, 0.42, ...q, 6);
    slab(f, 'trim', u + s * 1.98, 18.45, 0.62, 0.3, 0.42);
    f.shape('trim', bead, u + s * 1.02, 0.25, 19.42, [0.2, 0.2, 0.2]);
  }
  balustrade(f, u - 1.85, u + 1.85, z, 0.95, 0.82, 0.26);
  slab(f, 'trim', u, 16.85, 2.6, 0.45, 0.16);
  slab(f, 'trim', u, head, 4.1, 0.62, 0.4);
  slab(f, 'trim', u, head + 0.62, 4.5, 0.2, 0.62);
  slab(f, 'trim', u, head + 0.82, 4.95, 0.33, 0.82);
  lid(f, u, head + 1.15, 5, 0.85);
  surround(f, above, { sill: false, d: 0.16 });
  slab(f, 'trim', u, above.z + above.h + 0.12, 0.4, 0.42, 0.24);
}

/** Гигантски пиластър от цокъла до архитрава с коринтски капител. */
function giant(f, u, w = 1.25) {
  slab(f, 'trim', u, BASE, w + 0.28, 0.3, 0.5);
  slab(f, 'trim', u, BASE + 0.3, w + 0.14, 0.2, 0.43);
  slab(f, 'wall', u, BASE + 0.5, w, CAPITAL - BASE - 0.5, 0.35);
  f.shape('trim', flatCapital, u, 0.35, CAPITAL, [w, w, (ARCHITRAVE - CAPITAL) / 1.2]);
}

/** Отсечка от външна фасада с осите [u, вид]; без оси е сляпа стена. */
function stretch(f, axes, { rough = false, pilasters = [], top = ATTIC } = {}) {
  const holes = axes.flatMap(([u, kind]) => upperRows(kind).map(([z, h]) => ({ u, z, w: WIDTH, h, d: 0.28 })));
  openWall(f, 'wall', 0, f.length, BASE, top, holes);
  socle(f, axes, rough);
  entablature(f);
  loftBands(f, top);
  for (const u of pilasters) giant(f, u);
  for (const [u, kind] of axes) dress(f, u, kind);
}

/** Дълга фасада: отсечките с осите и пиластрите по разстоянието от запада. */
function side(P, segments, flip) {
  for (const { a, b, s, risalit } of segments) {
    const f = flip ? P.wall(b, a) : P.wall(a, b);
    const at = (x) => (flip ? s + f.length - x : x - s), inside = ([x]) => x > s && x < s + f.length - 1.6;
    stretch(f, LONG.filter(inside).map(([x, kind]) => [at(x), kind]), { rough: risalit, pilasters: risalit ? GIANTS.map(at) : [] });
  }
}

/** Източната фасада: два ъгъла и ризалит с 13 оси между 14 пиластъра и по-висока атика. */
function east(P) {
  const [corner1, main, corner2] = EAST.map(({ a, b }) => P.wall(a, b));
  for (const f of [corner1, corner2]) stretch(f, [[f.length / 2, 'corner']]);
  const L = main.length, step = 4.41, first = (L - 13 * step) / 2, top = ATTIC + 0.6;
  // Прозорците с арка в цокъла се редуват с правоъгълните от двете страни на входа.
  const axes = Array.from({ length: 13 }, (_, k) => [first + step * (k + 0.5), k === 6 ? 'door' : k % 2 ? 'east' : 'arched']);
  stretch(main, axes, { rough: true, top, pilasters: Array.from({ length: 14 }, (_, k) => Math.min(Math.max(first + step * k, 0.75), L - 0.75)) });
  const back = -1.2;
  main.box('wall', L / 2, back / 2 - 0.05, ATTIC, L - 0.02, -back - 0.1, 0.55);
  main.box('roof', L / 2, back / 2, top - 0.05, L, -back, 0.06);
  return { main, door: axes[6][0] };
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

/** Стена без украса от z0 до z1: към двора и залата. */
const curtain = (f, z0, z1, mat = 'wall') => plate(f, mat, f.length / 2, z0, f.length, z1 - z0, 0);
const plainWindow = (f, u, [z, h], sill = true) => {
  glaze(f, { u, z, w: 1.3, h }, 0.03);
  if (sill) slab(f, 'trim', u, z - 0.15, 1.7, 0.15, 0.2);
};

/** Фасадите към двора: измазани, с шест реда прозорци, прост корниз и атика; и пристройката. */
function courtyard(P) {
  for (const f of outline(P, simplify(COURT_UP, 0.2), 0.05, true)) {
    const L = f.length;
    curtain(f, 0, ATTIC);
    slab(f, 'granite', L / 2, 0, L, 0.5, 0.3);
    slab(f, 'trim', L / 2, BASE - 0.2, L, 0.25, 0.15);
    slab(f, 'trim', L / 2, 22.95, L, 0.3, 0.45);
    slab(f, 'trim', L / 2, 23.25, L, EAVE - 23.25, 0.75);
    lid(f, L / 2, EAVE, L, 0.78);
    slab(f, 'trim', L / 2, ATTIC - 0.25, L, 0.25, 0.14);
    if (L < 3) continue;
    for (const u of bays(L, 3.6, 1.5)) {
      for (const row of [[1.3, 1.7], [4.9, 1.7], ROW1, ROW2, ROW3, LOFT]) plainWindow(f, u, row, row !== LOFT);
    }
  }
  for (const f of outline(P, ANNEX, 0.3)) {
    curtain(f, 0, ANNEX_TOP);
    slab(f, 'trim', f.length / 2, ANNEX_TOP - 0.3, f.length + 0.3, 0.3, 0.18);
    for (const u of bays(f.length, 3.6, 1.2)) for (const row of [[1.3, 1.7], [4.9, 1.7], ROW1, ROW2]) plainWindow(f, u, row);
  }
  P.prism('roof', [ANNEX], ANNEX_TOP - 0.05, 0.07);
}

/** Залата между крилата: стените над стъклото и металната решетка. */
function hall(P) {
  for (const f of outline(P, HALL, 1, true)) {
    curtain(f, HALL_TOP, ATTIC);
    slab(f, 'trim', f.length / 2, ATTIC - 0.25, f.length, 0.25, 0.12);
    for (const u of bays(f.length, 3.4, 1.4)) plainWindow(f, u, [HALL_TOP + 0.7, 1.4], false);
  }
  P.prism('glass', [HALL], HALL_TOP - 0.1, 0.12);
  const cross = (k, value) => HALL.slice(1).flatMap((q, i) => {
    const p = HALL[i];
    if ((p[k] - value) * (q[k] - value) >= 0) return [];
    return [p[1 - k] + (q[1 - k] - p[1 - k]) * (value - p[k]) / (q[k] - p[k])];
  }).sort((a, b) => a - b);
  for (let x = 7; x > -15; x -= 2.75) {
    const [a, b] = cross(0, x);
    P.box('metal', x, (a + b) / 2, HALL_TOP, 0.12, b - a, 0.12);
  }
  for (let y = -27; y < -2; y += 2.75) {
    const [a, b] = cross(1, y);
    P.box('metal', (a + b) / 2, y, HALL_TOP, b - a, 0.1, 0.1);
  }
}

/** Покривите: ниски скатове с бяла ламарина, вътрешната ивица на южното крило, машините и комините. */
function roofs(P) {
  P.prism('step', [UPPER, COURT_UP, HALL], ATTIC - 0.05, 0.06);
  const ridge = (a, b, from, to, depth, w0 = 0.9) => {
    const f = P.wall(a, b), w = to - from, d = depth - w0, [x, y] = f.point((from + to) / 2, -(w0 + d / 2));
    P.hip('roof', x, y, ATTIC, w, d, 0.95, w - d * 0.7, 0.3, Math.atan2(f.t[1], f.t[0]));
  };
  ridge([36.1, 4.8], [-68.3, 34.1], 22, 107, 9.8);
  ridge([-62.5, -66.3], [36.1, -30.3], 1.2, 83, 16);
  ridge([-68.3, 34.1], [-88.7, -39.8], 1.2, 75.5, 20.6, 1.6);

  // По вътрешната ивица на южното крило: редица капандури и кръгли оберлихти над залата.
  const south = P.wall([36.1, 4.8], [-68.3, 34.1]), angle = Math.atan2(south.t[1], south.t[0]);
  const on = (s, inner, mat, w, d, h, z = ATTIC) => { const [x, y] = south.point(s, -inner); P.turned(mat, x, y, z, w, d, h, angle); };
  for (let k = 0; k < 14; k++) {
    on(25.5 + k * 2.45, 11.1, 'roof', 1.05, 1.9, 1);
    on(25.5 + k * 2.45, 12.1, 'glass', 0.85, 0.12, 0.75, ATTIC + 0.12);
  }
  for (let k = 0; k < 6; k++) {
    const [x, y] = south.point(29 + k * 4.6, -14.2);
    P.column('trim', x, y, ATTIC, 0.8, 0.35);
    P.dome('glass', x, y, ATTIC + 0.35, 0.7, 0.3, null, 12);
  }
  for (const [s, inner, w, d, h, mat] of [[71, 12.5, 3.4, 2.2, 1.7, 'shade'], [76, 13.2, 2.2, 2.6, 1.3, 'roof'], [80.5, 12.3, 4.2, 1.6, 1.5, 'shade'],
    [54.7, 6.5, 3, 2.6, 2.1, 'wall'], [54.7, 6.5, 3.4, 3, 0.2, 'trim']]) on(s, inner, mat, w, d, h, mat === 'trim' ? ATTIC + 2.1 : ATTIC);
  // Северното крило: две редици малки оберлихти по вътрешния скат.
  const north = P.wall([-62.5, -66.3], [36.1, -30.3]), turn = Math.atan2(north.t[1], north.t[0]);
  for (let k = 0; k < 11; k++) {
    const [x, y] = north.point(22 + k * 5.3, k % 2 ? -11 : -13);
    P.turned('glass', x, y, ATTIC + 0.3, 1, 0.8, 0.5, turn);
  }
  // Климатичните машини между залата и двора, въздуховодите и инсталациите зад кулата.
  for (const [x, y, w, d, h, mat] of [[-19.5, -27.5, 3, 2.2, 1.6, 'step'], [-24, -25, 4.6, 1.4, 1.4, 'roof'], [-19, -22.4, 2.2, 3.6, 2, 'roof'],
    [-24.6, -20.6, 4.4, 1.8, 1.3, 'step'], [-19.2, -17, 2.4, 2.8, 1.7, 'step'], [-24.6, -16.2, 4.6, 2.2, 1.6, 'roof'], [-20.5, -12.6, 8.5, 0.8, 0.9, 'metal'],
    [-25, -10, 3.4, 2, 1.5, 'step'], [-19.4, -8.6, 2, 3.8, 1.9, 'roof'], [-24.4, -5.6, 4, 1.6, 1.3, 'roof'], [-19, -3.2, 2.6, 2.6, 1.8, 'step'],
    [-24, -2, 3.2, 1.6, 1.3, 'step'], [13, -17.5, 3.2, 1.6, 1.2, 'metal'], [13, -13.5, 3.2, 1.6, 1.4, 'step'], [13, -9.6, 3.2, 1.6, 1.2, 'metal']]) {
    P.box(mat, x, y, ATTIC, w, d, h);
  }
  const [fx, fy] = south.point(82, -5);
  P.column('metal', fx, fy, ATTIC + 0.5, 0.06, 8);
  flag(P, fx, fy, ATTIC + 7, 2.2, 1.45, angle);
}

export function build() {
  const P = new Parts(palette);
  side(P, SOUTH, false);
  side(P, NORTH, true);
  const { main, door } = east(P);
  const outer = simplify(OUTER, 0.12);
  for (let i = 1; i < outer.length; i++) {
    const [p, q] = [outer[i - 1], outer[i]], f = P.wall(p, q);
    if ((p[0] > 36.3 && q[0] > 36.3) || onFacade(p, q)) continue;
    const windows = f.length > 2.8 && Math.max(p[0], q[0]) < 30;
    stretch(f, windows ? bays(f.length, 3.6, 1.6).map((u) => [u, 'wing']) : []);
  }
  // Късите стени между крилата и портика над цокъла.
  for (const [p, q] of [[[36.4, -25.8], [PORTICO_WALL, -25.6]], [[PORTICO_WALL, -0.2], [36.7, 0]]]) curtain(P.wall(p, q), BASE, ATTIC + 0.1);
  courtyard(P);
  hall(P);
  roofs(P);
  const label = portico(P);
  tower(P);
  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = (AXIS * Math.PI) / 180;
  model.add(body);
  label(body);
  inscription(body, main, 'НАРОДНО СЪБРАНИЕ', door, 0.52, 8.78, 6.6, 0.62, '#c9a85e', 'bold 54px Georgia, serif');
  model.userData.height = 69.9;
  return model;
}
