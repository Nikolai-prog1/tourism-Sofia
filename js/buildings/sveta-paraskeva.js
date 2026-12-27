import * as THREE from '../../vendor/three/three.module.js';
import { metresFrom, ringsAround } from '../frame.js?v=87f05883';
import { Parts, band, lathe, spread } from './kit.js?v=87f05883';

// Контур 27. Оста върви от западния портик към средната апсида.
// Мерките са от плана и разреза на Антон Торньов и от снимки на построения храм.
const ANCHOR = [23.3287979, 42.7012328];
const AXIS = 8.4;
const CENTRE = [2.91, -0.37];
const HEIGHT = 29.6;
const DOME_TOP = HEIGHT - 2.15;
const TAU = 2 * Math.PI;
const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2;
const grilleRing = new THREE.TorusGeometry(1, 0.055, 3, 10).rotateX(Math.PI / 2);

export const view = { bearing: 76, pitch: 58, maxZoom: 18.5 };

const palette = {
  brick: { color: '#8c6e51', roughness: 0.91, envMapIntensity: 0.14 },
  header: { color: '#8b6a4e', roughness: 0.90, envMapIntensity: 0.14 },
  soldier: '#a38261', stone: '#ae9171', granite: '#8b887c', plinth: '#817465',
  trim: '#695647', shade: '#5b4840', soffit: '#9e896f',
  recess: '#332e2b', glass: { color: '#363a35', roughness: 0.67, envMapIntensity: 0.23 },
  iron: '#49473d', wood: '#754d34', carving: '#9a6e48',
  zinc: { color: '#747875', metalness: 0.25, roughness: 0.62, envMapIntensity: 0.56 },
  crown: { color: '#6a756e', metalness: 0.26, roughness: 0.59, envMapIntensity: 0.53 },
  patina: { color: '#658575', metalness: 0.24, roughness: 0.64, envMapIntensity: 0.55 },
  seam: { color: '#474841', metalness: 0.24, roughness: 0.66, envMapIntensity: 0.52 },
  cross: { color: '#56695a', metalness: 0.28, roughness: 0.65 },
};

function finishMaterials({ brick, header, zinc, crown, patina }) {
  const modify = (material, name, code) => {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        `${code}\n#include <roughnessmap_fragment>`);
    };
    material.customProgramCacheKey = () => `${key}/paraskeva/${name}`;
  };
  // Редовете са в метри по лицето на зида. При отдалечаване фугата и релефът се усредняват.
  const masonry = (upright) => /* glsl */`
    {
      vec3 p = vSurface;
      vec3 face = cross(dFdx(p), dFdy(p));
      float vertical = length(face.xy) / max(length(face), 1e-8);
      vec2 tangent = vec2(face.y, -face.x) / max(length(face.xy), 1e-8);
      float u = dot(p.xy, tangent);
      vec2 grid = vec2(u, p.z) / ${upright ? 'vec2(0.084, 0.31)' : 'vec2(0.245, 0.087)'};
      vec2 pixel = fwidth(grid);
      float detail = (1.0 - smoothstep(0.23, 0.92, max(pixel.x, pixel.y))) * smoothstep(0.15, 0.84, vertical);
      grid.y += 0.031 * (wNoise(vec3(u * 1.8, p.z * 0.77, 0.4)) - 0.5);
      grid.x += ${upright ? '0.0' : '0.50'} * floor(grid.y);
      vec2 id = floor(grid);
      vec2 cell = fract(grid);
      vec2 distanceToJoint = min(cell, 1.0 - cell);
      vec2 edge = max(vec2(0.006), pixel * 0.49);
      vec2 jointWidth = ${upright ? 'vec2(0.055, 0.015)' : 'vec2(0.017, 0.047)'};
      vec2 joint = 1.0 - smoothstep(jointWidth - edge, jointWidth + edge, distanceToJoint);
      float brickColour = wHash(vec3(id, 3.8));
      float firing = wHash(vec3(id, 8.3));
      vec3 fired = mix(vec3(0.82, 0.74, 0.65), vec3(1.16, 1.17, 1.22), brickColour);
      fired *= mix(vec3(1.055, 0.95, 0.91), vec3(0.965, 1.035, 1.065), firing);
      float firedGrain = wNoise(p * vec3(17.0, 17.0, 26.0));
      fired *= mix(0.91, 1.08, firedGrain);
      float bevel = smoothstep(0.04, 0.095, cell.y) * (1.0 - smoothstep(0.10, 0.17, cell.y));
      vec3 base = diffuseColor.rgb;
      vec3 clay = base * fired * (1.0 - 0.20 * bevel);
      vec3 mortar = base * vec3(0.78, 0.83, 0.84);
      diffuseColor.rgb = mix(base, mix(clay, mortar, max(joint.x, joint.y) * 0.83), detail);
      float damp = wNoise(p * vec3(0.38, 0.38, 0.22));
      float run = wNoise(p * vec3(2.2, 2.2, 0.25)) * damp;
      diffuseColor.rgb *= mix(1.10, 0.77, smoothstep(0.16, 0.63, damp * 0.7 + run * 0.3));
    }`;
  modify(brick, 'brick', masonry(false));
  modify(header, 'header', masonry(true));
  const sheetWeather = (central, copper) => /* glsl */`
    {
      vec3 p = vSurface;
      vec2 axis = p.xy - vec2(${CENTRE.join(', ')});
      float a = atan(axis.y, axis.x);
      float along = length(axis);
      float panel = floor(fract((a + 0.19634954) / 6.2831853) * 64.0 + 0.5);
      float sheetTint = ${central ? 'wHash(vec3(mod(panel, 64.0), 9.2, 4.6))' : 'wNoise(p * vec3(0.9, 0.9, 0.64))'};
      float runoff = ${central ? 'wNoise(vec3(cos(a) * 40.0, sin(a) * 40.0, along * 0.37))' : 'wNoise(p * vec3(2.7, 2.7, 0.47))'};
      float age = wNoise(p * vec3(0.41, 0.41, 0.52));
      float scale = 1.0 - smoothstep(0.17, 0.87, length(fwidth(p)));
      float streak = smoothstep(0.28, 0.70, runoff * (0.50 + age * 0.50));
      vec3 oxidation = ${copper ? 'vec3(0.67, 0.79, 0.76)' : 'vec3(0.79, 0.68, 0.57)'};
      diffuseColor.rgb *= mix(vec3(1.0 + (sheetTint - 0.5) * 0.28 * scale), oxidation, streak * 0.73);
      diffuseColor.rgb *= mix(0.89, 1.10, age);
    }`;
  modify(zinc, 'zinc', sheetWeather(false, false));
  modify(crown, 'crown', sheetWeather(true, false));
  modify(patina, 'patina', sheetWeather(false, true));
}

const point = ([x, y], r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];
const rect = (u, z, w, h) => [[u - w / 2, z], [u + w / 2, z], [u + w / 2, z + h], [u - w / 2, z + h]];
const arc = (u, z, rx, rz, count = 13) => spread(0, Math.PI, count)
  .map((a) => [u + rx * Math.cos(a), z + rz * Math.sin(a)]);
const arch = (u, z, w, h, rise = w / 2) => [
  [u - w / 2, z], [u + w / 2, z], ...arc(u, z + h - rise, w / 2, rise),
];
const circle = (u, z, rx, rz = rx, lobes = 0) => spread(0, TAU, lobes ? 25 : 21).slice(0, -1).map((a) => {
  const r = lobes ? 0.83 + 0.17 * Math.cos(lobes * a) : 1;
  return [u + rx * r * Math.cos(a), z + rz * r * Math.sin(a)];
});

function shell(P, name, columns, rows, vertex, closed = false, reverse = false) {
  const width = columns + Number(!closed);
  const positions = [], indices = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < width; i++) positions.push(...vertex(i, j));
  }
  for (let j = 1; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = (j - 1) * width + i;
      const b = (j - 1) * width + (i + 1) % width;
      const c = b + width, d = a + width;
      indices.push(...(reverse ? [a, d, b, b, d, c] : [a, b, d, b, c, d]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  P.own(name, g, new THREE.Matrix4());
}

const roofProfile = (points) => new THREE.SplineCurve(points.map(([r, z]) => new THREE.Vector2(r, z)));
const profiles = {
  crown: roofProfile([[1, 0], [1.001, 0.09], [0.975, 0.27], [0.905, 0.49],
    [0.78, 0.69], [0.581, 0.854], [0.345, 0.963], [0.10, 1]]),
  chapel: roofProfile([[1, 0], [0.995, 0.12], [0.947, 0.32], [0.856, 0.54],
    [0.725, 0.726], [0.537, 0.866], [0.30, 0.967], [0.009, 1]]),
  east: roofProfile([[1, 0], [1.002, 0.125], [0.96, 0.34], [0.887, 0.56],
    [0.75, 0.746], [0.544, 0.896], [0.30, 0.975], [0.009, 1]]),
  apron: roofProfile([[1, 0], [0.985, 0.17], [0.960, 0.43], [0.912, 0.70],
    [0.850, 0.90], [0.774, 1]]),
};

// Вълната тръгва от дървения корниз под метала. Фалцовете и напречните сгъвки са част от ламарината.
function metalDome(P, { centre, facing = E, half = false, radius, base, rise, bays = 0,
  wave = 0, seams, polygonal = false, cover = 'zinc', profile = profiles.chapel }) {
  const sweep = half ? Math.PI : TAU;
  const start = facing - sweep / 2;
  const joins = [0, 0.468, 0.49, 0.514, 0.54];
  const folds = [0, 0, 1, 0.72, 0];
  const columns = seams * joins.length;
  const sample = (i) => (Math.floor(i / joins.length) + joins[i % joins.length]) / seams;
  const phaseAt = (u) => 0.5 - 0.5 * Math.cos(TAU * bays * u);
  const rim = (u) => polygonal ? Math.cos(sweep / (2 * bays)) / Math.cos(sweep * (u * bays % 1 - 0.5) / bays) : 1;
  function vertexAt(u, t, offset = 0, zOffset = 0) {
    const a = start + sweep * u;
    const { x: ring, y: lift } = profile.getPoint(t);
    const lower = (1 - lift) ** 2.4;
    const waveAt = phaseAt(u) * lower;
    const r = radius * ring * (1 + (rim(u) - 1) * lower) + waveAt * (wave * 0.095) + offset;
    return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a), base + lift * rise + waveAt * wave + zOffset];
  }
  const flashingEnd = (u) => wave ? 0.033 + 0.077 * phaseAt(u) : 0.033;
  const drip = [[-0.11, -0.29], [0.005, -0.27], [0.067, -0.19],
    [0.105, -0.132], [0.068, -0.051], [0, 0]];
  const rows = radius > 5 ? [0, 0.095, 0.21, 0.315, 0.365, 0.38, 0.398, 0.49, 0.575, 0.667,
    0.692, 0.710, 0.79, 0.87, 0.94, 1] : [0, 0.12, 0.24, 0.37, 0.49, 0.51, 0.53, 0.68, 0.83, 0.93, 1];
  function sheet(i, t, lap = 0) {
    const fold = folds[i % joins.length] * Math.min(0.030, radius * 0.014) * (1 - t);
    return vertexAt(sample(i), t, fold + lap * 0.48, fold * 0.46 + lap);
  }
  shell(P, 'trim', columns, 3, (i, j) => vertexAt(sample(i), 0, ...drip[j]), !half);
  shell(P, 'seam', columns, drip.length - 2, (i, j) => vertexAt(sample(i), 0, ...drip[j + 2]), !half);
  shell(P, cover, columns, rows.length, (i, j) => {
    const u = sample(i), f = flashingEnd(u), level = rows[j];
    const lap = [0.38, 0.710, 0.51].includes(level) ? Math.min(0.019, radius * 0.009) : 0;
    return sheet(i, f + (1 - f) * level, lap);
  }, !half);
  shell(P, 'patina', columns, 4, (i, j) => sheet(i, flashingEnd(sample(i)) * j / 3), !half);
  if (profile.getPoint(1).x < 0.012) {
    const lip = new THREE.CircleGeometry(radius * profile.getPoint(1).x, columns, start, sweep);
    P.own(cover, lip, new THREE.Matrix4().makeTranslation(...centre, base + rise));
  }
}

function moulding(f, z, scale = 1) {
  for (const [bottom, h, out] of [[0, 0.08, 0.1], [0.08, 0.06, 0.19], [0.14, 0.13, 0.26],
    [0.27, 0.065, 0.31], [0.335, 0.045, 0.37]]) {
    band(f, 'trim', z + bottom * scale, h * scale, out * scale, -0.06, f.length + 0.06);
  }
}

function brickCourse(f, z, height = 0.18, depth = 0.044, from = 0, to = f.length) {
  band(f, 'header', z, height, depth, from, to);
  band(f, 'soldier', z - 0.035, 0.035, depth * 1.1, from, to);
  band(f, 'soldier', z + height, 0.026, depth, from, to);
}

function glazing(f, u, z, w, h, depth, { rise = w / 2, lattice = true } = {}) {
  const hole = rise ? arch(u, z, w, h, rise) : rect(u, z, w, h);
  f.panel('recess', hole, -depth, 0.038);
  const inset = Math.min(0.105, w * 0.16);
  const pane = rise ? arch(u, z + inset, w - 2 * inset, h - 1.7 * inset, rise - inset / 2)
    : rect(u, z + inset, w - 2 * inset, h - 2 * inset);
  const o = 0.044 - depth;
  f.panel('glass', pane, o, 0.018);
  if (!lattice) return;
  f.box('iron', u, o + 0.028, z + inset, 0.034, 0.027, h - inset * 1.55);
  const pitch = Math.min(w * 0.57, 0.33);
  for (let p = z + inset + pitch / 2; p < z + h - (rise || 0.06) + pitch / 3; p += pitch) {
    f.shape('iron', grilleRing, u, o + 0.039, p, pitch * 0.45);
    f.box('iron', u, o + 0.031, p, w - 2 * inset, 0.024, 0.025);
  }
}

function voussoirs(f, u, spring, r, rise, width, o) {
  const count = r > 1 ? 17 : 11;
  for (let i = 0; i < count; i++) {
    const a = Math.PI * (i + 0.027) / count, b = Math.PI * (i + 0.973) / count;
    const outline = [
      ...[a, b].map((t) => [u + r * Math.cos(t), spring + rise * Math.sin(t)]),
      ...[b, a].map((t) => [u + (r + width) * Math.cos(t), spring + (rise + width) * Math.sin(t)]),
    ];
    f.panel(i % 3 === 1 ? 'soldier' : 'stone', outline, o, 0.065);
  }
}

function windowDetail(f, u, z, w, h, { reveal = 0.31, rim = 0.16, rise = w / 2, sill = true } = {}) {
  const surround = rise ? arch(u, z - rim / 2, w + 2 * rim, h + 1.5 * rim, rise + rim)
    : rect(u, z - rim / 2, w + 2 * rim, h + 1.5 * rim);
  const opening = rise ? arch(u, z, w, h, rise) : rect(u, z, w, h);
  f.panel('stone', surround, -reveal, reveal + 0.035, 0, [opening]);
  if (rise) voussoirs(f, u, z + h - rise, w / 2, rise, rim, 0.035);
  if (sill) f.box('trim', u, 0.07, z - 0.13, w + rim * 2.6, 0.39, 0.13);
  glazing(f, u, z, w, h, reveal, { rise });
  return surround;
}

function oculus(f, u, z, r, { lobes = 0, blind = false, recess = 0.23, rim = 0.17 } = {}) {
  const hole = circle(u, z, r, r, lobes);
  const surround = circle(u, z, r + rim, r + rim, lobes);
  f.panel('stone', surround, -recess, recess + 0.075, 0, [hole]);
  f.panel(blind ? 'shade' : 'recess', hole, -recess, 0.045);
  if (!blind) f.panel('glass', circle(u, z, r * 0.86, r * 0.86, lobes), 0.05 - recess, 0.014);
  return surround;
}

function column(f, u, o, z, r, h, material = 'stone') {
  const profile = [[1.32, 0], [1.32, 0.13], [1.14, 0.16], [1.17, 0.24], [1, 0.30], [0.94, 0.36],
    [0.83, h - 0.33], [0.96, h - 0.29], [1, h - 0.21], [1.19, h - 0.14], [1.28, h - 0.055], [1.28, h]];
  const g = lathe(profile.map(([k, y]) => [k * r, y]), 18);
  f.parts.own(material, g, f.matrix(u, o, z));
  f.box(material, u, o, z + h - 0.045, r * 2.55, r * 2.55, 0.08);
}

function radialBays(P, centre, radius, facing, count, half, draw) {
  const sweep = half ? Math.PI : TAU;
  const edge = facing - sweep / 2;
  for (let i = 0; i < count; i++) {
    const a = edge + i / count * sweep, b = a + sweep / count;
    draw(P.wall(point(centre, radius, a), point(centre, radius, b)), i);
  }
}

function arcadeDrum(P, { centre, radius, facing = E, half = false, count, floor, eave, wave,
  sill, windowWidth, windowHeight, recess, shafts = false, round = false, skipInterior = false,
  bellBay = -1, slits = false, roundRim = 0.17 }) {
  radialBays(P, centre, radius, facing, count, half, (f, i) => {
    const u = f.length / 2;
    const detailed = !skipInterior || Math.abs(i + 0.5 - count / 2) < count * 0.34;
    const holes = [];
    const w = i === bellBay ? 2.67 : windowWidth;
    if (i === bellBay) {
      const rise = 0.73;
      const h = 2.22;
      const opening = arch(u, sill, w, h, rise);
      const surround = arch(u, sill - 0.08, w + 0.30, h + 0.25, rise + 0.19);
      f.panel('stone', surround, -recess, recess + 0.07, 0, [opening]);
      f.panel('recess', opening, -recess, 0.041);
      for (const x of [u - w / 6, u + w / 6]) column(f, x, 0.055 - recess, sill, 0.09, h - 0.22);
      voussoirs(f, u, sill + h - rise, w / 2, rise, 0.18, 0.065);
      holes.push(surround);
    } else if (detailed) holes.push(round ? oculus(f, u, sill, w / 2, { recess, rim: roundRim }) :
      windowDetail(f, u, sill, w, windowHeight, { reveal: recess, rim: shafts ? 0.20 : 0.13 }));
    if (shafts) {
      for (const s of [-1, 1]) {
        const x = u + s * (w / 2 + 0.28);
        column(f, x, 0.06, sill - 0.02, 0.116, windowHeight - windowWidth / 2);
        if (!slits || i === bellBay) continue;
        const slit = u + s * f.length * 0.36;
        const width = Math.min(0.19, f.length * 0.047);
        const h = Math.min(0.95, windowHeight * 0.54);
        holes.push(arch(slit, sill + 0.08, width, h));
        f.arch('shade', slit, sill + 0.08, width, h, -0.09, 0.035);
      }
    }
    f.panel('brick', rect(u, floor, f.length, eave - floor), -0.47, 0.47, 0, holes);
    shell(P, 'brick', 16, 2, (i, j) => {
      const t = i / 16;
      const h = Math.max(0.002, wave * (0.5 - 0.5 * Math.cos(TAU * t)));
      return [...f.point(f.length * t, 0), eave + h * j];
    });
    moulding(f, floor - 0.22, 0.85);
  });
}

function cross(P, centre) {
  const [x, y] = centre;
  P.dome('cross', x, y, DOME_TOP + 0.40, 0.29, 0.83,
    [[0.59, 0], [1, 0.23], [0.92, 0.40], [0.48, 0.69], [0.36, 1]], 22);
  P.box('cross', x, y, DOME_TOP + 1.02, 0.11, 0.11, 1.13);
  P.box('cross', x, y, HEIGHT - 0.47, 0.10, 0.82, 0.095);
  for (const d of [-0.39, 0.39]) P.world.sphere('cross', x, y + d, HEIGHT - 0.42, 0.114, 0.107, 0.107);
  P.world.sphere('cross', x, y, HEIGHT - 0.15, 0.11, 0.11, 0.102);
}

function upperCupola(P) {
  const radius = 11.43, base = 20.86, wave = 0.98, count = 16;
  const phase = W - Math.PI / count;
  arcadeDrum(P, { centre: CENTRE, radius, facing: phase, count, floor: 17.30,
    eave: base, wave, sill: 17.67, windowWidth: 1.64, windowHeight: 2.43, recess: 0.44,
    shafts: true, slits: true, bellBay: 8 });
  metalDome(P, { centre: CENTRE, radius: radius + 0.16, facing: phase, base, rise: DOME_TOP - base, bays: count,
    wave, seams: 64, polygonal: true, profile: profiles.crown, cover: 'crown' });
  arcadeDrum(P, { centre: CENTRE, radius: 1.19, count: 8, floor: DOME_TOP - 0.15, eave: DOME_TOP + 0.29,
    wave: 0.19, sill: DOME_TOP + 0.09, windowWidth: 0.23, recess: 0.19, round: true, roundRim: 0.075 });
  metalDome(P, { centre: CENTRE, radius: 1.26, base: DOME_TOP + 0.29, rise: 0.30, bays: 8,
    wave: 0.18, seams: 16, polygonal: true, cover: 'patina' });
  const hatchCentre = point(CENTRE, 7.07, 0.25);
  const hatch = P.wall(point(hatchCentre, 0.62, 0.25 - N), point(hatchCentre, 0.62, 0.25 + N));
  const u = hatch.length / 2;
  hatch.segment('recess', u, 25.82, 1.16, 0.62, 0.49, 0.052, 0.079);
  const hood = [...arc(u, 25.95, 0.66, 0.55), ...arc(u, 25.95, 0.57, 0.47).reverse()];
  hatch.panel('zinc', hood, -0.21, 0.38);
  cross(P, CENTRE);
}

// Извитите медни поли разпределят водата встрани от розетите и арките.
function eyebrow(f, u, z, width, sag, reach, centralGap = 0) {
  const P = f.parts;
  const banks = centralGap ? [[-0.995, -centralGap], [centralGap, 0.995]] : [[-0.995, 0.995]];
  for (const [a, b] of banks) {
    const hood = (t) => Math.pow(Math.max(0, Math.cos(t * Math.PI / 2)), 0.55);
    const lip = (t) => 0.12 + sag * (1 - hood(t) ** 4);
    const pointAt = (t, o, h) => [...f.point(u + t * Math.min(width, f.length * 0.94) / 2, o), z + h];
    shell(P, 'patina', 14, 4, (i, j) => {
      const t = a + (b - a) * i / 14, s = j / 3;
      return pointAt(t, reach * hood(t) * (1 - s), lip(t) + 0.34 * s * hood(t));
    });
    shell(P, 'seam', 14, 3, (i, j) => {
      const t = a + (b - a) * i / 14;
      return pointAt(t, reach * hood(t) - 0.018 * j, lip(t) - 0.055 + 0.038 * j);
    });
  }
}

function blindArcade(f, z) {
  const count = 4, spacing = (f.length - 0.6) / count;
  for (let i = 0; i < count; i++) {
    const u = 0.3 + spacing * (i + 0.5), w = spacing * 0.88;
    const upper = arc(u, z, w / 2, 0.40, 9);
    const lower = arc(u, z, w / 2 - 0.07, 0.31, 9).reverse();
    f.panel('shade', [...upper, ...lower], 0.004, 0.045);
    f.box('trim', u + w / 2, 0.027, z - 0.08, 0.13, 0.11, 0.105);
  }
}

function mainBody(P) {
  const eave = 17.26;
  radialBays(P, CENTRE, 11.99, N - Math.PI / 12, 12, false, (f, i) => {
    const u = f.length / 2, holes = [];
    if (i === 0 || i === 6) {
      const screen = arch(u, 8.53, 4.85, 5.79, 2.0);
      holes.push(screen);
      const lights = [-1.46, 0, 1.46].map((dx) => windowDetail(f, u + dx, 8.80,
        0.83, dx === 0 ? 4.03 : 3.47, { reveal: 0.71, rim: 0.15 }));
      f.panel('brick', screen, -0.74, 0.43, 0, lights);
      voussoirs(f, u, 12.32, 2.425, 2.0, 0.26, 0.015);
    } else {
      const fourPetals = i % 3 === 0;
      holes.push(oculus(f, u, 13.75, fourPetals ? 0.52 : 0.40, { lobes: fourPetals ? 4 : 0 }));
      if (!fourPetals) {
        eyebrow(f, u, 13.54, 4.17, 0.76, 0.62, 0.28);
        eyebrow(f, u, 11.89, 2.75, 0.66, 0.59);
      }
    }
    f.panel('brick', rect(u, 0.23, f.length, eave - 0.23), -0.61, 0.61, 0, holes);
    brickCourse(f, 12.2, 0.19, 0.04);
    brickCourse(f, 14.43, 0.15, 0.035);
    blindArcade(f, 15.67);
    moulding(f, 16.71, 1.55);
  });
}

function projectingChapel(P, centre, facing, radius, { floor, eave, width, height, count, rise, wave,
  wallBase = 0.23, half = true, shafts = false }) {
  const sill = floor + 0.41;
  radialBays(P, centre, radius, facing, count, half, (f, i) => {
    const u = f.length / 2, holes = [];
    if ((half || Math.abs(i + 0.5 - count / 2) < count * 0.36) && i % 2 === 0) {
      holes.push(oculus(f, u, floor - 1.21, 0.27, { blind: i % 4 === 0 }));
      eyebrow(f, u, floor - 1.49, f.length, 0.30, 0.27, 0.34);
    }
    eyebrow(f, u, floor - 0.43, f.length * 0.83, 0.25, 0.26);
    f.panel('brick', rect(u, wallBase, f.length, floor - wallBase + 0.05), -0.48, 0.48, 0, holes);
    brickCourse(f, floor - 1.83, 0.17, 0.061);
    brickCourse(f, floor - 0.56, 0.13, 0.053);
  });
  arcadeDrum(P, { centre, facing, half, radius, count, floor, eave, wave,
    sill, windowWidth: width, windowHeight: height, recess: 0.27, shafts, skipInterior: !half });
  metalDome(P, { centre, facing, half, radius: radius + 0.15, base: eave,
    rise, bays: count, wave, seams: count * 4, polygonal: true });
}

function apsidalWalls(P, centre, radius, floor, ceiling, count, { windows, sill, rectangular = false, half = true }) {
  radialBays(P, centre, radius, half ? E : N, count, half, (f, i) => {
    const u = f.length / 2, holes = [];
    if (windows.includes(i)) {
      const z = sill;
      const w = Math.min(f.length - 0.45, rectangular ? 1.66 : 0.78);
      const h = Math.min(ceiling - z - 0.35, rectangular ? 1.32 : 1.77);
      if (rectangular) {
        holes.push(windowDetail(f, u, z, w, h, { reveal: 0.31, rim: 0.12, rise: 0 }));
        f.box('trim', u, -0.082, z, 0.17, 0.30, h);
      } else {
        holes.push(windowDetail(f, u, z, w, h, { reveal: 0.26, rim: 0.14 }));
      }
    }
    f.panel('brick', rect(u, floor, f.length, ceiling - floor), -0.45, 0.45, 0, holes);
    if (floor < 1) band(f, 'plinth', floor, 0.50, 0.11);
    if (floor < 1 && ceiling > 5) moulding(f, 2.64, 0.55);
    moulding(f, ceiling - 0.29, 0.71);
  });
}

function downpipe(P, points) {
  for (let i = 1; i < points.length; i++) P.rod('seam', points[i - 1], points[i], 0.059);
  for (const [x, y, z] of points.slice(1, -1)) P.box('seam', x, y, z - 0.028, 0.145, 0.145, 0.056);
}

function eastEnd(P) {
  const centre = [14.94, -0.38];
  apsidalWalls(P, centre, 5.87, 0.19, 3.52, 7, { windows: [1, 3, 5], sill: 1.04, rectangular: true });
  metalDome(P, { centre, radius: 5.98, base: 3.52, rise: 1.16, seams: 38, profile: profiles.apron });
  apsidalWalls(P, centre, 4.70, 4.23, 8.00, 14, { windows: [1, 2, 3, 4, 5], sill: 4.74, half: false });
  arcadeDrum(P, { centre, radius: 4.70, facing: N, count: 14, floor: 8.00, eave: 8.66,
    wave: 0.52, sill: 8.34, windowWidth: 0.48, recess: 0.23, round: true, roundRim: 0.07 });
  metalDome(P, { centre, radius: 4.85, facing: N, base: 8.66, rise: 3.26, seams: 56,
    bays: 14, wave: 0.52, polygonal: true, profile: profiles.east });
  for (const s of [-1, 1]) {
    const apse = [14.65, -0.37 + s * 7.72];
    apsidalWalls(P, apse, 3.19, 0.20, 6.26, 8, { windows: [2, 5], sill: 3.22 });
    metalDome(P, { centre: apse, half: true, radius: 3.31, base: 6.26, rise: 1.87, seams: 24 });
    const a = s * 0.33;
    downpipe(P, [[...point(apse, 3.38, a), 6.23], [...point(apse, 3.20, a), 5.96],
      [...point(apse, 3.20, a), 0.70], [...point(apse, 3.38, a), 0.22]]);
    const b = s * 0.56;
    downpipe(P, [[...point(centre, 6.02, b), 3.47], [...point(centre, 5.88, b), 3.14],
      [...point(centre, 5.88, b), 0.73], [...point(centre, 6.06, b), 0.22]]);
  }
  const a = [14.66, -11.9], b = [14.66, 11.28];
  const back = P.wall(a, b);
  back.box('brick', back.length / 2, -0.38, 0.23, back.length, 0.86, 6.07);
  for (const s of [-1, 1]) {
    const u = back.length / 2 + s * 10.1;
    brickCourse(back, 3.06, 0.13, 0.18, u - 1.35, u + 1.35);
  }
}

function doors(f, u, z, w, h, ornate = false) {
  const spring = z + h - w / 2;
  f.arch('recess', u, z, w + 0.11, h + 0.06, -0.26, 0.04);
  f.arch('wood', u, z, w, h, -0.21, 0.10);
  const stiles = spread(u - w * 0.44, u + w * 0.44, ornate ? 5 : 3);
  for (const x of stiles) f.box('carving', x, -0.081, z + 0.05, 0.065, 0.058, spring - z + 0.04);
  for (const level of spread(z + 0.09, spring - 0.04, ornate ? 4 : 3)) {
    f.box('carving', u, -0.081, level, w * 0.93, 0.062, 0.067);
  }
  for (const s of [-1, 1]) f.sphere('iron', u + s * 0.09, -0.044, z + 1.05, 0.033, 0.032, 0.034);
  return arch(u, z, w + 0.12, h + 0.06);
}

// Портик с действителни проходи между колоните и с отделни сводове над тях.
function porch(P, f, bays, deck, depth, width) {
  f.box('plinth', f.length / 2, -depth / 2, 0.20, width, depth + 0.47, deck - 0.20);
  f.box('stone', f.length / 2, -depth / 2, deck - 0.115, width + 0.14, depth + 0.56, 0.115);
  const supports = new Map();
  for (const [u, span, spring, rise] of bays) {
    for (const s of [-1, 1]) {
      const x = Math.round((u + s * span / 2) * 100) / 100;
      if (!supports.has(x) || supports.get(x).spring < spring) supports.set(x, { spring, span });
    }
    const barrel = (mat, out, length, rad, bend, reverse = false) => shell(P, mat, 24, 2, (i, j) => {
      const a = Math.PI * i / 24;
      return [...f.point(u + rad * Math.cos(a), out - length * j), spring + bend * Math.sin(a)];
    }, false, reverse);
    barrel('soffit', 0.015, depth + 0.15, span / 2, rise);
    const coverLength = depth + 0.39;
    const sheets = Math.ceil(span / 0.44), segments = sheets * 5;
    const folds = [0, 0.42, 0.49, 0.54, 0.63];
    const roofRows = [0, 0.25, 0.276, 0.30, 0.53, 0.556, 0.58, 0.80, 0.826, 0.85, 1];
    shell(P, 'patina', segments, roofRows.length, (i, j) => {
      const step = i % folds.length;
      const a = Math.PI * (Math.floor(i / folds.length) + folds[step]) / sheets;
      const folded = [0, 0, 0.031, 0.025, 0][step];
      const lap = j % 3 === 2 ? 0.018 : 0;
      const r = span / 2 + 0.23 + folded + lap;
      const h = rise + 0.25 + folded + lap;
      return [...f.point(u + r * Math.cos(a), 0.34 - coverLength * roofRows[j]), spring + h * Math.sin(a)];
    }, false, true);
    for (let i = 0; i < 2; i++) {
      const lower = arc(u, spring, span / 2 + i * 0.095, rise + i * 0.105);
      const upper = arc(u, spring, span / 2 + 0.095 + i * 0.095, rise + 0.105 + i * 0.105).reverse();
      f.panel(i ? 'trim' : 'stone', [...lower, ...upper], 0.015 + i * 0.06, 0.23);
    }
  }
  for (const [x, { spring, span }] of supports) {
    const radius = span > 3.6 ? 0.29 : 0.22;
    column(f, x, -0.17, deck, radius, spring - deck, 'granite');
    f.box('granite', x, -0.17, deck, radius * 2.65, radius * 2.65, 0.12);
    f.box('trim', x, -0.17, spring - 0.16, radius * 2.12, radius * 2.12, 0.044);
  }
}

function steps(f, u, width, deck, runs = 6, run = 0.32) {
  for (let i = 0; i < runs; i++) {
    const length = (runs - i) * run;
    const h = (i + 1) * deck / runs;
    f.box('plinth', u, length / 2 + 0.03, 0, width - i * 0.045, length, h - 0.055);
    f.box('stone', u, length / 2 + 0.056, h - 0.055, width - i * 0.045 + 0.05, length + 0.052, 0.055);
  }
}

function westEntrance(P) {
  const front = P.wall([-20.06, 7.09], [-20.06, -7.86]);
  const u = front.length / 2;
  const deck = 0.93, depth = 6.52;
  const bays = [[u - 6.01, 2.12, 3.10, 1.12], [u - 3.53, 2.84, 3.10, 1.46],
    [u, 4.22, 3.10, 2.30], [u + 3.53, 2.84, 3.10, 1.46], [u + 6.01, 2.12, 3.10, 1.12]];
  porch(P, front, bays, deck, depth, front.length);
  const crest = front.point(u, 0.03);
  P.dome('patina', ...crest, 5.57, 0.43, 0.38, null, 18);
  front.box('stone', u + 0.36, 0.10, 5.70, 0.065, 0.092, 0.52);
  front.box('stone', u + 0.36, 0.10, 5.97, 0.34, 0.092, 0.071);
  steps(front, u, 4.65, deck);
  for (const side of [-1, 1]) {
    for (const gap of [3.54, 5.89]) {
      const m = u + side * gap;
      front.box('plinth', m, -0.10, deck, 2.08, 0.34, 0.20);
      front.box('stone', m, -0.10, deck + 0.57, 2.08, 0.34, 0.13);
      for (const t of [-0.72, 0, 0.72]) front.box('stone', m + t, -0.10, deck + 0.2, 0.17, 0.27, 0.37);
    }
  }
  const y = CENTRE[1], x = -20.06 + depth;
  const back = P.wall([x, y + 2.70], [x, y - 2.70]);
  const mid = back.length / 2;
  const holes = [doors(back, mid, deck, 1.66, 2.57, true)];
  for (const dx of [-1.01, 0, 1.01]) holes.push(windowDetail(back, mid + dx, dx === 0 ? 5.97 : 5.77,
    dx === 0 ? 0.85 : 0.57, dx === 0 ? 1.88 : 1.54, { reveal: 0.38, rim: 0.13, sill: false }));
  back.archFrame('stone', mid, deck - 0.01, 2.26, 3.36, 0.31, 0.01, 0.18);
  back.archFrame('trim', mid, deck - 0.02, 2.97, 3.91, 0.105, 0.01, 0.13);
  for (const dx of [-0.48, 0, 0.48]) back.sphere('trim', mid + dx, 0.03, 3.92 - Math.abs(dx) * 0.23, 0.073);
  eyebrow(back, mid, 8.14, 4.87, 0.48, 0.59, 0.20);
  back.panel('brick', rect(mid, 0.20, back.length, 8.98), -0.50, 0.50, 0, holes);
  brickCourse(back, 8.04, 0.17, 0.035);
  for (const side of [-1, 1]) {
    const stages = [[x, y + side * 2.70], [-12.77, y + side * 5.18],
      [-11.31, y + side * 7.50], [-8.28, y + side * 7.50]];
    for (let i = 1; i < stages.length; i++) {
      const [a, b] = side < 0 ? [stages[i - 1], stages[i]] : [stages[i], stages[i - 1]];
      const f = P.wall(a, b), m = f.length / 2;
      const windows = [windowDetail(f, m, i === 3 ? 2.58 : 2.06, 0.72, 1.6)];
      const ledge = [9.18, 8.21, 7.42, 7.04];
      const z0 = side < 0 ? ledge[i - 1] : ledge[i], z1 = side < 0 ? ledge[i] : ledge[i - 1];
      if (i < 3) {
        windows.push(oculus(f, m, 6.07, 0.32, { lobes: 4 }));
        eyebrow(f, m, 6.92, 3.24, 0.40, 0.39);
        brickCourse(f, 6.78, 0.17, 0.05);
      }
      f.panel('brick', [[0, 0.20], [f.length, 0.20], [f.length, z1], [0, z0]], -0.51, 0.51, 0, windows);
      shell(P, 'zinc', 4, 2, (k, j) => {
        const q = k / 4;
        return [...f.point(f.length * q, j === 0 ? 0.12 : -3.55), z0 + (z1 - z0) * q + 1.08 * j];
      });
    }
  }
  projectingChapel(P, [-8.32, CENTRE[1]], W, 5.22, {
    floor: 11.63, eave: 15.16, width: 1.02, height: 2.25, count: 8, rise: 2.32, wave: 0.63,
    wallBase: 8.87, shafts: true,
  });
}

function sideWing(P, side) {
  const middle = CENTRE[1], facing = side > 0 ? N : S;
  const outer = middle + side * 15.02;
  const x = 2.97;
  const edge = facing - Math.PI / 2;
  const pts = [point([10.34, middle + 12.08], 2.99, E),
    ...spread(0, Math.PI / 2, 7).slice(1).map((a) => point([10.34, middle + 12.08], 2.99, a)),
    ...spread(Math.PI / 2, Math.PI, 7).map((a) => point([-4.48, middle + 12.08], 2.99, a))];
  const ring = side > 0 ? pts : pts.map(([X, y]) => [X, 2 * middle - y]).reverse();
  for (let i = 1; i < ring.length; i++) {
    const f = P.wall(ring[i - 1], ring[i]);
    const u = f.length / 2;
    const holes = [];
    if (f.length > 4) {
      for (const a of [2.13, f.length - 2.13]) {
        holes.push(windowDetail(f, a, 2.56, 0.79, 1.73, { reveal: 0.28, rim: 0.14 }));
      }
      holes.push(doors(f, u, 0.95, 1.55, 2.44));
      f.archFrame('stone', u, 0.95, 1.75, 2.56, 0.18, 0.015, 0.13);
    }
    f.panel('brick', rect(u, 0.20, f.length, 5.40), -0.41, 0.41, 0, holes);
    band(f, 'plinth', 0.22, 0.55, 0.12);
    brickCourse(f, 2.20, 0.18, 0.061);
    moulding(f, 5.34, 0.68);
  }
  // В плитките централни рамена скатът е между контура и стената на ротондата.
  const roof = [side > 0 ? [13.38, middle + 11.4] : [-7.50, middle - 11.4], ...ring,
    side > 0 ? [-7.50, middle + 11.4] : [13.38, middle - 11.4]];
  const inner = [x, middle + side * 10.3];
  shell(P, 'zinc', roof.length - 1, 6, (i, j) => {
    const [a, b] = roof[i], t = 0.96 * j / 5;
    return [a + (inner[0] - a) * t, b + (inner[1] - b) * t, 5.57 + 1.73 * t + 0.32 * Math.sin(Math.PI * t)];
  });
  for (const east of [-1, 1]) {
    const centre = [east > 0 ? 10.53 : -4.43, middle + side * 10.48];
    projectingChapel(P, centre, facing + east * (side > 0 ? -0.54 : 0.54), 3.13, {
      floor: 8.30, eave: 11.40, width: 0.63, height: 1.97, count: 12, rise: 1.54, wave: 0.49, half: false,
    });
  }
  const lateral = point([x, middle], 17.57, facing);
  const a = point(lateral, 4.53, edge), b = point(lateral, 4.53, edge + Math.PI);
  const f = P.wall(a, b);
  const u = f.length / 2, depth = Math.abs(lateral[1] - outer) + 0.15;
  porch(P, f, [[u - 2.81, 2.68, 2.82, 1.26], [u, 2.94, 2.82, 1.48], [u + 2.81, 2.68, 2.82, 1.26]],
    0.95, depth, 8.74);
  steps(f, u, 3.62, 0.95, 5, 0.28);
}

export function build(footprint, project = metresFrom(ANCHOR)) {
  const P = new Parts(palette);
  finishMaterials(P.materials);
  if (footprint.rings?.length) {
    P.prism('plinth', ringsAround(footprint.rings, ANCHOR, metresFrom(ANCHOR), AXIS), 0, 0.23);
  }
  mainBody(P);
  sideWing(P, 1);
  sideWing(P, -1);
  eastEnd(P);
  westEntrance(P);
  upperCupola(P);
  const shell = P.build({ indexed: true });
  shell.rotation.z = THREE.MathUtils.degToRad(AXIS);
  const [ox, oy] = project(footprint.at), [x, y] = project(ANCHOR);
  shell.position.set(x - ox, y - oy, 0);
  const model = new THREE.Group().add(shell);
  model.userData.height = HEIGHT;
  return model;
}
