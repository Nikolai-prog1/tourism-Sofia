// Храм-паметник „Св. Александър Невски“ (А. Померанцев, 1904–1912).
//
// Ос по дължината на храма (−10° от изток): +x към олтара, +y на север, +z нагоре, метри от
// footprint.at. Контурът (node scripts/dev/plan.mjs t:2276) е 76,5 × 65 м: притвор и стълбище
// на запад при x = −36,8, полукръгла апсида до x = 39,7, ниски галерии до y = ±25…27.
//
// Обемите отдолу нагоре: галерии с ъглови павилиони → кораб с покрив над страничните
// нефове → кръст от четири полуцилиндрични свода → четири полубарабана с полукуполи около
// средокръстието → барабан с 16 прозореца и златен купол. Отпред са портикът с три арки и
// камбанарията. Височините са по снимки 01, 02 и 05 в object-photos (до кръста на купола
// ≈ 45 м, на камбанарията ≈ 51 м); детайлите на фасадите са приблизителни.
import * as THREE from 'three';
import { Parts, bays, outline } from './kit.js';
import { hip } from '../theatre-roofs.js';
import { metresFrom } from '../frame.js';
import { DOME, arcBand, around, belfry, cross, crownDome, dome, drum, place, ring, spandrel, vault } from './nevsky-domes.js';

const AXIS = -10;
// Началото на оста: footprint.at на записа в кадастралния атлас. На картата храмовете се
// строят от центроида на сградата (temple.js), затова моделът се отмества дотук.
const ANCHOR = [23.3327575, 42.6958229];
export const view = { bearing: 70, pitch: 62, maxZoom: 18.6 };

const palette = {
  stone: '#e4dac5', ivory: '#f2ede2', shade: '#bdae93', plinth: '#a29c90', granite: '#7f7b74',
  dark: '#2a2624', wood: '#5b3b28', mosaic: '#8e4434',
  glass: { color: '#36434d', metalness: 0.2, roughness: 0.3 },
  copper: { color: '#79b097', metalness: 0.12, roughness: 0.62 },
  edge: { color: '#558f78', metalness: 0.22, roughness: 0.5 },
  gold: { color: '#e2ae48', metalness: 0.62, roughness: 0.3 },
  bronze: { color: '#5d5347', metalness: 0.4, roughness: 0.55 },
};

const sides = [-1, 1];
const FL = 1.4; // подът на храма над площада
const GH = 8.2; // височина на галериите
const X0 = 8.7; // средокръстието: срещу страничните стълбища в контура
const C = 9.5; // половината от квадрата под барабана
const ARM = 8; // радиус на сводовете на кръста
const SPRING = 11.8; // пета на сводовете
const VAULT_TOP = SPRING + ARM + 0.3;

// Контурът на галериите (северната половина от запад на изток, южната е огледална).
const GALLERY = [[-24.4, 11.7], [-24.4, 24.8], [-2.3, 24.8], [-2.3, 27], [19.7, 27], [19.7, 24],
  [25.2, 23.8], [29.9, 21.2], [32.3, 16.6], [32.5, 11]];

// Малките арки под корнизите (ломбардски фриз): една обща геометрия.
const lombard = (() => {
  const R = 0.27, r = 0.17, H = 0.3;
  const outer = Array.from({ length: 9 }, (_, i) => [R * Math.cos(Math.PI * (1 - i / 8)), H + R * Math.sin(Math.PI * (1 - i / 8))]);
  const inner = Array.from({ length: 9 }, (_, i) => [r * Math.cos(Math.PI * i / 8), H + r * Math.sin(Math.PI * i / 8)]);
  const pts = [[-R, 0], ...outer, [R, 0], [r, 0], ...inner, [-r, 0]];
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))),
    { depth: 0.08, bevelEnabled: false, curveSegments: 1 }).rotateX(Math.PI / 2).translate(0, 0.08, 0);
})();
const capital = (() => {
  const g = new THREE.CylinderGeometry(0.34, 0.2, 0.42, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
  return g.translate(0, 0, 0.21);
})();
const column = new THREE.CylinderGeometry(0.2, 0.22, 1, 16).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const base = new THREE.CylinderGeometry(0.3, 0.34, 0.3, 16).rotateX(Math.PI / 2).translate(0, 0, 0.15);

/** Стена по страна на правоъгълник: 'N' при y = c и т.н.; span е по другата ос. */
function face(P, side, c, s0, s1) {
  const f = {
    N: () => P.wall([s1, c], [s0, c]), S: () => P.wall([s0, c], [s1, c]),
    E: () => P.wall([c, s0], [c, s1]), W: () => P.wall([c, s1], [c, s0]),
  }[side]();
  f.u = side === 'N' || side === 'W' ? (v) => s1 - v : (v) => v - s0;
  f.mid = f.length / 2;
  return f;
}

/** u на стена f в точка от плана. */
function uAt(f, [x, y]) {
  return (x - f.origin[0]) * f.t[0] + (y - f.origin[1]) * f.t[1];
}

// Стъпалният корниз: зъбци, профилиран камък, плоча с медна обшивка.
function cornice(f, z, from = 0, to = f.length, extra = 0) {
  const u = (from + to) / 2;
  for (const [mat, dz, out, h] of [['ivory', 0, 0.2, 0.2], ['shade', 0.2, 0.12, 0.12], ['stone', 0.32, 0.36, 0.26],
    ['ivory', 0.58, 0.52, 0.14], ['edge', 0.72, 0.6, 0.07]]) {
    f.box(mat, u, out / 2, z + dz, to - from + 2 * extra * out, out, h);
  }
}

function frieze(f, z, from = 0, to = f.length) {
  f.box('ivory', (from + to) / 2, 0.05, z - 0.08, to - from, 0.1, 0.08);
  const n = Math.floor((to - from - 0.3) / 0.64);
  for (let i = 0; i < n; i++) f.shape('ivory', lombard, from + (to - from - (n - 1) * 0.64) / 2 + i * 0.64, 0, z);
}

function pilaster(f, u, z, h, w = 0.7) {
  f.box('ivory', u, 0.1, z, w, 0.2, h);
  f.box('shade', u, 0.06, z + 0.3, w * 0.45, 0.24, h - 0.6);
}

function crossRelief(f, u, z, s) {
  f.box('ivory', u, 0.07, z - 0.5 * s, 0.2 * s, 0.14, s);
  f.box('ivory', u, 0.07, z + 0.08 * s, 0.68 * s, 0.14, 0.2 * s);
  for (const [du, dz] of [[0, -0.5], [0, 0.5], [-0.34, 0.18], [0.34, 0.18]]) {
    f.box('ivory', u + du * s, 0.09, z + dz * s - 0.06 * s, 0.3 * s, 0.16, 0.12 * s);
  }
}

/** Арковиден прозорец с бяла рамка, перваз и колонки отстрани. */
function arched(f, u, z, w, h, cols = true) {
  f.arch('shade', u, z - 0.14, w + 0.6, h + 0.42, 0, 0.05);
  f.archFrame('ivory', u, z, w, h, 0.15, 0, 0.17);
  f.arch('glass', u, z, w, h, 0, 0.08);
  f.box('ivory', u, 0.18, z - 0.24, w + 0.66, 0.36, 0.17);
  if (cols) for (const s of sides) f.column('ivory', u + s * (w / 2 + 0.2), 0.2, z, 0.085, h - w / 2);
}

/** Група от 2 или 3 прозореца под обща арка с тимпан и розета (по-високият е в средата). */
function group(f, u, z, w, h, n = 2) {
  const step = w + 0.36, half = (n - 1) * step / 2 + w / 2 + 0.3, spring = z + h - w / 2;
  arcBand(f, 'shade', u, spring, 0.01, half, 0, 0.04);
  f.box('shade', u, 0.02, z - 0.1, 2 * half, 0.04, spring - z + 0.1);
  arcBand(f, 'ivory', u, spring, half, half + 0.2, 0, 0.16);
  for (const s of sides) f.box('ivory', u + s * (half + 0.1), 0.08, z - 0.1, 0.2, 0.16, spring - z + 0.1);
  for (let i = 0; i < n; i++) {
    const du = (i - (n - 1) / 2) * step, tall = n === 3 && i === 1 ? 0.5 : 0;
    arched(f, u + du, z, w, h + tall - (n === 3 && i !== 1 ? 0.2 : 0), false);
    if (i) f.column('ivory', u + du - step / 2, 0.2, z, 0.09, h - w / 2 - 0.1);
  }
  if (n === 2) arcBand(f, 'ivory', u, spring + half * 0.55, 0.1, 0.22, 0.04, 0.1, 0, Math.PI * 2);
  f.box('ivory', u, 0.2, z - 0.32, 2 * half + 0.3, 0.4, 0.2);
}

/** Портал: дървена врата с бронзови пояси, мозаечен тимпан и профилирана архиволта. */
function door(f, u, z, w, h) {
  const spring = z + h;
  f.box('dark', u, 0.01, z, w + 0.1, 0.04, h);
  for (const s of sides) {
    f.box('wood', u + s * w / 4, 0.06, z, w / 2 - 0.04, 0.1, h);
    for (const dz of [0.25, 0.5, 0.75]) f.box('bronze', u + s * w / 4, 0.12, z + h * dz, w / 2 - 0.24, 0.04, 0.08);
  }
  arcBand(f, 'mosaic', u, spring, 0.01, w / 2, 0, 0.06);
  arcBand(f, 'gold', u, spring, w / 2 - 0.12, w / 2, 0.06, 0.04);
  f.box('ivory', u, 0.1, spring - 0.12, w + 0.2, 0.2, 0.2);
  for (const [r0, r1, mat, o] of [[w / 2, w / 2 + 0.25, 'ivory', 0.2], [w / 2 + 0.25, w / 2 + 0.55, 'stone', 0.32], [w / 2 + 0.55, w / 2 + 0.75, 'ivory', 0.24]]) {
    arcBand(f, mat, u, spring, r0, r1, 0, o);
    for (const s of sides) f.box(mat, u + s * (r0 + r1) / 2, o / 2, z, r1 - r0, o, h);
  }
}

/** Скат с фалцове от стената навън: покривите на галериите. */
function shed(P, x0, x1, yOut, yIn, z, rise) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, yOut, z, x1, yOut, z, x1, yIn, z + rise, x0, yIn, z + rise], 3));
  g.setIndex(yOut > yIn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  P.own('copper', g, new THREE.Matrix4());
  for (let x = x0 + 0.42; x < x1; x += 0.84) P.rod('edge', [x, yOut, z + 0.03], [x, yIn, z + rise + 0.03], 0.04);
}

function stairs(P, x, y, w, d, along, out, n = 7) {
  // along: 'x' или 'y' — посоката на изкачването; out е знакът навън.
  for (let k = 0; k < n; k++) {
    const len = d * (n - k) / n;
    if (along === 'x') P.box('granite', x + out * len / 2, y, 0, len, w, FL * (k + 1) / n);
    else P.box('granite', x, y + out * len / 2, 0, w, len, FL * (k + 1) / n);
  }
}

// Ниските галерии с арковидни прозорци, ъгловите павилиони и страничните входове.
function galleries(P) {
  const ring = [...GALLERY, ...GALLERY.slice().reverse().map(([x, y]) => [x, -y])];
  P.prism('stone', [ring], 0, GH);
  P.prism('copper', [ring], GH + 0.75, 0.12);
  for (const f of outline(P, [...ring, ring[0]])) {
    const [mx, my] = f.mid;
    if ((mx < -20 && Math.abs(my) < 12) || mx > 32.4) continue;
    const L = f.length;
    f.box('plinth', L / 2, 0.12, 0, L + 0.24, 0.24, FL);
    f.box('ivory', L / 2, 0.15, FL, L + 0.3, 0.3, 0.16);
    cornice(f, GH - 0.05, 0, L, 1);
    frieze(f, GH - 0.42, 0.3, L - 0.3);
    for (const u of [0.35, L - 0.35]) pilaster(f, u, FL + 0.16, GH - FL - 0.6);
    const portal = Math.abs(my) > 26 ? uAt(f, [X0, my]) : null;
    const side = Math.abs(my) > 24 && mx < -2 ? uAt(f, [-21.15, my]) : null;
    for (const u of bays(L, 3.3, 1.9)) {
      if (portal !== null && Math.abs(u - portal) < 5.2) continue;
      if (side !== null && Math.abs(u - side) < 2.4) continue;
      arched(f, u, FL + 1.7, 1.35, 3.5);
    }
    if (side !== null) {
      door(f, side, FL, 1.9, 3.1);
      arcBand(f, 'copper', side, GH - 0.2, 1.9, 2.15, -0.1, 0.5);
      arcBand(f, 'stone', side, GH - 0.2, 0.01, 1.9, -0.1, 0.4);
      stairs(P, -21.15, Math.sign(my) * 24.8, 5.3, 5.4, 'y', Math.sign(my), 7);
    }
  }
  for (const s of sides) {
    for (const [x0, x1, yOut, rise] of [[-24.4, -2.3, 24.8, 1.5], [-2.3, 19.7, 27, 1.9], [19.7, 25.5, 24, 1.4]]) {
      shed(P, x0, x1, s * yOut, s * 17, GH + 0.87, rise);
    }
    // Страничен портал срещу средокръстието, със стълбище.
    P.box('stone', X0, s * 27.4, 0, 7.6, 0.8, 9.2);
    const f = face(P, s > 0 ? 'N' : 'S', s * 27.8, X0 - 3.8, X0 + 3.8);
    f.box('plinth', f.mid, 0.12, 0, f.length + 0.24, 0.24, FL);
    door(f, f.mid, FL, 3.0, 4.4);
    arcBand(f, 'stone', f.mid, 9.2, 0.01, 3.8, -0.8, 0.8);
    arcBand(f, 'copper', f.mid, 9.2, 3.8, 4.1, -0.9, 1.15);
    arcBand(f, 'ivory', f.mid, 9.2, 3.0, 3.25, 0, 0.12);
    arcBand(f, 'mosaic', f.mid, 9.2, 0.01, 2.6, 0, 0.05);
    arcBand(f, 'gold', f.mid, 9.2, 2.6, 2.75, 0, 0.08);
    for (const u of [0.35, f.length - 0.35]) pilaster(f, u, FL, 9.2 - FL);
    cross(P, 'ivory', X0, s * 27.6, 13.3, 0.6, [1, 0]);
    stairs(P, X0, s * 27.8, 5.6, 4.6, 'y', s, 7);
    pavilion(P, s);
  }
}

// Западните ъглови павилиони със златни куполи.
function pavilion(P, s) {
  const x = -26.9, y = s * 21.75, H = 8.6;
  P.box('stone', x, y, 0, 5, 5.3, H);
  for (const [side, c, a, b] of [['W', -29.4, y - 2.65, y + 2.65], [s > 0 ? 'N' : 'S', s * 24.4, -29.4, -24.4]]) {
    const f = face(P, side, c, a, b);
    f.box('plinth', f.mid, 0.12, 0, f.length + 0.24, 0.24, FL);
    for (const u of [0.35, f.length - 0.35]) pilaster(f, u, FL, H - FL - 0.4);
    if (side === 'W') door(f, f.mid, FL, 1.8, 3.4); else arched(f, f.mid, FL + 1.7, 1.3, 3.4);
    arcBand(f, 'stone', f.mid, H - 0.4, 0.01, 2.3, -0.4, 0.4);
    arcBand(f, 'copper', f.mid, H - 0.4, 2.3, 2.55, -0.5, 0.7);
    arcBand(f, 'ivory', f.mid, H - 0.4, 1.5, 1.7, 0, 0.1);
  }
  hip(P, x, y, H, 5.3, 5.6, 0.7, 3.6, 3.6, 'copper');
  drum(P, x, y, H + 0.6, 1.7, 2.7, 8, { crown: 'gold', win: 0.55 });
  crownDome(P, x, y, H + 3.3, 1.9, 1.75, 0.5);
}

// Портикът с три арки на сдвоени колони и главното стълбище.
function portico(P) {
  const x0 = -31.8, x1 = -27.2, Y = 9, spring = FL + 3.6, top = FL + 6.4;
  stairs(P, x0, 0, 17.6, 5, 'x', -1, 8);
  P.box('granite', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * Y, FL);
  P.box('stone', -27.0, 0, 0, 0.6, 2 * Y, top);
  const back = face(P, 'W', -27.3, -Y, Y);
  for (const [y, w] of [[0, 2.5], [-5.4, 2.1], [5.4, 2.1]]) {
    door(back, back.u(y), FL, w, 3.5);
  }
  const arches = [[-5.4, 3.6], [0, 4.0], [5.4, 3.6]];
  const f = face(P, 'W', x0, -Y, Y);
  const spans = arches.map(([y, w]) => [f.u(y), w]).sort((a, b) => a[0] - b[0]);
  // Плътната стена над арките: многоъгълник с три полукръгли изреза.
  const pts = [[0, spring]];
  for (const [u, w] of spans) {
    for (let i = 0; i <= 14; i++) {
      const t = Math.PI * (1 - i / 14);
      pts.push([u + (w / 2) * Math.cos(t), spring + (w / 2) * Math.sin(t)]);
    }
  }
  pts.push([f.length, spring], [f.length, top], [0, top]);
  f.panel('stone', pts, -0.9, 0.9);
  cornice(f, top - 0.1, 0, f.length, 1);
  frieze(f, top - 0.5, 0.6, f.length - 0.6);
  for (const [u, w] of spans) {
    arcBand(f, 'ivory', u, spring, w / 2, w / 2 + 0.2, 0, 0.12);
    arcBand(f, 'stone', u, spring, w / 2 + 0.2, w / 2 + 0.55, 0, 0.18);
    arcBand(f, 'copper', u, spring, w / 2 + 0.55, w / 2 + 0.8, -0.2, 0.45);
    arcBand(f, 'stone', u, spring, w / 2 + 0.55, w / 2 + 0.8, -0.9, 0.7, 0, Math.PI, 16);
  }
  // Пиластри в краищата и сдвоени колони между арките.
  for (const u of [0.5, f.length - 0.5]) {
    f.box('stone', u, -0.45, FL, 1.0, 0.9, spring - FL);
    pilaster(f, u, FL, spring - FL, 1.05);
  }
  for (const [u0, w0] of spans.slice(0, 2)) {
    const next = spans[spans.findIndex(([u]) => u === u0) + 1];
    const a = u0 + w0 / 2, b = next[0] - next[1] / 2;
    for (const u of [a + (b - a) * 0.27, a + (b - a) * 0.73]) {
      const [px, py] = f.point(u, -0.45);
      place(P, 'ivory', base, px, py, FL);
      place(P, 'granite', column, px, py, FL + 0.3, 0, [1, 1, spring - FL - 0.72]);
      place(P, 'ivory', capital, px, py, spring - 0.42);
    }
    f.box('ivory', (a + b) / 2, -0.45, spring - 0.05, b - a + 0.2, 0.95, 0.12);
  }
  for (const s of sides) {
    const g = face(P, s > 0 ? 'N' : 'S', s * Y, x0, x1);
    spandrel(g, 'stone', g.mid, spring, 2.5, top, -0.6, 0.6);
    for (const u of [0.55, g.length - 0.55]) g.box('stone', u, -0.3, FL, 1.1, 0.6, spring - FL);
    arcBand(g, 'ivory', g.mid, spring, 1.25, 1.45, 0, 0.12);
    cornice(g, top - 0.1, 0, g.length, 1);
  }
  P.box('shade', (x0 + x1) / 2, 0, top - 0.5, x1 - x0, 2 * Y, 0.2);
  P.box('copper', (x0 + x1) / 2 + 0.2, 0, top + 0.7, x1 - x0 + 0.4, 2 * Y + 0.4, 0.2);
}

// Западният обем: двете крила с малки куполи и квадратната кула на камбанарията.
function westBlock(P) {
  const x0 = -26.6, x1 = -15.2, Y = 11.7, H = 20.5, T = -21.7, TW = 5.5, TH = 39.5;
  P.box('stone', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * Y, H);
  for (const s of sides) {
    const w = face(P, 'W', x0, s > 0 ? TW : -Y, s > 0 ? Y : -TW);
    pilaster(w, s > 0 ? w.length - 0.4 : 0.4, GH, H - GH - 0.9);
    group(w, w.mid, 11.6, 0.95, 3.0);
    crossRelief(w, w.mid, 17.6, 1.1);
    cornice(w, H - 0.9, 0, w.length, 1);
    frieze(w, H - 1.3);
    const n = face(P, s > 0 ? 'N' : 'S', s * Y, x0, x1);
    for (const u of [0.4, n.length - 0.4]) pilaster(n, u, GH, H - GH - 0.9);
    for (const u of [n.length * 0.3, n.length * 0.7]) group(n, u, 11.6, 0.95, 3.0);
    cornice(n, H - 0.9, 0, n.length, 1);
    frieze(n, H - 1.3);
    hip(P, (x0 + x1) / 2, s * (Y + TW) / 2, H - 0.1, x1 - x0 + 0.6, Y - TW + 0.6, 0.9, x1 - x0 - 2, Y - TW - 2.2, 'copper');
    drum(P, T + 0.3, s * 8.7, H + 0.7, 2.3, 3.0, 8, { win: 0.55 });
    dome(P, 'copper', T + 0.3, s * 8.7, H + 3.7, 2.5, 2.3, { ribs: 12 });
    cross(P, 'gold', T + 0.3, s * 8.7, H + 6.0, 0.45);
  }
  // Кулата: от земята до 39,5 м, отпред със западния фронтон.
  P.box('stone', T, 0, 0, 11, 2 * TW, TH);
  const front = face(P, 'W', T - 5.5, -TW, TW);
  // Голямата арка над портика с тройния прозорец.
  const zc = 15.6;
  arcBand(front, 'shade', front.mid, zc, 0.01, 4.5, 0, 0.04);
  arcBand(front, 'ivory', front.mid, zc, 4.5, 4.8, 0, 0.2);
  arcBand(front, 'stone', front.mid, zc, 4.8, 5.15, 0, 0.3);
  arcBand(front, 'copper', front.mid, zc, 5.15, 5.45, -0.1, 0.55);
  for (const s of sides) {
    front.box('ivory', front.mid + s * 4.65, 0.1, 9.4, 0.3, 0.2, zc - 9.4);
    front.box('stone', front.mid + s * 4.98, 0.15, 9.4, 0.36, 0.3, zc - 9.4);
    crossRelief(front, front.mid + s * 3.4, 10.8, 0.9);
  }
  group(front, front.mid, 11.7, 1.1, 4.0, 3);
  frieze(front, 10.4, 1.5, front.length - 1.5);
  cross(P, 'ivory', T - 5.4, 0, zc + 5.4, 0.9);
  for (const [side, c, a, b, z] of [['W', T - 5.5, -TW, TW, 21.2], ['N', TW, T - 5.5, T + 5.5, H],
    ['S', -TW, T - 5.5, T + 5.5, H], ['E', T + 5.5, -TW, TW, VAULT_TOP]]) {
    const f = face(P, side, c, a, b);
    for (const u of [0.45, f.length - 0.45]) pilaster(f, u, side === 'W' ? 9.4 : z, 37.6 - (side === 'W' ? 9.4 : z), 0.9);
    group(f, f.mid, 27.3, 1.0, 3.4, 3);
    if (side === 'W') {
      f.box('ivory', f.mid, 0.06, 32.3, 2.6, 0.12, 3.6);
      f.box('mosaic', f.mid, 0.12, 32.55, 2.1, 0.06, 3.1);
      f.box('gold', f.mid, 0.15, 33.0, 1.2, 0.04, 2.0);
    } else crossRelief(f, f.mid, 33.6, 1.6);
    frieze(f, 37.2, 0.9, f.length - 0.9);
    cornice(f, 37.6, 0, f.length, 1);
    f.box('stone', f.mid, 0.25, 38.4, f.length + 0.5, 0.5, 1.1);
  }
  hip(P, T, 0, TH, 11.8, 11.8, 0.7, 9.2, 9.2, 'copper');
  belfry(P, T, 0, TH + 0.4, 4.1);
}

// Кораб и странични нефове до 15 м, над тях кръстът от сводове.
function body(P) {
  const x0 = -15.2, x1 = 26, Y = 17, H = 15;
  P.box('stone', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * Y, H);
  for (const s of sides) {
    const f = face(P, s > 0 ? 'N' : 'S', s * Y, x0, x1);
    for (const x of [-11.6, -6.8, -2.0, 20.0, 24.1]) group(f, f.u(x), 10.3, 0.9, 2.7);
    for (const x of [-14.6, -9.2, -4.4, 0.4, 17.0, 22.2, 25.6]) pilaster(f, f.u(x), GH + 1.5, H - GH - 2.4, 0.6);
    cornice(f, H - 0.8, 0, f.length, 1);
    frieze(f, H - 1.2);
  }
  hip(P, (x0 + x1) / 2, 0, H, x1 - x0 + 0.6, 2 * Y + 0.6, 1.0, x1 - x0 - 4, 2 * Y - 4, 'copper');

  // Четирите рамена на кръста: полуцилиндрични сводове и лунети в челата.
  vault(P, 'copper', 'x', 0, x0, X0 - C, SPRING, ARM);
  vault(P, 'copper', 'x', 0, X0 + C, 26.6, SPRING, ARM);
  for (const s of sides) vault(P, 'copper', 'y', X0, s > 0 ? C : -18.6, s > 0 ? 18.6 : -C, SPRING, ARM);
  for (const s of sides) {
    P.box('stone', X0, s * (C + 18) / 2, 0, 2 * ARM, 18 - C, SPRING);
    lunette(P, face(P, s > 0 ? 'N' : 'S', s * 18.6, X0 - ARM, X0 + ARM), [1, 0]);
  }
  P.box('stone', (X0 + C + 26.6) / 2, 0, 0, 26.6 - X0 - C, 2 * ARM, SPRING);
  lunette(P, face(P, 'E', 26.6, -ARM, ARM), [0, 1]);
}

/** Челото на рамо: лунета под медната обшивка на свода, с тройния прозорец. */
function lunette(P, f, dir) {
  const u = f.mid;
  f.panel('stone', [[0, GH], [f.length, GH],
    ...Array.from({ length: 25 }, (_, i) => [u + ARM * Math.cos(Math.PI * i / 24), SPRING + ARM * Math.sin(Math.PI * i / 24)])], -0.6, 0.6);
  arcBand(f, 'copper', u, SPRING, ARM - 0.05, ARM + 0.4, -0.3, 0.55, 0, Math.PI, 24);
  arcBand(f, 'ivory', u, SPRING, ARM - 0.45, ARM - 0.05, 0, 0.18, 0, Math.PI, 24);
  arcBand(f, 'shade', u, SPRING, ARM - 1.4, ARM - 1.0, 0, 0.06, 0, Math.PI, 24);
  for (const s of sides) {
    pilaster(f, u + s * (ARM - 0.25), GH + 0.6, SPRING - GH - 0.6, 0.5);
    crossRelief(f, u + s * 5.2, 10.4, 1.1);
  }
  group(f, u, 12.2, 1.35, 4.5, 3);
  frieze(f, 11.4, u - 3.4, u + 3.4);
  cross(P, 'ivory', ...f.point(u, -0.2), VAULT_TOP - 0.1, 0.75, dir);
}

// Средокръстието: полубарабани с полукуполи на четирите страни, барабан и златен купол.
function crossing(P) {
  const top = 29.3;
  P.box('stone', X0, 0, 0, 2 * C, 2 * C, top);
  for (const [side, c, a, b] of [['N', C, X0 - C, X0 + C], ['S', -C, X0 - C, X0 + C], ['E', X0 + C, -C, C], ['W', X0 - C, -C, C]]) {
    const f = face(P, side, c, a, b);
    for (const u of [0.8, f.length - 0.8]) pilaster(f, u, 20, top - 20.9, 1.4);
    cornice(f, top - 0.8, 0, f.length, 1);
    frieze(f, top - 1.2, 0.2, f.length - 0.2);
  }
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const x = X0 + C * Math.cos(a), y = C * Math.sin(a);
    drum(P, x, y, 20, 7.6, 4.0, 5, { from: a - Math.PI / 2, span: Math.PI, win: 0.42, skirt: 5.6 });
    dome(P, 'copper', x, y, 24.0, 7.85, 5.1, { from: a - Math.PI / 2, span: Math.PI, ribs: 20 });
  }
  hip(P, X0, 0, top, 2 * C + 0.4, 2 * C + 0.4, 0.9, 2 * C - 2, 2 * C - 2, 'copper');
  ring(P, 'shade', X0, 0, top + 0.6, [[9.0, 0], [9.0, 0.35], [8.6, 0.5]]);
  drum(P, X0, 0, top + 1.0, 8.3, 5.8, 16, { crown: 'gold', win: 0.45 });
  crownDome(P, X0, 0, top + 6.7, 8.45, 5.6, 1.0, 'gold', 24);
}

// Ъгловите куполи на изток от средокръстието.
function cornerDomes(P) {
  for (const s of sides) {
    const x = X0 + 12.6, y = s * 12.8;
    P.box('stone', x, y, 0, 7.4, 7.4, 16.4);
    hip(P, x, y, 16.3, 7.6, 7.6, 0.5, 6.2, 6.2, 'copper');
    drum(P, x, y, 16.8, 2.9, 3.4, 8, { win: 0.5 });
    dome(P, 'copper', x, y, 20.2, 3.1, 2.8, { ribs: 12 });
    cross(P, 'gold', x, y, 23.0, 0.5);
  }
}

// Олтарната част: ниският обем и голямата апсида с полукупол.
function sanctuary(P) {
  const x0 = 26, cx = 30.2, R = 9.4, H = 13.0;
  P.box('stone', (x0 + cx) / 2, 0, 0, cx - x0, 26, 14.2);
  for (const s of sides) {
    const f = face(P, s > 0 ? 'N' : 'S', s * 13, x0, cx);
    group(f, f.mid, 10.0, 0.85, 2.6);
    cornice(f, 13.4, 0, f.length, 1);
  }
  hip(P, (x0 + cx) / 2, 0, 14.2, cx - x0 + 0.6, 26.6, 0.6, cx - x0 - 1, 25, 'copper');
  const apse = Array.from({ length: 33 }, (_, i) => {
    const a = -Math.PI / 2 + Math.PI * i / 32;
    return [cx + R * Math.cos(a), R * Math.sin(a)];
  });
  P.prism('stone', [apse], 0, H);
  ring(P, 'plinth', cx, 0, 0, [[R + 0.15, 0], [R + 0.15, FL], [R, FL + 0.05]], -Math.PI / 2, Math.PI);
  ring(P, 'ivory', cx, 0, FL, [[R + 0.18, 0], [R + 0.18, 0.18], [R, 0.2]], -Math.PI / 2, Math.PI);
  ring(P, 'ivory', cx, 0, H - 0.9, [[R, 0], [R + 0.25, 0.2], [R + 0.4, 0.5], [R + 0.6, 0.75], [R + 0.6, 0.9], [R, 0.9]], -Math.PI / 2, Math.PI);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + Math.PI * (i + 0.5) / 7;
    const f = around(P, cx, 0, R, a, 4);
    arched(f, f.mid, FL + 1.6, 1.1, 3.2);
    if (i % 2 === 0) arched(f, f.mid, 8.0, 1.0, 2.8);
    else crossRelief(f, f.mid, 9.3, 1.1);
    for (const k of [0.4, 3.6]) f.box('ivory', k, 0.05, FL, 0.3, 0.1, H - FL - 0.9);
    frieze(f, H - 1.25, 0.3, 3.7);
  }
  dome(P, 'copper', cx, 0, H, R + 0.35, 4.8, { from: -Math.PI / 2, span: Math.PI, ribs: 22 });
  // Задната стена на полукупола над ниския обем.
  const back = face(P, 'W', cx, -R - 0.35, R + 0.35), r = R + 0.35;
  back.panel('stone', [...DOME.map(([a, b]) => [back.mid + a * r, H + b * 4.8]),
    ...DOME.slice(0, -1).reverse().map(([a, b]) => [back.mid - a * r, H + b * 4.8])], -0.3, 0.3);
}

export function build(footprint) {
  const P = new Parts(palette);
  galleries(P);
  portico(P);
  westBlock(P);
  body(P);
  crossing(P);
  cornerDomes(P);
  sanctuary(P);
  const model = new THREE.Group();
  const shell = P.build({ indexed: true });
  shell.rotation.z = AXIS * Math.PI / 180;
  shell.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  model.add(shell);
  model.userData.height = 50;
  return model;
}
