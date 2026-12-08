// Зала „Фестивална“ (Асикс Арена, 1968, арх. Иван Татаров и Дончо Владишки), парк „Гео Милев“,
// ул. „Манастирска“ 35, кадастрален контур на запис 'arhitektura:3' (удължен шестоъгълник,
// 139 × 62 м). Бруталистка зала: по-ниски обеми по целия контур с раздробена фасада, над тях
// основната зала (около 60 × 39 м, 2000 m²) с метален покрив, носен от масивни бетонни колони,
// изнесени извън стените. При ремонта през 2015 г. фасадите са облицовани наново.
// Снимките в архива и в Commons са само отвътре; моделът е по описанието и контура и е
// приблизителен. Входът е към „Манастирска“ (−Y, на юг).
import { Parts, band, bays, localPlan, outline, placed } from './kit.js';

const AXIS = -11.4;
export const view = { bearing: 10, pitch: 55, maxZoom: 17.8 };

const palette = {
  wall: '#c9c8c2', panel: '#9ea3a6', light: '#dedcd5', concrete: '#a8a49b', roof: '#8c9196',
  glass: { color: '#36444b', roughness: 0.25, metalness: 0.2 }, opening: '#2b2d2f',
};

const LOW = 7.8; // фоайета, съблекални, зали за тренировки
const H = 17.0; // основната зала
const HALL = { x0: -30, x1: 30, y0: -18, y1: 21 };

/** Раздробена фасада: редуващи се плътни панели в два тона и вертикални ленти стъкло. */
function fragmented(f) {
  band(f, 'concrete', 0, 0.5, 0.08);
  band(f, 'concrete', LOW - 0.9, 0.9, 0.25);
  let k = 0;
  for (const u of bays(f.length, 4.2, 2.1)) {
    const kind = k++ % 3;
    if (kind === 0) f.box('glass', u, 0.04, 0.6, 1.4, 0.08, LOW - 1.6);
    else f.box(kind === 1 ? 'panel' : 'light', u, 0.1, 0.6, 3.6, 0.2, LOW - 1.6);
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);
  const { x0, x1, y0, y1 } = HALL;

  P.prism('wall', plan, 0, LOW);
  P.prism('concrete', plan, LOW, 0.3);
  for (const f of outline(P, plan[0], 4)) fragmented(f);

  // основната зала
  const ring = [[x1, y1], [x0, y1], [x0, y0], [x1, y0]];
  P.prism('light', [ring], LOW, H - LOW);
  for (let i = 0; i < 4; i++) {
    const f = P.wall(ring[(i + 3) % 4], ring[i]);
    band(f, 'panel', LOW + 0.3, 0.4, 0.05);
    band(f, 'glass', H - 3.0, 1.6, 0.04); // лента горно осветление
    band(f, 'concrete', H - 0.8, 0.8, 0.2);
  }
  // металният покрив: плитък двускатен по дългата ос
  P.gableRoof('roof', 0, (y0 + y1) / 2, H, x1 - x0 + 2.4, y1 - y0 + 2.4, 2.2);

  // изнесените бетонни колони по дългите страни, с конзоли, които носят покрива
  for (let x = x0 + 3; x <= x1 - 2.9; x += 9) {
    for (const [y, s] of [[y1 + 1.6, 1], [y0 - 1.6, -1]]) {
      P.box('concrete', x, y, LOW + 0.3, 1.3, 1.5, H - LOW + 0.9);
      P.box('concrete', x, y - s * 1.2, H + 0.4, 1.3, 2.4, 0.8);
    }
  }

  // входът към „Манастирска“: остъклено фоайе под бетонна козирка
  // двете южни стени се срещат във върха (−0.2, −29.7); входът е от двете страни на върха
  const sw = P.wall([-69.7, -8.7], [-0.2, -29.7]);
  const se = P.wall([-0.2, -29.7], [69.0, -6.7]);
  for (const [f, u] of [[sw, sw.length - 8], [se, 8]]) {
    f.box('glass', u, 0.12, 0.6, 12, 0.08, LOW - 1.6);
    for (let k = -5; k <= 5; k += 2.5) f.box('panel', u + k, 0.2, 0.6, 0.15, 0.12, LOW - 1.6);
    f.box('concrete', u, 1.9, LOW - 1.3, 14, 3.8, 0.5);
    f.box('concrete', u, 0.6, 0, 16, 1.2, 0.3);
  }

  return placed(AXIS, P);
}
