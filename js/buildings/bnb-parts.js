// БНБ: портикът със стълбището, пилонът със скулптурната група, балконът-фенер, ъгловият вход
// на кулата със статуята на св. Николай и часовникът. Мерките са от снимките, описани в bnb.js.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=1337b760';
import { contour, corona, fuse, glaze, pierced, sweep, trim, tube, walls } from './facade-parts.js?v=1337b760';
import { cartouche, crest, medallion, recliner, saint } from './facade-ornament.js?v=1337b760';
import { stoneWindow } from './bnb.js?v=1337b760';

const PL = 2.82, Y = 42.3, BACK = 39.7;
const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const cube = new THREE.BoxGeometry(1, 1, 1);

// Стенен фенер: конзола, шестостенно матово стъкло в метална скара и орел отгоре. Височина 1,5.
const lampIron = fuse([[cube, M(0, 0.08, 0.35).scale(new THREE.Vector3(0.16, 0.16, 0.5))], [tube([[0, 0.1, 0.2, 0.035], [0, 0.3, 0.12, 0.035], [0, 0.34, 0.3, 0.03]], 6)],
  [lathe([[0.03, 0.1], [0.1, 0.22], [0.2, 0.3], [0.2, 0.34]], 6), M(0, 0.34, 0)], [lathe([[0.2, 1.06], [0.23, 1.1], [0.14, 1.2], [0.05, 1.24], [0.03, 1.42]], 6), M(0, 0.34, 0)],
  ...Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3; return [cube, M(0.19 * Math.cos(a), 0.34 + 0.19 * Math.sin(a), 0.7).scale(new THREE.Vector3(0.025, 0.025, 0.76))]; }),
  [cube, M(0, 0.34, 0.7).scale(new THREE.Vector3(0.4, 0.4, 0.03))], [tube([[-0.13, 0.34, 1.42, 0.012], [0, 0.34, 1.34, 0.03], [0.13, 0.34, 1.42, 0.012]], 5)]]);
const lampGlass = lathe([[0.17, 0.34], [0.17, 1.06]], 6);
// Стойка за знаме между прозорците: конзола с факел.
const socket = fuse([[cube, M(0, 0.06, 0.1).scale(new THREE.Vector3(0.2, 0.12, 0.34))], [tube([[0, 0.08, 0.02, 0.05], [0, 0.26, 0.06, 0.05], [0, 0.3, 0.2, 0.07], [0, 0.32, 0.42, 0.09]], 8)]]);
const plant = lathe([[0, 0], [0.42, 0], [0.5, 0.08], [0.86, 0.34], [0.94, 0.42], [0.9, 0.46], [0.8, 0.42], [0, 0.42]], 24);

/** Портикът: осем гранитни стълба под тънка козирка, четири врати, решетки, стълбище. */
export function portico(P, front, loggia, axes) {
  const at = (x) => front.origin[0] - x, y0 = 11.42, y1 = -16.08, top = loggia.z + loggia.h;
  const back = P.wall([y0, BACK], [y1, BACK]), bu = [9.98, 6.88, 3.8, 0.66, -2.37, -5.45, -8.6, -11.68, -14.74].map((x) => y0 - x);
  const doors = new Set([2, 3, 5, 6]);
  const ops = bu.map((u, i) => {
    if (!doors.has(i)) {
      const op = { u, z: 4.0, w: 1.36, h: 2.4 };
      glaze(back, op, { o: -0.26, cols: 1, rows: [], t: 0.08 });
      // Кована решетка: мрежа с кръгове в ъглите.
      for (let k = 1; k < 9; k++) back.box('iron', u - 0.68 + 0.151 * k, -0.08, 4, 0.025, 0.03, 2.4);
      for (let k = 1; k < 16; k++) back.box('iron', u, -0.08, 4 + 0.15 * k, 1.36, 0.03, 0.025);
      trim(back, 'trim', op, 0.02, 0.24, 0, 0.07, 0);
      back.box('trim', u, 0.12, 3.84, 1.9, 0.24, 0.14);
      return op;
    }
    const op = { u, z: PL, w: 1.86, h: 3.62 };
    back.box('door', u, -0.24, PL, 1.86, 0.08, 3.62);
    back.box('dark', u, -0.19, PL, 0.03, 0.05, 3.62);
    for (const s of [-1, 1]) {
      const c = u + s * 0.47;
      for (let r = 0; r < 9; r++) for (let k = 0; k < 3; k++) {
        const x = c + (k - 1) * 0.27, z = PL + 0.2 + r * 0.375;
        back.box('door', x, -0.185, z, 0.21, 0.04, 0.3);
        back.box('dark', x, -0.16, z + 0.08, 0.1, 0.02, 0.14);
      }
      for (const [w, z] of [[0.9, PL + 0.06], [0.9, PL + 3.5]]) back.box('door', c, -0.18, z, w, 0.05, 0.08);
      back.sphere('bronze', u + s * 0.13, -0.12, PL + 1.12, 0.05, 0.05, 0.09);
    }
    trim(back, 'trim', op, 0.02, 0.28, 0, 0.08, 0);
    return op;
  });
  pierced(back, 'wall', PL - 0.05, top + 0.05, ops);
  for (const u of [y0 - (-0.88), y0 - (-3.86)]) back.box('bronze', u, 0.03, 4.3, 0.66, 0.05, 1.15);
  for (const [a, b] of [[[y0, Y - 0.5], [y0, BACK]], [[y1, BACK], [y1, Y - 0.5]]]) {
    const f = P.wall(a, b);
    f.box('wall', f.length / 2, -0.2, PL, f.length, 0.4, loggia.h);
  }
  P.box('step', (y0 + y1) / 2, (Y + BACK) / 2, PL - 0.3, y0 - y1, Y - BACK + 0.4, 0.3);
  P.box('trim', (y0 + y1) / 2, (Y + BACK) / 2 - 0.3, top - 0.02, y0 - y1, Y - BACK + 0.6, 0.25);
  for (const u of bu) P.at('lamp', new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20).rotateX(Math.PI / 2), y0 - u, 41, top - 0.05);

  // Стълбовете с фенерите.
  const posts = [8.62, 5.52, 2.4, -0.7, -3.82, -6.92, -10.04, -13.16].map(at);
  for (const u of posts) {
    front.box('step', u, -0.3, PL, 0.62, 0.62, loggia.h);
    front.box('step', u, -0.3, PL, 0.76, 0.76, 0.2);
    front.box('step', u, -0.3, top - 0.14, 0.76, 0.76, 0.14);
    front.shape('bronze', lampIron, u, 0.0, PL + 1.75, 1.08);
    front.shape('lamp', lampGlass, u, 0.34 * 1.08, PL + 1.75, 1.08);
  }
  // Козирката: плоча с профил и метална шапка, прожектори върху нея.
  const c = (at(y0) + at(y1)) / 2, W = y0 - y1 + 1.5;
  front.box('trim', c, 0.72, top - 0.02, W - 0.3, 1.44, 0.16);
  front.box('trim', c, 0.8, top + 0.14, W, 1.6, 0.12);
  front.box('flash', c, 0.83, top + 0.26, W + 0.08, 1.68, 0.08);
  for (const u of posts) front.box('iron', u, 1.42, top + 0.34, 0.42, 0.26, 0.16);
  for (let i = 1; i < 9; i++) if (i !== 4 && i !== 5) front.shape('bronze', socket, (axes[i] + axes[i + 1]) / 2, 0, 9.75);
  for (const u of [(axes[4] + axes[5]) / 2, (axes[5] + axes[6]) / 2]) front.shape('bronze', socket, u, 0, 9.55);

  // Герб, розетки и маскарони.
  front.shape('bronze', crest, at(-2.31), 0.02, 13.22, [0.62, 0.7, 0.44]);
  for (const x of [9.98, -14.8]) front.shape('trim', medallion, at(x), 0, 17.85, [0.2, 0.6, 0.2]);
  for (const x of [14.32, -19.03]) { front.shape('trim', cartouche, at(x), -0.02, 7.6, [0.72, 0.9, 0.66]); }

  // Стълбището: горно рамо, което се разширява, площадка и ниско широко рамо.
  const rise = PL / 17, mid = (y0 + y1) / 2, half = (y0 - y1) / 2;
  for (let i = 0; i < 12; i++) {
    const z = PL - (i + 1) * rise, d = 0.35 * (i + 1), w = 2 * (half + 0.17 * i);
    P.box('pave', mid, Y - 0.1 + d / 2, z, w, d + 0.2, rise - 0.03);
    P.box('step', mid, Y - 0.1 + d / 2 + 0.02, z + rise - 0.03, w + 0.04, d + 0.24, 0.03);
  }
  const land = Y + 4.3, zl = 5 * rise;
  P.box('step', mid, Y + 3.2, 0, 2 * half + 8, 6.4, zl - 0.001);
  for (let i = 0; i < 4; i++) {
    const z = zl - (i + 1) * rise, d = land + 2.1 + 0.36 * (i + 1) - Y;
    P.box('pave', mid, Y + d / 2, z, 2 * half + 8 + 0.72 * (i + 1), d, rise - 0.03);
    P.box('step', mid, Y + d / 2 + 0.02, z + rise - 0.03, 2 * half + 8.04 + 0.72 * (i + 1), d + 0.04, 0.03);
  }
  for (const s of [-1, 1]) {
    const x = mid + s * (half + 1.15), ring = [[x - 1.1, Y], [x + 1.1, Y], [x + 1.1, Y + 2.7], [x - 1.1, Y + 2.7]];
    P.box('granite', x, Y + 1.35, 0, 2.2, 2.7, PL - 0.1);
    sweep(P, 'granite', ring, [[0, PL - 0.42], [0.06, PL - 0.4], [0.16, PL - 0.26], [0.16, PL - 0.06], [0, PL]]);
    P.box('granite', x, Y + 1.35, PL - 0.1, 2.2, 2.7, 0.1);
    P.at('step', plant, mid + s * (half + 3.2), Y + 4.6, zl);
  }
}

/** Пилонът на южната фасада с окулус, арката към двора и двете фигури с герба отгоре. */
export function pylon(P) {
  const ring = [[10.6, -42.9], [10.6, -44], [16.5, -44], [16.5, -42.9]], top = 18.6;
  const [side, f, other] = walls(P, ring), c = f.length / 2;
  const gate = { u: c, z: 0, w: 3.3, h: 2.42, top: 'seg', rise: 1.3 };
  const ops = [[3.05, 2.3], [6.4, 2.65], [11.35, 2.65]].map((r) => stoneWindow(f, c, r, 1.36, { plain: false }));
  const oculus = 16.25, circle = (r) => Array.from({ length: 28 }, (_, i) => [c + r * Math.cos(i * Math.PI / 14), oculus + r * Math.sin(i * Math.PI / 14)]);
  f.panel('wall', [[0, PL], [f.length, PL], [f.length, top], [0, top]], -0.5, 0.5, 0, [...ops.map((op) => contour(op).reverse()), circle(0.62).reverse()]);
  f.panel('trim', circle(0.86), 0, 0.05, 0, [circle(0.62).reverse()]);
  f.panel('glass', circle(0.62), -0.32, 0.05);
  for (let i = -3; i <= 3; i++) { const h = Math.sqrt(0.62 ** 2 - (i * 0.17) ** 2); f.box('iron', c + i * 0.17, -0.16, oculus - h, 0.03, 0.03, 2 * h); }
  pierced(f, 'granite', 0, PL, [gate], { depth: 0.9 });
  trim(f, 'granite', { ...gate, z: 0 }, 0, 0.36, 0, 0.04, 0);
  f.box('dark', c, -0.95, 0, 3.4, 0.1, 2.5);
  for (let i = 0; i < 10; i++) f.box('iron', c - 1.5 + i * 0.333, -0.8, 0, 0.05, 0.06, 2.4);
  for (const s of [side, other]) { s.box('wall', s.length / 2, -0.25, PL, s.length, 0.5, top - PL); s.box('granite', s.length / 2, -0.25, 0, s.length, 0.5, PL); }
  P.box('trim', 13.55, -43.4, top - 0.1, 5.9, 1.2, 0.1);
  sweep(P, 'trim', ring, corona(top - 0.5, 0.56, 0.42), { closed: false });
  sweep(P, 'granite', ring, [[0, PL - 0.02], [0.1, PL - 0.02], [0.1, PL + 0.1], [0, PL + 0.14]], { closed: false });
  f.box('trim', c, -0.45, top, 5.6, 0.9, 0.28);
  f.shape('trim', recliner, c - 1.42, -0.55, top + 0.28, [2.3, 2.5, 2.9]);
  f.shape('trim', recliner, c + 1.42, -0.55, top + 0.28, [-2.3, 2.5, 2.9]);
  f.shape('trim', cartouche, c, -0.35, top + 0.28, [1.5, 1.8, 1.45]);

  // Откритият портик под ъгловото тяло: гранитни стълбове, витрини и вход.
  for (const y of [-42.45, -39.2, -35.9, -32.6, -29.35]) P.box('granite', 20.2, y, 0, 0.8, y === -42.45 ? 0.7 : 0.62, 2.6);
  const wall = P.wall([17.7, -42.3], [17.7, -28.9]);
  const shops = [2.2, 5.4, 8.6, 11.6].map((u, i) => ({ u, z: i === 2 ? 0.15 : 0.7, w: 1.7, h: i === 2 ? 2.2 : 1.6 }));
  for (const op of shops) glaze(wall, op, { o: -0.2, cols: 2, rows: [0.75], t: 0.08 });
  pierced(wall, 'granite', 0, PL, shops);
  P.box('trim', 19.2, -35.9, 2.55, 2.9, 13.6, 0.2);
  P.box('step', 19.3, -35.9, 0, 3.2, 14, 0.12);
}

/** Балкончето-фенер: кована конзола, решетка с извита линия и медно куполче с шип. */
export function lanternBalcony(P, f, u, z) {
  const half = (r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [r * Math.cos(a), r * Math.sin(a)]; });
  const bow = half(0.92).map(([a, b]) => [a, b * 0.82]);
  const slabRing = [...bow.map(([a, b]) => f.point(u + a, b))];
  P.prism('iron', [slabRing], z - 0.14, 0.12);
  bow.forEach(([a, b], i) => {
    const [x, y] = f.point(u + a, b), high = 0.86 + 0.16 * Math.sin(Math.PI * i / 14);
    P.rod('iron', [x, y, z - 0.02], [x, y, z + high], 0.016);
    P.world.sphere('iron', x, y, z + 0.45, 0.035);
    if (i) { const [c, d] = bow[i - 1], [x0, y0] = f.point(u + c, d), h0 = 0.86 + 0.16 * Math.sin(Math.PI * (i - 1) / 14); P.rod('iron', [x0, y0, z + h0], [x, y, z + high], 0.026); P.rod('iron', [x0, y0, z + 0.05], [x, y, z + 0.05], 0.02); }
  });
  for (const a of [-0.62, 0, 0.62]) P.own('iron', tube([[...f.point(u + a, a ? 0.35 : 0.72), z - 0.14, 0.026], [...f.point(u + a * 1.0, a ? 0.36 : 0.62), z - 0.7, 0.026], [...f.point(u + a * 0.4, 0.22), z - 1.1, 0.026], [...f.point(u, 0.05), z - 1.18, 0.03]], 6), new THREE.Matrix4());
  P.world.sphere('iron', ...f.point(u, 0.1), z - 1.2, 0.09);
  const c = f.point(u, 0.12), top = z + 3.15;
  // Куполчето: стряха върху завити конзоли, ребра и връх.
  P.own('bronze', lathe([[0.72, 0], [0.98, 0.1], [0.98, 0.17], [0.8, 0.26], [0.78, 0.34], [0.84, 0.46], [0.84, 0.68], [0.7, 0.94], [0.45, 1.12], [0.2, 1.2], [0.1, 1.28]], 24), M(c[0], c[1], top));
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, at = (r, h) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), top + h];
    for (const [p, q] of [[[0.79, 0.34], [0.86, 0.47]], [[0.86, 0.47], [0.86, 0.68]], [[0.86, 0.68], [0.72, 0.95]], [[0.72, 0.95], [0.46, 1.13]], [[0.46, 1.13], [0.15, 1.24]]]) P.rod('iron', at(...p), at(...q), 0.022);
  }
  P.own('bronze', lathe([[0.1, 0], [0.16, 0.06], [0.07, 0.14], [0.13, 0.24], [0.05, 0.34], [0.045, 0.42], [0.001, 1.55]], 12), M(c[0], c[1], top + 1.26));
  for (const s of [-1, 1]) P.own('iron', tube(Array.from({ length: 13 }, (_, i) => { const a = 0.4 + i * 0.42, r = 0.24 * (1 - i / 16); return [...f.point(u + s * (0.66 + r * Math.cos(a) * 0.6), 0.34 + r * Math.cos(a)), top - 0.2 + r * Math.sin(a), 0.022]; }), 5), new THREE.Matrix4());
}

/** Преддверието в ъгъла на кулата: свод, врати, гранитна колона и св. Николай над нея. */
export function cornerPorch(P) {
  const x0 = -34.3, x1 = -31.05, y0 = 33.05, y1 = 36.4;
  for (const [a, b] of [[[x1, y1 - 0.5], [x1, y0]], [[x1, y0], [x0 + 0.5, y0]]]) {
    // Вътрешните стени гледат към преддверието.
    const f = P.wall(b, a).origin ? P.wall(a, b) : null, m = f.length / 2;
    const inner = P.wall(b, a);
    inner.box('granite', m, 0.12, 0, f.length, 0.24, PL);
    inner.box('wall', m, 0.12, PL, f.length, 0.24, 1.6);
    f.box('granite', m, 0.0, 0, f.length, 0.24, PL);
    const door = { u: m + 0.1, z: 0.62, w: 1.5, h: 3.05, top: 'arch' };
    f.panel('door', contour(door), 0.12, 0.08);
    trim(f, 'granite', door, 0, 0.2, 0.12, 0.1, 0);
    for (const s of [-1, 1]) for (const z of [0.8, 1.5]) f.box('dark', door.u + s * 0.36, 0.21, z, 0.42, 0.02, 0.5);
    f.box('dark', door.u, 0.21, 0.62, 0.03, 0.03, 2.3);
  }
  P.box('trim', (x0 + x1) / 2, (y0 + y1) / 2, 4.2, 3.25, 3.35, 0.2);
  for (let i = 0; i < 4; i++) P.box('step', (x0 + x1) / 2 - 0.1 * (3 - i), (y0 + y1) / 2 + 0.1 * (3 - i), 0, 3.3 + 0.55 * (3 - i), 3.4 + 0.55 * (3 - i), 0.155 * (i + 1));
  // Колоната на ъгъла и статуята върху капитела ѝ, под 45°.
  const c = [x0 + 0.42, y1 - 0.42];
  P.own('granite', lathe([[0.62, 0], [0.62, 0.3], [0.5, 0.42], [0.47, 0.5], [0.42, 2.3], [0.5, 2.36], [0.5, 2.44], [0.62, 2.6]], 28), M(c[0], c[1], 0));
  P.turned('granite', c[0], c[1], 2.6, 1.3, 1.3, 0.3, 0);
  const f = P.wall([c[0] + 0.5, c[1] + 0.5], [c[0] - 0.5, c[1] - 0.5]), u = f.length / 2;
  f.box('trim', u, 0.45, 2.9, 0.62, 0.62, 0.55);
  f.shape('trim', saint, u, 0.52, 3.42, [2.9, 2.9, 2.95]);
}

/** Часовник с дванадесет релефни деления направо върху камъка. */
export function clock(P, f, u, z, r) {
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, long = i % 3 ? 0.3 : 0.42, m = f.matrix(u, 0.09, z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(M(0, 0, r - long / 2)).scale(new THREE.Vector3(i % 3 ? 0.15 : 0.22, 0.14, long));
    P.add('iron', cube, m);
  }
  for (const [a, len, w] of [[0.32, 0.72, 0.13], [Math.PI / 2 - 0.1, 1.06, 0.09]]) {
    P.add('iron', cube, f.matrix(u, 0.2, z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(M(0, 0, len / 2 - 0.15)).scale(new THREE.Vector3(w, 0.05, len + 0.15)));
  }
  f.shape('iron', new THREE.CylinderGeometry(1, 1, 1, 18), u, 0.16, z, [0.14, 0.16, 0.14]);
}
