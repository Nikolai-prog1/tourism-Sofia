// Буюк джамия (1451–1474), днес Национален археологически институт с музей, кадастрален контур
// 68134.100.42.2. Квадратна молитвена зала с девет оловни купола (3 × 3, средният е най-голям)
// под нисък ламаринен покрив; входната фасада е към +Y (на север-северозапад), с по-нисък
// бивш портик зад нея. Зидария от камък с тухлени редове, два реда арковидни прозорци с
// тухлени арки, среден ризалит с извит фронтон, окулус, голяма тухлена арка и каменен портал.
// По снимки 01–05 на сградата и на музея (всички са на входната фасада).
import * as THREE from 'three';
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = 21.3;
export const view = { bearing: 160, pitch: 55, maxZoom: 18.8 };

const palette = {
  wall: '#836757', brick: '#8b4b3a', course: '#77574a', stone: '#c9c0b0', trim: '#cfcac0', roof: '#9da2a6',
  lead: { color: '#a3a8ab', metalness: 0.3, roughness: 0.65 }, paving: '#bdb7ac', pipe: '#6f7376',
  opening: '#3a2a20', glass: { color: '#2f3236', roughness: 0.35 },
};

const EAVE = 10.4;
const FRONT = 23.4; // входната фасада
const PORCH = 17.0; // от тук до фасадата е бившият портик, под по-нисък покрив
const drum = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2);
const round = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2);

/** Стена с каменно-тухлена зидария и два реда арковидни прозорци. */
function masonry(f, windows = true) {
  for (let z = 0.75; z < EAVE - 0.6; z += 0.75) band(f, 'course', z, 0.07, 0.015);
  band(f, 'stone', 0, 0.45, 0.1);
  band(f, 'trim', EAVE - 0.25, 0.25, 0.45);
  band(f, 'pipe', EAVE - 0.05, 0.12, 0.55);
  if (!windows) return;
  for (const u of bays(f.length, 3.6, 2.2)) {
    for (const z of [1.5, 6.1]) {
      f.arch('brick', u, z - 0.25, 2.0, 2.85, 0.02, 0.06);
      window(f, u, z, 1.25, 2.35, { top: 'arch', frame: 'stone', sill: z > 2 });
    }
  }
}

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  for (const f of outline(P, plan[0], 3)) {
    if (f.mid[1] > FRONT + 0.2 && f.length < 10) continue; // ризалитът е отделно
    masonry(f);
  }

  // покриви: нисък ламаринен над залата и още по-нисък над бившия портик
  P.hip('roof', 0, -2.2, EAVE, 36.4, 38.8, 1.8, 30, 32);
  P.hip('roof', 0, (PORCH + FRONT) / 2 + 0.1, EAVE, 36.4, FRONT - PORCH + 0.4, 1.0, 34, FRONT - PORCH - 1.4);

  // деветте купола на осмостенни барабани
  for (const x of [-11.6, 0, 11.6]) {
    for (const y of [-13.4, -1.7, 10.0]) {
      const big = x === 0 && y === -1.7;
      const r = big ? 5.0 : 3.4, d = big ? 2.4 : 1.3, z = EAVE + 1.2;
      P.at('roof', drum, x, y, z + d / 2, [r + 0.4, r + 0.4, d]);
      P.at('trim', drum, x, y, z + d - 0.1, [r + 0.6, r + 0.6, 0.25]);
      P.dome('lead', x, y, z + d, r, r * 0.62, null, 28);
      P.at('lead', round, x, y, z + d + r * 0.62 + 0.25, [0.18, 0.18, 0.5]);
    }
  }
  // комин (остатък от старата отоплителна система) в десния заден ъгъл на фасадата
  P.box('stone', 13.8, 14.6, EAVE, 1.4, 1.4, 4.2);
  P.box('trim', 13.8, 14.6, EAVE + 4.2, 1.8, 1.8, 0.3);

  // средният ризалит: извит фронтон с окулус, голяма тухлена арка, прозорец и портал
  const f = P.wall([4.0, 23.8], [-4.0, 23.8]);
  const c = f.length / 2;
  masonry(f, false);
  f.segment('wall', c, EAVE - 0.3, 8.0, 2.4, 1.3, 0, 0.6);
  f.segment('trim', c, EAVE + 1.9, 8.4, 0.5, 1.3, 0.25, 0.4);
  f.box('trim', c - 4.1, 0.4, EAVE - 0.3, 0.6, 0.8, 0.35);
  f.box('trim', c + 4.1, 0.4, EAVE - 0.3, 0.6, 0.8, 0.35);
  f.shape('stone', round, c, 0.62, EAVE + 1.0, [0.55, 0.55, 0.12]);
  f.shape('glass', round, c, 0.68, EAVE + 1.0, [0.35, 0.35, 0.08]);
  f.arch('brick', c, 3.6, 6.6, 6.6, 0.02, 0.06);
  f.arch('wall', c, 4.1, 5.6, 6.0, 0.05, 0.05);
  window(f, c, 5.9, 1.45, 2.5, { top: 'arch', frame: 'stone' });
  f.box('stone', c, 0.06, 0.4, 2.9, 0.24, 3.55);
  f.box('opening', c, 0.2, 0.4, 2.0, 0.08, 2.75);
  f.box('brick', c, 0.24, 3.25, 2.6, 0.12, 0.5); // надписът „Археологически музей“
  for (const s of [-1, 1]) f.box('pipe', c + s * 4.35, 0.15, 0, 0.18, 0.18, EAVE);

  // извити фронтончета в краищата на фасадата
  for (const [a, b] of [[[17.6, 23.4], [4.0, 23.4]], [[-4.2, 23.5], [-17.7, 23.4]]]) {
    const g = P.wall(a, b);
    for (const u of [1.3, g.length - 1.3]) {
      g.segment('wall', u, EAVE - 0.2, 2.2, 0.9, 0.6, 0, 0.5);
      g.segment('trim', u, EAVE + 0.6, 2.4, 0.25, 0.6, 0.2, 0.3);
    }
  }

  // лапидариумът пред фасадата: стели, колони и надгробни камъни
  const stones = [[-15.2, 0.9, 1.1], [-12.6, 0.5, 1.6], [-10.1, 0.7, 0.9], [-7.8, 0.4, 1.8], [-5.6, 0.8, 1.2],
    [5.6, 0.6, 1.5], [7.7, 0.9, 1.0], [9.9, 0.5, 2.0], [12.4, 0.8, 1.3], [15.1, 0.5, 1.7]];
  for (const [x, w, h] of stones) P.box('stone', x, FRONT + 1.4, 0, w, 0.45, h);
  for (const x of [-9.0, 6.8, 13.6]) P.column('stone', x, FRONT + 2.2, 0, 0.25, 2.1);
  P.box('paving', 0, FRONT + 1.6, 0, 36, 3.6, 0.08);

}

export const build = building(AXIS, palette, draw);
