// Партийният дом: пластиката (коринтски капители, колони, балюстри, „кочаните“ по ъглите на
// кулата, гербът над портика и знамето), портикът към Ларгото и кулата. Всичко е в оста на
// сградата от party-house.js: +x към Ларгото (запад), +y на юг, +z нагоре, метри от footprint.at.
//
// Мерките са от далечната фронтална снимка (Commons, категория „Party House (Sofia)“), мащабирана
// по стъпката на колоните: шест колони през 4,42 м по 25,4 м на портика от кадастъра. Цокълът е
// 9 м, капителите на колоните свършват на 25,7 м, корнизът на портика на 30,2 м. Кулата е 15,8 м
// в план (±1 м) с корниз на 41,4 м; над 45 м мерките са ±1,5 м, а шпилът и пилонът за знамето
// са по една снимка (±2 м).
import * as THREE from 'three';
import { inscription, lathe, window } from './kit.js?v=6785295';

const tau = Math.PI * 2;
const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 10, 7);
const bead = new THREE.SphereGeometry(1, 6, 4);

// Височини, общи за крилата, портика и кулата.
export const BASE = 9; // горен ръб на гранитния цокъл
export const EAVE = 23.6; // горен ръб на главния корниз на крилата
export const ATTIC = 27.7; // горен ръб на атиката
export const CY = -12.9; // оста на портика и кулата
export const PORTICO_WALL = 38.2; // стената зад колоните; цокълът стига до 40,5

const Y0 = -25.6, Y1 = -0.2; // северният и южният край на портика
const PX = 40.5; // лице на цокъла на портика
const COL_X = 39.4, COL_R = 0.82, STEP = 4.42;
const CAP = 23.75, CAP_TOP = 25.7, CORNICE = 28.5, TOP = 30.2, STAGE = 34.25;
const TX = 26.6, T = 7.9; // център и половин страна на кулата

const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const boxM = (x, y, z, w, d, h) => M(x, y, z + h / 2).multiply(S(w, d, h));
/** Матрица на детайл около оста: завъртян на ъгъл a, на разстояние r, наклонен навън с tilt. */
const radial = (a, r, z, tilt, s) => new THREE.Matrix4().makeRotationZ(a).multiply(M(r, 0, z))
  .multiply(new THREE.Matrix4().makeRotationY(tilt)).multiply(S(...s));

/** Сглобява части [геометрия, матрица] в една геометрия: еднакъв орнамент за много места. */
function merge(pieces) {
  const placed = pieces.map(([g, m]) => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m));
  const count = placed.reduce((n, g) => n + g.attributes.position.array.length, 0);
  const position = new Float32Array(count), normal = new Float32Array(count);
  let k = 0;
  for (const g of placed) {
    position.set(g.attributes.position.array, k);
    normal.set(g.attributes.normal.array, k);
    k += g.attributes.position.array.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  return out;
}

/** Осмоъгълно тяло на въртене с плоски стени: върховете са на 0°, 45°, …, т.е. ъгъл напред. */
function facet(profile) {
  const g = lathe(profile, 8).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

// Коринтски капител на колона, за долен радиус 1 и височина 2,4: шийка, камбана, два реда
// акантови листа с подвити върхове, волути под ъглите на абака, розетки и вдлъбнат абак.
const volute = new THREE.TorusGeometry(0.17, 0.055, 5, 14, 1.7 * Math.PI).rotateY(Math.PI / 2);
const abacus = (() => {
  const s = 1.12, c = 0.13, sag = 0.14, pts = [];
  for (let i = 0; i < 4; i++) {
    const turn = (x, y) => {
      const a = i * Math.PI / 2;
      return new THREE.Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    };
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, y = -s + c + (2 * s - 2 * c) * t;
      pts.push(turn(s - sag * Math.sin(Math.PI * t), y));
    }
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.32, bevelEnabled: false });
})();
// Акантов лист: плоско пано с назъбен контур, 1 × 1 и дебелина 0,05, лицето е към +y.
const acanthus = (() => {
  const pts = [[-0.5, 0], [0.5, 0], [0.48, 0.25], [0.36, 0.3], [0.44, 0.48], [0.3, 0.55], [0.32, 0.72], [0.16, 0.78],
    [0.12, 0.92], [0, 1], [-0.12, 0.92], [-0.16, 0.78], [-0.32, 0.72], [-0.3, 0.55], [-0.44, 0.48], [-0.36, 0.3],
    [-0.48, 0.25]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2);
})();
/** Лист с подвит напред връх и средна жилка: долен ръб в (0, 0, 0), лице към +y. */
const leaf = (m, w, h) => [[acanthus, m.clone().multiply(S(w, 1, h))],
  [acanthus, m.clone().multiply(M(0, 0.02, 0.82 * h)).multiply(new THREE.Matrix4().makeRotationX(-0.75)).multiply(S(0.5 * w, 1, 0.3 * h))],
  [cube, m.clone().multiply(M(0, -0.005, 0.42 * h)).multiply(S(0.03, 0.025, 0.76 * h))]];
const outward = (a, r, z) => new THREE.Matrix4().makeRotationZ(a).multiply(M(r, 0, z))
  .multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
const corinthian = (() => {
  const p = [[new THREE.TorusGeometry(0.9, 0.07, 6, 28), M(0, 0, 0.07)],
    [lathe([[0.86, 0], [0.86, 0.14], [0.9, 0.7], [0.98, 1.5], [1.05, 1.98], [1, 2.06]], 28), M(0, 0, 0)],
    [abacus, M(0, 0, 2.06)]];
  for (let k = 0; k < 8; k++) {
    const a = k * tau / 8, b = a + tau / 16;
    p.push(...leaf(outward(a, 0.93, 0.1), 0.66, 0.95), ...leaf(outward(b, 0.99, 0.72), 0.62, 0.95));
  }
  for (let k = 0; k < 4; k++) {
    const a = tau / 8 + k * tau / 4, face = k * tau / 4;
    p.push([ball, radial(a, 1.06, 1.74, 0.5, [0.06, 0.1, 0.34])], [volute, radial(a, 1.38, 1.9, 0, [1, 1, 1])],
      [bead, radial(a, 1.4, 1.9, 0, [0.06, 0.06, 0.06])], [ball, radial(face, 1.08, 2.22, 0, [0.09, 0.15, 0.13])],
      [volute, radial(face + 0.2, 1.02, 1.88, 0, [0.6, 0.6, 0.6])], [volute, radial(face - 0.2, 1.02, 1.88, 0, [0.6, 0.6, 0.6])]);
  }
  return merge(p);
})();

// Капител на пиластър с ширина 1 и височина 1,17: същите части в равнината на стената
// (x по стената, y навън).
// Листата са плоски пана с подвит напред връх; волутите са на ъглите под абака.
export const flatCapital = (() => {
  const curl = new THREE.TorusGeometry(1, 0.3, 4, 10, 1.75 * Math.PI).rotateX(Math.PI / 2);
  const p = [[cube, boxM(0, 0, 0, 1.02, 0.1, 0.06)], [cube, boxM(0, 0, 0.06, 0.86, 0.06, 0.6)],
    [cube, boxM(0, 0, 0.66, 0.96, 0.06, 0.36)], [cube, boxM(0, 0.02, 1.02, 1.18, 0.2, 0.15)],
    [bead, M(0, 0.13, 1.09).multiply(S(0.08, 0.05, 0.07))]];
  for (const x of [-0.31, 0, 0.31]) p.push(...leaf(M(x, 0.09, 0.06), 0.36, 0.5));
  for (const x of [-0.16, 0.16]) p.push(...leaf(M(x, 0.05, 0.38), 0.34, 0.48));
  for (const s of [-1, 1]) {
    p.push(...leaf(M(s * 0.44, 0.05, 0.4), 0.18, 0.42), [curl, M(s * 0.42, 0.1, 0.93).multiply(S(0.11, 0.12, 0.11))],
      [bead, M(s * 0.3, 0.07, 0.82).multiply(new THREE.Matrix4().makeRotationY(s * 0.7)).multiply(S(0.035, 0.04, 0.17))],
      [curl, M(s * 0.11, 0.07, 0.95).multiply(S(0.06, 0.08, 0.06))]);
  }
  return merge(p);
})();

// Колоните са гладки, с ентазис и атическа база.
const shaft = lathe([[1, 0], [1, 0.02], [0.995, 0.3], [0.975, 0.55], [0.94, 0.78], [0.9, 0.93], [0.87, 0.97],
  [0.92, 0.985], [0.92, 1]], 28);
const attic = lathe([[1.22, 0], [1.25, 0.07], [1.22, 0.16], [1.1, 0.2], [1.05, 0.27], [1.1, 0.31], [1.12, 0.35],
  [1.08, 0.41], [1.03, 0.45], [1, 0.5]], 28);
export const baluster = lathe([[0.001, 0], [0.5, 0], [0.5, 0.08], [0.32, 0.12], [0.36, 0.2], [0.55, 0.4],
  [0.5, 0.55], [0.28, 0.7], [0.26, 0.78], [0.36, 0.84], [0.4, 0.9], [0.48, 0.92], [0.48, 1], [0.001, 1]], 10);

// Декоративният завършек по ъглите на кулата: цокъл, тяло с листа като обвивка на кочан и връх
// с редове зърна; общо 3 м.
const cob = (() => {
  const p = [[cube, boxM(0, 0, 0, 1.7, 1.7, 0.5)], [cube, boxM(0, 0, 0.5, 1.88, 1.88, 0.12)],
    [cube, boxM(0, 0, 0.62, 1.55, 1.55, 0.2)],
    [facet([[0.62, 0], [0.7, 0.15], [0.72, 0.55], [0.64, 0.95], [0.48, 1.12], [0.38, 1.2]]), M(0, 0, 0.82)],
    [lathe([[0.48, 0], [0.52, 0.18], [0.48, 0.4], [0.38, 0.62], [0.22, 0.8], [0.08, 0.9], [0.001, 0.93]], 12), M(0, 0, 2)],
    [ball, M(0, 0, 2.95).multiply(S(0.12, 0.12, 0.12))]];
  for (let k = 0; k < 8; k++) p.push([ball, radial(k * tau / 8 + tau / 16, 0.68, 1.45, -0.18, [0.07, 0.24, 0.6])]);
  for (let i = 0; i < 4; i++) {
    const z = 2.12 + i * 0.16, r = [0.52, 0.5, 0.45, 0.38][i];
    for (let k = 0; k < 10; k++) p.push([bead, radial(k * tau / 10 + i * 0.3, r, z, 0, [0.07, 0.07, 0.07])]);
  }
  return merge(p);
})();

/** Прозорец с кръст от разделители. */
export function pane(f, u, z, w, h, opts = {}) {
  window(f, u, z, w, h, opts);
  const o = (opts.o ?? 0) + 0.09;
  f.box('trim', u, o, z, 0.07, 0.05, opts.top === 'arch' ? h - w / 2 : h);
  f.box('trim', u, o, z + h * 0.66, w, 0.05, 0.07);
}

/** Прозорец със ситни каси: cols × rows стъкла. */
function grid(f, u, z, w, h, cols, rows, o) {
  window(f, u, z, w, h, { top: 'cornice', o });
  for (let i = 1; i < cols; i++) f.box('trim', u - w / 2 + (w * i) / cols, o + 0.08, z, 0.05, 0.04, h);
  for (let j = 1; j < rows; j++) f.box('trim', u, o + 0.08, z + (h * j) / rows, w, 0.04, 0.05);
}

/** Балюстрада по стената от u0 до u1 с височина h. */
export function balustrade(f, u0, u1, z, h, o, depth = 0.32) {
  const m = (u0 + u1) / 2, L = u1 - u0, n = Math.max(2, Math.round(L / 0.3));
  f.box('trim', m, o, z, L, depth, 0.15);
  f.box('trim', m, o, z + h - 0.16, L + 0.06, depth + 0.06, 0.16);
  for (let i = 0; i < n; i++) f.shape('trim', baluster, u0 + (L * (i + 0.5)) / n, o, z + 0.15, [0.2, 0.2, h - 0.31]);
}

/** Камъни на арка: клинове от r0 до r1 около (u, spring), ключовият камък е по-голям. */
export function voussoirs(f, mat, u, spring, r0, r1, o, depth, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1 - i / n) - 0.012, b = Math.PI * (1 - (i + 1) / n) + 0.012;
    const key = i === (n - 1) / 2, r = key ? r1 + 0.25 : r1 - (i % 2) * 0.22;
    f.panel(mat, [[u + r0 * Math.cos(a), spring + r0 * Math.sin(a)], [u + r0 * Math.cos(b), spring + r0 * Math.sin(b)],
      [u + r * Math.cos(b), spring + r * Math.sin(b)], [u + r * Math.cos(a), spring + r * Math.sin(a)]],
    o, depth + (key ? 0.08 : (i % 2) * 0.05));
  }
}

/** Стъпала пред стената: n стъпала с височина rise и стъпка tread, широки w. */
export function steps(f, u, w, n, rise, tread, o) {
  for (let i = 0; i < n; i++) f.box('granite', u, o + ((n - i) * tread) / 2, i * rise, w - i * 0.1, (n - i) * tread, rise);
}

/**
 * Грапав рустик или гладка зидария: редове блокове от u0 до u1 без отворите [{u, w, z0, z1}].
 * Отвор с арка има и spring, r: над петата блоковете обикалят камъните на арката.
 */
export function masonry(f, u0, u1, z0, z1, holes, { course = 0.6, block = 1.4, o = 0.3, out = 0.05, mat = 'granite', joint = true } = {}) {
  const rows = Math.max(1, Math.round((z1 - z0) / course)), ch = (z1 - z0) / rows;
  if (joint) f.box('joint', (u0 + u1) / 2, o - 0.005, z0, u1 - u0 + 0.6, 0.02, z1 - z0);
  for (let r = 0; r < rows; r++) {
    const za = z0 + r * ch, zb = za + ch;
    let spans = [[u0, u1]];
    for (const h of holes) {
      if (h.z1 <= za || h.z0 >= zb) continue;
      // Над петата на арка отворът се стеснява по окръжността на камъните.
      const half = h.spring !== undefined && zb > h.spring
        ? Math.sqrt(Math.max(0, h.r * h.r - Math.max(0, za - h.spring) ** 2)) : h.w / 2;
      if (half <= 0) continue;
      const a = h.u - half, b = h.u + half;
      spans = spans.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y - x > 0.12)));
    }
    for (const [s, e] of spans) {
      const n = Math.max(1, Math.round((e - s) / block)), bw = (e - s) / n;
      const cuts = [s];
      for (let x = s + (r % 2 && n > 1 ? bw / 2 : bw); x < e - 0.25; x += bw) cuts.push(x);
      cuts.push(e);
      for (let k = 0; k < cuts.length - 1; k++) {
        const a = cuts[k] + 0.025, b = cuts[k + 1] - 0.025;
        const d = out * (0.75 + 0.5 * Math.abs(Math.sin(r * 12.9898 + k * 78.233 + s)));
        f.box(mat, (a + b) / 2, o + d / 2, za + 0.025, b - a, d, ch - 0.05);
      }
    }
  }
}

/** Колона: квадратна плинта, база, ствол с ентазис и коринтски капител; капителът е 2,4·r. */
function column(P, x, y, z, r, h) {
  P.box('trim', x, y, z, 2.5 * r, 2.5 * r, 0.3 * r);
  P.at('trim', attic, x, y, z + 0.3 * r, r);
  const capital = 2.4 * r, foot = 0.8 * r;
  P.at('wall', shaft, x, y, z + foot, [r, r, h - foot - capital]);
  P.at('trim', corinthian, x, y, z + h - capital, r);
}

/** Знаме на България: три ивици по пилона, развяни по посока на ъгъла dir. */
export function flag(P, x, y, z, w, h, dir = Math.PI / 2) {
  ['white', 'green', 'red'].forEach((mat, i) => {
    const g = new THREE.PlaneGeometry(w, h / 3, 14, 2);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = (p.getX(j) + w / 2) / w;
      p.setZ(j, 0.12 * w * t * Math.sin(t * 7 + 0.6));
    }
    g.translate(w / 2, h - h / 6 - (i * h) / 3, 0).rotateX(Math.PI / 2);
    g.computeVertexNormals();
    P.own(mat, g, M(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(dir)));
  });
}

// Портикът: рустикиран цокъл с три арки и стълбище, шест колони пред стена с четири реда
// прозорци, антаблемент с надписа и двустепенна атика с герба.
function portico(P) {
  const base = P.wall([PX, Y0], [PX, Y1]), wall = P.wall([PORTICO_WALL, Y0], [PORTICO_WALL, Y1]);
  const mid = (Y1 - Y0) / 2, doors = [mid - 5.05, mid, mid + 5.05];
  // Рустикът е на 0,25 м пред кадастралната линия, а вратите са вдлъбнати зад него.
  const rustic = { course: 0.9, block: 1.6, o: 0.25, out: 0.2, mat: 'rough' };
  const holes = doors.map((u) => ({ u, w: 2.76, z0: 0, z1: 7.5, spring: 4.65, r: 2.22 }));
  masonry(base, -0.45, Y1 - Y0 + 0.45, 0.6, BASE - 0.45, holes, rustic);
  for (const side of [P.wall([36.4, -25.8], [PX, Y0]), P.wall([40.6, Y1], [36.7, 0])]) {
    masonry(side, 0, side.length + 0.45, 0.6, BASE - 0.45, [], rustic);
  }
  P.box('granite', 38.62, CY, 0, 4.85, 26.6, 0.6);
  P.box('granite', 38.6, CY, BASE - 0.45, 4.8, 26.4, 0.25);
  P.box('granite', 38.67, CY, BASE - 0.2, 4.95, 26.7, 0.2);
  steps(base, mid, 16.8, 7, 0.15, 0.38, 0.55);
  for (const u of doors) {
    const spring = 4.65;
    base.arch('shade', u, 1.05, 2.76, 4.98, 0, 0.02);
    base.box('door', u, 0.06, 1.05, 2.3, 0.08, spring - 1.05);
    for (const s of [-0.55, 0.55]) base.box('shade', u + s, 0.105, 1.4, 0.8, 0.02, spring - 1.7);
    base.arch('glass', u, spring - 0.1, 2.3, 1.25, 0.04, 0.04);
    base.box('door', u, 0.09, spring - 0.12, 2.3, 0.06, 0.12);
    voussoirs(base, 'rough', u, spring, 1.38, 2.35, 0.25, 0.22);
  }

  // Колоните стоят пред стената, а краищата на портика са затворени от анти.
  for (let k = 0; k < 6; k++) column(P, COL_X, CY + (k - 2.5) * STEP, BASE, COL_R, CAP_TOP - BASE);
  for (const y of [Y0 + 0.33, Y1 - 0.33]) {
    P.box('wall', 39.25, y, BASE, 2.1, 0.66, CAP - BASE);
    P.box('trim', 39.3, y, BASE, 2.3, 0.8, 0.5);
    P.box('trim', 39.3, y, CAP, 2.3, 0.82, CAP_TOP - CAP);
  }
  for (const u of [mid - 2 * STEP, mid - STEP, mid, mid + STEP, mid + 2 * STEP]) {
    pane(wall, u, 9.3, 1.3, 2.45, { top: 'cornice', ears: true });
    pane(wall, u, 13.85, 1.3, 2.35, { top: 'cornice' });
    pane(wall, u, 18.2, 1.3, 2.35, { top: 'cornice' });
    pane(wall, u, 22.65, 1.3, 1.8);
  }

  // Антаблемент: три ленти на архитрава, фриз с надписа и корниз със зъбци и конзоли,
  // обиколен и по страните на портика.
  const layer = (mat, z, h, front, back = 36.4) => P.box(mat, (front + back) / 2, CY, z, front - back,
    Y1 - Y0 + 2 * (front - 40.12), h);
  layer('trim', CAP_TOP, 0.35, 40.12);
  layer('trim', CAP_TOP + 0.35, 0.35, 40.2);
  layer('trim', CAP_TOP + 0.7, 0.35, 40.28);
  layer('wall', CAP_TOP + 1.05, CORNICE - CAP_TOP - 1.05, 40.12);
  layer('trim', CORNICE, 0.2, 40.36);
  layer('trim', CORNICE + 0.2, 0.25, 40.4);
  layer('trim', CORNICE + 0.45, 0.4, 40.4);
  layer('trim', CORNICE + 0.85, 0.45, 41.22);
  layer('trim', CORNICE + 1.3, 0.28, 41.34);
  layer('trim', CORNICE + 1.58, TOP - CORNICE - 1.58, 41.4);
  const rim = [P.wall([36.4, Y0 - 0.28], [40.4, Y0 - 0.28]), P.wall([40.4, Y0 - 0.28], [40.4, Y1 + 0.28]),
    P.wall([40.4, Y1 + 0.28], [36.4, Y1 + 0.28])];
  for (const f of rim) {
    for (let u = 0.15; u < f.length - 0.05; u += 0.32) f.box('trim', u, 0.06, CORNICE + 0.2, 0.16, 0.12, 0.25);
    for (let u = 0.4; u < f.length - 0.2; u += 0.8) f.box('trim', u, 0.4, CORNICE + 0.45, 0.24, 0.8, 0.4);
  }

  // Атиката: висока средна част с герба пред кулата, по-ниски странични блокове и стъпала.
  for (const s of [-1, 1]) {
    P.box('wall', 36.4, CY + s * 9.8, ATTIC, 6.8, 2.4, 32.35 - ATTIC);
    P.box('trim', 36.5, CY + s * 9.85, 32.35, 7.1, 2.6, 0.25);
    P.box('trim', 36.45, CY + s * 9.8, TOP, 6.9, 2.5, 0.2);
    P.box('wall', 36.35, CY + s * 11.65, ATTIC, 6.7, 1.3, 31.4 - ATTIC);
    P.box('trim', 36.4, CY + s * 11.7, 31.4, 6.9, 1.5, 0.2);
  }
  P.box('wall', 36.75, CY, ATTIC, 6.5, 17.2, 33.9 - ATTIC);
  P.box('trim', 36.85, CY, TOP, 6.6, 17.3, 0.2);
  P.box('trim', 36.8, CY, 33.9, 6.8, 17.5, STAGE - 33.9);
  emblem(P.wall([40, CY - 8.6], [40, CY + 8.6]), 8.6);
  return (group) => inscription(group, wall, 'Н А Р О Д Н О    С Ъ Б Р А Н И Е', mid, 40.13 - PORTICO_WALL, 27.63,
    19.5, 1.2, '#3c352b', 'bold 54px Georgia, serif');
}

const hoop = new THREE.TorusGeometry(1, 0.07, 6, 28).rotateX(Math.PI / 2);
const oculus = new THREE.TorusGeometry(0.25, 0.06, 6, 16);

// Гербът над портика: медальон в житен венец, от двете страни драпирани знамена на пики и
// лента отдолу. Релеф 7,4 × 3,6 м върху средната част на атиката.
const FLAG = [[3.65, 33.95], [2.8, 33.4], [1.9, 33.2], [1.35, 32.7], [1.25, 31.2], [1.7, 30.75], [2.5, 31.0],
  [3.1, 31.7], [3.45, 32.6]];
function emblem(f, u) {
  const z = 32.1;
  f.box('trim', u, 0.12, 30.35, 3.8, 0.24, 0.3);
  f.box('trim', u, 0.06, 30.65, 2.6, 0.12, 0.18);
  for (const s of [-1, 1]) {
    // Платното на знамето с гънки, които се спускат от горния край.
    f.panel('trim', FLAG.map(([du, dz]) => [u + s * du, dz]), 0.02, 0.1);
    for (let j = 0; j < 5; j++) {
      const t = j / 4, top = 33.3 + 0.55 * t, bottom = 30.95 + 0.6 * t * t, du = 1.55 + 1.75 * t;
      f.parts.add('trim', ball, f.matrix(u + s * du, 0.13, (top + bottom) / 2)
        .multiply(new THREE.Matrix4().makeRotationY(s * (0.12 + 0.25 * t))).multiply(S(0.09, 0.07, (top - bottom) / 2)));
    }
    f.parts.add('trim', ball, f.matrix(u + s * 3.0, 0.12, 33.55).multiply(new THREE.Matrix4().makeRotationY(s * 0.95))
      .multiply(S(0.08, 0.06, 0.75)));
    const [x0, y0] = f.point(u + s * 1.0, 0.2), [x1, y1] = f.point(u + s * 3.85, 0.2);
    f.parts.rod('trim', [x0, y0, 30.5], [x1, y1, 34.12], 0.055);
    f.shape('trim', bead, u + s * 3.9, 0.2, 34.2, [0.08, 0.08, 0.17]);
    // Житният венец: по два реда класове от дъното до върха на медальона.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const phi = -1.35 + i * 0.33 + row * 0.15, ru = 1.22 + row * 0.22, rz = 1.42 + row * 0.22;
        const beta = Math.atan2(-s * ru * Math.sin(phi), rz * Math.cos(phi));
        f.parts.add('trim', ball, f.matrix(u + s * ru * Math.cos(phi), 0.2 + row * 0.04, z + rz * Math.sin(phi))
          .multiply(new THREE.Matrix4().makeRotationY(beta)).multiply(S(0.12, 0.1, 0.32)));
      }
    }
    f.shape('trim', ball, u + s * 0.7, 0.24, 30.75, [0.75, 0.1, 0.12]);
  }
  f.shape('trim', ball, u, 0.12, z, [0.92, 0.2, 1.12]);
  f.shape('trim', hoop, u, 0.2, z, [1.0, 1, 1.2]);
  f.shape('trim', ball, u, 0.2, z + 0.15, [0.45, 0.15, 0.55]);
}

// Кулата: тяло с ъглови пилони и вдлъбнат център с пиластри и три прозореца на страна,
// корниз със зъбци, парапет с балюстради и „кочани“, две стъпала, осмоъгълен постамент
// с кръгли прозорци, фенер с арки и колонки, меден купол, шпил и пилон със знамето.
function tower(P) {
  P.box('wall', TX, CY, ATTIC, 2 * T, 2 * T, STAGE - ATTIC);
  P.box('trim', TX, CY, STAGE, 2 * T + 0.3, 2 * T + 0.3, 0.4);
  P.box('wall', TX, CY, STAGE + 0.4, 2 * T - 1, 2 * T - 1, 39.3 - STAGE - 0.4);
  const faces = [[TX + T, CY - T], [TX + T, CY + T], [TX - T, CY + T], [TX - T, CY - T]];
  const L = 2 * T;
  faces.forEach((a, i) => {
    const f = P.wall(a, faces[(i + 1) % 4]);
    for (const u of [1.375, L - 1.375]) {
      f.box('wall', u, -0.25, STAGE + 0.4, 2.75, 0.5, 39.3 - STAGE - 0.4);
      for (let z = STAGE + 0.95; z < 39.1; z += 0.58) f.box('shade', u, 0.005, z, 2.75, 0.02, 0.035);
      swag(f, u, 40.18);
    }
    for (const u of [3.3, 5.85, 6.75, 9.05, 9.95, 12.5]) {
      f.box('trim', u, -0.32, STAGE + 0.4, 0.85, 0.36, 0.3);
      f.box('wall', u, -0.35, STAGE + 0.7, 0.7, 0.3, 38.9 - STAGE - 0.7);
      f.shape('trim', flatCapital, u, -0.2, 38.9, [0.7, 0.7, 0.34]);
    }
    for (const u of [4.6, 7.9, 11.2]) grid(f, u, 34.75, 0.95, 3.35, 3, 7, -0.5);
    for (let u = -0.35; u < L + 0.4; u += 0.3) f.box('trim', u, 0.32, 40.55, 0.14, 0.2, 0.2);
    // Парапет: плътни участъци и три балюстради между ъгловите постаменти.
    for (const [u0, u1] of [[2.6, 3.55], [5.65, 6.85], [8.95, 10.15], [12.25, 13.2]]) {
      f.box('wall', (u0 + u1) / 2, -0.18, 41.4, u1 - u0, 0.36, 1.1);
      f.box('trim', (u0 + u1) / 2, -0.15, 42.3, u1 - u0, 0.42, 0.2);
    }
    for (const u of [4.6, 7.9, 11.2]) balustrade(f, u - 1.05, u + 1.05, 41.4, 1.1, -0.18, 0.36);
    // Две стъпала над парапета: по първото три ниски прозореца, по второто пана.
    const g = P.wall(...stagePoints(a, faces[(i + 1) % 4], 4.75));
    for (const u of [2.15, 4.75, 7.35]) window(g, u, 42.55, 0.95, 0.4, { sill: false });
    const h = P.wall(...stagePoints(a, faces[(i + 1) % 4], 4.1));
    for (const u of [1.4, 3.2, 5.0, 6.8]) h.box('shade', u, 0.01, 43.85, 1.3, 0.03, 0.45);
  });
  P.box('trim', TX, CY, 39.3, L + 0.1, L + 0.1, 0.25);
  P.box('wall', TX, CY, 39.55, L, L, 0.85);
  P.box('trim', TX, CY, 40.4, L + 0.3, L + 0.3, 0.15);
  P.box('trim', TX, CY, 40.55, L + 0.4, L + 0.4, 0.2);
  P.box('trim', TX, CY, 40.75, L + 1.4, L + 1.4, 0.4);
  P.box('trim', TX, CY, 41.15, L + 1.5, L + 1.5, 0.25);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = TX + sx * (T - 1.3), y = CY + sy * (T - 1.3);
    P.box('wall', x, y, 41.4, 2.6, 2.6, 0.9);
    P.box('trim', x, y, 42.3, 2.8, 2.8, 0.22);
    P.at('trim', cob, x, y, 42.52, 1);
  }
  P.box('wall', TX, CY, 41.4, 9.5, 9.5, 43.45 - 41.4);
  P.box('trim', TX, CY, 43.45, 9.8, 9.8, 0.2);
  P.box('wall', TX, CY, 43.65, 8.2, 8.2, 0.75);
  P.box('trim', TX, CY, 44.38, 8.5, 8.5, 0.17);

  // Осмоъгълният постамент и фенерът са с ъгъл напред, както на снимките.
  P.at('wall', facet([[3.2, 0], [3.2, 1.05], [3.32, 1.1], [3.32, 1.2], [2.6, 1.4], [0.001, 1.4]]), TX, CY, 44.55);
  for (let k = 0; k < 8; k++) {
    const a = tau / 16 + k * tau / 8, r = 3.2 * Math.cos(tau / 16);
    P.add('trim', oculus, radial(a, r + 0.02, 45.1, Math.PI / 2, [1, 1, 1])
      .premultiply(M(TX, CY, 0)));
    P.add('glass', ball, radial(a, r, 45.1, 0, [0.03, 0.22, 0.22]).premultiply(M(TX, CY, 0)));
  }
  P.at('wall', facet([[2.3, 0], [2.3, 2.75], [0.001, 2.75]]), TX, CY, 45.95);
  const corners = Array.from({ length: 8 }, (_, k) => [TX + 2.3 * Math.cos(k * tau / 8), CY + 2.3 * Math.sin(k * tau / 8)]);
  corners.forEach((v, k) => {
    P.column('trim', TX + 2.36 * Math.cos(k * tau / 8), CY + 2.36 * Math.sin(k * tau / 8), 45.95, 0.15, 2.75);
    const f = P.wall(v, corners[(k + 1) % 8]);
    pane(f, f.length / 2, 46.3, 0.62, 1.95, { top: 'arch', sill: false });
  });
  P.at('trim', facet([[2.3, 0], [2.5, 0.15], [2.6, 0.4], [2.68, 0.55], [2.68, 0.65], [2.15, 0.7], [0.001, 0.7]]), TX, CY, 48.7);
  for (let k = 0; k < 8; k++) P.urn('trim', TX + 2.5 * Math.cos(k * tau / 8), CY + 2.5 * Math.sin(k * tau / 8), 49.35, 0.55);
  const dome = [[2.15, 0], [2.15, 0.1], [2.05, 0.6], [1.8, 1.1], [1.4, 1.5], [0.9, 1.8], [0.55, 1.95], [0.5, 2]];
  P.at('copper', facet(dome), TX, CY, 49.35);
  for (let k = 0; k < 8; k++) {
    const c = Math.cos(k * tau / 8), s = Math.sin(k * tau / 8);
    for (let i = 0; i < dome.length - 1; i++) {
      const [r0, z0] = dome[i], [r1, z1] = dome[i + 1];
      P.rod('copper', [TX + (r0 + 0.04) * c, CY + (r0 + 0.04) * s, 49.35 + z0], [TX + (r1 + 0.04) * c, CY + (r1 + 0.04) * s, 49.35 + z1], 0.06);
    }
  }
  P.at('metal', lathe([[0.6, 0], [0.75, 0.15], [0.75, 0.3], [0.55, 0.45], [0.62, 0.9], [0.7, 1.1], [0.5, 1.35],
    [0.45, 1.7], [0.001, 1.7]], 16), TX, CY, 51.35);
  P.at('metal', facet([[0.55, 0], [0.5, 1.5], [0.27, 6.6], [0.36, 6.65], [0.36, 6.8], [0.2, 6.85], [0.001, 6.85]]), TX, CY, 53.05);
  P.at('metal', ball, TX, CY, 60.1, 0.24);
  P.column('metal', TX, CY, 60.2, 0.06, 5);
  flag(P, TX, CY + 0.06, 63.6, 2.4, 1.6);
}

/** Краищата на стъпало с половин страна half върху същата страна на кулата. */
function stagePoints(a, b, half) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = (b[0] - a[0]) / (2 * T), dy = (b[1] - a[1]) / (2 * T);
  const nx = dy, ny = -dx, k = half - T;
  return [[mx - dx * half + nx * k, my - dy * half + ny * k], [mx + dx * half + nx * k, my + dy * half + ny * k]];
}

/** Гирлянд по фриза: провиснала верига от зърна с висулки в краищата. */
function swag(f, u, z) {
  for (let i = 0; i <= 8; i++) {
    const t = i / 8 - 0.5;
    f.shape('trim', bead, u + t * 1.6, 0.06, z - 0.3 * (1 - 4 * t * t), [0.14, 0.08, 0.11 * (1 - 1.4 * t * t) + 0.04]);
  }
  for (const s of [-1, 1]) f.shape('trim', bead, u + s * 0.85, 0.05, z - 0.2, [0.07, 0.06, 0.2]);
}

/** Портикът и кулата; връща функцията, която добавя надписа. */
export function front(P) {
  const label = portico(P);
  tower(P);
  return label;
}
