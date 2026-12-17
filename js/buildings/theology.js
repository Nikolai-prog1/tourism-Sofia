// Богословски факултет на Софийския университет (арх. Йордан Миланов, 1907–1914), на
// пл. „Св. Неделя“. Охра с тухлени арки и пояси от цветни плочки в неовизантийски стил.
import { band, bays, building, outline } from './kit.js?v=6785295';

const AXIS = -13.2;
export const view = { bearing: 200, pitch: 60, maxZoom: 18.9 };

const palette = {
  wall: '#d8a646', trim: '#ead2a0', brick: '#8e4632', tile: '#a24c37', blue: '#3e5370', base: '#7b6f62',
  roof: '#a0553f', glass: { color: '#2f3a40', roughness: 0.35 }, dark: '#2b2a28',
};

const EAVE = 19.6;

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  for (const f of outline(P, plan[0], 1.5)) {
    band(f, 'base', 0, 0.9, 0.2);
    band(f, 'trim', 6.3, 0.35, 0.25);
    // Пояси от цветни плочки над втория и третия етаж.
    for (const z of [10.6, 15.0]) {
      band(f, 'tile', z, 0.55, 0.06);
      for (const u of bays(f.length, 0.9, 0.3)) f.box('blue', u, 0.08, z + 0.12, 0.35, 0.05, 0.3);
    }
    band(f, 'trim', EAVE - 1.0, 0.35, 0.3);
    band(f, 'brick', EAVE - 0.65, 0.65, 0.75);
    if (f.length < 4) continue;
    for (const u of bays(f.length, 4.4, 2.6)) {
      // Партер: големи арки на магазините.
      f.arch('brick', u, 0.9, 3.9, 5.3, 0, 0.2);
      f.arch('glass', u, 0.9, 3.2, 4.9, 0.08, 0.15);
      // Втори етаж: двойни арки в тухлена рамка.
      f.arch('brick', u, 7.0, 3.0, 3.4, 0, 0.14);
      for (const d of [-0.68, 0.68]) f.arch('glass', u + d, 7.15, 1.05, 3.0, 0.06, 0.12);
      f.column('trim', u, 0.18, 7.15, 0.09, 2.3);
      // Трети етаж: тройни арки.
      for (const d of [-0.95, 0, 0.95]) {
        f.arch('brick', u + d, 11.6, 0.95, 2.7, 0, 0.12);
        f.arch('glass', u + d, 11.7, 0.7, 2.45, 0.05, 0.12);
      }
      // Горен етаж: аркада от малки прозорци.
      for (const d of [-1.1, 0, 1.1]) f.arch('glass', u + d, 16.0, 0.7, 1.9, 0.04, 0.1);
      f.box('trim', u + 2.2, 0.1, 6.65, 0.55, 0.2, EAVE - 7.7);
    }
  }
  P.hip('roof', 0, 1.9, EAVE, 50.6, 24.6, 3.2, 42, 15);

  // Ъгловите фронтони с извити ръбове.
  for (const [a, b] of [[[25.1, -9.8], [25.0, 13.4]], [[-25.4, 13.2], [-25.3, -9.2]]]) {
    const f = P.wall(a, b);
    const u = f.length / 2;
    f.panel('wall', [[-5.5, 0], [5.5, 0], [5.0, 1.6], [3.5, 2.4], [2.4, 3.6], [0, 4.2], [-2.4, 3.6], [-3.5, 2.4], [-5.0, 1.6]].map(([x, z]) => [u + x, EAVE + z]), -0.3, 0.9);
    f.panel('brick', [[-5.8, 0], [5.8, 0], [5.3, 1.7], [3.7, 2.6], [2.5, 3.85], [0, 4.5], [-2.5, 3.85], [-3.7, 2.6], [-5.3, 1.7]].map(([x, z]) => [u + x, EAVE + z]), -0.5, 0.95);
    for (const d of [-1.2, 0, 1.2]) f.arch('glass', u + d, EAVE + 0.8, 0.75, 2.0, 0.62, 0.08);
  }
  for (const [x, y] of [[-14, 9], [12, 9], [-2, -6]]) {
    P.box('brick', x, y, EAVE + 1, 1.0, 1.0, 3.2);
    P.box('trim', x, y, EAVE + 4.2, 1.3, 1.3, 0.25);
  }

}

export const build = building(AXIS, palette, draw);
