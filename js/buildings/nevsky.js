// Храм-паметник „Св. Александър Невски“ (А. Померанцев, 1904–1912).
//
// Ос по дължината на храма (−10° от изток): +x към олтара, +y на север, +z нагоре, метри от
// footprint.at. Контурът (node scripts/dev/plan.mjs t:2276) е 76,5 × 65 м: притвор и стълбище
// на запад при x = −36,8, обход около апсидата до x = 39,7, ниски галерии до y = ±25…27.
//
// Обемите отдолу нагоре: галерии с обход около апсидата и ниски ъглови павилиони → притвор
// с три арки между два пилона → западен блок с фронтон, рамене и полукуполи → горна кула
// с кулички и камбанария → кораб: странични нефове с извити покриви, светлинник с аркада
// и сегментен свод → северно и южно рамо с големи арки → средокръстие с ъглови кули,
// полубарабани, барабан и златен купол → източно рамо, главна и странични апсиди.
//
// Височините са от снимки с възстановена камера и от рендери, наложени върху тях (снимки 03, 11
// и 12): подът на притвора е 1,4 м, корнизът на галериите 6,7 м, на западния блок 22,4 м, на
// кулата 33,8 м; арките на камбанарията са от 37,9 м, кръстът ѝ ≈ 47,3 м; върхът на златния
// купол е 43,1 м, кръстът му ≈ 46,7 м. Детайлите на фасадите са приблизителни.
import * as THREE from 'three';
import { Parts, bays, outline } from './kit.js?v=6785295';
import { hip } from '../theatre-roofs.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';
import {
  along, arcBand, around, barrel, belfry, cross, crownDome, dome, domeBack, drum, place, ring, seams,
} from './nevsky-domes.js?v=6785295';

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
const GH = 6.0; // стените на галериите; корнизът стига 6,7 м
const X0 = 8.7; // средокръстието: срещу страничните стълбища в контура
const C = 9.5; // половината от квадрата под барабана
const ARM = 8; // половината от ширината на рамената на кръста
const ARMTOP = 15.6; // корнизът на рамената; над него са полубарабаните
const T = -21.4; // оста на кулата и камбанарията
const TW = 4.75; // половината от ширината на горната кула (9,5 м по снимка 12)
const SH = 22.4; // корнизът на западния блок и петата на полукуполите до кулата
const NAVE = 9.5; // стената на светлинника над кораба
const AISLE = 17; // стената на страничните нефове
const AP = 28.5; // центърът на главната апсида и на обхода около нея
const AMB = 11.2; // външният радиус на обхода (по контура)

// Контурът на галериите: северната половина от запад на изток, с дъгата на обхода до оста.
const GALLERY = [[-24.4, 11.7], [-24.4, 24.8], [-2.3, 24.8], [-2.3, 27], [19.7, 27], [19.7, 24],
  [25.2, 23.8], [29.9, 21.2], [32.3, 16.6], [32.5, 11],
  ...Array.from({ length: 9 }, (_, i) => {
    const a = Math.asin(10.2 / AMB) * (1 - i / 8);
    return [AP + AMB * Math.cos(a), AMB * Math.sin(a)];
  })];
const RING = [...GALLERY, ...GALLERY.slice(0, -1).reverse().map(([x, y]) => [x, -y])];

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

// Стъпалният корниз: зъбци, профилиран камък, плоча с медна обшивка (горе на z + 0,79).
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

/** Висок тесен кръст в релеф (отстрани на фронтона), от z до z + h. */
function tallCross(f, u, z, h) {
  f.box('ivory', u, 0.07, z, 0.22, 0.14, h);
  f.box('ivory', u, 0.07, z + h * 0.64, h * 0.36, 0.14, 0.2);
  for (const [du, dz] of [[0, -0.05], [0, h - 0.2], [-h * 0.18, h * 0.64 - 0.02], [h * 0.18, h * 0.64 - 0.02]]) {
    f.box('ivory', u + du, 0.1, z + dz, 0.34, 0.16, 0.25);
  }
}

/** Резбован фриз: вдлъбнато поле с бяла рамка и розети. */
function ornament(f, u, z, w, h) {
  f.box('shade', u, 0.02, z, w, 0.06, h);
  for (const dz of [-0.1, h]) f.box('ivory', u, 0.07, z + dz, w + 0.2, 0.14, 0.1);
  for (const s of sides) f.box('ivory', u + s * (w / 2 + 0.05), 0.07, z, 0.1, 0.14, h);
  const n = Math.max(2, Math.round(w / (h * 0.9)));
  for (let i = 0; i < n; i++) {
    const v = u - w / 2 + (i + 0.5) * w / n;
    arcBand(f, 'ivory', v, z + h / 2, h * 0.2, h * 0.32, 0.04, 0.08, 0, Math.PI * 2, 12);
    f.box('ivory', v, 0.07, z + h / 2 - 0.07, 0.14, 0.1, 0.14);
  }
}

/** Правоъгълна плоча с рамка (страничните пилони на притвора). */
function plaque(f, u, z, w, h) {
  f.box('shade', u, 0.02, z, w, 0.06, h);
  for (const dz of [-0.15, h]) f.box('ivory', u, 0.07, z + dz, w + 0.3, 0.14, 0.15);
  for (const s of sides) f.box('ivory', u + s * (w / 2 + 0.075), 0.07, z, 0.15, 0.14, h);
}

/** Икона в рамка (западната страна на кулата). */
function icon(f, u, z) {
  f.box('ivory', u, 0.06, z, 2.0, 0.12, 2.6);
  f.box('mosaic', u, 0.12, z + 0.2, 1.6, 0.06, 2.2);
  f.box('gold', u, 0.15, z + 0.65, 0.8, 0.04, 1.3);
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

/** Петорен прозорец в челото на рамо: три високи в средата, по един по-нисък отстрани. */
function quintet(f, u, z) {
  f.box('shade', u, 0.02, z - 0.1, 6.6, 0.04, 4.6);
  for (const [du, w, h] of [[-2.65, 0.9, 3.7], [-1.32, 1.0, 4.6], [0, 1.0, 4.8], [1.32, 1.0, 4.6], [2.65, 0.9, 3.7]]) {
    arched(f, u + du, z, w, h, false);
  }
  for (const du of [-1.98, -0.66, 0.66, 1.98]) f.column('ivory', u + du, 0.2, z, 0.1, 3.9);
  f.box('ivory', u, 0.2, z - 0.32, 7.0, 0.4, 0.2);
}

/**
 * Портал: дървена врата с бронзови пояси, мозаечен тимпан и профилирана архиволта.
 * frame са материалите на архиволтата (в сянката на притвора са по-тъмни).
 */
function door(f, u, z, w, h, frame = ['ivory', 'stone']) {
  const spring = z + h;
  f.box('dark', u, 0.01, z, w + 0.1, 0.04, h);
  for (const s of sides) {
    f.box('wood', u + s * w / 4, 0.06, z, w / 2 - 0.04, 0.1, h);
    for (const dz of [0.25, 0.5, 0.75]) f.box('bronze', u + s * w / 4, 0.12, z + h * dz, w / 2 - 0.24, 0.04, 0.08);
  }
  arcBand(f, 'mosaic', u, spring, 0.01, w / 2, 0, 0.06);
  arcBand(f, 'gold', u, spring, w / 2 - 0.12, w / 2, 0.06, 0.04);
  f.box(frame[0], u, 0.1, spring - 0.12, w + 0.2, 0.2, 0.2);
  for (const [r0, r1, mat, o] of [[w / 2, w / 2 + 0.25, frame[0], 0.2], [w / 2 + 0.25, w / 2 + 0.55, frame[1], 0.32], [w / 2 + 0.55, w / 2 + 0.75, frame[0], 0.24]]) {
    arcBand(f, mat, u, spring, r0, r1, 0, o);
    for (const s of sides) f.box(mat, u + s * (r0 + r1) / 2, o / 2, z, r1 - r0, o, h);
  }
}

/** Полукръгло чело над вход: каменен пълнеж, бял пояс и медна обшивка над корниза. */
function crown(f, u, z, r) {
  arcBand(f, 'stone', u, z, 0.01, r, -0.2, 0.45);
  arcBand(f, 'ivory', u, z, r - 0.35, r - 0.12, 0.25, 0.1);
  arcBand(f, 'copper', u, z, r - 0.12, r + 0.14, -0.3, 0.8);
}

/** Сегментно чело над стена: пълнеж до дъгата с бял пояс и медна обшивка. */
function crest(f, u, z, w, rise) {
  const r = (w * w / 4 + rise * rise) / (2 * rise), zc = z + rise - r, a = Math.asin(w / 2 / r);
  f.panel('stone', Array.from({ length: 13 }, (_, i) => {
    const t = Math.PI / 2 + a - 2 * a * i / 12;
    return [u + r * Math.cos(t), zc + r * Math.sin(t)];
  }), -0.5, 0.5);
  arcBand(f, 'ivory', u, zc, r - 0.32, r - 0.12, 0, 0.12, Math.PI / 2 - a, Math.PI / 2 + a, 12);
  arcBand(f, 'copper', u, zc, r - 0.12, r + 0.12, -0.3, 0.6, Math.PI / 2 - a, Math.PI / 2 + a, 12);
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

/**
 * Полукръгла апсида с център (x, y), обърната към ъгъл dir в плана: стена до h, корниз,
 * ломбардски фриз, прозорци (и кръстове между тях) и полукупол. Гърбът ѝ е стената зад нея.
 */
function apse(P, x, y, r, dir, z0, h, rise, { n, wz, w, wh, crosses = false, ribs = 14 }) {
  const from = dir - Math.PI / 2, span = Math.PI;
  ring(P, 'stone', x, y, z0, [[r, 0], [r, h - z0]], from, span);
  ring(P, 'ivory', x, y, wz - 0.42, [[r + 0.15, 0], [r + 0.15, 0.16], [r, 0.18]], from, span);
  ring(P, 'ivory', x, y, h - 0.75, [[r, 0], [r + 0.2, 0.15], [r + 0.3, 0.4], [r + 0.45, 0.6], [r + 0.45, 0.75], [r, 0.75]], from, span);
  for (let i = 0; i < n; i++) {
    const f = around(P, x, y, r, from + span * (i + 0.5) / n, w + 0.8);
    arched(f, f.mid, wz, w, wh, false);
    if (crosses && i) {
      const g = around(P, x, y, r, from + span * i / n, 1.2);
      crossRelief(g, g.mid, wz + wh * 0.55, 1.0);
    }
  }
  const k = Math.floor(span * r / 0.64);
  for (let i = 0; i < k; i++) {
    const g = around(P, x, y, r, from + span * (i + 0.5) / k, 0.3);
    g.shape('ivory', lombard, g.mid, 0, h - 1.15);
  }
  dome(P, 'copper', x, y, h, r + 0.3, rise, { from, span, ribs });
}

// Ниските галерии със страничните входове, порталите срещу средокръстието и павилионите.
function galleries(P) {
  P.prism('stone', [RING], 0, GH);
  P.prism('copper', [RING], GH + 0.75, 0.12);
  for (const f of outline(P, [...RING, RING[0]])) {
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
    // Западните затваряния между кулата и павилионите: по три прозореца.
    const spots = mx < -24 ? [13.1, 15.3, 17.5].map((y) => uAt(f, [mx, Math.sign(my) * y])) : bays(L, 2.6, 1.5);
    for (const u of spots) {
      if (portal !== null && Math.abs(u - portal) < 4.4) continue;
      if (side !== null && Math.abs(u - side) < 2.1) continue;
      arched(f, u, 2.1, 1.3, 2.9);
    }
    if (side !== null) {
      door(f, side, FL, 1.8, 2.7);
      crown(f, side, GH + 0.1, 2.0);
      stairs(P, -21.15, Math.sign(my) * 24.8, 5.3, 5.4, 'y', Math.sign(my), 7);
    }
  }
  for (const s of sides) {
    for (const [x0, x1, yOut, rise] of [[-24.4, -2.3, 24.8, 0.55], [-2.3, 19.7, 27, 0.7], [19.7, 25.5, 24, 0.5]]) {
      shed(P, x0, x1, s * yOut, s * AISLE, GH + 0.87, rise);
    }
    // Страничен портал срещу средокръстието, със стълбище.
    P.box('stone', X0, s * 27.4, 0, 6.6, 0.8, GH);
    const f = face(P, s > 0 ? 'N' : 'S', s * 27.8, X0 - 3.3, X0 + 3.3);
    f.box('plinth', f.mid, 0.12, 0, f.length + 0.24, 0.24, FL);
    for (const u of [0.35, f.length - 0.35]) pilaster(f, u, FL, GH - FL - 0.4);
    door(f, f.mid, FL, 2.4, 3.2);
    crown(f, f.mid, GH + 0.1, 3.0);
    arcBand(f, 'mosaic', f.mid, GH + 0.1, 1.5, 2.45, 0.2, 0.05);
    cross(P, 'ivory', X0, s * 27.7, GH + 3.2, 0.5, [1, 0]);
    stairs(P, X0, s * 27.8, 5.6, 4.6, 'y', s, 7);
    pavilion(P, s);
  }
}

// Обходът около апсидата: продължението на галериите по дъгата на контура, с пет полета
// прозорци между пиластри и конусен меден покрив до апсидата.
function ambulatory(P) {
  const a0 = Math.asin(10.2 / AMB), from = -a0, span = 2 * a0;
  ring(P, 'plinth', AP, 0, 0, [[AMB + 0.12, 0], [AMB + 0.12, FL], [AMB, FL + 0.02]], from, span);
  ring(P, 'ivory', AP, 0, FL, [[AMB + 0.15, 0], [AMB + 0.15, 0.16], [AMB, 0.17]], from, span);
  ring(P, 'ivory', AP, 0, GH - 0.05, [[AMB, 0], [AMB + 0.2, 0.2], [AMB + 0.32, 0.32], [AMB + 0.52, 0.58],
    [AMB + 0.6, 0.72], [AMB + 0.6, 0.79], [AMB, 0.79]], from, span);
  ring(P, 'ivory', AP, 0, GH - 0.5, [[AMB + 0.1, 0], [AMB + 0.1, 0.08], [AMB, 0.08]], from, span);
  const counts = [3, 4, 4, 4, 3];
  for (let i = 0; i <= counts.length; i++) {
    const f = around(P, AP, 0, AMB, from + span * i / counts.length, 0.8);
    pilaster(f, f.mid, FL + 0.16, GH - FL - 0.6, 0.6);
  }
  counts.forEach((n, i) => {
    for (let k = 0; k < n; k++) {
      const f = around(P, AP, 0, AMB, from + span * (i + (k + 0.75) / (n + 0.5)) / counts.length, 1.4);
      arched(f, f.mid, 2.1, n === 4 ? 0.7 : 0.95, 2.9, false);
    }
  });
  const k = Math.floor(span * AMB / 0.64);
  for (let i = 0; i < k; i++) {
    const g = around(P, AP, 0, AMB, from + span * (i + 0.5) / k, 0.3);
    g.shape('ivory', lombard, g.mid, 0, GH - 0.42);
  }
  // Конусният покрив от външната стена до апсидата, с радиални фалцове.
  const z = GH + 0.87, r1 = 6.4, rise = 0.7;
  ring(P, 'copper', AP, 0, z, [[AMB + 0.2, 0], [r1, rise]], -Math.PI / 2, Math.PI);
  for (let i = 1; i < 26; i++) {
    const a = -Math.PI / 2 + Math.PI * i / 26, [c, s] = [Math.cos(a), Math.sin(a)];
    P.rod('edge', [AP + (AMB + 0.15) * c, (AMB + 0.15) * s, z + 0.03], [AP + r1 * c, r1 * s, z + rise + 0.03], 0.04);
  }
}

// Западните ъглови павилиони: ниски, със сегментни чела и позлатени куполи на нисък барабан.
function pavilion(P, s) {
  const x0 = -29.4, x1 = -24.3, ya = 19.1, yb = 24.4, H = GH;
  const x = (x0 + x1) / 2, y = s * (ya + yb) / 2;
  P.box('stone', x, y, 0, x1 - x0, yb - ya, H);
  const faces = [face(P, 'W', x0, s > 0 ? ya : -yb, s > 0 ? yb : -ya), face(P, s > 0 ? 'N' : 'S', s * yb, x0, x1)];
  faces.forEach((f, i) => {
    f.box('plinth', f.mid, 0.12, 0, f.length + 0.24, 0.24, FL);
    f.box('ivory', f.mid, 0.15, FL, f.length + 0.3, 0.3, 0.16);
    for (const u of [0.4, f.length - 0.4]) pilaster(f, u, FL + 0.16, H - FL - 0.6, 0.75);
    cornice(f, H - 0.05, 0, f.length, 1);
    crest(f, f.mid, H + 0.74, f.length + 0.6, 0.5);
    if (i === 0) door(f, f.mid, FL, 2.0, 2.9);
    else arched(f, f.mid, 2.1, 1.3, 2.9);
  });
  hip(P, x, y, H + 0.78, x1 - x0 + 0.6, yb - ya + 0.6, 0.3, 3.9, 3.9, 'copper');
  ring(P, 'stone', x, y, H + 0.9, [[1.8, 0], [1.8, 0.6]]);
  ring(P, 'ivory', x, y, H + 1.4, [[1.8, 0], [2.0, 0.1], [2.1, 0.25], [2.0, 0.35], [1.8, 0.4]]);
  crownDome(P, x, y, H + 1.8, 2.15, 1.65, 0.55);
}

// Притворът: три арки на гранитни колони между два пилона с медни шапки и главното стълбище.
// Отвътре е в дълбока сянка (снимка 12), затова стените и таванът са тъмни.
function portico(P) {
  const x0 = -31.8, x1 = -27.2, Y = 9.2, A = 4.85, spring = 6.1, top = 7.9, w = 2.5;
  stairs(P, x0, 0, 17.6, 5, 'x', -1, 8);
  P.box('granite', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * A, FL);
  const back = face(P, 'W', x1, -A, A);
  back.box('dark', back.mid, 0.005, FL, back.length, 0.01, top - 0.3 - FL);
  for (const y of [-3.6, 0, 3.6]) door(back, back.u(y), FL, y ? 1.7 : 2.0, 3.0, ['granite', 'plinth']);
  for (const g of [face(P, 'N', -A, x0, x1), face(P, 'S', A, x0, x1)]) {
    g.box('dark', g.mid, 0.005, FL, g.length, 0.01, top - 0.3 - FL);
  }
  const f = face(P, 'W', x0, -A, A);
  const spans = [-3.6, 0, 3.6].map((y) => f.u(y)).sort((a, b) => a - b);
  // Плътната стена над арките: многоъгълник с три полукръгли изреза.
  const pts = [[0, spring]];
  for (const u of spans) {
    for (let i = 0; i <= 14; i++) {
      const t = Math.PI * (1 - i / 14);
      pts.push([u + (w / 2) * Math.cos(t), spring + (w / 2) * Math.sin(t)]);
    }
  }
  pts.push([f.length, spring], [f.length, top], [0, top]);
  f.panel('stone', pts, -0.9, 0.9);
  cornice(f, top, 0, f.length, 1);
  for (const u of spans) {
    arcBand(f, 'ivory', u, spring, w / 2, w / 2 + 0.18, 0, 0.12);
    arcBand(f, 'stone', u, spring, w / 2 + 0.18, w / 2 + 0.45, 0, 0.18);
    arcBand(f, 'shade', u, spring, w / 2 + 0.45, w / 2 + 0.52, 0, 0.1);
    arcBand(f, 'ivory', u, spring, w / 2 + 0.52, w / 2 + 0.7, 0, 0.26);
  }
  // Гранитни колони между арките и полуколони до пилоните.
  for (const u of [(spans[0] + spans[1]) / 2, (spans[1] + spans[2]) / 2, 0.25, f.length - 0.25]) {
    const [px, py] = f.point(u, -0.45);
    place(P, 'ivory', base, px, py, FL);
    place(P, 'granite', column, px, py, FL + 0.3, 0, [1.35, 1.35, spring - FL - 0.72]);
    place(P, 'ivory', capital, px, py, spring - 0.42, 0, 1.25);
  }
  P.box('dark', (x0 + x1) / 2, 0, top - 0.3, x1 - x0, 2 * A, 0.2);
  P.box('copper', (x0 + x1) / 2 + 0.2, 0, top + 0.8, x1 - x0 + 0.4, 2 * A + 0.4, 0.15);
  // Страничните пилони: плоча долу, прозорец горе, медна шапка на 13 м.
  const PH = 12.3;
  for (const s of sides) {
    const yc = s * (A + Y) / 2;
    P.box('stone', (x0 + x1) / 2, yc, 0, x1 - x0, Y - A, PH);
    const fw = face(P, 'W', x0, s > 0 ? A : -Y, s > 0 ? Y : -A);
    const fo = face(P, s > 0 ? 'N' : 'S', s * Y, x0, x1);
    for (const g of [fw, fo]) {
      g.box('plinth', g.mid, 0.12, 0, g.length + 0.24, 0.24, FL);
      for (const u of [0.35, g.length - 0.35]) pilaster(g, u, FL, PH - FL - 0.8, 0.7);
      cornice(g, PH - 0.8, 0, g.length, 1);
      frieze(g, PH - 1.2, 0.5, g.length - 0.5);
      arched(g, g.mid, 9.3, 0.85, 2.0);
    }
    plaque(fw, fw.mid, 2.6, 2.1, 3.0);
    ornament(fw, fw.mid, 7.0, 2.6, 0.8);
    plaque(fo, fo.mid, 2.6, 2.4, 3.0);
    hip(P, (x0 + x1) / 2, yc, PH, x1 - x0 + 0.6, Y - A + 0.6, 0.8, 1.6, 1.2, 'copper');
  }
}

// Западният блок до 22,4 м: фронтонът с тройния прозорец, рамената по сегментна дъга от ъгъл
// до ъгъл, страните със „закомари“ над тройни прозорци и двата полукупола над крилата.
function westBlock(P) {
  const x0 = -27.2, x1 = -15.2, Y = 11.7;
  P.box('stone', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * Y, SH);
  const front = face(P, 'W', x0, -Y, Y), m = front.mid, zc = 17.05;
  // Фронтонът: голяма арка над тройния прозорец, кръст на върха, резбован фриз над притвора.
  ornament(front, m, 9.9, 7.6, 1.0);
  arcBand(front, 'shade', m, zc, 0.01, 4.3, 0, 0.03);
  arcBand(front, 'ivory', m, zc + 3.2, 0.35, 0.62, 0.03, 0.1, 0, Math.PI * 2, 16);
  arcBand(front, 'ivory', m, zc, 4.3, 4.62, 0, 0.2);
  arcBand(front, 'stone', m, zc, 4.62, 5.05, 0, 0.3);
  arcBand(front, 'copper', m, zc, 5.05, 5.35, -0.1, 0.55);
  for (const s of sides) {
    front.box('ivory', m + s * 4.46, 0.1, 8.7, 0.32, 0.2, zc - 8.7);
    pilaster(front, m + s * 5.75, 8.7, zc - 8.7, 0.75);
    front.box('ivory', m + s * 5.75, 0.17, zc - 0.55, 1.0, 0.34, 0.55);
    tallCross(front, m + s * 3.5, 12.4, 3.2);
  }
  group(front, m, 13.2, 1.0, 4.1, 3);
  cross(P, 'ivory', x0 - 0.15, 0, zc + 5.35, 1.1);
  // Рамената: горният ръб на западната стена е сегментна дъга от ъгъл до ъгъл (R = 18,2 м,
  // връх ≈ 26,7 м зад кулата), измерена по архиволтата на снимка 12. Над нея личат полукуполите.
  const R = 18.2, zr = SH - Math.sqrt(R * R - Y * Y);
  for (const s of sides) {
    const ua = front.u(s * Y), ub = front.u(s * TW);
    const a = Math.acos((ua - m) / R), b = Math.acos((ub - m) / R), from = Math.min(a, b), to = Math.max(a, b);
    front.panel('stone', [...Array.from({ length: 13 }, (_, i) => {
      const t = a + (b - a) * i / 12;
      return [m + R * Math.cos(t), zr + R * Math.sin(t)];
    }), [ub, SH]], -0.95, 0.95);
    // Профилът по ръба: сянка, бял пояс и каменна покривна плоча.
    arcBand(front, 'shade', m, zr, R - 0.3, R - 0.1, 0, 0.06, from, to, 12);
    arcBand(front, 'ivory', m, zr, R - 0.1, R + 0.12, 0, 0.18, from, to, 12);
    arcBand(front, 'stone', m, zr, R + 0.12, R + 0.4, -0.95, 1.18, from, to, 12);
    cornice(front, SH - 0.8, Math.min(ua, ub), Math.max(ua, ub));
    pilaster(front, front.u(s * (Y - 0.4)), GH, SH - GH - 0.8, 0.8);
    arched(front, front.u(s * 8.45), 18.0, 0.7, 2.6);
    arched(front, front.u(s * 10.5), 9.6, 0.6, 2.1, false);
  }
  // Северната и южната страна: две прозорчета, фриз, тройни прозорци под арка над корниза.
  for (const s of sides) {
    const f = face(P, s > 0 ? 'N' : 'S', s * Y, x0, x1), mid = f.mid;
    for (const u of [0.4, f.length - 0.4]) pilaster(f, u, GH, SH - GH - 0.8, 0.8);
    cornice(f, SH - 0.8, 0, mid - 2.75, 1);
    cornice(f, SH - 0.8, mid + 2.75, f.length, 1);
    frieze(f, SH - 1.2, 0.8, mid - 2.6);
    frieze(f, SH - 1.2, mid + 2.6, f.length - 0.8);
    for (const du of [-1.25, 1.25]) arched(f, mid + du, 11.9, 0.9, 2.6);
    ornament(f, mid, 15.4, 4.6, 0.9);
    group(f, mid, 17.7, 0.9, 2.9, 3);
    arcBand(f, 'stone', mid, 20.15, 0.01, 2.45, -0.2, 0.2);
    arcBand(f, 'ivory', mid, 20.15, 2.25, 2.45, 0, 0.14);
    arcBand(f, 'copper', mid, 20.15, 2.45, 2.7, -0.2, 0.55);
    // Полукуполът до кулата: пета на корниза, гръб в стената на кулата. Покрива цялото крило
    // (5,85 м по x, 6,95 м по y до ръба на блока), връх ≈ 28,2 м (снимки 11 и 12).
    const from = s > 0 ? 0 : Math.PI, k = (Y - TW) / 5.85;
    ring(P, 'ivory', T, s * TW, SH - 0.05, [[5.8, 0], [6.0, 0.15], [6.05, 0.35], [5.85, 0.45]], from, Math.PI, k);
    dome(P, 'copper', T, s * TW, SH + 0.4, 5.85, 5.4, { from, span: Math.PI, ribs: 18, stretch: k });
  }
}

// Горната кула от 22,4 до 33,8 м, 10 × 9,5 м: тройни прозорци, икона на запад, полукръгли
// кулички на север и юг с малки медни куполи на ъглите и камбанарията на осмостенен цокъл.
function tower(P) {
  const x0 = T - 5, x1 = T + 5, top = 33.8;
  P.box('stone', T, 0, SH - 0.2, x1 - x0, 2 * TW, top - SH + 0.2);
  for (const [side, c, a, b] of [['W', x0, -TW, TW], ['E', x1, -TW, TW], ['N', TW, x0, x1], ['S', -TW, x0, x1]]) {
    const f = face(P, side, c, a, b), ends = side === 'W' || side === 'E';
    const z0 = ends ? 22.7 : SH, z1 = ends ? 33.0 : 30.3;
    for (const u of [0.45, f.length - 0.45]) pilaster(f, u, z0, z1 - z0, 0.9);
    frieze(f, 32.6, 0.9, f.length - 0.9);
    cornice(f, 33.0, 0, f.length, 1);
    if (ends) {
      group(f, f.mid, 25.9, 1.0, 2.6, 3);
      if (side === 'W') icon(f, f.mid, 29.7);
      else crossRelief(f, f.mid, 30.6, 1.5);
      continue;
    }
    // Малките медни куполи на ъглите от двете страни на куличката.
    for (const u of [1.45, f.length - 1.45]) {
      const [px, py] = f.point(u, 0.2);
      ring(P, 'ivory', px, py, 30.3, [[0.95, 0], [1.05, 0.12], [1.05, 0.28], [0.9, 0.36]]);
      dome(P, 'copper', px, py, 30.66, 0.9, 0.85, { ribs: 8 });
    }
  }
  for (const s of sides) {
    const from = s > 0 ? 0 : Math.PI, y = s * TW, r = 2.1, H = 31.0;
    ring(P, 'stone', T, y, SH + 2, [[r, 0], [r, H - SH - 2]], from, Math.PI);
    ring(P, 'ivory', T, y, 27.7, [[r + 0.12, 0], [r + 0.12, 0.22], [r, 0.26]], from, Math.PI);
    ring(P, 'ivory', T, y, H - 0.7, [[r, 0], [r + 0.2, 0.15], [r + 0.3, 0.4], [r + 0.42, 0.6], [r + 0.42, 0.7], [r, 0.7]], from, Math.PI);
    for (const k of [-1, 0, 1]) {
      const f = around(P, T, y, r, s * Math.PI / 2 + k * 0.7, 1.0);
      arched(f, f.mid, 28.2, k ? 0.42 : 0.5, k ? 1.6 : 1.9, false);
    }
    dome(P, 'copper', T, y, H, r + 0.3, 1.4, { from, span: Math.PI, ribs: 10 });
  }
  // Камбанарията: цокъл от 33,8 м, арки от 37,9 м, кръст ≈ 47,3 м (снимки 03 и 12).
  belfry(P, T, 0, top, 37.9, 4.3);
}

// Корабът между кулата и средокръстието: странични нефове с извити медни покриви,
// светлинник с пет прозореца под кокошници и сегментен свод с парапет по билото.
// Снимка 11: корниз ≈ 15 м, прозорци 15,6–18,9 м, кокошниците са стрехата на свода
// (медта ги обвива, върховете им са ≈ 20,7 м), билото е ≈ 25 м.
function nave(P) {
  const x0 = -15.2, x1 = X0 - C, xa = X0 - ARM, AH = 10.7, CL = 19.5, rise = 5.6;
  const bx = T + 5; // сводът започва от източната страна на кулата
  for (const s of sides) {
    P.box('stone', (x0 + xa) / 2, s * (NAVE + AISLE) / 2, 0, xa - x0, AISLE - NAVE, AH);
    const f = face(P, s > 0 ? 'N' : 'S', s * AISLE, x0, xa);
    for (const x of [-12.4, -7.2, -2.0]) group(f, f.u(x), 7.9, 0.75, 1.9, 2);
    for (const x of [-9.8, -4.6]) crossRelief(f, f.u(x), 9.0, 0.9);
    for (const x of [-14.8, 0.3]) pilaster(f, f.u(x), 7.3, AH - 8.1, 0.6);
    cornice(f, AH - 0.8, 0, f.length, 1);
    // Извитият покрив над страничния неф: четвърт елипса от корниза до светлинника.
    const W = AISLE + 0.3 - NAVE, H = 3.2, n = 10;
    const curve = Array.from({ length: n + 1 }, (_, i) => {
      const t = Math.PI / 2 * i / n;
      return [s * (NAVE + W * Math.cos(t)), AH + 0.05 + H * Math.sin(t)];
    });
    along(P, 'copper', [[s * NAVE, AH], ...curve], x0, xa);
    seams(P, curve, x0, xa, 0.85);
  }
  P.box('stone', (x0 + x1) / 2, 0, 0, x1 - x0, 2 * NAVE, CL);
  for (const s of sides) {
    const f = face(P, s > 0 ? 'N' : 'S', s * NAVE, x0, x1), n = 5, step = f.length / n;
    cornice(f, 14.6, 0, f.length);
    for (let i = 0; i < n; i++) {
      const u = step * (i + 0.5), kw = step * 0.96;
      arched(f, u, 15.6, 1.0, 3.3, false);
      f.arch('stone', u, CL - 0.3, kw, kw / 2 + 0.25, -0.12, 0.3);
      arcBand(f, 'copper', u, CL - 0.05, kw / 2 - 0.02, kw / 2 + 0.16, -0.14, 0.42);
      arcBand(f, 'ivory', u, CL - 0.05, kw / 2 - 0.3, kw / 2 - 0.12, 0.08, 0.1);
      if (i) f.column('ivory', step * i, 0.2, 15.6, 0.1, CL - 15.9);
    }
  }
  // Сводът тръгва от стрехата зад кокошниците, с челна стена при кулата, за да не се вижда
  // кухината под него между полукуполите.
  const top = barrel(P, 'copper', bx, x1, NAVE + 0.15, CL, rise);
  along(P, 'stone', top, bx, bx + 0.3);
  seams(P, top.filter((_, i) => i % 2 === 0), bx, x1, 0.9);
  // Парапетът по билото.
  const ridge = CL + rise + 0.25;
  for (let x = bx + 0.6; x < x1; x += 1.2) P.rod('edge', [x, 0, ridge], [x, 0, ridge + 0.9], 0.03);
  for (const dz of [0.45, 0.9]) P.rod('edge', [bx + 0.6, 0, ridge + dz], [x1 - 0.6, 0, ridge + dz], 0.03);
}

// Северното и южното рамо: голямата арка с петорния прозорец, кръстове и ъглови пилони.
function transepts(P) {
  const x0 = X0 - ARM, x1 = X0 + ARM, yo = 18.6, zc = 10.8, R = 5.85;
  for (const s of sides) {
    P.box('stone', X0, s * (C + yo) / 2, 0, 2 * ARM, yo - C, ARMTOP);
    P.box('copper', X0, s * (C + yo) / 2, ARMTOP, 2 * ARM + 0.3, yo - C + 0.3, 0.15);
    for (const [side, c] of [['W', x0], ['E', x1]]) {
      const g = face(P, side, c, s > 0 ? C : -yo, s > 0 ? yo : -C);
      cornice(g, ARMTOP - 0.8, 0, g.length, 1);
      frieze(g, ARMTOP - 1.2, 0.4, g.length - 0.4);
    }
    const f = face(P, s > 0 ? 'N' : 'S', s * yo, x0, x1), m = f.mid;
    arcBand(f, 'stone', m, zc, 0.01, R, -0.6, 0.6);
    arcBand(f, 'shade', m, zc, 0.01, R - 0.8, 0, 0.03);
    arcBand(f, 'stone', m, zc, R - 0.8, R - 0.45, 0, 0.1);
    arcBand(f, 'ivory', m, zc, R - 0.45, R - 0.05, 0, 0.18);
    arcBand(f, 'copper', m, zc, R - 0.05, R + 0.3, -0.35, 0.7);
    arcBand(f, 'ivory', m, zc + 3.4, 0.3, 0.55, 0.03, 0.1, 0, Math.PI * 2, 16);
    for (const k of sides) {
      f.box('ivory', m + k * (R - 0.25), 0.09, GH + 0.8, 0.4, 0.18, zc - GH - 0.8);
      crossRelief(f, m + k * 4.3, 10.3, 1.2);
    }
    quintet(f, m, 8.5);
    frieze(f, 7.9, m - 3.6, m + 3.6);
    // Ъгловите пилони с медни шапки.
    for (const u of [0.95, f.length - 0.95]) {
      f.box('stone', u, 0.2, GH, 1.9, 0.4, ARMTOP - 0.6 - GH);
      f.box('shade', u, 0.42, GH + 1.0, 1.0, 0.06, ARMTOP - GH - 3.0);
      cornice(f, ARMTOP - 1.4, u - 0.95, u + 0.95, 1);
      const [px, py] = f.point(u, -0.1);
      hip(P, px, py, ARMTOP - 0.62, 2.5, 2.6, 0.9, 0.6, 0.6, 'copper');
    }
  }
}

// Средокръстието: квадратът до 26,4 м с ниски куполи на ъглите, полубарабаните с полукуполи
// на север, юг и изток, цокълът и барабанът с 16 прозореца и златният купол.
function crossing(P) {
  const top = 26.4;
  P.box('stone', X0, 0, 0, 2 * C, 2 * C, top);
  P.box('copper', X0, 0, top, 2 * C + 0.4, 2 * C + 0.4, 0.15);
  for (const [side, c, a, b] of [['N', C, X0 - C, X0 + C], ['S', -C, X0 - C, X0 + C], ['E', X0 + C, -C, C], ['W', X0 - C, -C, C]]) {
    const f = face(P, side, c, a, b);
    cornice(f, top - 0.8, 0, f.length, 1);
    if (side !== 'W') domeBack(f, f.mid, 23.0, 7.95, 5.0);
  }
  // Ъгловите кули с ниски медни куполи.
  for (const i of sides) {
    for (const j of sides) {
      const x = X0 + i * C, y = j * C, w = 3.6;
      P.box('stone', x, y, 0, w, w, top);
      for (const [side, c, a, b] of [[j > 0 ? 'N' : 'S', y + j * w / 2, x - w / 2, x + w / 2], [i > 0 ? 'E' : 'W', x + i * w / 2, y - w / 2, y + w / 2]]) {
        const f = face(P, side, c, a, b);
        cornice(f, top - 0.8, 0, f.length, 1);
        frieze(f, top - 1.2, 0.2, f.length - 0.2);
        arched(f, f.mid, 22.0, 0.7, 2.1, false);
        for (const u of [0.3, f.length - 0.3]) pilaster(f, u, 17.0, top - 17.8, 0.5);
      }
      ring(P, 'stone', x, y, top, [[1.55, 0], [1.55, 0.45]]);
      dome(P, 'copper', x, y, top + 0.4, 1.9, 1.0, { ribs: 10 });
    }
  }
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    const x = X0 + C * Math.cos(a), y = C * Math.sin(a);
    drum(P, x, y, 18.0, 7.6, 5.0, 7, { from: a - Math.PI / 2, span: Math.PI, win: 0.42, skirt: 18.0 - ARMTOP });
    dome(P, 'copper', x, y, 23.0, 7.85, 5.0, { from: a - Math.PI / 2, span: Math.PI, ribs: 20 });
  }
  // Цокълът и барабанът.
  ring(P, 'stone', X0, 0, top, [[10.0, 0], [10.0, 4.0]]);
  ring(P, 'ivory', X0, 0, top + 3.6, [[10.0, 0], [10.25, 0.15], [10.4, 0.4], [10.15, 0.6], [9.6, 0.8]]);
  // Златото на купола слиза над кокошниците на барабана (снимки 09 и 11).
  drum(P, X0, 0, 30.8, 9.0, 5.3, 16, { crown: 'gold', win: 0.45 });
  crownDome(P, X0, 0, 36.1, 9.1, 7.0, 1.0, 'gold', 24);
}

// Източната част: рамото с полубарабана, главната апсида над обхода, страничните апсиди
// към север и юг и ъгловите пилони с медни шапки.
function east(P) {
  const x0 = X0 + C;
  P.box('stone', (x0 + AP) / 2, 0, 0, AP - x0, 2 * ARM, ARMTOP);
  P.box('copper', (x0 + AP) / 2, 0, ARMTOP, AP - x0 + 0.3, 2 * ARM + 0.3, 0.15);
  for (const s of sides) {
    const f = face(P, s > 0 ? 'N' : 'S', s * ARM, x0, AP);
    cornice(f, ARMTOP - 0.8, 0, f.length, 1);
    frieze(f, ARMTOP - 1.2, 0.4, f.length - 0.4);
  }
  const back = face(P, 'E', AP, -ARM, ARM);
  cornice(back, ARMTOP - 0.8, 0, ARM - 6.7, 1);
  cornice(back, ARMTOP - 0.8, ARM + 6.7, back.length, 1);
  domeBack(back, back.mid, 13.0, 6.7, 3.4);
  apse(P, AP, 0, 6.3, 0, GH, 13.0, 3.4, { n: 5, wz: 8.4, w: 1.0, wh: 3.1, crosses: true, ribs: 16 });
  for (const s of sides) {
    // Ъгловото поле между рамената и страничната апсида.
    P.box('stone', 21.0, s * 10.5, 0, 8.6, 5, 11.0);
    P.box('copper', 21.0, s * 10.5, 11.0, 8.9, 5.2, 0.15);
    const g = face(P, s > 0 ? 'N' : 'S', s * 13, 16.7, 25.3);
    cornice(g, 10.2, 0, g.length, 1);
    domeBack(g, g.mid, 11.0, 4.05, 2.6);
    apse(P, 21.0, s * 13, 3.6, s * Math.PI / 2, GH, 11.0, 2.6, { n: 7, wz: 8.0, w: 0.55, wh: 1.7, ribs: 10 });
    // Пилонът между страничната и главната апсида.
    P.box('stone', 26.9, s * 9.4, 0, 3.2, 2.8, 14.4);
    for (const [side, c, a, b] of [[s > 0 ? 'N' : 'S', s * 10.8, 25.3, 28.5], ['E', 28.5, s > 0 ? 8.0 : -10.8, s > 0 ? 10.8 : -8.0]]) {
      const f = face(P, side, c, a, b);
      cornice(f, 13.6, 0, f.length, 1);
      arched(f, f.mid, 9.8, 0.75, 2.1, false);
    }
    hip(P, 26.9, s * 9.4, 14.38, 3.4, 3.0, 0.9, 0.8, 0.4, 'copper');
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  galleries(P);
  ambulatory(P);
  portico(P);
  westBlock(P);
  tower(P);
  nave(P);
  transepts(P);
  crossing(P);
  east(P);
  const model = new THREE.Group();
  const shell = P.build({ indexed: true });
  shell.rotation.z = AXIS * Math.PI / 180;
  shell.position.set(...metresFrom(footprint.at)(ANCHOR), 0);
  model.add(shell);
  model.userData.height = 47;
  return model;
}
