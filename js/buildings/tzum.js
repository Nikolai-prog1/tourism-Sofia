// ЦУМ (арх. Коста Николов и колектив, 1956). Блок 45 × 101 м между бул. „Княгиня Мария Луиза“
// (запад, главната дълга фасада) и Ларгото. Гранитен рустикован цокъл с дълбоки арки, четири етажа
// с пиластри между прозорците, горен етаж с арковидни прозорци и тежък корниз. По снимките 01–05.
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = -12.7;
export const view = { bearing: 60, pitch: 55, maxZoom: 18 };

const palette = {
  wall: '#dfd5c3', trim: '#ece5d6', shade: '#cbbfa9', granite: '#8c6d5c', joint: '#6f5546', roof: '#7d817f',
  opening: '#2f2a26', canvas: '#efe9df',
  glass: { color: '#36434a', roughness: 0.35 },
};

const BASE = 6.4; // гранитният цокъл с арките
const TOP = 20.2; // поясът над четирите етажа с пиластри
const EAVE = 24.4;
const STEP = 3.15; // ос на прозорците
const ARCH = 2 * STEP; // една арка на две оси прозорци

function facade(f) {
  // цокъл: гранит с хоризонтални фуги и корниз отгоре
  band(f, 'granite', 0, BASE, 0.35);
  for (let z = 1.05; z < BASE - 0.3; z += 1.05) band(f, 'joint', z, 0.07, 0.37);
  band(f, 'granite', BASE, 0.45, 0.6);
  // пояси и главният корниз
  band(f, 'shade', TOP, 0.35, 0.35);
  band(f, 'shade', EAVE - 1.5, 0.45, 0.45);
  band(f, 'trim', EAVE - 1.05, 1.05, 1.05);

  // арките на партера: светла каменна рамка и тъмен отвор
  if (f.length > ARCH) {
    for (const u of bays(f.length, ARCH, 3.4)) {
      f.arch('shade', u, 0, 4.9, 5.85, 0.36, 0.06);
      f.arch('opening', u, 0, 4.0, 5.35, 0.4, 0.06);
    }
  }

  // четирите етажа: прозорци между пиластри
  const axes = bays(f.length, STEP, 1.8);
  for (const u of axes) {
    for (let k = 0; k < 4; k++) window(f, u, BASE + 1.15 + k * 3.45, 1.45, 2.05, { top: k === 0 ? 'cornice' : null });
    // горен етаж: арковидни прозорци
    window(f, u, TOP + 0.6, 1.2, 2.05, { top: 'arch', sill: true });
  }
  for (let i = 0; i <= axes.length && axes.length; i++) {
    const u = i < axes.length ? axes[i] - STEP / 2 : axes[axes.length - 1] + STEP / 2;
    if (u < 0.3 || u > f.length - 0.3) continue;
    f.box('trim', u, 0.14, BASE + 0.45, 0.6, 0.28, TOP - BASE - 0.45);
  }
}

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.35);
  const walls = outline(P, plan[0], 2.5);
  for (const f of walls) facade(f);

  // Главният вход към „Мария Луиза“: средните арки на най-дългата западна стена с платнени сенници.
  const west = walls.filter((f) => f.mid[0] < -15).sort((a, b) => b.length - a.length)[0];
  if (west) {
    const arches = bays(west.length, ARCH, 3.4);
    const mid = arches.reduce((best, u) => (Math.abs(u - west.length / 2) < Math.abs(best - west.length / 2) ? u : best), arches[0]);
    for (const u of [mid - ARCH, mid, mid + ARCH]) {
      // полукупол от платно в горната част на арката, с прав ръб отпред
      west.sphere('canvas', u, 0.45, 4.15, 2.05, 1.25, 1.05);
      west.box('canvas', u, 1.55, 3.95, 4.0, 0.12, 0.4);
    }
  }

  // Покривът: плоска тераса и стъклен покрив над централния атриум.
  P.box('shade', 0, 0, EAVE + 0.35, 16, 58, 0.6);
  P.hip('glass', 0, 0, EAVE + 0.95, 15, 57, 1.6, 2, 44);

}

export const build = building(AXIS, palette, draw);
