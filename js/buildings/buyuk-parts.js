// Буюк джамия: клетъчната зидария, островърхите прозорци с решетки, порталът с обкованата врата
// и лапидариумът пред фасадата. Мерките са от снимките, описани в buyuk-mosque.js.
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=a8babfa5';
import { fuse, tube } from './facade-parts.js?v=a8babfa5';
import { relief } from './facade-ornament.js?v=a8babfa5';

const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 10, 7);
const M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const RY = (a) => new THREE.Matrix4().makeRotationY(a);
const RZ = (a) => new THREE.Matrix4().makeRotationZ(a);

/**
 * Клетъчна зидария в шейдъра: каменен ред 0,30 м, двоен тухлен пояс и по две изправени тухли между
 * камъните. Отдалеч шарката прелива в средния си цвят, за да не трепти.
 */
export function cloisonne(material, { course = 0.48, block = 0.43 } = {}) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 face = abs(cross(dFdx(vSurface), dFdy(vSurface)));
        float upright = 1.0 - step(max(face.x, face.y), face.z);
        float along = face.x > face.y ? vSurface.y : vSurface.x;
        float wob = 0.012 * sin(along * 3.1 + vSurface.z * 1.7) + 0.008 * sin(along * 9.3);
        float v = (vSurface.z + wob) / ${course.toFixed(3)}, row = floor(v), fv = fract(v) * ${course.toFixed(3)};
        float u = along / ${block.toFixed(3)} + 0.37 * row + 0.16 * sin(row * 2.4), col = floor(u);
        float jit = wHash(vec3(col, row, 3.0)), fu = fract(u) * ${block.toFixed(3)};
        vec2 aa = max(fwidth(vec2(along, vSurface.z)), vec2(0.0008));
        float e = max(aa.x, aa.y) + 0.004;
        // Два хоризонтални тухлени реда горе, с прекъсвания през 0,26 м.
        float bu = along / 0.27 + 0.5 * mod(row, 2.0);
        float joint = smoothstep(0.012, 0.012 + e, (0.5 - abs(fract(bu) - 0.5)) * 0.27);
        float h1 = 1.0 - smoothstep(0.017, 0.017 + e, abs(fv - 0.350)), h2 = 1.0 - smoothstep(0.017, 0.017 + e, abs(fv - 0.425));
        float flat1 = max(h1, h2) * joint * step(0.14, wHash(vec3(floor(bu), row, 9.0)));
        // Две изправени тухли в началото на всяка клетка.
        float inRow = smoothstep(0.02, 0.02 + e, fv) * (1.0 - smoothstep(0.295 - e, 0.295, fv));
        float w1 = 1.0 - smoothstep(0.014, 0.014 + e, abs(fu - 0.035)), w2 = 1.0 - smoothstep(0.014, 0.014 + e, abs(fu - 0.092));
        float tall = max(w1, w2 * step(0.2, jit)) * inRow;
        // Камъкът е със заоблени ъгли.
        vec2 half2 = vec2(0.135 + 0.018 * jit, 0.125 - 0.02 * wHash(vec3(col, row, 7.0)));
        vec2 q = abs(vec2(fu - 0.275, fv - 0.157)) - half2 + 0.05;
        float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05;
        float stone = 1.0 - smoothstep(0.0, 0.012 + e, box);
        float tone = wHash(vec3(col, row, 11.0));
        vec3 rock = mix(vec3(0.055, 0.042, 0.034), vec3(0.26, 0.205, 0.145), tone * tone);
        rock *= 0.86 + 0.28 * wHash(floor(vec3(along * 24.0, vSurface.z * 24.0, 1.0)));
        vec3 brick = mix(vec3(0.24, 0.088, 0.058), vec3(0.155, 0.06, 0.045), wHash(vec3(floor(bu), row, 5.0)));
        vec3 mortar = vec3(0.30, 0.245, 0.175) * (0.9 + 0.2 * wHash(floor(vec3(along * 14.0, vSurface.z * 14.0, 2.0))));
        vec3 wall = mix(mix(mortar, rock, stone), brick, max(flat1, tall));
        vec3 mean = vec3(0.217, 0.153, 0.109);
        float near = 1.0 - smoothstep(0.05, 0.17, max(aa.x, aa.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(mean, wall, near) * (diffuseColor.rgb / vec3(0.262, 0.178, 0.118)), upright);
      }`);
  };
  material.customProgramCacheKey = () => `${key}-cloisonne-${course}-${block}`;
  return material;
}

// ——— Островърха арка

/** Дъгата на островърха арка с полуотвор a и височина rise над петата, разширена с g: точки отдясно наляво. */
export function ogive(u, spring, a, rise, g = 0, n = 9) {
  const R = (rise * rise + a * a) / (2 * a), c = R - a, r = R + g, top = Math.acos(c / r), pts = [];
  for (let i = 0; i <= n; i++) { const t = (top * i) / n; pts.push([u - c + r * Math.cos(t), spring + r * Math.sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = (top * i) / n; pts.push([u + c - r * Math.cos(t), spring + r * Math.sin(t)]); }
  return pts;
}

/** Контур на прозорец { u, z, w, h, rise } с островърх връх. */
export const lancet = ({ u, z, w, h, rise }, g = 0, foot = g) => [[u - w / 2 - g, z - foot], [u + w / 2 + g, z - foot], ...ogive(u, z + h - rise, w / 2, rise, g)];

/** Стена с дупки за островърхи (rise) и правоъгълни отвори. */
export function pierce(f, mat, z0, z1, ops, { from = 0, to = f.length, depth = 0.5, top = null } = {}) {
  const outline = top ?? [[from, z0], [to, z0], [to, z1], [from, z1]];
  f.panel(mat, outline, -depth, depth, 0, ops.map((op) => (op.rise ? lancet(op) : [[op.u - op.w / 2, op.z], [op.u + op.w / 2, op.z], [op.u + op.w / 2, op.z + op.h], [op.u - op.w / 2, op.z + op.h]]).reverse()));
}

/** Пръстен от радиални тухли около островърха арка: от разширение a до b, дебелина d. */
export function voussoirs(f, { u, spring, half, rise }, a, b, { step = 0.1, o = 0.012, d = 0.05, thick = 0.052, foot = 0 } = {}) {
  const R = (rise * rise + half * half) / (2 * half), c = R - half, m = R + (a + b) / 2, top = Math.acos(c / (R + a));
  const low = ogive(u, spring, half, rise, a), high = ogive(u, spring, half, rise, b);
  const leg = foot ? [[high[0][0], spring - foot], [high[0][0], spring]] : [];
  f.panel('mortar', [...leg, ...high, ...(foot ? [[high.at(-1)[0], spring - foot], [low.at(-1)[0], spring - foot]] : []), ...low.slice().reverse(), ...(foot ? [[low[0][0], spring - foot]] : [])], 0, o);
  const n = Math.round((m * top) / step);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const t = (top * (i + 0.5)) / n, x = u + s * (-c + m * Math.cos(t)), z = spring + m * Math.sin(t);
      f.parts.add('brick', cube, f.matrix(x, o + d / 2 - 0.02, z).multiply(RY(-s * t + (s < 0 ? Math.PI : 0))).multiply(S(b - a - 0.02, d, thick)));
    }
    for (let z = spring - 0.05; foot && z > spring - foot + 0.03; z -= step) f.box('brick', u + s * (half + (a + b) / 2), o + d / 2 - 0.02, z - thick / 2, b - a - 0.02, d, thick);
  }
}

/** Прозорец: стъкло и тъмна дограма навътре, ромбична желязна решетка, перваз и тухлена арка. */
export function latticed(f, op, { arch = 0.3, second = 0, sill = true, depth = 0.34 } = {}) {
  const { u, z, w, h, rise } = op, spring = z + h - rise;
  f.panel('glass', lancet(op), -depth - 0.05, 0.05);
  f.panel('frame', lancet(op), -depth, 0.07, 0, [lancet({ ...op, w: w - 0.16, h: h - 0.16, z: z + 0.08, rise: rise * 0.94 }).reverse()]);
  f.box('frame', u, -depth + 0.045, z + 0.06, 0.08, 0.08, h - 0.2);
  for (const q of [0.33, 0.68]) f.box('frame', u, -depth + 0.045, z + h * q, w - 0.1, 0.07, 0.055);
  // Решетката: диагонали, подрязани по контура.
  const R = (rise * rise + (w / 2) ** 2) / w, c = R - w / 2;
  const inside = (x, y) => Math.abs(x - u) < w / 2 && y > z && (y < spring || (Math.abs(x - u) + c) ** 2 + (y - spring) ** 2 < R * R);
  const slope = 1.45, stepX = 0.235, k = Math.hypot(1, slope);
  for (const s of [-1, 1]) {
    for (let q = -h / slope - w; q < h / slope + w; q += stepX) {
      let lo = null, hi = null;
      for (let t = 0; t <= 1; t += 0.025) {
        const y = z + h * t, x = u + s * (q + (y - z) / slope);
        if (inside(x, y)) { lo ??= [x, y]; hi = [x, y]; }
      }
      if (!lo || Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) < 0.12) continue;
      const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
      f.parts.add('iron', cube, f.matrix((lo[0] + hi[0]) / 2, -0.14, (lo[1] + hi[1]) / 2).multiply(RY(s * Math.asin(1 / k))).multiply(S(0.02, 0.02, L)));
    }
  }
  f.panel('iron', lancet(op), -0.16, 0.04, 0, [lancet({ ...op, w: w - 0.07, h: h - 0.07, z: z + 0.035, rise: rise * 0.97 }).reverse()]);
  if (arch) voussoirs(f, { u, spring, half: w / 2, rise }, 0.01, arch, { foot: 0.12 });
  if (second) f.panel('stone', [...ogive(u, spring - 0.12, w / 2, rise, arch + second), ...ogive(u, spring - 0.12, w / 2, rise, arch + 0.01).reverse()], 0, 0.05);
  if (sill) { f.box('mortar', u, 0.06, z - 0.1, w + 0.36, 0.2, 0.1); for (let x = -w / 2 - 0.1; x < w / 2 + 0.12; x += 0.135) f.box('brick', u + x, 0.07, z - 0.088, 0.11, 0.2, 0.08); }
}

// ——— Порталът

const nail = new THREE.SphereGeometry(1, 5, 3);
const rosette = fuse([[ball, S(0.028, 0.035, 0.028)], ...Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return [nail, M(0.036 * Math.cos(a), 0.008, 0.036 * Math.sin(a)).multiply(S(0.019, 0.016, 0.019))]; })]);
const seatStone = fuse([[lathe([[0.26, 0], [0.28, 0.1], [0.22, 0.2], [0.24, 0.3], [0.2, 0.46], [0.17, 0.5], [0.001, 0.5]], 10)], ...Array.from({ length: 10 }, (_, k) => [ball, RZ(k * Math.PI / 5).multiply(M(0.23, 0, 0.27)).multiply(S(0.03, 0.05, 0.13))])]);

/** Мраморен портал с профил, дървено табло за надписа и двукрила врата с табли и обковки. */
export function portal(f, u) {
  const w = 1.98, top = 3.86, half = 1.4, spring = 2.94, rise = 0.32;
  // Рамката: дебел каменен портал с двоен профил по ръба.
  f.panel('marble', [[u - half, 0], [u - w / 2, 0], ...Array.from({ length: 13 }, (_, i) => { const x = -1 + i / 6; return [u + x * w / 2, spring + rise * (1 - x * x)]; }), [u + w / 2, 0], [u + half, 0], [u + half, top], [u - half, top]], -0.3, 0.42);
  for (const [a, o] of [[0.0, 0.17], [0.07, 0.15], [0.14, 0.135]]) {
    for (const s of [-1, 1]) f.box('marble', u + s * (half - 0.03 - a), o / 2, 0, 0.055, o, top - a);
    f.box('marble', u, o / 2, top - 0.055 - a, 2 * (half - a), o, 0.055);
  }
  f.panel('wood', [[u - w / 2, 0.06], [u + w / 2, 0.06], ...Array.from({ length: 13 }, (_, i) => { const x = 1 - i / 6; return [u + x * w / 2, spring + rise * (1 - x * x)]; })], -0.34, 0.05);
  // Таблото над арката: пет дъски.
  const board = [[u - 1.25, 2.95], ...Array.from({ length: 13 }, (_, i) => { const x = -1 + i / 6; return [u + x * (w / 2 - 0.02), spring + (rise + 0.03) * (1 - x * x)]; }), [u + 1.25, 2.95], [u + 1.25, 3.7], [u - 1.25, 3.7]];
  f.panel('board', board, 0.05, 0.1);
  for (let i = 1; i < 5; i++) f.box('wood', u, 0.152, 3.06 + 0.13 * i, i < 2 ? 0.01 : 2.5, 0.012, 0.012);
  // Крилата: 3 + 4 + 3 реда по три табли и четири реда розетки.
  const lw = w / 2 - 0.03, rows = [[0.33, 3], [1.24, 4], [2.21, 3]], unit = 0.222;
  for (const s of [-1, 1]) {
    const c = u + s * (lw / 2 + 0.02);
    f.box('wood', c, -0.25, 0.08, lw, 0.06, 2.83);
    for (const [z, n] of rows) for (let r = 0; r < n; r++) for (let k = -1; k <= 1; k++) {
      f.box('board', c + k * 0.236, -0.212, z + r * unit, 0.215, 0.03, 0.2);
      f.box('wood', c + k * 0.236, -0.2, z + r * unit + 0.028, 0.155, 0.04, 0.144);
    }
    for (const z of [0.2, 1.12, 2.13, 2.99]) for (let k = 0; k < 7; k++) f.shape('iron', rosette, c + (k - 3) * 0.133, -0.215, z, 1);
  }
  f.box('board', u, -0.2, 0.08, 0.075, 0.08, 3.0);
  for (const [z, h] of [[0.5, 0.05], [1.12, 0.05], [2.1, 0.05], [2.75, 0.05]]) f.box('wood', u, -0.16, z, 0.095, 0.04, h);
  f.box('brass', u - 0.13, -0.17, 1.2, 0.15, 0.04, 0.03); f.sphere('brass', u - 0.055, -0.18, 1.215, 0.035);
  // Табелите и двете подпорни капителчета отстрани.
  f.box('brass', u - 1.72, 0.03, 1.72, 0.5, 0.05, 0.42); f.box('brass', u - 1.8, 0.03, 1.36, 0.36, 0.05, 0.3);
  for (const s of [-1, 1]) f.shape('marble', seatStone, u + s * 1.55, 0.36, 0.02, 1);
  f.box('step', u, 0.62, 0, 3.2, 1.25, 0.06);
}

// ——— Лапидариумът

const stele = (w, h, d) => fuse([[relief([[-w / 2, 0], [w / 2, 0], [w * 0.46, h * 0.8], [w * 0.4, h * 0.93], [0, h], [-w * 0.42, h * 0.92], [-w * 0.46, h * 0.8]], d, 0.03)],
  [new THREE.TorusGeometry(w * 0.24, 0.03, 5, 18).rotateX(Math.PI / 2), M(0, d, h * 0.72)], [ball, M(0, d, h * 0.72).multiply(S(w * 0.1, 0.03, w * 0.1))],
  [cube, M(0, d, h * 0.47).multiply(S(w * 0.72, 0.03, 0.035))], ...[0.16, 0.24, 0.32].map((q) => [cube, M(0, d, h * q).multiply(S(w * 0.62, 0.014, 0.03))])]);
const altar = fuse([[cube, M(0, 0, 0.1).multiply(S(0.72, 0.62, 0.2))], [cube, M(0, 0, 0.24).multiply(S(0.62, 0.52, 0.08))], [cube, M(0, 0, 0.78).multiply(S(0.5, 0.42, 1.0))],
  [cube, M(0, 0, 1.31).multiply(S(0.6, 0.52, 0.08))], [cube, M(0, 0, 1.4).multiply(S(0.7, 0.6, 0.1))], ...[0.55, 0.7, 0.85, 1.0].map((z) => [cube, M(0, 0.215, z).multiply(S(0.38, 0.012, 0.028))])]);
const pyramid = fuse([[altar], [new THREE.ConeGeometry(0.44, 0.75, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), M(0, 0, 1.82)]]);
const sarcophagus = fuse([[cube, M(0, 0, 0.42).multiply(S(2.2, 0.95, 0.84))], [cube, M(0, 0, 0.9).multiply(S(2.34, 1.08, 0.13))],
  [relief([[-1.16, 0], [1.16, 0], [1.1, 0.1], [0, 0.42], [-1.1, 0.1]], 1.04), M(0, -0.52, 0.96)],
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => [new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12, 1, false).rotateZ(Math.PI / 2), M(s * 0.99, t * 0.42, 1.02)])), [cube, M(0, 0.48, 0.45).multiply(S(1.5, 0.03, 0.45))]]);
const cornerBlock = fuse([[cube, M(0, 0, 0.22).multiply(S(1.55, 0.5, 0.44))], [cube, M(0, 0.05, 0.5).multiply(S(1.62, 0.6, 0.1))], [cube, M(0, 0.02, 0.6).multiply(S(1.5, 0.52, 0.1))],
  ...Array.from({ length: 12 }, (_, i) => [cube, M(-0.7 + i * 0.127, 0.29, 0.4).multiply(S(0.07, 0.07, 0.08))]), ...[0.12, 0.24].map((z) => [cube, M(0, 0.255, z).multiply(S(1.5, 0.03, 0.03))])]);
const shaft = lathe([[0.24, 0], [0.235, 0.9], [0.225, 1.55], [0.2, 1.6], [0.001, 1.62]], 14);
const well = fuse([[lathe([[1.0, 0], [1.05, 0.05], [1.05, 0.16], [0.98, 0.2], [1.02, 0.34], [0.92, 0.4], [0.7, 0.4], [0.66, 0.34], [0.66, 0]], 22)], [lathe([[1.06, 0.24], [1.08, 0.28], [1.04, 0.31]], 22)]]);
const capitalStone = fuse([[lathe([[0.2, 0], [0.22, 0.08], [0.2, 0.12], [0.24, 0.26], [0.34, 0.44], [0.38, 0.5]], 16)], [cube, M(0, 0, 0.56).multiply(S(0.72, 0.72, 0.12))],
  ...Array.from({ length: 8 }, (_, k) => [tube([[0.2, 0, 0.12, 0.05], [0.27, 0, 0.3, 0.05], [0.36, 0, 0.42, 0.035]], 4), RZ(k * Math.PI / 4)])]);

/** Каменната градина между фасадата и ниския бордюр; y0 е линията на фасадата. */
export function lapidarium(P, y0) {
  const put = (mat, g, x, dy, turn = 0, k = 1, tilt = 0) => P.add(mat, g, M(x, y0 + dy, 0.1).multiply(RZ(turn)).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(S(k, k, k)));
  const big = stele(0.95, 1.95, 0.24), low = stele(0.62, 1.35, 0.26), wide = stele(1.05, 2.05, 0.2);
  for (const [x, dy, g, t, k] of [[-2.1, 0.62, big, 0, 0.92], [-11.1, 0.55, wide, 0, 1.0], [15.4, 0.6, wide, 0.03, 0.9], [2.9, 0.9, low, 0.1, 1.15], [8.5, 0.7, big, -0.05, 0.85], [-16.5, 0.7, low, 0.05, 1.05]]) put('marble', g, x, dy, t, k, 0.05);
  for (const [x, dy, k, t] of [[-2.35, 1.35, 0.92, 0.1], [-9.7, 1.1, 0.82, 0], [-5.4, 0.9, 0.86, -0.2], [11.3, 0.9, 0.95, 0.1]]) put('marble', altar, x, dy, t, k);
  put('marble', pyramid, 6.6, 0.9, 0.1, 0.92); put('marble', pyramid, 13.6, 0.95, -0.1, 0.85);
  for (const [x, dy, h] of [[3.9, 1.9, 1.05], [-4.35, 1.65, 0.75], [10.0, 1.7, 0.9], [-13.6, 1.75, 0.6]]) P.add('marble', shaft, M(x, y0 + dy, 0.08).multiply(S(1, 1, h)));
  put('dark', sarcophagus, -13.1, 0.95, 0.04, 0.95); put('dark', sarcophagus, -15.9, 1.5, -0.05, 0.82);
  put('marble', cornerBlock, -6.3, 1.75, -0.08); put('marble', cornerBlock, 5.3, 1.5, 0.5, 0.9); put('marble', cornerBlock, -10.7, 1.85, 0.06, 1.05); put('marble', cornerBlock, 12.4, 1.8, -0.25, 0.9);
  put('marble', well, 8.0, 1.65, 0, 0.8); put('marble', capitalStone, -7.9, 1.2, 0.3, 1.1); put('marble', capitalStone, 14.8, 1.75, 0.1, 0.9); put('marble', capitalStone, -3.6, 0.8, 0.6, 0.85);
  // Тревата и ниският бордюр, прекъснат при входа.
  for (const [a, b] of [[1.75, 17.6], [-17.6, -1.6]]) {
    P.box('grass', (a + b) / 2, y0 + 1.15, 0, b - a, 2.3, 0.1);
    P.box('step', (a + b) / 2, y0 + 2.42, 0, b - a + 0.2, 0.34, 0.34); P.box('step', (a + b) / 2, y0 + 2.42, 0.34, b - a + 0.28, 0.44, 0.1);
  }
  P.box('step', 0.07, y0 + 1.6, 0, 3.0, 2.2, 0.05);
}
