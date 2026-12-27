// Паметникът на Васил Левски (Адолф Вацлав Колар, релефът е на Рудолф Вейр, открит 1895 г.), 13 м. Портретът е
// на запад, към площадката (регистър на паметниците на София и спътникова снимка). Дялането по височина и
// украсата са по снимки; храстите и канделабрите са поставени по спътниковата снимка.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=1337b760';
import { casting } from './casting.js?v=1337b760';
import { lettering, side } from './clay/ornament.js?v=1337b760';

const FACE = 268;
const LAMP = 6.9; // като в clay/levski.js
const TOP = 5.95; // горе на корниза

export const view = { bearing: 108, pitch: 68, zoom: 19.5 };

const palette = {
  granite: { color: '#a39787', roughness: 0.88 },
  shaft: { color: '#ad9b83', roughness: 0.9 },
  joint: { color: '#6f6558', roughness: 0.95 },
  paving: { color: '#a8a093', roughness: 0.95 },
  soil: { color: '#6d6248', roughness: 1 },
  bush: { color: '#3b4a2a', roughness: 1 },
  iron: { color: '#1f2725', roughness: 0.5, metalness: 0.4 },
  glass: { color: '#eef0e6', roughness: 0.35, transparent: true, opacity: 0.55 },
};

const cast = casting(new URL('./clay/levski.js?v=1337b760', import.meta.url));
export const { prepare } = cast;

const INSCRIPTIONS = [
  [{ text: 'НА ВЕЛИКИЯ БЪЛГ. АПОСТОЛЪ НА СВОБОДАТА', size: 0.14, y: 0.17 }, { text: 'ВАСИЛЪ ЛЕВСКИ', size: 0.3, y: 0.5 }, { text: 'ПРИЗНАТЕЛНОТО ОТЕЧЕСТВО', size: 0.15, y: 0.83 }],
  [{ text: 'РОДЕНЪ НА 1837 Г. 6 ЮЛИЙ ВЪ КАРЛОВО', size: 0.17 }, { text: 'УМРѢЛЪ МѪЧЕНИЧЕСКИ', size: 0.17 }, { text: 'НА 1873 Г. 6 ФЕВРУАРИЙ ВЪ СОФИЯ.', size: 0.17 }],
  [{ text: 'ТЪРЖЕСТВЕННО ОТКРИТЪ', size: 0.2 }, { text: 'НА 1895 Г. 22 ОКТОМВРИИ.', size: 0.2 }],
  ['СЛѢДЪ 12 ГОДИШНО ПРОПОВѢДВАНИЕ', 'НАРОДУ БОРБА ЗА СВОБОДА, ЛЕВСКИ,', 'РАНЕНЪ И ПЛѢНЕНЪ ПРИ КАКРИНСКИЙ', 'ХАНЪ, БИЛЪ ХВЪРЛЕНЪ ВЪ СОФ. ТЪМ-', 'НИЦА И ОБѢСЕНЪ ТУКЪ НА ТОВА МѢСТО.'].map((text) => ({ text, size: 0.135 })),
];

/** Стъпалата, наклоненият долен блок и тялото с ъгловите пиластри. */
function pedestal(P) {
  for (const [z, w, h] of [[0.12, 5.0, 0.17], [0.29, 4.5, 0.17], [0.46, 4.0, 0.2]]) {
    P.box('granite', 0, 0, z, w, w, h);
    for (const x of [-0.8, 0.8]) { P.box('joint', x, 0, z + 0.005, 0.012, w + 0.004, h - 0.003); P.box('joint', 0, x, z + 0.005, w + 0.004, 0.012, h - 0.003); }
  }
  P.hip('granite', 0, 0, 0.66, 3.62, 3.62, 0.24, 3.5, 3.5);
  P.hip('granite', 0, 0, 0.9, 3.36, 3.36, 0.14, 3.24, 3.24);
  P.hip('granite', 0, 0, 1.04, 3.22, 3.22, 0.86, 3.08, 3.08);
  P.hip('granite', 0, 0, 1.9, 3.14, 3.14, 0.1, 2.98, 2.98);
  P.hip('granite', 0, 0, 2.0, 2.86, 2.86, 2.95, 2.68, 2.68);
  for (const z of [1.46, 1.9]) P.box('joint', 0, 0, z, 3.16, 3.16, 0.008);
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      // Ъгловите пиластри носят кръстосаните котва и знаме.
      P.hip('granite', x * 1.33, y * 1.33, 2.0, 0.46, 0.46, 2.42, 0.4, 0.4);
      P.box('granite', x * 1.33, y * 1.33, 4.42, 0.5, 0.5, 0.07);
      P.hip('granite', x * 1.33, y * 1.33, 4.49, 0.5, 0.5, 0.09, 0.64, 0.64);
      P.box('granite', x * 1.33, y * 1.33, 4.58, 0.66, 0.66, 0.06);
      P.hip('granite', x * 1.33, y * 1.33, 4.64, 0.5, 0.5, 0.2, 0.2, 0.2);
      for (const turn of [0, Math.PI / 2]) {
        P.own('granite', new THREE.CylinderGeometry(0.022, 0.022, 0.42, 7).rotateX(Math.PI / 2).translate(0, 0, 0), new THREE.Matrix4().makeTranslation(x * 1.4, y * 1.4, 5.0).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeRotationY(0.5)));
        P.own('granite', new THREE.TorusGeometry(0.1, 0.02, 6, 14, Math.PI).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x * 1.4, y * 1.4, 5.02).multiply(new THREE.Matrix4().makeRotationZ(turn)));
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const m = side(k, 0, 0), put = (mat, x, y, z, w, d, h) => P.own(mat, new THREE.BoxGeometry(w, d, h).translate(x, y - d / 2, z + h / 2), m);
    // Средният ризалит с полицата между портрета и надписа.
    put('granite', 0, 1.47, 2.62, 1.98, 0.3, 2.2);
    put('granite', 0, 1.62, 3.5, 2.06, 0.4, 0.07);
    put('granite', 0, 1.58, 3.43, 1.98, 0.4, 0.07);
    put('granite', 0, 1.56, 2.36, 1.62, 0.4, 0.09);
    // Триглифи с капки по фриза.
    for (const x of [-1.1, 0, 1.1]) {
      put('granite', x, 1.4, 4.99, 0.24, 0.12, 0.36);
      for (const i of [-1, 0, 1]) { put('granite', x + i * 0.08, 1.425, 5.0, 0.05, 0.06, 0.32); put('granite', x + i * 0.07, 1.41, 4.9, 0.035, 0.08, 0.05); }
    }
    for (let i = -9; i <= 9; i++) put('granite', i * 0.155, 1.53, 5.42, 0.085, 0.14, 0.075);
  }
  P.box('granite', 0, 0, 4.93, 2.78, 2.78, 0.06);
  P.box('granite', 0, 0, 4.99, 2.6, 2.6, 0.38);
  P.box('granite', 0, 0, 5.37, 2.84, 2.84, 0.06);
  // Широкият корниз се разтваря на три вдадини.
  P.hip('granite', 0, 0, 5.43, 2.86, 2.86, 0.08, 3.1, 3.1);
  P.hip('granite', 0, 0, 5.51, 3.1, 3.1, 0.14, 3.5, 3.5);
  P.hip('granite', 0, 0, 5.65, 3.5, 3.5, 0.13, 4.12, 4.12);
  P.box('granite', 0, 0, 5.78, 4.2, 4.2, 0.11);
  P.hip('granite', 0, 0, 5.89, 4.2, 4.2, TOP - 5.89 + 0.06, 3.1, 3.1);
}

/** Обелискът: цокъл, четири лица с издадена средна ивица и кръгъл медальон, пирамидален връх. */
function obelisk(P) {
  P.box('shaft', 0, 0, TOP, 2.86, 2.86, 0.42);
  P.hip('shaft', 0, 0, TOP + 0.42, 2.7, 2.7, 0.12, 2.5, 2.5);
  const z0 = TOP + 0.54, z1 = 12.35, H = z1 - z0, wide = (z) => 2.36 + (0.86 - 2.36) * (z - z0) / H;
  P.hip('shaft', 0, 0, z0, 2.36, 2.36, H, 0.86, 0.86);
  for (let i = 1, z = z0; i < 11; i++) {
    z = z0 + i * H / 11;
    P.box('joint', 0, 0, z, wide(z) + 0.006, wide(z) + 0.006, 0.011);
  }
  const lean = Math.atan2((2.36 - 0.86) / 2, H), slope = H / Math.cos(lean);
  for (let k = 0; k < 4; k++) {
    const m = side(k, 1.18, z0).multiply(new THREE.Matrix4().makeRotationX(lean)), disc = 0.64 * slope;
    const strip = new THREE.Shape([[-0.46, 0], [0.46, 0], [0.2, slope], [-0.2, slope]].map(([x, z]) => new THREE.Vector2(x, z)));
    P.own('shaft', new THREE.ExtrudeGeometry(strip, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.05, 0), m);
    for (let i = 1; i < 11; i++) P.own('joint', new THREE.BoxGeometry(0.92 - 0.52 * i / 11, 0.004, 0.011).translate(0, 0.051, i * slope / 11 + 0.18), m);
    for (const [r, t, y] of [[0.47, 0.1, 0.05], [0.37, 0.14, 0.07]]) P.own('shaft', new THREE.CylinderGeometry(r - 0.02, r, t, 40).translate(0, y, disc), m);
    P.own('joint', new THREE.TorusGeometry(0.385, 0.012, 6, 40).rotateX(Math.PI / 2).translate(0, 0.108, disc), m);
  }
  P.box('shaft', 0, 0, z1, 0.94, 0.94, 0.05);
  P.hip('shaft', 0, 0, z1 + 0.05, 0.9, 0.9, 0.6, 0.02, 0.02);
}

/** Подрязан храст: неравно кълбо от листа. */
function bush(P, x, y, r, h, seed) {
  const g = new THREE.SphereGeometry(1, 40, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), b = p.getY(i);
    const n = 1 + 0.035 * Math.sin(a * 9 + seed + 4 * b) * Math.cos(b * 13) + 0.03 * Math.sin(a * 23 + b * 31 + seed) + 0.02 * Math.sin(a * 41 - b * 17);
    const flat = Math.sign(b) * Math.abs(b) ** 0.8;
    p.setXYZ(i, p.getX(i) * n * r, p.getZ(i) * n * r, flat * n * h / 2);
  }
  // Осите са разменени, затова се обръща и редът на върховете.
  const index = g.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  g.computeVertexNormals();
  P.own('bush', g, new THREE.Matrix4().makeTranslation(x, y, h / 2));
}

/** Оградената градинка: бордюр, пътека отпред, канделабри в ъглите и колчета с вериги. */
function garden(P) {
  P.box('paving', 0, 0, 0, 14.9, 14.9, 0.1);
  P.box('soil', 0, 0, 0.1, 13.4, 13.4, 0.04);
  P.box('paving', 0, 0, 0.1, 5.8, 5.8, 0.06);
  for (let k = 0; k < 4; k++) P.own('paving', new THREE.BoxGeometry(2.6, 4.6, 0.06).translate(0, 5.1, 0.13), side(k, 0, 0));
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      bush(P, x * 4.15, y * 4.15, 2.25, 2.75, x * 2 + y);
      const [u, v] = [x * LAMP, y * LAMP];
      P.box('granite', u, v, 0.1, 1.1, 1.1, 0.16);
      P.hip('granite', u, v, 0.26, 0.92, 0.92, 0.24, 0.8, 0.8);
      const lamp = new THREE.Matrix4().makeTranslation(u, v, 0.5).multiply(new THREE.Matrix4().makeRotationZ(x * y * Math.PI / 4)).multiply(new THREE.Matrix4().makeScale(1.22, 1.22, 1.22));
      for (const [a, z] of [[-0.36, 2.06], [0.36, 2.06], [0, 2.34]]) P.own('glass', new THREE.CylinderGeometry(0.128, 0.07, 0.28, 6, 1, true).rotateX(Math.PI / 2).translate(a, 0, z + 0.2), lamp);
    }
  }
  for (let k = 0; k < 4; k++) {
    const m = side(k, 8.35, 0), posts = k ? [-8.35, -5.6, -2.8, 0, 2.8, 5.6] : [-8.35, -5.6, -2.8, 2.8, 5.6];
    for (const x of posts) {
      P.own('granite', new THREE.CylinderGeometry(0.17, 0.33, 0.5, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).translate(x, 0, 0.25), m);
      P.own('iron', new THREE.SphereGeometry(0.1, 12, 8).translate(x, 0, 0.56), m);
      if (!k && x === -2.8) continue; // отпред е входът
      const end = x + (!k && x === 5.6 ? 2.75 : 2.78), path = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(x + (end - x) * t, 0, 0.5 - 0.95 * t * (1 - t))));
      P.own('iron', new THREE.TubeGeometry(path, 14, 0.026, 5), m);
    }
  }
}

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  garden(P);
  pedestal(P);
  obelisk(P);
  body.add(P.build(), cast.mesh('stone'), cast.mesh('portrait'), cast.mesh('lamps'));
  INSCRIPTIONS.forEach((lines, k) => lettering(body, lines, side(k, 1.482, 3.03), 1.42, 0.7, { color: '#d5a63c', font: 'bold {}px "Arial Narrow", Arial, sans-serif', lift: 0.012 }));
  return group;
}
