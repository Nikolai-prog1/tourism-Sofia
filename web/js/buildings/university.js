// Ректорат на Софийския университет „Св. Климент Охридски“ (арх. Анри Бреансон, 1907–1934).
// Централният павилион е ротонда с големия меден купол на заобления югозападен ъгъл, с лице на запад
// към бул. „Васил Левски“; крилата тръгват по „Цар Освободител“ и на север и завършват с малки куполи.
import * as THREE from 'three';
import { band, bays, building, inscription, outline, window } from './kit.js';

const AXIS = -14.7;
export const view = { bearing: 2, pitch: 60, maxZoom: 18.2 };

const palette = {
  wall: '#ece6d8', trim: '#f6f2ea', shade: '#d8cfbd', base: '#b9b2a3', roof: '#7f8b87',
  copper: { color: '#6f9a8a', roughness: 0.5, metalness: 0.15 }, glass: { color: '#3d4a50', roughness: 0.35 },
  door: '#4a3a2c', metal: { color: '#3a403e', metalness: 0.4, roughness: 0.45 },
};

const EAVE = 19;
const drum = new THREE.CylinderGeometry(1, 1, 1, 36).rotateX(Math.PI / 2);
// Ротондата е по дъгата на контура: център и радиус по точките му, лице към FACE (градуси в оста).
const CENTRE = [-10.4, -5.9];
const R = 20.8;
const FACE = 189;
const D = Math.PI / 180;

/** Пръстен от тангентни кутии по дъга около CENTRE: радиус до средата, ширина depth навън. */
function arc(P, name, r, from, to, z, depth, h) {
  const n = Math.max(2, Math.ceil((to - from) / 4));
  const step = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const a = (from + (i + 0.5) * step) * D;
    const w = 2 * r * Math.sin(step * D / 2) + 0.05;
    P.turned(name, CENTRE[0] + r * Math.cos(a), CENTRE[1] + r * Math.sin(a), z, depth, w, h, a);
  }
}

function cornerDome(P, x, y, r) {
  P.box('wall', x, y, 0, r * 2 + 1.6, r * 2 + 1.6, EAVE + 1.4);
  P.box('trim', x, y, EAVE + 1.0, r * 2 + 2.2, r * 2 + 2.2, 0.5);
  P.dome('copper', x, y, EAVE + 1.5, r * 1.35, r * 1.6, [[1, 0], [0.98, 0.25], [0.86, 0.6], [0.6, 0.86], [0.25, 0.98], [0, 1]], 4, Math.PI / 4);
  P.at('trim', drum, x, y, EAVE + 1.5 + r * 1.6 + 0.4, [0.5, 0.5, 0.8]);
  P.rod('metal', [x, y, EAVE + 1.9 + r * 1.6], [x, y, EAVE + 4.5 + r * 1.6], 0.06);
}

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.4);
  for (const f of outline(P, plan[0], 2)) {
    band(f, 'base', 0, 1.4, 0.25);
    band(f, 'trim', 5.2, 0.3, 0.15);
    band(f, 'trim', EAVE - 1.0, 0.35, 0.3);
    band(f, 'trim', EAVE - 0.6, 0.6, 0.7);
    if (f.length < 3.5) continue;
    if (Math.hypot(f.mid[0] - CENTRE[0], f.mid[1] - CENTRE[1]) < R + 3) continue;
    const front = f.mid[1] < -25 && f.mid[0] < 75;
    for (const u of bays(f.length, front ? 3.0 : 3.4, 1.6)) {
      window(f, u, 2.1, 1.25, 2.3, { top: 'cornice' });
      window(f, u, 6.2, 1.3, 2.9, { top: front ? 'seg' : null });
      window(f, u, 10.2, 1.3, 2.7);
      window(f, u, 14.2, 1.2, 2.4);
    }
  }

  // Централният павилион е ротондата на заобления ъгъл към бул. „Васил Левски“ (лице на запад):
  // голям ред колони по дъгата, атика с надпис и сплеснат меден купол.
  const [cx, cy] = CENTRE;
  const at = (deg, r) => [cx + r * Math.cos(deg * D), cy + r * Math.sin(deg * D)];
  const facet = (deg, r, half = 1.5) => P.wall(at(deg - half, r), at(deg + half, r));
  arc(P, 'wall', R - 3, FACE - 54, FACE + 54, EAVE, 6, 3.4);
  arc(P, 'base', R + 0.4, FACE - 52, FACE + 52, 0, 0.8, 1.4);
  for (let i = 0; i < 6; i++) arc(P, 'base', R + 2.6 + i * 0.5, FACE - 22, FACE + 22, 0, 0.5, 1.4 - i * 0.24);
  arc(P, 'shade', R + 1.6, FACE - 40, FACE + 40, 16.2, 2.6, 1.6);
  arc(P, 'trim', R + 1.8, FACE - 41, FACE + 41, 17.8, 3.0, 0.6);
  arc(P, 'trim', R + 0.5, FACE - 52, FACE + 52, EAVE + 2.9, 1.2, 0.5);
  const columns = [-36, -31, -11, 11, 31, 36].map((d) => FACE + d);
  for (const deg of columns) {
    const [x, y] = at(deg, R + 1.6);
    P.box('trim', x, y, 1.4, 1.7, 1.7, 0.5);
    P.column('trim', x, y, 1.9, 0.72, 13.8, 'fluted');
    P.box('trim', x, y, 15.7, 1.9, 1.9, 0.5);
  }
  // Между колоните: три арки на входа, над тях високите арковидни прозорци на актовата зала.
  for (const [deg, door] of [[FACE - 21, true], [FACE, true], [FACE + 21, true], [FACE - 46, false], [FACE + 46, false]]) {
    const f = facet(deg, R, 2);
    const u = f.length / 2;
    if (door) {
      f.arch('trim', u, 1.4, 2.6, 4.2, 0, 0.2);
      f.arch('door', u, 1.4, 2.0, 3.8, 0.12, 0.12);
    } else window(f, u, 2.0, 1.4, 2.8, { top: 'cornice' });
    window(f, u, 6.6, door ? 2.4 : 1.6, door ? 7.6 : 6.0, { top: 'arch' });
    f.box('trim', u, 0.5, 6.0, 3.0, 0.8, 0.25);
  }
  for (const deg of [FACE - 52, FACE + 52]) facet(deg, R, 1).box('trim', 0.6, 0.3, 1.4, 2.2, 0.6, EAVE - 1.4);
  // Сплеснатият купол с овални капандури, фенер и знаме, малко навътре от фасадата.
  const [dx, dy] = at(FACE, -2.5);
  P.dome('wall', dx, dy, EAVE + 3.4, 13.6, 1.0, [[1, 0], [1, 1], [0, 1]], 48);
  P.dome('copper', dx, dy, EAVE + 4.4, 12.8, 7.0, [[1, 0], [0.97, 0.22], [0.87, 0.5], [0.68, 0.76], [0.42, 0.93], [0.16, 0.99], [0, 1]], 48);
  for (let i = 0; i < 6; i++) {
    const a = (FACE + (i - 2.5) * 24) * D;
    const x = dx + 11.0 * Math.cos(a), y = dy + 11.0 * Math.sin(a);
    P.turned('trim', x, y, EAVE + 5.4, 1.6, 0.9, 2.0, a + Math.PI / 2);
    P.turned('glass', x + 0.35 * Math.cos(a), y + 0.35 * Math.sin(a), EAVE + 5.7, 0.9, 0.3, 1.3, a + Math.PI / 2);
  }
  P.at('trim', drum, dx, dy, EAVE + 11.0, [2.0, 2.0, 1.4]);
  P.dome('copper', dx, dy, EAVE + 11.7, 2.3, 1.6);
  P.rod('metal', [dx, dy, EAVE + 13.3], [dx, dy, EAVE + 18.4], 0.07);
  P.box('copper', dx + 0.75, dy, EAVE + 17.2, 1.4, 0.04, 0.9);

  // Двата квадратни павилиона до ротондата и куполите в краищата на крилата.
  for (const [x, y] of [[-17, -21], [-24, 12]]) cornerDome(P, x, y, 3.6);
  for (const [x, y] of [[47, -70], [-22, 80], [67, 78]]) cornerDome(P, x, y, 3.0);

  return (group) => {
    // Надписът върху извитата атика: по дума на всяка плоскост, отляво надясно.
    ['СОФИЙСКИ', 'УНИВЕРСИТЕТ', 'СВ. КЛИМЕНТ', 'ОХРИДСКИ'].forEach((word, i) => {
      const f = facet(FACE - 24 + i * 16, R, 7);
      inscription(group, f, word, f.length / 2, 0.25, EAVE + 1.6, 4.6, 0.9, '#5d584c');
    });
  };
}

export const build = building(AXIS, palette, draw);
