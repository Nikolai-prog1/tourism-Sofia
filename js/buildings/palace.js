// Бившият Княжески дворец, днес Национална галерия „Двореца“ и Етнографски музей
// (арх. Виктор Румпелмайер, 1880–1882; разширен до 1896 г. със задния блок към градината).
//
// Собствена ос: +x по дългата фасада, която гледа към пл. „Княз Александър I“ (−y), +y към градината.
// Отляво надясно по фасадата: западният павилион с високата двуетажна мансарда, крило А с пирамидален
// покрив, главното крило с ламаринения покрив и средния павилион над входа, крило Г към ул. „Съборна“.
// Зад крило Г е триетажният заден блок с ъгловите еркери и еркера с герба.
// Мерките са от кадастралния контур, сателитна снимка и снимки от Wikimedia Commons; височините са
// приблизителни (вж. отчета от 18.12).
import * as THREE from '../../vendor/three/three.module.js';
import { bays, building, outline } from './kit.js?v=1337b760';
import { hip as seamed, octagon } from '../theatre-roofs.js?v=1337b760';
import { capital as volutes, stroke } from '../theatre-sculpture.js?v=1337b760';
import {
  arms, ball, balustrade, beam, bell, bracket, cartouche, chimney, cornice, cresting, cut, figure, griffin,
  ironColumn, ironRail, ledge, lucarne, mansard, mask, oeil, opening, pilaster, quoins, ring, rustic, spire,
  trophy, urn, wreath,
} from './palace-parts.js?v=1337b760';

const AXIS = -37.8;
export const view = { bearing: 38, pitch: 60, maxZoom: 18.5 };

const palette = {
  wall: '#dcbb76', groove: '#a88b55', trim: '#efe6d2', ivory: '#f4eddc', stone: '#d8d1c0', shade: '#5d4c35',
  granite: '#9a978f', slate: { color: '#55534f', roughness: 0.62 }, edge: '#6c6b66',
  tin: { color: '#9ea3a6', roughness: 0.5 }, rust: '#7d6b5f', glass: { color: '#2f3a40', roughness: 0.3 },
  iron: { color: '#2a2e2e', roughness: 0.55 }, door: '#4a3526',
};

const sides = [-1, 1];
const EAVE = 13.84; // горният ръб на корниза към площада
const HIGH = 16.44; // корнизът на задния блок

// Нивата на двуетажните крила към площада: гранитен цокъл, рустиран партер, пиано нобиле, антаблемент.
const FRONT = {
  socle: 1.9, belt: 6.6, ground: { z: 2.85, w: 1.15, h: 2.25 },
  floors: [{ z: 8.1, w: 1.2, h: 2.2, apron: true }], arch: 11.25, cornice: 12.6,
};
// Задният блок към градината: три етажа над по-нисък цокъл.
const GARDEN = {
  socle: 1.0, belt: 5.2, ground: { z: 1.75, w: 1.3, h: 2.6 },
  floors: [{ z: 7.0, w: 1.3, h: 2.9, apron: true, belt: 11.0 }, { z: 12.2, w: 1.2, h: 2.0 }],
  arch: 14.8, cornice: 15.2,
};
// Ниските пристройки зад главното крило.
const LOW = {
  socle: 1.2, belt: 5.2, ground: { z: 2.0, w: 1.1, h: 2.2 },
  floors: [{ z: 6.6, w: 1.15, h: 2.1 }], arch: 9.35, cornice: 9.8,
};

/** Мястото u по стената f на абсцисата (или ординатата) c; стените са успоредни на осите. */
const U = (f, c) => (f.t[0] ? (c - f.origin[0]) * f.t[0] : (c - f.origin[1]) * f.t[1]);
function range(f, a, b) {
  if (a === undefined) return [0, f.length];
  const p = U(f, a), q = U(f, b);
  return [Math.min(p, q), Math.max(p, q)];
}

/** Порта с арка: тъмни крила, остъклен полукръг над тях, рамка и ключ. */
function portal(f, u, z, w, h) {
  f.arch('door', u, z, w, h, 0, 0.06);
  f.arch('glass', u, z + h - w / 2, w - 0.16, (w - 0.16) / 2 + 0.01, 0.06, 0.02);
  f.box('trim', u, 0.07, z + h - w / 2 - 0.06, w, 0.03, 0.08);
  f.box('shade', u, 0.07, z, 0.05, 0.02, h - w / 2 - 0.06);
  f.archFrame('trim', u, z, w, h, 0.24, 0, 0.18);
  f.box('trim', u, 0.13, z + h - 0.06, 0.34, 0.26, 0.5);
}

/**
 * Етажите на фасада по схема L: цокъл, рустиран партер, пояси, горни етажи и антаблемент.
 * axes са абсцисите на осите (at — същото, но по стената); hoods са покритията на прозорците по етажи.
 * base, ground, upper и top изключват частите, които се рисуват отделно.
 */
function storeys(f, axes, {
  L = FRONT, from, to, at, hoods = [['flat']], base = true, ground = true, upper = true, top = true,
  doors = [], door = { z: L.socle, h: 3.4 }, narrow = 0,
} = {}) {
  const [a, b] = range(f, from, to);
  const us = at ?? axes.map((c) => U(f, c)), ds = doors.map((c) => U(f, c));
  const g = L.ground, gw = g.w - narrow;
  if (base) {
    let spans = [[a, b]];
    if (door.z < L.socle) for (const u of ds) spans = cut(spans, u - 1.35, u + 1.35);
    for (const [p, q] of spans) {
      ledge(f, 'granite', 0, L.socle - 0.12, 0.24, p, q);
      ledge(f, 'granite', L.socle - 0.12, 0.12, 0.32, p, q);
    }
    ledge(f, 'trim', L.belt, 0.5, 0.2, a, b);
  }
  if (ground) {
    const holes = [...us.map((u) => [u - gw / 2 - 0.18, u + gw / 2 + 0.18, g.z - 0.26, g.z + g.h + 0.5]),
      ...ds.map((u) => [u - 1.05, u + 1.05, door.z, door.z + door.h + 0.35])];
    rustic(f, L.socle, L.belt, holes, { from: a, to: b });
    for (const u of us) opening(f, u, g.z, gw, g.h, { top: 'key' });
    for (const u of ds) portal(f, u, door.z, 1.6, door.h);
  }
  if (upper) L.floors.forEach((s, k) => {
    const list = hoods[Math.min(k, hoods.length - 1)];
    ledge(f, 'trim', s.z - 0.24, 0.12, 0.09, a, b);
    us.forEach((u, i) => opening(f, u, s.z, s.w - narrow, s.h, { top: list[i % list.length], apron: s.apron }));
    if (s.belt) ledge(f, 'trim', s.belt, 0.5, 0.2, a, b);
  });
  if (top) {
    ledge(f, 'trim', L.arch, 0.3, 0.13, a, b);
    ledge(f, 'trim', L.arch + 0.3, 0.07, 0.17, a, b);
    cornice(f, L.cornice, { from: a, to: b });
  }
}

/** Вдлъбнато крило с волута: от ъгъла (u0, z0) навън към s с ширина w и височина h ≥ w. */
function wing(u0, z0, s, w, h) {
  const pts = [[u0, z0], [u0 + s * w, z0]];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI / 2;
    pts.push([u0 + s * w * (1 - Math.sin(a)), z0 + h - w * Math.cos(a)]);
  }
  return pts;
}

const tri = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z], [u, z + h]];

/** Рамка от четири летви около табла. */
function frame4(f, u0, u1, z0, z1, o = 0, t = 0.08) {
  const c = (u0 + u1) / 2, L = u1 - u0;
  f.box('trim', c, o + 0.03, z0, L, 0.06, t);
  f.box('trim', c, o + 0.03, z1 - t, L, 0.06, t);
  for (const u of [u0 + t / 2, u1 - t / 2]) f.box('trim', u, o + 0.03, z0, t, 0.06, z1 - z0);
}

/** Гигантски пиластър с канелюри и йонийски капител с волути. */
function giant(f, u, z0, z1, w) {
  f.box('trim', u, 0.11, z0, w + 0.18, 0.22, 0.32);
  f.box('trim', u, 0.075, z0 + 0.32, w, 0.15, z1 - z0 - 0.66);
  for (const k of [-0.3, -0.1, 0.1, 0.3]) f.box('groove', u + k * w, 0.152, z0 + 0.62, 0.035, 0.006, z1 - z0 - 1.3);
  volutes(f, u, 0.17, z1 - 0.3, w * 1.2);
  f.box('trim', u, 0.12, z1 - 0.12, w + 0.3, 0.24, 0.12);
}

/** Серлиана: прозорец с арка между два тесни прозореца, колонки и балюстрада отдолу. */
function serliana(f, u, z) {
  balustrade(f, u - 1.5, u + 1.5, z - 0.83, 0.8, 0, { depth: 0.16, step: 0.21, ends: false });
  opening(f, u, z, 1.35, 3.0, { arch: true, top: null });
  mask(f, u, 0.12, z + 3.02, 0.8);
  for (const s of sides) {
    opening(f, u + s * 1.18, z, 0.5, 2.15, { top: null, sash: false });
    f.box('trim', u + s * 1.18, 0.1, z + 2.3, 0.95, 0.2, 0.16);
    f.column('trim', u + s * 0.86, 0.14, z, 0.09, 2.3);
  }
}

/** Бароковата капандура над средната ос на западния павилион: арка, вдлъбнати крила и картуш. */
function baroqueDormer(f, u, o, z) {
  f.arch('wall', u, z, 3.0, 4.45, o - 0.3, 0.3);
  f.arch('slate', u, z, 2.9, 4.4, o - 3.2, 2.9);
  f.archFrame('trim', u, z + 0.1, 3.0, 4.35, 0.2, o, 0.14);
  opening(f, u, z + 0.75, 1.0, 1.95, { arch: true, top: null, o });
  for (const s of sides) {
    f.box('trim', u + s * 1.15, o + 0.07, z, 0.3, 0.14, 2.75);
    f.box('trim', u + s * 1.15, o + 0.1, z + 2.75, 0.42, 0.2, 0.16);
    f.panel('wall', wing(u + s * 1.5, z, s, 1.05, 1.65), o - 0.7, 0.7);
    f.shape('trim', ring, u + s * 2.42, o + 0.05, z + 0.42, [0.26, 0.26, 0.26]);
    stroke(f, 'trim', Array.from({ length: 6 }, (_, i) => {
      const a = (i / 5) * Math.PI / 2;
      return [u + s * (1.5 + 1.05 * (1 - Math.sin(a))), o + 0.04, z + 1.65 - 1.05 * Math.cos(a), 0.06];
    }), 4);
  }
  f.box('trim', u, o + 0.12, z + 2.91, 3.3, 0.24, 0.16);
  cartouche(f, u, o + 0.1, z + 3.65, 0.9, 0.75);
  urn(f, u, o - 0.3, z + 4.5, 0.7, 'stone');
}

/** Каменната капандура над входа: колонки, сегментен фронтон с трофей, волути и урни. */
function stoneDormer(f, u, o, z) {
  f.box('stone', u, o - 1.6, z, 4.8, 3.2, 3.7);
  opening(f, u, z + 0.45, 1.3, 2.4, { arch: true, top: null, o });
  cartouche(f, u, o + 0.08, z + 3.05, 0.7, 0.45);
  for (const s of sides) {
    f.box('stone', u + s * 1.6, o + 0.22, z, 0.5, 0.5, 0.25);
    f.column('stone', u + s * 1.6, o + 0.22, z + 0.25, 0.17, 2.9);
    f.box('stone', u + s * 1.6, o + 0.22, z + 3.15, 0.48, 0.48, 0.25);
    f.panel('stone', wing(u + s * 2.4, z, s, 1.0, 1.9), o - 0.6, 0.6);
    f.shape('stone', ring, u + s * 3.3, o + 0.05, z + 0.3, [0.26, 0.26, 0.26]);
    urn(f, u + s * 2.1, o + 0.1, z + 3.7, 0.8, 'stone');
  }
  f.box('stone', u, o + 0.2, z + 3.4, 5.2, 0.4, 0.3);
  f.segment('stone', u, z + 3.7, 5.0, 1.0, 0.9, o - 0.2, 0.55);
  trophy(f, u, o + 0.32, z + 4.15, 0.45);
  urn(f, u, o, z + 4.7, 0.8, 'stone');
}

/** Едикулата над западния ризалит: атика с прозорец, фронтон с трофей, уши с волути и скулптурна група. */
function aedicule(f, u) {
  const z = EAVE;
  f.box('wall', u, -1.5, z, 9.2, 3.0, 2.7);
  opening(f, u, z + 0.35, 1.3, 1.85, { arch: true, top: null });
  for (const s of sides) {
    pilaster(f, u + s * 4.3, z, z + 2.6, 0.55);
    f.panel('wall', wing(u + s * 4.6, z, s, 1.5, 2.0), -0.8, 0.8);
    f.shape('trim', ring, u + s * 5.95, 0.05, z + 0.42, [0.32, 0.32, 0.32]);
    for (let i = 0; i < 4; i++) f.shape('ivory', ball, u + s * (4.85 + 0.3 * i), 0.04, z + 1.75 - 0.42 * i, [0.18, 0.06, 0.12]);
    urn(f, u + s * 4.9, -0.1, z + 2.82, 0.95);
  }
  f.box('trim', u, 0.12, z + 2.6, 9.8, 0.25, 0.22);
  f.panel('wall', tri(u, z + 2.82, 9.6, 3.1), -0.3, 0.3);
  f.panel('slate', tri(u, z + 2.82, 9.4, 3.0), -3.8, 3.5);
  f.panel('trim', tri(u, z + 2.82, 10.2, 3.35), 0, 0.28, 0, [tri(u, z + 3.05, 9.0, 2.65)]);
  trophy(f, u, 0.05, z + 3.95, 0.85);
  f.box('stone', u, -0.2, z + 5.95, 1.7, 0.9, 0.4);
  griffin(f, u - 0.5, -0.2, z + 6.35, 1.0, -1);
  figure(f, u + 0.4, -0.2, z + 6.35, 0.95, -1);
}

function westBlock(P) {
  P.prism('wall', [[[-38.5, -11.7], [-11.5, -11.7], [-11.5, 16.8], [-38.5, 16.8]]], 0, EAVE);

  // Фасадата към площада: пет оси, средната в лек ризалит с балкон и серлиана.
  const f = P.wall([-38.5, -11.7], [-11.5, -11.7]);
  storeys(f, [-35.5, -30.9, -25.25, -19.6, -15.0], { upper: false });
  quoins(f, 0.45, 7.1, 11.25, 0.9, -1);
  quoins(f, f.length - 0.45, 7.1, 11.25, 0.9, 1);
  for (const c of [-35.5, -30.9, -19.6, -15.0]) {
    const u = U(f, c);
    for (const s of sides) pilaster(f, u + s * 1.6, 7.1, 11.25, 0.5);
    balustrade(f, u - 0.85, u + 0.85, 7.12, 0.8, 0, { depth: 0.16, step: 0.2, ends: false });
    opening(f, u, 7.95, 1.45, 3.0, { arch: true, top: null });
    mask(f, u, 0.12, 10.98, 0.8);
  }
  storeys(P.wall([-11.5, -11.7], [-11.5, -10.65]), []);

  P.box('wall', -25.25, -11.825, 0, 5.3, 0.25, EAVE - 0.1);
  const g = P.wall([-27.9, -11.95], [-22.6, -11.95]);
  storeys(g, [-25.25], { upper: false });
  for (const u of [0.32, 4.98]) pilaster(g, u, 7.1, 11.25, 0.55, { fluted: true });
  opening(g, 2.65, 7.2, 1.5, 3.85, { arch: true, top: null });
  mask(g, 2.65, 0.12, 10.88, 0.85);
  for (const s of sides) {
    const u = 2.65 + s * 1.38;
    g.box('trim', u, 0.06, 7.15, 0.86, 0.12, 2.75);
    g.box('stone', u, 0.1, 7.25, 0.62, 0.06, 2.5);
    for (let k = 0; k < 9; k++) g.box('shade', u, 0.14, 7.45 + k * 0.25, 0.58, 0.02, 0.05);
    g.box('trim', u, 0.12, 9.9, 1.0, 0.24, 0.2);
    wreath(g, u, 0.06, 10.6, 0.32);
  }
  g.box('trim', 2.65, 0.45, 6.92, 4.7, 0.9, 0.22);
  for (const u of [0.85, 2.0, 3.3, 4.45]) bracket(g, 'trim', u, 0, 6.05, 0.3, 0.85, 0.87);
  balustrade(g, 0.3, 5.0, 7.14, 0.95, 0.62, { depth: 0.26 });
  balustrade(P.wall([-27.6, -11.95], [-27.6, -12.85]), 0, 0.62, 7.14, 0.95, -0.26, { depth: 0.26 });
  balustrade(P.wall([-22.9, -12.85], [-22.9, -11.95]), 0.28, 0.9, 7.14, 0.95, -0.26, { depth: 0.26 });

  // Високата мансарда на два етажа: долният с капандури, горният с волски очи; ламаринен пояс помежду им.
  const R = { x: -25.15, y: -1.6, w: 27.9, d: 20.8 };
  mansard(P, R.x, R.y, EAVE, R.w, R.d, [{ h: 2.86, inset: 1.1, mat: 'slate' }]);
  P.box('tin', R.x, R.y, 16.7, R.w - 2.0, R.d - 2.0, 0.2);
  const up = mansard(P, R.x, R.y, 16.9, R.w - 3.2, R.d - 3.2, [{ h: 3.8, inset: 2.0, mat: 'slate' }]);
  P.box('tin', R.x, R.y, up.z, up.w + 0.24, up.d + 0.24, 0.14);
  for (const i of sides) for (const j of sides) {
    urn(P.world, R.x + i * (R.w / 2 - 1.3), R.y + j * (R.d / 2 - 1.3), 16.9, 0.9, 'trim');
    urn(P.world, R.x + i * up.w / 2, R.y + j * up.d / 2, up.z + 0.14, 0.75, 'trim');
  }
  const rf = P.wall([-39.1, -12.0], [-11.2, -12.0]);
  for (const c of [-35.5, -30.9, -19.6, -15.0]) lucarne(rf, U(rf, c), 0.05, EAVE + 0.1, 1.6, 2.45);
  lucarne(P.wall([-39.1, 8.8], [-39.1, -12.0]), 8.8 + 7.3, 0.05, EAVE + 0.1, 1.6, 2.45);
  lucarne(P.wall([-11.2, -12.0], [-11.2, 8.8]), 6.0, 0.05, EAVE + 0.1, 1.6, 2.45);
  const uf = P.wall([-39.1, -10.05], [-11.2, -10.05]);
  for (const c of [-31.0, -21.7, -15.8]) oeil(uf, U(uf, c), 0, 18.2, 0.45, 1.2);
  oeil(P.wall([-37.15, 8.8], [-37.15, -12.0]), 8.8 + 7.0, 0, 18.2, 0.45, 1.2);
  baroqueDormer(g, 2.65, -0.1, EAVE);
  for (const x of [-28.2, -18.6]) {
    chimney(P, x, -9.75, 15.5, 21.6, 2.0, 1.3, { pots: 5, medallion: 18.0 });
    chimney(P, x, 6.5, 15.5, 21.6, 2.0, 1.3, { pots: 5 });
  }

  // Задната ивица с по-ниска мансарда и двата чупени издатъка към двора.
  mansard(P, -25.0, 12.85, EAVE, 27.6, 8.7, [{ h: 2.6, inset: 1.2, mat: 'slate' }]);
  P.box('tin', -25.0, 12.85, EAVE + 2.6, 25.4, 6.5, 0.12);
  const bf = P.wall([-11.2, 17.2], [-38.8, 17.2]);
  for (const c of [-29.0, -25.0, -21.0]) lucarne(bf, U(bf, c), 0, EAVE + 0.1, 1.4, 2.2);
  const b = P.wall([-11.5, 16.8], [-38.5, 16.8]);
  storeys(b, [-37.5, -30.4, -27.7, -25.0, -22.3, -19.6]);
  for (const [x0, x1] of [[-36.5, -31.9], [-17.5, -12.9]]) {
    const ring6 = [[x0, 16.8], [x1, 16.8], [x1, 19.2], [x1 - 0.6, 19.8], [x0 + 0.6, 19.8], [x0, 19.2], [x0, 16.8]];
    P.prism('wall', [ring6], 0, EAVE);
    for (const w of outline(P, ring6, 0.5)) {
      if (w.mid[1] < 17) continue;
      storeys(w, [], { at: w.length > 3 ? [w.length / 2] : [], hoods: [['tri']] });
    }
    mansard(P, (x0 + x1) / 2, 18.4, EAVE, x1 - x0 + 0.5, 3.6, [{ h: 1.6, inset: 1.2, mat: 'slate' }]);
  }
}

function westFace(P) {
  // Ъгловите части с по една серлиана на етажа.
  const f = P.wall([-38.5, 16.8], [-38.5, -11.7]);
  for (const [y, a, b] of [[12.7, 16.8, 8.7], [-7.3, -2.9, -11.7]]) {
    storeys(f, [y], { from: a, to: b, upper: false });
    serliana(f, U(f, y), 7.95);
  }
  quoins(f, 0.45, 7.1, 11.25, 0.9, -1);
  quoins(f, f.length - 0.45, 7.1, 11.25, 0.9, 1);

  // Ризалитът: портал, три високи прозореца между гигантски пиластри, балкон на конзоли и едикула.
  P.box('wall', -39.3, 2.9, 0, 1.6, 11.6, EAVE - 0.1);
  const r = P.wall([-40.1, 8.7], [-40.1, -2.9]);
  storeys(r, [5.6, 0.2], { upper: false, doors: [2.9], door: { z: 0.35, h: 3.6 } });
  r.box('granite', 5.8, 0.5, 0, 2.6, 1.0, 0.17);
  r.box('granite', 5.8, 0.3, 0.17, 2.3, 0.6, 0.18);
  for (const u of [0.45, 4.45, 7.15, 11.15]) giant(r, u, 7.1, 11.25, 0.6);
  for (const y of [5.6, 2.9, 0.2]) {
    opening(r, U(r, y), 7.3, 1.5, 3.75, { arch: true, top: null });
    mask(r, U(r, y), 0.12, 10.98, 0.85);
  }
  r.box('trim', 5.8, 0.5, 6.92, 11.6, 1.0, 0.22);
  for (const u of [1.2, 4.45, 7.15, 10.4]) bracket(r, 'trim', u, 0, 6.0, 0.32, 0.95, 0.92);
  balustrade(r, 0.05, 11.55, 7.14, 0.95, 0.72, { depth: 0.26 });
  balustrade(P.wall([-40.1, 8.65], [-41.1, 8.65]), 0, 0.72, 7.14, 0.95, -0.26, { depth: 0.26 });
  balustrade(P.wall([-41.1, -2.85], [-40.1, -2.85]), 0.28, 1.0, 7.14, 0.95, -0.26, { depth: 0.26 });
  aedicule(r, 5.8);
}

function wingA(P) {
  P.prism('wall', [[[-11.5, -10.65], [-1.9, -10.65], [-1.9, 8.7], [-11.5, 8.7]]], 0, EAVE);
  const f = P.wall([-11.5, -10.65], [-1.9, -10.65]);
  storeys(f, [-10.3, -8.1, -5.9, -3.7], { hoods: [['flat', 'tri', 'tri', 'flat']] });
  quoins(f, U(f, -2.2), 7.1, 11.25, 0.7);
  mansard(P, -6.7, -1.0, EAVE, 10.4, 20.3, [{ h: 3.4, inset: 5.18, insetY: 5.2, mat: 'slate' }]);
  oeil(P.wall([-11.5, -10.14], [-1.9, -10.14]), 4.8, 0, 15.1, 0.42, 1.4);
  chimney(P, -5.1, -2.0, 15.5, 19.4, 0.8, 1.1, { mat: 'trim' });

  // Заобленият гръб към двора, с конусовиден покрив.
  const arc = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 5) * Math.PI / 2;
    return [-9.5 + 7.7 * Math.cos(a), 8.4 + 6.7 * Math.sin(a)];
  });
  P.prism('wall', [[[-11.5, 8.4], ...arc, [-11.5, 15.1]]], 0, EAVE);
  for (let i = 0; i < 5; i++) {
    const w = P.wall(arc[i], arc[i + 1]);
    storeys(w, [], { at: [w.length / 2] });
  }
  storeys(P.wall([-9.5, 15.1], [-11.5, 15.1]), []);
  const cone = new THREE.LatheGeometry([new THREE.Vector2(1.07, 0), new THREE.Vector2(0.0001, 2.5)], 10, Math.PI / 2, Math.PI / 2)
    .rotateX(Math.PI / 2);
  P.own('slate', cone, new THREE.Matrix4().makeTranslation(-9.5, 8.4, EAVE).scale(new THREE.Vector3(7.7, 6.7, 1)));
  P.hip('slate', -10.5, 11.9, EAVE, 2.4, 7.6, 2.3, 0.6, 5.0);
}

function mainWing(P) {
  P.prism('wall', [[[-1.9, -10.7], [10.0, -10.7], [10.0, -11.25], [22.8, -11.25], [22.8, -10.95], [34.1, -10.95],
    [34.1, 8.0], [-1.9, 8.0]]], 0, EAVE);
  storeys(P.wall([-1.9, -10.7], [10.0, -10.7]), [-0.5, 1.65, 3.8, 5.95, 8.1]);
  storeys(P.wall([22.8, -10.95], [34.1, -10.95]), [24.3, 26.35, 28.4, 30.45, 32.5]);
  const k = P.wall([34.1, 8.0], [-1.9, 8.0]);
  storeys(k, [-0.5, 1.65, 3.8, 5.95, 8.1], { from: 9.3, to: -1.9 });
  storeys(k, [], { from: 29.6, to: 9.3, base: false, ground: false, upper: false });

  // Ламаринен покрив с фалцове, волски очи и бели комини по билото.
  seamed(P, 16.1, -1.35, EAVE, 36.6, 19.5, 4.2, 28.2, 0.1, 'tin');
  const front = P.wall([-1.9, -9.81], [34.1, -9.81]), back = P.wall([34.1, 7.11], [-1.9, 7.11]);
  for (const x of [1.4, 5.6, 25.8, 29.7]) {
    oeil(front, U(front, x), 0, 15.0, 0.42, 1.3, 'tin');
    oeil(back, U(back, x), 0, 15.0, 0.42, 1.3, 'tin');
  }
  for (const x of [0.0, 3.95, 7.85, 23.7, 27.5, 31.0]) chimney(P, x, -0.4, 16.5, 19.8, 0.8, 1.2, { mat: 'trim' });
}

function pavilion(P) {
  P.box('wall', 16.4, -4.875, 0, 12.8, 12.75, EAVE);
  const f = P.wall([10.0, -11.25], [22.8, -11.25]);
  storeys(f, [11.2, 21.6], { upper: false, doors: [14.4, 18.4] });
  quoins(f, 0.25, 7.1, 11.25, 0.5, -1);
  quoins(f, f.length - 0.25, 7.1, 11.25, 0.5, 1);
  for (const x of [12.3, 14.9, 17.9, 20.5]) pilaster(f, U(f, x), 7.1, 11.25, 0.5, { fluted: true });
  for (const x of [11.2, 21.6]) opening(f, U(f, x), 8.1, 1.2, 2.2, { top: 'tri', apron: true });
  for (const x of [13.6, 19.2]) {
    opening(f, U(f, x), 8.1, 1.0, 2.2, { top: 'key' });
    wreath(f, U(f, x), 0.06, 10.82, 0.32);
  }
  opening(f, 6.4, 7.15, 1.6, 3.85, { arch: true, top: null });
  mask(f, 6.4, 0.12, 10.85, 0.85);

  // Атика с табли и урни, висок покрив на три чупки с чугунен гребен и пилон за знамето.
  P.box('wall', 16.4, -4.85, EAVE, 12.6, 12.4, 1.06);
  const a = P.wall([10.1, -11.05], [22.7, -11.05]);
  const posts = [10.35, 12.3, 14.9, 17.9, 20.5, 22.45].map((x) => U(a, x));
  for (const u of posts) a.box('trim', u, 0.06, EAVE, 0.6, 0.12, 1.06);
  for (let i = 0; i < posts.length - 1; i++) frame4(a, posts[i] + 0.45, posts[i + 1] - 0.45, EAVE + 0.2, 14.7);
  ledge(a, 'trim', 14.72, 0.2, 0.18);
  for (const u of [posts[0], posts[5]]) urn(a, u, 0, 14.92, 1.1);
  const m = mansard(P, 16.4, -4.85, 14.9, 12.4, 12.4, [{ h: 1.2, inset: 1.2, mat: 'slate' }, { h: 3.5, inset: 1.4, mat: 'slate' }]);
  P.box('tin', 16.4, -4.85, m.z, m.w + 0.4, m.d + 0.4, 0.16);
  const t = mansard(P, 16.4, -4.85, m.z + 0.16, m.w, m.d, [{ h: 1.3, inset: 1.4, mat: 'slate' }]);
  P.box('tin', 16.4, -4.85, t.z, t.w + 0.2, t.d + 0.2, 0.1);
  cresting(P, 16.4, -4.85, t.z + 0.1, t.w, t.d, 0.5);
  for (const i of sides) for (const j of sides) spire(P, 16.4 + (i * t.w) / 2, -4.85 + (j * t.d) / 2, t.z + 0.1, 0.9, 'iron');
  P.rod('iron', [16.4, -4.85, t.z], [16.4, -4.85, t.z + 5.6], 0.05);
  P.at('tin', ball, 16.4, -4.85, t.z + 5.65, 0.1);
  stoneDormer(f, 6.4, -0.25, 14.9);
  lucarne(P.wall([22.7, 1.35], [10.1, 1.35]), 6.3, -0.25, 14.95, 1.6, 2.6);
}

function porch(P) {
  // Гранитна площадка с две стълбищни рамена успоредно на фасадата и чугунени парапети.
  P.box('granite', 16.4, -12.9, 0, 7.4, 4.4, 1.9);
  for (const s of sides) {
    const x0 = 16.4 + s * 3.7, x1 = 16.4 + s * 9.6;
    for (let k = 0; k < 10; k++) P.box('granite', x0 + s * (k + 0.5) * 0.59, -12.35, 0, 0.6, 3.3, 1.9 - ((k + 1) * 1.9) / 11);
    beam(P, 'granite', [x0, -13.85, 2.05], [x1, -13.85, 0.12], 0.32, 0.3);
    P.box('granite', x1 + s * 0.1, -13.85, 0, 0.5, 0.5, 1.15);
    P.box('granite', x1 + s * 0.1, -13.85, 1.15, 0.6, 0.6, 0.12);
    for (let i = 0; i < 30; i++) {
      const t = (i + 0.5) / 30;
      P.box('iron', x0 + (x1 - x0) * t, -13.85, 2.15 + (0.25 - 2.15) * t, 0.035, 0.035, 0.9);
    }
    beam(P, 'iron', [x0, -13.85, 3.1], [x1, -13.85, 1.18], 0.08, 0.07);
    beam(P, 'iron', [x0, -13.85, 2.3], [x1, -13.85, 0.4], 0.05, 0.05);
  }
  ironRail(P.wall([12.75, -15.05], [20.05, -15.05]), 0, 7.3, 1.9, 1.0, 0, { step: 0.11 });
  ironRail(P.wall([12.75, -14.0], [12.75, -15.05]), 0, 1.05, 1.9, 1.0, 0);
  ironRail(P.wall([20.05, -15.05], [20.05, -14.0]), 0, 1.05, 1.9, 1.0, 0);

  // Чугунена козирка на три двойки колони; отгоре е балконът на средния павилион.
  for (const x of [12.95, 13.45, 16.15, 16.65, 19.35, 19.85]) ironColumn(P.world, x, -14.75, 1.9, 4.5, 0.08);
  P.box('iron', 16.4, -12.85, 6.4, 9.8, 4.2, 0.22);
  P.box('stone', 16.4, -12.85, 6.62, 9.7, 4.1, 0.06);
  const c = P.wall([11.5, -14.95], [21.3, -14.95]);
  c.box('iron', 4.9, 0.04, 6.22, 9.9, 0.08, 0.2);
  for (const [p, q] of [[13.45, 16.15], [16.65, 19.35]]) {
    const a = p - 11.5, b = q - 11.5, mid = (a + b) / 2;
    stroke(c, 'iron', [[a, 0.2, 5.75, 0.04], [mid - 0.7, 0.2, 6.2, 0.04], [mid, 0.2, 6.32, 0.04],
      [mid + 0.7, 0.2, 6.2, 0.04], [b, 0.2, 5.75, 0.04]], 4);
  }
  ironRail(c, 0, 9.8, 6.68, 1.05, 0.08);
  ironRail(P.wall([11.55, -10.75], [11.55, -14.95]), 0, 4.2, 6.68, 1.05, 0);
  ironRail(P.wall([21.25, -14.95], [21.25, -10.75]), 0, 4.2, 6.68, 1.05, 0);
}

function eastWing(P) {
  P.prism('wall', [[[34.1, -11.2], [45.7, -11.2], [45.7, 18.2], [34.1, 18.2]]], 0, EAVE);
  const f = P.wall([34.1, -11.2], [45.7, -11.2]);
  storeys(f, [36.7, 38.9, 41.1, 43.3], { hoods: [['flat', 'tri', 'tri', 'flat']] });
  quoins(f, 0.42, 7.1, 11.25, 0.85, -1);
  quoins(f, f.length - 0.35, 7.1, 11.25, 0.7, 1);
  const e = P.wall([45.7, -11.2], [45.7, 18.2]);
  storeys(e, [], { at: bays(e.length, 3.2, 1.6), hoods: [['tri']] });
  quoins(e, 0.35, 7.1, 11.25, 0.7, -1);
  mansard(P, 39.9, 3.5, EAVE, 12.2, 30.2, [{ h: 4.2, inset: 6.08, insetY: 6.08, mat: 'slate' }]);
  oeil(P.wall([34.1, -10.64], [45.7, -10.64]), 5.8, 0, 15.1, 0.42, 1.4);
  const slope = P.wall([45.04, -11.2], [45.04, 18.2]);
  for (const y of [-1.3, 8.3]) oeil(slope, y + 11.2, 0, 15.1, 0.42, 1.4);
  for (const y of [0.5, 7.5]) chimney(P, 39.9, y, 16.5, 19.6, 0.8, 1.2, { mat: 'trim' });

  // Връзката с задния блок.
  P.prism('wall', [[[29.6, 8.0], [34.1, 8.0], [34.1, 18.1], [29.6, 18.1]]], 0, EAVE);
  storeys(P.wall([29.6, 18.1], [29.6, 13.8]), [16.0]);
  seamed(P, 31.85, 13.05, EAVE, 5.0, 10.6, 1.6, 2.0, 7.6, 'tin');
}

function annexes(P) {
  // Двуетажните пристройки зад главното крило.
  P.prism('wall', [[[9.3, 8.0], [20.3, 8.0], [20.3, 11.8], [9.3, 11.8]]], 0, 11.04);
  P.prism('wall', [[[20.3, 8.0], [29.6, 8.0], [29.6, 13.8], [20.3, 13.8]]], 0, 11.04);
  for (const [a, b] of [[[20.3, 11.8], [9.3, 11.8]], [[9.3, 11.8], [9.3, 8.0]], [[29.6, 13.8], [20.3, 13.8]],
    [[20.3, 13.8], [20.3, 11.8]]]) {
    const w = P.wall(a, b);
    storeys(w, [], { L: LOW, at: bays(w.length, 2.4, 1.2) });
  }
  seamed(P, 14.8, 9.9, 11.04, 11.4, 4.4, 1.3, 9.0, 2.0, 'tin');
  seamed(P, 24.95, 10.9, 11.04, 9.7, 6.4, 1.5, 6.6, 3.2, 'tin');
}

function backRange(P) {
  P.prism('wall', [[[29.9, 18.1], [62.0, 18.1], [62.0, 20.5], [63.4, 20.5], [63.4, 37.35], [29.9, 37.35]]], 0, HIGH);

  // Фасадата към градината: оранжерийни отвори, прозорци с арки и фронтон над средата.
  const s = P.wall([45.7, 18.1], [62.0, 18.1]);
  P.box('wall', 53.6, 17.95, 0, 6.0, 0.3, HIGH - 0.1);
  const m = P.wall([50.6, 17.8], [56.6, 17.8]);
  for (const [f, axes] of [[s, [48.6, 58.8]], [m, [53.6]]]) {
    storeys(f, [], { L: GARDEN, ground: false, upper: false });
    const us = axes.map((c) => U(f, c));
    rustic(f, GARDEN.socle, GARDEN.belt, us.map((u) => [u - 1.45, u + 1.45, 1.0, 5.0]));
    ledge(f, 'trim', 11.0, 0.5, 0.2);
    ledge(f, 'trim', 6.76, 0.12, 0.09);
    for (const u of us) {
      opening(f, u, 1.3, 2.4, 3.4, { arch: true, top: null });
      for (const k of [-0.6, 0.6]) f.box('trim', u + k, 0.06, 1.3, 0.07, 0.05, 2.2);
      opening(f, u, 7.0, 1.5, 3.2, { arch: true, top: null, apron: true });
      mask(f, u, 0.12, 10.05, 0.8);
      opening(f, u, 12.2, 1.2, 2.0, { top: 'key' });
    }
  }
  quoins(s, U(s, 46.05), 5.7, 15.1, 0.7, -1);
  quoins(s, U(s, 61.65), 5.7, 15.1, 0.7, 1);
  for (const u of [0.45, 5.55]) giant(m, u, 5.7, 14.8, 0.7);
  m.panel('wall', tri(3.0, HIGH, 6.0, 1.75), -0.3, 0.3);
  m.panel('slate', tri(3.0, HIGH, 5.8, 1.7), -1.5, 1.2);
  m.panel('trim', tri(3.0, HIGH, 6.6, 2.0), -1.5, 1.8, 0, [tri(3.0, HIGH + 0.25, 5.8, 1.55)]);
  arms(m, 3.0, 0.05, HIGH + 0.75, 0.5);
  urn(m, 3.0, 0, HIGH + 2.0, 0.9);
  storeys(P.wall([29.9, 18.1], [45.7, 18.1]), [], { L: GARDEN, base: false, ground: false, upper: false });

  // Към ул. „Съборна“: три оси и еркерът с герба на ъгъла.
  const se = P.wall([63.4, 20.5], [63.4, 34.6]);
  storeys(se, [24.0, 27.6, 31.2], { L: GARDEN, hoods: [['tri', 'seg', 'tri'], ['key']] });
  for (const [a, b] of [[[62.0, 18.1], [62.0, 20.5]], [[62.0, 20.5], [63.4, 20.5]]]) storeys(P.wall(a, b), [], { L: GARDEN });
  P.box('wall', 63.25, 19.95, 5.7, 2.5, 3.3, 5.3);
  const oe = P.wall([64.5, 18.3], [64.5, 21.6]), os = P.wall([62.0, 18.3], [64.5, 18.3]);
  for (const w of [oe, os, P.wall([64.5, 21.6], [63.4, 21.6])]) {
    ledge(w, 'trim', 5.7, 0.35, 0.15);
    ledge(w, 'trim', 10.6, 0.4, 0.3);
  }
  opening(oe, 1.65, 7.6, 1.1, 2.5, { top: 'tri' });
  arms(oe, 1.65, 0.06, 6.55, 0.7);
  opening(os, 1.25, 7.6, 1.0, 2.5, { top: 'seg' });
  const jog = P.wall([62.0, 18.1], [62.0, 20.5]);
  for (const u of [0.7, 1.9]) bracket(jog, 'trim', u, 0, 3.9, 0.5, 2.5, 1.8);
  P.box('trim', 63.25, 19.95, 11.0, 2.6, 3.4, 0.12);
  balustrade(oe, 0, 3.3, 11.12, 0.95, -0.26, { depth: 0.26 });
  balustrade(os, 0, 2.24, 11.12, 0.95, -0.26, { depth: 0.26 });

  // Северната и западната фасада.
  const n = P.wall([60.6, 37.35], [32.8, 37.35]);
  storeys(n, [], { L: GARDEN, at: bays(n.length, 3.4, 1.7), hoods: [['tri', 'seg'], ['key']] });
  storeys(P.wall([29.9, 34.4], [29.9, 21.9]), [32.0, 28.2, 24.4], { L: GARDEN, hoods: [['seg'], ['key']] });
  const cant = [[29.9, 18.1], [29.9, 21.9], [29.0, 21.9], [27.8, 20.7], [27.85, 18.8], [28.7, 18.0], [29.9, 18.1]];
  P.prism('wall', [cant], 0, HIGH);
  for (const w of outline(P, cant, 0.5)) {
    if (w.mid[0] > 29.85) continue;
    storeys(w, [], { L: GARDEN, at: w.length > 1.5 ? [w.length / 2] : [], narrow: 0.35, hoods: [['seg'], ['key']] });
  }
  mansard(P, 28.85, 19.95, HIGH, 2.6, 4.4, [{ h: 1.2, inset: 0.8, mat: 'slate' }]);

  // Ъгловите еркери с камбановидни шапки.
  for (const [x, y, d] of [[62.85, 36.85, 4.5], [30.55, 36.7, 4.6]]) {
    const pts = octagon(x, y, 4.5, d, 1.6);
    P.prism('wall', [pts], 0, HIGH);
    for (const w of outline(P, [...pts, pts[0]], 0.5)) {
      const [mx, my] = w.mid;
      if (mx < 63.45 && mx > 29.85 && my < 37.4) continue;
      storeys(w, [], { L: GARDEN, at: w.length > 1.2 ? [w.length / 2] : [], narrow: 0.4, hoods: [['seg'], ['key']] });
    }
    bell(P, 'slate', pts, x, y, HIGH, [[1.12, 0], [1.08, 0.35], [0.95, 1.0], [0.78, 1.7], [0.62, 2.3], [0.5, 2.8],
      [0.42, 3.05], [0.44, 3.25], [0.3, 3.5], [0.12, 3.8], [0.03, 4.0]]);
    spire(P, x, y, HIGH + 3.95, 1.6);
  }

  // Мансарда с капандури и ръждив ламаринен връх; високи комини.
  mansard(P, 46.65, 27.725, HIGH, 34.1, 19.85, [{ h: 3.2, inset: 1.5, mat: 'slate' }]);
  P.box('tin', 46.65, 27.725, HIGH + 3.2, 31.3, 17.05, 0.14);
  seamed(P, 46.65, 27.725, HIGH + 3.34, 31.1, 16.85, 1.0, 25.1, 10.85, 'rust');
  const sw = P.wall([29.6, 17.8], [63.7, 17.8]), nn = P.wall([63.7, 37.65], [29.6, 37.65]);
  for (const x of [48.6, 58.8]) lucarne(sw, U(sw, x), -0.25, HIGH + 0.1, 1.6, 2.5);
  for (const x of [38.2, 45.0, 48.4, 55.2]) lucarne(nn, U(nn, x), -0.25, HIGH + 0.1, 1.6, 2.5);
  const ee = P.wall([63.7, 17.8], [63.7, 37.65]);
  for (const y of [24.0, 31.2]) lucarne(ee, U(ee, y), -0.25, HIGH + 0.1, 1.6, 2.5);
  const ww = P.wall([29.6, 37.65], [29.6, 17.8]);
  lucarne(ww, U(ww, 28.2), -0.25, HIGH + 0.1, 1.6, 2.5);
  for (const x of [36.2, 57.1]) for (const y of [23.6, 31.8]) chimney(P, x, y, 19.0, 22.4, 1.2, 0.9, { pots: 3 });
}

function draw(P) {
  westBlock(P);
  westFace(P);
  wingA(P);
  mainWing(P);
  pavilion(P);
  porch(P);
  eastWing(P);
  annexes(P);
  backRange(P);
}

export const build = building(AXIS, palette, draw);
