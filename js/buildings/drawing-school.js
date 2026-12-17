// Държавно рисувално училище, днес Национална художествена академия (ул. „Шипка“ 1).
// Червена мазилка с бели корнизи, двойни арковидни прозорци с барокови фронтончета
// и кула с купол. Главната фасада е на юг, към градината „Св. Климент Охридски“: среден ризалит
// с извит щит в източната част и кулата отпред на западното крило (квадратът 6 × 6 м в контура),
// сверено по снимки 01 и 05 и по картата на OpenStreetMap.
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = -15.2;
export const view = { bearing: 20, pitch: 60, maxZoom: 19 };

const palette = {
  wall: '#b5524a', trim: '#f2ece0', base: '#a39b8f', roof: { color: '#7d9686', roughness: 0.55 },
  glass: { color: '#2b3438', roughness: 0.35 }, chimney: '#c9c1b2', metal: { color: '#8a8f86', metalness: 0.5, roughness: 0.4 },
};

const EAVE = 13;

/** Двоен арковиден прозорец (бифора) с бяла рамка и извито фронтонче над него. */
function bifora(f, u, z, h, crown) {
  f.arch('trim', u, z - 0.15, 2.6, h + 0.5, 0, 0.1);
  for (const d of [-0.6, 0.6]) window(f, u + d, z, 0.9, h, { top: 'arch', sill: false, o: 0.06 });
  f.box('trim', u, 0.12, z - 0.35, 2.9, 0.3, 0.2);
  if (!crown) return;
  f.panel('trim', [[-1.6, 0], [1.6, 0], [1.4, 0.5], [0.8, 0.9], [0, 1.1], [-0.8, 0.9], [-1.4, 0.5]].map(([x, y]) => [u + x, z + h + 0.45 + y]), 0, 0.2);
  f.sphere('trim', u, 0.1, z + h + 1.75, 0.18);
}

function facade(f, P) {
  band(f, 'base', 0, 1.4, 0.2);
  band(f, 'trim', 1.4, 0.2, 0.25);
  band(f, 'trim', 6.0, 0.45, 0.22);
  band(f, 'trim', EAVE - 0.9, 0.9, 0.6);
  for (let k = 0.5; k < f.length - 0.3; k += 0.7) f.box('trim', k, 0.4, EAVE - 1.15, 0.25, 0.3, 0.25);
  if (f.length < 3.5) return;
  for (const u of [0.35, f.length - 0.35]) f.box('trim', u, 0.05, 1.4, 0.7, 0.14, EAVE - 2.3);
  const us = bays(f.length, 3.6, 2.2);
  us.forEach((u, i) => {
    window(f, u, 2.0, 1.1, 2.4, { top: 'seg', o: 0.04 });
    const centre = Math.abs(u - f.length / 2) < 2.2 || i === 0 || i === us.length - 1;
    bifora(f, u, 7.0, 2.9, centre && us.length > 2);
  });
}

function draw(P, plan) {
  const ring = plan[0];

  P.prism('wall', plan, 0, EAVE);
  for (const f of outline(P, ring, 2)) facade(f, P);
  P.hip('roof', -0.3, 2.9, EAVE, 31.2, 11.8, 3.4, 20, 1.2);
  P.hip('roof', -8.8, -7, EAVE, 13.2, 11.8, 2.6, 2, 3);
  for (const [x, y] of [[-9, 2.9], [-2, 5.6], [5, 0.2], [11, 2.9], [-13.6, -4.5]]) {
    P.box('chimney', x, y, EAVE + 1.5, 1.0, 1.0, 3.0);
    P.box('trim', x, y, EAVE + 4.5, 1.2, 1.2, 0.25);
  }

  // Средният ризалит към градината (на юг) с извит щит.
  const mid = P.wall([2.4, -2.8], [9.2, -2.8]);
  mid.box('wall', 3.4, -0.1, 0, 6.8, 0.6, EAVE + 0.4);
  band(mid, 'trim', EAVE - 0.6, 0.9, 0.9);
  band(mid, 'base', 0, 1.4, 0.45);
  band(mid, 'trim', 6.0, 0.45, 0.45);
  for (const u of [0.3, 6.5]) mid.box('trim', u, 0.3, 1.4, 0.6, 0.2, EAVE - 2.0);
  bifora(P.wall([2.4, -3.02], [9.2, -3.02]), 3.4, 7.0, 3.1, false);
  mid.sphere('trim', 3.4, 0.3, 11.8, 0.55, 0.1, 0.55);
  mid.panel('wall', [[0, 0], [6.8, 0], [6.8, 1.0], [5.6, 1.6], [4.6, 2.5], [3.4, 2.9], [2.2, 2.5], [1.2, 1.6], [0, 1.0]].map(([x, z]) => [x, EAVE + 0.4 + z]), 0.1, 0.6);
  mid.panel('trim', [[-0.2, 0], [7.0, 0], [7.0, 1.15], [5.7, 1.8], [4.6, 2.75], [3.4, 3.15], [2.2, 2.75], [1.1, 1.8], [-0.2, 1.15]].map(([x, z]) => [x, EAVE + 0.4 + z]), 0.05, 0.5);
  mid.sphere('trim', 3.4, 0.45, EAVE + 1.6, 0.6, 0.1, 0.6);
  mid.arch('trim', 3.4, 0, 2.4, 3.8, 0.4, 0.15);
  mid.arch('glass', 3.4, 0.2, 1.8, 3.4, 0.5, 0.1);
  for (const u of [1.9, 4.9]) mid.column('trim', u, 0.7, 0, 0.2, 4.4);
  mid.box('trim', 3.4, 0.8, 4.4, 4.0, 0.8, 0.35);

  // Кулата с купол и фенер, издадена пред западното крило.
  const [tx, ty] = [-8.8, -9.6];
  P.box('wall', tx, ty, 0, 6.0, 6.0, EAVE + 2.6);
  const h = 3.0;
  for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]]) {
    const f = P.wall([tx + a[0], ty + a[1]], [tx + b[0], ty + b[1]]);
    band(f, 'trim', EAVE + 2.6, 0.8, 0.3);
    f.panel('trim', [[-2.4, 0], [2.4, 0], [1.9, 0.9], [1.0, 1.6], [0, 1.9], [-1.0, 1.6], [-1.9, 0.9]].map(([x, z]) => [f.length / 2 + x, EAVE + 3.4 + z]), 0, 0.3);
    f.sphere('trim', f.length / 2, 0.2, EAVE + 4.3, 0.45, 0.1, 0.45);
    f.sphere('glass', f.length / 2, 0.25, EAVE + 4.3, 0.3, 0.1, 0.3);
    window(f, f.length / 2, EAVE - 0.5, 1.0, 2.2, { top: 'arch', sill: false, o: 0.05 });
    band(f, 'base', 0, 1.4, 0.2);
    band(f, 'trim', 6.0, 0.45, 0.22);
    band(f, 'trim', EAVE - 0.9, 0.5, 0.3);
    for (const u of [0.3, f.length - 0.3]) f.box('trim', u, 0.05, 1.4, 0.6, 0.14, EAVE + 1.2);
    window(f, f.length / 2, 2.0, 1.1, 2.4, { top: 'seg', o: 0.04 });
    bifora(f, f.length / 2, 7.0, 2.9, false);
  }
  P.dome('roof', tx, ty, EAVE + 3.4, 3.3, 3.8, [[1, 0], [0.97, 0.3], [0.8, 0.65], [0.5, 0.9], [0.25, 1]], 24);
  P.dome('trim', tx, ty, EAVE + 7.15, 0.85, 1.1, [[1, 0], [1, 0.75], [0.6, 0.8], [0.3, 1], [0, 1]], 12);
  P.rod('metal', [tx, ty, EAVE + 8.2], [tx, ty, EAVE + 9.7], 0.06);
  P.box('metal', tx, ty, EAVE + 9.2, 0.08, 0.7, 0.08);

}

export const build = building(AXIS, palette, draw);
