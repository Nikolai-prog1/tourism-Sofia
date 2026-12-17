// Бившият Княжески дворец, днес Национална галерия „Двореца“ и Етнографски музей
// (арх. Виктор Румпелмайер, 1882–1896). Дългата фасада гледа към пл. „Княз Александър I“
// (−Y в собствената ос); високият ъглов павилион е на запад, средният с пирамидалния покрив е в средата.
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = -37.8;
export const view = { bearing: 38, pitch: 60, maxZoom: 18.5 };

const palette = {
  wall: '#e3c27a', trim: '#f4eee2', shade: '#cfae66', base: '#a9a59c', slate: { color: '#4a5260', roughness: 0.6 },
  glass: { color: '#3f4c52', roughness: 0.35 }, granite: '#9e9a92', iron: '#2c3030', chimney: '#ece4d4',
};

const EAVE = 12.4;

function dormer(P, f, u, inset, z, w = 1.3) {
  f.box('trim', u, -inset, z, w + 0.5, 1.2, 1.9);
  f.box('glass', u, -inset + 0.62, z + 0.25, w * 0.7, 0.05, 1.3);
  f.segment('trim', u, z + 1.9, w + 0.7, 0.05, 0.45, -inset + 0.05, 0.6);
  P.hip('slate', ...f.point(u, -inset - 0.6), z + 1.9, w + 0.6, 1.2, 0.5, w * 0.2, 0.4, Math.atan2(f.t[1], f.t[0]));
}

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  P.prism('slate', plan, EAVE, 0.3);
  for (const f of outline(P, plan[0], 0.8)) {
    band(f, 'base', 0, 1.3, 0.25);
    band(f, 'trim', 1.3, 0.2, 0.3);
    band(f, 'trim', 5.6, 0.45, 0.18);
    band(f, 'trim', EAVE - 0.8, 0.3, 0.25);
    band(f, 'trim', EAVE - 0.5, 0.5, 0.6);
    if (f.length < 4) continue;
    const front = f.mid[1] < -10;
    const covered = (u) => { const [x, y] = f.point(u, 0); return (x < -27.6 && y < 20.4) || (x > 5.6 && x < 27.2 && y < 8.5); };
    for (const u of bays(f.length, front ? 3.1 : 3.4, 1.8)) {
      if (covered(u)) continue;
      window(f, u, 2.3, 1.25, 2.4, { top: 'cornice', frame: 'trim' });
      window(f, u, 6.9, 1.35, 3.2, { top: front ? 'arch' : 'seg', frame: 'trim' });
      if (front) f.box('trim', u + 1.55, 0.1, 6.1, 0.4, 0.2, 5.6);
    }
  }

  // Мансардни покриви с капандури.
  const front = P.wall([-38.4, -11.6], [45.9, -11.2]);
  P.hip('slate', 5.0, -1.8, EAVE, 70, 19.6, 3.9, 66, 15.4);
  P.hip('slate', 5.0, -1.8, EAVE + 3.9, 66, 15.4, 0.8, 62, 4);
  for (const u of bays(front.length, 6.2, 12)) if (Math.abs(u - 54.9) > 12) dormer(P, front, u, 1.1, EAVE + 0.6);
  P.hip('slate', 46.2, 26, EAVE, 34.4, 22, 3.6, 30, 16);
  P.hip('slate', 46.2, 26, EAVE + 3.6, 30, 16, 0.7, 26, 2);
  P.hip('slate', -26.7, 9.5, EAVE, 20, 19.5, 3.2, 16, 14);
  P.hip('slate', 5.5, 11.5, EAVE, 30, 8, 2.6, 26, 3);

  // Западен павилион: по-висок, с барокова капандура и комини.
  P.box('wall', -33.9, 4, 0, 11.4, 31.6, EAVE + 1.4);
  const west = P.wall([-39.6, -11.7], [-28.2, -11.7]);
  band(west, 'trim', EAVE + 0.6, 0.8, 0.7);
  for (const u of [2.2, 5.7, 9.2]) west.box('trim', u + 1.75, 0.2, 1.3, 0.6, 0.4, EAVE - 1);
  for (const u of [3.95, 7.45]) {
    window(west, u, 2.3, 1.3, 2.4, { top: 'cornice' });
    window(west, u, 6.9, 1.5, 3.4, { top: 'arch' });
  }
  P.hip('slate', -33.9, 4, EAVE + 1.4, 12.4, 32.6, 5.2, 7.4, 27.6);
  P.hip('slate', -33.9, 4, EAVE + 6.6, 7.4, 27.6, 0.8, 5, 25);
  west.box('trim', 5.7, 0.4, EAVE + 1.4, 4.6, 0.9, 2.6);
  west.segment('trim', 5.7, EAVE + 4.0, 5.2, 0.1, 1.5, 0.3, 1.0);
  west.box('glass', 5.7, 0.86, EAVE + 1.8, 1.5, 0.05, 1.7);
  for (const s of [-1, 1]) west.urn('trim', 5.7 + s * 2.6, 0.5, EAVE + 1.4, 1.0);
  for (const [x, y] of [[-37, -3], [-31, -3], [-37, 12], [-31, 12]]) {
    P.box('chimney', x, y, EAVE + 2, 1.3, 1.6, 8.2);
    P.box('trim', x, y, EAVE + 10.2, 1.6, 1.9, 0.4);
  }

  // Средният павилион с високия пирамидален покрив, кресталът и входът с козирка.
  P.box('wall', 16.4, -3.6, 0, 20.4, 23, EAVE + 0.8);
  const mid = P.wall([6.2, -15.1], [26.6, -15.1]);
  band(mid, 'trim', EAVE, 0.8, 0.7);
  for (const u of [1.2, 6.5, 13.9, 19.2]) mid.box('trim', u, 0.25, 1.3, 0.8, 0.5, EAVE - 1.3);
  window(mid, 10.2, 6.9, 2.2, 3.6, { top: 'arch' });
  for (const u of [3.85, 16.55]) {
    window(mid, u, 2.3, 1.3, 2.4, { top: 'cornice' });
    window(mid, u, 6.9, 1.4, 3.3, { top: 'tri' });
  }
  for (const [a, b] of [[[6.2, 8], [6.2, -15.1]], [[26.6, -15.1], [26.6, 8]], [[-39.6, 19.8], [-39.6, -11.7]], [[-28.2, -11.7], [-28.2, -11.6]]]) {
    const f = P.wall(a, b);
    for (const u of bays(f.length, 3.4, 1.8)) {
      window(f, u, 2.3, 1.25, 2.4, { top: 'cornice' });
      window(f, u, 6.9, 1.35, 3.2, { top: 'seg' });
    }
  }
  mid.box('iron', 10.2, 0.9, 6.2, 3.0, 0.15, 0.9);
  P.hip('slate', 16.4, -3.6, EAVE + 0.8, 21.4, 24, 6.4, 6, 8);
  P.hip('slate', 16.4, -3.6, EAVE + 7.2, 6, 8, 1.2, 3, 4);
  for (const [x, z] of [[13.6, 1], [19.2, 1]]) P.box('iron', x, -3.6, EAVE + 8.4 + z - 1, 0.1, 4, 0.6);
  mid.box('trim', 10.2, 0.4, EAVE + 0.8, 3.6, 0.9, 2.4);
  mid.segment('trim', 10.2, EAVE + 3.2, 4.2, 0.05, 1.1, 0.3, 0.9);
  // Желязна козирка със стъкло над входа и двете стълбищни рамена.
  mid.box('iron', 10.2, 2.0, 4.6, 6.2, 3.6, 0.25);
  mid.box('glass', 10.2, 2.0, 4.85, 5.8, 3.2, 0.1);
  for (const s of [-1, 1]) mid.box('iron', 10.2 + s * 2.9, 3.6, 0, 0.12, 0.12, 4.6);
  mid.box('trim', 10.2, 0.08, 1.3, 2.4, 0.16, 3.4);

  // Каменна тераса и стълбища по фасадата към площада.
  front.box('granite', front.length / 2, 2.2, 0, front.length + 2, 4.4, 1.3);
  for (const u of [30, 56]) for (let i = 0; i < 6; i++) front.box('granite', u, 4.4 + (6 - i) * 0.2, i * 0.21, 8, (6 - i) * 0.4, 0.22);
  for (const u of bays(front.length, 2.1, 1)) front.box('base', u, 4.3, 1.3, 0.18, 0.18, 0.9);
  front.box('base', front.length / 2, 4.3, 2.2, front.length, 0.12, 0.08);

}

export const build = building(AXIS, palette, draw);
