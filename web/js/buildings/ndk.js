// Национален дворец на културата, арх. Александър Баров и колектив.
// Северният вход е към площада. Оста и размерите са по КАИС, ref 92.
// Фасади и покрив: архивът object-photos/ и въздушните кадри от
// https://commons.wikimedia.org/wiki/File:Aerial_views_of_the_National_Palace_of_Culture,_Sofia,_Bulgaria.webm
// Южно крило и покрив: https://commons.wikimedia.org/wiki/File:National_Palace_of_Culture.jpg
// Северната фасада е уточнена по снимка 01 от архива (Deensel, CC BY 2.0) при 4× увеличение:
// пилоните, долните краища на панелите и панелът със слънцето (вж. константите при frontFacades).
import * as THREE from 'three';
import { bays, building, outline } from './kit.js';

const AXIS = -7.4;
export const view = { bearing: 185, pitch: 59, maxZoom: 17.85 };

const palette = {
  glass: { color: '#282727', metalness: 0.26, roughness: 0.38 },
  glassLight: { color: '#3e3b39', metalness: 0.25, roughness: 0.35 },
  frame: '#514741',
  reveal: '#756e65',
  stone: '#d3cab8',
  light: '#e5ddd0',
  shadow: '#aaa496',
  terrace: '#b7b0a4',
  copper: { color: '#667f71', metalness: 0.3, roughness: 0.65 },
  copperDark: { color: '#516a60', metalness: 0.3, roughness: 0.7 },
  roofLine: '#52695f',
  roofFlat: '#777a70',
  bronze: { color: '#4d4235', metalness: 0.55, roughness: 0.5 },
  bronzeLight: { color: '#88795e', metalness: 0.48, roughness: 0.48 },
  green: '#697d5f',
};
const sunDisc = new THREE.CylinderGeometry(1, 1, 1, 32);

// Контурът на приземния етаж включва по-ниското южно крило.
const FALLBACK = [[-52.4, 87.6], [-63.6, 76.3], [-64.3, -21], [-50.3, -38],
  [-50.3, -50.5], [-44.7, -56.2], [-44.7, -85.8], [28.7, -86.4],
  [28.8, -61.2], [41.4, -47.9], [41.4, -38.8], [55.8, -22],
  [56.5, 75.4], [45.3, 86.8], [20.6, 86.7], [13.4, 79.3],
  [8.1, 84.7], [-15.2, 84.9], [-20.7, 79.5], [-27.4, 87.3], [-52.4, 87.6]];

const MAIN = [[-63.7, -21], [-50.3, -34.5], [-50.3, -47.2], [-44.6, -53.7],
  [28.7, -53.7], [41.3, -46.8], [41.3, -38.8], [55.8, -22], [56.3, 75.3],
  [45.2, 86.7], [20.6, 86.6], [13.4, 79.3], [8.0, 84.6], [-15.2, 84.8],
  [-20.7, 79.5], [-27.4, 87.2], [-52.3, 87.5], [-63.5, 76.2], [-63.7, -21]];

const ANNEX = [[-44.6, -85.7], [28.5, -86.3], [28.6, -61.4], [26.8, -61.4],
  [26.8, -59.1], [29.8, -59.0], [29.8, -56.3], [32.6, -56.2], [32.7, -53.4],
  [38.4, -50.6], [41.3, -47.8], [41.3, -38.9], [35, -36.5], [-43.5, -36.5],
  [-50.2, -38], [-50.2, -50.4], [-44.6, -56.2], [-44.6, -85.7]];

// Осмоъгълник със скосявания в план.
function octagon(x0, x1, y0, y1, cut) {
  return [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + cut], [x1, y1 - cut],
    [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - cut], [x0, y0 + cut]];
}

function facadeGrid(f, from, to, top) {
  for (const z of [3.1, 7.6, 12.2, 16.8, 21.4, 26, 30.4]) {
    if (z < top) f.box('frame', (from + to) / 2, 0.07, z, to - from, 0.1, 0.13);
  }
  for (const u of bays(to - from, 2.1, 0.7)) {
    f.box('frame', from + u, 0.08, 1.25, 0.095, 0.12, top - 1.25);
  }
}

// Светлите вертикални панели са издадени пред тъмното остъкляване.
function fins(f, from, to, bottoms) {
  const count = bottoms.length;
  const step = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * step;
    const z = bottoms[i];
    f.box('shadow', u, 0.32, z, step * 0.75, 0.62, 31.0 - z);
    f.box('light', u, 0.68, z + 0.08, step * 0.72, 0.16, 30.92 - z);
    for (const seam of [15.2, 20.5, 25.8]) {
      if (seam > z + 0.2) f.box('shadow', u, 0.77, seam, step * 0.72, 0.04, 0.07);
    }
    f.box('stone', u, 0.66, 30.86, step * 0.75, 0.22, 0.22);
  }
}

// Северната фасада по снимка 01 (изглед от Витошката алея, мащаб ≈ 4,1 px/м по ширината 120 м).
// Пилоните: каменни блокове към площада, по-високи от корниза, с тъмна ивица от външната страна.
const PYLON_TOP = 37.5;      // горният ръб на челото, ≈ 26 px над корниза на панелите
const PYLON_ROOF = 40.5;     // било на медния покрив, прибл.
const PYLON_DEPTH = 18;      // дълбочина назад от фасадата, прибл. (не се вижда на снимката)
const SUN_Z = 22.4;          // център на слънцето, снимка 01
const SUN_PANEL = [14.3, 30.0];  // светлият панел зад слънцето, снимка 01

// Пилон по челото f от u0 до u1; outer е страната на тъмната ивица (+1 към края на стената).
function pylon(P, f, u0, u1, outer) {
  const w = u1 - u0, mid = (u0 + u1) / 2;
  // Тялото: каменна кутия от фасадата навътре (o < 0 е навътре).
  f.box('stone', mid, -PYLON_DEPTH / 2 + 0.3, 0, w, PYLON_DEPTH, PYLON_TOP);
  f.box('light', mid, -PYLON_DEPTH / 2 + 0.3, PYLON_TOP, w + 0.3, PYLON_DEPTH + 0.3, 0.4);
  // Ивицата: тънък камък 1,6 м, тъмно стъкло 5,4 м, после широк камък (по снимката).
  const edge = outer > 0 ? u1 - 1.6 : u0 + 1.6;
  const strip = edge - outer * 2.7;
  f.box('shadow', strip, 0.33, 3.0, 5.4, 0.12, PYLON_TOP - 5.5);
  f.box('glass', strip, 0.38, 3.2, 5.0, 0.1, PYLON_TOP - 5.9);
  for (let z = 6.2; z < PYLON_TOP - 2.5; z += 3.6) f.box('frame', strip, 0.45, z, 5.0, 0.06, 0.12);
  for (const du of [-1.25, 0, 1.25]) f.box('frame', strip + du, 0.45, 3.2, 0.08, 0.06, PYLON_TOP - 5.9);
  // Меден скатен покрив над пилона.
  const [x, y] = f.point(mid, -PYLON_DEPTH / 2 + 0.3);
  P.hip('copper', x, y, PYLON_TOP + 0.4, w + 0.4, PYLON_DEPTH + 0.6, PYLON_ROOF - PYLON_TOP - 0.4,
    w - 4, PYLON_DEPTH - 4, Math.atan2(f.t[1], f.t[0]));
}

function frontFacades(P) {
  const west = P.wall([-27.4, 87.2], [-52.3, 87.5]);
  const east = P.wall([45.2, 86.7], [20.6, 86.6]);
  // Пилоните заемат външните ≈ 14 м от предните стени: запад x −50,3…−36,1, изток 28,8…43,0.
  const westPylon = [west.length - 14.2 - 2.0, west.length - 2.0];
  const eastPylon = [2.2, 2.2 + 14.2];
  // Предните панели слизат до ≈ 4 м (снимка 01) и продължават по страната на вдлъбнатината.
  fins(west, 0.4, westPylon[0] - 0.3, [4, 4, 4, 4]);
  fins(east, eastPylon[1] + 0.3, east.length - 0.4, [4, 4, 4, 4]);
  fins(P.wall([-20.7, 79.5], [-27.4, 87.2]), 0.4, 9.8, [4, 4, 4]);
  fins(P.wall([20.6, 86.6], [13.4, 79.3]), 0.4, 9.9, [4, 4, 4]);
  pylon(P, west, ...westPylon, 1);
  pylon(P, east, ...eastPylon, -1);

  // По ъглите: пет панела, долните краища стъпаловидно 15 / 10 / 5 м отвън навътре (снимка 01).
  fins(P.wall([-52.3, 87.5], [-63.5, 76.2]), 0.55, 15.4, [5, 5, 10, 10, 15]);
  fins(P.wall([56.3, 75.3], [45.2, 86.7]), 0.55, 15.4, [15, 10, 10, 5, 5]);

  const central = P.wall([8.0, 84.6], [-15.2, 84.8]);
  const middle = central.length / 2;
  const [p0, p1] = SUN_PANEL;
  central.box('frame', middle, 0.19, 30.2, central.length, 0.4, 0.7);
  central.box('shadow', middle, 0.28, p0 - 0.1, 14.2, 0.52, p1 - p0 + 0.2);
  central.box('light', middle, 0.63, p0, 13.7, 0.22, p1 - p0);
  for (const side of [-1, 1]) {
    central.box('stone', middle + side * 6.8, 0.83, p0, 0.46, 0.3, p1 - p0);
  }
  sun(P, central, middle, SUN_Z);

  // Тесният балкон под слънцето и главният остъклен вход.
  central.box('stone', middle, 1.1, 5.85, 11.6, 2.0, 0.38);
  central.box('light', middle, 1.95, 6.2, 11.6, 0.25, 1.05);
  central.box('frame', middle, 2.1, 7.28, 11.4, 0.1, 0.12);
  for (const u of bays(10.7, 1.55, 0.4)) {
    central.box('frame', middle - 5.35 + u, 2.08, 7.36, 0.07, 0.07, 0.92);
  }
  central.box('glassLight', middle, 0.32, 1.35, 18.2, 0.28, 3.8);
  central.box('frame', middle, 0.53, 5.0, 19.1, 0.38, 0.48);
  for (const u of bays(18, 2.15, 0.4)) {
    central.box('frame', middle - 9 + u, 0.52, 1.35, 0.13, 0.13, 3.6);
  }
}

// Опростена пластика на бронзовото слънце: лъчи и вдлъбнат централен кръг.
function sun(P, f, u0, z0) {
  const radius = 3.45;
  const point = (u, z, offset) => {
    const [x, y] = f.point(u0 + u, offset);
    return [x, y, z0 + z];
  };
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI * 2 / 32;
    const length = i % 2 ? 2.65 : radius;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    P.rod('bronze', point(dx * 0.77, dz * 0.77, 0.91),
      point(dx * length, dz * length, 1.12), 0.074);
    for (const t of [0.55, 0.72, 0.88]) {
      const r = length * t, spread = 0.11;
      P.rod('bronzeLight', point(dx * r, dz * r, 1.06),
        point(dx * (r + 0.22) - dz * spread, dz * (r + 0.22) + dx * spread, 1.12), 0.035);
      P.rod('bronzeLight', point(dx * r, dz * r, 1.06),
        point(dx * (r + 0.22) + dz * spread, dz * (r + 0.22) - dx * spread, 1.12), 0.035);
    }
  }
  f.shape('bronzeLight', sunDisc, u0, 1.15, z0, [0.99, 0.19, 0.99]);
  f.shape('bronze', sunDisc, u0, 1.27, z0, [0.79, 0.07, 0.79]);
}

function sideFacades(P) {
  const runs = [
    { f: P.wall([-63.5, 76.2], [-64.1, -21]), invert: false },
    { f: P.wall([55.8, -22], [56.3, 75.3]), invert: true },
  ];
  for (const { f, invert } of runs) {
    const sections = invert ? [[0, 20.5], [32, 60], [72, 96]] : [[0, 22.8], [34.4, 62.5], [74.2, 96]];
    for (const [from, to] of sections) {
      fins(f, from + 0.5, Math.min(to, f.length) - 0.5, [10.0, 10.0, 10.0, 10.0, 10.0, 10.0]);
    }
  }
  const back = P.wall([-44.6, -53.7], [28.7, -53.7]);
  fins(back, 0.5, 20.5, [9.6, 9.6, 9.6, 9.6, 9.6]);
  fins(back, 53, 72.5, [9.6, 9.6, 9.6, 9.6, 9.6]);
}

// Страничните обеми по кадастъра (изток и запад). На снимка 01 над източния и западния край
// няма нищо над корниза, затова стигат до корниза (31,1 м) и са с плосък покрив.
const SIDE_TOP = 31.1;
function tower(P, x0, x1, y0, y1, west) {
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  const inset = west ? 2 : -2;
  P.box('stone', x + inset, y, 1.2, x1 - x0 + 4, y1 - y0, SIDE_TOP - 1.2);
  P.box('light', x + inset, y, SIDE_TOP, x1 - x0 + 4.12, y1 - y0 + 0.12, 0.42);
  const f = west ? P.wall([x0, y1], [x0, y0]) : P.wall([x1, y0], [x1, y1]);
  const glassWidth = f.length * 0.38;
  f.box('glass', f.length / 2, 0.03, 3.0, glassWidth, 0.09, SIDE_TOP - 4.5);
  for (const z of [7.6, 12.2, 16.8, 21.4, 26.0]) {
    f.box('frame', f.length / 2, 0.11, z, glassWidth, 0.1, 0.13);
  }
  for (const u of bays(glassWidth, 0.9, 0.25)) {
    f.box('frame', (f.length - glassWidth) / 2 + u, 0.12, 3.0, 0.07, 0.08, SIDE_TOP - 4.5);
  }
}

// Скосена покривна повърхност с фалцове между металните листове.
function copperRoof(P, low, high, z0, z1) {
  const vertices = [];
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const a = [...low[i], z0], b = [...low[j], z0];
    const c = [...high[j], z1], d = [...high[i], z1];
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    const tangent = [dx / length, dy / length];
    const corners = [a, b, c, d];
    for (let u = 3.0; u < length - 0.5; u += 3.0) {
      // Пресичане на успоредния фалц с четирите ръба на ската.
      const intersections = [];
      for (let k = 0; k < corners.length; k++) {
        const p = corners[k], q = corners[(k + 1) % corners.length];
        const pu = (p[0] - a[0]) * tangent[0] + (p[1] - a[1]) * tangent[1];
        const qu = (q[0] - a[0]) * tangent[0] + (q[1] - a[1]) * tangent[1];
        if ((u < Math.min(pu, qu)) || (u >= Math.max(pu, qu))) continue;
        const t = (u - pu) / (qu - pu);
        intersections.push(p.map((value, n) => value + (q[n] - value) * t));
      }
      if (intersections.length === 2) {
        const [start, end] = intersections;
        start[2] += 0.12;
        end[2] += 0.12;
        P.rod('roofLine', start, end, 0.055);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  P.own('copper', geometry, new THREE.Matrix4());
  P.prism('copper', [high], z1 - 0.02, 0.05);
}

function roof(P) {
  P.prism('roofFlat', [MAIN], 31.3, 0.18);
  const deck = octagon(-55, 48, -42, 80, 12);
  P.prism('terrace', [deck], 31.48, 0.32);
  for (const f of outline(P, [...deck, deck[0]])) {
    f.box('frame', f.length / 2, 0, 31.78, f.length, 0.2, 0.35);
  }

  const lower = octagon(-49, 42, -35, 76, 11);
  P.prism('glass', [lower], 31.8, 1.65);
  for (const f of outline(P, [...lower, lower[0]])) {
    for (const u of bays(f.length, 2.5, 0.5)) f.box('frame', u, 0.05, 31.83, 0.1, 0.1, 1.55);
  }
  const lowerRim = octagon(-50, 43, -36, 77, 11);
  P.prism('copperDark', [lowerRim], 33.4, 0.65);
  for (const f of outline(P, [...lowerRim, lowerRim[0]])) {
    for (const u of bays(f.length, 3, 0.6)) f.box('frame', u, 0.05, 34.05, 0.07, 0.07, 0.86);
    f.box('frame', f.length / 2, 0.05, 34.86, f.length, 0.07, 0.08);
  }

  const gallery = octagon(-42, 35, -27, 68, 10);
  P.prism('glass', [gallery], 34.05, 2.35);
  for (const f of outline(P, [...gallery, gallery[0]])) {
    for (const u of bays(f.length, 2.4, 0.4)) f.box('frame', u, 0.07, 34.1, 0.13, 0.12, 2.2);
    f.box('frame', f.length / 2, 0.07, 35.25, f.length, 0.12, 0.13);
  }
  const rim = octagon(-44, 37, -29, 70, 10.5);
  P.prism('copperDark', [rim], 36.35, 0.7);
  const upper = octagon(-38, 31, -23, 63, 10);
  const crown = octagon(-9, 2, 12, 26, 3);
  copperRoof(P, upper, crown, 37.05, 40.3);
}

function annex(P) {
  P.prism('glass', [ANNEX], 1.1, 8.0);
  P.prism('roofFlat', [ANNEX], 9.1, 0.48);
  for (const f of outline(P, ANNEX, 3)) {
    f.box('stone', f.length / 2, 0.08, 1.1, f.length, 0.18, 0.52);
    f.box('frame', f.length / 2, 0.16, 5.25, f.length, 0.2, 0.3);
    f.box('frame', f.length / 2, 0.15, 8.38, f.length, 0.2, 0.65);
    for (const u of bays(f.length, 2.25, 0.55)) f.box('frame', u, 0.1, 1.6, 0.11, 0.14, 6.72);
  }
  for (const x of [-43.3, -31.8, -20.3, -8.8, 2.7, 14.2, 26.5]) {
    P.box('stone', x, -85.6, 0.55, 1.12, 0.85, 8.55);
  }
  P.box('copperDark', -8.0, -70.3, 9.58, 68.5, 25.5, 0.48);
  P.hip('roofFlat', -8.0, -70.3, 10.06, 68.5, 25.5, 1.12, 60.0, 19.0);
}

function forecourt(P) {
  const west = [[-62, 76], [-51, 87.3], [-28, 87.1], [-20, 79.4],
    [-20, 91], [-31, 98], [-57, 98], [-70, 85]];
  const east = [[13.4, 79.2], [20.6, 86.6], [45.2, 86.7], [56.2, 75.3],
    [63, 84], [50, 97], [23, 97], [13.4, 90]];
  for (const ring of [west, east]) {
    P.prism('stone', [ring], 0, 1.15);
    P.prism('terrace', [ring], 1.15, 0.2);
  }
  for (let i = 0; i < 6; i++) {
    P.box('stone', -3.55, 85.6 + i * 0.82, 0.12, 24.5 + i * 0.45, 1.1, Math.max(0.1, 1.08 - i * 0.16));
  }
  for (const sign of [-1, 1]) {
    const x = -3.55 + sign * 45;
    P.box('light', x, 94.2, 1.35, 19, 0.4, 0.48);
    P.box('green', x, 92.4, 1.36, 16.8, 2.8, 0.18);
  }
}

function draw(P, cadastre) {
  const plan = cadastre ?? [FALLBACK];
  P.prism('stone', plan, 0, 1.08);
  P.prism('glass', [MAIN], 1.08, 30.25);

  for (const f of outline(P, MAIN, 3)) facadeGrid(f, 0, f.length, 31.1);
  frontFacades(P);
  sideFacades(P);
  for (const [x0, x1, y0, y1, west] of [
    [-71.0, -63.8, 2.1, 13.6, true], [-71.0, -63.7, 41.9, 53.5, true],
    [55.9, 64.2, 1.1, 12.6, false], [56.0, 64.2, 40.9, 52.3, false],
  ]) tower(P, x0, x1, y0, y1, west);
  roof(P);
  annex(P);
  forecourt(P);
}

export const build = building(AXIS, palette, draw);
