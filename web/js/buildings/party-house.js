// Бившият Партиен дом на Ларгото (арх. Петко Златев, 1955). Главната фасада с колонадата и
// кулата със шпила гледа към пл. „Независимост“ (+X в собствената ос).
import * as THREE from 'three';
import { Parts, band, bays, inscription, localPlan, outline, placed, spread, window } from './kit.js';

const AXIS = -27.8;
export const view = { bearing: 250, pitch: 58, maxZoom: 18.2 };

const palette = {
  wall: '#e7e1d3', trim: '#f2eee5', shade: '#d2cab8', granite: '#5d5a56', roof: '#8a8a85',
  glass: { color: '#3b474d', roughness: 0.35 }, door: '#3c342c', metal: { color: '#2f3434', metalness: 0.5, roughness: 0.4 },
};

const BASE = 6.2;
const EAVE = 27;
const CY = 23.6;
const drum = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2);

function floors(f, top = EAVE) {
  band(f, 'granite', 0, BASE, 0.3);
  band(f, 'shade', BASE, 0.4, 0.35);
  band(f, 'trim', top - 1.4, 0.4, 0.3);
  band(f, 'trim', top - 0.8, 0.8, 0.9);
  for (const u of bays(f.length, 3.2, 1.8)) {
    f.box('glass', u, 0.33, 2.0, 1.3, 0.08, 2.6);
    for (let z = BASE + 1.0; z + 2.0 < top - 1.6; z += 3.35) window(f, u, z, 1.3, 2.0, { top: z < 12 ? 'cornice' : null });
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.3);
  for (const f of outline(P, plan[0], 2.5)) if (f.mid[0] < 74) floors(f);

  // Главната фасада: гранитен цокъл с три арки, шест колони в голям ред и надпис.
  const front = P.wall([75.9, -14.7], [75.9, 62]);
  floors(front);
  P.box('wall', 66, CY, 0, 21, 30, EAVE + 3.6);
  const portico = P.wall([76.6, CY - 15], [76.6, CY + 15]);
  band(portico, 'granite', 0, BASE, 0.4);
  for (const u of [11, 15, 19]) {
    portico.arch('shade', u, 0.6, 3.2, 5.0, 0.35, 0.2);
    portico.arch('door', u, 0.6, 2.4, 4.5, 0.45, 0.15);
  }
  for (let i = 0; i < 5; i++) portico.box('granite', 15, 0.4 + (5 - i) * 0.35, i * 0.15 - 0.15, 16, (5 - i) * 0.7, 0.15);
  const columns = spread(5.2, 24.8, 6);
  columns.forEach((u, i) => {
    portico.box('trim', u, 1.3, BASE + 0.35, 2.2, 2.2, 0.7);
    portico.column('trim', u, 1.3, BASE + 1.05, 0.95, 19.5, 'fluted');
    for (const s of [-1, 1]) portico.sphere('trim', u + s * 0.8, 2.1, BASE + 20.2, 0.36, 0.22, 0.36);
    portico.box('trim', u, 1.3, BASE + 20.55, 2.3, 2.3, 0.5);
    if (i === columns.length - 1) return;
    const mid = (u + columns[i + 1]) / 2;
    for (let z = BASE + 1.0; z < EAVE - 2; z += 3.35) window(portico, mid, z, 1.4, 2.1, { top: z < 12 ? 'cornice' : null });
  });
  for (const u of [1.6, 28.4]) portico.box('trim', u, 0.4, BASE, 3.2, 0.8, EAVE - BASE);
  portico.box('shade', 15, 1.3, EAVE - 0.3, 30.6, 2.6, 2.6);
  portico.box('trim', 15, 1.5, EAVE + 2.3, 31.4, 3.0, 0.7);
  // Кулата: атика с пиластри и статуи по ъглите, фенер и шпил със звездата.
  const T1 = EAVE + 3.6, T2 = T1 + 10.5, T3 = T2 + 5.5;
  P.box('wall', 65, CY, T1, 16.5, 19, T2 - T1);
  P.box('trim', 65, CY, T2 - 0.6, 17.5, 20, 0.9);
  for (const [a, b] of [[[73.25, CY - 9.5], [73.25, CY + 9.5]], [[56.75, CY + 9.5], [56.75, CY - 9.5]], [[56.75, CY - 9.5], [73.25, CY - 9.5]], [[73.25, CY + 9.5], [56.75, CY + 9.5]]]) {
    const f = P.wall(a, b);
    for (const u of spread(1.2, f.length - 1.2, 6)) f.box('trim', u, 0.25, T1, 0.8, 0.5, T2 - T1 - 0.8);
    for (const u of spread(2.8, f.length - 2.8, 5)) window(f, u, T1 + 2.5, 1.2, 4.2, { top: 'cornice' });
  }
  for (const [x, y] of [[73.5, CY - 9.8], [73.5, CY + 9.8], [56.5, CY - 9.8], [56.5, CY + 9.8]]) {
    P.box('trim', x, y, T2 + 0.3, 1.6, 1.6, 1.4);
    P.world.sphere('trim', x, y, T2 + 2.6, 0.55, 0.55, 1.1);
    P.world.sphere('trim', x, y, T2 + 3.9, 0.35);
  }
  P.box('wall', 65, CY, T2 + 0.3, 10, 11, T3 - T2);
  P.box('trim', 65, CY, T3 - 0.3, 11, 12, 0.6);
  for (const [a, b] of [[[70, CY - 5.5], [70, CY + 5.5]], [[60, CY + 5.5], [60, CY - 5.5]], [[60, CY - 5.5], [70, CY - 5.5]], [[70, CY + 5.5], [60, CY + 5.5]]]) {
    const f = P.wall(a, b);
    for (const u of spread(2.6, f.length - 2.6, 3)) window(f, u, T2 + 1.4, 1.1, 2.6, { top: 'arch', sill: false });
  }
  P.at('wall', drum, 65, CY, T3 + 2.5, [3.6, 3.6, 5]);
  P.at('trim', drum, 65, CY, T3 + 5.2, [4.0, 4.0, 0.5]);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4;
    P.turned('glass', 65 + 3.45 * Math.cos(a), CY + 3.45 * Math.sin(a), T3 + 1.2, 1.0, 0.25, 2.6, a + Math.PI / 2);
  }
  P.dome('metal', 65, CY, T3 + 5.45, 3.4, 2.2, [[1, 0], [0.8, 0.5], [0.45, 0.85], [0, 1]], 8, Math.PI / 8);
  P.dome('metal', 65, CY, T3 + 7.5, 0.9, 13, [[1, 0], [0.75, 0.3], [0.45, 0.7], [0.1, 1], [0, 1]], 8);
  P.rod('metal', [65, CY, T3 + 20.5], [65, CY, T3 + 24], 0.07);
  P.box('metal', 65.8, CY, T3 + 22.6, 1.6, 0.04, 1.0);

  return placed(AXIS, P, (group) => {
    inscription(group, portico, 'НАРОДНО  СЪБРАНИЕ', 15, 2.62, EAVE + 1.0, 17, 1.2, '#3f3b33');
  });
}
