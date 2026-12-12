// Ротонда „Св. Георги“ (IV в.): кръгла куполна зала от червени тухли върху квадратна основа
// с полукръгли ъглови ниши, източна пристройка, барабан с осем прозореца и нисък керемиден
// покрив с кръст. Около нея са ниските руини на античния комплекс по кадастралния контур.
//
// Мерките: нишите, двете кръгли основи на север и юг и пристройката са по дъгите и ъглите на
// кадастралния контур (68134.100.344.2); барабанът е по контура в OpenStreetMap (⌀ 12,6 м, 15 м);
// височините са по снимки 01 и 05 в „object-photos/Археология/Ротондата Св. Георги Победоносец“,
// направени от изток. Оста е тази на контура: +x гледа на 108° (изток-югоизток), +y на 18°.
import { Parts, placed, window, outline } from './kit.js';
import { metresFrom, ringsAround } from '../frame.js';

const AXIS = -18;
const CENTRE = [23.3228653, 42.6969084]; // центърът на барабана
const palette = {
  brick: '#a65e44', stone: '#d5cbba', ruin: '#a7765e', rubble: '#a69a8c',
  roof: '#bc6541', glass: '#2b2725', iron: '#3b3734',
};

const LOW = 8.6; // горе на долния обем
const SLAB = 0.2; // каменният корниз над него
const TILES = 0.12; // керемидите върху долния обем
const DRUM = 6.3; // радиус на барабана
const EAVE = 13.1; // стрехата на покрива
const ROOF = 2.7; // височината на конуса
const SQUARE = 6.4; // половината от страната на квадратната основа
const NICHE = 2.7; // радиус на ъгловите ниши
const NICHES = [[5.95, 4.76], [5.95, -4.76], [-5.95, 4.76], [-5.95, -4.76]];
const EAST = { x0: 6, x1: 13.3, y0: -3, y1: 3.3 }; // източната пристройка
const STUBS = [[4.5, -9.3, 3.1, 3.6], [4.55, 9.3, 3.1, 4.4]]; // кръглите основи: x, y, радиус, височина
const BELOW = -0.6; // стените влизат малко в земята, за да не остава процеп по релефа

const circle = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});

/** Стена, допирателна към окръжност в посока a; външната страна е навън, а u = length / 2 е допирът. */
function tangent(P, cx, cy, r, a, length) {
  const t = [-Math.sin(a), Math.cos(a)], p = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  return P.wall([p[0] - t[0] * length / 2, p[1] - t[1] * length / 2], [p[0] + t[0] * length / 2, p[1] + t[1] * length / 2]);
}

/** Точката е в сградата на Ротондата (с отстъп m): там руините не се рисуват. */
function inBody(x, y, m) {
  if (Math.abs(x) <= SQUARE + m && Math.abs(y) <= SQUARE + m) return true;
  if (x >= EAST.x0 - m && x <= EAST.x1 + m && y >= EAST.y0 - m && y <= EAST.y1 + m) return true;
  return [...NICHES.map(([cx, cy]) => [cx, cy, NICHE]), ...STUBS].some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) <= r + m);
}

// Повтаряем „случаен“ ред за височините и прекъсванията на руините.
const rnd = (i) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function rotunda(P) {
  // долният обем: квадрат, четири ниши и източната пристройка; отгоре каменен корниз и керемиди
  P.box('brick', 0, 0, BELOW, 2 * SQUARE, 2 * SQUARE, LOW - BELOW);
  P.box('stone', 0, 0, LOW, 2 * SQUARE + 0.5, 2 * SQUARE + 0.5, SLAB);
  P.box('roof', 0, 0, LOW + SLAB, 2 * SQUARE + 0.1, 2 * SQUARE + 0.1, TILES);
  for (const [x, y] of NICHES) {
    P.prism('brick', [circle(x, y, NICHE, 28)], BELOW, LOW - BELOW);
    P.prism('stone', [circle(x, y, NICHE + 0.25, 28)], LOW, SLAB);
    P.prism('roof', [circle(x, y, NICHE + 0.05, 28)], LOW + SLAB, TILES);
    const f = tangent(P, x, y, NICHE, Math.atan2(y, x), 1.6);
    window(f, 0.8, 3.1, 0.75, 3.1, { top: 'arch', frame: 'stone', sill: false });
  }
  const { x0, x1, y0, y1 } = EAST, ym = (y0 + y1) / 2;
  P.box('brick', (x0 + x1) / 2, ym, BELOW, x1 - x0, y1 - y0, LOW - BELOW);
  P.box('stone', (x0 + x1) / 2 + 0.12, ym, LOW, x1 - x0 + 0.25, y1 - y0 + 0.5, SLAB);
  P.box('roof', (x0 + x1) / 2, ym, LOW + SLAB, x1 - x0 - 0.1, y1 - y0 + 0.1, TILES);
  const east = P.wall([x1, y0], [x1, y1]);
  window(east, east.length / 2, 5.3, 1.35, 2.2, { top: 'arch', frame: 'stone', sill: false });
  east.archFrame('ruin', east.length / 2, 1.6, 2.2, 2.3, 0.22, 0, 0.05); // сляпата арка отдолу
  // северната и южната страна между нишите, и входът от запад
  for (const f of [P.wall([SQUARE, SQUARE], [-SQUARE, SQUARE]), P.wall([-SQUARE, -SQUARE], [SQUARE, -SQUARE])]) {
    window(f, f.length / 2, 5.3, 1.1, 2.1, { top: 'arch', frame: 'stone', sill: false });
  }
  const west = P.wall([-SQUARE, SQUARE], [-SQUARE, -SQUARE]);
  west.archFrame('stone', west.length / 2, 0, 1.7, 2.9, 0.3, 0, 0.14);
  west.arch('glass', west.length / 2, 0, 1.7, 2.9, 0, 0.05);

  // барабанът с осем прозореца и коничният покрив с кръст
  P.prism('brick', [circle(0, 0, DRUM, 56)], LOW + SLAB, EAVE - LOW - SLAB);
  for (let i = 0; i < 8; i++) {
    const f = tangent(P, 0, 0, DRUM, (i * Math.PI) / 4, 1.4);
    window(f, 0.7, 10.1, 0.85, 1.85, { top: 'arch', frame: 'stone', sill: false });
  }
  P.prism('roof', [circle(0, 0, DRUM + 0.45, 56)], EAVE - 0.1, 0.16); // стрехата отдолу
  P.dome('roof', 0, 0, EAVE + 0.06, DRUM + 0.45, ROOF, [[1, 0], [0.6, 0.43], [0.06, 0.97], [0, 1]], 56);
  const top = EAVE + 0.06 + ROOF;
  P.box('iron', 0, 0, top - 0.1, 0.12, 0.12, 1.45);
  P.box('iron', 0, 0, top + 0.85, 0.1, 0.75, 0.1);
  return top + 1.35;
}

/** Ниските руини: стени по кадастралния контур извън Ротондата, с прекъсвания, и двете кръгли основи. */
function ruins(P, ring) {
  outline(P, ring).forEach((f, i) => {
    const L = f.length;
    const parts = [];
    if (L < 5) parts.push([0, L]);
    else {
      for (let u = 0, k = 0; u < L - 0.6; k++) {
        const len = Math.min(L - u, 2.6 + 2.4 * rnd(i * 7 + k));
        parts.push([u, u + len]);
        u += len + 0.9 + 0.9 * rnd(i * 13 + k);
      }
    }
    parts.forEach(([a, b], k) => {
      const [x, y] = f.point((a + b) / 2, -0.35);
      if (inBody(x, y, 0.8)) return;
      const h = 0.7 + 1.3 * rnd(i * 31 + k * 5);
      f.box('rubble', (a + b) / 2, -0.35, BELOW, b - a, 0.7, h - 0.28 - BELOW);
      f.box('ruin', (a + b) / 2, -0.35, h - 0.28, b - a, 0.7, 0.28);
    });
  });
  // две напречни стени в западната част, между чупките на контура
  for (const [k, x] of [[0, -11.7], [1, -17]]) {
    const f = P.wall([x, -5.95], [x, 5.85]);
    for (const [a, b] of [[0, 4.9], [6.3, f.length]]) {
      const h = 0.9 + 0.8 * rnd(97 + k * 3 + a);
      f.box('rubble', (a + b) / 2, 0, BELOW, b - a, 0.7, h - 0.28 - BELOW);
      f.box('ruin', (a + b) / 2, 0, h - 0.28, b - a, 0.7, 0.28);
    }
  }
  for (const [x, y, r, h] of STUBS) {
    P.prism('ruin', [circle(x, y, r, 28)], BELOW, h - BELOW);
    const f = tangent(P, x, y, r, 0, 2.6);
    f.arch('glass', 1.3, h - 2.4, 1.5, 2.1, 0, 0.05);
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const height = rotunda(P);
  if (footprint.rings) ruins(P, ringsAround(footprint.rings, CENTRE, metresFrom(footprint.at), AXIS)[0]);
  const model = placed(AXIS, P);
  model.children[0].position.set(...metresFrom(footprint.at)(CENTRE), 0);
  model.userData.height = Math.round(height);
  return model;
}

// Отгоре и от юг-югозапад: двата лица към слънцето са осветени, а дворът се вижда над сградите.
export const view = { bearing: 18, pitch: 45, maxZoom: 19.3 };
