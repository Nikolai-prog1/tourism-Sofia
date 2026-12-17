// Софийска опера и балет (арх. Лазар Парашкеванов, проект от 1921 г., завършена 1953 г.).
// Главната фасада е колонада от гигантски йонийски колони към бул. „Дондуков“ (север, +Y в
// собствената ос): високи прозорци между колоните, антаблемент с релефен фриз и тежък корниз.
// Издатините на кадастралния контур по северния ръб са колоните (стъпка ~3,9 м). Зад залата е
// сценичната кула, а останалата част от контура са служебни крила с обикновени прозорци.
// По снимки 01, 03, 04 и 05.
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = 8.0;
export const view = { bearing: 170, pitch: 55, maxZoom: 18.3 };

const palette = {
  wall: '#e4d9c6', stone: '#ece4d5', trim: '#f4efe5', shade: '#cfc4b0', relief: '#d8ccb8',
  roof: '#8c8d88', opening: '#3a332c', glass: { color: '#34424a', roughness: 0.35 },
};

const WINGS = 18.2; // служебните крила
// Контурът включва и площта под колонадата; стената зад колоните е на y1, а колоните са до ръба (~38,9).
const HALL = { x0: -8.5, x1: 27.5, y0: -5.8, y1: 35.9 };
const COLUMNS = [23.05, 19.25, 15.4, 11.5, 7.6, 3.75, -0.1, -4.05]; // x на колоните от контура
const BASE = 1.1; // стилобатът
const SHAFT = 13.1;
const ENT = BASE + SHAFT + 0.9; // долният ръб на антаблемента
const TOP = ENT + 5.6;

/** Обикновените стени на крилата: етажи с прозорци, корниз. */
function plain(f) {
  band(f, 'shade', 0, 1.0, 0.08);
  band(f, 'trim', WINGS - 0.6, 0.6, 0.45);
  for (const u of bays(f.length, 3.4, 2.0)) {
    for (let k = 0; k < 5; k++) window(f, u, 1.5 + k * 3.3, 1.35, 1.9, { top: k === 0 ? 'cornice' : null });
  }
}

/** Релефният фриз: редица от ниски фигури с псевдослучайни размери. */
function frieze(f, from, to, z, h, o) {
  f.box('relief', (from + to) / 2, o, z, to - from, 0.2, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let u = from + 0.5; u < to - 0.4; u += 0.55 + rnd() * 0.35) {
    const fh = h * (0.55 + rnd() * 0.35);
    f.box('stone', u, o + 0.12, z + 0.15, 0.3 + rnd() * 0.15, 0.14, fh);
    f.sphere('stone', u, o + 0.16, z + 0.15 + fh + 0.12, 0.13);
  }
}

function draw(P, cadastre) {
  // контурът без площта под колонадата, за да не я запълват крилата
  const plan = cadastre.map((ring, i) => (i ? ring : ring.map(([x, y]) => [x, x > HALL.x0 - 0.2 && y > HALL.y1 ? HALL.y1 : y])));

  // крилата по кадастралния контур
  P.prism('wall', plan, 0, WINGS);
  P.prism('roof', plan, WINGS, 0.3);
  for (const f of outline(P, plan[0], 3)) {
    const [x, y] = f.mid;
    const inHall = x > HALL.x0 - 0.5 && x < HALL.x1 + 0.5 && y > HALL.y0;
    if (!inHall) plain(f);
  }

  // залата: каменно тяло, по-високо от крилата
  const { x0, x1, y0, y1 } = HALL;
  P.box('stone', (x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, TOP);
  P.box('roof', (x0 + x1) / 2, (y0 + y1) / 2, TOP, x1 - x0 - 1, y1 - y0 - 1, 0.4);
  // сценичната кула зад залата
  P.box('stone', (x0 + x1) / 2, y0 + 9, TOP, x1 - x0 - 6, 16, 6.5);
  P.box('trim', (x0 + x1) / 2, y0 + 9, TOP + 6.5, x1 - x0 - 5.4, 16.6, 0.5);

  // страничните стени на залата: гладък камък, фризът и корнизът продължават
  for (const [a, b] of [[[x1, y0], [x1, y1]], [[x0, y1], [x0, y0]]]) {
    const f = P.wall(a, b);
    band(f, 'shade', 0, BASE, 0.1);
    band(f, 'trim', ENT, 1.2, 0.25);
    frieze(f, 1, f.length - 1, ENT + 1.3, 2.2, 0.1);
    band(f, 'trim', ENT + 3.6, 0.5, 0.5);
    band(f, 'stone', ENT + 4.1, 1.5, 0.9);
    for (const u of bays(f.length - 12, 4.2, 2)) window(f, u + 12, 4, 1.8, 7.5, { top: 'cornice' });
  }

  // колонадата към „Дондуков“: стена, по която се движим на запад (външната страна е на север)
  const f = P.wall([x1, y1], [x0, y1]);
  const L = f.length;
  const D = 2.9; // дълбочината на колонадата пред стената
  f.box('shade', L / 2, D / 2, 0, L + 0.4, D + 0.4, BASE); // стилобат
  for (let i = 0; i < 4; i++) f.box('shade', L / 2, D + 0.4 + 0.35 * i, 0, L - 6, 0.35, BASE - 0.27 * i);
  // анти в краищата
  for (const u of [1.3, L - 1.3]) f.box('stone', u, D / 2, BASE, 2.6, D, ENT - BASE);
  const us = COLUMNS.map((x) => x1 - x);
  for (const u of us) {
    f.box('shade', u, D - 0.9, BASE, 1.9, 1.9, 0.45);
    f.column('stone', u, D - 0.9, BASE + 0.45, 0.78, SHAFT - 0.45);
    // йонийски капител: абак и два волута
    f.box('trim', u, D - 0.9, BASE + SHAFT, 2.0, 2.0, 0.35);
    for (const s of [-1, 1]) f.sphere('trim', u + s * 0.85, D - 0.2, BASE + SHAFT - 0.1, 0.36, 0.3, 0.36);
  }
  // високите прозорци и вратите между колоните
  const gaps = [1.3 + 1.3, ...us, L - 2.6].sort((a, b) => a - b);
  for (let i = 0; i < gaps.length - 1; i++) {
    const u = (gaps[i] + gaps[i + 1]) / 2, w = gaps[i + 1] - gaps[i] - 1.9;
    if (w < 0.8) continue;
    f.box('opening', u, 0.08, BASE, w, 0.08, 3.0);
    f.box('trim', u, 0.1, BASE + 3.0, w + 0.3, 0.14, 0.3);
    f.box('trim', u, 0.06, BASE + 3.3, w + 0.2, 0.1, 10.2);
    f.box('glass', u, 0.1, BASE + 3.5, w - 0.3, 0.08, 9.8);
    for (let z = BASE + 5.9; z < BASE + 13; z += 2.45) f.box('trim', u, 0.16, z, w - 0.3, 0.05, 0.1);
    f.box('trim', u, 0.16, BASE + 3.5, 0.1, 0.05, 9.8);
  }
  // антаблемент: архитрав, фриз с релеф, корниз с конзоли и атика
  f.box('stone', L / 2, D / 2, ENT, L + 0.4, D + 0.6, 1.3);
  band(f, 'trim', ENT + 1.25, 0.15, D + 0.35);
  frieze(f, 1.2, L - 1.2, ENT + 1.45, 2.2, D + 0.2);
  f.box('stone', L / 2, D / 2, ENT + 1.4, L + 0.4, D + 0.4, 2.3);
  f.box('trim', L / 2, D / 2 + 0.3, ENT + 3.7, L + 1.4, D + 1.6, 0.55);
  for (let u = 1; u < L; u += 1.2) f.box('shade', u, D + 0.85, ENT + 3.45, 0.3, 0.5, 0.25);
  f.box('stone', L / 2, D / 2 + 0.2, ENT + 4.25, L + 0.8, D + 1.0, 1.35);

}

export const build = building(AXIS, palette, draw);
