// Софийска минерална баня, днес Регионален исторически музей (арх. Петко Момчилов и Фридрих
// Грюнангер, 1906–1913). Главната фасада гледа на запад към пл. „Бански“ (−X в собствената ос):
// входен павилион с голям портал и купол на висок барабан, две крила с жълти пана и керемиди,
// крайни павилиони с арковидни фронтони и широки куполи. Стените са бели с тънки червени пояси.
// Зад средата е високият комин. Тялото следва кадастралния контур. По снимки 01, 03, 04 и 05.
import * as THREE from 'three';
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = -12.2;
export const view = { bearing: 80, pitch: 55, maxZoom: 18.3 };

const palette = {
  wall: '#f1ebdf', stripe: '#a5563f', ochre: '#d9a743', trim: '#f6f1e6', shade: '#ddd2bf',
  tile: '#b9553a', dome: { color: '#6d4a45', metalness: 0.3, roughness: 0.55 }, chimney: '#c8a066',
  opening: '#2f2b27', glass: { color: '#37444b', roughness: 0.35 },
};

const EAVE = 9.4; // крилата: два етажа
const drum = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2);
const round = new THREE.CylinderGeometry(1, 1, 1, 16).rotateX(Math.PI / 2);
// полуцилиндричен свод с ос по X (горната половина), и същият с ос по Y
const vaultX = new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2);
const vaultY = vaultX.clone().rotateZ(Math.PI / 2);

/** Бяла стена с тънки червени пояси, цокъл и корниз. */
function stripes(f, top, from = 0, to = f.length, o = 0) {
  for (let z = 1.4; z < top - 0.6; z += 0.72) band(f, 'stripe', z, 0.16, o + 0.03, from, to);
  band(f, 'shade', 0, 0.9, o + 0.06, from, to);
  band(f, 'trim', top - 0.45, 0.45, o + 0.4, from, to);
}

/** Ос на крило: жълто пано, долу правоъгълен двоен прозорец, горе арковиден. */
function bay(f, u, o = 0) {
  f.box('ochre', u, o + 0.05, 1.0, 2.9, 0.06, 7.4);
  window(f, u, 1.6, 1.9, 2.3, { top: 'cornice', o: o + 0.06 });
  f.box('trim', u, o + 0.2, 1.6, 0.12, 0.05, 2.3);
  window(f, u, 5.2, 1.9, 2.5, { top: 'arch', o: o + 0.06 });
  f.box('trim', u, o + 0.2, 5.2, 0.12, 0.05, 2.0);
}

function dome(P, x, y, z, r, { drumH = 3.2, lantern = true, windows = 8 } = {}) {
  P.at('wall', drum, x, y, z + drumH / 2, [r, r, drumH]);
  P.at('ochre', drum, x, y, z + drumH * 0.55, [r + 0.05, r + 0.05, drumH * 0.4]);
  P.at('trim', drum, x, y, z + drumH + 0.15, [r + 0.35, r + 0.35, 0.3]);
  for (let i = 0; i < windows; i++) {
    const a = (i + 0.5) * 2 * Math.PI / windows;
    P.turned('glass', x + r * Math.cos(a), y + r * Math.sin(a), z + drumH * 0.3, 0.12, r * 0.28, drumH * 0.5, a);
  }
  P.dome('dome', x, y, z + drumH + 0.3, r + 0.25, r * 0.75, [[1, 0], [0.92, 0.35], [0.7, 0.72], [0.38, 0.95], [0, 1]], 16);
  if (!lantern) return;
  const top = z + drumH + 0.3 + r * 0.75;
  P.at('wall', round, x, y, top + 0.45, [r * 0.22, r * 0.22, 0.9]);
  P.dome('dome', x, y, top + 0.9, r * 0.26, r * 0.2, null, 12);
  P.rod('dome', [x, y, top + 0.9 + r * 0.2], [x, y, top + 2.2 + r * 0.2], 0.05);
}

/** Павилион: кутия с ивици и голям арковиден фронтон на всяка страна. */
function pavilion(P, x0, y0, x1, y1, h, gableW) {
  const w = x1 - x0, d = y1 - y0;
  P.box('wall', (x0 + x1) / 2, (y0 + y1) / 2, 0, w, d, h);
  const faces = [];
  for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) {
    const f = P.wall(a, b);
    stripes(f, h);
    const u = f.length / 2, gw = Math.min(gableW, f.length - 1.5);
    // арковиден фронтон над корниза: каменна архиволта, жълт тимпан и голям арковиден прозорец
    f.arch('trim', u, h - 1.2, gw + 0.6, gw / 2 + 1.5, 0, 0.5);
    f.arch('ochre', u, 2.0, gw - 0.8, h - 2.0 + gw / 2 - 0.6, 0.02, 0.5);
    f.arch('trim', u, h - 4.9, gw * 0.62, 4.0 + gw * 0.31 + 0.2, 0.52, 0.06);
    f.arch('glass', u, h - 4.7, gw * 0.55, 3.8 + gw * 0.275, 0.56, 0.04);
    f.box('trim', u, 0.62, h - 4.7, 0.14, 0.05, 3.8 + gw * 0.2);
    f.box('trim', u, 0.62, h - 1.6, gw * 0.55, 0.05, 0.14);
    window(f, u, 2.2, gw * 0.4, 2.6, { top: 'cornice', o: 0.52 });
    for (const s of [-1, 1]) window(f, u + s * (gw * 0.33 + 0.35), 2.2, 0.7, 2.6, { top: 'arch', o: 0.52, sill: false });
    faces.push(f);
  }
  // кръстосани сводове от ламарина зад фронтоните
  const r = (gableW + 0.6) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  P.box('wall', cx, cy, h, w - 0.4, d - 0.4, 0.2);
  P.at('dome', vaultX, cx, cy, h, [w + 0.3, r, r]);
  P.at('dome', vaultY, cx, cy, h, [r, d + 0.3, r]);
  return faces;
}

function draw(P, plan) {

  // тялото по кадастралния контур: ивици и оси с жълти пана по всички стени
  P.prism('wall', plan, 0, EAVE);
  for (const f of outline(P, plan[0], 4)) {
    stripes(f, EAVE);
    for (const u of bays(f.length, 3.9, 2.2)) bay(f, u);
  }
  // керемиден покрив по контура и скатове над западните крила
  P.prism('tile', plan, EAVE, 0.35);
  for (const [y0, y1] of [[15, 33.9], [-18, 0.8]]) P.hip('tile', -7.5, (y0 + y1) / 2, EAVE + 0.35, 10.6, y1 - y0, 2.6, 4, y1 - y0 - 6);

  // крайните павилиони с широки куполи и малки кули на ъглите към площада
  for (const [y0, y1] of [[33.9, 44.7], [-28.9, -18]]) {
    pavilion(P, -17.4, y0, -5.4, y1, 12.4, 8.2);
    dome(P, -11.4, (y0 + y1) / 2, 12.6, 4.6);
    for (const y of [y0 + 0.9, y1 - 0.9]) {
      P.at('wall', round, -17.0, y, 13.2, [1.0, 1.0, 1.6]);
      P.dome('dome', -17.0, y, 14.0, 1.15, 1.1, null, 12);
    }
  }

  // централният входен павилион: голям портал със стъпала, купол на висок барабан, кули
  const [cx0, cx1, cy0, cy1] = [-15.9, -4.5, 0.8, 15];
  const cy = (cy0 + cy1) / 2;
  const sides = pavilion(P, cx0, cy0, cx1, cy1, 13.2, 9.6);
  const front = sides[3]; // западната страна
  const u = front.length / 2;
  // входът: плитък преддверен портал с арка, колони и стъпала към площада
  const D = 1.8;
  front.box('wall', u, D / 2 + 0.5, 0, 7.4, D, 8.6);
  front.box('trim', u, D + 0.6, 8.4, 7.9, 0.4, 0.5);
  front.arch('trim', u, 0.9, 5.6, 7.0, D + 0.5, 0.12);
  front.arch('shade', u, 0.9, 4.6, 6.5, D + 0.6, 0.06);
  front.arch('glass', u, 4.8, 3.0, 2.4, D + 0.66, 0.04);
  front.box('opening', u, D + 0.68, 0.9, 2.4, 0.05, 3.4);
  for (const s of [-1, 1]) {
    front.column('trim', u + s * 3.1, D + 0.9, 0.9, 0.3, 5.6);
    front.box('trim', u + s * 3.1, D + 0.9, 6.5, 0.8, 0.8, 0.35);
  }
  for (let i = 0; i < 4; i++) front.box('shade', u, D + 0.5 + 0.4 * (4 - i), 0, 7.6, 0.4, 0.22 * (i + 1));
  dome(P, (cx0 + cx1) / 2, cy, 13.4, 3.6, { drumH: 4.4 });
  for (const y of [cy0 + 1.0, cy1 - 1.0]) {
    P.at('wall', round, cx0 + 0.6, y, 14.2, [1.1, 1.1, 2.0]);
    P.dome('dome', cx0 + 0.6, y, 15.2, 1.25, 1.2, null, 12);
    P.rod('dome', [cx0 + 0.6, y, 16.4], [cx0 + 0.6, y, 17.2], 0.04);
  }

  // комин на котелното зад средата
  P.box('chimney', 18, 8, 0, 2.4, 2.4, 31);
  P.box('trim', 18, 8, 29.4, 2.9, 2.9, 0.5);
  P.box('chimney', 18, 8, 30, 2.7, 2.7, 1.2);
  for (let z = 14; z < 29; z += 3.5) P.box('stripe', 18, 8, z, 2.5, 2.5, 0.25);

}

export const build = building(AXIS, palette, draw);
