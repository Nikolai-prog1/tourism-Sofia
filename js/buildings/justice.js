// Съдебна палата (арх. Никола Лазаров и Пенчо Койчев, 1929–1940). Главната фасада с колонадата
// и двата бронзови лъва гледа към бул. „Витоша“ (+X в собствената ос). Осем вътрешни двора.
import { band, bays, building, inscription, outline, spread, window } from './kit.js?v=6785295';

const AXIS = -11.4;
export const view = { bearing: 258, pitch: 60, maxZoom: 18.4 };

const palette = {
  wall: '#e9e5db', trim: '#f3f0e8', shade: '#d3cdc0', base: '#a8a397', roof: { color: '#6f8a80', roughness: 0.55 },
  glass: { color: '#3c4950', roughness: 0.35 }, door: '#3a3530', granite: '#8f8b84',
  bronze: { color: '#3b3a33', metalness: 0.45, roughness: 0.45 },
};

const BASE = 1.6;
const ENTABLATURE = 16.2;
const TOP = 22.2;

function lion(P, f, u, o) {
  f.box('granite', u, o, 0, 2.2, 4.6, 2.6);
  f.box('granite', u, o, 2.6, 2.5, 4.9, 0.25);
  const z = 2.85;
  f.sphere('bronze', u, o, z + 1.25, 0.75, 1.7, 0.85);
  f.sphere('bronze', u, o + 1.45, z + 2.0, 0.85, 0.75, 0.95);
  f.sphere('bronze', u, o + 2.05, z + 1.95, 0.42, 0.4, 0.42);
  for (const [du, dv] of [[-0.45, -1.1], [0.45, -1.1], [-0.45, 1.15], [0.45, 1.15]]) f.box('bronze', u + du, o + dv, z, 0.32, 0.4, 1.0);
  f.box('bronze', u, o - 1.85, z + 0.5, 0.15, 0.9, 0.15);
}

function draw(P, plan) {

  P.prism('wall', plan, 0, TOP);
  P.prism('roof', plan, TOP, 0.35);
  for (const f of outline(P, plan[0], 2)) {
    band(f, 'base', 0, BASE, 0.3);
    band(f, 'trim', 6.8, 0.35, 0.15);
    band(f, 'shade', ENTABLATURE, 2.0, 0.5);
    band(f, 'trim', ENTABLATURE + 1.7, 0.5, 1.0);
    band(f, 'trim', TOP - 0.45, 0.45, 0.4);
    if (f.length < 5 || f.mid[0] > 60) continue;
    // Странични фасади: пиластри в голям ред, три реда прозорци, арки в атиката.
    for (const u of bays(f.length, 4.7, 2.6)) {
      window(f, u, 2.4, 1.6, 3.4, { top: 'arch' });
      window(f, u, 7.8, 1.5, 2.5, { top: 'cornice' });
      window(f, u, 11.9, 1.5, 2.5);
      window(f, u, ENTABLATURE + 2.6, 1.0, 1.5, { top: 'arch', sill: false });
      f.box('trim', u + 2.35, 0.2, BASE, 1.0, 0.4, ENTABLATURE - BASE);
    }
  }
  plan.slice(1).forEach((ring) => {
    for (const f of outline(P, ring, 3, true)) {
      band(f, 'trim', TOP - 0.4, 0.4, 0.3);
      for (const u of bays(f.length, 3.6, 1.8)) for (const z of [3, 7.8, 11.9, 17.2]) f.box('glass', u, 0.04, z, 1.3, 0.08, 2.2);
    }
  });

  // Главната фасада: дванадесет колони, пет входа с арки, надпис във фриза, лъвовете.
  const front = P.wall([61.1, -32.5], [62.5, 29.7]);
  const columns = spread(4.2, front.length - 4.2, 12);
  front.box('base', front.length / 2, 1.2, 0, front.length - 4, 2.4, BASE);
  columns.forEach((u, i) => {
    front.box('trim', u, 1.1, BASE, 2.0, 2.0, 0.6);
    front.column('trim', u, 1.1, BASE + 0.6, 0.8, 12.9, 'fluted');
    front.box('trim', u, 1.1, BASE + 13.5, 1.8, 1.8, 0.35);
    for (const s of [-1, 1]) front.sphere('trim', u + s * 0.75, 1.75, BASE + 13.3, 0.3, 0.2, 0.3);
    front.box('trim', u, 1.1, BASE + 13.85, 2.1, 2.1, 0.75);
    if (i === columns.length - 1) return;
    const mid = (u + columns[i + 1]) / 2;
    const door = i >= 3 && i <= 7;
    if (door) {
      front.arch('trim', mid, BASE, 3.0, 4.9, 0, 0.25);
      front.arch('door', mid, BASE, 2.3, 4.5, 0.15, 0.15);
    } else {
      window(front, mid, 2.6, 1.6, 3.2, { top: 'arch' });
    }
    window(front, mid, 7.8, 1.7, 2.6, { top: 'cornice' });
    window(front, mid, 11.9, 1.7, 2.6);
    window(front, mid, ENTABLATURE + 2.6, 1.05, 1.5, { top: 'arch', sill: false });
  });
  front.box('shade', front.length / 2, 1.0, ENTABLATURE, front.length - 4, 2.2, 2.0);
  front.box('trim', front.length / 2, 1.2, ENTABLATURE + 1.75, front.length - 3, 2.6, 0.55);
  for (let i = 0; i < 6; i++) front.box('granite', front.length / 2, 2.4 + (6 - i) * 0.25, i * 0.27, 30, (6 - i) * 0.5, 0.27);
  for (const u of [front.length / 2 - 16.5, front.length / 2 + 16.5]) lion(P, front, u, 5.4);

  // Ъглови павилиони на главната фасада.
  for (const [a, b] of [[[51.4, -40.9], [58.0, -39.3]], [[59.8, 36.6], [52.0, 36.8]]]) {
    const f = P.wall(a, b);
    window(f, f.length / 2, 2.4, 1.6, 3.4, { top: 'arch' });
    window(f, f.length / 2, 7.8, 1.5, 2.5, { top: 'tri' });
  }

  return (group) => {
    inscription(group, front, '•  СЪДЕБНА  ПАЛАТА  •', front.length / 2, 2.12, ENTABLATURE + 0.9, 26, 1.3, '#4e4a40');
  };
}

export const build = building(AXIS, palette, draw);
