import * as THREE from '../../vendor/three/three.module.js';
import { insideRing } from '../geom.js?v=9d1bca7c';
import { metresFrom, ringsAround } from '../frame.js?v=9d1bca7c';
import { Parts, band, lathe, outline, spread } from './kit.js?v=9d1bca7c';

// Източната фасада е към Халите, а главният вход е от запад, през двора.
// Мерките са в метри от началото на кадастралния атлас (контур 7).
const ANCHOR = [23.3209221, 42.7002238];
const AXIS = -12.9;
const EAST = 19.17, WEST = -9.38, NORTH = 16.30, SOUTH = -11.45;
const CX = 5.29, CY = 2.43;
const BASE = 1.36, HALL_EAVE = 15.92, CHAPEL_EAVE = 11.32, ENTRY_EAVE = 9.84;
const DOME_FOOT = 15.82, LANTERN_FOOT = 25.53, HEIGHT = 31;

export const view = { bearing: 225, pitch: 59, maxZoom: 18.55 };

const palette = {
  ashlar: '#c5ad93', plaster: '#e9e1d3', narthex: '#e9e1d7', plinth: '#b3a08d', joint: '#89735d',
  trim: '#eee7d9', stone: '#bcaa90', relief: '#dfcfad', field: '#bca581',
  reveal: '#504638', glass: { color: '#414542', roughness: 0.33 },
  iron: '#34312b', wood: '#897461', canopy: { color: '#4d4743', roughness: 0.42 },
  copper: { color: '#414442', roughness: 0.72, metalness: 0.22 },
  zinc: { color: '#707471', roughness: 0.68, metalness: 0.22 },
  tile: '#995b46', redRoof: '#a04d3b', redTrim: '#ad5a44', gold: '#c3a366',
};

const sides = [
  { a: [-0.76, SOUTH], b: [11.53, SOUTH], masonry: 'plaster' },
  { a: [EAST, -3.76], b: [EAST, 8.48], masonry: 'ashlar', blind: true },
  { a: [11.33, NORTH], b: [-0.73, NORTH], masonry: 'ashlar' },
];

const chapels = [
  { x0: WEST, x1: -0.76, y0: -11.10, y1: -3.76, faces: ['south'] },
  { x0: 11.53, x1: 18.93, y0: -11.16, y1: -3.76, faces: ['south', 'east'] },
  { x0: 11.33, x1: 18.86, y0: 8.48, y1: 16.03, faces: ['east', 'north'] },
  { x0: WEST, x1: -0.73, y0: 8.48, y1: 16.08, faces: ['north'] },
];

const rect = (u, z, w, h) => [
  [u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h],
];
const arc = (u, z, rx, rz, start = 0, end = Math.PI, steps = 12) => spread(start, end, steps + 1)
  .map((a) => [u + rx * Math.cos(a), z + rz * Math.sin(a)]);
const arch = (u, z, w, spring, rise = w / 2) => [
  [u - w / 2, z], [u + w / 2, z], ...arc(u, spring, w / 2, rise),
];
const circle = (u, z, r, steps = 20) => Array.from({ length: steps }, (_, i) => {
  const a = i * 2 * Math.PI / steps;
  return [u + r * Math.cos(a), z + r * Math.sin(a)];
});

// На изток и север светлите редове са камък, а на юг и запад са измазани.
// Фугите се филтрират според размера им на екрана и следват местните метри на фасадата.
function masonrySurface(material, pitch, start, ashlar) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const brick = new THREE.Color('#a06652').toArray().map((c) => c.toFixed(5)).join(', ');
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */`
      {
        vec3 p = vSurface;
        float u = p.x + p.y;
        float z = p.z - ${start.toFixed(3)};
        float course = z / ${pitch.toFixed(3)};
        float dz = min(0.44, fwidth(course));
        float brickBand = smoothstep(0.72 - dz, 0.72 + dz, fract(course))
          * (1.0 - smoothstep(1.0 - dz, 1.0, fract(course)) * 0.5);
        float row = (fract(course) - 0.72) / 0.0933333;
        float cell = u / 0.25 + 0.5 * (floor(row) + floor(course));
        float noise = wHash(vec3(floor(cell), floor(row), floor(course)));
        float joint = min(abs(fract(cell + 0.5) - 0.5) * 0.25, abs(fract(row + 0.5) - 0.5) * ${(pitch * 0.0933333).toFixed(4)});
        float mortar = 1.0 - smoothstep(0.004, 0.011 + fwidth(joint), joint);
        vec3 clay = vec3(${brick}) * mix(0.78, 1.22, noise) * mix(0.89, 1.11, wNoise(p * vec3(10., 10., 21.)));
        clay = mix(clay, diffuseColor.rgb * 0.64, mortar * 0.72);
        ${ashlar ? /* glsl */`
          float block = u / 1.22 + 0.53 * floor(course);
          float shift = wHash(vec3(floor(block), floor(course), 3.0));
          float grout = 1.0 - smoothstep(0.004, 0.014 + fwidth(block), abs(fract(block + 0.5) - 0.5));
          diffuseColor.rgb *= mix(0.84, 1.13, shift) * (1.0 - 0.15 * grout);
        ` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, clay, brickBand);
      }
      #include <roughnessmap_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}/synagogue/${pitch}/${ashlar}`;
}

function octagon(x, y, radius) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (2 * i + 1) * Math.PI / 8;
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
  });
}

function moulding(f, z, from = 0, to = f.length, scale = 1) {
  const courses = [[0, 0.10, 0.12], [0.10, 0.07, 0.22], [0.17, 0.15, 0.32],
    [0.32, 0.055, 0.41], [0.375, 0.10, 0.50], [0.475, 0.045, 0.55]];
  for (const [bottom, h, out] of courses) band(f, 'trim', z + bottom * scale, h * scale, out * scale, from, to);
}

// Тъмна мед с фалцове. Редовете вървят по меридианите върху един индексиран меш.
const cupolaProfile = [[0.83, 0], [0.94, 0.11], [1, 0.28], [0.995, 0.41], [0.95, 0.57],
  [0.86, 0.72], [0.72, 0.85], [0.55, 0.94], [0.34, 0.989], [0.013, 1]];
const domeProfile = [[0.973, 0], [0.993, 0.075], [1, 0.19], [0.986, 0.31], [0.953, 0.424],
  [0.891, 0.532], [0.794, 0.629], [0.665, 0.716], [0.505, 0.805], [0.335, 0.896], [0.173, 1]];
const lanternProfile = [[0.96, 0], [1, 0.10], [0.97, 0.25], [0.89, 0.42],
  [0.73, 0.60], [0.54, 0.78], [0.29, 0.93], [0.015, 1]];
const turretProfile = [[0.84, 0], [0.94, 0.16], [1, 0.41], [0.97, 0.67], [0.81, 0.86],
  [0.57, 0.97], [0.018, 1]];

function copperRoof(P, name, x, y, z, radius, height, seams, profile, facet = 0.2) {
  const folds = [0, 0.065, 0.5, 0.935];
  const stride = seams * folds.length;
  const points = [], indices = [];
  const curve = new THREE.SplineCurve(profile.map(([r, h]) => new THREE.Vector2(r, h)));
  const levels = curve.getPoints(profile.length + 2);
  for (const { x: radiusRatio, y: heightRatio } of levels) {
    for (let i = 0; i < seams; i++) {
      for (const turn of folds) {
        const a = (i + turn) * 2 * Math.PI / seams;
        const phase = a % (Math.PI / 4) - Math.PI / 8;
        const plane = Math.cos(Math.PI / 8) / Math.cos(phase);
        const roundness = 1 + (plane - 1) * facet * (1 - 0.65 * heightRatio);
        const fold = turn === 0 ? Math.min(0.038, radius * 0.014) : 0;
        const r = (radius + fold) * radiusRatio * roundness;
        points.push(x + r * Math.cos(a), y + r * Math.sin(a), z + height * heightRatio);
      }
    }
  }
  for (let row = 1; row < levels.length; row++) {
    for (let i = 0; i < stride; i++) {
      const start = (row - 1) * stride, next = (i + 1) % stride;
      indices.push(start + i, start + next, start + next + stride, start + i, start + next + stride, start + i + stride);
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  skin.setIndex(indices);
  skin.computeVertexNormals();
  P.own(name, skin, new THREE.Matrix4());
}

const finial = lathe([[0.10, 0], [0.10, 0.10], [0.066, 0.15], [0.067, 0.24],
  [0.039, 0.27], [0.035, 0.54], [0.047, 0.55], [0.025, 0.66]], 8);

function starGeometry() {
  const directions = Array.from({ length: 6 }, (_, i) => Math.PI / 2 + i * Math.PI / 3);
  const polar = (a, r) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
  const shape = new THREE.Shape(directions.flatMap((a) => [polar(a, 1), polar(a + Math.PI / 6, 1 / Math.sqrt(3))]));
  shape.holes = [new THREE.Path(directions.map((a) => polar(a + Math.PI / 6, 0.47)))];
  for (const a of directions) {
    shape.holes.push(new THREE.Path([polar(a, 0.84), polar(a + 0.276, 0.57), polar(a - 0.276, 0.57)]));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.068, bevelEnabled: false }).rotateX(Math.PI / 2);
}
const star = starGeometry();

function roofStar(P, x, y, z, size = 0.19, height = 0.69) {
  const shaft = height - size;
  P.at('iron', finial, x, y, z, [size * 4.2, size * 4.2, shaft / 0.66]);
  const f = P.wall([x, y + 0.5], [x, y - 0.5]);
  f.shape('gold', star, 0.5, 0, z + shaft, size);
}

const shaft = lathe([[0.95, 0], [1, 0.02], [0.83, 0.034], [0.97, 0.042], [0.67, 0.062],
  [0.60, 0.10], [0.49, 0.84], [0.63, 0.85], [0.79, 0.866], [0.74, 0.882], [0.54, 0.898],
  [0.62, 0.94], [0.96, 0.978], [0.96, 1]], 12);

function archBorder(f, name, u, z, w, spring, rise, width, o = 0, depth = 0.14) {
  f.panel(name, arch(u, z - width, w + 2 * width, spring, rise + width), o, depth, 0,
    [arch(u, z, w, spring, rise)]);
}

function shaftAndCapital(f, u, z, h, r) {
  f.box('stone', u, 0.14, z, r * 2.4, r * 2.15, 0.16);
  f.shape('stone', shaft, u, 0.16, z + 0.16, [r, r, h - 0.31]);
  f.box('trim', u, 0.17, z + h - 0.15, r * 2.25, r * 2.1, 0.15);
}

function triangles(f, u, z, w, h, count, o) {
  for (let i = 0; i < count; i++) {
    const x = u - w / 2 + i * w / count;
    f.panel('relief', [[x, z + h], [x + w / count, z + h], [x + w / (2 * count), z]], o, 0.023);
  }
}

function tallWindow(f, u, z, w, spring, blind, paired) {
  const pane = arch(u, z, w, spring);
  f.panel(blind ? 'trim' : 'glass', pane, -0.375, 0.035);
  archBorder(f, 'stone', u, z, w, spring, w / 2, 0.060, -0.31, 0.041);
  archBorder(f, 'trim', u, z, w, spring, w / 2, 0.15, 0.015, 0.19);
  f.box('stone', u, 0.09, z - 0.14, w + 0.43, 0.59, 0.15);
  const spandrel = z + 2.81;
  f.box('trim', u, -0.065, spandrel, w, 0.30, 1.38);
  f.box('stone', u, 0.09, spandrel - 0.06, w, 0.08, 0.068);
  f.box('trim', u, 0.10, spandrel + 1.37, w, 0.14, 0.085);
  if (paired) {
    triangles(f, u, spandrel + 0.12, w - 0.08, 1.12, 2, 0.092);
  } else {
    f.panel('relief', circle(u, spandrel + 0.67, 0.48), 0.091, 0.033);
    for (const sign of [-1, 1]) {
      const leaf = arc(u + sign * 0.28, spandrel + 0.64, 0.16, 0.48, 0, 2 * Math.PI, 14).slice(0, -1);
      f.panel('trim', leaf, 0.128, 0.032);
    }
  }
  const metal = blind ? 'stone' : 'iron';
  for (const level of [z + 1.14, spandrel + 1.86, spring - 0.99]) {
    f.box(metal, u, -0.32, level, w, 0.037, 0.04);
  }
  f.box(metal, u, -0.323, z, 0.042, 0.037, spring - z - 0.46);
  if (blind) f.panel('glass', arch(u, spring - 0.67, w - 0.06, spring), -0.278, 0.044);
  f.shape('iron', star, u, -0.198, spring - 0.035, w * 0.402);
}

function roundWindow(f, u, z, radius) {
  const hole = circle(u, z, radius);
  f.panel('glass', hole, -0.36, 0.033);
  f.panel('stone', circle(u, z, radius + 0.065), -0.29, 0.046, 0, [hole]);
  f.panel('trim', circle(u, z, radius + 0.19), 0.135, 0.115, 0, [hole]);
  f.shape('iron', star, u, -0.303, z, radius * 0.98);
}

// Десният край на многолистната арка, огледан около средата на полето.
function lobes(u, z, w, h) {
  const p = new THREE.Path().moveTo(0.5, 0);
  p.lineTo(0.5, 0.28);
  p.bezierCurveTo(0.50, 0.37, 0.47, 0.47, 0.436, 0.48);
  p.bezierCurveTo(0.437, 0.59, 0.389, 0.70, 0.337, 0.72);
  p.bezierCurveTo(0.333, 0.81, 0.275, 0.92, 0.188, 0.90);
  p.bezierCurveTo(0.139, 0.95, 0.066, 1, 0, 1);
  const half = p.getPoints(4);
  return [...half, ...half.slice(0, -1).reverse().map(({ x, y }) => new THREE.Vector2(-x, y))]
    .map(({ x, y }) => [u + w * x, z + h * y]);
}

function motifGeometry() {
  const shapes = [];
  const crown = new THREE.Shape().moveTo(-0.45, -0.36);
  crown.quadraticCurveTo(-0.55, 0.18, 0, 0.48).quadraticCurveTo(0.55, 0.18, 0.45, -0.36);
  crown.lineTo(0.33, -0.36).quadraticCurveTo(0.43, 0.11, 0, 0.33).quadraticCurveTo(-0.43, 0.11, -0.33, -0.36);
  shapes.push(crown);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Shape().moveTo(0, -0.40);
    leaf.quadraticCurveTo(s * 0.44, -0.17, s * 0.18, 0.21).quadraticCurveTo(0, 0.10, 0, -0.40);
    shapes.push(leaf);
  }
  return new THREE.ShapeGeometry(shapes, 3).rotateZ(Math.PI).rotateX(-Math.PI / 2);
}
const motif = motifGeometry();

function notchedBase(edge, z, group, w, spring) {
  const bottom = [];
  for (const u of group) {
    bottom.push([u - w / 2, z], ...arc(u, spring, w / 2, w / 2).reverse(), [u + w / 2, z]);
  }
  return [...edge, ...bottom];
}

function patternedPanel(f, u, centre, rounds, spring, w) {
  const z = 8.44;
  const ringHoles = rounds.map(([x, h, r]) => circle(x, h, r));
  const [left, ...edge] = rect(u, z, 10.15, 6.46);
  const surround = notchedBase([...edge, left], z, centre, w, spring);
  f.panel('trim', surround, 0.003, 0.148, 0, ringHoles);
  const rugs = lobes(u, z + 0.26, 8.78, 5.86);
  const carpet = notchedBase(rugs, z + 0.26, centre, w + 0.47, spring);
  const frames = rounds.map(([x, h, r]) => circle(x, h, r + 0.196));
  f.panel('field', carpet, 0.152, 0.065, 0, frames);
  f.panel('stone', lobes(u, z + 0.19, 9.01, 6.02), 0.157, 0.034, 0, [rugs]);

  for (let row = 0; row < 17; row++) {
    const y = z + 0.52 + row * 0.326;
    for (let col = -10; col <= 10; col++) {
      const x = u + (col + 0.5 * (row % 2)) * 0.405;
      const corners = rect(x, y - 0.143, 0.35, 0.286);
      if (corners.every(([a, b]) => insideRing(a, b, carpet))
          && rounds.every(([a, b, r]) => Math.hypot(a - x, b - y) > r + 0.395)) {
        f.shape('relief', motif, x, 0.246, y, [0.366, 0.278, 0.29]);
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4 - i; j++) {
        const x = u + sign * (4.72 - i * 0.234), y = 14.53 - j * 0.239;
        if (!insideRing(x, y, rugs)) f.shape('relief', motif, x, 0.205, y, [0.224, 0.36, 0.234]);
      }
    }
  }
  for (const [x, h, r] of rounds) roundWindow(f, x, h, r);
  for (let i = 0; i < 3; i++) {
    const x = u + (i - 1) * 3.33;
    f.panel('relief', [[x - 1.47, 7.98], [x - 1.21, 7.84], [x + 1.21, 7.84], [x + 1.47, 7.98],
      [x + 1.21, 8.14], [x - 1.21, 8.14]], 0.133, 0.039);
  }
}

function blindArch(f, u, z, w, h, o = 0) {
  const opening = arch(u, z, w, z + h - w * 0.31, w * 0.31);
  f.panel('relief', opening, o + 0.025, 0.022);
  archBorder(f, 'trim', u, z, w, z + h - w * 0.31, w * 0.31, 0.078, o + 0.032, 0.092);
}

function cornerTurret(P, f, u) {
  const [x, y] = f.point(u, -0.87);
  const w = 1.96, z = HALL_EAVE;
  P.box('trim', x, y, z, w, w, 2.91);
  const ring = [[x - w / 2, y - w / 2], [x + w / 2, y - w / 2],
    [x + w / 2, y + w / 2], [x - w / 2, y + w / 2]];
  for (const face of outline(P, [...ring, ring[0]])) {
    for (const c of [0.55, 1.41]) {
      blindArch(face, c, z + 0.26, 0.54, 1.83);
      face.box('trim', c, 0.097, z + 1.77, 0.69, 0.215, 0.13);
    }
    moulding(face, z + 2.61, 0, face.length, 0.51);
  }
  P.box('zinc', x, y, z + 2.895, 2.43, 2.43, 0.075);
  copperRoof(P, 'copper', x, y, z + 2.97, 1.41, 1.34, 24, turretProfile, 0.90);
  for (const face of outline(P, [...ring, ring[0]])) {
    for (const c of [0.27, 0.74, 1.22, 1.69]) {
      face.panel('zinc', [[c - 0.094, z + 2.99], [c + 0.094, z + 2.99], [c + 0.073, z + 3.15],
        [c, z + 3.24], [c - 0.073, z + 3.15]], 0.25, 0.047);
    }
  }
  roofStar(P, x, y, z + 4.31);
}

function parapet(P, f) {
  const z = HALL_EAVE, u = f.length / 2;
  band(f, 'trim', z, 1.50, 0.08, 1.50, f.length - 1.50);
  f.box('trim', u, -0.14, z, f.length - 3.0, 0.40, 1.50);
  f.box('trim', u, 0.015, z + 1.49, f.length - 3.01, 0.53, 0.12);
  for (const off of [-3.61, -2.72, -1.83, 1.83, 2.72, 3.61]) {
    const x = u + off;
    f.panel('relief', [[x - 0.35, z + 0.21], [x + 0.35, z + 0.21], [x + 0.35, z + 1.08],
      [x, z + 1.34], [x - 0.35, z + 1.08]], 0.081, 0.030);
    f.box('trim', x + 0.44, 0.082, z + 0.06, 0.13, 0.22, 1.55);
  }
  const crest = [[u - 1.19, z], [u + 1.19, z], [u + 1.19, z + 2.09], [u + 0.96, z + 2.46],
    [u + 0.40, z + 2.68], [u + 0.17, z + 2.95], [u, z + 3.34], [u - 0.17, z + 2.95],
    [u - 0.40, z + 2.68], [u - 0.96, z + 2.46], [u - 1.19, z + 2.09]];
  f.panel('trim', crest, -0.30, 0.52);
  for (const x of [u - 0.56, u + 0.56]) blindArch(f, x, z + 0.21, 0.73, 2.07, 0.22);
  for (const x of [u - 1.02, u, u + 1.02]) shaftAndCapital(f, x, z + 0.10, 1.91, 0.10);
  f.shape('relief', star, u, 0.263, z + 2.46, 0.19);
  cornerTurret(P, f, 0.86);
  cornerTurret(P, f, f.length - 0.86);
}

function hallFacade(P, { a, b, masonry, blind = false }) {
  const f = P.wall(a, b), u = f.length / 2;
  const z = BASE + 0.16, w = 1.25, spring = 9.52;
  const centre = [u - 1.60, u, u + 1.60];
  const rounds = [[u - 0.80, 11.16, 0.58], [u + 0.80, 11.16, 0.58], [u, 12.53, 0.62]];
  const openings = [...centre.map((x) => arch(x, z, w, spring)), ...rounds.map(([x, h, r]) => circle(x, h, r))];
  f.panel(masonry, rect(u, BASE, f.length, HALL_EAVE - BASE), -0.43, 0.43, 0, openings);
  for (const x of centre) tallWindow(f, x, z, w, spring, blind, false);
  patternedPanel(f, u, centre, rounds, spring, w);
  for (const x of [u - 0.80, u + 0.80]) shaftAndCapital(f, x, z - 0.10, spring - z - 0.16, 0.21);
  for (const x of [0.61, f.length - 0.61]) {
    f.box(masonry, x, 0.04, BASE, 1.12, 0.33, 11.13);
    f.box('trim', x, 0.13, 12.31, 1.24, 0.46, 3.28);
    for (let i = 0; i < 4; i++) f.box('stone', x, 0.20, 12.27 - i * 0.13, 1.30, 0.45 - i * 0.06, 0.105);
    f.box('trim', x, 0.29, 14.43, 1.48, 0.5, 0.50);
    for (const off of [-0.46, 0, 0.46]) {
      f.panel('relief', circle(x + off, 14.76, 0.12, 12), 0.545, 0.025);
      f.arch('stone', x + off, 14.03, 0.14, 0.27, 0.38, 0.054);
    }
  }
  band(f, 'trim', HALL_EAVE - 0.96, 0.48, 0.25);
  moulding(f, HALL_EAVE - 0.52);
  parapet(P, f);
}

function drain(P, f, u, z, h) {
  const [x, y] = f.point(u, 0.13);
  P.column('zinc', x, y, z, 0.044, h);
  for (const k of [0.03, 0.28, 0.58, 0.86]) P.column('iron', x, y, z + h * k, 0.054, 0.044);
}

function chapelGable(f, u) {
  const z = CHAPEL_EAVE - 0.1;
  const pediment = [[u - 2.12, z], [u + 2.12, z], [u + 2.12, z + 1.08], [u, z + 1.91], [u - 2.12, z + 1.08]];
  f.panel('trim', pediment, -0.25, 0.58);
  f.panel('stone', [[u - 1.96, z + 0.10], [u + 1.96, z + 0.10], [u + 1.96, z + 0.96],
    [u, z + 1.72], [u - 1.96, z + 0.96]], 0.331, 0.047);
  f.panel('trim', [[u - 1.85, z + 0.14], [u + 1.85, z + 0.14], [u + 1.85, z + 0.91],
    [u, z + 1.60], [u - 1.85, z + 0.91]], 0.378, 0.035);
  f.panel('relief', lobes(u, z + 0.18, 3.04, 1.01), 0.412, 0.033);
}

function chapel(P, { x0, x1, y0, y1, faces }) {
  const walls = {
    south: { a: [x0, y0], b: [x1, y0], material: 'plaster' },
    east: { a: [x1, y0], b: [x1, y1], material: 'ashlar' },
    north: { a: [x1, y1], b: [x0, y1], material: 'ashlar' },
    west: { a: [x0, y1], b: [x0, y0], material: 'plaster' },
  };
  for (const [name, { a, b, material }] of Object.entries(walls)) {
    const f = P.wall(a, b), u = f.length / 2;
    const z = BASE + 0.15, w = 1.34, spring = 8.94;
    if (faces.includes(name)) {
      const pair = [u - 0.77, u + 0.77];
      f.panel(material, rect(u, BASE, f.length, CHAPEL_EAVE - BASE), -0.37, 0.37, 0,
        pair.map((x) => arch(x, z, w, spring)));
      for (const x of pair) tallWindow(f, x, z, w, spring, false, true);
      shaftAndCapital(f, u, z, spring - z - 0.06, 0.21);
      for (const s of [-1, 1]) {
        f.box('stone', u + s * 1.54, 0.042, z, 0.19, 0.40, spring - z - 0.03);
        f.box('trim', u + s * 1.55, 0.126, spring - 0.15, 0.39, 0.45, 0.42);
      }
      chapelGable(f, u);
      drain(P, f, 0.23, BASE - 0.20, CHAPEL_EAVE - BASE + 0.07);
    } else {
      band(f, material, BASE, CHAPEL_EAVE - BASE, 0.012);
    }
    moulding(f, CHAPEL_EAVE - 0.42, 0, f.length, 0.78);
  }
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  P.hip('zinc', x, y, CHAPEL_EAVE, x1 - x0 + 0.38, y1 - y0 + 0.38, 1.16, 5.8, 5.8);
  copperRoof(P, 'copper', x, y, CHAPEL_EAVE + 1.12, 2.99, 3.60, 32, cupolaProfile);
  roofStar(P, x, y, CHAPEL_EAVE + 4.72);
}

function domeLantern(P) {
  const z = LANTERN_FOOT, rim = octagon(CX, CY, 2.13);
  P.prism('trim', [octagon(CX, CY, 2.15)], z - 0.12, 0.29);
  for (const f of outline(P, [...rim, rim[0]])) {
    const u = f.length / 2, w = 0.98;
    const pane = arch(u, z + 0.20, w, z + 1.23);
    f.panel('trim', rect(u, z, f.length, 2.17), -0.19, 0.19, 0, [pane]);
    f.panel('glass', pane, -0.205, 0.035);
    archBorder(f, 'trim', u, z + 0.20, w, z + 1.23, w / 2, 0.16, 0.017, 0.14);
    f.box('iron', u, -0.135, z + 0.20, 0.044, 0.045, 1.49);
    f.box('stone', u, -0.13, z + 1.16, w, 0.04, 0.048);
    f.column('trim', 0.095, 0.035, z + 0.16, 0.087, 1.34);
  }
  P.prism('trim', [octagon(CX, CY, 2.21)], z + 1.97, 0.21);
  copperRoof(P, 'copper', CX, CY, z + 2.13, 2.13, 2.15, 24, lanternProfile, 0.75);
  roofStar(P, CX, CY, 29.81, 0.24, HEIGHT - 29.81);
}

function mainRoof(P) {
  const rim = octagon(CX, CY, 11.25);
  P.prism('trim', [octagon(CX, CY, 11.38)], DOME_FOOT - 0.85, 0.24);
  for (const f of outline(P, [...rim, rim[0]])) {
    band(f, 'trim', DOME_FOOT - 0.69, 0.66, 0.20);
    if (f.n[0] < -0.50) {
      for (const u of spread(0.66, f.length - 0.66, 8)) f.arch('reveal', u, DOME_FOOT - 0.67, 0.38, 0.56, 0.202, 0.026);
    }
    band(f, 'trim', DOME_FOOT - 0.10, 0.12, 0.33);
    band(f, 'zinc', DOME_FOOT + 0.02, 0.07, 0.35);
  }
  P.prism('copper', [octagon(CX, CY, 11.21)], DOME_FOOT + 0.08, 0.04);
  copperRoof(P, 'copper', CX, CY, DOME_FOOT + 0.05, 11.22, LANTERN_FOOT - DOME_FOOT + 0.07, 76, domeProfile, 0.54);
  domeLantern(P);
}

function crossRoof(P) {
  // Скосените стени свързват четирите рамена зад фасадните пана.
  const ring = [[WEST + 0.43, -3.60], [-0.68, SOUTH + 0.57], [11.50, SOUTH + 0.57],
    [EAST - 0.57, -3.68], [EAST - 0.57, 8.39], [11.26, NORTH - 0.57],
    [-0.70, NORTH - 0.57], [WEST + 0.43, 8.39]];
  const deck = DOME_FOOT - 0.59;
  P.prism('plaster', [ring], 10.04, deck - 10.04);
  P.prism('zinc', [ring], deck, 0.07);
  for (const f of outline(P, [...ring, ring[0]])) {
    if (Math.abs(f.n[0]) > 0.26 && Math.abs(f.n[1]) > 0.26) moulding(f, deck - 0.38, 0, f.length, 0.72);
  }
}

function paintHall(P) {
  const base = [[WEST, chapels[0].y0], [sides[0].a[0], chapels[0].y0], sides[0].a, sides[0].b,
    [chapels[1].x0, chapels[1].y0], [chapels[1].x1, chapels[1].y0], [chapels[1].x1, chapels[1].y1],
    sides[1].a, sides[1].b, [chapels[2].x1, chapels[2].y0], [chapels[2].x1, chapels[2].y1],
    [chapels[2].x0, chapels[2].y1], sides[2].a, sides[2].b, [chapels[3].x1, chapels[3].y1],
    [WEST, chapels[3].y1]];
  P.prism('plinth', [base], 0, BASE);
  for (const f of outline(P, [...base, base[0]], 0.8)) {
    band(f, 'plinth', 0.045, 0.26, 0.12);
    band(f, 'joint', 0.64, 0.025, 0.018);
    band(f, 'stone', BASE - 0.16, 0.16, 0.15);
    band(f, 'plinth', BASE - 0.22, 0.07, 0.20);
    for (const u of spread(0.61, f.length - 0.61, Math.max(1, Math.round(f.length / 1.5)))) {
      f.box('joint', u, 0.010, 0.31, 0.022, 0.029, 0.88);
    }
  }
  crossRoof(P);
  for (const side of sides) hallFacade(P, side);
  for (const corner of chapels) chapel(P, corner);
  mainRoof(P);
}

function sash(f, u, z, w, h, pointed) {
  const spring = z + h - 0.32;
  const opening = pointed ? [[u - w / 2, z], [u + w / 2, z], [u + w / 2, spring],
    [u, z + h], [u - w / 2, spring]] : rect(u, z, w, h);
  f.panel('reveal', opening, -0.25, 0.025);
  f.panel('glass', pointed ? arch(u, z, w - 0.12, spring, 0.22) : rect(u, z, w - 0.11, h - 0.09), -0.206, 0.043);
  f.box('stone', u, 0.025, z - 0.084, w + 0.15, 0.37, 0.114);
  for (const sign of [-1, 1]) f.box('wood', u + sign * (w / 2 - 0.045), -0.139, z, 0.074, 0.16, h - 0.26);
  f.box('wood', u, -0.108, z, 0.070, 0.14, h - 0.33);
  f.box('wood', u, -0.11, spring, w - 0.05, 0.145, 0.062);
  if (!pointed) {
    f.box('wood', u, -0.109, z + h, w, 0.14, 0.068);
    f.box('wood', u, -0.112, z + h - 0.62, w - 0.05, 0.15, 0.057);
    for (const x of [u - w / 4, u + w / 4]) f.box('wood', x, -0.109, z + h - 0.62, 0.045, 0.11, 0.54);
    f.box('trim', u, 0.055, z - 0.55, w + 0.23, 0.14, 0.36);
    triangles(f, u, z + h + 0.25, w, 0.25, 4, 0.039);
  }
  return opening;
}

function entryWall(f, upper, lower, entrance = null) {
  const panes = [];
  for (const u of upper) panes.push(sash(f, u, 5.18, 1.04, 2.55, false));
  for (const u of lower) panes.push(sash(f, u, 1.06, 1.02, 2.54, true));
  if (entrance) panes.push(entrance);
  f.panel('narthex', rect(f.length / 2, 0.25, f.length, ENTRY_EAVE - 0.25), -0.26, 0.26, 0, panes);
  band(f, 'plinth', 0, 0.25, 0.095);
  band(f, 'trim', 4.47, 0.11, 0.069);
  band(f, 'trim', 4.60, 0.13, 0.115);
  band(f, 'trim', 8.82, 0.52, 0.085);
  moulding(f, ENTRY_EAVE - 0.52);
}

function entranceCanopy(P, f, u) {
  const z = 4.20, span = 5.43, depth = 2.42;
  const curve = arc(u, z, span / 2, 0.47, 0, Math.PI, 14);
  f.panel('canopy', [...curve, ...[...curve].reverse().map(([x, h]) => [x, h - 0.048])], 0.06, depth);
  for (const o of [0.10, 0.93, 1.72, depth + 0.065]) {
    f.panel('iron', [...curve, ...[...curve].reverse().map(([x, h]) => [x, h - 0.077])], o - 0.025, 0.071);
  }
  for (const x of spread(u - 2.17, u + 2.17, 5)) {
    f.box('iron', x, depth / 2 + 0.055, z + 0.47 * Math.sqrt(1 - ((x - u) / (span / 2)) ** 2) - 0.082,
      0.047, depth + 0.10, 0.064);
  }
  for (const s of [-1, 1]) {
    const x = u + s * 2.18;
    f.box('iron', x, 0.025, 2.25, 0.15, 0.13, 1.88);
    const rail = (o, h) => [...f.point(x, o), h];
    P.rod('iron', rail(0.08, 2.80), rail(2.27, 4.40), 0.041);
    const scroll = arc(0.58, 3.71, 0.49, 0.41, -0.43, 1.52 * Math.PI, 10);
    for (let i = 1; i < scroll.length; i++) P.rod('iron', rail(...scroll[i - 1]), rail(...scroll[i]), 0.025);
    f.sphere('trim', x, 0.23, 3.22, 0.16, 0.14, 0.16);
  }
}

function mainEntrance(P, f) {
  const u = f.length / 2, w = 3.40, z = 0.30;
  const portal = arch(u, z, w, 3.51, 0.39);
  entryWall(f, [u - 0.78, u + 0.78], [], portal);
  archBorder(f, 'trim', u, z, w, 3.51, 0.39, 0.18, 0.075, 0.19);
  f.panel('reveal', portal, -0.293, 0.036);
  f.panel('wood', arch(u, z + 0.045, w - 0.18, 3.46, 0.33), -0.248, 0.074);
  for (const x of spread(u - 1.19, u + 1.19, 4)) {
    f.arch('glass', x, 1.07, 0.60, 1.69, -0.172, 0.027);
    f.box('iron', x, -0.137, 1.09, 0.029, 0.033, 1.38);
    f.box('wood', x, -0.102, 0.41, 0.59, 0.038, 0.52);
    f.box('wood', x + 0.375, -0.11, 0.35, 0.056, 0.09, 2.46);
  }
  for (const s of [-1, 1]) {
    const x = u + s * 0.43;
    f.panel('glass', circle(x, 3.22, 0.255), -0.168, 0.034);
    f.shape('iron', star, x, -0.103, 3.22, 0.234);
    for (const k of [1.01, 1.25, 1.49]) f.arch('glass', u + s * k, 2.91, 0.17, 0.47, -0.162, 0.036);
  }
  f.box('stone', u, 0.48, 0, 4.48, 2.64, 0.135);
  f.box('plinth', u, 0.31, 0.135, 4.21, 1.86, 0.145);
  entranceCanopy(P, f, u);

  const zTop = ENTRY_EAVE - 0.03;
  f.panel('trim', lobes(u, zTop, 4.65, 1.60), -0.46, 0.58);
  f.panel('relief', lobes(u, zTop + 0.17, 3.99, 1.21), 0.122, 0.052);
  f.panel('trim', lobes(u, zTop + 1.34, 1.49, 1.02), -0.38, 0.47);
  for (const x of [u - 0.34, u + 0.34]) blindArch(f, x, zTop + 1.36, 0.45, 0.68, 0.09);
}

function entranceRoof(P) {
  P.hip('tile', -13.91, 2.46, ENTRY_EAVE + 0.008, 10.57, 28.06, 1.96, 3.22, 20.60);
  const radius = 2.46, x = -17.37, z = 10.33;
  const drum = circle(x, CY, radius, 24);
  P.prism('redRoof', [drum], z, 1.35);
  for (const f of outline(P, [...drum, drum[0]])) {
    band(f, 'redTrim', z + 0.20, 0.086, 0.071);
    band(f, 'redTrim', z + 1.12, 0.10, 0.083);
    f.shape('redTrim', motif, f.length / 2, 0.076, z + 0.68, [0.64, 0.40, 0.79]);
  }
  copperRoof(P, 'redRoof', x, CY, z + 1.25, radius + 0.093, 2.04, 28, cupolaProfile);
  roofStar(P, x, CY, z + 3.29);
  for (const y of [CY - 5.36, CY + 5.36]) {
    const f = P.wall([-18.80, y + 0.66], [-18.80, y - 0.66]);
    f.arch('redRoof', 0.66, ENTRY_EAVE, 1.32, 0.77, -0.67, 0.72);
    f.arch('glass', 0.66, ENTRY_EAVE + 0.07, 0.96, 0.58, 0.052, 0.023);
  }
}

const wire = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2);
const up = new THREE.Vector3(0, 0, 1);

function cageBar(P, a, b, radius) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start), length = direction.length();
  const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.divideScalar(length));
  P.add('iron', wire, new THREE.Matrix4().compose(start.lerp(end, 0.5), rotation, new THREE.Vector3(radius, radius, length)));
}

function chimney(P, x, y) {
  const z = 15.18, w = 1.25;
  const ring = [[x - w / 2, y - w / 2], [x + w / 2, y - w / 2],
    [x + w / 2, y + w / 2], [x - w / 2, y + w / 2]];
  P.box('narthex', x, y, z, w, w, 6.76);
  for (const f of outline(P, [...ring, ring[0]])) {
    band(f, 'trim', z, 1.08, 0.16);
    f.panel('relief', circle(f.length / 2, z + 0.58, 0.34), 0.161, 0.035);
    moulding(f, z + 1.12, 0, f.length, 0.42);
    for (const u of [0.28, 0.625, 0.97]) blindArch(f, u, z + 5.76, 0.24, 0.63);
    moulding(f, z + 6.24, -0.10, f.length + 0.10, 0.63);
  }
  P.hip('zinc', x, y, z + 6.59, 1.88, 1.88, 0.44, 1.06, 1.06);
  P.box('trim', x, y, z + 6.98, 1.06, 1.06, 0.52);

  // Решетъчните шапки на двата комина имат извити стени и четирискатна козирка.
  const cage = [[0.45, 0], [0.58, 0.22], [0.62, 0.48], [0.50, 0.75], [0.29, 0.96]];
  const point = (side, u, [r, h]) => {
    const a = side * Math.PI / 2;
    return [x + r * (Math.cos(a) - u * Math.sin(a)), y + r * (Math.sin(a) + u * Math.cos(a)), z + 7.50 + h];
  };
  for (let s = 0; s < 4; s++) {
    for (const level of cage) cageBar(P, point(s, -1, level), point(s, 1, level), 0.018);
    for (let i = 1; i < cage.length; i++) {
      for (let j = 0; j < 5; j++) {
        const u = j * 0.4 - 1;
        cageBar(P, point(s, u, cage[i - 1]), point(s, u + 0.4, cage[i]), 0.012);
        cageBar(P, point(s, u + 0.4, cage[i - 1]), point(s, u, cage[i]), 0.012);
      }
    }
  }
  P.hip('zinc', x, y, z + 8.45, 0.82, 0.82, 0.24, 0.06, 0.06);
  P.at('iron', finial, x, y, z + 8.67, 0.72);
}

function paintEntrance(P) {
  const west = -19.86, y0 = 0.04, y1 = 4.92;
  const start = [-18.67, -11.36], end = [-18.70, 16.30];
  const steps = [start, [-18.67, -8.60], [-19.16, -8.60], [-19.19, y0], [west, y0],
    [west, y1], [-19.19, y1], [-19.19, 13.50], [-18.70, 13.50], end];
  const front = [...steps].reverse();
  for (let i = 1; i < front.length; i++) {
    const f = P.wall(front[i - 1], front[i]);
    if (front[i - 1][0] === west && front[i][0] === west) { mainEntrance(P, f); continue; }
    if (f.length < 1) { entryWall(f, [], []); continue; }
    const windows = f.length > 5 ? [1.49, 3.45, f.length - 3.45, f.length - 1.49] : [f.length / 2];
    entryWall(f, windows, windows);
  }
  for (const [a, b] of [[end, [WEST, end[1]]], [[WEST, start[1]], start]]) {
    const f = P.wall(b, a);
    entryWall(f, [1.92, f.length - 1.94], [1.92, f.length - 1.94]);
    drain(P, f, 0.23, 0.23, ENTRY_EAVE - 0.25);
  }
  P.prism('plinth', [[...steps, [WEST, end[1]], [WEST, start[1]]]], 0, 0.25);
  const back = P.wall([WEST - 0.08, 9.18], [WEST - 0.08, -4.27]);
  const u = back.length / 2;
  back.panel('plaster', arch(u, ENTRY_EAVE, back.length, 14.43, 1.77), -0.56, 0.56);
  archBorder(back, 'trim', u, 11.40, 12.25, 14.29, 1.63, 0.24, 0.012, 0.18);
  band(back, 'trim', 15.94, 0.21, 0.25, 1.13, back.length - 1.13);
  entranceRoof(P);
  for (const y of [CY - 6.54, CY + 6.54]) chimney(P, -8.04, y);
}

const projectLocal = metresFrom(ANCHOR);

export function build(footprint, project = projectLocal) {
  const P = new Parts(palette);
  masonrySurface(P.materials.ashlar, 0.948, BASE - 0.19, true);
  masonrySurface(P.materials.plaster, 0.948, BASE - 0.19, false);
  masonrySurface(P.materials.narthex, 1.21, 0.65, false);
  if (footprint.rings?.length) P.prism('plinth', ringsAround(footprint.rings, ANCHOR, projectLocal, AXIS), 0, 0.24);
  paintHall(P);
  paintEntrance(P);

  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const [ox, oy] = project(footprint.at), [x, y] = project(ANCHOR);
  body.position.set(x - ox, y - oy, 0);
  const model = new THREE.Group().add(body);
  model.userData.height = HEIGHT;
  return model;
}
