// Национален дворец на културата (арх. Александър Баров, 1981).
//
// Корпусът е осмоъгълник с център C и четири диагонални кули. Кадастралният контур
// (ref 92) описва подиума и терасите на нивото на терена, а не стените над тях.
// Размерите са от обща сметка на камерите по два въздушни кадъра, снимка от югозапад
// и ортофото; източниците и отклоненията са в отчета от 27.12.
//
// Тук u е на изток, v на север, а началото е в средата на корпуса. Северният вход гледа към +v.
// Една осмина се чертае веднъж за северната страна (u > 0) и се повтаря чрез octants.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, bays, localPlan, outline, spread } from './kit.js?v=5b881977';
import { bronzeSun } from './ndk-sun.js?v=5b881977';

const AXIS = -7.4;
export const view = { bearing: 185, pitch: 59, maxZoom: 17.85 };
const C = [-3.79, 26.52];

const palette = {
  stone: '#d9d3c5', panel: '#ebe6da', rib: '#c9c2b2', joint: '#8f877a',
  glass: { color: '#1d1a19', metalness: 0.25, roughness: 0.2 },
  glassSky: { color: '#272525', metalness: 0.3, roughness: 0.18 },
  glassWarm: { color: '#30261f', metalness: 0.2, roughness: 0.28 },
  frame: { color: '#4b4039', metalness: 0.3, roughness: 0.55 },
  fascia: { color: '#37322d', metalness: 0.3, roughness: 0.6 },
  spandrel: { color: '#5a4b41', metalness: 0.25, roughness: 0.55 },
  copper: { color: '#8ba195', metalness: 0.12, roughness: 0.7 },
  copperPale: { color: '#9bab9a', metalness: 0.12, roughness: 0.7 },
  seam: { color: '#6b8075', metalness: 0.15, roughness: 0.66 },
  terrace: '#847b74', roof: '#b3a79c', pave: '#b7b0a5', grass: '#5d7340', red: '#5c2523',
  rail: { color: '#a7a8a6', metalness: 0.5, roughness: 0.4 },
  banner: '#e7e6e2', poster: '#46576b',
  bronze: { color: '#4d4a3e', metalness: 0.54, roughness: 0.53 },
  bronzeLight: { color: '#8b836d', metalness: 0.54, roughness: 0.4 },
  bronzeDark: { color: '#3a3732', metalness: 0.46, roughness: 0.57 },
};

// Коти: терен 0, тераса 5, връх на ребрата 30,3, кули 36,2, глави на кулите 40,8.
const DECK = 5, GLASS_TOP = 26.57, ROOF1 = 28.4, FIN_TOP = 30.3;
const R = 56.32, S = 11.35;               // стъклената стена: отстояние и половин дължина
const LEVELS = [7.33, 10.38, 14.34, 15.5, 18.47, 19.66, 22.5, 23.74];
const JOINTS = [14.3, 18.4, 22.4, 26.5];
const FIN = { step: 2.8, leg: 2.05, u: 11.38, v: 56.5 };
const TOWER = { half: 7.61, slot: 4.02, front: 49.56, face: 53.15, low: 43.93, high: 38.06, top: 36.18, head: 40.81 };
const HEAD = [[33.35, 7.61], [29.84, 11.12], [23.11, 4.39]];
const ANNEX_ROOF = 11.9;

const cube = new THREE.BoxGeometry(1, 1, 1);
/** Кутия само с нужните страни (0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z): гърбът на профилите не се вижда. */
function faces(...keep) {
  const g = new THREE.BufferGeometry();
  const slice = (name) => new Float32Array(keep.flatMap((k) => [...cube.attributes[name].array.slice(k * 12, k * 12 + 12)]));
  g.setAttribute('position', new THREE.BufferAttribute(slice('position'), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(slice('normal'), 3));
  g.setIndex(keep.flatMap((_, i) => [0, 2, 1, 2, 3, 1].map((k) => k + 4 * i)));
  return g;
}
const post = faces(2, 0, 1), beam = faces(2, 4, 5), front = faces(2);
// Стоящ фалц: два наклонени ръба по z, върхът е към +y.
const ridge = (() => {
  const g = new THREE.BufferGeometry();
  const l = [-0.5, 0, 0], r = [0.5, 0, 0], t = [0, 1, 0], up = ([x, y]) => [x, y, 1];
  const quad = (a, b) => [a, up(a), up(b), a, up(b), b];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...quad(l, t), ...quad(t, r)].flat(), 3));
  g.computeVertexNormals();
  return g;
})();

/** Същите части, но всичко добавено минава през матрицата m. */
function through(P, m) {
  const Q = Object.create(P);
  Q.add = (name, geometry, matrix) => P.add(name, geometry, m.clone().multiply(matrix));
  Q.world = Object.create(P.world, { parts: { value: Q } });
  return Q;
}
const SIDES = ['N', 'W', 'S', 'E'];
function sides(P, draw) {
  SIDES.forEach((side, i) => draw(through(P, new THREE.Matrix4().makeRotationZ(i * Math.PI / 2)), side));
}
function octants(P, draw) {
  sides(P, (Q, side) => {
    draw(Q, side);
    draw(through(Q, new THREE.Matrix4().makeScale(-1, 1, 1)), side);
  });
}

/** Осмоъгълник с отстояние r и половин страна s, обратно на часовника. */
const octagon = (r, s) => [[r, -s], [r, s], [s, r], [-s, r], [-r, s], [-r, -s], [-s, -r], [s, -r]];
const closed = (ring) => [...ring, ring[0]];
const mirrored = (half) => [...half, ...half.map(([u, v]) => [-u, v]).reverse()];

/** Равен многоъгълник в пространството, обиколен обратно на часовника, гледан отвън. */
function sheet(P, name, corners) {
  const points = corners.filter((p, i) => Math.hypot(...p.map((v, k) => v - corners.at(i - 1)[k])) > 1e-6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.slice(2).flatMap((p, i) => [...points[0], ...points[i + 1], ...p]), 3));
  g.computeVertexNormals();
  P.own(name, g, new THREE.Matrix4());
}

/** Медна обшивка: лист и стоящи фалцове по наклона, перпендикулярни на първия ръб. */
function copper(P, points, pitch = 1.2, name = 'copper') {
  sheet(P, name, points);
  const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
  const along = b.clone().sub(a), length = along.length();
  along.normalize();
  const normal = along.clone().cross(c.clone().sub(b)).normalize();
  const slope = normal.clone().cross(along);
  const flat = points.map((p) => {
    const d = new THREE.Vector3(...p).sub(a);
    return [d.dot(along), d.dot(slope)];
  });
  const from = Math.min(...flat.map(([x]) => x)), to = Math.max(...flat.map(([x]) => x));
  const n = Math.max(1, Math.round((to - from) / pitch));
  for (let i = 1; i < n; i++) {
    const x = from + (to - from) * i / n, cuts = [];
    flat.forEach(([x0, y0], k) => {
      const [x1, y1] = flat[(k + 1) % flat.length];
      if ((x0 <= x) !== (x1 <= x)) cuts.push(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
    });
    if (cuts.length < 2) continue;
    const y = Math.min(...cuts), h = Math.max(...cuts) - y;
    if (h < 0.15) continue;
    const at = a.clone().addScaledVector(along, x).addScaledVector(slope, y);
    P.add('seam', ridge, new THREE.Matrix4().makeBasis(
      along.clone().multiplyScalar(-0.13), normal.clone().multiplyScalar(0.1), slope.clone().multiplyScalar(h)).setPosition(at));
  }
}

/** Наклонен пояс между два осмоъгълника. */
function skirt(P, low, high, z0, z1, pitch) {
  low.forEach((a, i) => {
    const j = (i + 1) % low.length;
    copper(P, [[...a, z0], [...low[j], z0], [...high[j], z1], [...high[i], z1]], pitch, i % 2 ? 'copper' : 'copperPale');
  });
}

function ribs(f, from, to, z0, z1, pitch = 0.36, o = 0) {
  for (const u of bays(to - from, pitch, pitch / 2)) f.shape('rib', post, from + u, o + 0.03, (z0 + z1) / 2, [pitch * 0.46, 0.08, z1 - z0]);
}

/** Мрежата на окачената фасада: вертикали през равна стъпка и хоризонтали по етажите. */
function grid(f, from, to, z0, z1, count, levels, { width = 0.15, depth = 0.16 } = {}) {
  for (const u of spread(from, to, count + 1)) f.shape('frame', post, u, depth / 2, (z0 + z1) / 2, [width, depth, z1 - z0]);
  for (const z of levels) if (z > z0 + 0.1 && z < z1 - 0.1) f.shape('frame', beam, (from + to) / 2, depth / 2 - 0.02, z, [to - from, depth, 0.13]);
}

/** Отделни стъкла с различен тон, за да не е фасадата едно черно петно. */
function panes(f, from, to, z0, z1, count, levels, seed) {
  const step = (to - from) / count, z = [z0, ...levels.filter((h) => h > z0 && h < z1), z1];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < z.length - 1; j++) {
      const k = (Math.imul(i * 7 + seed, 374761393) ^ Math.imul(j + 17, 1274126177)) >>> 0;
      if (k % 5 > 1) continue;
      f.shape(k % 5 ? 'glassSky' : 'glassWarm', front, from + (i + 0.5) * step, -0.48, (z[j] + z[j + 1]) / 2, [step, 1, z[j + 1] - z[j]]);
    }
  }
}

function railing(f, from, to, z, o = 0) {
  for (const h of [0.5, 0.95]) f.shape('rail', beam, (from + to) / 2, o, z + h, [to - from, 0.06, 0.05]);
  for (const u of bays(to - from, 2.2, 0.1)) f.shape('rail', post, from + u, o, z + 0.48, [0.06, 0.06, 0.95]);
}

/* ---------- корпус ---------- */

function flatFacade(P, side) {
  const f = P.wall([S, R], [-S, R]), mid = S, bottom = side === 'S' ? ANNEX_ROOF : DECK;
  panes(f, 0, 2 * S, bottom, GLASS_TOP, 12, LEVELS, SIDES.indexOf(side) * 11 + 3);
  grid(f, 0, 2 * S, bottom, GLASS_TOP, 12, LEVELS);
  f.shape('spandrel', beam, mid, 0.05, (GLASS_TOP + ROOF1) / 2, [2 * S, 0.3, ROOF1 - GLASS_TOP]);
  railing(f, 0, 2 * S, ROOF1, -0.3);
  if (side === 'S') return;
  plate(f, mid);
  if (side === 'N') {
    bronzeSun(f, mid, 0.95, 24.24);
    balcony(f, mid);
  }
}

/** Плочата със „Слънцето“; на запад стои същата плоча без релеф. Краищата са издадени ръбове. */
function plate(f, u) {
  const half = 5.65, z0 = 18.6, z1 = 29.4;
  const section = [[-half, 0], [-half, 0.75], [-half + 0.75, 1.35], [-half + 1.5, 0.75], [half - 1.5, 0.75], [half - 0.75, 1.35], [half, 0.75], [half, 0]];
  extrude(f, 'panel', section, u, z0, z1);
  extrude(f, 'copper', section, u, z1, z1 + 0.14);
}

function balcony(f, u) {
  const half = 5.65, z0 = 10.4, z1 = 11.7;
  extrude(f, 'panel', [[-half, 0], [-half, 1.7], [-half + 0.75, 2.3], [-half + 1.5, 1.7], [half - 1.5, 1.7], [half - 0.75, 2.3], [half, 1.7], [half, 0]], u, z0, z1);
  for (const s of [-1, 1]) f.box('panel', u + s * (half - 0.75), 1.15, z1, 1.4, 1.5, 0.65);
  f.box('fascia', u, 0.8, z1, 2 * half - 3, 1.5, 0.08);
  railing(f, u - half + 1.5, u + half - 1.5, z1, 1.6);
}

/** Призма с план [[u, o], ...] в рамката на стената, от z0 до z1. */
function extrude(f, name, section, u, z0, z1) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(section.map(([x, y]) => new THREE.Vector2(x, y))), { depth: z1 - z0, bevelEnabled: false });
  f.parts.own(name, g, f.matrix(u, 0, z0));
}

/** Половин диагонал: от страната на кулата до ъгъла на правата фасада. */
function diagonal(P, side) {
  const end = (R + S) / 2, d = TOWER.half / Math.SQRT2;
  const f = P.wall([end + d, end - d].reverse(), [S, R]);
  const bottom = side === 'S' ? ANNEX_ROOF : DECK, stepped = side === 'W' || side === 'E';
  const glassTo = stepped ? 18.6 : 10.4;
  if (glassTo > bottom) {
    panes(f, 0, f.length, bottom, glassTo, 9, LEVELS, SIDES.indexOf(side) * 5 + 1);
    grid(f, 0, f.length, bottom, glassTo, 9, LEVELS);
  }
  for (const z of LEVELS.filter((h) => h > glassTo)) f.shape('frame', beam, f.length / 2, 0.02, z, [f.length, 0.12, 0.13]);
  f.shape('spandrel', beam, f.length / 2, 0, (GLASS_TOP + ROOF1) / 2, [f.length, 0.2, ROOF1 - GLASS_TOP]);
  for (let i = 0; i <= 6; i++) {
    const low = (near) => (!stepped ? 10.3 : near <= 1 ? 18.5 : near <= 3 ? 14.3 : 10.2);
    finLeg(P, i, false, low(i));
    if (i) finLeg(P, i, true, low(i - 1));
    if (i < 6) slot(P, i, low(i));
  }
}

/**
 * Рамо на ребро. Реброто е ъгъл, отворен навън: едното рамо гледа по страната, другото напреко.
 * Рамото е клин до стъклото с издаден ръб в края. turned разменя u и v.
 */
function finLeg(P, i, turned, z0) {
  const L = FIN.leg, at = [FIN.u + FIN.step * i, FIN.v - FIN.step * i];
  const section = [[0, 0], [L - 0.4, 0], [L - 0.2, 0.26], [L, 0.2], [L, -1.6]];
  const place = ([x, y]) => (turned ? [at[0] + y, at[1] + x] : [at[0] + x, at[1] + y]);
  const ring = section.map(place);
  if (turned) ring.reverse();
  P.prism('panel', [ring], z0, FIN_TOP - z0);
  P.prism('seam', [ring], FIN_TOP, 0.12);
  const f = turned ? P.wall(place([0, 0]), place([L, 0])) : P.wall(place([L, 0]), place([0, 0]));
  const u = (x) => (turned ? x : L - x);
  for (const z of JOINTS) {
    if (z < z0 + 0.5) continue;
    f.shape('joint', beam, u(L / 2), 0.02, z, [L, 0.06, 0.06]);
    f.shape('joint', front, u(L - 0.17), -0.22, z, [0.34, 1, 0.06]);
  }
  for (const x of [0.62, 1.14]) f.shape('rib', front, u(x), -0.49, (z0 + FIN_TOP) / 2, [0.05, 1, FIN_TOP - z0]);
}

/** Тъмната ивица между две съседни ребра: стъкло с пояси по етажите, малко зад ръбовете им. */
function slot(P, i, z0) {
  const u = FIN.u + FIN.step * i + FIN.leg, v = FIN.v - FIN.step * i, gap = FIN.step - FIN.leg;
  const f = P.wall([u + gap - 0.2, v - gap], [u, v - 0.2]), top = 29.5, mid = f.length / 2;
  f.shape('glass', front, mid, -0.5, (z0 + GLASS_TOP) / 2, [f.length, 1, GLASS_TOP - z0]);
  f.shape('spandrel', front, mid, -0.5, (GLASS_TOP + top) / 2, [f.length, 1, top - GLASS_TOP]);
  for (const z of [...LEVELS, 11.6]) if (z > z0 + 0.4) f.shape('frame', front, mid, -0.48, z, [f.length, 1, 0.3]);
}

function terraces(P) {
  const outer = octagon(50.86, 12.05), lip = octagon(50.2, 11.8);
  const inner = octagon(47.6, 11.2), upper = octagon(44.04, 9.34), crown = octagon(40.35, 8.44), room = octagon(41.6, 8.7);
  P.prism('glass', [octagon(R - 0.02, S)], DECK, GLASS_TOP - DECK);
  P.prism('terrace', [octagon(R - 0.1, S)], GLASS_TOP, ROOF1 - GLASS_TOP);
  P.prism('glass', [inner], ROOF1, 2.2);
  P.prism('fascia', [outer], 30.52, 1.3);
  skirt(P, outer, lip, 31.82, 32.25, 1.1);
  P.prism('terrace', [lip], 31.7, 0.55);
  P.prism('glass', [room], 32.25, 2.6);
  P.prism('fascia', [upper], 34.7, 1.5);
  skirt(P, upper, crown, 36.2, 38.05, 1.1);
  P.prism('roof', [crown], 37.9, 0.17);
  sides(P, (Q) => {
    const wall = (r, s) => Q.wall([s, r], [-s, r]);
    let f = wall(47.6, 11.2);
    grid(f, 0, f.length, ROOF1, 30.5, 11, []);
    f = wall(50.2, 11.8);
    railing(f, 0, f.length, 32.25, -0.1);
    f = wall(41.6, 8.7);
    grid(f, 0, f.length, 32.25, 34.7, 9, []);
    for (const u of spread(3, f.length - 3, 3)) f.box('spandrel', u, 0.08, 32.25, 1.5, 0.1, 2);
    // Фалцове по челата на двата корниза.
    for (const [r, s, z, h] of [[50.86, 12.05, 30.52, 1.3], [44.04, 9.34, 34.7, 1.5]]) {
      f = wall(r, s);
      for (const u of bays(f.length, 1.1, 0.5)) f.shape('frame', post, u, 0.02, z + h / 2, [0.07, 0.08, h]);
    }
  });
  octants(P, (Q) => {
    for (const [r, s, z, h, glass] of [[50.86, 12.05, 30.52, 1.3], [44.04, 9.34, 34.7, 1.5], [41.6, 8.7, 32.25, 2.45, true], [50.2, 11.8, 32.25, 0]]) {
      const m = (r + s) / 2, d = TOWER.half / Math.SQRT2, f = Q.wall([m - d, m + d], [s, r]);
      if (!h) railing(f, 0, f.length, z, -0.1);
      else if (glass) grid(f, 0, f.length, z, z + h, 9, []);
      else for (const u of bays(f.length, 1.1, 0.5)) f.shape('frame', post, u, 0.02, z + h / 2, [0.07, 0.08, h]);
    }
    // Светлата стена под долния корниз.
    const f = Q.wall([24.5, 34.3], [11.2, 47.6]);
    f.box('panel', f.length * 0.6, 0.05, ROOF1, f.length * 0.62, 0.3, 2.12);
  });
}

function pyramid(P) {
  const H = 26.7, z = 38.95, apex = [0, 0, 41.5];
  P.box('panel', 0, 0, 38, 2 * H - 0.3, 2 * H - 0.3, z - 38.06);
  sides(P, (Q, side) => {
    copper(Q, [[H, H, z], [-H, H, z], apex], 1.15, side === 'N' || side === 'S' ? 'copper' : 'copperPale');
    Q.wall([H, H], [-H, H]).shape('seam', beam, H, 0, z - 0.06, [2 * H, 0.3, 0.16]);
    const hip = new THREE.Vector3(H, H, z - apex[2]);
    const x = new THREE.Vector3(1, -1, 0).normalize(), length = hip.length();
    const dir = hip.clone().divideScalar(length), up = dir.clone().cross(x);
    Q.add('seam', ridge, new THREE.Matrix4().makeBasis(x.multiplyScalar(up.z > 0 ? 0.5 : -0.5), up.multiplyScalar(Math.sign(up.z) * 0.16), dir.multiplyScalar(length)).setPosition(...apex));
  });
}

/* ---------- кули ---------- */

// В рамката на кулата x е навън по диагонала, y е напреко.
function tower(P, side) {
  const { half, slot, front: d1, face, low, high, top, head } = TOWER;
  const base = side === 'S' || side === 'W' ? 4.4 : DECK;
  // Пилоните с остъкления процеп между тях.
  for (const s of [-1, 1]) {
    const ring = [[30, s * half], [d1, s * half], [face, s * slot], [30, s * slot]];
    if (s < 0) ring.push(ring.shift());
    P.prism('stone', [s > 0 ? ring.reverse() : ring], base, top - base);
    const f = s > 0 ? P.wall([face, slot], [d1, half]) : P.wall([d1, -half], [face, -slot]);
    ribs(f, 0.1, f.length - 0.1, base, top - 0.05);
    // Страничната стена се качва с наклона на покрива до главата.
    const profile = [[high, head], [low, top], [low, top - 1], [30, top - 1], [30, head]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(profile.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 0.5, bevelEnabled: false }).rotateX(Math.PI / 2);
    P.own('stone', g, new THREE.Matrix4().makeTranslation(0, s > 0 ? half : -half + 0.5, 0));
    const edge = [[low, s * (half - 0.25), top], [high, s * (half - 0.25), head]];
    P.rod('seam', edge[0], edge[1], 0.12);
    P.box('fascia', 38.9, s * (half + 0.02), 32.3, 1.1, 0.08, 2.1);
  }
  P.box('glass', (30 + face - 1.3) / 2, 0, base, face - 1.3 - 30, 2 * slot, 33.7 - base);
  const f = P.wall([face - 1.3, -slot], [face - 1.3, slot]);
  grid(f, 0, 2 * slot, base, 33.7, 5, spread(base + 1.36, 32.4, 21), { width: 0.13, depth: 0.2 });
  for (let z = DECK + 4; z < 33; z += 4.07) f.shape('spandrel', beam, slot, 0.03, z, [2 * slot, 0.14, 0.42]);
  P.box('spandrel', (30 + face - 0.6) / 2, 0, 33.7, face - 0.6 - 30, 2 * slot, 1.75);
  // Нисък покрив над пилоните, стръмен меден скат и плоска ивица до главата.
  const w = half - 0.5, sag = 0.35;
  P.prism('copper', [[[low, -half + 0.3], [d1 - 0.1, -half + 0.3], [face - 0.4, -slot], [face - 0.4, slot], [d1 - 0.1, half - 0.3], [low, half - 0.3]]], top - 0.75, 0.8);
  copper(P, [[low + 0.4, -w, top - sag], [low + 0.4, w, top - sag], [high, w, head - sag], [high, -w, head - sag]], 1.0, side === 'N' ? 'copper' : 'copperPale');
  P.box('copper', (high + 33) / 2, 0, head - 0.6, high - 33, 2 * w, 0.28);
  // Главата е неправилен осмоъгълник с борд и нисък скатен покрив.
  const ring = [...HEAD.map(([x, y]) => [x, -y]).reverse(), ...HEAD];
  P.prism('stone', [ring], 37.8, head - 37.8 - 0.35);
  const inset = ring.map(([x, y]) => [30 + (x - 30) * 0.93, y * 0.94]);
  const hole = [...inset].reverse();
  P.prism('stone', [ring, hole], head - 0.4, 0.4);
  inset.forEach((a, i) => {
    const b = inset[(i + 1) % inset.length];
    copper(P, [[...a, head - 0.3], [...b, head - 0.3], [29.4, 0, head + 0.35]], 1.5, i % 2 ? 'copper' : 'copperPale');
  });
  for (const wall of outline(P, closed(ring), 1)) {
    if (wall.mid[0] < 33) ribs(wall, 0.1, wall.length - 0.1, 38, head, 0.42);
    wall.shape('seam', beam, wall.length / 2, -0.1, head + 0.03, [wall.length, 0.3, 0.09]);
  }
}

function roofDetails(P) {
  // Сателитната чиния на североизточната кула, антените и климатиците на северната площадка.
  const at = (d, e) => [(d - e) / Math.SQRT2, (d + e) / Math.SQRT2];
  const [x, y] = at(49, -5.4);
  P.column('rail', x, y, 36.1, 0.12, 1.3);
  // Двете страни на чинията са отделни, за да остане ръбът остър.
  for (const side of [[[0.05, 0], [0.6, 0.25], [1, 1]], [[1, 1], [0.55, 0.35], [0, 0.12]]]) P.dome('panel', x, y, 37.3, 1.35, 0.5, side, 16);
  for (const [u, v, h] of [[14.6, 30, 6.5], [12.6, 31.4, 5], [11.8, 33, 4], [-34, 13, 5.4], [-35, 10, 4]]) {
    P.column('rail', u, v, 38, 0.07, h);
    P.box('panel', u, v, 38 + h - 1.9, 0.3, 0.22, 1.7);
  }
  for (const [u, v] of [[4, 34.5], [6.2, 34.6], [-31, -6], [-31, -3.6], [30, 5], [3, -33], [5.4, -33]]) P.box('rail', u, v, 38, 1.5, 0.8, 1);
}

/* ---------- подиум ---------- */

function podium(P, contour) {
  // Най-ниско е кадастралният контур: настилка почти на терена.
  if (contour) P.prism('pave', [contour], 0, 0.22);
  const lines = [[[-39, -88.6], [-25, -88.6], [-10, -99.5], [6, -99.5], [22, -88.6]], [[-39, -103.6], [22, -103.6]]];
  if (contour) for (const line of lines) line.slice(1).forEach((b, i) => {
    const a = line[i], f = P.wall(a, b);
    f.box('panel', f.length / 2, 0, 0.2, f.length, 0.9, 0.05);
  });
  // Главната тераса около корпуса. На юг я продължава крилото.
  const north = [[58.3, -30], [58.3, 11.65], [52.9, 17.2], [52.9, 38.3], [38.3, 52.9], [17.2, 52.9], [11.65, 58.3]];
  const deck = [...mirrored(north), [-44, -44], [44, -44]];
  P.prism('stone', [deck], 0, DECK - 0.2);
  P.prism('pave', [deck], DECK - 0.2, 0.2);
  for (const f of outline(P, closed(deck), 1)) {
    const [u, v] = f.mid;
    if (v < -43 || v > 57) continue;
    const entrance = Math.abs(u) < 17 && v > 54, flank = Math.abs(u) > 57.5;
    if (entrance) continue;
    if (flank) {
      // Под източната и западната тераса има сенчест остъклен етаж.
      f.shape('glass', front, f.length / 2, -0.46, 1.9, [f.length, 1, 3.4]);
      grid(f, 0, f.length, 0.2, 3.6, Math.round(f.length / 3.2), []);
      f.box('panel', f.length / 2, 0.12, 3.6, f.length, 0.5, 2.1);
    } else {
      ribs(f, 0.1, f.length - 0.1, 0.2, DECK, 0.5);
      f.box('panel', f.length / 2, -0.25, DECK, f.length, 0.6, 0.55);
      f.box('grass', f.length / 2, -0.85, DECK, f.length - 1, 0.6, 0.42);
    }
  }
  entrance(P);
  // Повдигнатите площадки пред кулите.
  sides(P, (Q, side) => {
    const ring = [[23.6, 44.1], [22.8, 45.3], [24.9, 48], [36.2, 48], [48, 36.2], [48, 24.9], [45.3, 22.8], [44.1, 23.6]].reverse();
    Q.prism('stone', [ring], DECK, 2.3);
    Q.prism('terrace', [ring], 7.3, 0.05);
    for (const f of outline(Q, closed(ring), 1.6)) {
      if (f.mid[0] + f.mid[1] < 70) continue;
      ribs(f, 0.05, f.length - 0.05, DECK, 7.3, 0.5);
      f.box('panel', f.length / 2, -0.2, 7.3, f.length, 0.4, 0.55);
      f.box('grass', f.length / 2, -0.75, 7.3, f.length - 0.8, 0.7, 0.42);
    }
    if (side === 'N' || side === 'W') {
      for (const [u, v] of [[27, 45.4], [32.2, 45.8], [38.6, 42.8], [42.8, 38.6], [45.8, 32.2]]) Q.hip('red', u, v, 7.35, 2.7, 2.7, 0.85, 0.2, 0.2, Math.PI / 4);
    }
  });
  lowTerraces(P);
}

/** Входът към площада: остъкление под терасата, бяла лента с плакати и колони. */
function entrance(P) {
  const edge = [[17.2, 52.9], [11.65, 58.3], [-11.65, 58.3], [-17.2, 52.9]];
  for (let i = 0; i < 3; i++) {
    const f = P.wall(edge[i], edge[i + 1]), l = f.length;
    f.shape('glassWarm', front, l / 2, -0.47, 1.8, [l, 1, 3.2]);
    grid(f, 0, l, 0.2, 3.4, i === 1 ? 14 : 4, [2.5]);
    f.box('banner', l / 2, 0.5, 3.4, l + 0.35, 1.05, 1.5);
    f.box('fascia', l / 2, 0.5, 4.9, l + 0.4, 1.15, 0.45);
    if (i === 1) {
      for (const [k, u] of spread(2.4, l - 2.4, 5).entries()) f.shape(k % 2 ? 'poster' : 'spandrel', front, u, 0.54, 4.15, [4, 1, 1.2]);
      for (const u of spread(2, l - 2, 6)) f.box('rail', u, 0.09, 1.2, 1.5, 0.1, 0.06);
    }
  }
}

/** Ниските тераси, жардиниерите и стълбите между главната тераса и кадастралния контур. */
function lowTerraces(P) {
  for (const s of [1, -1]) {
    const Q = s > 0 ? P : through(P, new THREE.Matrix4().makeScale(-1, 1, 1));
    const corner = [[38.5, 52.7], [52.7, 38.5], [52.7, 26.3], [59.7, 26.3], [59.7, 48.9], [48.9, 59.9], [38.5, 59.9]];
    const south = [[52.7, -30], [44, -44], [44, -61], [46.4, -64], [48, -62.6], [59.6, -48.6], [59.6, -30]];
    for (const ring of [corner, south]) {
      Q.prism('stone', [ring], 0, 2.4);
      Q.prism('pave', [ring], 2.4, 0.1);
      for (const f of outline(Q, closed(ring), 4)) {
        if (Math.hypot(...f.mid) < 60) continue;
        ribs(f, 0.05, f.length - 0.05, 0.2, 2.4, 0.5);
        f.box('panel', f.length / 2, -0.2, 2.5, f.length, 0.4, 0.75);
      }
    }
    for (const [u, v] of [[44.5, 54.5], [55.6, 43]]) {
      Q.turned('panel', u, v, 2.5, 5.2, 2.6, 0.7, -Math.PI / 4);
      Q.turned('grass', u, v, 3.2, 4.7, 2.1, 0.12, -Math.PI / 4);
    }
    // Стълба покрай северната стена, от ниската тераса надолу към входа.
    flight(Q, 38.5, 53.2, 6.4, 2.4, 14, -1);
    // Двете стълби встрани, върху издадените части на контура.
    for (const v of [20.7, -18.8]) flight(Q, 58.6, v - 5.4, 10.8, DECK - 0.2, 14, 1);
  }
}

/** Права стълба: от u, v0 с ширина w по v, слиза по посоката dir. */
function flight(P, u, v0, w, rise, count, dir, tread = 0.42) {
  const h = rise / count;
  for (let i = 0; i < count; i++) P.box(i % 2 ? 'stone' : 'pave', u + dir * tread * (i + 0.5), v0 + w / 2, 0, tread, w, rise - h * i);
  for (const v of [v0 + 0.1, v0 + w - 0.1]) P.rod('rail', [u, v, rise + 0.95], [u + dir * tread * count, v, 0.95], 0.045);
}

/* ---------- южно крило ---------- */

function annex(P) {
  // Долният етаж следва стъпалата на кадастралния контур, огледално на запад.
  const step = [[45.3, -44], [45.2, -74.4], [42.2, -74.4], [42.2, -77.1], [39.4, -77.1], [39.4, -79.8], [36.5, -79.8], [36.5, -82.7], [33.6, -82.7], [33.6, -85.5], [30.6, -85.5], [30.6, -87.6], [25.2, -87.6], [25.2, -85.4]];
  const ring = [...step.map(([u, v]) => [-u, v]), ...[...step].reverse()];
  P.prism('glass', [ring], 0, 7.4);
  P.prism('spandrel', [ring], 7.4, 0.5);
  P.prism('terrace', [ring], 7.9, 0.06);
  for (const f of outline(P, closed(ring), 1)) {
    const [u, v] = f.mid, l = f.length;
    if (v > -50 && Math.abs(u) < 40) continue;
    if (l > 40) {
      const n = 27;
      grid(f, 0, l, 0.2, 7.4, n, [2.6, 5]);
      f.box('spandrel', l / 2, 0.25, 6.9, l, 0.5, 1.05);
      for (const k of spread(l / n * 2, l - l / n * 2, 12)) f.parts.rod('frame', [...f.point(k, 0.1), 6.9], [...f.point(k, 1.9), 2.7], 0.07);
      f.box('fascia', l / 2, 1.0, 2.55, l, 2, 0.16);
    } else if (l > 4 || Math.abs(f.t[1]) > 0.5) {
      f.box('stone', l / 2, 0.02, 0.2, l, 0.5, 7.9);
      if (l < 10) ribs(f, 0.1, l - 0.1, 0.2, 8, 0.5, 0.25);
    } else {
      // Южното чело на всяко стъпало е наполовина камък и наполовина стъкло.
      f.box('stone', u > 0 ? l - 0.75 : 0.75, 0.02, 0.2, 1.5, 0.5, 7.9);
    }
  }
  // Горният етаж под голямата наклонена стреха.
  const room = mirrored([[25.2, -75.4], [37.2, -63.6], [37.2, -44]]).map(([u, v]) => [-u, v]);
  const eave = mirrored([[26, -77.6], [39.2, -64.6], [39.2, -53.2]]).map(([u, v]) => [-u, v]);
  const lip = mirrored([[25.4, -76.2], [37.8, -64], [37.8, -53.2]]).map(([u, v]) => [-u, v]);
  const crest = mirrored([[14, -65.4], [26.2, -53.2], [37.8, -53.2]]).map(([u, v]) => [-u, v]);
  P.prism('glass', [room], 7.96, 2.6);
  for (const f of outline(P, closed(room), 1)) if (f.mid[1] < -50) grid(f, 0, f.length, 7.96, 10.5, Math.round(f.length / 1.9), []);
  P.prism('terrace', [room], 10.5, ANNEX_ROOF - 10.5);
  eave.forEach((a, i) => {
    const j = (i + 1) % eave.length, b = eave[j];
    if (a[1] > -54 && b[1] > -54) return;
    sheet(P, 'fascia', [[...a, 10.4], [...b, 10.4], [...lip[j], 12.05], [...lip[i], 12.05]]);
    sheet(P, 'fascia', [[...room[i], 10.4], [...room[j], 10.4], [...b, 10.4], [...a, 10.4]]);
    const c = crest[i], d = crest[j];
    const cz = (k) => (Math.abs(crest[k][0]) > 30 ? 12.05 : 12.75);
    sheet(P, 'terrace', [[...lip[i], 12.05], [...lip[j], 12.05], [...d, cz(j)], [...c, cz(i)]]);
    P.rod('seam', [...c, cz(i)], [...d, cz(j)], 0.2);
    P.rod('seam', [...lip[i], 12.1], [...c, 12.8], 0.14);
    const inward = P.wall(d, c);
    inward.shape('fascia', front, inward.length / 2, -0.5, (ANNEX_ROOF + 12.75) / 2, [inward.length, 1, 12.75 - ANNEX_ROOF]);
  });
  for (const s of [-1, 1]) P.hip('copper', s * 23, -61.6, 12.3, 3.2, 3.2, 1.1, 0.3, 0.3, Math.PI / 4);
  for (const u of spread(-9, 9, 7)) P.box('rail', u, -58.6, ANNEX_ROOF, 1.1, 0.7, 0.9);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);
  podium(P, plan?.[0].map(([x, y]) => [x - C[0], y - C[1]]));
  annex(P);
  sides(P, flatFacade);
  octants(P, diagonal);
  terraces(P);
  pyramid(P);
  sides(P, (Q, side) => tower(through(Q, new THREE.Matrix4().makeRotationZ(Math.PI / 4)), side));
  roofDetails(P);
  const body = P.build({ indexed: true });
  const turn = THREE.MathUtils.degToRad(AXIS);
  body.rotation.z = turn;
  body.position.set(C[0] * Math.cos(turn) - C[1] * Math.sin(turn), C[0] * Math.sin(turn) + C[1] * Math.cos(turn), 0);
  return new THREE.Group().add(body);
}
