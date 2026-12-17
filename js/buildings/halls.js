// Централни хали (арх. Наум Торбов, 1909–1911). Правоъгълна сграда 65 × 53 м с главен вход и
// часовникова кула към бул. „Княгиня Мария Луиза“ (изток, +X в собствената ос). Стените са на
// ивици от светъл камък и червеникава мазилка, с големи арковидни прозорци между пиластри;
// каменни ризалити в ъглите и портал със заоблен фронтон по средата на всяка страна. Покривите
// по периметъра са с керемиди, а над търговската зала има висок метален покрив с фенер.
// По снимки 06, 09 и 10 (01–05 в папката са от булеварда, не от Халите).
import { band, building, window } from './kit.js?v=6785295';

const AXIS = -12.7;
export const view = { bearing: 250, pitch: 55, maxZoom: 18.4 };

const palette = {
  stone: '#e6dac2', trim: '#f1e8d6', brick: '#9c5d47', shade: '#cdbd9f', tile: '#b4553b',
  metal: { color: '#8a99a1', metalness: 0.35, roughness: 0.5 }, opening: '#2f2b27', clock: '#f7f3ea',
  glass: { color: '#37444b', roughness: 0.35 },
};

const X = 32.5; // полуширина по +X (изток–запад)
const Y = 26.3; // полудължина по +Y
const H = 9.2; // корнизът на основното тяло
const STEP = 5.2; // ос на прозорците
const RISALIT = 7.2;
const PORTAL = { main: { w: 16, h: 12.5, rise: 4.2 }, side: { w: 12, h: 10.6, rise: 3.2 } };

/** Една ос: магазинен отвор долу, голям арковиден прозорец горе с каменна рамка и разделители. */
function bay(f, u) {
  f.box('opening', u, 0.1, 0.3, 2.4, 0.06, 2.2);
  f.box('trim', u, 0.12, 2.5, 2.9, 0.16, 0.3);
  f.arch('trim', u, 2.95, 3.9, 5.9, 0.06, 0.12);
  f.arch('glass', u, 3.2, 3.1, 5.35, 0.16, 0.04);
  f.box('trim', u, 0.2, 3.2, 0.14, 0.06, 4.0);
  f.box('trim', u, 0.2, 5.4, 3.1, 0.06, 0.12);
}

function risalit(f, u) {
  f.box('stone', u, 0.3, 0, RISALIT, 0.6, 12);
  band(f, 'trim', 0, 0.9, 0.7, u - RISALIT / 2, u + RISALIT / 2);
  window(f, u, 4.6, 1.5, 4.4, { top: 'arch', o: 0.6 });
  f.sphere('trim', u, 0.65, 10.0, 0.55, 0.1, 0.55); // медальон
  f.box('trim', u, 0.62, 11.2, RISALIT + 0.4, 0.5, 0.45);
  f.segment('stone', u, 11.65, RISALIT - 1, 0.4 + 1.5, 1.5, 0.3, 0.4); // височината включва дъгата
}

/** Портал със заоблен фронтон: голяма арка с три прозореца, колони и врати. */
function portal(f, u, { w, h, rise }, main) {
  const depth = main ? 1.6 : 1.1;
  f.box('stone', u, depth / 2, 0, w, depth, h);
  band(f, 'trim', 0, 1.0, depth + 0.1, u - w / 2, u + w / 2);
  f.box('trim', u, depth + 0.1, h - 0.4, w + 0.6, 0.4, 0.5);
  f.segment('stone', u, h + 0.1, w - 0.4, 0.3 + rise, rise, depth - 0.4, 0.4);
  f.segment('trim', u, h + 0.5, w - 2.4, rise - 0.9, rise - 1.0, depth, 0.08);
  f.segment('stone', u, h + 0.5, w - 3.2, rise - 1.3, rise - 1.4, depth + 0.02, 0.08);
  const aw = w * 0.6, ah = h - 2;
  f.arch('trim', u, 1.0, aw + 1.0, ah + 0.5, depth, 0.1);
  f.arch('shade', u, 1.0, aw, ah, depth + 0.1, 0.04);
  f.box('opening', u, depth + 0.16, 1.0, aw - 2.4, 0.05, main ? 3.0 : 2.6);
  for (const s of [-1, 0, 1]) window(f, u + s * aw * 0.3, ah * 0.48, s ? 1.2 : 1.5, ah * 0.36, { top: 'arch', o: depth + 0.1, sill: false });
  for (const s of [-1, 1]) {
    f.column('trim', u + s * (aw / 2 + 0.2), depth + 0.4, 1.0, 0.38, ah * 0.55);
    f.box('trim', u + s * (aw / 2 + 0.2), depth + 0.4, 1.0 + ah * 0.55, 1.1, 0.9, 0.5);
    window(f, u + s * (w / 2 - (w - aw) / 4), 4.5, 1.2, 3.6, { top: 'arch', o: depth });
  }
}

function face(P, a, b, kind) {
  const f = P.wall(a, b);
  const L = f.length;
  // ивици: светъл камък с червеникави пояси, каменен цокъл, корниз с парапет
  for (let z = 1.3; z < H - 0.6; z += 0.85) band(f, 'brick', z, 0.42, 0.04);
  band(f, 'stone', 0, 0.9, 0.08);
  band(f, 'trim', H - 0.4, 0.45, 0.45);
  band(f, 'stone', H + 0.05, 0.75, 0.15);
  const p = PORTAL[kind === 'main' ? 'main' : 'side'];
  const free = [[RISALIT, L / 2 - p.w / 2], [L / 2 + p.w / 2, L - RISALIT]];
  for (const [from, to] of free) {
    const n = Math.max(1, Math.round((to - from) / STEP));
    const step = (to - from) / n;
    for (let i = 0; i < n; i++) bay(f, from + step * (i + 0.5));
    for (let i = 1; i < n; i++) f.box('trim', from + step * i, 0.12, 0, 0.7, 0.24, H - 0.4);
  }
  risalit(f, RISALIT / 2 - 0.2);
  risalit(f, L - RISALIT / 2 + 0.2);
  portal(f, L / 2, p, kind === 'main');
  return f;
}

function draw(P) {
  P.box('stone', 0, 0, 0, 2 * X, 2 * Y, H + 0.8);
  // стените обратно на часовника: външната страна е вдясно
  const east = face(P, [X, -Y], [X, Y], 'main');
  face(P, [X, Y], [-X, Y], 'side');
  face(P, [-X, Y], [-X, -Y], 'side');
  face(P, [-X, -Y], [X, -Y], 'side');

  // ъгловите ризалити: обем и керемидена шапка
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const cx = sx * (X - RISALIT / 2 + 0.3), cy = sy * (Y - RISALIT / 2 + 0.3);
    P.box('stone', cx, cy, 0, RISALIT, RISALIT, 12);
    P.hip('tile', cx, cy, 12, RISALIT + 0.3, RISALIT + 0.3, 2.2, 0.6, 0.6);
  }

  // покриви: керемиди по периметъра, висока метална зала с остъклен фенер
  P.hip('tile', 0, 0, H + 0.8, 2 * X - 1, 2 * Y - 1, 2.6, 2 * X - 13, 2 * Y - 13);
  P.box('brick', 0, 0, H + 0.8, 2 * X - 14, 2 * Y - 14, 4.4);
  P.box('glass', 0, 0, H + 3.2, 2 * X - 13.9, 2 * Y - 13.9, 1.4);
  P.gableRoof('metal', 0, 0, H + 5.2, 2 * X - 12.5, 2 * Y - 12.5, 4.6);
  P.box('glass', 0, 0, H + 9.4, 2 * X - 30, 2.6, 1.0);
  P.gableRoof('metal', 0, 0, H + 10.4, 2 * X - 29, 3.4, 0.9);

  // часовниковата кула над главния портал
  const [tx, ty] = east.point(east.length / 2, -1.2);
  const T = PORTAL.main.h;
  P.box('stone', tx, ty, T, 3.6, 3.6, 8.6);
  P.box('trim', tx, ty, T + 8.6, 4.1, 4.1, 0.45);
  east.sphere('clock', east.length / 2, 0.62, T + 6.5, 1.0, 0.12, 1.0);
  east.sphere('opening', east.length / 2, 0.7, T + 6.5, 0.08, 0.08, 0.7);
  P.dome('metal', tx, ty, T + 9.05, 1.9, 2.2);
  P.rod('metal', [tx, ty, T + 11.2], [tx, ty, T + 12.8], 0.06);

}

export const build = building(AXIS, palette, draw);
