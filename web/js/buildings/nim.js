// Национален исторически музей (бившата резиденция „Бояна“, 1974): квадратен травертинен
// обем с остъклен партер, балкони с релефни пана, лента от тъмни вертикални ламели под
// дълбока надвиснала стреха с надписа и надстройка на покрива. Главната фасада гледа на север
// (+Y) към площада, полукръглото тяло е отзад към Витоша.
import { Parts, band, inscription, localPlan, outline, placed } from './kit.js';

const AXIS = -11.8;
export const view = { bearing: 190, pitch: 58, maxZoom: 18.2 };

const palette = {
  stone: '#d7cbb4', light: '#e6dcc8', dark: '#5b4634', relief: '#cbbd9f', soffit: '#6e5a45',
  glass: { color: '#26313a', roughness: 0.25, metalness: 0.2 }, pave: '#b9b2a6',
  metal: { color: '#9aa0a2', metalness: 0.6, roughness: 0.35 }, flag: '#ffffff', green: '#00966e', red: '#d62612',
};

const X0 = -27.6, X1 = 27.6, Y0 = -30.3, Y1 = 30.2;
const W = X1 - X0, D = Y1 - Y0;

/** Партер: каменни пилони с остъклени полета между тях. */
function ground(f, from, to, step = 4.2) {
  f.box('glass', (from + to) / 2, 0.04, 0.6, to - from, 0.1, 4.3);
  for (let u = from; u <= to + 0.01; u += step) f.box('stone', u, 0.3, 0.6, 0.9, 0.6, 4.3);
  for (let u = from + step / 2; u < to; u += step) f.box('metal', u, 0.12, 0.6, 0.08, 0.08, 4.3);
  f.box('metal', (from + to) / 2, 0.12, 2.9, to - from, 0.08, 0.08);
}

/** Решетката от каменни ромбове на страничните полета на главната фасада. */
function lattice(f, u0, w, z0, h) {
  f.box('dark', u0 + w / 2, -0.15, z0, w, 0.1, h);
  const n = Math.round(w / 0.9), m = Math.round(h / 0.9);
  for (let i = 0; i <= n; i++) f.box('light', u0 + i * w / n, 0.05, z0, 0.14, 0.3, h);
  for (let j = 0; j <= m; j++) f.box('light', u0 + w / 2, 0.05, z0 + j * h / m - 0.07, w, 0.3, 0.14);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    f.box('relief', u0 + (i + 0.5) * w / n, 0.12, z0 + (j + 0.5) * h / m - 0.12, 0.24, 0.2, 0.24);
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  // Площадката и стъпалата пред входа.
  P.box('pave', 0, Y1 + 9, 0, W + 24, 18, 0.12);
  for (let i = 0; i < 4; i++) P.box('light', 0, Y1 + 2.6 - i * 0.5, 0.12 + i * 0.15, 30 + (3 - i) * 1.2, 3 + i * -0.5, 0.15);

  // Обемът: партер, етаж с балконите, лентата с ламелите, стрехата и надстройката.
  P.prism('stone', plan, 0, 9.4);
  for (const f of outline(P, plan[0], 6)) {
    band(f, 'light', 0, 0.6, 0.2);
    band(f, 'light', 4.9, 0.5, 0.35);
    if (f.mid[1] > Y1 - 1) continue;
    ground(f, 4, f.length - 4);
    for (let u = 4; u < f.length - 4; u += 4.2) f.box('glass', u + 2.1, 0.02, 6.0, 2.6, 0.1, 2.6);
  }
  P.box('light', 0, 0, 9.4, W + 1.0, D + 1.0, 0.6);
  P.box('glass', 0, 0, 10.0, W + 0.4, D + 0.4, 3.0);
  const top = [[X1 + 0.6, Y0 - 0.6], [X1 + 0.6, Y1 + 0.6], [X0 - 0.6, Y1 + 0.6], [X0 - 0.6, Y0 - 0.6]];
  for (let i = 0; i < 4; i++) {
    const f = P.wall(top[i], top[(i + 1) % 4]);
    for (let u = 0.9; u < f.length - 0.4; u += 1.75) f.box('dark', u, 0.0, 10.0, 0.22, 0.75, 3.0);
  }
  P.box('soffit', 0, 0, 12.95, W + 4.6, D + 4.6, 0.3);
  P.box('light', 0, 0, 13.25, W + 5.0, D + 5.0, 2.1);
  P.box('stone', 0, 0, 15.35, W + 4.6, D + 4.6, 0.25);
  P.box('stone', 0, -1, 15.6, 26, 24, 3.2);
  P.box('light', 0, -1, 18.8, 27, 25, 0.5);
  for (let x = -12; x <= 12; x += 2) for (const y of [-13.2, 11.2]) P.box('glass', x, y, 16.2, 1.1, 0.1, 2.0);
  P.rod('metal', [0, 11.8, 19.3], [0, 11.8, 27.5], 0.08);
  P.box('flag', 0.95, 11.8, 26.5, 1.8, 0.04, 0.4);
  P.box('green', 0.95, 11.8, 26.1, 1.8, 0.04, 0.4);
  P.box('red', 0.95, 11.8, 25.7, 1.8, 0.04, 0.4);

  // Главната фасада.
  const front = P.wall([X1, Y1], [X0, Y1]);
  const c = front.length / 2;
  ground(front, c - 13, c + 13, 5.2);
  for (const s of [-1, 1]) {
    lattice(front, c + s * 19.5 - 3.5, 7, 1.2, 7.8);
    front.box('light', c + s * 15.2, 0.1, 0.6, 1.6, 0.6, 8.8);
    front.box('light', c + s * 26.9, 0.1, 0.6, 1.6, 0.6, 8.8);
  }
  for (let k = -2.5; k <= 2.5; k++) front.box('stone', c + k * 5.2, 1.2, 5.4, 1.0, 2.4, 4.0);
  for (let k = -2; k <= 2; k++) {
    const u = c + k * 5.2;
    front.box('glass', u, 0.05, 6.4, 4.0, 0.1, 2.8);
    front.box('light', u, 1.0, 4.9, 4.4, 2.2, 0.3);
    front.box('relief', u, 2.05, 5.2, 4.2, 0.25, 1.4);
    for (let j = 0; j < 7; j++) front.box('light', u - 1.8 + j * 0.6, 2.2, 5.35 + (j % 2) * 0.35, 0.36, 0.12, 0.7);
    front.box('soffit', u, 1.6, 9.1, 4.2, 3.0, 0.3);
  }

  return placed(AXIS, P, (body) => {
    const sign = P.wall([X1 + 2.5, Y1 + 2.5], [X0 - 2.5, Y1 + 2.5]);
    inscription(body, sign, 'НАЦИОНАЛЕН ИСТОРИЧЕСКИ МУЗЕЙ', sign.length / 2, 0.2, 14.3, 34, 1.5, '#2f4d78',
      'bold 54px "Trebuchet MS", Arial, sans-serif');
  });
}
