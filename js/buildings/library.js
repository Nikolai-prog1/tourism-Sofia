// Национална библиотека „Св. св. Кирил и Методий“. Планът е по контур 45 и
// фиг. 1 от техническото задание на НБКМ за фасадите (2019, с. 3–4).
// X е на юг по колонадата, Y към „Кракра“. Котите над терена са приблизителни.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, inscription, lathe, spread } from './kit.js?v=87f05883';

const AXIS = -101.8;
export const view = { bearing: 102, pitch: 60, maxZoom: 18.7 };

// Единадесет повърхности и надпис и в пълния вариант на телефона.
// На компютър model-pack слива всички непрозрачни части.
const palette = {
  stone: '#ded8cb', trim: '#f0ebdf', shade: '#bfb6a6', granite: '#99928a',
  glass: { color: '#394854', roughness: 0.32 }, steel: '#637581',
  wood: '#693d27', tile: '#aa684a', copper: '#548d80',
  light: { color: '#79999b', roughness: 0.34 }, hedge: '#52623c',
};

const FRONT = -27.45, RECESS = -24.85, FLOOR = 2.25, ENT = 13.85, TOP = 18.55;
const INNER = 25.05, WEST = -14.65, EAST = 19.6, EAVE = 15.45;
const sides = [-1, 1];

// Повтарящи се профили. Страната при -Y е в стената. При зъбците е
// скрита и горната страна, при рамките между корниз и перваз – и долната.
function moulding(hideTop, hideBottom) {
  const box = new THREE.BoxGeometry();
  const n = box.attributes.normal;
  const kept = Array.from(box.index.array).filter(i =>
    n.getY(i) >= 0 && !(hideTop && n.getZ(i) > 0) && !(hideBottom && n.getZ(i) < 0));
  const vertices = [...new Set(kept)];
  const g = new THREE.BufferGeometry();
  for (const attr of ['position', 'normal']) {
    const a = box.attributes[attr];
    const data = vertices.flatMap(i => [a.getX(i), a.getY(i), a.getZ(i)]);
    g.setAttribute(attr, new THREE.Float32BufferAttribute(data, 3));
  }
  g.setIndex(kept.map(i => vertices.indexOf(i)));
  return g;
}

const dentil = moulding(true, false);
const jamb = moulding(true, true);
const ledge = moulding(false, false);

// Плоски правоъгълници за тесните фуги и шпроси. Лицето сочи навън и след
// огледалната трансформация в рамката на стената (kit.js сменя индексите).
const face = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
function strip(f, name, x, o, z, w, h) {
  f.shape(name, face, x, o, z, [w, 1, h]);
}

// Обшивки с действителен наклон и общ ръб при улами и била.
function roofFace(P, name, a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute((d ? [a, b, c, d] : [a, b, c]).flat(), 3));
  if (d) g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  P.own(name, g, new THREE.Matrix4());
}

function shell(P) {
  // Нишите на портика и стъпките на двете крила са в самия план.
  P.box('stone', 0, (WEST + RECESS) / 2, 0, 69.6, WEST - RECESS, EAVE);
  for (const s of sides) {
    P.box('stone', s * 30.1, (FRONT + RECESS) / 2, 0, 9.4, RECESS - FRONT, EAVE);
  }
  P.box('stone', 0, (FRONT + RECESS) / 2, ENT, 50.8, RECESS - FRONT, EAVE - ENT);
  for (const s of sides) {
    P.box('stone', s * (35.5 + INNER) / 2, (27.1 + WEST) / 2, 0, 35.5 - INNER, 27.1 - WEST, EAVE);
    P.box('stone', s * 35.15, (-21.3 + WEST) / 2, 0, 0.7, WEST + 21.3, EAVE);
  }
  // Ниското тяло VII има два напречни прохода между четирите светлинни двора.
  P.box('shade', 0, 2.75, 0, INNER * 2, 21.3, 8.15);
  for (const [from, to] of [[WEST, -7.9], [13.4, EAST]]) {
    P.box('shade', 0, (from + to) / 2, 0, 19.2, to - from, 8.15);
    P.box('granite', 0, (from + to) / 2, 8.15, 19.2, to - from, 0.13);
    for (const s of sides) {
      P.box('granite', s * 17.325, (from + to) / 2, 0, 15.45, to - from, 0.15);
    }
  }
  // Източно книгохранилище, осем нива и четирискатен покрив.
  P.box('stone', 0, 27, 0, 58.4, 14.8, 22.35);
  P.box('shade', 0, 27, 21.63, 58.84, 15.24, 0.36);
  P.box('trim', 0, 27, 21.99, 59.14, 15.54, 0.36);
  P.hip('copper', 0, 27, 22.35, 59.2, 15.6, 2.25, 50.4, 0.12);
  P.box('light', 0, 27, 24.59, 50.6, 0.23, 0.12);
}

function roofs(P) {
  // Покривите към булеварда, „Оборище“ и „Шипка“ се оттичат към дворовете.
  const high = 17.85;
  const a = [-34.8, FRONT, high], b = [34.8, FRONT, high];
  const c = [INNER, WEST, EAVE], d = [-INNER, WEST, EAVE];
  roofFace(P, 'tile', a, b, c, d);
  for (const s of sides) {
    const outer = 35.5 * s, inner = INNER * s;
    const corner = s < 0 ? a : b, low = s < 0 ? d : c;
    const top = [outer, 27.1, high], end = [inner, 27.1, EAVE];
    const step = [34.8 * s, -21.3, high], edge = [outer, -21.3, high];
    const panel = (name, ...pts) => roofFace(P, name, ...(s < 0 ? pts.reverse() : pts));
    panel('tile', low, corner, step);
    panel('tile', low, step, edge);
    panel('tile', low, edge, top, end);
    panel('shade', end, top, [outer, 27.1, EAVE]);
    P.rod('granite', corner, low, 0.14);
    P.box('stone', s * 35.29, 2.9, EAVE, 0.42, 48.4, TOP - EAVE);
    P.box('stone', s * 34.59, -24.375, EAVE, 0.42, 6.15, TOP - EAVE);
    P.box('stone', s * 32.35, 26.9, EAVE, 6.3, 0.4, TOP - EAVE);
    P.box('stone', s * 35.13, -21.1, EAVE, 0.74, 0.4, TOP - EAVE);
  }
  P.box('stone', 0, FRONT + 0.22, EAVE, 69.6, 0.44, TOP - EAVE);
  P.gableRoof('light', 0, 2.75, 8.15, 50.1, 21.3, 3.1);
}

// Капителите по снимка 02. По четири двойки завити волути, с изпъкнало
// ребро по средата на всяка лента. Една и съща геометрия за всички колони.
function ribbon(path) {
  const pos = [], indices = [];
  for (let i = 0; i < path.length; i++) {
    const [x, z, w] = path[i];
    const a = path[Math.max(0, i - 1)], b = path[Math.min(i + 1, path.length - 1)];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const k of [-1, 0, 1]) {
      const o = k ? -Math.min(0.115, w * 1.13) : w * 0.87;
      pos.push(x - k * w * Math.sin(angle), o, z + k * w * Math.cos(angle));
    }
    for (let j = 3 * i; i && j < 3 * i + 2; j++) indices.push(j - 3, j - 2, j, j, j - 2, j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const scroll = ribbon([
  [0.165, 0, 0.042], [0.22, 0.33, 0.07], [0.30, 0.49, 0.12],
  ...spread(0, 1, 14).map(t => {
    const a = Math.PI * (1 - 2.85 * t), r = 0.213 - 0.18 * t;
    return [0.53 + Math.cos(a) * r, 0.82 + Math.sin(a) * r, 0.087 - 0.067 * t];
  }),
]);
// Един венец и сърцевина, без скрит гръб. Лицето сочи по +o.
// Подложката е кръгла, а розетката има четири изпъкнали листенца.
function relief(radius, depth, scallop) {
  const pos = [0, depth, 0], indices = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = radius * (i % 2 ? scallop : 1);
    const x = r * Math.cos(a), z = -r * Math.sin(a);
    pos.push(x, -0.02, z, x * 0.9, depth * 0.68, z * 0.9);
    const j = 1 + i * 2, next = 1 + (i + 1) % 8 * 2;
    indices.push(j, next, next + 1, j, next + 1, j + 1, 0, j + 1, next + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const disc = relief(0.21, 0.235, 1);
const bud = relief(0.127, 0.115, 0.68);
const garland = ribbon(spread(0, 1, 9).map(t => [t * 0.76, 0.13 * t * t, 0.048]));
const base = lathe([[0.81, 0], [0.81, 0.07], [0.76, 0.14], [0.69, 0.17], [0.67, 0.25],
  [0.71, 0.3], [0.68, 0.35], [0.62, 0.38], [0.60, 0.46]], 16);
const shaft = lathe([[0.60, 0], [0.588, 3], [0.508, 9.43]], 20);
const capital = lathe([[0.508, 0], [0.57, 0.03], [0.57, 0.09], [0.535, 0.11],
  [0.54, 0.29], [0.58, 0.32], [0.58, 0.37], [0.535, 0.4], [0.55, 0.87],
  [0.61, 1.18], [0.71, 1.35], [0.71, 1.41]], 16);

// Камбаната прелива от кръг към квадрат със заоблени ъгли под абака.
// Релефите на съседните страни се срещат върху тези ъгли.
const flare = capital.attributes.position;
for (let i = 0; i < flare.count; i++) {
  const x = flare.getX(i), y = flare.getY(i);
  const t = THREE.MathUtils.smoothstep(flare.getZ(i), 0.43, 1.33);
  const k = 1 + t * (Math.hypot(x, y) / Math.max(Math.abs(x), Math.abs(y)) - 1) * 0.87;
  flare.setXY(i, x * k, y * k);
}
capital.computeVertexNormals();

function column(P, x) {
  const y = -26.6;
  P.box('trim', x, y, FLOOR, 1.65, 1.65, 0.1);
  P.at('trim', base, x, y, 2.35);
  P.at('trim', shaft, x, y, 2.81);
  P.at('trim', capital, x, y, 12.24);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 * i, dx = Math.cos(a), dy = Math.sin(a);
    const f = P.wall([x, y], [x + dx, y + dy]);
    for (const s of sides) {
      f.shape('trim', scroll, 0, 0.535, 12.67, [s, 1, 0.94]);
      f.shape('stone', disc, s * 0.53, 0.34, 13.44);
      f.shape('stone', bud, s * 0.54, 0.548, 13.44, 0.85);
      f.shape('stone', bud, s * 0.27, 0.51, 12.96, 0.65);
    }
    f.shape('trim', bud, 0, 0.55, 13.02, 0.87);
  }
  P.box('stone', x, y, 13.64, 1.52, 1.52, 0.1);
  P.box('trim', x, y, 13.74, 1.69, 1.69, ENT - 13.74);
}

// Високи крила с горен отваряем прозорец. Первазите и рамките са релефни,
// а фините деления са само лица, без невидими страни в стената.
function windowBay(f, u, upper, detailed = false) {
  const z = upper ? 10.02 : 3.48, h = upper ? 2.69 : 3.14;
  const w = 1.43, top = z + h, bar = z + h * 0.64;
  strip(f, 'shade', u, 0.027, z + h / 2, w + 0.32, h + 0.29);
  strip(f, 'steel', u, 0.052, z + h / 2, w + 0.1, h + 0.1);
  strip(f, 'glass', u, 0.078, z + h / 2, w, h);
  strip(f, 'steel', u, 0.089, z + h * 0.32, w - 0.05, h * 0.64);
  strip(f, 'stone', u, 0.119, bar, w, 0.11);
  strip(f, 'stone', u, 0.118, (bar + z) / 2, 0.08, bar - z);
  for (const s of sides) {
    strip(f, 'stone', u + s * (w / 2 - 0.03), 0.115, z + h / 2, 0.065, h);
    f.shape('stone', jamb, u + s * (w / 2 + 0.117), 0.108, z + h / 2, [0.16, 0.216, h + 0.1]);
  }
  f.shape('trim', ledge, u, 0.13, top + 0.11, [w + 0.41, 0.26, 0.12]);
  f.shape('shade', dentil, u, 0.18, z - 0.1, [1.94, 0.36, 0.16]);
  f.box('granite', u, 0.215, z - 0.047, 2.08, 0.43, 0.05);
  if (upper) return;
  f.box('shade', u, 0.114, top + 0.17, 1.99, 0.23, 0.55);
  f.box('stone', u, 0.155, top + 0.2, 1.89, 0.26, 0.48);
  f.box('trim', u, 0.24, top + 0.72, 2.32, 0.48, 0.16);
  f.box('stone', u, 0.17, FLOOR, 1.88, 0.34, z - FLOOR - 0.18);
  if (detailed) {
    strip(f, 'shade', u, 0.36, 2.86, 1.54, 0.51);
    strip(f, 'stone', u, 0.38, 2.86, 1.43, 0.42);
    f.shape('trim', bud, u, 0.38, 2.86, 1.75);
  }
}

function door(f, u) {
  const top = 7.34;
  f.box('shade', u, 0.05, FLOOR, 2.88, 0.1, top - FLOOR);
  strip(f, 'glass', u, 0.124, 4.41, 2.32, 4.32);
  for (const s of sides) {
    const x = u + s * 0.524;
    f.box('wood', x, 0.15, FLOOR + 0.08, 1.03, 0.08, 3.13);
    for (const z of [2.96, 3.94, 4.92]) {
      f.box('tile', x, 0.205, z - 0.428, 0.865, 0.05, 0.856);
      strip(f, 'wood', x, 0.24, z, 0.77, 0.75);
      f.box('tile', x, 0.247, z - 0.28, 0.596, 0.05, 0.56);
      f.shape('wood', bud, x, 0.272, z, 0.86);
    }
    f.box('stone', u + s * 0.102, 0.29, 3.22, 0.041, 0.13, 0.37);
    f.box('stone', x, 0.235, FLOOR + 0.08, 0.98, 0.06, 0.097);
    f.box('stone', u + s * 1.29, 0.195, FLOOR, 0.27, 0.39, top - FLOOR);
    f.box('trim', u + s * 1.137, 0.235, FLOOR, 0.074, 0.47, 4.37);
    f.shape('trim', garland, u + s * 0.2, 0.362, 6.96, [s, 1, 1]);
    f.shape('trim', bud, u + s * 0.91, 0.33, 7.05);
  }
  // Двете посоки на ромбовидната решетка над вратите, отсечени по правоъгълника.
  for (const s of sides) {
    for (let i = -3; i <= 8; i++) {
      const start = i * 0.25, lo = Math.max(0, -start), hi = Math.min(1, 2.1 - start);
      const m = f.matrix(u + s * (start + (hi + lo) / 2 - 1.05), 0.172, 5.53 + (hi + lo) / 2);
      m.multiply(new THREE.Matrix4().makeRotationY(-s * Math.PI / 4));
      f.parts.add('steel', face, m.scale(new THREE.Vector3((hi - lo) * Math.SQRT2, 1, 0.025)));
    }
  }
  f.box('wood', u, 0.186, 5.46, 2.2, 0.14, 0.1);
  f.box('stone', u, 0.2, 6.56, 2.31, 0.24, 0.78);
  f.box('trim', u, 0.25, 6.57, 2.36, 0.45, 0.12);
  f.box('trim', u, 0.29, 6.79, 0.72, 0.49, 0.44);
  f.box('trim', u, 0.28, top, 3.04, 0.56, 0.16);
}

// Общ профил по външните стени. Най-широката плоча излиза над реда зъбци.
function cornice(f) {
  const mid = f.length / 2;
  for (const [name, z, h, out] of [
    ['trim', ENT, 0.34, 0.21], ['shade', 14.19, 0.12, 0.26], ['trim', 14.31, 0.15, 0.33],
    ['stone', 14.46, 1.59, 0.13], ['shade', 16.05, 0.16, 0.29], ['trim', 16.21, 0.14, 0.49],
    ['shade', 16.35, 0.35, 0.39], ['trim', 16.7, 0.16, 0.88], ['shade', 16.86, 0.12, 0.95],
    ['trim', 16.98, 0.2, 1.08], ['stone', 17.18, 0.12, 1.15], ['shade', 17.3, 0.11, 0.15],
    ['trim', 18.27, 0.22, 0.14], ['granite', 18.49, TOP - 18.49, 0.19],
  ]) f.box(name, mid, out / 2 - 0.01, z, f.length + 2 * out, out + 0.02, h);
  const n = Math.round(f.length / 0.58);
  for (let i = 0; i < n; i++) {
    f.shape('trim', dentil, (i + 0.5) * f.length / n, 0.505, 16.56, [0.238, 0.29, 0.28]);
  }
}

function baseCourse(f) {
  const mid = f.length / 2;
  f.box('shade', mid, 0.1, 0, f.length + 0.4, 0.2, FLOOR);
  for (const z of [0.46, 1.02, 1.58]) strip(f, 'granite', mid, 0.213, z, f.length, 0.036);
  f.box('granite', mid, 0.15, 1.9, f.length + 0.6, 0.3, 0.19);
  f.box('trim', mid, 0.19, 2.09, f.length + 0.76, 0.38, 0.16);
}

function terrace(P) {
  // Кадастърът включва извитите подпорни стени, стълбите и двете кръгли чела.
  // Дъгите минават през точките при x = 9, 13, 18, 22 и 24.5 м.
  const arc = [[8.7, -33.2], [11, -33.08], [13, -33.06], [15.5, -33.2],
    [18, -33.5], [20.5, -33.98], [22.5, -34.55], [25.2, -35.96]];
  const edge = [[28.3, FRONT], [28.3, -29.55], [25.2, -35.96], ...arc.slice(0, -1).reverse()];
  const ring = [...edge.map(([x, y]) => [-x, y]), [-8.2, -33.2], [-8.2, -31.65], [8.2, -31.65], [8.2, -33.2], ...edge.slice().reverse()];
  P.prism('shade', [ring], 0, FLOOR - 0.17);
  P.prism('granite', [ring], FLOOR - 0.17, 0.17);
  P.box('granite', 0, (RECESS + FRONT) / 2, 0, 50.8, RECESS - FRONT, FLOOR);
  for (const s of sides) {
    for (let i = 1; i < edge.length; i++) {
      const [x, y] = edge[i - 1], [xx, yy] = edge[i];
      const f = P.wall([s * x, y], [s * xx, yy]);
      f.box('shade', f.length / 2, 0, FLOOR - 0.16, f.length + 0.08, 0.36, 0.19);
      f.box('shade', f.length / 2, 0, FLOOR - 0.36, f.length + 0.06, 0.28, 0.16);
      if (i > 3) f.box('hedge', f.length / 2, s * 0.59, FLOOR, f.length + 0.12, 0.91, 0.55);
    }
    P.column('granite', 25.2 * s, -36, 0, 0.8, FLOOR);
    P.column('shade', 25.2 * s, -36, FLOOR, 0.87, 0.15);
    const x = s * 9.02;
    P.box('granite', x, -33.54, 0, 1.64, 3.9, 2.47);
    P.box('shade', x, -33.54, 2.47, 1.83, 4.12, 0.16);
    P.box('shade', x, -33.54, 2.63, 1.96, 4.22, 0.16);
    P.box('shade', x, -33.54, 2.79, 1.69, 3.88, 0.17);
    P.box('granite', x, -35.52, 0.61, 1.1, 0.08, 1.48);
    P.box('shade', x, -35.57, 0.71, 0.94, 0.09, 1.28);
  }
  for (let i = 0; i < 12; i++) {
    const d = 0.33 * (12 - i);
    P.box('granite', 0, -31.65 - d / 2, i * FLOOR / 12, 16.4, d, FLOOR / 12);
    P.box('shade', 0, -31.65 - d, (i + 1) * FLOOR / 12 - 0.052, 16.4, 0.08, 0.052);
  }
}

function portico(P) {
  terrace(P);
  const inner = P.wall([0, RECESS], [1, RECESS]);
  const front = P.wall([-34.8, FRONT], [34.8, FRONT]);
  cornice(front);
  // Каменните редове в дъното на портика. Фугите остават зад дограмата.
  for (let i = 1; i < 24; i++) strip(inner, 'shade', 0, 0.015, FLOOR + i * 0.48, 50.8, 0.021);
  for (let i = -6; i <= 6; i++) {
    windowBay(inner, i * 4, true);
    if (Math.abs(i) < 2) door(inner, i * 4);
    else windowBay(inner, i * 4, false, true);
    if (i < 6) column(P, i * 4 + 2);
  }
  for (const s of sides) {
    const x = s * 30.1;
    baseCourse(P.wall([x - 4.7, FRONT], [x + 4.7, FRONT]));
    for (const upper of [false, true]) windowBay(front, 34.8 + x, upper, true);
    P.box('trim', s * 25.6, -26.15, FLOOR, 0.52, 2.69, ENT - FLOOR);
    front.shape('glass', bud, 34.8 + s * 21.3, 0.14, 15.26);
  }
  return (body) => inscription(body, front, [...'НАРОДНА БИБЛИОТЕКА КИРИЛ И МЕТОДИЙ'].join('   '),
    34.8, 0.18, 15.26, 42.8, 1.21, '#35393a', '54px Arial, sans-serif');
}

function wings(P) {
  // Северният вход е откъм „Оборище“. Броят оси по страничните улици е по
  // ритъма на западната фасада, понеже тук короните на дърветата скриват стените.
  for (const s of sides) {
    const f = P.wall([35.5 * s, s > 0 ? -21.3 : 27.1], [35.5 * s, s > 0 ? 27.1 : -21.3]);
    const corner = P.wall([s * 34.8, s > 0 ? FRONT : -21.3], [s * 34.8, s > 0 ? -21.3 : FRONT]);
    const back = P.wall([s > 0 ? 35.5 : -29.2, 27.1], [s > 0 ? 29.2 : -35.5, 27.1]);
    for (const wall of [f, corner, back]) {
      cornice(wall);
      baseCourse(wall);
      if (wall !== f) {
        windowBay(wall, wall.length / 2, false);
        windowBay(wall, wall.length / 2, true);
      }
    }
    for (const [i, u] of spread(2.2, 46.2, 12).entries()) {
      windowBay(f, u, true);
      if (s < 0 && i === 6) {
        serviceDoor(f, u);
        continue;
      }
      windowBay(f, u, false);
      f.box('granite', u, 0.225, 0.32, 1.77, 0.1, 1.19);
      strip(f, 'glass', u, 0.29, 0.91, 1.48, 0.98);
      for (const dx of [-0.38, 0, 0.38]) strip(f, 'steel', u + dx, 0.31, 0.91, 0.045, 0.98);
    }
    for (const y of [-20.67, 26.46]) {
      P.column('granite', 35.59 * s, y, 0, 0.092, 16.35);
      for (const z of [2.28, 7.45, 13.62]) P.column('steel', 35.59 * s, y, z, 0.12, 0.14);
    }
  }
}

function serviceDoor(f, u) {
  f.box('shade', u, 0.26, 0, 3.19, 0.52, 4.65);
  f.box('glass', u, 0.55, 0, 2.45, 0.13, 4.29);
  for (const s of sides) {
    f.box('wood', u + s * 0.551, 0.64, 0.15, 1.06, 0.1, 3.07);
    strip(f, 'glass', u + s * 0.551, 0.72, 2.02, 0.83, 2.04);
    f.box('trim', u + s * 1.41, 0.54, 0, 0.37, 0.22, 4.49);
  }
  f.box('trim', u, 0.52, 4.49, 3.68, 1.04, 0.26);
  f.box('granite', u, 0.72, 0, 3.41, 1.44, 0.15);
}

// Книгохранилище. Вертикалното остъкляване към дворовете е описано в
// заданието. Делението към „Кракра“ е възстановка по същия модул.
function stacks(P) {
  const east = P.wall([29.2, 34.4], [-29.2, 34.4]);
  const west = P.wall([-29.2, EAST], [29.2, EAST]);
  for (const f of [east, west]) {
    const outer = f === east;
    const count = outer ? 19 : 17;
    const mid = f.length / 2;
    f.box('shade', mid, 0.1, 0, f.length, 0.2, 1.35);
    f.box('trim', mid, 0.17, 1.35, f.length, 0.34, 0.18);
    f.box('trim', mid, 0.14, 20.96, f.length, 0.28, 0.18);
    for (const u of spread(mid - 1.44 * (count - 1), mid + 1.44 * (count - 1), count)) {
      const door = outer && Math.abs(u - mid) < 0.05;
      const bottom = door ? 4.75 : 1.75;
      const h = 20.66 - bottom, z = bottom + h / 2;
      strip(f, 'shade', u, 0.035, z, 1.53, h + 0.28);
      strip(f, 'glass', u, 0.064, z, 1.25, h);
      strip(f, 'steel', u, 0.085, z, 0.072, h);
      for (const s of sides) f.box('stone', u + s * 0.82, 0.1, bottom - 0.13, 0.24, 0.2, h + 0.26);
      for (let i = door ? 2 : 1; i < 8; i++) {
        const level = 1.75 + i * 2.4;
        strip(f, 'steel', u, 0.11, level - 0.78, 1.25, 0.056);
        strip(f, outer ? 'shade' : 'steel', u, 0.134, level - 0.12, 1.49, 0.44);
      }
      if (door) serviceDoor(f, u);
    }
  }
  for (const s of sides) {
    const f = P.wall([s * 29.2, s < 0 ? 34.4 : 27.1], [s * 29.2, s < 0 ? 27.1 : 34.4]);
    f.box('shade', 3.65, 0.1, 0, 7.3, 0.2, 1.53);
    for (const u of [2.27, 5.03]) {
      f.box('shade', u, 0.09, 1.72, 1.78, 0.18, 19.03);
      for (let i = 0; i < 8; i++) {
        strip(f, 'glass', u, 0.209, 2.9 + 2.4 * i, 1.31, 1.76);
        strip(f, 'stone', u, 0.235, 2.9 + 2.4 * i, 0.064, 1.76);
      }
    }
  }
}

function courts(P) {
  for (const s of sides) {
    const side = P.wall([INNER * s, s > 0 ? EAST : WEST], [INNER * s, s > 0 ? WEST : EAST]);
    const front = P.wall([s > 0 ? INNER : -9.6, WEST], [s > 0 ? 9.6 : -INNER, WEST]);
    for (const f of [side, front]) {
      f.box('shade', f.length / 2, 0.16, EAVE - 0.42, f.length, 0.32, 0.42);
      f.box('steel', f.length / 2, 0.27, EAVE - 0.06, f.length, 0.29, 0.12);
      for (const u of spread(1.95, f.length - 1.95, f === side ? 9 : 4)) {
        for (const z of [3.53, 10.77]) {
          if (f === side && z < 5 && Math.abs(u - f.length / 2) < 10.65) continue;
          f.box('shade', u, 0.079, z, 1.88, 0.16, 3.08);
          strip(f, 'glass', u, 0.176, z + 1.54, 1.56, 2.8);
          strip(f, 'stone', u, 0.21, z + 1.54, 0.08, 2.8);
          strip(f, 'stone', u, 0.211, z + 2, 1.56, 0.09);
        }
      }
    }
    for (const [y, dir] of [[-7.9, 1], [13.4, -1]]) {
      const f = P.wall([0, y], [dir, y]);
      for (const u of [11.65, 15.4, 19.15, 22.9]) {
        strip(f, 'glass', u * s, 0.05, 4.85, 2, 3);
        strip(f, 'stone', u * s, 0.085, 4.85, 0.09, 3);
      }
      P.box('trim', s * 9.46, y - dir * 3.06, 8.28, 0.28, 6.12, 0.44);
    }
  }
}

// Тънките фалцове следват ската. Едно лице е достатъчно от всяка
// видима страна на покрива, защото долната страна е в обема.
const batten = new THREE.PlaneGeometry();
function rib(P, name, x, y, z, width, length, rise) {
  const m = new THREE.Matrix4().makeRotationX(Math.atan2(rise, length));
  m.setPosition(x, y, z).scale(new THREE.Vector3(width, Math.hypot(length, rise), 1));
  P.add(name, batten, m);
}

function roofDetails(P) {
  // Общ оберлихт над читалнята, малък над заемното гише и тераси от двете страни.
  P.box('steel', 0, 2.75, 11.23, 50.1, 0.26, 0.18);
  for (const s of sides) {
    for (const x of spread(-24.88, 24.88, 35)) rib(P, 'steel', x, 2.75 + s * 5.325, 9.73, 0.126, 10.65, -s * 3.1);
    for (let i = 1; i <= 8; i++) {
      P.box('steel', 0, 2.75 + s * i * 10.65 / 8, 11.25 - 3.1 * i / 8, 50.1, 0.09, 0.084);
    }
    for (const x of spread(-24.9, 24.9, 38)) rib(P, 'light', x, 27 + s * 3.93, 23.51, 0.115, 7.74, -s * 2.25);
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      P.box('tile', 0, WEST - 12.8 * t, EAVE + t * 2.4, 50.1 + t * 19.5, 0.058, 0.042);
      P.box('tile', s * (INNER + t * 10.45), 2.475, EAVE + t * 2.4, 0.06, 34.18, 0.04);
    }
    for (const end of sides) {
      P.rod('light', [s * 25.2, 27, 24.6], [s * 29.6, 27 + end * 7.8, 22.35], 0.105);
    }
  }
  P.box('steel', 0, 16.5, 8.28, 12.7, 4.35, 0.33);
  P.gableRoof('light', 0, 16.5, 8.61, 12.4, 4.08, 0.79);
  for (const x of spread(-6.18, 6.18, 11)) {
    for (const s of sides) rib(P, 'steel', x, 16.5 + s * 1.02, 9.03, 0.078, 2.04, -s * 0.79);
  }
  // Ниските четирискатни издатини на северния скат и комините са по въздушната снимка.
  for (const y of [-7, -1.3, 4.4, 10.1, 15.8]) {
    P.box('shade', -28.42, y, 15.6, 4.6, 4.37, 1.21);
    P.hip('granite', -28.42, y, 16.81, 4.91, 4.62, 1.08, 0.42, 0.42);
  }
  for (const [x, y, z] of [
    ...[-24, -16, -8, 0, 8, 16, 24].map(x => [x, -18.9, 16.75]),
    ...[-11, -1, 9, 17].map(y => [29.8, y, 17.13]),
    [-32, -11, 17.51], [-32, 1, 17.51], [-32, 13, 17.51],
  ]) {
    P.box('tile', x, y, z - 1.14, 0.82, 0.68, 1.53);
    P.box('glass', x, y, z + 0.39, 0.78, 0.64, 0.21);
    P.box('granite', x, y, z + 0.6, 1.03, 0.86, 0.12);
  }
}

export function build() {
  const P = new Parts(palette);
  shell(P);
  roofs(P);
  roofDetails(P);
  wings(P);
  stacks(P);
  courts(P);
  const sign = portico(P);
  const root = new THREE.Group();
  // Запазваме споделените върхове и за преноса през model-worker.
  const body = P.build({ indexed: true });
  sign(body);
  body.rotation.z = AXIS * Math.PI / 180;
  body.translateX(-0.4); // средата между кадастралните страни при X = −35,9 и +35,1 м
  root.add(body);
  return root;
}
