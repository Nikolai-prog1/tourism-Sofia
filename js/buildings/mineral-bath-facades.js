// Отвори, керамика и каменна пластика на Централната минерална баня.
import * as THREE from '../../vendor/three/three.module.js';
import { band, spread } from './kit.js?v=62aba3a5';

const disc = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
const diamond = new THREE.CircleGeometry(1, 4).rotateX(-Math.PI / 2);
const rectangle = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const PLINTH = 1.04;

export function aperture(u, z, w, h, rise = 0) {
  return { u, z, w, h, rise };
}

function head(u, spring, w, rise, start = 0, end = Math.PI, steps = 20) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = start + (end - start) * i / steps;
    return [u + w / 2 * Math.cos(a), spring + rise * Math.sin(a)];
  });
}

function opening({ u, z, w, h, rise }) {
  if (!rise) return [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]];
  const arch = head(u, z + h - rise, w, rise, 0, Math.PI, w < 1 ? 8 : w < 2 ? 10 : w < 4 ? 14 : 22);
  return h === rise ? arch : [[u - w / 2, z], [u + w / 2, z], ...arch];
}

function facing(f, mat, points, o, holes = []) {
  const v = ([u, z]) => new THREE.Vector2(u, -z);
  const shape = new THREE.Shape(points.map(v));
  shape.holes = holes.map((hole) => new THREE.Path(hole.map(v)));
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  f.parts.own(mat, geometry, f.matrix(0, o, 0));
}

/** Лицето на зида носи цвета на тухлите. Границата на реда се филтрира в пиксел,
 * за да остане четима и при отдалечаване на картата. */
export function stripedPlaster(material, brick) {
  const weather = material.onBeforeCompile;
  const program = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    weather.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      float courseZ = vSurface.z;
      float edge = min(0.10, max(fwidth(courseZ) * 0.62, 0.002));
      float distanceToCourse = abs(mod(courseZ - 1.3325 + 0.29, 0.58) - 0.29);
      float course = (1.0 - smoothstep(0.0525 - edge, 0.0525 + edge, distanceToCourse))
        * smoothstep(1.13, 1.19, courseZ) * (1.0 - smoothstep(8.43, 8.53, courseZ));
      vec3 brick = vec3(${brick.r.toFixed(5)}, ${brick.g.toFixed(5)}, ${brick.b.toFixed(5)});
      diffuseColor.rgb = mix(diffuseColor.rgb, brick, course);
    `);
  };
  material.customProgramCacheKey = () => `${program}-mineral-bath-courses`;
}

function runWithoutOpenings(f, mat, z, h, out, recesses) {
  let start = 0;
  for (const a of recesses) {
    if (z + h <= a.z || z >= a.z + a.h) continue;
    const k = a.rise ? Math.max(0, (z - (a.z + a.h - a.rise)) / a.rise) : 0;
    const dx = a.w / 2 * Math.sqrt(1 - k * k);
    if (a.u - dx > start) band(f, mat, z, h, out, start, a.u - dx);
    start = a.u + dx;
  }
  if (f.length > start) band(f, mat, z, h, out, start, f.length);
}

export function roundel(f, u, z, r, o, centre = 'teal') {
  f.shape('gold', disc, u, o, z, [r, 1, r]);
  f.shape('blue', disc, u, o + 0.008, z, [r * 0.73, 1, r * 0.73]);
  f.shape(centre, disc, u, o + 0.017, z, [r * 0.47, 1, r * 0.47]);
  f.shape('cream', disc, u - r * 0.12, o + 0.023, z + r * 0.12, [r * 0.18, 1, r * 0.18]);
}

export function frieze(f, from, to, z, h, o) {
  f.box('mosaic', (from + to) / 2, o, z, to - from, 0.06, h);
  const count = Math.max(1, Math.round((to - from) / (h * 2.7)));
  const step = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * step;
    const r = Math.min(h * 0.34, step * 0.25);
    roundel(f, u, z + h / 2, r, o + 0.036, i % 2 ? 'teal' : 'olive');
    for (const s of [-1, 1]) {
      f.shape('cream', diamond, u + s * step * 0.28, o + 0.036, z + h * 0.53, [r * 1.03, 1, r * 1.25]);
      f.shape('brick', diamond, u + s * step * 0.28, o + 0.043, z + h * 0.53, [r * 0.58, 1, r * 0.75]);
    }
  }
}

// Стъклото е зад лицето на зида, а тухлените пояси прекъсват по отвора.
export function clad(f, top, recesses = [], { crest, ceramic = false, courses = true } = {}) {
  const byPosition = [...recesses].sort((a, b) => a.u - b.u);
  const upper = [[0, PLINTH], [f.length, PLINTH], [f.length, top]];
  if (crest) upper.push(...head(crest.u, top, crest.w, crest.rise));
  upper.push([0, top]);
  facing(f, courses ? 'striped' : 'plaster', upper, 0, recesses.filter((a) => a.z >= PLINTH).map(opening));
  facing(f, 'stone', [[0, 0], [f.length, 0], [f.length, PLINTH], [0, PLINTH]], 0.015,
    recesses.filter((a) => a.z < PLINTH).map(opening));
  runWithoutOpenings(f, 'stoneDark', 0.045, 0.13, 0.085, byPosition);
  runWithoutOpenings(f, 'cream', PLINTH - 0.04, 0.10, 0.115, byPosition);
  for (const end of crest ? [[0, crest.u - crest.w / 2], [crest.u + crest.w / 2, f.length]] : [[0, f.length]]) {
    const [from, to] = end;
    if (to - from < 0.03) continue;
    band(f, 'stone', top - 0.18, 0.16, 0.17, from, to);
    band(f, 'cream', top - 0.035, 0.14, 0.29, from, to);
    if (ceramic) {
      frieze(f, from, to, top - 0.49, 0.28, 0.05);
      band(f, 'copperEdge', top + 0.072, 0.082, 0.32, from, to);
    }
  }
  if (f.length < 3.6) return;
  for (const u of spread(0, f.length, Math.ceil(f.length / 1.65) + 1).slice(1, -1)) {
    if (byPosition.some((a) => a.z < PLINTH && Math.abs(a.u - u) < a.w * 0.61)) continue;
    f.shape('stoneDark', rectangle, u, 0.025, 0.52, [0.023, 1, 0.77]);
  }
}

function surround(f, a, lip, depth, material = 'cream', o = -0.17) {
  const outer = aperture(a.u, a.z - lip, a.w + lip * 2, a.h + lip * 2, a.rise ? a.rise + lip : 0);
  f.panel(material, opening(outer), o, depth, 0, [opening(a)]);
}

export function glazed(f, a, { bars = 3, transom = true, frame = 'cream', glass = 'glass', lip = 0.11, set = -0.19 } = {}) {
  const { u, z, w, h, rise } = a;
  surround(f, a, lip, 0.14 - set, frame, set);
  facing(f, glass, opening(a), set);
  for (let i = 1; i < bars; i++) {
    const k = 2 * i / bars - 1;
    const tall = h - rise + rise * Math.sqrt(1 - k * k);
    f.box(frame, u + k * w / 2, set + 0.016, z, 0.049, 0.055, tall);
  }
  if (transom) f.box(frame, u, set + 0.018, z + h - (rise || h * 0.36) - 0.06, w, 0.055, 0.065);
}

// Архиволта по елипса. Каменните блокове имат отделни тухлени фуги.
function arc(f, mat, u, spring, innerW, innerRise, outerW, outerRise, o, d, start = 0, end = Math.PI, steps = 20) {
  const points = [
    ...head(u, spring, outerW, outerRise, start, end, steps),
    ...head(u, spring, innerW, innerRise, end, start, steps),
  ];
  if (d) f.panel(mat, points, o, d);
  else facing(f, mat, points, o);
}

function voussoirs(f, a, width, size, o = 0.095) {
  const { u, z, w, h, rise } = a;
  const spring = z + h - rise;
  const small = w < 2;
  arc(f, 'brick', u, spring, w + 0.19, rise + 0.10, w + width * 2, rise + width, o, small ? 0 : 0.077,
    0, Math.PI, small ? 12 : 20);
  for (let i = 0; i < size; i++) {
    const from = (i + 0.052) * Math.PI / size;
    const to = (i + 0.948) * Math.PI / size;
    arc(f, 'cream', u, spring, w + 0.23, rise + 0.12, w + width * 2 - 0.045, rise + width - 0.022,
      o + (small ? 0.008 : 0.065), small ? 0 : 0.047, from, to, small ? 2 : 3);
  }
}

function sill(f, u, z, w, o = 0.13) {
  f.box('stone', u, o - 0.025, z - 0.13, w + 0.25, 0.28, 0.13);
  f.box('cream', u, o, z - 0.045, w + 0.42, 0.30, 0.075);
}

function niche(f, u, z, h, w, figure = false) {
  const a = aperture(u, z, w, h, w / 2);
  surround(f, a, 0.10, 0.13, 'cream', 0.025);
  f.panel('blue', opening(a), 0.027, 0.03);
  if (figure) {
    roundel(f, u, z + h * 0.74, w * 0.30, 0.064, 'brick');
    f.shape('gold', disc, u, 0.094, z + h * 0.75, [w * 0.13, 1, w * 0.155]);
  }
  for (const s of [-1, 1]) {
    f.shape('gold', diamond, u + s * w * 0.19, 0.071, z + h * 0.27, [w * 0.13, 1, h * 0.19]);
    f.shape('olive', diamond, u + s * w * 0.23, 0.079, z + h * 0.40, [w * 0.10, 1, h * 0.11]);
  }
  f.shape('gold', diamond, u, 0.078, z + h * (figure ? 0.45 : 0.60), [w * 0.17, 1, h * 0.23]);
}

export function wings(f, top) {
  const centres = spread(f.length * 0.17, f.length * 0.83, 3);
  const sets = centres.map((u) => [
    aperture(u, 0.22, 1.62, 0.57), aperture(u, 1.84, 2.58, 3.01), aperture(u, 6.08, 3.29, 1.65, 1.35),
  ]);
  clad(f, top, sets.flat(), { ceramic: true });
  for (const [base, lower, upper] of sets) {
    const { u } = lower;
    f.panel('gold', [[u - 2.01, 1.24], [u + 2.01, 1.24], [u + 2.01, 5.59], [u - 2.01, 5.59]],
      0.023, 0.06, 0, [opening(lower)]);
    for (const z of [1.50, 5.32]) f.box('goldShade', u, 0.092, z, 4.02, 0.023, 0.09);
    f.box('cream', u, 0.15, 5.65, 4.25, 0.39, 0.14);
    for (const s of [-1, 1]) f.box('gold', u + s * 1.88, 0.041, 5.84, 0.50, 0.075, 0.48);
    glazed(f, base, { bars: 4, lip: 0.07, frame: 'stone', transom: false });
    glazed(f, lower, { bars: 4 });
    sill(f, u, lower.z, lower.w);
    glazed(f, upper, { bars: 5, transom: false });
    f.box('cream', u, 0.064, upper.z - 0.05, upper.w + 0.23, 0.16, 0.07);
    voussoirs(f, upper, 0.40, 13);
    f.box('cream', u, 0.20, upper.z + upper.h + 0.23, 0.25, 0.12, 0.25);
  }
  for (const u of [0.58, (centres[0] + centres[1]) / 2, (centres[1] + centres[2]) / 2, f.length - 0.58]) {
    niche(f, u, 6.37, 1.02, 0.39);
  }
}

export function pavilionFace(f, top, crest, { side = false } = {}) {
  const u = crest.u;
  const a = aperture(u, 6.09, side ? 3.35 : 3.72, 3.52, side ? 1.45 : 1.66);
  const basement = aperture(u, 0.24, 1.05, 0.59, 0.27);
  clad(f, top, [a, basement], { crest, ceramic: true });
  glazed(f, basement, { frame: 'stone', lip: 0.10, bars: 2, transom: false });
  const width = a.w + 0.67;
  f.box('gold', u, 0.052, 4.68, width, 0.097, 1.38);
  f.box('goldShade', u, 0.112, 4.82, width - 0.21, 0.059, 0.11);
  glazed(f, a, { lip: 0.16, bars: 5 });
  sill(f, u, a.z, a.w);
  voussoirs(f, a, 0.51, 15, 0.145);
  const spring = top;
  arc(f, 'mosaic', u, spring, crest.w - 0.76, crest.rise - 0.43, crest.w - 0.24, crest.rise - 0.14, 0.075, 0.09);
  arc(f, 'cream', u, spring, crest.w - 0.25, crest.rise - 0.16, crest.w + 0.21, crest.rise + 0.12, 0.12, 0.21);
  for (let i = 1; i < 13; i++) {
    const angle = Math.PI * i / 13;
    roundel(f, u + (crest.w - 0.49) / 2 * Math.cos(angle), spring + (crest.rise - 0.27) * Math.sin(angle), 0.093, 0.174);
  }
  for (const s of [-1, 1]) niche(f, u + s * (crest.w / 2 + 0.22), 6.52, 1.0, 0.40);
}

export function smallerSide(f, top, { door = false, plain = false, ceramic = false } = {}) {
  const count = Math.floor(f.length / (plain ? 3.4 : 3.15));
  const centres = count ? spread(f.length / count / 2, f.length * (1 - 0.5 / count), count) : [];
  const sets = centres.map((u, i) => {
    const entry = door && i === Math.floor(count / 2);
    return [
      aperture(u, entry ? 1.13 : 1.91, entry ? 1.65 : 1.45, entry ? 3.20 : 2.19, entry ? 0.71 : 0.24),
      aperture(u, 5.47, 1.46, 2.51, 0.69),
    ];
  });
  clad(f, top, sets.flat(), { courses: !plain, ceramic });
  for (const [lower, upper] of sets) {
    if (lower.z === 1.13) {
      surround(f, lower, 0.21, 0.40, 'cream', -0.19);
      f.panel('wood', opening(lower), -0.17, 0.06);
      for (const s of [-1, 1]) f.box('glass', lower.u + s * 0.39, -0.09, 2.31, 0.58, 0.05, 1.13);
      for (let i = 0; i < 6; i++) f.box('stone', lower.u, (6 - i) * 0.26, 0, 2.33, 0.27, i * 0.18 + 0.18);
    } else {
      glazed(f, lower, { bars: 2 });
      sill(f, lower.u, lower.z, lower.w, 0.10);
    }
    glazed(f, upper, { bars: 3 });
    if (!plain) voussoirs(f, upper, 0.22, 7, 0.055);
    sill(f, upper.u, upper.z, upper.w, 0.105);
  }
}

function entranceColumns(f, u, z) {
  for (const s of [-1, 1]) {
    const x = u + s * 2.38;
    f.box('stone', x, 0.57, z - 0.10, 0.81, 0.83, 0.47);
    f.box('cream', x, 0.57, z + 0.33, 0.72, 0.76, 0.19);
    f.column('cream', x, 0.58, z + 0.49, 0.32, 4.80);
    f.box('cream', x, 0.58, z + 5.22, 0.83, 0.72, 0.30);
    f.sphere('cream', x, 0.74, z + 5.17, 0.36, 0.22, 0.21);
    for (const du of [-0.24, 0, 0.24]) {
      f.sphere('stone', x + du, 0.925, z + 5.30, 0.079, 0.045, 0.135);
      f.sphere('cream', x + du, 0.951, z + 5.34, 0.052, 0.035, 0.092);
    }
  }
}

function mainDoor(f, u, z) {
  const transom = aperture(u, z + 3.05, 1.84, 0.99, 0.68);
  surround(f, transom, 0.19, 0.26, 'cream', 0.22);
  f.panel('goldShade', opening(transom), 0.235, 0.033);
  f.box('cream', u, 0.36, z + 2.93, 2.62, 0.37, 0.22);
  for (const s of [-1, 1]) {
    f.box('cream', u + s * 1.10, 0.24, z, 0.28, 0.43, 3.04);
    f.box('wood', u + s * 0.46, 0.08, z, 0.90, 0.16, 2.97);
    f.box('glass', u + s * 0.46, 0.173, z + 0.88, 0.65, 0.04, 1.81);
    f.box('gold', u + s * 0.13, 0.202, z + 1.09, 0.039, 0.052, 0.22);
    f.box('stoneDark', u + s * 0.46, 0.177, z + 0.20, 0.61, 0.036, 0.52);
    f.box('wood', u + s * 1.56, 0.055, z + 0.72, 0.63, 0.16, 2.22);
    f.box('glass', u + s * 1.56, 0.149, z + 0.82, 0.48, 0.049, 2.03);
  }
}

function portalGlass(f, a) {
  const { u, z, w, h, rise } = a;
  const spring = z + h - rise;
  const glass = { ...a, z: z + 2.91, h: h - 2.91 };
  glazed(f, glass, { glass: 'slateGlass', frame: 'shadow', bars: 7, lip: 0.035, set: -0.245 });
  for (const i of [1, 4, 6]) arc(f, 'glass', u, spring, w * 0.70, rise * 0.75, w - 0.045, rise - 0.022,
    -0.233, 0, i * Math.PI / 8 + 0.015, (i + 1) * Math.PI / 8 - 0.015, 4);
  for (const [radius, height] of [[0.38, 0.44], [0.68, 0.73]]) {
    arc(f, 'shadow', u, spring, w * radius, rise * height, w * radius + 0.082, rise * height + 0.042, -0.207, 0.024);
  }
  for (let i = 1; i < 8; i++) {
    const angle = i * Math.PI / 8;
    arc(f, 'shadow', u, spring, w * 0.38, rise * 0.44, w - 0.02, rise - 0.01,
      -0.211, 0.033, angle - 0.018, angle + 0.018, 1);
  }
  f.box('shadow', u, -0.21, spring - 0.68, w, 0.06, 0.074);
}

function shield(f, u, z) {
  f.panel('stone', [[-0.42, z + 0.61], [-0.31, z + 0.79], [0.31, z + 0.79], [0.42, z + 0.61],
    [0.31, z + 0.18], [0, z], [-0.31, z + 0.18]], 0.25, 0.16, u);
  f.panel('cream', [[-0.29, z + 0.62], [0.29, z + 0.62], [0.23, z + 0.24], [0, z + 0.09], [-0.23, z + 0.24]],
    0.40, 0.067, u);
  f.box('stone', u, 0.47, z + 0.24, 0.035, 0.029, 0.35);
  f.box('stone', u, 0.47, z + 0.40, 0.45, 0.029, 0.033);
  for (const s of [-1, 1]) {
    f.sphere('cream', u + s * 0.42, 0.40, z + 0.50, 0.13, 0.09, 0.24);
    f.sphere('cream', u + s * 0.33, 0.405, z + 0.16, 0.14, 0.08, 0.12);
  }
  f.box('cream', u, 0.42, z + 0.79, 0.57, 0.14, 0.11);
  for (const du of [-0.21, 0, 0.21]) f.box('cream', u + du, 0.425, z + 0.88, 0.095, 0.11, 0.10);
}

export function entrance(f, top, crest) {
  const { u } = crest;
  const door = aperture(u, 1.53, 4.45, 8.91, 2.52);
  clad(f, top, [door], { crest, ceramic: true });
  surround(f, door, 0.16, 0.45, 'stone', -0.27);
  portalGlass(f, door);
  f.box('shadow', u, -0.29, door.z, door.w, 0.09, 2.94);
  mainDoor(f, u, door.z);
  f.shape('cream', diamond, u, 0.44, door.z + 4.16, [0.16, 1, 0.25]);
  entranceColumns(f, u, door.z);
  voussoirs(f, door, 1.10, 17, 0.135);
  shield(f, u, 10.44);
  const spring = top;
  arc(f, 'mosaic', u, spring, crest.w - 1.28, crest.rise - 0.68, crest.w - 0.44, crest.rise - 0.29, 0.15, 0.17);
  arc(f, 'cream', u, spring, crest.w - 1.39, crest.rise - 0.73, crest.w - 1.16, crest.rise - 0.61, 0.23, 0.16);
  arc(f, 'cream', u, spring, crest.w - 0.45, crest.rise - 0.30, crest.w + 0.13, crest.rise + 0.045, 0.23, 0.22);
  arc(f, 'copperEdge', u, spring, crest.w + 0.12, crest.rise + 0.04, crest.w + 0.30, crest.rise + 0.14, 0.23, 0.235);
  for (let i = 0; i < 17; i++) {
    const a = (i + 0.5) * Math.PI / 17;
    const x = u + (crest.w - 0.86) / 2 * Math.cos(a);
    const z = spring + (crest.rise - 0.48) * Math.sin(a);
    roundel(f, x, z, 0.13, 0.327);
    const b = a + 0.088;
    f.shape('cream', diamond, u + (crest.w - 0.86) / 2 * Math.cos(b), 0.329,
      spring + (crest.rise - 0.48) * Math.sin(b), [0.10, 1, 0.107]);
  }
  for (const s of [-1, 1]) {
    const side = u + s * 3.50;
    niche(f, side, 5.27, 1.47, 0.60, true);
    f.box('stone', side, 0.11, 2.18, 0.80, 0.21, 1.73);
    f.box('cream', side, 0.223, 2.25, 0.67, 0.064, 1.60);
    for (let i = 0; i < 7; i++) f.box('stone', side, 0.26, 2.51 + i * 0.156, 0.46, 0.021, 0.023);
    f.box('stone', u + s * 2.91, 1.58, 0.18, 0.53, 2.65, 0.42);
    f.box('cream', u + s * 2.91, 1.58, 0.58, 0.67, 2.75, 0.12);
    f.box('stone', u + s * 2.91, 2.74, 0.13, 0.70, 0.62, 0.80);
    f.box('cream', u + s * 2.91, 2.74, 0.92, 0.78, 0.66, 0.15);
  }
  for (let i = 0; i < 9; i++) {
    const o = 2.84 - 0.319 * i, h = 0.17 * (i + 1);
    f.box('stone', u, o, 0, 5.13, 0.322, h);
    f.box(i % 3 ? 'stone' : 'cream', u, o + 0.14, h - 0.043, 5.17, 0.07, 0.046);
  }
}
