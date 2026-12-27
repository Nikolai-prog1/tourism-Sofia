// Гробницата на княз Александър I Батенберг (Херман Майер, 1897). Планът е по кадастралния контур: четири
// ъглови пиластъра със скосени ъгли, стълба към югоизток. Височините са изведени от снимка с възстановена
// камера при кадастрална ширина 8,5 м: корниз на 7,95 м, върхове на арките на 10,4 м, купол до 14,2 м и кръст на 16,5 м.
// Публикуваните 11 м не отговарят на тези пропорции за цялата сграда. Задната фасада е приета като страничните.
import * as THREE from '../../vendor/three/three.module.js';
import { building, lathe } from './kit.js?v=87f05883';
import { casting } from './casting.js?v=87f05883';

const AXIS = -42.4;
const CX = -3.7, CY = 0.25; // средата на тялото в оста на контура
const BASE = 1.95, BAND = 6.15, CORNICE = 7.95;

export const view = { bearing: 285, pitch: 64, maxZoom: 19 };

const palette = {
  stone: { color: '#cdb9a4', roughness: 0.92 },
  trim: { color: '#d6c5b1', roughness: 0.88 },
  joint: { color: '#8d7c6b', roughness: 0.95 },
  podium: { color: '#bfb4a4', roughness: 0.9 },
  steps: { color: '#a9a196', roughness: 0.92 },
  dome: { color: '#b4b82f', roughness: 0.6 },
  seam: { color: '#8f951f', roughness: 0.6 },
  lead: { color: '#31403b', roughness: 0.55, metalness: 0.3 },
  door: { color: '#1f2b2b', roughness: 0.5, metalness: 0.4 },
  glass: { color: '#2b353b', roughness: 0.25, metalness: 0.2 },
};

const cast = casting(new URL('./clay/battenberg.js?v=87f05883', import.meta.url));
export const { prepare } = cast;

const arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), BAND + r * Math.sin(a)]; });
/** Тънка пръчка с малко стени: решетките и сгъвките на купола са стотици. */
const stick = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2);
function rod(P, name, a, b, r) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
  P.add(name, stick, new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), q, new THREE.Vector3(r, r, d.length())));
}
/** Част от пръстен около средата на арката. */
const ring = (f, name, r0, r1, a0, a1, o, depth, n = 24) => f.panel(name, [...arc(r1, a0, a1, n), ...arc(r0, a1, a0, n)], o, depth);

/** Ъглов пиластър: рустика от редове със скосени ъгли, водосточна тръба и корниз с конзоли. */
function pier(P, sx, sy) {
  const shape = [[2.15, 1.9], [4.02, 1.9], [4.45, 2.45], [4.45, 3.6], [3.72, 4.32], [2.55, 4.32], [2.0, 3.75]];
  const at = (out) => {
    const c = [3.3, 3.2], p = shape.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]), k = 1 + out / l; return [CX + sx * (c[0] + (x - c[0]) * k), CY + sy * (c[1] + (y - c[1]) * k)]; });
    return sx * sy > 0 ? p : p.reverse();
  };
  P.prism('podium', [at(0.12)], 0, 0.42);
  P.prism('podium', [at(0.06)], 0.42, BASE - 0.62);
  P.prism('podium', [at(0.13)], BASE - 0.2, 0.12);
  P.prism('trim', [at(0.08)], BASE - 0.08, 0.12);
  P.prism('joint', [at(-0.045)], BASE, CORNICE - BASE);
  const courses = 11, h = (BAND - 0.12 - BASE - 0.04) / courses;
  for (let i = 0; i < courses; i++) P.prism('stone', [at(0)], BASE + 0.04 + i * h, h - 0.045);
  P.prism('trim', [at(0.07)], BAND - 0.12, 0.1);
  P.prism('trim', [at(0.14)], BAND - 0.02, 0.09);
  const top = 3, t = (CORNICE - 0.55 - BAND - 0.07) / top;
  for (let i = 0; i < top; i++) P.prism('stone', [at(0)], BAND + 0.07 + i * t, t - 0.045);
  P.prism('trim', [at(0.03)], CORNICE - 0.55, 0.2);
  for (const [out, z, d] of [[0.12, 0.36, 0.08], [0.36, 0.16, 0.09], [0.44, 0.07, 0.07]]) P.prism('trim', [at(out)], CORNICE - z, d);
  // Конзолите под корниза по трите външни страни.
  for (const [a, b] of [[1, 2], [2, 3], [3, 4], [4, 5]]) {
    const p = at(0.2), i = sx * sy > 0 ? [a, b] : [6 - a, 6 - b], [A, B] = i.map((j) => p[j]), n = Math.max(2, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 0.27));
    const angle = Math.atan2(B[1] - A[1], B[0] - A[0]);
    for (let q = 0; q < n; q++) P.turned('trim', A[0] + (B[0] - A[0]) * (q + 0.5) / n, A[1] + (B[1] - A[1]) * (q + 0.5) / n, CORNICE - 0.29, 0.12, 0.24, 0.13, angle);
  }
  const [px, py] = [CX + sx * 4.17, CY + sy * 4.05];
  P.rod('lead', [px, py, 0.1], [px, py, CORNICE - 0.5], 0.05);
  for (const z of [0.12, 2.2, 4.2, BAND]) P.column('lead', px, py, z, 0.07, 0.07);
  P.hip('lead', px - sx * 0.05, py - sy * 0.05, CORNICE - 0.02, 0.22, 0.22, 0.3, 0.42, 0.42);
}

/** Арката на една фасада: клинове, архиволт, конзоли по дъгата и полуцилиндричен покрив зад нея. */
function vault(f, deep) {
  const n = 19;
  ring(f, 'joint', 2.5, 3.72, 0, Math.PI, -0.5, 0.44);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI, b = (i + 1) / n * Math.PI, g = 0.022;
    ring(f, 'stone', 2.52, 3.1, a + g / 2.8, b - g / 2.8, -0.5, 0.5, 3);
    ring(f, 'stone', 3.13, 3.72, a + (i % 2 ? g / 3.4 : -0.0) + g / 3.4, b - g / 3.4, -0.5, 0.5, 3);
  }
  for (const [r0, r1, o] of [[2.28, 2.52, -0.1], [2.34, 2.46, -0.04], [2.42, 2.53, 0.03]]) ring(f, 'trim', r0, r1, 0, Math.PI, -0.5, 0.5 + o, 30);
  const low = 0.4;
  ring(f, 'trim', 3.7, 3.86, low, Math.PI - low, -0.5, 0.58);
  ring(f, 'trim', 3.92, 4.06, low, Math.PI - low, -0.5, 0.9);
  ring(f, 'trim', 4.06, 4.2, low, Math.PI - low, -0.5, 0.98);
  for (let i = 0; i < 27; i++) {
    const a = low + 0.06 + i / 26 * (Math.PI - 2 * low - 0.12), d = 0.024;
    ring(f, 'trim', 3.8, 3.94, a - d, a + d, -0.1, 0.42, 1);
  }
  // Ниските краища на покрива са къси, за да не влизат в съседната фасада.
  ring(f, 'stone', 3.7, 4.12, low + 0.26, Math.PI - low - 0.26, -deep, deep - 0.4, 28);
  for (const a of [low - 0.05, Math.PI - low - 0.26]) ring(f, 'stone', 3.7, 3.94, a, a + 0.31, -0.95, 0.55, 6);
}

/** Страничните и задната фасада: полукръгъл прозорец с решетка над сляпо пано между йонийски пиластри. */
function flank(f) {
  f.box('podium', 0, -0.45, 0, 5.2, 0.7, BASE - 0.2).box('podium', 0, -0.4, 0, 5.2, 0.72, 0.42).box('trim', 0, -0.38, BASE - 0.2, 5.2, 0.76, 0.2);
  f.box('stone', 0, -0.62, BASE, 5.2, 0.5, BAND - BASE);
  for (const x of [-1.02, 0, 1.02]) f.box('joint', x * 1.3, -0.1, 0.42, 0.014, 0.012, BASE - 0.62);
  for (const s of [-1, 1]) {
    f.box('trim', s * 1.62, -0.33, BASE, 0.42, 0.18, 0.16).box('trim', s * 1.62, -0.34, BASE + 0.16, 0.32, 0.14, 2.78);
    f.box('trim', s * 1.29, -0.33, BASE + 0.1, 0.1, 0.14, 2.6).box('trim', s * 1.14, -0.35, BASE + 0.1, 0.05, 0.08, 2.45);
  }
  f.box('trim', 0, -0.33, BASE + 2.62, 2.68, 0.14, 0.12).box('trim', 0, -0.31, BASE + 2.74, 2.9, 0.2, 0.07);
  f.box('trim', 0, -0.3, 5.12, 4.7, 0.3, 0.22).box('trim', 0, -0.28, 5.34, 4.7, 0.34, 0.04).box('stone', 0, -0.31, 5.38, 4.7, 0.28, 0.36);
  for (let i = -22; i <= 22; i++) f.box('trim', i * 0.103, -0.1, 5.76, 0.06, 0.12, 0.09);
  f.box('trim', 0, -0.22, 5.74, 4.7, 0.3, 0.12).box('trim', 0, -0.12, 5.86, 4.72, 0.44, 0.12).box('trim', 0, -0.16, 5.98, 4.72, 0.36, BAND - 5.98 + 0.03);
  // Прозорецът: пръчки по мрежа и диагонали.
  f.panel('glass', arc(2.3, 0, Math.PI, 28), -0.5, 0.05);
  ring(f, 'door', 2.16, 2.3, 0, Math.PI, -0.46, 0.09, 28);
  f.box('door', 0, -0.41, BAND, 4.56, 0.09, 0.1);
  const step = 0.56, inside = (x, z) => Math.hypot(x, z) < 2.2;
  for (let i = -3; i <= 3; i++) { const x = i * step, h = Math.sqrt(2.2 ** 2 - x * x); f.box('door', x, -0.42, BAND, i % 2 ? 0.035 : 0.055, 0.06, h); }
  for (let j = 1; j < 4; j++) { const z = j * step, w = 2 * Math.sqrt(2.2 ** 2 - z * z); f.box('door', 0, -0.42, BAND + z, w, 0.06, j % 2 ? 0.035 : 0.055); }
  for (let i = -4; i < 4; i++) for (let j = 0; j < 4; j++) {
    const [x, z] = [i * step, j * step];
    if (![[x, z], [x + step, z], [x, z + step], [x + step, z + step]].every(([a, b]) => inside(a, b))) continue;
    for (const [p, q, r, s] of [[x, z, x + step, z + step], [x + step, z, x, z + step]]) { const [a, b] = [f.point(p, -0.42), f.point(r, -0.42)]; rod(f.parts, 'door', [...a, BAND + q], [...b, BAND + s], 0.014); }
  }
}

/** Лицето: портал с две йонийски колони, фронтон, бронзова двукрила врата и гладък тимпан над тях. */
function front(f) {
  f.box('stone', 0, -0.62, 0, 5.2, 0.5, BASE);
  for (const s of [-1, 1]) f.box('stone', s * 1.7, -0.6, BASE, 1.8, 0.5, BAND - BASE);
  f.box('stone', 0, -0.6, BASE + 3.02, 2, 0.5, BAND - BASE - 3.02);
  f.panel('stone', arc(2.32, 0, Math.PI, 28), -0.6, 0.18);
  // Рамката и крилата; дясното е открехнато.
  for (const s of [-1, 1]) f.box('trim', s * 0.86, -0.42, BASE, 0.2, 0.34, 3.0).box('trim', s * 0.75, -0.46, BASE, 0.08, 0.28, 2.92);
  f.box('trim', 0, -0.42, BASE + 2.9, 1.92, 0.34, 0.2).box('glass', 0, -1.3, BASE, 1.5, 0.05, 2.9);
  for (const s of [-1, 1]) {
    const leaf = s < 0 ? f.wall(-0.71, -0.62, 0, -0.62) : f.wall(0.0, -0.62 - 0.02, 0.69, -0.62);
    leaf.box('door', 0.355, -0.03, BASE, 0.7, 0.05, 2.9);
    for (let i = 0; i < 5; i++) {
      const z = BASE + 0.14 + i * 0.55;
      leaf.box('lead', 0.355, 0.012, z, 0.56, 0.03, 0.035).box('lead', 0.355, 0.012, z + 0.46, 0.56, 0.03, 0.035).box('lead', 0.09, 0.012, z, 0.035, 0.03, 0.49).box('lead', 0.62, 0.012, z, 0.035, 0.03, 0.49);
      for (const [a, b] of [[0.1, 0.61], [0.61, 0.1]]) { const p = leaf.point(a, 0.018), q = leaf.point(b, 0.018); rod(leaf.parts, 'lead', [...p, z + 0.03], [...q, z + 0.46], 0.014); }
      leaf.sphere('lead', 0.355, 0.03, z + 0.245, 0.05, 0.02, 0.05);
    }
  }
  for (const s of [-1, 1]) {
    f.box('trim', s * 1.24, -0.02, BASE, 0.62, 0.6, 0.12).column('trim', s * 1.24, -0.02, BASE + 0.12, 0.27, 0.08).column('trim', s * 1.24, -0.02, BASE + 0.2, 0.235, 0.06);
    f.shape('trim', shaft, s * 1.24, -0.02, BASE + 0.26, [1, 1, 1]);
    f.box('trim', s * 1.24, -0.3, BASE, 0.44, 0.14, 2.95);
  }
  const z = 4.97;
  f.box('trim', 0, -0.08, z, 3.1, 0.62, 0.16).box('trim', 0, -0.06, z + 0.16, 3.12, 0.66, 0.05).box('stone', 0, -0.09, z + 0.21, 3.06, 0.6, 0.3);
  for (let i = -15; i <= 15; i++) f.box('trim', i * 0.1, 0.26, z + 0.53, 0.06, 0.1, 0.08);
  f.box('trim', 0, -0.05, z + 0.51, 3.16, 0.66, 0.1).box('trim', 0, 0.04, z + 0.61, 3.6, 0.8, 0.08);
  f.gable('stone', 0, z + 0.69, 3.36, 0.86, -0.3, 0.56);
  f.panel('trim', [[-1.86, z + 0.69], [-1.62, z + 0.69], [0, z + 1.5], [1.62, z + 0.69], [1.86, z + 0.69], [0, z + 1.66]], -0.3, 0.76);
  for (const s of [-1, 1]) for (let i = 1; i < 14; i++) f.box('trim', s * i * 0.112, 0.3, z + 1.44 - i * 0.0575, 0.055, 0.08, 0.07);
}

const shaft = lathe([[0.225, 0], [0.222, 0.5], [0.213, 1.2], [0.19, 2.5]], 24);

/** Куполът: осмостранен барабан, жълто-зелени ламаринени полета със сгъвки и тъмен фенер. */
function dome(P) {
  const octagon = (r) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; });
  P.prism('lead', [octagon(3.68)], 7, 4.05);
  P.prism('trim', [octagon(3.84)], 11.05, 0.12);
  P.prism('trim', [octagon(4.0)], 11.17, 0.13);
  const Z = 11.3, R = 3.82, H = 2.9, rows = 12;
  const line = (t) => { const a = t * 1.32; return [R * Math.cos(a), Z + H * Math.sin(a) / Math.sin(1.32)]; };
  for (let i = 0; i < 8; i++) {
    const a0 = (i + 0.5) * Math.PI / 4, a1 = a0 + Math.PI / 4, position = [], index = [];
    const at = (r, s) => [CX + r * ((1 - s) * Math.cos(a0) + s * Math.cos(a1)), CY + r * ((1 - s) * Math.sin(a0) + s * Math.sin(a1))];
    for (let j = 0; j <= rows; j++) { const [r, z] = line(j / rows); for (const s of [0, 0.5, 1]) position.push(...at(r, s), z); }
    for (let j = 0; j < rows; j++) for (let k = 0; k < 2; k++) { const a = j * 3 + k; index.push(a, a + 1, a + 4, a, a + 4, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    P.own('dome', g, new THREE.Matrix4());
    for (const s of [0, 0.2, 0.4, 0.6, 0.8]) {
      for (let j = 0; j < rows; j++) { const [r, z] = line(j / rows), [q, w] = line((j + 1) / rows); rod(P, s ? 'seam' : 'lead', [...at(r + (s ? 0 : 0.01), s), z], [...at(q + (s ? 0 : 0.01), s), w], s ? 0.018 : 0.055); }
    }
  }
  // Фенерът: разширена осмостранна площадка с конзоли и акротерии.
  const base = (points) => lathe(points, 8).rotateZ(Math.PI / 8);
  P.at('lead', base([[1.12, 0], [1.05, 0.16], [0.78, 0.24], [0.76, 0.5], [0.84, 0.54], [0.86, 0.62], [1.2, 0.72], [1.22, 0.82], [1.04, 0.88], [0.62, 0.95], [0.6, 1.0], [0, 1.0]]), CX, CY, 14.1);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; P.turned('lead', CX + 0.9 * Math.cos(a), CY + 0.9 * Math.sin(a), 14.62, 0.22, 0.07, 0.17, a); }
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4, m = new THREE.Matrix4().makeRotationZ(a).setPosition(CX + 1.16 * Math.cos(a), CY + 1.16 * Math.sin(a), 14.9);
    P.own('lead', new THREE.SphereGeometry(1, 8, 8).scale(0.06, 0.1, 0.2).translate(0, 0, 0.12), m);
    P.own('lead', new THREE.SphereGeometry(1, 8, 6).scale(0.05, 0.17, 0.07).translate(0, 0, 0.04), m);
  }
}

/** Стълбата с 13 стъпала между плътни парапети. */
function stairs(P) {
  const n = 13, x0 = CX + 4.3, x1 = 5.75, run = (x1 - x0) / n, half = 2.55;
  P.box('steps', (x0 + CX + 3.6) / 2, CY, 0, x0 - CX - 3.6 + 0.5, 2 * half, BASE);
  for (let i = 0; i < n; i++) {
    const top = BASE * (n - i) / (n + 1), x = x0 + i * run;
    P.box('steps', x + run / 2, CY, 0, run, 2 * half, top - 0.035);
    P.box('podium', x + run / 2 + 0.02, CY, top - 0.035, run + 0.04, 2 * half, 0.035);
  }
  for (const s of [-1, 1]) {
    // Профилът на парапета: равен до сградата, наклонен покрай стъпалата, нисък блок долу.
    const f = s > 0 ? P.wall([0, CY + 3.35], [-1, CY + 3.35]) : P.wall([0, CY - 3.35], [1, CY - 3.35]), k = s > 0 ? -1 : 1;
    const line = [[0.35, 0], [6.15, 0], [6.15, 0.78], [5.35, 0.78], [1.75, 2.5], [0.35, 2.5]].map(([x, z]) => [k * x, z]);
    f.panel('podium', s > 0 ? line.reverse() : line, -0.78, 0.76);
    const cap = [[0.3, 2.5], [1.78, 2.5], [5.4, 0.78], [6.2, 0.78], [6.2, 0.88], [5.42, 0.88], [1.82, 2.61], [0.3, 2.61]].map(([x, z]) => [k * x, z]);
    f.panel('trim', s > 0 ? cap.reverse() : cap, -0.82, 0.84);
    for (const x of [1.75, 3.2, 4.6]) f.box('joint', k * x, 0, 0.1, 0.014, 0.012, Math.max(0.4, 2.3 - (x - 1.75) * 0.48));
  }
}

function draw(P) {
  P.box('stone', CX, CY, 0, 5.2, 5.2, 7.2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pier(P, sx, sy);
  const walls = [P.wall([CX + 4.0, CY], [CX + 4.0, CY + 1]), P.wall([CX, CY + 3.85], [CX - 1, CY + 3.85]), P.wall([CX - 4.0, CY], [CX - 4.0, CY - 1]), P.wall([CX, CY - 3.85], [CX + 1, CY - 3.85])];
  walls.forEach((f, k) => {
    vault(f, 3.0);
    if (k) flank(f); else front(f);
  });
  dome(P);
  stairs(P);
  return (body) => {
    for (const name of ['bronze', 'stone']) {
      const part = cast.mesh(name);
      part.position.set(CX, CY, 0);
      body.add(part);
    }
  };
}

export const build = building(AXIS, palette, draw);
