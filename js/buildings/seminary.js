// Софийска духовна семинария „Св. Йоан Рилски“ (арх. Йордан Миланов, 1903) с църквата
// „Св. Иван Рилски“. Главният корпус гледа на север (+Y в собствената ос) с централния
// ризалит, стълбището и извития фронтон; църквата с камбанарията е в западния край.
import * as THREE from 'three';
import { band, bays, building, outline, spread, window } from './kit.js?v=6785295';

const AXIS = 4.3;
export const view = { bearing: 180, pitch: 60, maxZoom: 18.4 };

const palette = {
  wall: '#efdfa6', trim: '#f7f0dc', red: '#9a3b2e', base: '#9b9286', roof: '#8e4b3b',
  glass: { color: '#2f3a40', roughness: 0.35 }, wood: '#6f482c', slate: { color: '#55606a', roughness: 0.6 },
  metal: { color: '#b39a5a', metalness: 0.6, roughness: 0.35 },
};

const EAVE = 14.2;

/** Червено-бели ивици по ъглите (квадри). */
function quoins(f, u, top, w = 1.0) {
  for (let z = 0.9, i = 0; z < top - 0.6; z += 0.6, i++) f.box(i % 2 ? 'trim' : 'red', u, 0.08, z, w, 0.18, 0.6);
}

function draw(P, cadastre) {
  // Контурът без църквата (южния край на западното крило под y = -21.4).
  const ring = cadastre[0].map(([x, y]) => [x, Math.max(y, -21.4)])
    .filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05);

  // Корпусът на семинарията по кадастралния контур.
  P.prism('wall', [ring], 0, EAVE);
  for (const f of outline(P, ring, 1.2)) {
    if (f.mid[1] < -21) continue;
    band(f, 'base', 0, 1.6, 0.2);
    band(f, 'trim', 5.9, 0.3, 0.15);
    band(f, 'red', 9.8, 0.25, 0.12);
    band(f, 'trim', EAVE - 0.8, 0.8, 0.55);
    if (f.length < 3) continue;
    quoins(f, 0.5, EAVE - 0.8);
    quoins(f, f.length - 0.5, EAVE - 0.8);
    for (const u of bays(f.length, 3.4, 2)) {
      window(f, u, 2.4, 1.2, 2.3, { top: 'seg' });
      window(f, u, 6.7, 1.25, 2.7, { top: 'arch' });
      f.arch('red', u, 6.55, 1.9, 3.15, -0.02, 0.06);
      window(f, u, 10.6, 1.2, 2.2, { top: 'arch' });
    }
  }
  P.hip('roof', 45.4, 10.4, EAVE, 110.5, 13.5, 3.0, 104, 1);
  P.hip('roof', 0, -2, EAVE, 19.4, 39, 3.0, 1, 33);
  for (const x of [8.7, 82.2]) P.hip('roof', x, 13, EAVE, 10.4, 17.6, 3.2, 1, 10);
  for (const x of [6, 22, 35, 58, 70, 95]) for (const y of [7, 14]) {
    P.box('red', x, y, EAVE + 1.2, 0.8, 0.8, 2.6);
    P.box('trim', x, y, EAVE + 3.8, 1.0, 1.0, 0.2);
  }

  // Централният ризалит: извит фронтон с кръст в медальон, три арки с балкон, вход и стълбище.
  P.box('wall', 45.55, 24.5, 0, 11.4, 17.2, EAVE + 1.6);
  P.hip('roof', 45.55, 22, EAVE + 1.6, 12.2, 19, 2.8, 4, 12);
  for (const f of [P.wall([39.85, 33.1], [39.85, 16]), P.wall([51.25, 16], [51.25, 33.1])]) {
    band(f, 'base', 0, 1.6, 0.2);
    band(f, 'trim', 5.9, 0.3, 0.15);
    band(f, 'red', 9.8, 0.25, 0.12);
    band(f, 'trim', EAVE + 0.6, 0.9, 0.5);
    for (const u of [3.2, 6.6, 10.4, 13.8]) {
      window(f, u, 2.4, 1.2, 2.3, { top: 'seg' });
      window(f, u, 6.7, 1.25, 2.7, { top: 'arch' });
      f.arch('red', u, 6.55, 1.9, 3.15, -0.02, 0.06);
      window(f, u, 10.6, 1.2, 2.2, { top: 'arch' });
    }
  }
  const mid = P.wall([51.3, 33.1], [39.8, 33.1]);
  quoins(mid, 0.55, EAVE + 1.4, 1.1);
  quoins(mid, mid.length - 0.55, EAVE + 1.4, 1.1);
  band(mid, 'base', 0, 1.6, 0.25);
  band(mid, 'trim', EAVE + 0.6, 0.9, 0.5);
  const c = mid.length / 2;
  mid.panel('wall', [[-5.7, 0], [5.7, 0], [5.7, 1.0], [4.4, 1.5], [3.3, 2.7], [1.7, 3.5], [0, 3.8], [-1.7, 3.5], [-3.3, 2.7], [-4.4, 1.5], [-5.7, 1.0]].map(([x, z]) => [c + x, EAVE + 1.5 + z]), -0.4, 0.8);
  mid.panel('trim', [[-6.0, 0], [6.0, 0], [6.0, 1.15], [4.6, 1.7], [3.4, 2.95], [1.8, 3.75], [0, 4.05], [-1.8, 3.75], [-3.4, 2.95], [-4.6, 1.7], [-6.0, 1.15]].map(([x, z]) => [c + x, EAVE + 1.5 + z]), -0.5, 0.82);
  mid.sphere('red', c, 0.45, EAVE + 3.4, 0.95, 0.1, 0.95);
  mid.sphere('trim', c, 0.5, EAVE + 3.4, 0.75, 0.1, 0.75);
  mid.box('red', c, 0.58, EAVE + 3.0, 0.16, 0.06, 0.8);
  mid.box('red', c, 0.58, EAVE + 3.45, 0.6, 0.06, 0.16);
  for (const u of [c - 2.9, c, c + 2.9]) {
    mid.arch('red', u, 6.4, 2.4, 3.9, 0, 0.1);
    window(mid, u, 6.6, 1.7, 3.4, { top: 'arch', sill: false });
  }
  mid.box('trim', c, 0.7, 6.1, 10, 1.4, 0.3);
  for (let k = 0; k < 18; k++) mid.box('trim', c - 4.6 + k * 0.54, 1.25, 6.4, 0.1, 0.1, 0.9);
  for (const u of [c - 3.6, c - 2.2, c + 2.2, c + 3.6]) mid.box('trim', u, 0.2, 1.6, 0.5, 0.4, 4.5);
  mid.arch('trim', c, 1.6, 2.6, 4.0, 0, 0.18);
  mid.arch('wood', c, 1.6, 1.9, 3.6, 0.12, 0.12);
  for (let i = 0; i < 10; i++) mid.box('base', c, 0.4 + (10 - i) * 0.3, i * 0.16, 9.5, (10 - i) * 0.6, 0.16);
  for (const u of [c - 5.0, c + 5.0]) mid.box('base', u, 3.4, 0, 1.0, 5.6, 2.2);

  // Църквата „Св. Иван Рилски“: кораб, апсида на изток и камбанария над входа на запад.
  P.box('wall', -1.6, -28.3, 0, 23.4, 13.4, 10.5);
  P.gableRoof('roof', -1.6, -28.3, 10.5, 24.2, 14.2, 4.4);
  P.at('wall', apse, 9.6, -30.3, 4.4, [3.6, 3.6, 8.8]);
  P.dome('roof', 9.6, -30.3, 8.8, 3.8, 2.4);
  for (const f of [P.wall([9.9, -21.6], [-13.3, -21.6]), P.wall([-13.3, -35.0], [9.9, -35.0])]) {
    band(f, 'base', 0, 1.0, 0.2);
    band(f, 'trim', 10.1, 0.45, 0.35);
    quoins(f, f.length - 0.4, 10.1, 0.8);
    for (const u of spread(6.5, f.length - 3, 4)) {
      f.arch('red', u, 4.4, 1.9, 3.9, 0.02, 0.08);
      window(f, u, 4.6, 1.3, 3.4, { top: 'arch', sill: false, o: 0.06 });
    }
  }
  const T = [-11.9, -28.3];
  P.box('wall', T[0], T[1], 0, 6.8, 7.2, 17.5);
  const west = P.wall([T[0] - 3.4, T[1] + 3.6], [T[0] - 3.4, T[1] - 3.6]);
  quoins(west, 0.4, 17.3, 0.8);
  quoins(west, west.length - 0.4, 17.3, 0.8);
  const m = west.length / 2;
  for (const u of [m - 1.6, m + 1.6]) west.column('trim', u, 1.6, 0, 0.22, 3.8);
  west.box('trim', m, 0.9, 3.8, 4.2, 1.9, 0.5);
  west.gable('trim', m, 4.3, 4.6, 1.3, 0, 1.9);
  west.gable('roof', m, 4.45, 4.8, 1.35, -0.05, 2.0);
  west.arch('wood', m, 0.3, 1.6, 3.2, 0.05, 0.1);
  west.arch('red', m, 7.6, 3.0, 4.6, 0, 0.1);
  for (const d of [-0.8, 0, 0.8]) west.arch('glass', m + d, 7.9, 0.6, d ? 3.2 : 3.8, 0.06, 0.08);
  west.box('trim', m, 0, 12.8, 6.8, 0.3, 0.35);
  for (let k = 0; k < 14; k++) west.box('trim', m - 3.25 + k * 0.5, 0.25, 12.6, 0.22, 0.2, 0.2);
  P.box('trim', T[0], T[1], 17.5, 6.0, 6.0, 0.45);
  P.box('wall', T[0], T[1], 17.95, 4.6, 4.6, 4.4);
  const h = 2.3;
  for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]]) {
    const f = P.wall([T[0] + a[0], T[1] + a[1]], [T[0] + b[0], T[1] + b[1]]);
    for (const d of [-0.6, 0.6]) {
      f.arch('red', f.length / 2 + d, 18.6, 1.0, 2.9, 0, 0.06);
      f.arch('glass', f.length / 2 + d, 18.7, 0.75, 2.6, 0.04, 0.06);
    }
    f.box('trim', f.length / 2, 0.15, 22.0, 4.9, 0.3, 0.35);
  }
  P.at('slate', apse8, T[0], T[1], 22.35, [2.4, 2.4, 0.7]);
  P.dome('slate', T[0], T[1], 23.05, 2.5, 2.9, [[1, 0], [0.9, 0.4], [0.62, 0.78], [0.25, 0.97], [0, 1]], 8, Math.PI / 8);
  P.rod('metal', [T[0], T[1], 25.8], [T[0], T[1], 28.0], 0.07);
  P.box('metal', T[0], T[1], 27.2, 0.08, 1.0, 0.08);

}

export const build = building(AXIS, palette, draw);

const apse = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2);
const apse8 = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, Math.PI / 8).rotateX(Math.PI / 2);
