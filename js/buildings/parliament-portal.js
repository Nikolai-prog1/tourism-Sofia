// Народно събрание: порталът с трите арки и надписа, стълбището с фенерите, щипецът с герба,
// ъгловите кулички на залата и северният вход с дорийските двойки колони.
// Мерките на портала са от фронтална снимка, мащабирана по ширината му от кадастъра (15,4 м).
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=4b58d7f5';
import { contour, corona, glaze, panelled, pediment, pierced, slab, slope, string, sweep, torus, trim, walls, shaftOf, sill } from './facade-parts.js?v=4b58d7f5';
import { amphora, crest, keystone, lamppost, leaf, leafDoor, medallion, wallFlag } from './facade-ornament.js?v=4b58d7f5';

const FLOOR = 1.42; // нивото на вратите
const Y = -37.1, HALF = 7.7, CORNICE = 8.98, TOP = 10.62;
const DOORS = [-2.72, 0, 2.72], IMPOST = FLOOR + 3.68, R = 0.96;
const doric = shaftOf(0.84, 32);

/** Порталът; връща рамката, върху която е надписът. */
export function portal(P, cx) {
  // Средата е вдлъбната с 0,3 м между два странични блока.
  const mid = 4.38, back = Y + 0.32;
  const ring = [[cx - HALF, Y], [cx - mid, Y], [cx - mid, back], [cx + mid, back], [cx + mid, Y], [cx + HALF, Y], [cx + HALF, -30], [cx - HALF, -30]];
  const [west, , centre, , east, sideE, , sideW] = walls(P, ring);
  const c = centre.length / 2;

  // Трите арки: пиластри с база и капител, архиволти, ключови камъни, врати и ветрила.
  const arches = DOORS.map((x) => ({ u: c + x, z: FLOOR, w: 2 * R, h: IMPOST - FLOOR + R, top: 'arch' }));
  const frieze = DOORS.map((x) => ({ u: c + x, z: 7.62, w: 1.12, h: 0.58 }));
  pierced(centre, 'wall', 0, CORNICE, [...arches, ...frieze], { depth: 0.55 });
  for (const op of arches) {
    leafDoor(centre, op.u, FLOOR, 1.92, IMPOST - FLOOR - 0.08, { o: -0.42 });
    centre.box('wood', op.u, -0.36, IMPOST - 0.1, 1.92, 0.2, 0.2);
    centre.box('wood', op.u, -0.32, IMPOST + 0.04, 1.96, 0.24, 0.07);
    centre.panel('glass', contour({ ...op, z: IMPOST, h: R }), -0.44, 0.05);
    trim(centre, 'wood', { ...op, z: IMPOST + 0.08, w: op.w - 0.2, h: R - 0.18 }, 0, 0.1, -0.4, 0.14, 0);
    for (const [a, b, d] of [[0, 0.13, 0.1], [0.13, 0.3, 0.06], [0.3, 0.4, 0.13]]) trim(centre, 'trim', { ...op, z: IMPOST, h: R }, a, b, 0, d, 0);
    centre.shape('trim', keystone, op.u, 0.02, IMPOST + R - 0.12, [0.52, 0.42, 0.52]);
  }
  for (const u of [c - 4.08, c - 1.36, c + 1.36, c + 4.08]) {
    const w = 0.66;
    centre.box('trim', u, 0.06, FLOOR, w, 0.12, IMPOST - FLOOR);
    centre.box('trim', u, 0.12, FLOOR, w + 0.16, 0.24, 0.62);
    centre.box('trim', u, 0.14, FLOOR + 0.62, w + 0.22, 0.28, 0.1);
    centre.box('trim', u, 0.09, FLOOR + 0.72, w + 0.08, 0.18, 0.1);
    panelled(centre, 'trim', u, FLOOR + 1.02, w - 0.12, 2.1, 0.12, 0.05, 0.03);
    for (const [z, h, o] of [[-0.42, 0.06, 0.17], [-0.24, 0.09, 0.2], [-0.15, 0.08, 0.27], [-0.07, 0.09, 0.33]]) centre.box('trim', u, o / 2, IMPOST + z, w + o * 0.7, o, h);
  }
  // Растителни релефи в пазвите между архиволтите.
  for (const u of [c - 1.36, c + 1.36]) {
    centre.shape('trim', leaf, u, 0.02, IMPOST + 0.22, [0.34, 1.1, 0.62]);
    for (const s of [-1, 1]) centre.panel('trim', [[0, 0.1], [s * 0.2, 0.34], [s * 0.3, 0.7], [s * 0.14, 0.52], [0, 0.3]].map(([a, b]) => [u + a, IMPOST + 0.2 + b]), 0, 0.07);
  }
  for (const op of frieze) {
    glaze(centre, op, { o: -0.24, cols: 2, rows: [], t: 0.07 });
    trim(centre, 'trim', op, 0, 0.13, 0, 0.07);
  }
  for (const u of [c - 1.36, c + 1.36, c - 3.98, c + 3.98]) panelled(centre, 'trim', u, 7.58, Math.abs(u - c) > 3 ? 0.62 : 1.0, 0.66, 0, 0.06, 0.04);

  // Страничните блокове: прозорче с фронтон, медальон с лилия и табла във фриза.
  for (const f of [west, east]) {
    const u = f.length / 2, op = { u, z: FLOOR + 1.95, w: 0.74, h: 1.5 };
    glaze(f, op, { cols: 1, rows: [] });
    trim(f, 'trim', op, 0, 0.1, -0.08, 0.14);
    trim(f, 'trim', op, 0.1, 0.2, 0, 0.09, 0);
    sill(f, op, { over: 0.3, out: 0.2, brackets: 0.14 });
    f.box('field', u, 0.03, op.z + op.h + 0.2, 1.05, 0.06, 0.2);
    pediment(f, u, op.z + op.h + 0.4, 1.62, 'tri', { rise: 0.34, out: 0.36, field: 'field' });
    f.shape('trim', medallion, u, 0, 6.55, [0.52, 1.1, 0.52]);
    panelled(f, 'trim', u, 7.58, f.length - 0.6, 0.66, 0, 0.08, 0.05);
    pierced(f, 'wall', 0, CORNICE, [op]);
  }
  // Страните на портала имат по един двоен прозорец с фронтон.
  for (const f of [sideE, sideW]) {
    const u = f.length / 2 - (f === sideW ? -0.1 : 0.1), ops = [-0.55, 0.55].map((d) => ({ u: u + d, z: 2.3, w: 0.66, h: 2.9 }));
    const slit = { u, z: 7.62, w: 1.0, h: 0.58 };
    for (const op of ops) glaze(f, op, { cols: 1, rows: [0.76], blind: 'blind' });
    glaze(f, slit, { cols: 2, rows: [], t: 0.06 });
    trim(f, 'trim', slit, 0, 0.13, 0, 0.07);
    for (const s of [-1, 0, 1]) {
      f.box('trim', u + s * 1.08, 0.07, 2.3, 0.34, 0.14, 2.9);
      f.box('trim', u + s * 1.08, 0.1, 5.0, 0.42, 0.2, 0.18);
      f.box('trim', u + s * 1.08, 0.09, 2.28, 0.42, 0.18, 0.16);
    }
    f.box('trim', u, 0.13, 2.14, 2.9, 0.26, 0.14);
    f.box('field', u, 0.06, 5.2, 2.6, 0.12, 0.36);
    pediment(f, u, 5.56, 3.1, 'tri', { rise: 0.62, out: 0.42, cover: 'flash', field: 'field' });
    for (const s of [-1, 1]) panelled(f, 'trim', u + s * 2.0, 7.58, 2.0, 0.66, 0, 0.08, 0.05);
    pierced(f, 'wall', 0, CORNICE, [...ops, slit]);
  }

  const open = ring.slice(6).concat(ring.slice(0, 6)); // отзад → запад → юг → изток
  const path = [open[1], ...open.slice(2)];
  const run = (mat, profile, pts = path) => sweep(P, mat, pts, profile, { closed: false });
  // Цокълът и поясите прекъсват при вратите.
  for (const pts of [[ring[7], ring[0], ring[1], [cx - mid, back]], [[cx + mid, back], ring[4], ring[5], ring[6]]]) {
    run('stone', slab(0, FLOOR - 0.2, 0.26), pts);
    run('stone', torus(FLOOR - 0.2, 0.38, 0.26), pts);
    run('trim', string(2.12, 0.18, 0.12), pts);
  }
  run('trim', [[0, 7.1], [0.06, 7.1], [0.06, 7.24], [0.1, 7.26], [0.1, 7.38], [0.2, 7.46], [0.2, 7.52], [0, 7.55]]);
  run('trim', corona(8.34, CORNICE - 8.34, 0.72));
  run('flash', [[0, CORNICE + 0.05], [0.75, CORNICE - 0.02], [0.75, CORNICE + 0.03], [0, CORNICE + 0.12]]);

  // Атиката: издадено средно поле с надписа, табли встрани и четири амфори.
  const a0 = Y + 0.34, sign = P.wall([cx - 4.5, a0 - 0.12], [cx + 4.5, a0 - 0.12]);
  P.box('wall', cx, a0 + 0.3, CORNICE, 2 * HALF - 0.6, 0.6, TOP - CORNICE);
  P.box('wall', cx, a0 + 0.2, CORNICE, 9, 0.64, TOP - CORNICE);
  for (const s of [-1, 1]) P.box('wall', cx + s * (HALF - 0.6), (a0 - 30) / 2, CORNICE, 0.6, -30 - a0, TOP - CORNICE);
  const attic = [[cx - HALF + 0.3, -30], [cx - HALF + 0.3, a0], [cx - 4.5, a0], [cx - 4.5, a0 - 0.12], [cx + 4.5, a0 - 0.12], [cx + 4.5, a0], [cx + HALF - 0.3, a0], [cx + HALF - 0.3, -30]];
  run('trim', [[0, CORNICE], [0.13, CORNICE], [0.13, CORNICE + 0.24], [0.04, CORNICE + 0.34], [0, CORNICE + 0.34]], attic);
  run('trim', string(TOP - 0.24, 0.24, 0.22), attic);
  run('flash', [[-0.6, TOP + 0.06], [0.24, TOP - 0.01], [0.24, TOP + 0.04], [-0.6, TOP + 0.1]], attic);
  panelled(sign, 'trim', 4.5, CORNICE + 0.42, 8.5, 0.86, 0, 0.07, 0.05);
  for (const s of [-1, 1]) {
    const f = P.wall([cx + s * 5.95 - 1.45, a0], [cx + s * 5.95 + 1.45, a0]);
    panelled(f, 'trim', 1.45, CORNICE + 0.46, 2.1, 0.78, 0, 0.08, 0.05);
    for (const x of [4.75, 7.0]) {
      P.box('trim', cx + s * x, a0 + 0.3, TOP + 0.06, 0.78, 0.78, 0.18);
      P.at('bronze', amphora, cx + s * x, a0 + 0.3, TOP + 0.24, 1.12);
    }
  }
  slope(P, 'roof', 'seam', [cx - HALF + 0.8, a0 + 0.5, TOP - 0.45], [cx + HALF - 0.8, a0 + 0.5, TOP - 0.45], [cx + HALF - 0.8, -23.3, TOP - 0.1], [cx - HALF + 0.8, -23.3, TOP - 0.1]);
  for (const s of [-1, 1]) P.box('wall', cx + s * (HALF - 0.6), -26.6, 9.3, 0.5, 7, TOP - 9.5);

  // Знамената: българско, европейско, българско, европейско.
  const flags = [[west, west.length / 2, 'bg'], [centre, c - 1.36, 'eu'], [centre, c + 1.36, 'bg'], [east, east.length / 2, 'eu']];
  for (const [f, u, kind] of flags) wallFlag(f, u, 0.1, 6.5, { colors: kind === 'bg' ? ['white', 'green', 'red'] : ['blue', 'blue', 'blue'], length: 1.9, cloth: 1.55 });

  stairs(P, cx);
  return { sign };
}

/** Стълбището: осем стъпала, площадка, две стъпала до вратите, страници и фенери. */
function stairs(P, cx) {
  const half = 6.05, landing = 1.12, rise = landing / 8, tread = 0.38, y0 = -40.1;
  P.box('stone', cx, (y0 + Y + 0.4) / 2, 0, 2 * half, Y + 0.4 - y0, landing);
  for (let i = 0; i < 8; i++) {
    const y = y0 - (7 - i) * tread;
    P.box('granite', cx, (y - tread + y0) / 2 + 0.01, i * rise, 2 * half, y0 - y + tread, rise - 0.035);
    P.box('granite', cx, (y - tread + y0) / 2 - 0.01, (i + 1) * rise - 0.035, 2 * half, y0 - y + tread + 0.05, 0.035);
  }
  for (const [k, w, d] of [[0, 9.6, 1.35], [1, 9.0, 0.95]]) P.box('granite', cx, Y + 0.32 - d / 2 + 0.3, landing + k * 0.15, w, d + 0.3, 0.15);
  for (const s of [-1, 1]) {
    const x = cx + s * (half + 0.42);
    P.box('granite', x, (Y - 42.4) / 2, 0, 0.84, 42.4 + Y, 1.3);
    P.box('stone', x, (Y - 42.4) / 2, 1.3, 1.04, 42.4 + Y, 0.24);
    // Гранитният постамент с профилирана база и плоча носи чугунения фенер.
    const px = cx + s * (half + 0.72), py = -43.2, base = [[-0.82, -0.82], [0.82, -0.82], [0.82, 0.82], [-0.82, 0.82]].map(([a, b]) => [px + a, py + b]);
    P.box('granite', px, py, 0, 1.64, 1.64, 1.95);
    sweep(P, 'granite', base, torus(0, 0.42, 0.2));
    sweep(P, 'granite', base, [[0, 1.58], [0.06, 1.62], [0.2, 1.74], [0.2, 1.98], [0, 2.02]]);
    P.box('granite', px, py, 1.95, 1.4, 1.4, 0.24);
    lamppost(P, px, py, 2.19, 4.6, { arms: 4, reach: 0.82, size: 0.78, turn: Math.PI / 4 });
  }
}

/** Полукръглият щипец над корниза z със зъбчета и бронзовия герб. */
export function crown(f, u, z) {
  const r = 3.05, spring = z + 0.95, wide = 3.05;
  const arc = (q, from = 0, to = Math.PI, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const t = from + (to - from) * i / n; return [u + q * Math.cos(t), spring + q * Math.sin(t)]; });
  f.panel('wall', [[u - wide, z], [u + wide, z], ...arc(r)], -0.42, 0.7);
  const ringBand = (mat, a, b, o, d) => f.panel(mat, [...arc(b), ...arc(a).reverse()], o, d);
  ringBand('trim', r - 0.34, r - 0.14, 0.28, 0.12);
  ringBand('trim', r - 0.16, r + 0.1, 0.1, 0.52);
  ringBand('trim', r + 0.06, r + 0.2, -0.3, 1.0);
  ringBand('flash', r + 0.19, r + 0.26, -0.45, 1.22);
  for (let i = 0; i < 40; i++) {
    const t = Math.PI * (i + 0.5) / 40, q = r - 0.27, w = 0.06;
    f.panel('trim', [[-w, -0.09], [w, -0.09], [w, 0.09], [-w, 0.09]].map(([a, b]) => [u + (q + b) * Math.cos(t) - a * Math.sin(t), spring + (q + b) * Math.sin(t) + a * Math.cos(t)]), 0.38, 0.12);
  }
  for (const s of [-1, 1]) f.box('trim', u + s * 2.3, 0.3, z, 0.08, 0.06, 2.6);
  f.box('trim', u, 0.33, z, 2 * wide + 0.3, 0.14, 0.3);
  f.box('trim', u, 0.31, z + 0.3, 2 * wide + 0.2, 0.08, 0.08);
  f.shape('bronze', crest, u, 0.28, z + 1.75, [1.12, 1.3, 1.12]);
}

/** Ъглова куличка: зидан постамент, стъпаловидна основа, шийка, камбановиден купол и гръмоотвод. */
export function tower(P, x, y, z) {
  const h = 2.15, s = 1.32, ring = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([a, b]) => [x + a, y + b]);
  P.box('wall', x, y, z, 2 * s, 2 * s, h);
  for (const f of walls(P, ring)) panelled(f, 'trim', s, z + 0.55, 1.5, 1.05, 0, 0.09, 0.05);
  sweep(P, 'trim', ring, [[0, z], [0.13, z], [0.13, z + 0.3], [0.04, z + 0.4], [0, z + 0.4]]);
  sweep(P, 'trim', ring, corona(z + h - 0.3, 0.4, 0.3));
  const t = z + h + 0.1;
  P.box('dome', x, y, t, 3.1, 3.1, 0.07);
  P.box('dome', x, y, t + 0.07, 2.5, 2.5, 0.34);
  P.box('dome', x, y, t + 0.41, 2.62, 2.62, 0.06);
  P.box('dome', x, y, t + 0.47, 1.9, 1.9, 0.26);
  P.own('dome', lathe([[1.0, 0], [0.86, 0.1], [0.66, 0.2], [0.6, 0.34], [0.64, 0.44], [1.0, 0.5], [1.06, 0.56], [1.05, 0.64], [0.98, 0.86], [0.8, 1.1], [0.52, 1.28], [0.24, 1.36], [0.14, 1.42], [0.16, 1.5], [0.001, 1.52]], 24), new THREE.Matrix4().makeTranslation(x, y, t + 0.73));
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, c = Math.cos(a), q = Math.sin(a);
    for (const [[r0, z0], [r1, z1]] of [[[1.06, 0.6], [0.99, 0.86]], [[0.99, 0.86], [0.81, 1.1]], [[0.81, 1.1], [0.53, 1.29]], [[0.53, 1.29], [0.2, 1.4]]]) {
      P.rod('dome', [x + r0 * c, y + r0 * q, t + 0.73 + z0], [x + r1 * c, y + r1 * q, t + 0.73 + z1], 0.03);
    }
  }
  P.world.sphere('dome', x, y, t + 2.4, 0.17);
  P.rod('iron', [x, y, t + 2.4], [x, y, t + 5], 0.025);
}

/** Северният вход: две двойки дорийски колони, антаблемент, парапет и арка. Връща отвора в стената. */
export function northPorch(P, f, u) {
  const out = 2.7, half = 3.75, gap = 1.55;
  f.box('stone', u, out / 2 + 0.3, 0, 2 * half + 1.2, out + 1.1, 0.14);
  for (const s of [-1, 1]) {
    f.box('stone', u + s * (gap + 1.1), out, 0.14, 2.3, 1.05, 0.52);
    for (const d of [0.52, 1.68]) {
      const x = u + s * (gap + d);
      f.shape('trim', lathe([[0.4, 0], [0.42, 0.06], [0.4, 0.14], [0.35, 0.18], [0.33, 0.22]], 28), x, out, 0.66);
      f.shape('trim', doric, x, out, 0.86, [0.31, 0.31, 3.5]);
      f.shape('trim', lathe([[0.27, 0], [0.3, 0.04], [0.3, 0.08], [0.38, 0.18], [0.4, 0.2]], 28), x, out, 4.34);
      f.box('trim', x, out, 4.54, 0.84, 0.84, 0.12);
      f.box('trim', x, 0.12, 0.6, 0.52, 0.24, 3.95);
      f.box('trim', x, 0.16, 4.5, 0.62, 0.32, 0.16);
    }
  }
  const box = (mat, w, o0, o1, z, h) => f.box(mat, u, (o0 + o1) / 2, z, w, o1 - o0, h);
  box('trim', 2 * half, 0, out + 0.4, 4.66, 0.3);
  box('wall', 2 * half - 0.06, 0, out + 0.37, 4.96, 0.56);
  box('trim', 2 * half + 0.2, 0, out + 0.5, 5.52, 0.12);
  box('trim', 2 * half + 0.9, 0, out + 0.85, 5.64, 0.26);
  box('flash', 2 * half + 0.94, 0, out + 0.87, 5.9, 0.05);
  box('wall', 2 * half - 0.4, 0, out + 0.2, 5.95, 1.0);
  for (const s of [-1, 1]) f.box('wall', u + s * (half - 0.95), out / 2 + 0.16, 5.95, 1.6, out + 0.32, 1.06);
  box('trim', 2 * half - 0.2, 0, out + 0.3, 6.95, 0.12);
  // Арката с дървена двукрила врата.
  const op = { u, z: 0.44, w: 1.95, h: 3.75, top: 'arch' }, spring = op.z + op.h - op.w / 2;
  f.box('granite', u, 0.45, 0.14, 3.0, 0.9, 0.15); f.box('granite', u, 0.3, 0.29, 2.6, 0.6, 0.15);
  leafDoor(f, u, op.z, op.w, spring - op.z - 0.04, { o: -0.28, pane: [0.2, 0.8] });
  f.panel('glass', contour({ ...op, z: spring, h: op.w / 2 }), -0.3, 0.05);
  trim(f, 'wood', { ...op, z: spring + 0.06, w: op.w - 0.2, h: op.w / 2 - 0.16 }, 0, 0.1, -0.28, 0.14, 0);
  for (const [a, b, d] of [[0, 0.14, 0.1], [0.14, 0.34, 0.06], [0.34, 0.44, 0.13]]) trim(f, 'trim', { ...op, z: spring, h: op.w / 2 }, a, b, 0, d, 0);
  f.shape('trim', keystone, u, 0.02, spring + op.w / 2 - 0.08, [0.44, 0.4, 0.44]);
  for (const s of [-1, 1]) f.box('trim', u + s * 1.26, 0.08, spring - 0.14, 0.56, 0.16, 0.14);
  const frieze = f.wall(u - half, out + 0.37, u + half, out + 0.37);
  northPorch.sign = [frieze.origin, frieze.point(frieze.length, 0)];
  return op;
}
