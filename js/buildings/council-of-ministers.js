// Северната страна на Ларгото между ЦУМ и бул. „Дондуков“. Двете кадастрални части
// образуват един корпус около отворения двор. Входът с фронтона гледа към площада.
import { band, bays, building, inscription, outline, spread, window } from './kit.js?v=6785295';

const AXIS = -12.3;
export const view = { bearing: 338, pitch: 54, maxZoom: 17.9 };

const palette = {
  wall: '#ddd7c8', trim: '#ece6d8', shade: '#c8bfaa', roof: '#777c78',
  granite: '#897662', stone: '#ad9983', joint: '#665849', opening: '#302c29',
  glass: { color: '#3e4d59', roughness: 0.38 },
};

const BASE = 6.3;
const ORDER = 17.35;
const EAVE = 26.0;
const PORTICO = 17.2;

function facade(f, entrance) {
  band(f, 'granite', 0, BASE, 0.30);
  for (let z = 0.72; z < BASE; z += 0.76) band(f, 'joint', z, 0.06, 0.32);
  band(f, 'stone', BASE - 0.15, 0.48, 0.51);
  band(f, 'shade', ORDER - 0.22, 0.43, 0.34);
  band(f, 'shade', EAVE - 1.15, 0.47, 0.48);
  band(f, 'trim', EAVE - 0.68, 0.68, 0.88);

  const filledByPortico = (u, margin) => entrance != null && Math.abs(u - entrance) < PORTICO / 2 + margin;
  for (const u of bays(f.length, 5.7, 2.6)) {
    if (filledByPortico(u, 1.7)) continue;
    f.archFrame('stone', u, 0.26, 3.55, 5.22, 0.23, 0.30, 0.17);
    f.arch('opening', u, 0.26, 3.55, 5.22, 0.301, 0.09);
  }

  for (const u of bays(f.length, 3.15, 1.55)) {
    if (filledByPortico(u, 0.7)) continue;
    for (const z of [7.03, 10.38, 13.72]) window(f, u, z, 1.37, 2.04);
    window(f, u, 18.07, 1.27, 2.0);
    window(f, u, 21.43, 1.27, 2.23);
    if (u + 1.85 < f.length && !filledByPortico(u + 1.57, 0.25)) {
      f.box('trim', u + 1.57, 0.18, ORDER + 0.2, 0.67, 0.36, 7.24);
    }
  }
}

function portico(f, mid) {
  f.box('granite', mid, 0.45, 0, PORTICO, 0.92, BASE);
  for (let z = 0.72; z < BASE; z += 0.76) {
    f.box('joint', mid, 0.92, z, PORTICO, 0.05, 0.06);
  }
  f.archFrame('stone', mid, 0.14, 4.46, 5.62, 0.36, 0.94, 0.20);
  f.arch('opening', mid, 0.14, 4.46, 5.62, 0.95, 0.09);
  f.box('stone', mid, 1.01, 0, 5.8, 2.02, 0.18);
  f.box('shade', mid, 0.33, BASE, PORTICO, 0.70, EAVE - BASE);

  for (const u of spread(mid - 6.8, mid + 6.8, 4)) {
    f.box('trim', u, 0.84, BASE + 0.18, 1.18, 1.33, 0.46);
    f.column('trim', u, 0.86, BASE + 0.64, 0.46, 9.00, 'fluted');
    f.box('trim', u, 0.84, ORDER - 1.13, 1.26, 1.35, 0.52);
  }
  for (const u of spread(mid - 4.53, mid + 4.53, 3)) {
    for (const z of [7.03, 10.38, 13.72, 18.38, 21.65]) window(f, u, z, 1.63, 2.15, { o: 0.71 });
    f.box('trim', u, 1.02, 9.70, 2.48, 0.58, 0.17);
  }
  for (const u of spread(mid - 7.42, mid + 7.42, 6)) {
    f.column('trim', u, 0.90, 17.71, 0.38, 6.82, 'fluted');
    f.box('trim', u, 0.88, 24.44, 1.02, 1.20, 0.46);
  }
  f.box('trim', mid, 0.93, 16.75, PORTICO + 0.55, 1.58, 1.0);
  f.box('trim', mid, 0.85, EAVE - 1.03, PORTICO + 0.75, 1.62, 1.03);
  f.gable('shade', mid, EAVE, PORTICO + 0.65, 3.3, -1.1, 2.50);
  f.panel('trim', [
    [-9.3, EAVE - 0.04], [0, EAVE + 3.62], [9.3, EAVE - 0.04],
    [8.44, EAVE - 0.04], [0, EAVE + 3.22], [-8.44, EAVE - 0.04],
  ], 1.40, 0.38, mid);
  f.sphere('trim', mid, 1.46, EAVE + 1.44, 1.45, 0.20, 0.62);
}

function draw(P, plan) {
  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.27);
  const walls = outline(P, plan[0], 1.6);
  const south = walls.find((f) => f.n[1] < -0.9 && f.mid[1] < -50 && f.length > 65);
  const entrance = south && south.length - 14.0;
  for (const f of walls) facade(f, f === south ? entrance : null);
  if (!south) return;
  portico(south, entrance);
  return (group) => {
    inscription(group, south, 'МИНИСТЕРСКИ СЪВЕТ', entrance, 1.75, 17.05, 11.6, 0.68, '#5e5040');
  };
}

export const build = building(AXIS, palette, draw);
