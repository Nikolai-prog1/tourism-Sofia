// Покривните тела и билата са снети от ортофотото в оста на кадастралния план.
import * as THREE from '../../vendor/three/three.module.js';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const raise = (p, h) => [p[0], p[1], p[2] + h];
const length = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

function face(vertices, a, b, c) {
  const normalZ = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(normalZ) > 0.00001) vertices.push(...a, ...(normalZ > 0 ? b : c), ...(normalZ > 0 ? c : b));
}

function mesh(P, material, vertices) {
  if (!vertices.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  P.own(material, g, new THREE.Matrix4());
}

function strip(vertices, a, b, width) {
  const horizontal = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (horizontal < 0.00001) return;
  const scale = width / horizontal / 2;
  const x = (b[1] - a[1]) * scale, y = (a[0] - b[0]) * scale;
  const q = [a[0] + x, a[1] + y, a[2]];
  const r = [a[0] - x, a[1] - y, a[2]];
  const s = [b[0] - x, b[1] - y, b[2]];
  const t = [b[0] + x, b[1] + y, b[2]];
  face(vertices, q, r, s);
  face(vertices, q, s, t);
}

function surface([a, b, c, d], u, v, lift) {
  // Дели по A–C, както са триъгълниците на ската.
  const q = u >= v ? b : d;
  return raise(a.map((value, i) => value * (1 - Math.max(u, v)) + q[i] * Math.abs(u - v) + c[i] * Math.min(u, v)), lift);
}

function slope(P, a, b, c, d, material) {
  const skin = [];
  face(skin, a, b, c);
  face(skin, a, c, d);
  if (!skin.length) return;
  mesh(P, material, skin);
  const seams = [];
  const width = length(a, b), top = length(c, d);
  const columns = Math.max(2, Math.round(Math.max(width, top) / 0.74));
  const rows = Math.max(2, Math.round((length(a, d) + length(b, c)) / 1.6));
  const at = (u, v) => surface([a, b, c, d], u, v, 0.041);
  for (let i = 1; i < columns; i++) {
    const u = i / columns;
    strip(seams, at(u, 0), at(u, u), 0.047);
    strip(seams, at(u, u), at(u, top > 0 ? 1 : 0.995), 0.047);
  }
  for (let i = 1; i < rows; i++) {
    const v = i / rows;
    strip(seams, at(0, v), at(v, v), 0.023);
    strip(seams, at(v, v), at(1, v), 0.023);
  }
  mesh(P, material === 'slate' ? 'iron' : 'seam', seams);
}

function hip(P, eaves, crown, assignment, material = 'roof') {
  const slopes = eaves.map((a, i) => {
    const j = (i + 1) % eaves.length;
    return [a, eaves[j], crown[assignment[j]], crown[assignment[i]]];
  });
  for (const points of slopes) slope(P, ...points, material);
  if (crown.length === 2) P.rod(material === 'slate' ? 'iron' : 'seam', crown[0], crown[1], 0.085);
  return slopes;
}

function skylight(P, slope, u) {
  for (const [mat, w, from, to, lift] of [['iron', 0.025, 0.14, 0.255, 0.08], ['sash', 0.022, 0.15, 0.24, 0.12],
    ['glass', 0.019, 0.158, 0.231, 0.144]]) {
    const [a, b, c, d] = [[u - w, from], [u + w, from], [u + w, to], [u - w, to]].map(([x, y]) =>
      surface(slope, x, y, lift));
    const vertices = [];
    face(vertices, a, b, c);
    face(vertices, a, c, d);
    mesh(P, mat, vertices);
  }
}

function chimney(P, x, y, z, w, d, h, angle) {
  P.turned('brick', x, y, z, w, d, h, angle);
  P.turned('seam', x, y, z + h - 0.06, w + 0.13, d + 0.13, 0.12, angle);
  P.turned('brick', x, y, z + h + 0.06, w + 0.20, d + 0.20, 0.12, angle);
  const c = Math.cos(angle), s = Math.sin(angle);
  for (const t of [-0.24, 0.24]) P.turned('iron', x + t * w * c, y + t * w * s, z + h + 0.18, w * 0.26, d * 0.55, 0.022, angle);
}

export function roofs(P, [p, court], eave, northEave, high) {
  const at = (point, z = eave) => [...point, z];
  // Старото Г-образно крило и по-ниската му западна част.
  const southRidge = [[-12.1, -32.4, 15.55], [11.5, -32.25, 16.4]];
  hip(P, [p[19], p[21], p[24], [17.9, -31.3], [9.6, -25.90], p[12], p[13], p[17], p[18]].map((q) => at(q)),
    southRidge, [0, 0, 1, 1, 1, 0, 0, 0, 0]);
  hip(P, [p[40], p[41], p[7], p[8], p[10], [10.6, -32.1]].map((q) => at(q)),
    [[13.32, -30.4, 16.4], [13.4, -10.0, 16.4]], [0, 1, 1, 0, 0, 0]);

  // Двускатният покрив зад тимпана. Билото продължава навътре от центъра на портала.
  const portal = [p[42], p[45], [3.45, 8.32], p[7]].map((q) => at(q, high));
  const peak = at(mix(p[42], p[45], 0.5), 19.40);
  const end = [5.36, 0.70, 19.40];
  slope(P, portal[3], portal[0], peak, end, 'roof');
  slope(P, portal[1], portal[2], end, peak, 'roof');
  P.rod('seam', peak, end, 0.105);
  const back = P.wall(portal[2], portal[3]);
  back.panel('wall', [[0, eave], [back.length, eave], [back.length, high], [back.length / 2, 19.40], [0, high]], -0.10, 0.17);
  for (const [a, b, edge] of [[portal[0], portal[3], eave], [portal[2], portal[1], northEave]]) {
    const f = P.wall(a, b);
    f.panel('wall', [[0, edge - 0.22], [f.length, edge - 0.22], [f.length, high], [0, high]], -0.15, 0.15);
  }

  // Крило към площада, връщане по „Шипка“ и корпусите около вътрешния двор.
  const [squareSlope] = hip(P, [p[46], p[47], [-3.6, 34.8], [-9.3, 25.9], court[4], [3.45, 8.32]].map((q) => at(q, northEave)),
    [[8.0, 13.7, 15.88], [-2.7, 29.6, 16.11]], [0, 1, 1, 1, 0, 0]);
  hip(P, [p[0], p[1], p[2], [-14.1, 24.7], [-8.0, 26.0], [-4.3, 33.25]].map((q) => at(q, northEave)),
    [[-16.2, 27.1, 15.12], [-7.3, 30.5, 15.31]], [1, 0, 0, 0, 1, 1]);
  hip(P, [p[1], p[4], p[5], court[8], court[0], [-14.1, 24.7]].map((q) => at(q, eave - 0.48)),
    [[-18.5, 12.5, 14.65], [-18.7, 27.5, 15.35]], [1, 0, 0, 0, 1, 1]);
  hip(P, [p[6], p[7], [3.45, 8.32], court[6], court[7], p[5]].map((q) => at(q, eave - 0.48)),
    [[-8.8, -3.1, 15.81], [0.8, -1.2, 15.81]], [0, 1, 1, 1, 0, 0]);
  hip(P, [court[0], [-14.1, 24.7], [-9.3, 25.9], court[3], court[2], court[1]].map((q) => at(q, eave - 0.51)),
    [[-11.2, 22.8, 14.7], [-6.0, 22.2, 14.7]], [0, 0, 1, 1, 1, 0]);
  // Тесен светлинник над стълбищния корпус край отворения двор.
  hip(P, [[-12.65, 8.05], [-2.35, 10.74], [-2.83, 12.17], [-13.03, 9.55]].map((q) => at(q, 13.52)),
    [[-12.80, 8.81, 14.08], [-2.72, 11.46, 14.08]], [0, 1, 1, 0], 'slate');

  for (const u of [0.13, 0.30, 0.48, 0.64, 0.81]) skylight(P, squareSlope, u);
  for (const [x, y, z, w, d, h, a] of [
    [10.15, 14.6, 13.65, 1.48, 1.19, 4.7, 0.50], [5.81, 18.2, 14.15, 0.88, 0.76, 1.57, 0.50],
    [3.22, 23.8, 14.95, 0.85, 0.72, 1.16, 0.50], [-0.7, 28.1, 14.8, 0.73, 0.64, 1.19, 0.50],
    [10.1, -1.55, 17.1, 0.72, 0.64, 2.15, 0.27], [13.2, 0.8, 19.3, 0.52, 0.52, 0.99, 0.27],
    [13.82, -15.0, 16.25, 0.81, 0.77, 1.0, 0], [12.5, -26.0, 15.1, 0.75, 0.63, 1.6, 0],
    [-2.8, -33.58, 15.65, 0.68, 0.67, 1.22, 0], [-18.45, 15.25, 14.3, 0.80, 0.73, 1.4, 0],
  ]) chimney(P, x, y, z, w, d, h, a);
}
