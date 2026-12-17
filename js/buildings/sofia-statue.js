// Статуята на Св. София (Г. Чапкънов, 2000), пл. „Независимост“: обща височина около 24 м.
// Тъмна гранитна колона, разширен капител и бронзова фигура от 8 м с позлатени корона, лице,
// деколте, предмишници и стъпала. Лявата ръка е изпъната напред с длан нагоре, а бухалът стои
// над лакътя ѝ; дясната държи венеца встрани на височината на кръста. Широките ръкави висят
// под ръцете, а наметалото се развява назад.
//
// Тялото е „изтеглено“ през напречни сечения (loft): за всяка височина ширината и средата са
// измерени по снимка 01 (отпред), а дълбочината по снимка 02 (отстрани), в метри от стъпалата.
// Мащабът е 8 м от стъпалата до върха на короната. Снимките са в object-photos/Паметници/Статуята на София.
//
// Собствена ос: +Y е посоката, в която гледа фигурата (на изток), +X е дясната ѝ ръка.
import * as THREE from 'three';
import { building, lathe } from './kit.js?v=6785295';

const FACE = 89; // посоката на погледа по компас
const AXIS = -FACE; // +Y на модела към FACE
export const view = { bearing: (FACE + 166) % 360, pitch: 62, maxZoom: 19.6 };

const palette = {
  granite: { color: '#4f5a57', roughness: 0.5 },
  stone: '#66716d',
  bronze: { color: '#34322e', roughness: 0.48, metalness: 0.4 },
  cloth: { color: '#34322e', roughness: 0.52, metalness: 0.35, side: THREE.DoubleSide },
  gold: { color: '#d8a948', roughness: 0.28, metalness: 0.8 },
};

const TOP = 16.05; // горната плоча на капитела: на нея стъпва фигурата

// Сеченията на роклята и торса: z от стъпалата; hx полуширина, cx средата по X (+ е дясно),
// yf и yb колко стига напред и назад, fold дълбочината на гънките.
const BODY = [
  { z: 0.0, hx: 0.8, cx: 0.0, yf: 0.62, yb: 0.66, fold: 0.07 },
  { z: 0.5, hx: 0.79, cx: 0.0, yf: 0.6, yb: 0.64, fold: 0.07 },
  { z: 1.1, hx: 0.76, cx: 0.0, yf: 0.57, yb: 0.62, fold: 0.06 },
  { z: 1.6, hx: 0.76, cx: -0.02, yf: 0.55, yb: 0.62, fold: 0.06 },
  { z: 2.15, hx: 0.9, cx: -0.08, yf: 0.55, yb: 0.66, fold: 0.06 },
  { z: 2.7, hx: 0.97, cx: -0.08, yf: 0.55, yb: 0.64, fold: 0.05 },
  { z: 3.3, hx: 0.92, cx: -0.06, yf: 0.52, yb: 0.58, fold: 0.04 },
  { z: 3.8, hx: 0.8, cx: -0.04, yf: 0.5, yb: 0.54, fold: 0.03 },
  { z: 4.25, hx: 0.62, cx: 0.0, yf: 0.46, yb: 0.5, fold: 0.02 },
  { z: 4.8, hx: 0.57, cx: 0.0, yf: 0.43, yb: 0.46, fold: 0.01 },
  { z: 5.2, hx: 0.56, cx: 0.0, yf: 0.43, yb: 0.45, fold: 0.0 },
  { z: 5.6, hx: 0.64, cx: 0.0, yf: 0.52, yb: 0.47, fold: 0.0 },
  { z: 5.95, hx: 0.73, cx: 0.0, yf: 0.56, yb: 0.48, fold: 0.0 },
  { z: 6.25, hx: 0.84, cx: 0.0, yf: 0.42, yb: 0.42, fold: 0.0 },
  { z: 6.42, hx: 0.6, cx: 0.0, yf: 0.3, yb: 0.32, fold: 0.0 },
  { z: 6.5, hx: 0.26, cx: 0.0, yf: 0.2, yb: 0.22, fold: 0.0 },
];

/** Стойност между сеченията по Catmull-Rom: гладко, през самите измервания. */
function spline(points, key, i, t) {
  const p = (k) => points[Math.max(0, Math.min(points.length - 1, k))][key];
  const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

/** Тяло през сеченията: пръстени от segs точки, по sub междинни между две сечения, затворено отгоре и отдолу. */
function loft(sections, { segs = 56, sub = 4 } = {}) {
  const rings = [];
  for (let i = 0; i < sections.length - 1; i++) {
    for (let s = 0; s < sub; s++) rings.push(Object.fromEntries(Object.keys(sections[0]).map((k) => [k, spline(sections, k, i, s / sub)])));
  }
  rings.push(sections.at(-1));
  const pos = [];
  for (const r of rings) {
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      // Гънките са по-силни отзад и встрани, където платът се развява.
      const wave = 1 + r.fold * (0.6 * Math.cos(13 * a + 1.0) + 0.4 * Math.cos(7 * a + 2.1)) * (1.2 - 0.4 * Math.max(0, sn));
      pos.push(r.cx + r.hx * c * wave, (sn > 0 ? r.yf : r.yb) * sn * wave, r.z);
    }
  }
  const index = [];
  const row = segs + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  // Капаци: среда отдолу и отгоре.
  const bottom = pos.length / 3, top = bottom + 1;
  pos.push(rings[0].cx, 0, rings[0].z, rings.at(-1).cx, 0, rings.at(-1).z);
  const last = (rings.length - 1) * row;
  for (let j = 0; j < segs; j++) {
    index.push(bottom, j + 1, j);
    index.push(top, last + j, last + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Развято платно: от горния ръб (a, b) надолу на drop, отнесено с drift и вълни напреко. */
function sheet([ax, ay, az], [bx, by, bz], drop, drift, { waves = 3, wave = 0.18, flare = 0 } = {}) {
  const nu = 14, nv = 18;
  const pos = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv;
    for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const w = Math.sin(s * Math.PI * waves + t * 2.0) * wave * (0.25 + t);
      const spread = (s - 0.5) * flare * t; // ръбът се разтваря надолу
      pos.push(
        ax + (bx - ax) * s + drift[0] * t ** 1.3 + w * 0.35 + spread * (bx - ax),
        ay + (by - ay) * s + drift[1] * t ** 1.2 + w + spread * (by - ay),
        az + (bz - az) * s - drop * t + drift[2] * t * t,
      );
    }
  }
  const index = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const ball = new THREE.SphereGeometry(1, 24, 16);
const ring = new THREE.TorusGeometry(1, 0.06, 8, 40);
const wreathRing = new THREE.TorusGeometry(0.48, 0.05, 8, 36);
const crown = lathe([[0.36, 0], [0.37, 0.2], [0.355, 0.21], [0.345, 0.02]], 36);
const id = new THREE.Matrix4();

/** Елипсоид с център (x, y, z) и полуоси (rx, ry, rz), завъртян около Z на angle и около X на tilt. */
function blob(P, name, [x, y, z], [rx, ry, rz], angle = 0, tilt = 0) {
  P.add(name, ball, new THREE.Matrix4().makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationZ(angle))
    .multiply(new THREE.Matrix4().makeRotationX(tilt))
    .scale(new THREE.Vector3(rx, ry, rz)));
}

/** Крайник от a до b, изтъняващ от ra към rb, със заоблени краища. */
function limb(P, name, a, b, ra, rb = ra) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(rb, ra, 1, 20).rotateX(Math.PI / 2);
  const d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
  P.own(name, g, new THREE.Matrix4().compose(A.clone().lerp(B, 0.5), q, new THREE.Vector3(1, 1, d.length())));
  blob(P, name, a, [ra, ra, ra]);
  blob(P, name, b, [rb, rb, rb]);
}

function draw(P) {
  // Цокъл, колона и капител от тъмен гранит.
  P.box('stone', 0, 0, 0, 4.2, 4.2, 0.3);
  P.box('granite', 0, 0, 0.3, 3.0, 3.0, 0.5);
  P.box('granite', 0, 0, 0.8, 2.1, 2.1, 1.6);
  P.box('stone', 0, 0, 2.4, 2.2, 2.2, 0.2);
  P.hip('granite', 0, 0, 2.6, 1.6, 1.6, 12.2, 1.48, 1.48);
  P.box('stone', 0, 0, 14.8, 1.6, 1.6, 0.15);
  P.hip('granite', 0, 0, 14.95, 1.5, 1.5, 0.9, 1.92, 1.92);
  P.box('granite', 0, 0, 15.85, 2.0, 2.0, 0.2);

  const z = TOP;
  const at = (x, y, h) => [x, y, z + h];
  // Роклята и торсът.
  P.own('bronze', loft(BODY), new THREE.Matrix4().makeTranslation(0, 0, z));
  // Тънкият колан под гърдите и златното деколте с V-образен изрез.
  P.add('gold', ring, new THREE.Matrix4().makeTranslation(0, 0.0, z + 5.22).scale(new THREE.Vector3(0.575, 0.455, 0.6)));
  blob(P, 'gold', at(0, 0.36, 6.08), [0.3, 0.16, 0.36], 0, -0.25);
  P.own('bronze', sheet(at(-0.62, 0.36, 6.32), at(-0.05, 0.53, 5.55), 0.05, [0, 0, 0], { waves: 0 }), id);
  P.own('bronze', sheet(at(0.05, 0.53, 5.55), at(0.62, 0.36, 6.32), 0.05, [0, 0, 0], { waves: 0 }), id);
  // Позлатените стъпала под подгъва.
  for (const s of [-1, 1]) blob(P, 'gold', at(s * 0.2, 0.6, 0.07), [0.13, 0.24, 0.09]);

  // Шия, лице, коса и корона.
  limb(P, 'gold', at(0, 0.02, 6.4), at(0, 0.05, 6.95), 0.2, 0.18);
  blob(P, 'gold', at(0, 0.08, 7.3), [0.33, 0.38, 0.46]);
  blob(P, 'gold', at(0, 0.44, 7.27), [0.06, 0.08, 0.13], 0, 0.15); // носът
  blob(P, 'bronze', at(0, -0.1, 7.38), [0.39, 0.4, 0.46]); // косата отзад и отгоре
  for (const s of [-1, 1]) blob(P, 'bronze', at(s * 0.3, -0.06, 7.08), [0.12, 0.18, 0.32]); // кичури до брадичката
  blob(P, 'bronze', at(0, -0.42, 7.2), [0.24, 0.2, 0.26]); // кок
  P.add('gold', crown, new THREE.Matrix4().makeTranslation(0, -0.02, z + 7.72));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    blob(P, 'gold', at(0.36 * Math.cos(a), -0.02 + 0.36 * Math.sin(a), 7.98), [0.055, 0.055, 0.1]);
  }
  for (const s of [-1, 1]) blob(P, 'gold', at(s * 0.35, 0.02, 7.05), [0.04, 0.04, 0.07]); // обеци

  // Лявата ръка (-X) напред, с длан нагоре; ръкавът виси под нея.
  const ls = at(-0.76, 0.02, 6.22), le = at(-1.12, 1.0, 5.95), lw = at(-1.4, 2.35, 6.05), lh = at(-1.45, 2.58, 6.08);
  limb(P, 'bronze', ls, le, 0.24, 0.2);
  limb(P, 'gold', le, lw, 0.17, 0.12);
  blob(P, 'gold', lh, [0.16, 0.26, 0.07], -0.1);
  for (let i = 0; i < 4; i++) blob(P, 'gold', at(-1.37 - i * 0.055, 2.86, 6.1), [0.035, 0.12, 0.035], -0.15 + i * 0.1);
  P.own('cloth', sheet(at(-0.78, -0.12, 6.25), at(-1.18, 1.1, 5.95), 1.9, [-0.25, -0.15, 0.35], { waves: 3, wave: 0.12, flare: 0.5 }), id);
  // Бухалът над лакътя, с криле, разперени напред и назад (по посоката на ръката).
  const ow = at(-1.08, 0.95, 6.5);
  blob(P, 'bronze', ow, [0.26, 0.24, 0.42]);
  blob(P, 'bronze', [ow[0], ow[1] + 0.04, ow[2] + 0.45], [0.2, 0.19, 0.18]);
  for (const s of [-1, 1]) {
    blob(P, 'bronze', [ow[0] + s * 0.09, ow[1] + 0.2, ow[2] + 0.5], [0.06, 0.03, 0.06]); // очи
    P.add('bronze', ball, new THREE.Matrix4().makeTranslation(ow[0] - 0.12, ow[1] + s * 0.6, ow[2] + 0.38)
      .multiply(new THREE.Matrix4().makeRotationX(s * 0.4))
      .multiply(new THREE.Matrix4().makeRotationZ(-0.25))
      .scale(new THREE.Vector3(0.07, 0.66, 0.26)));
  }

  // Дясната ръка (+X) встрани и леко напред, венецът на височината на кръста.
  const rs = at(0.76, 0.02, 6.22), re = at(1.38, 0.45, 5.55), rh = at(2.1, 0.85, 5.0);
  limb(P, 'bronze', rs, re, 0.24, 0.2);
  limb(P, 'gold', re, rh, 0.17, 0.12);
  blob(P, 'gold', rh, [0.13, 0.15, 0.18]);
  P.own('cloth', sheet(at(0.78, -0.12, 6.25), at(1.42, 0.5, 5.52), 1.6, [0.3, -0.1, 0.3], { waves: 3, wave: 0.12, flare: 0.5 }), id);
  const wreath = new THREE.Matrix4().makeTranslation(rh[0] + 0.42, rh[1] + 0.1, rh[2] - 0.05)
    .multiply(new THREE.Matrix4().makeRotationZ(0.4)).multiply(new THREE.Matrix4().makeRotationX(1.1));
  P.add('bronze', wreathRing, wreath);
  for (let i = 0; i < 26; i++) {
    // Листата по пръстена, по двойки, наклонени по посоката му.
    const a = i * Math.PI * 2 / 26;
    P.add('bronze', ball, wreath.clone().multiply(new THREE.Matrix4().makeTranslation(0.48 * Math.cos(a), 0.48 * Math.sin(a), (i % 2) * 0.04 - 0.02))
      .multiply(new THREE.Matrix4().makeRotationZ(a + 0.6 * (i % 2 ? 1 : -1))).scale(new THREE.Vector3(0.06, 0.16, 0.05)));
  }

  // Наметалото: от раменете назад, развято зад нея и вдясно, с вдигнат край.
  P.own('cloth', sheet(at(-0.8, -0.32, 6.28), at(0.85, -0.3, 6.28), 5.9, [0.45, -1.55, 1.1], { waves: 4, wave: 0.22, flare: 0.35 }), id);
  P.own('cloth', sheet(at(0.2, -0.5, 4.6), at(0.95, -0.2, 4.4), 3.6, [0.55, -1.0, 0.7], { waves: 3, wave: 0.18, flare: 0.3 }), id);
}

export const build = building(AXIS, palette, draw);
