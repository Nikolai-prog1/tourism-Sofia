// Докторският паметник (1882–1884): пресечена пирамида от грубо одялани блокове с имената на загиналите
// медици, увенчана със саркофаг. Височина 10 м, лице на запад (регистър на паметниците на София); посоката и
// площадката 9,5 × 9,5 м са от OSM. Деленето по височина е по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, lathe } from './kit.js?v=a4b34140';
import { casting } from './casting.js?v=a4b34140';
import { lettering, side } from './clay/ornament.js?v=a4b34140';

const FACE = 276.6;
const W = 6.3, D = 6.0; // цокълът: ширина по лицето и дълбочина
const FLOOR = 0.3, STONES = 2.36;
const COURSES = [0.7, 0.61, 0.59, 0.54, 0.52, 0.5, 0.48, 0.46];

export const view = { bearing: 118, pitch: 66, zoom: 19.2 };

const palette = {
  granite: { color: '#a59d90', roughness: 0.8 },
  plinth: { color: '#b1a590', roughness: 0.85 },
  sandstone: { color: '#a99c86', roughness: 0.97 },
  shade: { color: '#6d6353', roughness: 1 },
  joint: { color: '#7f7668', roughness: 0.95 },
};

const bronze = casting(new URL('./clay/doctors.js?v=a4b34140', import.meta.url));
export const { prepare } = bronze;

// Имена, които се четат на снимките на паметника.
const NAMES = [['К. М. ВОЙЦЕХОВСКІЙ', 'И. А. ВИСНЕВСКІЙ', 'І. Л. ВИЛЬНЯНСКІЙ'], ['В. М. ГЛУХОВЪ', 'М. Т. ГАВРИЛОВЪ', 'К. И. ВЯЗАНКОВЪ'], ['С. КОВАЛЬСКІЙ', 'С. ЗАРУБИНЪ', 'П. КОКУШКИНЪ'],
  ['И. ЖУКОВЪ', 'И. ИВАНОВЪ', 'П. ИВАНОВЪ'], ['Д. ЕРМИНЪ', 'М. БОЖИНЪ', 'В. ДЕМИНЪ'], ['І. КАЧАРОВСКІЙ', 'М. ЮШИНЪ', 'М. ШИЛОВЪ']];

const noise = (x, y, s) => Math.sin(x * 9.1 + s * 3.7 + 2 * Math.sin(y * 6.3 + s)) * Math.sin(y * 11.3 - s * 1.9 + 1.6 * Math.sin(x * 5.1));

/** Колко излиза грубата лицева страна в точка (x, z) от блок w × h. */
function relief(x, z, w, h, depth, seed) {
  const edge = Math.max(0, Math.min((w / 2 - Math.abs(x)) / 0.1, Math.min(z, h - z) / 0.085, 1));
  return depth * (0.3 + Math.sqrt(edge) * (0.5 + 0.2 * noise(x, z, seed)));
}

/** Каменен блок с груба лицева страна: връща геометрия с x по стената, z нагоре и y навън. */
function roughBlock(w, h, depth, seed) {
  // Крайните редове на мрежата са страничните стени на блока, прибрани навътре в ядрото.
  const nx = Math.max(5, Math.round(w / 0.13)) + 2, nz = 8, position = [], index = [];
  const clamp = (v) => Math.min(1, Math.max(0, v));
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = clamp((i - 1) / (nx - 2)), v = clamp((j - 1) / (nz - 2)), x = (u - 0.5) * w, z = v * h;
      const back = i === 0 || i === nx || j === 0 || j === nz;
      const wobble = 0.018 * noise(z * 2 + x, x * 2, seed + 4), side = i <= 1 || i >= nx - 1, end = j <= 1 || j >= nz - 1;
      position.push(x * (1 - 0.022 / w) + (side ? wobble : 0), back ? -0.12 : relief(x, z, w, h, depth, seed), z + (end ? wobble : 0));
      if (!i || !j) continue;
      const d = j * (nx + 1) + i, c = d - 1, b = d - nx - 1, a = b - 1;
      index.push(...((i + j) % 2 ? [a, d, b, a, c, d] : [a, c, b, b, c, d]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function pyramid(P, plates) {
  let z = STONES, seed = 1;
  COURSES.forEach((h, c) => {
    const t = c / (COURSES.length - 1), w = 5.75 + (3.2 - 5.75) * t, d = 5.45 + (3.05 - 5.45) * t;
    P.box('shade', 0, 0, z, w - 0.14, d - 0.14, h);
    for (let k = 0; k < 4; k++) {
      const [wide, out] = k % 2 ? [d, w / 2] : [w, d / 2];
      // Ъгловите блокове се редуват: веднъж излизат на едната страна, веднъж на другата.
      const length = wide + ((k + c) % 2 ? 0.2 : -0.02), n = Math.max(4, Math.round(length / 1.12)) - (c % 2 && length > 4 ? 1 : 0);
      const cuts = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? i / n : (i + 0.24 * noise(i, c, k + 2)) / n));
      for (let i = 0; i < n; i++) {
        const a = (cuts[i] - 0.5) * length, b = (cuts[i + 1] - 0.5) * length, depth = 0.17 + 0.03 * noise(i, k, c);
        const m = side(k, out - 0.03, z + 0.012, -(a + b) / 2);
        P.own('sandstone', roughBlock(b - a - 0.02, h - 0.02, depth, seed), m);
        if (k === 0 && Math.abs(a + b) / 2 < 0.5 && c === 2) continue; // тук е плочката
        plates.push({ m, w: b - a - 0.02, h: h - 0.02, depth, seed, text: seed++ % NAMES.length });
      }
    }
    z += h;
  });
  return z;
}

/** Всички врязани имена са една мрежа с обща картина. */
function names(plates) {
  const canvas = document.createElement('canvas'), rows = NAMES.length;
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d'), step = canvas.height / rows;
  ctx.fillStyle = '#4d4335';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(step * 0.23)}px "Times New Roman", serif`;
  NAMES.forEach((lines, r) => lines.forEach((line, i) => ctx.fillText(line, 256, step * (r + (i + 0.5) / 3), 500)));
  const position = [], normal = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  // Надписът следва релефа на камъка, затова е ситна мрежа върху лицето на блока.
  for (const { m, w, h, depth, seed, text } of plates) {
    n.setFromMatrixColumn(m, 1);
    const nx = Math.max(6, Math.round(w / 0.11)), nz = 6;
    const put = (i, j) => {
      const u = i / nx, t = j / nz, x = (u - 0.5) * (w - 0.18), z = 0.075 + t * (h - 0.15);
      v.set(x, relief(x, z, w, h, depth, seed) + 0.012, z).applyMatrix4(m);
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      uv.push(1 - u, 1 - (text + 1 - t) / rows);
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) put(i + a, j + b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
}

const capital = lathe([[0.2, 0], [0.215, 0.03], [0.205, 0.06], [0.24, 0.1], [0.3, 0.17], [0.31, 0.19]], 20);
const shaft = lathe([[0.27, 0], [0.27, 0.05], [0.245, 0.08], [0.24, 0.12], [0.2, 0.84], [0.2, 0.86]], 20);

/** Саркофагът: четири ъглови колони, пана с имена на битки и двускатен капак с фронтони. */
function sarcophagus(P, body, z) {
  P.hip('granite', 0, 0, z, 3.42, 3.3, 0.1, 3.5, 3.38);
  P.box('granite', 0, 0, z + 0.1, 3.5, 3.38, 0.34);
  P.hip('granite', 0, 0, z + 0.44, 3.06, 2.94, 0.36, 2.74, 2.62);
  P.box('granite', 0, 0, z + 0.8, 2.72, 2.6, 0.12);
  z += 0.92;
  P.box('granite', 0, 0, z, 1.86, 1.8, 1.05);
  for (const [k, text] of ['ПЛЕВНА', 'ШИПКА', 'ПЛОВДИВЪ', 'МЕЧКА'].entries()) {
    const out = k % 2 ? 0.93 : 0.9;
    for (const [u, v, w, h] of [[0, 0.06, 1.24, 0.07], [0, 0.92, 1.24, 0.07], [0.6, 0.06, 0.06, 0.92], [-0.6, 0.06, 0.06, 0.92]]) {
      P.own('granite', new THREE.BoxGeometry(w, 0.06, h).translate(u, 0.02, v + h / 2), side(k, out, z));
    }
    lettering(body, [{ text, size: 0.62 }], side(k, out, z + 0.52), 1.02, 0.36, { color: '#26231f', font: 'bold {}px "Arial Narrow", Arial, sans-serif', lift: 0.012 });
  }
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      P.at('granite', shaft, x * 1.02, y * 0.98, z);
      P.at('granite', capital, x * 1.02, y * 0.98, z + 0.8);
      P.box('granite', x * 1.02, y * 0.98, z + 0.98, 0.64, 0.64, 0.09);
    }
  }
  z += 1.07;
  P.box('granite', 0, 0, z, 2.7, 2.58, 0.2);
  P.hip('granite', 0, 0, z + 0.2, 2.72, 2.6, 0.14, 2.94, 2.82);
  P.box('granite', 0, 0, z + 0.34, 2.94, 2.82, 0.2);
  // Билото е напред-назад: фронтоните са на лицето и на гърба, с кръст в средата.
  P.hip('granite', 0, 0, z + 0.54, 2.94, 2.82, 0.44, 0.02, 2.82);
  for (const k of [0, 2]) {
    const m = side(k, 1.41, z + 0.6), arm = new THREE.Shape([[-0.03, 0.03], [-0.055, 0.17], [0.055, 0.17], [0.03, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (let i = 0; i < 4; i++) {
      const g = new THREE.ExtrudeGeometry(arm, { depth: 0.05, bevelEnabled: false }).rotateZ(i * Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0.045, 0.1);
      P.own('shade', g, m);
    }
  }
}

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette), plates = [];
  // Площадката е с две стъпала по средата на всяка страна, между ниски каменни кубове.
  P.box('granite', 0, 0, 0, 9.5, 9.5, FLOOR);
  for (let i = -3; i <= 3; i++) {
    P.box('joint', i * 1.3, 0, FLOOR, 0.015, 9.46, 0.003);
    P.box('joint', 0, i * 1.3, FLOOR, 9.46, 0.015, 0.003);
  }
  for (let k = 0; k < 4; k++) {
    const m = side(k, 4.75, 0);
    P.own('granite', new THREE.BoxGeometry(4.2, 0.36, 0.15).translate(0, 0.18, 0.075), m);
    for (const s of [-1, 1]) {
      P.own('plinth', new THREE.BoxGeometry(0.95, 0.95, 0.6).translate(s * 2.62, 0.05, 0.3), m);
      P.own('plinth', new THREE.CylinderGeometry(0.02, 0.672, 0.14, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(s * 2.62, 0.05, 0.67), m);
    }
  }
  // Гладкият цокъл от два реда.
  P.box('granite', 0, 0, FLOOR, W + 0.3, D + 0.3, 0.12);
  P.box('plinth', 0, 0, FLOOR + 0.12, W, D, 0.66);
  P.hip('plinth', 0, 0, FLOOR + 0.78, W + 0.02, D + 0.02, 0.1, W - 0.22, D - 0.22);
  P.box('plinth', 0, 0, FLOOR + 0.88, W - 0.22, D - 0.22, 1.02);
  P.box('plinth', 0, 0, FLOOR + 1.9, W - 0.12, D - 0.12, STONES - FLOOR - 1.9);
  for (const [z, h, w, d, n] of [[FLOOR + 0.13, 0.64, W, D, 6], [FLOOR + 0.9, 0.99, W - 0.22, D - 0.22, 5]]) {
    for (let i = 1; i < n; i++) {
      P.box('joint', w * (i / n - 0.5), 0, z, 0.014, d + 0.004, h);
      P.box('joint', 0, d * (i / n - 0.5), z, w + 0.004, 0.014, h);
    }
  }
  P.box('joint', 0, 0, FLOOR + 1.39, W - 0.214, D - 0.214, 0.012);
  const top = pyramid(P, plates);
  sarcophagus(P, body, top);
  body.add(P.build(), names(plates));
  const emblem = bronze.mesh('emblem');
  // Плочката е в третия и четвъртия ред на лицето.
  emblem.position.set(0, 2.56, STONES + 1.32);
  body.add(emblem);
  lettering(body, [{ text: 'МЕДИЦИНСКИМЪ ЧИНАМЪ', size: 0.27, y: 0.2 }, { text: 'ПОГИБШИМЪ ВЪ ТУРЕЦКУЮ ВОЙНУ', size: 0.27, y: 0.52 }, { text: '1877 — 1878', size: 0.23, y: 0.84 }],
    side(0, D / 2 - 0.11, FLOOR + 1.4), 3.5, 0.92, { color: '#2c2823', font: 'bold {}px "Arial Narrow", Arial, sans-serif' });
  return group;
}
