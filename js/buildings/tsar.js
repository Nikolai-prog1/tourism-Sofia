// Паметник на Цар Освободител (Арналдо Дзоки, 1907). Планът на постамента 9,1 × 7 м и посоката са от OSM,
// балюстрадата е по спътникова снимка. Височините са по снимка отстрани: около 14 м до фуражката на царя.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, lathe } from './kit.js?v=1337b760';
import { casting } from './casting.js?v=1337b760';
import { lettering, side } from './clay/ornament.js?v=1337b760';

const FACE = 27;
const { degToRad } = THREE.MathUtils;

export const view = { bearing: 240, pitch: 66, zoom: 19.5 };

const palette = {
  granite: { color: '#a89e95', roughness: 0.88 },
  rough: { color: '#998e84', roughness: 0.98 },
  joint: { color: '#6f675f', roughness: 0.95 },
  bronze: { color: '#34423b', roughness: 0.5, metalness: 0.3 },
  paving: { color: '#b3aaa0', roughness: 0.95 },
  cream: { color: '#d9d0c0', roughness: 0.85 },
  hedge: { color: '#4c5a34', roughness: 1 },
  soil: { color: '#75664e', roughness: 1 },
};

const cast = casting(new URL('./clay/tsar.js?v=1337b760', import.meta.url));
export const { prepare } = cast;

/** Стена от грубо одялан гранит: равна в ръбовете, неравна в средата. */
function rubble(P, k, wide, out, z, h) {
  const nx = Math.round(wide / 0.11), nz = Math.round(h / 0.11), position = [], index = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * wide, y = j / nz * h, edge = Math.min(1, Math.min(i, nx - i) / 2, Math.min(j, nz - j) / 1.5);
      const n = Math.sin(x * 11 + 2 * Math.sin(y * 9 + k)) * Math.sin(y * 13 + 1.7 * Math.sin(x * 7)) + 0.6 * Math.sin(x * 23 - y * 19 + k);
      position.push(x, edge * (0.05 + 0.028 * n), y);
      if (i && j) { const d = j * (nx + 1) + i, c = d - 1, b = d - nx - 1, a = b - 1; index.push(...((i + j) % 2 ? [a, d, b, a, c, d] : [a, c, b, b, c, d])); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  P.own('rough', flat, side(k, out, z));
}

function pedestal(P) {
  // Стъпалата към постамента.
  for (const [z, w, d, h] of [[0.06, 9.4, 11.4, 0.14], [0.2, 8.6, 10.6, 0.14], [0.34, 7.8, 9.8, 0.14]]) P.box('granite', 0, 0, z, w, d, h);
  // Долният ред от груб гранит.
  P.box('granite', 0, 0, 0.48, 7.0, 9.1, 0.16);
  P.box('rough', 0, 0, 0.64, 6.7, 8.8, 1.16);
  for (let k = 0; k < 4; k++) rubble(P, k, k % 2 ? 8.8 : 6.7, k % 2 ? 3.35 : 4.4, 0.66, 1.12);
  P.box('granite', 0, 0, 1.8, 6.86, 8.96, 0.14);
  P.hip('granite', 0, 0, 1.94, 6.8, 8.9, 0.2, 6.3, 8.4);
  // Гладкият блок с релефните плочи и надписа.
  P.box('granite', 0, 0, 2.14, 6.0, 8.1, 1.3);
  for (let k = 0; k < 4; k++) {
    const w = k % 2 ? 8.1 : 6.0, m = side(k, k % 2 ? 3.0 : 4.05, 0), slab = (name, x, y, z, a, d, h) => P.own(name, new THREE.BoxGeometry(a, d, h).translate(x, y, z + h / 2), m);
    slab('granite', 0, 0.04, 2.14, 3.9, 0.14, 1.36);
    slab('granite', 0, 0.09, 3.43, 4.0, 0.24, 0.08);
    for (const x of [-w / 2 + 0.98, w / 2 - 0.98]) slab('joint', x, 0.001, 2.14, 0.012, 0.004, 1.3);
    slab('joint', 0, 0.001, 2.78, w, 0.004, 0.012);
  }
  P.hip('granite', 0, 0, 3.44, 6.0, 8.1, 0.14, 5.5, 7.4);
  // Горният блок с торове и лаврова лента; отстрани са издатините под големите конници.
  P.box('granite', 0, 0, 3.58, 4.9, 6.8, 0.38);
  P.hip('granite', 0, 0, 3.96, 4.8, 6.7, 0.08, 4.62, 6.42);
  P.box('granite', 0, 0, 4.04, 4.62, 6.42, 0.34);
  P.box('granite', 0, 0, 4.38, 4.8, 6.6, 0.2);
  P.hip('granite', 0, 0, 4.58, 4.74, 6.54, 0.1, 4.4, 6.2);
  P.box('granite', 0, 0, 4.68, 4.5, 6.3, 0.14);
  P.hip('granite', 0, 0, 4.82, 4.44, 6.24, 0.1, 4.1, 5.95);
  for (const x of [-1, 1]) {
    P.box('granite', x * 2.55, -0.55, 3.44, 1.3, 2.5, 0.86);
    P.hip('granite', x * 2.55, -0.55, 4.3, 1.3, 2.5, 0.08, 1.14, 2.34);
    P.hip('bronze', x * 2.6, -0.55, 4.38, 1.04, 2.2, 0.1, 0.86, 2.0);
  }
  for (const y of [-1.6, 0, 1.6]) P.box('joint', 0, y, 3.6, 4.904, 0.012, 0.34);
  for (const x of [-0.9, 0.9]) P.box('joint', x, 0, 3.6, 0.012, 6.804, 0.34);
  // Бронзовото ядро, шийката и корнизът над горелефа.
  P.box('bronze', 0, 0, 4.9, 2.24, 4.04, 2.52);
  P.box('granite', 0, 0, 7.42, 2.42, 4.22, 0.1);
  P.box('granite', 0, 0, 7.52, 2.2, 4.0, 0.56);
  P.box('granite', 0, 0, 8.08, 2.32, 4.12, 0.07);
  P.hip('granite', 0, 0, 8.15, 2.36, 4.16, 0.24, 2.98, 4.78);
  P.box('granite', 0, 0, 8.39, 3.02, 4.82, 0.07);
  P.box('granite', 0, 0, 8.46, 3.3, 5.1, 0.2);
  P.hip('granite', 0, 0, 8.66, 3.36, 5.16, 0.1, 3.2, 5.0);
  P.hip('granite', 0, 0, 8.76, 3.1, 4.9, 0.14, 2.4, 4.1);
  P.hip('granite', 0, 0, 8.9, 2.1, 3.8, 0.42, 1.86, 3.5);
  P.box('bronze', 0, 0, 9.32, 1.72, 3.42, 0.2);
}

const baluster = lathe([[0.075, 0], [0.075, 0.05], [0.045, 0.08], [0.085, 0.2], [0.095, 0.27], [0.055, 0.42], [0.045, 0.5], [0.075, 0.54], [0.075, 0.58]], 9);

/** Част от пръстен в план, от ъгъл a до b (градуси от лицето по часовниковата стрелка, гледано отгоре). */
function sector(P, name, r0, r1, a, b, z, h) {
  const n = Math.max(2, Math.round(Math.abs(b - a) / 4)), at = (r, t) => { const q = degToRad(a + (b - a) * t); return [r * Math.sin(q), r * Math.cos(q)]; };
  const ring = [...Array.from({ length: n + 1 }, (_, i) => at(r0, i / n)), ...Array.from({ length: n + 1 }, (_, i) => at(r1, 1 - i / n))];
  P.prism(name, [ring], z, h);
}

/** Четирите дъги на балюстрадата с проходи по осите и цветните лехи зад тях. */
function balustrade(P) {
  P.own('paving', new THREE.CylinderGeometry(11.9, 11.9, 0.06, 72).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, 0.03));
  for (const [a, b] of [[17, 83], [97, 165], [195, 263], [277, 343]]) {
    const R = 11.4;
    sector(P, 'cream', R - 0.24, R + 0.24, a, b, 0.05, 0.3);
    sector(P, 'cream', R - 0.18, R + 0.18, a, b, 0.35, 0.06);
    sector(P, 'cream', R - 0.18, R + 0.18, a, b, 0.99, 0.08);
    sector(P, 'cream', R - 0.23, R + 0.23, a, b, 1.07, 0.09);
    const posts = 6, step = (b - a) / posts;
    for (let i = 0; i <= posts; i++) {
      const q = degToRad(a + i * step), end = i === 0 || i === posts, s = end ? 0.62 : 0.4, [x, y] = [R * Math.sin(q), R * Math.cos(q)];
      P.turned('cream', x, y, 0.05, s, s, 1.14, -q);
      P.turned('cream', x, y, 1.19, s + 0.1, s + 0.1, 0.08, -q);
      if (end) P.hip('cream', x, y, 1.27, s, s, 0.16, 0.12, 0.12, -q);
      if (i === posts) continue;
      for (let j = 1; j < 7; j++) { const t = degToRad(a + (i + 0.06 + j * 0.126) * step); P.at('cream', baluster, R * Math.sin(t), R * Math.cos(t), 0.41); }
    }
    sector(P, 'soil', R + 0.4, R + 2.7, a + 1.5, b - 1.5, 0, 0.16);
    sector(P, 'hedge', R + 0.5, R + 0.95, a + 2, b - 2, 0.1, 0.42);
    sector(P, 'hedge', R + 2.3, R + 2.65, a + 2, b - 2, 0.1, 0.32);
  }
}

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  balustrade(P);
  pedestal(P);
  body.add(P.build());
  for (const name of ['rider', 'frieze', 'panels', 'laurel']) body.add(cast.mesh(name));
  lettering(body, [{ text: 'ЦАРЮ ОСВОБОДИТЕЛЮ', size: 0.36 }, { text: 'ПРИЗНАТЕЛНА БЪЛГАРИЯ', size: 0.36 }], side(0, 4.165, 2.95), 3.3, 0.72, { color: '#d3a748', font: 'bold {}px Georgia, "Times New Roman", serif' });
  return group;
}
