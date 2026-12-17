// Западното крило на южната сграда на Ларгото. Главната фасада е към пл. „Света Неделя“.
import { band, bays, building, outline, spread, window } from './kit.js?v=6785295';

const AXIS = -12.8;
export const view = { bearing: 100, pitch: 52, maxZoom: 18.1 };

const palette = {
  wall: '#ded4be', trim: '#ece4d1', shade: '#c4b8a0',
  granite: '#8c735e', joint: '#705c4e', roof: '#777a75',
  glass: { color: '#39454b', roughness: 0.38 },
  canopy: { color: '#566b6c', roughness: 0.42 },
};

const BASE = 5.2;
const ARCADE = 16.75;
const EAVE = 23.4;
const STEP = 3.25;

function facade(f, entrance) {
  band(f, 'granite', 0, BASE, 0.23);
  for (let z = 0.78; z < BASE; z += 0.79) band(f, 'joint', z, 0.05, 0.25);
  band(f, 'shade', BASE, 0.38, 0.33);
  band(f, 'trim', ARCADE - 0.43, 0.30, 0.32);
  band(f, 'shade', EAVE - 1.06, 0.40, 0.39);
  band(f, 'trim', EAVE - 0.66, 0.66, 0.78);

  const street = f.n[0] < -0.75 || Math.abs(f.mid[1]) > 41;
  for (const u of bays(f.length, STEP, 1.4)) {
    if (!entrance) f.box('glass', u, 0.26, 0.75, 1.55, 0.07, 3.0);
    for (const z of [6.45, 9.75, 13.05]) window(f, u, z, 1.35, 1.86);
    if (street) {
      f.arch('shade', u, ARCADE, 2.64, 5.38, 0.025, 0.12);
      f.archFrame('trim', u, ARCADE, 2.64, 5.38, 0.17, 0.14, 0.16);
      window(f, u, ARCADE + 0.48, 1.30, 2.22, { o: 0.14 });
      f.box('glass', u, 0.17, ARCADE + 2.96, 1.08, 0.05, 1.36);
    } else {
      window(f, u, ARCADE + 0.63, 1.40, 1.92);
      window(f, u, ARCADE + 3.19, 1.24, 1.54);
    }
  }
}

function draw(P, plan) {
  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.34);
  const walls = outline(P, plan[0], 1.65);
  const front = walls.find((f) => f.n[0] < -0.88 && Math.abs(f.mid[1]) < 2 && f.length > 8);
  for (const f of walls) facade(f, f === front);

  if (!front) return;
  // Остъкленият вход и козирката са в отстъпа между двата ризалита.
  const mid = front.length / 2;
  front.box('glass', mid, 0.26, 0.16, 10.1, 0.10, 4.12);
  for (const u of spread(mid - 4.9, mid + 4.9, 7)) {
    front.box('shade', u, 0.32, 0.16, 0.14, 0.24, 4.15);
  }
  front.box('granite', mid, 1.08, 0, 10.6, 2.1, 0.16);
  front.box('canopy', mid, 2.25, 4.12, 12.7, 4.5, 0.16);
  front.box('trim', mid, 4.48, 4.11, 12.8, 0.13, 0.31);
  for (const u of spread(mid - 6, mid + 6, 8)) front.box('shade', u, 2.28, 4.10, 0.12, 4.5, 0.24);
  for (const u of [mid - 5.5, mid + 5.5]) front.column('shade', u, 4.1, 0.15, 0.105, 4.05);
}

export const build = building(AXIS, palette, draw);
