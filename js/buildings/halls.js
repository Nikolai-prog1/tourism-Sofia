// Централни хали (арх. Наум Торбов, 1909–1911). Правоъгълна сграда 65 × 53 м; главният вход с
// часовниковата кула гледа към бул. „Княгиня Мария Луиза“ (изток, +x в собствената ос), +y е
// на север. Крилата са на осите на големи арковидни прозорци върху ивици от охрена мазилка и
// тухла; ъглите и кулите до главния портал са каменни, с арковидни шапки и каменни кълба.
// Източният и западният портал са с голяма арка и арковиден корниз, северният и южният са с
// колони и арковиден фронтон.
//
// Покривът е от три части (ортофото Esri и Commons 2012 PD 02): северната и южната зала са с керемиди
// на четири ската и висок фенер с жалузи и ламаринен покрив; средната зала е с остъклен покрив,
// ламаринено било и светлинник. Зад главния и задния портал има медни полуцилиндрични покриви.
//
// Фасадите са в halls-facade.js, порталите и кулата в halls-portals.js. Мерките и кое е
// приблизително са в отчета (раздел за 18.12).
import * as THREE from '../../vendor/three/three.module.js';
import { building } from './kit.js?v=1337b760';
import { barrel } from './nevsky-domes.js?v=1337b760';
import { EAVE, bay, crown, pavilionFace, strip } from './halls-facade.js?v=1337b760';
import { attic, clockTower, grandPortal, sidePortal, span } from './halls-portals.js?v=1337b760';

const AXIS = -12.7;
export const view = { bearing: 250, pitch: 55, maxZoom: 18.4 };

const palette = {
  stone: '#e2dccf', trim: '#eee8db', plaster: '#ebd2a1', brick: '#8f4537', granite: '#8d8a84',
  recess: '#6b6357', tile: '#b4553a', dial: '#f5f2e9',
  glass: { color: '#2d3a42', roughness: 0.3, metalness: 0.15 },
  iron: { color: '#2c2c2b', roughness: 0.6, metalness: 0.3 },
  zinc: { color: '#a7ada9', roughness: 0.55, metalness: 0.35 },
  copper: { color: '#8a5b3d', roughness: 0.6, metalness: 0.35 },
  slate: { color: '#55625d', roughness: 0.6, metalness: 0.2 },
};

// Лицата по кадастъра: крилата на изток и запад при x = ±32,5, на север и юг при y = ±26,4;
// ъглите излизат с 0,2 м (до ±32,7 и ±26,6).
const X = 32.5, Y = 26.4, CX = 32.7, CY = 26.6;
const SIDES = [-1, 1];
const STEP = 3.925; // осите на източната и западната фасада

/** Източната или западната фасада: ъгли, по четири оси, кули, ивици и голям портал. */
function front(f) {
  const m = f.length / 2;
  for (const k of SIDES) {
    pavilionFace(f, ...span(m, k, 23.9, 26.6), 0.2, { rustic: true });
    for (let i = 0; i < 4; i++) bay(f, ...span(m, k, 8.2 + i * STEP, 8.2 + (i + 1) * STEP));
    crown(f, ...span(m, k, 8.2, 23.9));
    pavilionFace(f, ...span(m, k, 5.7, 8.2), 0.2);
    strip(f, ...span(m, k, 5.0, 5.7));
    crown(f, ...span(m, k, 5.0, 5.7));
  }
  grandPortal(f, m);
}

/** Северната или южната фасада: ъгли, по шест оси и страничен портал. */
function side(f) {
  const m = f.length / 2;
  for (const k of SIDES) {
    pavilionFace(f, ...span(m, k, 30.0, 32.7), 0.2, { rustic: true });
    for (let i = 0; i < 6; i++) bay(f, ...span(m, k, 6 + i * 4, 10 + i * 4));
    crown(f, ...span(m, k, 6.0, 30.0));
  }
  sidePortal(f, m);
}

/** Скатен покрив от правоъгълника lo [x0, x1, y0, y1] на z0 до правоъгълника hi на z1. */
function frustum(P, mat, [x0, x1, y0, y1], [X0, X1, Y0, Y1], z0, z1) {
  const lo = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], hi = [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    ...lo.flatMap(([x, y]) => [x, y, z0]), ...hi.flatMap(([x, y]) => [x, y, z1]),
  ], 3));
  g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]);
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  P.own(mat, flat, new THREE.Matrix4());
  return { lo, hi };
}

/** Керемиден скатен покрив: редовете керемиди са хоризонтални стъпала, ребрата са с капаци. */
function tiled(P, rlo, rhi, z0, z1) {
  const { lo, hi } = frustum(P, 'tile', rlo, rhi, z0, z1);
  const runs = [hi[0][1] - lo[0][1], lo[1][0] - hi[1][0], lo[2][1] - hi[2][1], hi[0][0] - lo[0][0]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, n = Math.round(Math.hypot(runs[i], z1 - z0) / 0.4);
    for (let k = 1; k < n; k++) {
      const t = k / n, z = z0 + (z1 - z0) * t;
      const [ax, ay] = [lo[i][0] + (hi[i][0] - lo[i][0]) * t, lo[i][1] + (hi[i][1] - lo[i][1]) * t];
      const [bx, by] = [lo[j][0] + (hi[j][0] - lo[j][0]) * t, lo[j][1] + (hi[j][1] - lo[j][1]) * t];
      const along = i % 2 === 0;
      P.box('tile', (ax + bx) / 2, (ay + by) / 2, z - 0.03, along ? Math.abs(bx - ax) : 0.1, along ? 0.1 : Math.abs(by - ay), 0.06);
    }
    P.rod('tile', [lo[i][0], lo[i][1], z0 + 0.05], [hi[i][0], hi[i][1], z1 + 0.05], 0.08);
  }
}

/**
 * Фенерът над северната или южната зала: обем с лента от прозорци с жалузи между стойки и нисък
 * ламаринен покрив на четири ската с широка стряха, фалцове и било (Commons 2012 PD 02).
 */
function lantern(P, y0, y1) {
  const x = 26.6, z0 = 13.2, z1 = 14.95, ym = (y0 + y1) / 2, ridge = 16.5, rx = x - 3.7;
  P.box('zinc', 0, ym, z0, 2 * x, y1 - y0, z1 - z0);
  for (const s of SIDES) {
    const y = s > 0 ? y1 : y0, xe = s * x;
    P.box('glass', 0, y + s * 0.02, 13.8, 2 * x - 0.3, 0.04, 0.75);
    P.box('zinc', 0, y + s * 0.06, 13.68, 2 * x, 0.12, 0.1);
    P.box('glass', xe + s * 0.02, ym, 13.8, 0.04, y1 - y0 - 0.3, 0.75);
    P.box('zinc', xe + s * 0.06, ym, 13.68, 0.12, y1 - y0, 0.1);
    for (let i = 0; i <= 40; i++) P.box('zinc', -x + 2 * x * i / 40, y + s * 0.05, 13.75, 0.1, 0.1, 0.85);
    for (let i = 0; i <= 6; i++) P.box('zinc', xe + s * 0.05, y0 + (y1 - y0) * i / 6, 13.75, 0.1, 0.1, 0.85);
    P.box('zinc', 0, s > 0 ? y1 + 0.6 : y0 - 0.6, z1 - 0.16, 2 * x + 1.3, 0.06, 0.18);
    P.box('zinc', s * (x + 0.65), ym, z1 - 0.16, 0.06, y1 - y0 + 1.2, 0.18);
  }
  frustum(P, 'zinc', [-x - 0.65, x + 0.65, y0 - 0.6, y1 + 0.6], [-rx, rx, ym - 0.01, ym + 0.01], z1, ridge);
  for (let i = 0; i <= 50; i++) {
    const xi = -rx + 2 * rx * i / 50;
    for (const s of SIDES) P.rod('zinc', [xi, s > 0 ? y1 + 0.6 : y0 - 0.6, z1 + 0.03], [xi, ym, ridge + 0.03], 0.025);
  }
  P.rod('zinc', [-rx, ym, ridge + 0.04], [rx, ym, ridge + 0.04], 0.07);
  for (const sx of SIDES) {
    for (const sy of SIDES) {
      P.rod('zinc', [sx * (x + 0.65), sy > 0 ? y1 + 0.6 : y0 - 0.6, z1 + 0.03], [sx * rx, ym, ridge + 0.04], 0.05);
    }
  }
}

/**
 * Средната зала: остъклени долни скатове с железни шпроси, ламаринен горен пояс и
 * светлинник по билото.
 */
function nave(P) {
  frustum(P, 'glass', [-30.4, 30.4, -6.5, 6.5], [-28.0, 28.0, -2.3, 2.3], EAVE, 12.9);
  frustum(P, 'zinc', [-28.0, 28.0, -2.3, 2.3], [-26.6, 26.6, -0.55, 0.55], 12.9, 14.35);
  P.box('glass', 0, 0, 14.35, 53.2, 1.1, 0.4);
  frustum(P, 'zinc', [-26.85, 26.85, -0.8, 0.8], [-26.6, 26.6, -0.01, 0.01], 14.75, 15.05);
  for (const s of SIDES) {
    for (let x = -27.6; x <= 27.61; x += 1.2) {
      P.rod('iron', [x, s * 6.5, EAVE + 0.03], [x, s * 2.3, 12.93], 0.03);
      P.box('iron', x, s * 0.56, 14.35, 0.06, 0.06, 0.4);
    }
    P.rod('iron', [-29.2, s * 4.4, 11.18], [29.2, s * 4.4, 11.18], 0.035);
    P.rod('zinc', [-28.0, s * 2.3, 12.92], [28.0, s * 2.3, 12.92], 0.05);
  }
}

/** Медният полуцилиндричен покрив зад голямата арка, от from до to по x, с фалцове и било. */
function hood(P, from, to) {
  const top = barrel(P, 'copper', from, to, 4.55, EAVE, 3.95, 0.1, 20);
  for (let x = from + 0.55; x < to - 0.25; x += 0.6) {
    for (let k = 2; k < top.length; k += 2) {
      const [y0, z0] = top[k - 2], [y1, z1] = top[k];
      P.rod('copper', [x, y0, z0 + 0.02], [x, y1, z1 + 0.02], 0.03);
    }
  }
  P.rod('copper', [from, 0, top[10][1] + 0.03], [to, 0, top[10][1] + 0.03], 0.06);
}

/** Керемиден покрив над страничния портал, от фронтона назад до големия скат (ортофото). */
function crossGable(P, y0, y1) {
  const shape = new THREE.Shape([[-4.4, EAVE], [4.4, EAVE], [0, 12.3]].map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  P.own('tile', g, new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, y0, 0, 1, 0, 0, 0, 0, 0, 1));
  P.rod('tile', [0, y0, 12.33], [0, y1, 12.33], 0.08);
}

function draw(P) {
  // ядрото е зад най-дълбоките ниши на порталите (0,7 м зад лицето)
  P.box('stone', 0, 0, 0, 2 * (X - 0.8), 2 * (Y - 0.8), EAVE);
  // стените обратно на часовника: външната страна е вдясно
  const east = P.wall([X, -CY], [X, CY]), west = P.wall([-X, CY], [-X, -CY]);
  front(east);
  front(west);
  side(P.wall([CX, Y], [-CX, Y]));
  side(P.wall([-CX, -Y], [CX, -Y]));

  // покривите: две керемидени зали с фенери, остъклена средна зала, медни покриви на порталите
  for (const s of SIDES) {
    const [y0, y1] = s > 0 ? [6.5, Y + 0.57] : [-Y - 0.57, -6.5];
    const [l0, l1] = s > 0 ? [12.5, 21.3] : [-21.3, -12.5];
    tiled(P, [-X - 0.57, X + 0.57, y0, y1], [-26.7, 26.7, l0, l1], EAVE, 13.6);
    lantern(P, l0 + 0.1, l1 - 0.1);
    crossGable(P, s > 0 ? 22.4 : -26.0, s > 0 ? 26.0 : -22.4);
    P.box('zinc', s * 31.2, 0, EAVE, 2.4, 13.2, 0.05);
  }
  nave(P);
  hood(P, 27.4, X - 0.65);
  hood(P, -X + 0.65, -27.4);
  clockTower(P, X - 0.55, 0);
  return attic(west, west.length / 2);
}

export const build = building(AXIS, palette, draw);
