// Катедрален храм „Св. Неделя“, пл. „Света Неделя“ (арх. Иван Василйов и Димитър Цолов, 1927–1933).
// Ос −7,9° от изток (plan.mjs t:2678): +x към олтара, +y на север, +z нагоре, метри от началото в
// атласа (ANCHOR). Центърът на купола е при (0,5; 0).
//
// Обемите отдолу нагоре:
//   подиумът по кадастъра и стълбите пред главния вход →
//   северната и южната галерия: шест полета аркада на кръгли колони с кубични капители, зъбчат
//     фриз, ребрести куполчета над полетата и голяма арка към изток. Северната е остъклена,
//     южната е открита →
//   западните ъглови тела с ребрести куполи и фенерчета →
//   главното тяло. Западното и източното рамо имат двускатни покриви и фронтони. Средната част
//     е по-висока и има голяма арка с четири прозореца на север и на юг. По ъглите ѝ стоят малки
//     куполи, а към барабана се издига ламаринена пола. Източното рамо е открито отстрани:
//     врата, два прозореца и кръгъл прозорец →
//   барабанът: 20 арки на колонки с ромбови решетки. Над всяка арка има бяла архиволта и наклонена
//     медна люспа, затова стряхата е назъбена. Ниският меден купол има ребра, пояси и капандури,
//     а отгоре е кръст в кръг →
//   олтарът: апсида от седем стени с медна стряха, полубарабан с пет арки и полукупол
//     и тесни странични крила с кръгли прозорци и куполчета →
//   камбанарията над главния вход: квадратна кула с двойни прозорци, отдолу дълбок портал,
//     отгоре кръгла белведере с осем арки.
//
// Източници: кадастралният контур, планът на информационното табло пред храма и около 130 снимки от
// категорията „Saint Nedelya Cathedral, Sofia“ в Commons. Височината до върха на купола е 31 м
// (Structurae, Wikipedia). Снимките показват нисък купол и аркада почти върху корниза на средната
// част, затова тук 31 м е височината до върха на кръста, а куполът стига 28,3 м.
// – Ритъмът на галериите, куполчетата им и мястото на ъгловите куполи са от въздушния изглед
//   „Cathedral Church Sveta Nedelya (23997070048).jpg“. Шест полета по ~4 м свършват при x ≈ 10,5.
// – Височините на аркадата и откритото източно рамо са от фронталната северна снимка
//   „Sveta-Nedelya1.jpg“ и от югоизточната „Sveta Nedelya Church Sofia 2021.jpg“.
//   Мащабът е по стъпката на колоните и по вратата.
// – Корнизите на рамената (~15 м) са от камерата, възстановена по снимката от югоизток
//   („Sveta-Nedelya kathedraal.jpg“). Барабанът и куполът са в отношение към диаметъра му
//   (телеобективни снимки от север и въздушният изглед).
// – Порталът и кулата са по западната фасада („C-SvetaNedelja007.jpg“).
// Точност ≈ ±1 м. Подиумът е равен (1,5 м), макар теренът на юг и изток да е по-нисък.
import * as THREE from 'three';
import { Parts, lathe, localPlan, outline, window } from './kit.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';
import { DOME, along, arcBand, archPoints, around, dome, place, ring, seams, spandrel } from './nevsky-domes.js?v=6785295';

const AXIS = -7.9;
const ANCHOR = [23.3213758, 42.6967181]; // началото на контура в атласа (plan.mjs t:2678)
export const view = { bearing: 320, pitch: 58, maxZoom: 18.8 };

const palette = {
  stone: '#a8957b',                                    // пясъчникови квадри
  course: '#7f705e',                                   // по-тъмните фуги и редове на зидарията
  ivory: '#e4dac4',                                    // бял камък: колони, архиволти, корнизи
  socle: '#7b756b', granite: '#a19d95',
  copper: { color: '#6b9e8e', roughness: 0.55, metalness: 0.25 },   // патинираната мед
  rib: { color: '#55857a', roughness: 0.5, metalness: 0.3 },
  roof: { color: '#5b6064', roughness: 0.6, metalness: 0.2 },       // сивата ламарина
  edge: { color: '#474c50', roughness: 0.55, metalness: 0.25 },
  glass: { color: '#27313b', roughness: 0.25 },
  shade: '#2c2824', dark: '#1c1a18',
  bronze: { color: '#7d6f43', metalness: 0.6, roughness: 0.4 },
  mosaic: { color: '#b48d3e', roughness: 0.5, metalness: 0.2 },
  door: '#5a3b23',
};

const tau = Math.PI * 2;
// План (метри в оста).
const E = 16.1, W = -21.6, H = 9.3;            // главното тяло
const C0 = -9.2, C1 = 10.2;                    // средната част под купола
const DC = [0.5, 0];                           // центърът на купола
const COLS = Array.from({ length: 7 }, (_, i) => C1 - i * (C1 + 14) / 6);  // колоните на галериите
const G = { front: 15.3, col: 14.95, east: 10.5, west: -14.4 };
const TW = { x0: -21.9, x1: -15.6, h: 3.15 };   // кулата
const AC = [17.0, 0], AR = 6.1;                // апсидата: център и радиус по кадастъра
const HC = [16.6, 0];                          // полубарабанът над нея
const DOOR = 13.3;                             // оста на страничните входове в източното рамо
// Височини (метри над терена).
const PODIUM = 1.5;
const SPRING = 4.3, GTOP = 7.1, GROOF = 9.4;   // галерията: пета на арките, корниз, покрив при стената
const SIDE = 15.2, RIDGE = 17.1, FLANK = 17.2; // корнизът на рамената, билото, средната част
const ARCH = { spring: 10.2, r: 5.3, band: 0.4 };
const DRUM = 19.3, DOME_TOP = 28.3, CROSS_TOP = DOME_TOP + 2.55;
const TOWER = 22.0;

const columnGeometry = lathe([[0, 0], [1.4, 0], [1.4, 0.05], [1.15, 0.08], [1, 0.11], [0.93, 0.84], [1.06, 0.86],
  [1, 0.88], [1.35, 0.95], [1.55, 1], [0, 1]], 14);
const knob = new THREE.SphereGeometry(1, 12, 8);
const torus = new THREE.TorusGeometry(1, 0.08, 6, 24).rotateX(Math.PI / 2);

/* ---------- общи елементи ---------- */

/**
 * Хоризонталните редове на зидарията. holes са отвори, които редовете заобикалят: [u0, u1, z0, z1]
 * или функция z → [u0, u1] | null. clip(z) → [u0, u1] | null ограничава реда (тимпан под арка).
 */
function courses(f, u0, u1, z0, z1, { o = 0, holes = [], clip = null, step = 0.52 } = {}) {
  for (let z = z0 + step; z < z1 - 0.1; z += step) {
    let parts = [[u0, u1]];
    if (clip) {
      const c = clip(z);
      if (!c) continue;
      parts = [[Math.max(u0, c[0]), Math.min(u1, c[1])]];
    }
    for (const hole of holes) {
      const cut = typeof hole === 'function' ? hole(z) : (z >= hole[2] && z <= hole[3] ? hole : null);
      if (!cut) continue;
      parts = parts.flatMap(([p, q]) => [[p, Math.min(q, cut[0])], [Math.max(p, cut[1]), q]]);
    }
    for (const [p, q] of parts) if (q - p > 0.1) f.box('course', (p + q) / 2, o + 0.012, z, q - p, 0.024, 0.07);
  }
}

/** Ширината на арка с център u, пета spring и радиус r на височина z (за редовете около нея). */
const archSpan = (u, spring, r) => (z) => {
  if (z <= spring) return [u - r, u + r];
  if (z >= spring + r) return null;
  const hw = Math.sqrt(r * r - (z - spring) ** 2);
  return [u - hw, u + hw];
};

/** Зъбчат фриз от тухли на ръб: каменни триъгълници върху по-тъмна ивица. */
function sawtooth(f, u0, u1, z, h, o = 0) {
  const n = Math.max(1, Math.round((u1 - u0) / (h * 1.5))), t = (u1 - u0) / n;
  f.box('course', (u0 + u1) / 2, o + 0.03, z - 0.04, u1 - u0, 0.06, h + 0.08);
  const pts = [[u0, z - 0.04], [u1, z - 0.04], [u1, z]];
  for (let i = n - 1; i >= 0; i--) pts.push([u0 + (i + 0.5) * t, z + h], [u0 + i * t, z]);
  f.panel('stone', pts, o + 0.06, 0.05);
}

/** Корниз с горна страна на z: зъбчат фриз, тънък пояс и издаден бял венец. */
function cornice(f, u0, u1, z, { out = 0.4, o = 0 } = {}) {
  sawtooth(f, u0, u1, z - 0.78, 0.3, o);
  f.box('ivory', (u0 + u1) / 2, o + 0.06, z - 0.44, u1 - u0, 0.12, 0.1);
  f.box('ivory', (u0 + u1) / 2, o + out / 2, z - 0.32, u1 - u0 + out, out, 0.32);
}

/** Пиластър (лезена) от z0 до z1. */
function lesene(f, u, z0, z1, w = 0.6, o = 0, d = 0.16) {
  f.box('stone', u, o + d / 2, z0, w, d, z1 - z0);
}

const rodOn = (f, mat, [u0, z0], [u1, z1], o, r) => f.parts.rod(mat, [...f.point(u0, o), z0], [...f.point(u1, o), z1], r);
const circle = (u, z, r, n = 24) => Array.from({ length: n }, (_, i) => [u + r * Math.cos(tau * i / n), z + r * Math.sin(tau * i / n)]);

/** Кръгъл прозорец: бяла рамка, тъмно стъкло и решетка с осем лъча. */
function oculus(f, u, z, r, frame = 0.24) {
  f.panel('glass', circle(u, z, r), 0, 0.035);
  f.panel('ivory', circle(u, z, r + frame), 0, 0.16, 0, [circle(u, z, r).reverse()]);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * i / 4, c = Math.cos(a) * r, s = Math.sin(a) * r;
    rodOn(f, 'ivory', [u - c, z - s], [u + c, z + s], 0.05, 0.03);
  }
  f.panel('ivory', circle(u, z, r * 0.32, 12), 0, 0.07, 0, [circle(u, z, r * 0.22, 12).reverse()]);
}

/** Арковиден прозорец в рамка от бял камък, по избор и с външна арка над него. */
function arched(f, u, z, w, h, { sill = true, outer = 0 } = {}) {
  window(f, u, z, w, h, { top: 'arch', frame: 'ivory', sill });
  if (outer) arcBand(f, 'ivory', u, z + h - w / 2, w / 2 + outer, w / 2 + outer + 0.16, 0, 0.1);
}

/** Двойка арковидни прозорци с колонка помежду им и общ перваз. */
function pair(f, u, z, w, h, gap = 0.34) {
  for (const k of [-1, 1]) {
    f.arch('glass', u + k * (w + gap) / 2, z, w, h, 0, 0.05);
    f.archFrame('ivory', u + k * (w + gap) / 2, z, w, h, 0.1, 0, 0.12);
  }
  f.box('ivory', u, 0.12, z - 0.18, 2 * w + gap + 0.5, 0.24, 0.16);
  const [px, py] = f.point(u, 0.12);
  place(f.parts, 'ivory', columnGeometry, px, py, z - 0.02, 0, [0.09, 0.09, h - w / 2 + 0.02]);
}

/** Кръст в кръг (на купола и на камбанарията): топка, кръст и пръстен около пресечката. */
function ringCross(P, x, y, z, s) {
  place(P, 'bronze', knob, x, y, z + 0.12 * s, 0, 0.18 * s);
  P.rod('bronze', [x, y, z + 0.2 * s], [x, y, z + 2 * s], 0.05 * s);
  P.rod('bronze', [x - 0.55 * s, y, z + 1.35 * s], [x + 0.55 * s, y, z + 1.35 * s], 0.045 * s);
  place(P, 'bronze', torus, x, y, z + 1.35 * s, 0, 0.36 * s);
}

/**
 * Медна „люспа“ над арка: тънка наклонена козирка по полуокръжност с радиус r около (u, zc),
 * издадена с out и сведена с drop в предния си ръб. Съседните люспи правят назъбената стряха.
 */
function hood(f, mat, u, zc, r, out, drop, n = 12, t = 0.07) {
  const pts = [];
  const at = (i, outer, low) => {
    const a = Math.PI * i / n, R = outer ? r + 0.1 : r;
    return [u + R * Math.cos(a), outer ? out : -0.05, zc + R * Math.sin(a) - (outer ? drop : 0) - (low ? t : 0)];
  };
  const quad = (a, b, c, d) => pts.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    quad(at(i, 0, 0), at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 0, 0));    // горната страна
    quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 1, 1), at(i, 1, 1));    // долната страна
    quad(at(i, 1, 0), at(i, 1, 1), at(i + 1, 1, 1), at(i + 1, 1, 0));    // предният ръб
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  f.parts.own(mat, g, f.matrix(0, 0, 0));
}

/** Ромбова решетка от тънки пръчки в правоъгълника u0..u1 × z0..z1 на стената f. */
function lattice(f, u0, u1, z0, z1, step = 0.32, o = 0.06, r = 0.016) {
  for (const k of [1, -1]) {
    for (let c = -(z1 - z0) - step / 2; c < u1 - u0 + z1 - z0; c += step) {
      // Права z − z0 = k·(u − u0 − c) (за k = −1 огледално), отрязана в правоъгълника.
      const pts = [];
      for (const u of [u0, u1]) {
        const z = z0 + (k > 0 ? (u - u0 - c) : (u1 - u - c));
        if (z >= z0 && z <= z1) pts.push([u, z]);
      }
      for (const z of [z0, z1]) {
        const u = k > 0 ? u0 + c + (z - z0) : u1 - c - (z - z0);
        if (u > u0 && u < u1) pts.push([u, z]);
      }
      if (pts.length >= 2 && Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) > 0.08) rodOn(f, 'granite', pts[0], pts[1], o, r);
    }
  }
}

/** Ребрест меден купол на нисък барабан с бял корниз и топка. */
function cupola(P, x, y, z, r, { drum = 0.45, rise = 0.75 * r, ribs = 12 } = {}) {
  ring(P, 'stone', x, y, z - 0.25, [[r * 0.94, 0], [r * 0.94, drum + 0.25]]);
  ring(P, 'ivory', x, y, z + drum, [[r * 0.94, 0], [r + 0.08, 0.06], [r + 0.08, 0.16], [r, 0.2]]);
  dome(P, 'copper', x, y, z + drum + 0.16, r, rise, { ribs, rib: 'rib' });
  place(P, 'copper', knob, x, y, z + drum + 0.16 + rise, 0, 0.1 * r);
}

/**
 * Аркада по окръжност: колонки на радиус rc, арки между тях и над всяка арка козирка от бял
 * камък с медна обшивка. Съседните козирки се допират над колонките и правят „люспестата“ стряха.
 * z е основата на колонките, h е височината им до петата на арките. Връща петата и радиуса.
 */
function arcade(P, x, y, { n, rc, z, h, from = 0, span = tau, ends = false, colR = 0.16, depth = 0.35, out = 0.7, drop = 0.3 }) {
  const whole = span >= tau - 1e-6, step = span / n, L = 2 * rc * Math.tan(step / 2);
  const ra = L / 2 - colR * 1.6, spring = z + h;
  for (let i = 0; i < n; i++) {
    const f = around(P, x, y, rc, from + step * (i + 0.5), L);
    spandrel(f, 'stone', L / 2, spring, 2 * (ra + 0.14), spring + ra + 0.38, -depth, depth);
    arcBand(f, 'ivory', L / 2, spring, ra, ra + 0.14, -0.02, 0.1);              // архиволтата
    arcBand(f, 'stone', L / 2, spring, ra - 0.12, ra, -depth, depth - 0.04);    // тухленият ред под нея
    arcBand(f, 'ivory', L / 2, spring, ra + 0.14, ra + 0.3, -0.02, 0.44);       // козирката
    hood(f, 'copper', L / 2, spring, ra + 0.3, out, drop);                      // медната люспа
  }
  const k0 = whole || ends ? 0 : 1, k1 = whole ? n - 1 : (ends ? n : n - 1);
  for (let i = k0; i <= k1; i++) {
    const a = from + step * i, px = x + rc * Math.cos(a), py = y + rc * Math.sin(a);
    place(P, 'ivory', columnGeometry, px, py, z, 0, [colR, colR, h - 0.2]);
    P.turned('ivory', px, py, spring - 0.2, colR * 3.4, colR * 3.4, 0.2, a);
  }
  return { spring, ra };
}

/* ---------- подиум и галерии ---------- */

function podium(P, plan) {
  const ring0 = plan?.[0] ?? [[15.9, 15.8], [-21.6, 15.5], [-22, -16.1], [15.5, -15.8], [15.6, -9.3], [17.7, -8.2],
    [18.3, -6.1], [21.1, -4.4], [23.1, -0.3], [21.6, 4], [17.9, 5.9], [17.9, 8], [15.8, 9.3], [15.9, 15.8]];
  P.prism('socle', [ring0], 0, PODIUM);
  for (const f of outline(P, ring0, 0.4)) f.box('granite', f.length / 2, 0.05, PODIUM - 0.14, f.length + 0.1, 0.3, 0.16);
  // Стълбите пред главния вход към площада.
  for (let k = 0; k < 8; k++) {
    const x0 = -22 - (8 - k) * 0.24;
    P.box('granite', (x0 - 21.7) / 2, 0, 0, -21.7 - x0, 7.4 - k * 0.1, (k + 1) * PODIUM / 8);
  }
}

/** Височината на покрива на галерията при |y|. */
const galleryRoof = (y) => GROOF - (Math.abs(y) - H) / (G.front + 0.35 - H) * (GROOF - GTOP - 0.1);

function gallery(P, s) {
  const yF = s * G.front, yC = s * G.col, L = G.east - G.west, last = COLS.length - 2;
  const f = s > 0 ? P.wall([G.east, yF], [G.west, yF]) : P.wall([G.west, yF], [G.east, yF]);
  const ux = (x) => (s > 0 ? G.east - x : x - G.west);
  // Таванът (кръстати сводове, тук равен) и покривът, наклонен към аркадата.
  P.box('course', (G.east + G.west) / 2, s * (H + G.front) / 2, GTOP - 0.8, L, G.front - H, 0.2);
  along(P, 'roof', [[s * H, GROOF], [s * (G.front + 0.35), GTOP + 0.1], [s * (G.front + 0.35), GTOP - 0.05], [s * H, GTOP - 0.05]],
    G.west, G.east + 0.2);
  // Аркадата: стената над арките, архиволти и куполче над всяко поле.
  for (let k = 0; k <= last; k++) {
    const xa = k === 0 ? G.east : COLS[k], xb = k === last ? G.west : COLS[k + 1];
    const mid = (COLS[k] + COLS[k + 1]) / 2, ra = (COLS[k] - COLS[k + 1]) / 2 - 0.3, um = ux(mid);
    spandrel(f, 'stone', um, SPRING, 2 * (ra + 0.25), GTOP - 0.75, -0.55, 0.55, Math.min(ux(xa), ux(xb)), Math.max(ux(xa), ux(xb)));
    arcBand(f, 'ivory', um, SPRING, ra, ra + 0.25, 0, 0.1);
    if (s > 0) glazing(f, um, ra);
    cupola(P, mid, s * 12.3, galleryRoof(12.3) - 0.1, 1.4, { drum: 0.05, rise: 1.1, ribs: 14 });
  }
  for (const x of COLS) {
    place(P, 'ivory', columnGeometry, x, yC, PODIUM, 0, [0.24, 0.24, SPRING - 0.3 - PODIUM]);
    P.box('ivory', x, yC, SPRING - 0.3, 0.7, 0.7, 0.3);
    f.box('stone', ux(x), 0.12, GTOP - 1.2, 0.3, 0.24, 0.45);                    // конзола под фриза
  }
  cornice(f, 0, L, GTOP, { out: 0.35 });
  // Източният край: голяма арка между ъгловата колона и пиластъра при стената.
  const d = G.front - H, ue = (y) => (s > 0 ? y - H : G.front - y), ac = ue(12.575), er = 2.0, es = SPRING - 0.2;
  const e = s > 0 ? P.wall([G.east, H], [G.east, G.front]) : P.wall([G.east, -G.front], [G.east, -H]);
  spandrel(e, 'stone', ac, es, 2 * (er + 0.22), GTOP - 0.75, -0.5, 0.5);
  arcBand(e, 'ivory', ac, es, er, er + 0.22, 0, 0.1);
  if (s > 0) glazing(e, ac, er, es);
  P.box('stone', G.east - 0.65, s * (H + 0.15), PODIUM, 1.3, 0.3, GROOF - PODIUM);          // пиластърът
  P.box('stone', G.east - 0.25, s * (H + 0.6), PODIUM, 0.5, 0.6, es - PODIUM);
  P.box('ivory', G.east - 0.25, s * (H + 0.6), es - 0.25, 0.6, 0.7, 0.25);
  cornice(e, 0, d, GTOP, { out: 0.35 });
  // Стената на храма под покрива на галерията: врата в средното поле и прозорци в другите.
  const g = s > 0 ? P.wall([G.east, H], [G.west, H]) : P.wall([G.west, -H], [G.east, -H]);
  const holes = [];
  for (let k = 0; k <= last; k++) {
    const um = ux((COLS[k] + COLS[k + 1]) / 2);
    if (k === 2) {
      g.arch('door', um, PODIUM, 1.6, 2.9, 0, 0.08);
      g.archFrame('ivory', um, PODIUM, 1.6, 2.9, 0.24, 0, 0.12);
      g.arch('mosaic', um, PODIUM + 2.1, 1.6, 0.8, 0.02, 0.07);
    } else {
      arched(g, um, 2.9, 1.0, 2.5);
    }
    holes.push([um - 1.0, um + 1.0, 0, 5.8]);
  }
  courses(g, 0, L, PODIUM + 0.6, GTOP - 0.9, { holes });
}

/** Остъклена арка на северната галерия: стъкло, напречник при петата и три вертикала. */
function glazing(f, u, ra, spring = SPRING) {
  f.panel('glass', archPoints(u, PODIUM, 2 * ra, spring - PODIUM + ra), -0.4, 0.04);
  f.box('shade', u, -0.33, spring - 0.1, 2 * ra, 0.06, 0.1);
  for (const [d, k] of [[-ra / 2, 0.86], [0, 0.98], [ra / 2, 0.86]]) {
    f.box('shade', u + d, -0.33, PODIUM, 0.06, 0.06, spring - PODIUM + ra * k);
  }
}

/** Западните ъглови тела: куб с корниз, двойни прозорци под арка и ребрест купол с фенерче. */
function cornerBlock(P, s) {
  const x0 = W, x1 = G.west, y0 = s * H, y1 = s * 15.6, top = GTOP + 0.45, cx = (x0 + x1) / 2, cy = s * 12.45;
  P.box('stone', cx, (y0 + y1) / 2, PODIUM, x1 - x0, 15.6 - H, top - 0.4 - PODIUM);
  P.box('roof', cx, (y0 + y1) / 2, top - 0.4, x1 - x0, 15.6 - H, 0.25);
  const outer = s > 0 ? P.wall([x1, y1], [x0, y1]) : P.wall([x0, y1], [x1, y1]);
  const west = s > 0 ? P.wall([x0, y1], [x0, y0]) : P.wall([x0, y0], [x0, y1]);
  for (const [f, L] of [[outer, x1 - x0], [west, 15.6 - H]]) {
    const u = L / 2;
    arcBand(f, 'ivory', u, 5.0, 1.4, 1.58, 0, 0.12);
    pair(f, u, 3.0, 0.62, 2.2);
    courses(f, 0, L, PODIUM + 0.6, top - 0.8, { holes: [archSpan(u, 5.0, 1.62)] });
    cornice(f, 0, L, top, { out: 0.35 });
    lesene(f, 0.3, PODIUM, top - 0.8);
    lesene(f, L - 0.3, PODIUM, top - 0.8);
  }
  // Купол на барабан с осем прозорчета и фенер с медна шапка.
  const dz = top - 0.3;
  ring(P, 'stone', cx, cy, dz, [[2.2, 0], [2.2, 1.0]]);
  for (let i = 0; i < 8; i++) {
    const f = around(P, cx, cy, 2.2, tau * (i + 0.5) / 8, 0.9);
    f.arch('glass', f.mid, dz + 0.18, 0.4, 0.62, 0, 0.05);
    f.archFrame('ivory', f.mid, dz + 0.18, 0.4, 0.62, 0.08, 0, 0.1);
  }
  ring(P, 'ivory', cx, cy, dz + 0.95, [[2.2, 0], [2.38, 0.08], [2.38, 0.2], [2.28, 0.24]]);
  dome(P, 'copper', cx, cy, dz + 1.15, 2.35, 1.85, { ribs: 16, rib: 'rib' });
  const lz = dz + 1.15 + 1.8;
  ring(P, 'stone', cx, cy, lz - 0.1, [[0.45, 0], [0.45, 0.62]]);
  for (let i = 0; i < 4; i++) {
    const f = around(P, cx, cy, 0.45, tau * i / 4, 0.5);
    f.arch('shade', f.mid, lz + 0.05, 0.22, 0.4, 0, 0.03);
  }
  dome(P, 'copper', cx, cy, lz + 0.5, 0.58, 0.45, { ribs: 8, rib: 'rib' });
  place(P, 'bronze', knob, cx, cy, lz + 1.0, 0, 0.09);
}

/* ---------- главното тяло ---------- */

function body(P) {
  P.box('stone', (E + W) / 2, 0, PODIUM, E - W, 2 * H, SIDE - PODIUM);
  P.box('socle', (E + W) / 2, 0, PODIUM, E - W + 0.24, 2 * H + 0.24, 0.65);
  P.box('stone', (C0 + C1) / 2, 0, SIDE - 0.1, C1 - C0, 2 * H, FLANK - SIDE + 0.1);
  P.box('roof', (C0 + C1) / 2, 0, FLANK - 0.05, C1 - C0, 2 * H, 0.08);
  // Двускатните покриви на рамената с фалцове.
  const profile = [[-H - 0.4, SIDE - 0.1], [0, RIDGE], [H + 0.4, SIDE - 0.1]];
  P.gableRoof('roof', (C1 + E) / 2, 0, SIDE - 0.1, E - C1 + 0.2, 2 * H + 0.8, RIDGE - SIDE + 0.1);
  P.gableRoof('roof', (W + C0) / 2, 0, SIDE - 0.1, C0 - W + 0.2, 2 * H + 0.8, RIDGE - SIDE + 0.1);
  seams(P, profile, C1, E, 0.95);
  seams(P, profile, TW.x1, C0, 0.95);
  // Ламаринената пола около барабана и куполите по ъглите на средната част.
  ring(P, 'roof', DC[0], DC[1], FLANK - 0.05, [[9.45, 0], [9.45, 0.06], [8.3, 1.0]]);
  for (let i = 0; i < 36; i++) {
    const c = Math.cos(tau * i / 36), s = Math.sin(tau * i / 36);
    P.rod('edge', [DC[0] + c * 9.47, DC[1] + s * 9.47, FLANK + 0.03], [DC[0] + c * 8.32, DC[1] + s * 8.32, FLANK + 0.97], 0.035);
  }
  for (const x of [C0 + 1.7, C1 - 1.7]) {
    for (const s of [1, -1]) {
      P.box('stone', x, s * (H - 1.8), FLANK - 0.3, 2.9, 2.9, 0.75);
      cupola(P, x, s * (H - 1.8), FLANK + 0.45, 1.6, { drum: 0.35, rise: 1.3, ribs: 16 });
    }
  }
  for (const s of [1, -1]) longSide(P, s);
  // Челата на средната част над покривите на рамената.
  for (const [x, dir] of [[C1, 1], [C0, -1]]) {
    const f = dir > 0 ? P.wall([x, -H], [x, H]) : P.wall([x, H], [x, -H]);
    cornice(f, 0, 2 * H, FLANK, { out: 0.4 });
  }
}

/** Северната или южната страна на главното тяло над галерията и откритото източно рамо. */
function longSide(P, s) {
  const f = s > 0 ? P.wall([E, H], [W, H]) : P.wall([W, -H], [E, -H]);
  const L = E - W, ux = (x) => (s > 0 ? E - x : x - W);
  const range = (a, b) => [Math.min(ux(a), ux(b)), Math.max(ux(a), ux(b))];
  const [e0, e1] = range(E, C1), [w0, w1] = range(C0, W);
  // Рамената: кръгли прозорци, лентова зидария и корниз; източното има и вход с два прозореца.
  const ud = ux(DOOR), uw = ux(-12.3), eye = 12.4;
  oculus(f, ud, eye, 0.78);
  oculus(f, uw, eye, 0.78);
  f.arch('door', ud, PODIUM, 1.1, 2.75, 0, 0.06);
  f.archFrame('ivory', ud, PODIUM, 1.1, 2.75, 0.16, 0, 0.12);
  for (const k of [-1, 1]) f.box('ivory', ud + k * 0.86, 0.09, PODIUM, 0.32, 0.18, 3.1);
  f.box('ivory', ud, 0.17, PODIUM + 3.1, 2.3, 0.34, 0.32);
  for (const k of [-1, 1]) arched(f, ud + k * 0.62, PODIUM + 3.9, 0.8, 2.6, { sill: k < 0 });
  f.box('ivory', ud, 0.16, PODIUM + 3.7, 2.0, 0.32, 0.14);
  const [g0, g1] = range(E, G.east);
  courses(f, g0, g1, PODIUM + 0.6, SIDE - 0.8, { holes: [
    [ud - 1.25, ud + 1.25, 0, PODIUM + 3.5], [ud - 1.1, ud + 1.1, PODIUM + 3.5, PODIUM + 6.8], [ud - 1.05, ud + 1.05, eye - 1.05, eye + 1.05]] });
  courses(f, w0, w1, GROOF, SIDE - 0.8, { holes: [[uw - 1.05, uw + 1.05, eye - 1.05, eye + 1.05]] });
  cornice(f, e0, e1, SIDE);
  cornice(f, w0, w1, SIDE);
  lesene(f, s > 0 ? 0.35 : L - 0.35, PODIUM, SIDE - 0.8, 0.7);
  lesene(f, s > 0 ? L - 0.35 : 0.35, GTOP + 0.45, SIDE - 0.8, 0.7);
  // Средната част е издадена с 0,3 м: голяма арка с каменни клинци и четири прозореца с колонки.
  const uc = ux(DC[0]), { spring, r: R, band } = ARCH, [c0, c1] = range(C1, C0), out = 0.3;
  spandrel(f, 'stone', uc, spring, 2 * (R + band), FLANK - 0.78, 0, out, c0, c1);
  for (const [a, b] of [[c0, uc - R - band], [uc + R + band, c1]]) {
    f.box('stone', (a + b) / 2, out / 2, GROOF - 0.2, b - a, out, spring - GROOF + 0.2);
  }
  arcBand(f, 'granite', uc, spring, R, R + band, 0, out + 0.08, 0, Math.PI, 24);
  arcBand(f, 'course', uc, spring, R + band, R + band + 0.1, 0, out + 0.04, 0, Math.PI, 24);
  for (let i = 0; i <= 30; i++) {
    const a = Math.PI * i / 30, c = Math.cos(a), sn = Math.sin(a);
    rodOn(f, 'course', [uc + R * c, spring + R * sn], [uc + (R + band) * c, spring + (R + band) * sn], out + 0.09, 0.02);
  }
  for (const d of [-1.95, -0.65, 0.65, 1.95]) {
    f.arch('glass', uc + d, 10.5, 1.0, 2.9, 0, 0.05);
    f.archFrame('ivory', uc + d, 10.5, 1.0, 2.9, 0.09, 0, 0.12);
  }
  f.box('ivory', uc, 0.14, 10.25, 5.6, 0.28, 0.2);
  for (const d of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const [px, py] = f.point(uc + d, 0.16);
    place(P, 'ivory', columnGeometry, px, py, 10.45, 0, [0.11, 0.11, 2.4]);
  }
  courses(f, uc - R, uc + R, GROOF, spring + R - 0.2, {
    clip: archSpan(uc, spring, R - 0.05), holes: [[uc - 2.75, uc + 2.75, 10.0, 13.7]] });
  courses(f, c0, c1, GROOF, FLANK - 0.8, { o: out, holes: [archSpan(uc, spring, R + band + 0.1)] });
  cornice(f, c0, c1, FLANK, { o: out, out: 0.45 });
}

/** Фронтонът на рамо: бял корниз по наклона и зъбчат фриз под него. skip = [u0, u1] е кулата. */
function pediment(f, L, skip = null) {
  f.gable('stone', L / 2, SIDE, L, RIDGE - SIDE, 0, 0.12);
  const apex = [L / 2, RIDGE + 0.12];
  for (const [k, a] of [[0, [-0.35, SIDE - 0.05]], [1, [L + 0.35, SIDE - 0.05]]]) {
    const dzdu = (apex[1] - a[1]) / (apex[0] - a[0]), line = (u) => a[1] + (u - a[0]) * dzdu;
    const ub = skip ? skip[k] : apex[0], b = [ub, line(ub)];
    f.panel('ivory', [a, b, [b[0], b[1] + 0.32], [a[0], a[1] + 0.32]], 0, 0.45);
    const n = Math.max(2, Math.round(Math.abs(b[0] - a[0]) / 0.42));
    for (let i = 0; i < n; i++) {
      const u = a[0] + (b[0] - a[0]) * (i + 0.5) / n;
      f.panel('course', [[u - 0.17, line(u - 0.17) - 0.28], [u + 0.17, line(u + 0.17) - 0.28], [u, line(u) - 0.02]], 0.12, 0.05);
    }
  }
}

function eastEnd(P) {
  const f = P.wall([E, -H], [E, H]);
  pediment(f, 2 * H);
  cornice(f, 0, 2 * H, SIDE);
  courses(f, 0, 2 * H, PODIUM + 0.6, SIDE - 0.8);
  for (const u of [0.35, 2 * H - 0.35]) lesene(f, u, PODIUM, SIDE - 0.8, 0.7);
  // Тесните крила отстрани на апсидата: кръгъл прозорец към изток, корниз и куполче.
  const xw = 17.8, top = 12.6;
  for (const s of [1, -1]) {
    const cy = s * 7.15;
    P.box('stone', (E + xw) / 2, cy, PODIUM, xw - E + 0.02, 2.1, top - 0.4 - PODIUM);
    const face = s > 0 ? P.wall([xw, 6.1], [xw, 8.2]) : P.wall([xw, -8.2], [xw, -6.1]);
    const side = s > 0 ? P.wall([xw, 8.2], [E, 8.2]) : P.wall([E, -8.2], [xw, -8.2]);
    oculus(face, 1.05, 10.6, 0.62, 0.2);
    arched(face, 1.05, 4.0, 0.7, 2.2);
    courses(face, 0, 2.1, PODIUM + 0.6, top - 0.8, { holes: [[0.15, 1.95, 9.7, 11.5], [0.45, 1.65, 3.7, 6.6]] });
    cornice(face, 0, 2.1, top, { out: 0.35 });
    courses(side, 0, xw - E, PODIUM + 0.6, top - 0.8);
    cornice(side, 0, xw - E, top, { out: 0.35 });
    cupola(P, 16.95, cy, top - 0.2, 1.05, { drum: 0.35, rise: 0.8 });
  }
}

/** Апсидата: седем стени с прозорци в двойни арки, зъбчат фриз и медна полуконична стряха. */
function apse(P) {
  const [ax, ay] = AC, n = 7, top = 7.8;
  const v = Array.from({ length: n + 1 }, (_, k) => {
    const t = -Math.PI / 2 + Math.PI * k / n;
    return [ax + AR * Math.cos(t), ay + AR * Math.sin(t)];
  });
  P.prism('stone', [[...v, [E + 0.1, AR], [E + 0.1, -AR]]], PODIUM, top - 0.4 - PODIUM);
  for (let k = 0; k < n; k++) {
    const f = P.wall(v[k], v[k + 1]), L = f.length, m = L / 2;
    f.box('socle', m, 0.08, PODIUM, L + 0.12, 0.16, 0.6);
    f.box('ivory', m, 0.07, 2.95, L, 0.14, 0.1);
    lesene(f, 0.2, PODIUM, top - 0.8, 0.4);
    if (k > 0 && k < n - 1) {
      arched(f, m, 3.2, 0.95, 2.6, { outer: 0.32 });
      courses(f, 0, L, 2.1, top - 0.8, { holes: [archSpan(m, 5.33, 0.98)] });
    } else {
      courses(f, 0, L, 2.1, top - 0.8);
    }
    cornice(f, 0, L, top, { out: 0.35 });
  }
  const cone = [[AR + 0.4, 0], [AR + 0.4, 0.08], [4.05, 2.4], [3.9, 2.45]];
  ring(P, 'copper', ax, ay, top - 0.05, cone, -Math.PI / 2, Math.PI);
  along(P, 'copper', [...cone.map(([r, z]) => [-r, top - 0.05 + z]).reverse(), ...cone.map(([r, z]) => [r, top - 0.05 + z])], E, ax);
  for (let i = 1; i < 12; i++) {
    const a = -Math.PI / 2 + Math.PI * i / 12, c = Math.cos(a), s = Math.sin(a);
    P.rod('rib', [ax + c * (AR + 0.42), ay + s * (AR + 0.42), top + 0.1], [ax + c * 4.0, ay + s * 4.0, top + 2.45], 0.035);
  }
}

/** Полубарабанът над апсидата: пет арки на колонки, козирки и меден полукупол. */
function halfDrum(P) {
  const [x, y] = HC, from = -Math.PI / 2, span = Math.PI, z = 11.1;
  ring(P, 'stone', x, y, 10.0, [[4.0, 0], [4.0, 0.9]], from, span);
  ring(P, 'ivory', x, y, 10.9, [[4.0, 0], [4.2, 0.06], [4.2, 0.18], [3.55, 0.2]], from, span);
  ring(P, 'stone', x, y, z, [[3.55, 0], [3.55, 3.1]], from, span);
  P.box('stone', E + 0.25, 0, 10.0, 0.62, 8.0, 5.7);
  for (let i = 0; i < 5; i++) {
    const f = around(P, x, y, 3.55, from + span * (i + 0.5) / 5, 1.4);
    arched(f, f.mid, z + 0.2, 0.92, 1.85, { sill: false });
  }
  const { spring, ra } = arcade(P, x, y, { n: 5, rc: 3.9, z, h: 1.75, from, span, ends: true, colR: 0.14, depth: 0.3, out: 0.6, drop: 0.25 });
  dome(P, 'copper', x, y, spring + ra * 0.85, 4.05, 1.6, { from, span, ribs: 18, rib: 'rib' });
}

/* ---------- барабанът и куполът ---------- */

function mainDrum(P) {
  const [x, y] = DC, n = 20, rw = 7.75, rc = 8.1;
  ring(P, 'stone', x, y, FLANK + 0.6, [[8.3, 0], [8.3, DRUM - FLANK - 0.95]]);       // цокълът на барабана
  ring(P, 'course', x, y, FLANK + 1.35, [[8.31, 0], [8.31, 0.07]]);
  ring(P, 'ivory', x, y, DRUM - 0.4, [[8.3, 0], [8.55, 0.08], [8.55, 0.3], [8.3, 0.4], [7.75, 0.4]]);
  ring(P, 'stone', x, y, DRUM, [[rw, 0], [rw, 3.9]]);
  for (let i = 0; i < n; i++) {
    const f = around(P, x, y, rw, tau * (i + 0.5) / n, 1.7);
    f.arch('shade', f.mid, DRUM + 0.12, 1.3, 2.25, -0.02, 0.04);
    arched(f, f.mid, DRUM + 0.25, 1.05, 2.0, { sill: false });
    lattice(f, f.mid - 0.52, f.mid + 0.52, DRUM + 0.25, DRUM + 1.72);
  }
  const { spring, ra } = arcade(P, x, y, { n, rc, z: DRUM, h: 2.2, out: 1.0, drop: 0.45 });
  const base = spring + ra * 0.9, rise = DOME_TOP - base;
  dome(P, 'copper', x, y, base, 8.0, rise, { ribs: 40, rib: 'rib' });
  // Хоризонталните пояси на обшивката (с ребрата правят мрежата от ромбоиди).
  for (const k of [0.3, 0.55, 0.78]) {
    const i = DOME.findIndex(([, b]) => b >= k), [a0, b0] = DOME[i - 1], [a1, b1] = DOME[i];
    const r = 8.0 * (a0 + (a1 - a0) * (k - b0) / (b1 - b0)) + 0.03;
    ring(P, 'rib', x, y, base + k * rise - 0.04, [[r, 0], [r + 0.05, 0.04], [r, 0.08]]);
  }
  // Капандурите: кръгли отвори с медни качулки в долната част на купола.
  for (let i = 0; i < 8; i++) {
    const f = around(P, x, y, 7.25, tau * (i + 0.25) / 8, 1.2);
    f.sphere('copper', f.mid, 0.05, base + 0.45 * rise, 0.5, 0.55, 0.48);
    f.panel('shade', circle(f.mid, base + 0.45 * rise, 0.24, 12), 0.57, 0.05);
  }
  ring(P, 'copper', x, y, DOME_TOP - 0.12, [[0.95, 0], [0.95, 0.22], [0.7, 0.32], [0.6, 0.55], [0.72, 0.62], [0.01, 0.7]]);
  ringCross(P, x, y, DOME_TOP + 0.55, 1.0);
}

/* ---------- западът: фасада, кула и портал ---------- */

function westFront(P) {
  const f = P.wall([W, H], [W, -H]), L = 2 * H;
  const t0 = H - TW.h, t1 = H + TW.h;                  // кулата пред фасадата
  pediment(f, L, [t0, t1]);
  cornice(f, 0, t0, SIDE);
  cornice(f, t1, L, SIDE);
  const holes = [];
  for (const u of [2.9, L - 2.9]) {
    arched(f, u, 3.4, 1.5, 3.9, { outer: 0.45 });
    holes.push([u - 1.6, u + 1.6, 3.0, 8.2]);
  }
  for (const [a, b] of [[0.7, t0], [t1, L - 0.7]]) f.box('ivory', (a + b) / 2, 0.08, 3.12, b - a, 0.16, 0.14);
  courses(f, 0, t0, 2.1, SIDE - 0.8, { holes });
  courses(f, t1, L, 2.1, SIDE - 0.8, { holes });
  for (const u of [0.35, L - 0.35]) lesene(f, u, PODIUM, SIDE - 0.8, 0.7);
}

function tower(P) {
  const { x0, x1, h } = TW, cx = (x0 + x1) / 2, w = x1 - x0;
  P.box('stone', cx, 0, PODIUM, w, 2 * h, TOWER - 0.4 - PODIUM);
  const faces = [
    ['w', P.wall([x0, h], [x0, -h]), 2 * h],
    ['n', P.wall([x1, h], [x0, h]), w],
    ['s', P.wall([x0, -h], [x1, -h]), w],
    ['e', P.wall([x1, -h], [x1, h]), 2 * h],
  ];
  for (const [side, f, L] of faces) {
    const m = L / 2, low = side === 'w' ? PODIUM : SIDE;
    pair(f, m, 19.75, 0.6, 1.3);
    const holes = [[m - 1.05, m + 1.05, 19.4, 21.3]];
    if (side !== 'e') {
      pair(f, m, 17.0, 0.72, 1.9);
      holes.push([m - 1.2, m + 1.2, 16.6, 19.1]);
    }
    if (side === 'w') holes.push(archSpan(m, PODIUM + 4.5, 3.0), [m - 1.1, m + 1.1, 8.0, 10.2]);
    courses(f, 0, L, side === 'w' ? 2.1 : SIDE + 0.2, TOWER - 0.8, { holes });
    cornice(f, 0, L, TOWER, { out: 0.45 });
    f.box('ivory', m, 0.08, 19.3, L, 0.16, 0.14);                               // пояс между етажите
    // Ъгловите пиластри стъпват навътре над фронтона.
    for (const u of [0.3, L - 0.3]) {
      lesene(f, u, low, 18.9, 0.6, 0, 0.26);
      lesene(f, u, 18.9, TOWER - 0.8, 0.45, 0, 0.12);
    }
  }
  // Главният портал: дълбока арка на колони с пиедестали, мозайка над вратата и ниша над арката.
  const f = faces[0][1], m = h, r = 2.1, sp = PODIUM + 4.5;
  f.panel('shade', archPoints(m, PODIUM, 2 * r, sp + r - PODIUM), 0, 0.03);
  f.box('door', m, 0.05, PODIUM, 2.3, 0.05, 3.6);
  for (const k of [-1, 1]) f.box('bronze', m + k * 0.5, 0.09, PODIUM + 0.2, 0.07, 0.03, 3.1);
  f.arch('mosaic', m, PODIUM + 3.7, 2.3, 1.15, 0.03, 0.03);
  arcBand(f, 'ivory', m, sp, r, r + 0.35, 0, 0.32);
  arcBand(f, 'stone', m, sp, r + 0.35, r + 0.55, 0, 0.16);
  for (const k of [-1, 1]) {
    const [px, py] = f.point(m + k * (r + 0.2), 0.3);
    P.box('ivory', px, py, PODIUM, 0.56, 0.56, 1.2);
    place(P, 'ivory', columnGeometry, px, py, PODIUM + 1.2, 0, [0.17, 0.17, sp - 0.3 - PODIUM - 1.2]);
    P.box('ivory', px, py, sp - 0.3, 0.58, 0.58, 0.3);
  }
  f.arch('mosaic', m, sp + r + 0.8, 1.5, 0.75, 0.03, 0.04);
  arcBand(f, 'ivory', m, sp + r + 0.8, 0.75, 0.95, 0, 0.14);
  f.box('ivory', m, 0.1, sp + r + 0.7, 2.1, 0.2, 0.1);
  belfry(P, cx, 0);
}

/** Кръглата белведере: осем арки на колонки с козирки, тъмна вътрешност и ребрест купол. */
function belfry(P, x, y) {
  const z = TOWER + 0.35, rc = 2.3;
  ring(P, 'stone', x, y, TOWER - 0.1, [[2.55, 0], [2.55, 0.45]]);
  ring(P, 'ivory', x, y, z, [[2.55, 0], [2.65, 0.08], [2.65, 0.2], [2.5, 0.25]]);
  ring(P, 'dark', x, y, z, [[0.01, 0], [1.75, 0], [1.75, 2.6], [0.01, 2.6]]);
  for (let i = 0; i < 8; i++) {
    const f = around(P, x, y, rc, tau * (i + 0.5) / 8, 2 * rc * Math.tan(Math.PI / 8));
    f.box('stone', f.mid, -0.15, z + 0.2, f.length, 0.3, 0.75);                  // парапетът
    f.box('ivory', f.mid, -0.13, z + 0.95, f.length, 0.36, 0.08);
  }
  const { spring, ra } = arcade(P, x, y, { n: 8, rc, z: z + 0.25, h: 1.95, colR: 0.13, depth: 0.3, out: 0.55, drop: 0.25 });
  const base = spring + ra * 0.8;
  dome(P, 'copper', x, y, base, 2.55, 1.85, { ribs: 16, rib: 'rib' });
  ring(P, 'copper', x, y, base + 1.8, [[0.35, 0], [0.35, 0.12], [0.22, 0.2], [0.01, 0.24]]);
  ringCross(P, x, y, base + 1.95, 0.68);
}

function draw(P, plan) {
  podium(P, plan);
  for (const s of [1, -1]) {
    gallery(P, s);
    cornerBlock(P, s);
  }
  body(P);
  eastEnd(P);
  apse(P);
  halfDrum(P);
  mainDrum(P);
  westFront(P);
  tower(P);
}

/**
 * Моделът е начертан спрямо началото в атласа (ANCHOR). Слоят с храмовете го строи от центроида
 * в hramove.json (temple.js), затова тялото се измества с разликата между двете начала.
 */
export function build(footprint = { at: ANCHOR }, project = metresFrom(footprint.at)) {
  const P = new Parts(palette);
  draw(P, localPlan({ at: ANCHOR, rings: footprint.rings ?? null }, AXIS));
  const shell = P.build({ indexed: true });
  shell.rotation.z = AXIS * Math.PI / 180;
  const [ox, oy] = project(footprint.at), [ax, ay] = project(ANCHOR);
  shell.position.set(ax - ox, ay - oy, 0);
  const model = new THREE.Group();
  model.add(shell);
  model.userData.height = CROSS_TOP;
  return model;
}
