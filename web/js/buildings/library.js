// Национална библиотека „Св. св. Кирил и Методий“ (арх. Иван Васильов и Димитър Цолов, 1953).
// Главната фасада с четиринадесет колони гледа на запад към бул. „Васил Левски“ (−Y в собствената ос).
import { Parts, band, bays, inscription, lathe, localPlan, outline, placed, spread, window } from './kit.js';

const AXIS = -101.8;
export const view = { bearing: 102, pitch: 60, maxZoom: 18.7 };

const palette = {
  wall: '#ddd8cb', trim: '#ebe7dc', shade: '#c6c0b2', base: '#b9b2a4', roof: '#8d8f8c',
  glass: { color: '#43525a', roughness: 0.35 }, wood: '#7a4a2c', granite: '#a19d96',
  bronze: { color: '#3f453f', roughness: 0.5, metalness: 0.35 },
};

const BASE = 2.2;
const CORNICE = 15.4;
const TOP = 19.2;
// Линията на колонадата: стълбите и цветниците пред нея са в кадастралния контур, но не и в обема.
const FRONT = -33.2;
const robe = lathe([[0, 0], [0.62, 0], [0.55, 0.5], [0.42, 1.6], [0.36, 2.5], [0.43, 3.0], [0.3, 3.3], [0, 3.35]], 16);
const head = lathe([[0, 0], [0.16, 0.02], [0.2, 0.18], [0.17, 0.36], [0, 0.42]], 12);

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS).map((ring) => ring.map(([x, y]) => [x, Math.max(y, FRONT)]));

  P.prism('wall', plan, 0, TOP);
  P.prism('roof', plan, TOP, 0.2);
  for (const f of outline(P, plan[0], 0.8)) {
    band(f, 'base', 0, BASE, 0.25);
    band(f, 'trim', BASE - 0.1, 0.25, 0.35);
    band(f, 'trim', 7.4, 0.3, 0.12);
    band(f, 'shade', CORNICE - 1.2, 1.2, 0.2);
    band(f, 'trim', CORNICE, 0.55, 0.6);
    band(f, 'trim', TOP - 0.45, 0.45, 0.45);
    const front = f.mid[1] < FRONT + 0.5;
    if (f.length < 4 || front) continue;
    // Странични фасади: плоски пиластри и прозорци на два етажа.
    for (const u of bays(f.length, 3.6, 2)) {
      window(f, u, 3.0, 1.5, 2.5, { top: 'cornice' });
      window(f, u, 8.4, 1.5, 2.9, { top: 'cornice' });
      window(f, u, CORNICE + 1.0, 1.1, 1.3, { sill: false });
      f.box('shade', u + 1.8, 0.1, BASE, 0.7, 0.2, CORNICE - BASE - 1.2);
    }
  }

  // Надстройка на покрива със стъклени фенери над читалните.
  P.box('shade', -4, 3, TOP, 40, 34, 1.4);
  P.box('trim', -4, 3, TOP + 1.4, 40.6, 34.6, 0.25);
  for (const y of [-7, 3, 13]) P.gableRoof('glass', -4, y, TOP + 1.65, 34, 7.2, 1.6);
  for (const [x, y] of [[22, -14], [22, 20], [-28, -14], [-28, 20]]) P.box('shade', x, y, TOP, 3, 4, 1.8);

  // Колонадата: четиринадесет коринтски колони в голям ред.
  const front = P.wall([-24.6, FRONT], [23.8, FRONT]);
  const columns = spread(1.8, front.length - 1.8, 14);
  columns.forEach((u, i) => {
    front.box('trim', u, 0.75, BASE, 1.45, 1.45, 0.5);
    front.column('trim', u, 0.75, BASE + 0.5, 0.58, 11.0, 'fluted');
    front.box('trim', u, 0.75, BASE + 11.4, 1.3, 1.3, 0.25);
    for (const z of [0, 0.42]) front.sphere('trim', u, 0.75, BASE + 11.75 + z, 0.78, 0.78, 0.32);
    front.box('trim', u, 0.75, BASE + 12.35, 1.5, 1.5, 0.3);
    if (i === columns.length - 1) return;
    const mid = (u + columns[i + 1]) / 2;
    const door = i === 4 || i === 8;
    if (door) {
      front.box('trim', mid, 0.1, BASE, 2.3, 0.2, 3.6);
      front.box('wood', mid, 0.18, BASE, 1.9, 0.12, 3.3);
    } else {
      window(front, mid, 3.1, 1.55, 2.4, { top: 'cornice' });
    }
    window(front, mid, 8.3, 1.55, 3.0, { top: 'cornice' });
  });
  front.box('trim', front.length / 2, 0.8, BASE + 12.65, front.length, 1.7, 1.1);
  front.box('shade', front.length / 2, 1.5, CORNICE - 0.05, front.length + 0.6, 0.4, 0.6);

  // Стълбище, цветни саксии и паметникът на светите братя.
  front.box('base', front.length / 2, 1.0, 0, front.length + 0.4, 2.0, BASE);
  for (let i = 0; i < 9; i++) front.box('granite', front.length / 2, 2.0 + (9 - i) * 0.22, i * 0.245, 19.5, (9 - i) * 0.44, 0.245);
  for (const u of [14, 34.4]) front.box('granite', u, 3.2, 0, 1.6, 3.6, 2.4);
  const [mx, my] = front.point(front.length / 2, 10.5);
  P.box('granite', mx, my, 0, 9.5, 4.4, 0.5);
  P.box('granite', mx, my, 0.5, 3.5, 2.3, 2.6);
  P.box('granite', mx, my, 3.1, 3.8, 2.6, 0.3);
  for (const dx of [-0.65, 0.65]) {
    P.at('bronze', robe, mx + dx, my, 3.4, [1, 1, 1.25]);
    P.at('bronze', head, mx + dx, my, 7.55, 1.2);
  }
  P.box('bronze', mx, my - 0.5, 5.6, 1.1, 0.2, 0.9);

  return placed(AXIS, P, (body) => {
    inscription(body, front, 'НАРОДНА БИБЛИОТЕКА КИРИЛ И МЕТОДИЙ', front.length / 2, 0.12, 16.6, 34, 1.4, '#4b4a44',
      'bold 54px "Trebuchet MS", sans-serif');
    inscription(body, front, 'КИРИЛ И МЕТОДИЙ', front.length / 2, 10.27 + 1.16, 1.2, 2.6, 0.38, '#2f2f2b');
  });
}
