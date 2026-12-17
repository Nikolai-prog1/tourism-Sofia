// Народно събрание (арх. Константин Йованович, 1884). Главната фасада гледа към
// пл. „Народно събрание“ (−Y в собствената ос). Мерки по кадастралния контур и по снимки.
import { band, bays, building, inscription, outline, window } from './kit.js?v=6785295';

const AXIS = -24.5;
export const view = { bearing: 26, pitch: 62, maxZoom: 18.9 };

const palette = {
  wall: '#ece6d6', trim: '#e1d8c3', shade: '#d2c9b4', base: '#c9c2b2', roof: '#5e6b67',
  dome: { color: '#4d6a5c', roughness: 0.6, metalness: 0.2 }, glass: { color: '#46545a', roughness: 0.35 },
  wood: '#8a5631', granite: '#9f9b93', bronze: { color: '#4a4739', roughness: 0.55, metalness: 0.3 }, iron: '#2e3333',
};

const WING = 10;       // корниз на крилата
const PORTAL = 12.2;   // атика над входа
const HALL = 14.8;     // корниз на залата
const ATTIC = 17.2;    // атика на залата

function draw(P, plan) {
  const ring = plan[0];

  // Основният обем по кадастралния контур, с цокъл, междуетажен пояс и корниз по всички стени.
  P.prism('wall', [ring], 0, WING);
  for (const f of outline(P, ring, 0.6)) {
    band(f, 'base', 0, 1.25, 0.22);
    band(f, 'trim', 6.35, 0.3, 0.16);
    band(f, 'trim', WING - 0.75, 0.35, 0.3);
    band(f, 'trim', WING - 0.4, 0.4, 0.55);
    if (f.length < 7 || f.mid[1] < -28) continue;
    // Странични и задна фасада: долу прозорци с триъгълни фронтони, горе квадратни.
    for (const u of bays(f.length, 4.7, 2.4)) {
      window(f, u, 2.0, 1.45, 3.1, { top: 'tri', ears: true });
      window(f, u, 7.15, 1.05, 0.9, { sill: false });
    }
  }
  P.hip('roof', 1.2, 4, WING, 44.6, 69, 1.6, 40, 64.5);

  // Централен вход: портал с три арки, надпис и урни.
  P.box('wall', -0.1, -37.1, 0, 12.4, 14.2, PORTAL);
  P.box('wall', 0, -33.8, 0, 15.6, 7.6, 11);
  const portal = P.wall([-6.3, -44.2], [6.1, -44.2]);
  band(portal, 'base', 0, 1.6, 0.25);
  for (const u of [3.05, 6.2, 9.35]) {
    portal.arch('trim', u, 1.6, 2.75, 5.55, 0, 0.18);
    portal.arch('glass', u, 5.3, 2.2, 1.75, 0.04, 0.18);
    portal.box('wood', u, 0.12, 1.6, 2.2, 0.16, 3.75);
    portal.box('trim', u, 0.2, 5.25, 2.3, 0.1, 0.12);
    window(portal, u, 8.55, 1.25, 0.75, { sill: false });
  }
  for (const u of [0.45, 4.65, 7.75, 11.95]) {
    portal.box('trim', u, 0.2, 1.6, u === 0.45 || u === 11.95 ? 0.9 : 0.7, 0.4, 5.9);
    portal.box('shade', u, 0.25, 7.3, 1.0, 0.5, 0.35);
  }
  band(portal, 'trim', 7.5, 0.55, 0.3);
  band(portal, 'trim', 9.85, 0.6, 0.6);
  band(portal, 'shade', 10.45, 1.75, 0.15, 1.8, 10.6);
  band(portal, 'trim', PORTAL - 0.25, 0.3, 0.45);
  for (const u of [0.6, 2.4, 10, 11.8]) portal.urn('bronze', u, -0.4, PORTAL, 1.05);

  // Стълбище, гранитни постаменти и фенери.
  for (let i = 0; i < 8; i++) P.box('granite', -0.1, -44.2 - (8 - i) * 0.21, i * 0.2, 13.6 - i * 0.1, (8 - i) * 0.42, 0.2);
  for (const x of [-7.6, 7.4]) {
    P.box('granite', x, -46.2, 0, 1.7, 3.6, 1.65);
    P.rod('iron', [x, -46.6, 1.65], [x, -46.6, 5.4], 0.1);
    for (const s of [-1, 0, 1]) {
      P.rod('iron', [x, -46.6, 4.9], [x + s * 0.55, -46.6 + (s ? 0 : -0.55), 5.25], 0.05);
      P.world.sphere('glass', x + s * 0.55, -46.6 + (s ? 0 : -0.55), 5.55, 0.2, 0.2, 0.3);
    }
  }

  // Крила и ъглови павилиони на главната фасада.
  for (const [a, b, kind] of [
    [[-22.8, -32.1], [-14.7, -32.3], 'pavilion'], [[-14.6, -29.9], [-7.7, -30.1], 'wing'],
    [[7.8, -30.8], [15.1, -31.0], 'wing'], [[15.0, -33.6], [23.3, -33.9], 'pavilion'],
  ]) {
    const f = P.wall(a, b);
    if (kind === 'pavilion') {
      window(f, f.length / 2, 2.0, 1.55, 3.2, { top: 'tri', ears: true });
      window(f, f.length / 2, 7.15, 1.1, 0.9, { sill: false });
      for (const u of [0.35, f.length - 0.35]) f.box('trim', u, 0.12, 1.25, 0.7, 0.24, WING - 2);
    } else {
      for (const [u, top] of [[f.length * 0.3, a[0] < 0 ? 'tri' : 'cornice'], [f.length * 0.72, a[0] < 0 ? 'cornice' : 'tri']]) {
        window(f, u, 2.0, 1.4, 3.1, { top, ears: top === 'tri' });
        window(f, u, 7.15, 1.05, 0.9, { sill: false });
      }
    }
  }

  // Високата зала зад входа: прозорци по двойки, атика, кулички и арка с герба.
  P.box('wall', 0, -5, WING, 29.6, 50, HALL - WING);
  P.box('trim', 0, -5, HALL - 0.5, 30.4, 50.8, 0.5);
  P.box('wall', 0, -5, HALL, 29, 49.4, ATTIC - HALL - 0.3);
  P.box('trim', 0, -5, ATTIC - 0.35, 29.6, 50, 0.35);
  P.hip('roof', 0, -5, ATTIC, 28.6, 49, 1.4, 22, 42);
  const hall = [P.wall([-14.8, -30], [14.8, -30]), P.wall([14.8, -30], [14.8, 20]), P.wall([14.8, 20], [-14.8, 20]), P.wall([-14.8, 20], [-14.8, -30])];
  hall.forEach((f, side) => {
    band(f, 'trim', WING, 0.5, 0.25);
    const pairs = side % 2 ? bays(f.length, 6.2, 4) : [3.9, f.length - 3.9];
    for (const u of pairs) {
      for (const d of [-0.85, 0.85]) window(f, u + d, 11.1, 1.15, 2.75, { sill: false });
      f.box('trim', u, 0.14, 10.9, 3.2, 0.2, 0.2);
      f.box('trim', u, 0.16, 13.95, 3.3, 0.3, 0.25);
    }
    for (const u of bays(f.length, 3.2, 1.2)) f.box('shade', u, 0.08, HALL + 0.35, 2.1, 0.08, 1.4);
  });
  const front = hall[0];
  // Арка с герба над атиката.
  front.segment('wall', 14.8, ATTIC - 0.3, 5.6, 1.1, 2.1, -0.35, 0.7);
  front.segment('trim', 14.8, ATTIC + 0.8, 6.1, 0.1, 2.25, -0.37, 0.82);
  // Гербът: щит с лъв, корона и два поддържащи лъва.
  front.panel('bronze', [[-0.75, 0], [0.75, 0], [0.75, 1.1], [0.4, 1.35], [0, 1.4], [-0.4, 1.35], [-0.75, 1.1]].map(([u, z]) => [u, z + ATTIC + 0.35]), 0.35, 0.12, 14.8);
  front.panel('bronze', [[-0.55, 0], [0.55, 0], [0.45, 0.35], [0.3, 0.2], [0, 0.42], [-0.3, 0.2], [-0.45, 0.35]].map(([u, z]) => [u, z + ATTIC + 1.85]), 0.35, 0.12, 14.8);
  for (const s of [-1, 1]) front.sphere('bronze', 14.8 + s * 1.2, 0.42, ATTIC + 1.0, 0.38, 0.15, 0.8);
  P.rod('iron', [0, -5, ATTIC + 1.4], [0, -5, ATTIC + 6.5], 0.06);
  P.box('dome', 0.65, -5, ATTIC + 5.4, 1.2, 0.04, 0.8);
  for (const u of [8.6, 11.2, 18.4, 21.0]) front.urn('bronze', u, 0.4, ATTIC, 1.0);
  // Ъглови кулички със зелени куполчета.
  for (const x of [-13.6, 13.6]) for (const y of [-28.8, 18.8]) {
    P.box('wall', x, y, ATTIC - 0.3, 2.4, 2.4, 1.2);
    P.box('trim', x, y, ATTIC + 0.9, 2.7, 2.7, 0.3);
    P.dome('dome', x, y, ATTIC + 1.2, 1.05, 1.35);
    P.box('dome', x, y, ATTIC + 2.5, 0.35, 0.35, 0.45);
    P.world.sphere('dome', x, y, ATTIC + 3.05, 0.18);
  }

  return (body) => {
    inscription(body, portal, 'СЪЕДИНЕНИЕТО ПРАВИ СИЛАТА', 6.2, 0.18, 11.32, 8.4, 0.85, '#5f4b2d');
  };
}

export const build = building(AXIS, palette, draw);
