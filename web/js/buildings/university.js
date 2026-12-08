// Ректорат на Софийския университет „Св. Климент Охридски“ (арх. Анри Бреансон, 1907–1934).
// Централният павилион с големия меден купол гледа към ъгъла на бул. „Цар Освободител“ и
// бул. „Васил Левски“ (−Y в собствената ос); двете крила завиват в дъга и завършват с малки куполи.
import * as THREE from 'three';
import { Parts, band, bays, inscription, localPlan, outline, placed, spread, window } from './kit.js';

const AXIS = -14.7;
export const view = { bearing: 2, pitch: 60, maxZoom: 18.2 };

const palette = {
  wall: '#ece6d8', trim: '#f6f2ea', shade: '#d8cfbd', base: '#b9b2a3', roof: '#7f8b87',
  copper: { color: '#6f9a8a', roughness: 0.5, metalness: 0.15 }, glass: { color: '#3d4a50', roughness: 0.35 },
  door: '#4a3a2c', metal: { color: '#3a403e', metalness: 0.4, roughness: 0.45 },
};

const EAVE = 19;
const drum = new THREE.CylinderGeometry(1, 1, 1, 36).rotateX(Math.PI / 2);
const CENTRE = [45, -66];

function cornerDome(P, x, y, r) {
  P.box('wall', x, y, 0, r * 2 + 1.6, r * 2 + 1.6, EAVE + 1.4);
  P.box('trim', x, y, EAVE + 1.0, r * 2 + 2.2, r * 2 + 2.2, 0.5);
  P.dome('copper', x, y, EAVE + 1.5, r * 1.35, r * 1.6, [[1, 0], [0.98, 0.25], [0.86, 0.6], [0.6, 0.86], [0.25, 0.98], [0, 1]], 4, Math.PI / 4);
  P.at('trim', drum, x, y, EAVE + 1.5 + r * 1.6 + 0.4, [0.5, 0.5, 0.8]);
  P.rod('metal', [x, y, EAVE + 1.9 + r * 1.6], [x, y, EAVE + 4.5 + r * 1.6], 0.06);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.4);
  for (const f of outline(P, plan[0], 2)) {
    band(f, 'base', 0, 1.4, 0.25);
    band(f, 'trim', 5.2, 0.3, 0.15);
    band(f, 'trim', EAVE - 1.0, 0.35, 0.3);
    band(f, 'trim', EAVE - 0.6, 0.6, 0.7);
    if (f.length < 3.5) continue;
    const front = f.mid[1] < -25 && f.mid[0] < 75;
    for (const u of bays(f.length, front ? 3.0 : 3.4, 1.6)) {
      window(f, u, 2.1, 1.25, 2.3, { top: 'cornice' });
      window(f, u, 6.2, 1.3, 2.9, { top: front ? 'seg' : null });
      window(f, u, 10.2, 1.3, 2.7);
      window(f, u, 14.2, 1.2, 2.4);
    }
  }

  // Централният павилион: колонада в голям ред, атика с надпис и сплеснат меден купол.
  const [cx, cy] = CENTRE;
  P.box('wall', cx, cy, 0, 26, 24, EAVE + 3.4);
  const front = P.wall([cx - 13, cy - 12.6], [cx + 13, cy - 12.6]);
  front.box('base', 13, 1.2, 0, 26, 2.4, 1.4);
  for (let i = 0; i < 6; i++) front.box('base', 13, 2.4 + (6 - i) * 0.25, i * 0.24, 16, (6 - i) * 0.5, 0.24);
  const columns = spread(4.2, 21.8, 6);
  columns.forEach((u, i) => {
    front.box('trim', u, 1.2, 1.4, 1.7, 1.7, 0.5);
    front.column('trim', u, 1.2, 1.9, 0.72, 13.8, 'fluted');
    for (const s of [-1, 1]) front.sphere('trim', u + s * 0.66, 1.75, 15.4, 0.3, 0.2, 0.3);
    front.box('trim', u, 1.2, 15.7, 1.9, 1.9, 0.5);
    if (i === columns.length - 1) return;
    const mid = (u + columns[i + 1]) / 2;
    if (i % 2 === 0) {
      front.arch('trim', mid, 1.4, 2.4, 4.0, 0, 0.2);
      front.arch('door', mid, 1.4, 1.8, 3.6, 0.12, 0.12);
    } else window(front, mid, 2.0, 1.4, 2.8, { top: 'cornice' });
    window(front, mid, 6.6, 2.0, 7.6, { top: 'arch' });
    front.box('trim', mid, 0.5, 6.0, 2.8, 0.8, 0.25);
  });
  for (const u of [1.6, 24.4]) front.box('trim', u, 0.3, 1.4, 2.6, 0.6, EAVE - 1.4);
  front.box('shade', 13, 1.2, 16.2, 26, 2.6, 1.6);
  front.box('trim', 13, 1.4, 17.8, 27, 3.0, 0.6);
  front.box('wall', 13, 0.4, 18.4, 26, 1.0, 3.4);
  front.box('trim', 13, 0.6, 21.6, 26.6, 1.4, 0.4);
  for (const u of [4, 22]) front.box('trim', u, 0.8, 18.4, 2.8, 1.2, 3.2);
  // Сплеснатият купол с капандури, фенер и знаме.
  P.box('wall', cx, cy, EAVE + 1.6, 24, 22, 2.4);
  P.dome('copper', cx, cy, EAVE + 4.0, 13.2, 7.0, [[1, 0], [0.97, 0.22], [0.87, 0.5], [0.68, 0.76], [0.42, 0.93], [0.16, 0.99], [0, 1]], 8, Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.38;
    const x = cx + 11.2 * Math.cos(a), y = cy + 11.2 * Math.sin(a);
    if (i > 7) continue;
    P.turned('trim', x, y, EAVE + 5.2, 1.6, 0.9, 2.0, a + Math.PI / 2);
    P.turned('glass', x + 0.35 * Math.cos(a), y + 0.35 * Math.sin(a), EAVE + 5.5, 0.9, 0.3, 1.3, a + Math.PI / 2);
  }
  P.at('trim', drum, cx, cy, EAVE + 12.6, [2.0, 2.0, 1.4]);
  P.dome('copper', cx, cy, EAVE + 13.3, 2.3, 1.6);
  P.rod('metal', [cx, cy, EAVE + 14.9], [cx, cy, EAVE + 20], 0.07);
  P.box('copper', cx + 0.75, cy, EAVE + 18.8, 1.4, 0.04, 0.9);

  // Двата странични павилиона на дъгата и ъгловите куполи на крилата.
  for (const [x, y] of [[-2.5, -40.5], [63.5, -40]]) cornerDome(P, x, y, 3.6);
  for (const [x, y] of [[-22, 80], [67, 78]]) cornerDome(P, x, y, 3.0);

  return placed(AXIS, P, (group) => {
    inscription(group, front, 'СОФИЙСКИ УНИВЕРСИТЕТ  СВ. КЛИМЕНТ ОХРИДСКИ', 13, 1.06, 20.0, 15.5, 0.9, '#5d584c');
  });
}
