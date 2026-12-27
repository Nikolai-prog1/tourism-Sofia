// ЦУМ, западното крило на северния корпус на Ларгото. +x към двора, +y към Банския площад.
// План от кадастралния контур 31. Фасадните оси са по чертежа в „Архитектура“ (1954)
// и снимките на построената сграда. Покривът е сверен по въздушни и сателитни кадри.
// Височините са измерени по две снимки към Ларгото с възстановена камера, калибрирани по
// прозорците на долепения Министерски съвет: гранит до 9,2 м, среден корниз на 22,5 м и стреха на
// 31,1 м, в една линия с неговите. По преценка са котите към двора и към Банския площад.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, band, bays, inscription, outline, spread, window } from './kit.js?v=efaa036e';

const AXIS = -12.7;
export const view = { bearing: 49, pitch: 59, maxZoom: 18.1 };

const palette = {
  wall: '#ded8c9', trim: '#e6dfcf', stone: '#ccc1ab', reveal: '#b4aa99',
  granite: '#8a7466', graniteLight: '#947c6a', mortar: '#6f6157', arch: '#ad9580',
  arcadeFloor: '#999086', shop: '#3e4343', frame: '#c7c4b8',
  glass: { color: '#596771', metalness: 0.1, roughness: 0.36 },
  roof: '#6e8475', seam: '#52685f', flashing: '#88988e', plant: '#acaea3',
  skylight: { color: '#415b60', metalness: 0.17, roughness: 0.31 },
  canvas: { color: '#e6dccb', side: THREE.DoubleSide }, piping: '#785451',
};

const BASE = 9.2;
const ORDER = 22.5;
const EAVE = 31.1;
const SPRING = 4.9;
const FLOOR_WINDOWS = [{ z: 9.95, h: 2.6 }, { z: 14.22, h: 2.6 }, { z: 18.48, h: 2.45 }];

// Колинеарните точки и малките чупки към калкана са обединени. Запазени са двата
// ризалита по главната фасада и северното издадено тяло между двете къси рамена.
const PLAN = [
  [-22.6, -49.8], [20.5, -49.8], [20.5, -48.7], [22.6, -48.7], [22.6, -36.9],
  [22.0, -36.9], [22.0, 42.9], [20.5, 42.9], [20.5, 44.2], [11.9, 44.2],
  [11.9, 51.2], [-14.1, 51.2], [-14.1, 44.2], [-22.6, 44.2], [-22.6, 34.4],
  [-22.0, 34.4], [-22.0, -39.6], [-22.6, -39.6], [-22.6, -49.8],
];
const CORE = [
  [-18.35, -45.65], [22, -45.65], [22, 42.9], [11.9, 44.2],
  [11.9, 51.2], [-14.1, 51.2], [-14.1, 44.2], [-18.35, 44.2], [-18.35, -45.65],
];

function limestone(material) {
  const wear = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    wear.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 face = abs(cross(dFdx(vSurface), dFdy(vSurface)));
      float stoneRow = vSurface.z / 0.47;
      float stoneCol = (face.x > face.y ? vSurface.y : vSurface.x) / 1.26 + 0.5 * floor(stoneRow);
      float stoneTint = wHash(vec3(floor(stoneCol), floor(stoneRow), 3.0));
      vec2 stoneDist = abs(fract(vec2(stoneCol, stoneRow) + 0.5) - 0.5);
      vec2 stoneAA = max(fwidth(vec2(stoneCol, stoneRow)), vec2(0.001));
      vec2 stoneFace = smoothstep(vec2(0.008), vec2(0.008) + stoneAA, stoneDist);
      float stoneDetail = 1.0 - smoothstep(0.08, 0.22, max(stoneAA.x, stoneAA.y));
      diffuseColor.rgb *= 1.0 + stoneDetail * ((stoneTint - 0.5) * 0.072
        - 0.058 * (1.0 - stoneFace.x * stoneFace.y));
    `);
  };
  material.customProgramCacheKey = () => `${cacheKey}-tzum-limestone`;
}

function standingSeams(material) {
  const wear = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    wear.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 roofNormal = abs(normalize(cross(dFdx(vSurface), dFdy(vSurface))));
      float roofSheet = (roofNormal.x > roofNormal.y ? vSurface.y : vSurface.x) / 1.18;
      float seamAA = max(fwidth(roofSheet), 0.001);
      float seamDistance = abs(fract(roofSheet + 0.5) - 0.5);
      float seam = 1.0 - smoothstep(0.012, 0.012 + seamAA, seamDistance);
      float slopeDetail = smoothstep(0.03, 0.14, max(roofNormal.x, roofNormal.y));
      slopeDetail *= 1.0 - smoothstep(0.10, 0.28, seamAA);
      diffuseColor.rgb *= 1.0 - 0.31 * seam * slopeDetail;
    `);
  };
  material.customProgramCacheKey = () => `${cacheKey}-tzum-seams`;
}

function archPoints(u, spring, r) {
  return spread(Math.PI, 0, 17).map((a) => [u + r * Math.cos(a), spring + r * Math.sin(a)]);
}

function molding(f, mat, u, spring, r, width, o, depth) {
  f.panel(mat, [
    ...archPoints(u, spring, r + width), ...archPoints(u, spring, r).reverse(),
  ], o, depth);
}

function cornices(f, street) {
  const base = [
    ['granite', BASE - 0.45, 0.12, 0.19], ['arch', BASE - 0.33, 0.13, 0.34],
    ['granite', BASE - 0.20, 0.20, 0.48],
  ];
  const upper = [
    ['stone', ORDER - 0.26, 0.12, 0.24], ['trim', ORDER - 0.14, 0.15, 0.43],
    ['stone', EAVE - 1.17, 0.16, 0.21], ['trim', EAVE - 0.83, 0.24, 0.49],
    ['stone', EAVE - 0.59, 0.17, 0.58], ['trim', EAVE - 0.42, 0.32, 0.77],
    ['flashing', EAVE - 0.10, 0.10, 0.81],
  ];
  for (const [mat, z, h, out] of street ? [...base, ...upper] : upper) band(f, mat, z, h, out);
  for (const u of bays(f.length, 0.62, 0.32)) {
    f.box('trim', u, 0.18, EAVE - 1.14, 0.17, 0.30, 0.17);
    f.box('trim', u, 0.26, EAVE - 0.98, 0.25, 0.46, 0.15);
  }
}

function rustication(f, openings) {
  // Редове гранит с разминаване на вертикалните фуги и плитък релеф на блоковете.
  const courses = 17;
  const height = (BASE - 0.48) / courses;
  for (let row = 0; row < courses; row++) {
    const z = row * height;
    let start = 0;
    const stops = [];
    for (const { u, r } of openings) {
      const clear = r + 0.28;
      const rise = Math.max(0, z - SPRING);
      if (rise >= clear) continue;
      const half = Math.sqrt(clear ** 2 - rise ** 2);
      stops.push([start, u - half]);
      start = u + half;
    }
    stops.push([start, f.length]);
    for (const [left, right] of stops) {
      const step = 1.18;
      for (let x = left; x < right - 0.085;) {
        const grid = Math.floor((x + 0.001) / step - (row % 2) / 2);
        const next = Math.min(right, step * (grid + 1 + (row % 2) / 2));
        const width = next - x - 0.033;
        if (width > 0) {
          const variation = Math.sin(grid * 9.8 + row * 3.2);
          const depth = 0.10 + 0.044 * variation;
          f.box(variation > 0.62 ? 'graniteLight' : 'granite', x + (next - x) / 2,
            depth / 2, z + 0.021, width, depth, height - 0.049);
        }
        x = next;
      }
    }
  }
  for (const { u, r } of openings) {
    molding(f, 'arch', u, SPRING, r, 0.29, -0.035, 0.32);
    molding(f, 'arch', u, SPRING, r, 0.11, 0.28, 0.095);
    for (const s of [-1, 1]) {
      f.box('arch', u + s * (r + 0.145), 0.124, 0, 0.29, 0.32, SPRING);
      f.box('arch', u + s * (r + 0.055), 0.322, 0.04, 0.11, 0.10, SPRING);
      f.box('arch', u + s * (r + 0.185), 0.20, SPRING - 0.17, 0.40, 0.49, 0.17);
      f.box('arch', u + s * (r + 0.185), 0.20, 0.06, 0.42, 0.51, 0.36);
    }
  }
}

function storefront(f, u, width, o) {
  f.box('shop', u, o, 0.13, width, 0.09, SPRING + 0.39);
  f.box('glass', u, o + 0.064, 0.35, width - 0.16, 0.06, SPRING - 0.12);
  for (const x of spread(u - width / 2, u + width / 2, 5)) {
    f.box('shop', x, o + 0.11, 0.14, 0.073, 0.075, SPRING + 0.35);
  }
  for (const z of [0.27, 2.9, SPRING + 0.25]) f.box('shop', u, o + 0.12, z, width, 0.078, 0.078);
}

function arcade(f, axes, setback, radius) {
  const openings = axes.map((u) => ({ u, r: radius }));
  for (let i = 0; i < openings.length; i++) {
    const { u, r } = openings[i];
    const left = i === 0 ? 0 : (axes[i - 1] + u) / 2;
    const right = i === axes.length - 1 ? f.length : (axes[i + 1] + u) / 2;
    // Зидът следва отвора до пода и има собствена дълбочина за засводената долна повърхност.
    f.panel('mortar', [
      [left, 0], [u - r, 0], ...archPoints(u, SPRING, r), [u + r, 0],
      [right, 0], [right, BASE], [left, BASE],
    ], -0.96, 0.986);
    f.box('reveal', u, -setback / 2, BASE - 0.80, right - left, setback, 0.68);
    storefront(f, u, 2 * r + 0.20, -setback);
  }
  rustication(f, openings);
}

function pane(f, u, z, width, height, arched = false, offset = 0) {
  window(f, u, z, width, height, { top: arched ? 'arch' : null, o: offset });
  f.box('frame', u, offset + 0.084, z, 0.055, 0.052, height - (arched ? 0.12 : 0));
  f.box('frame', u, offset + 0.084, z + height * 0.71, width, 0.052, 0.065);
}

function lowerWindows(f, u, wide) {
  const width = wide ? 1.53 : 1.22;
  for (const { z, h } of FLOOR_WINDOWS) pane(f, u, z, width, h, false, 0.025);
  if (!wide) return;
  for (const { z, h } of FLOOR_WINDOWS.slice(0, 2)) {
    f.box('stone', u, 0.105, z + h + 0.18, 1.52, 0.19, 1.30);
    f.box('trim', u, 0.206, z + h + 0.34, 1.16, 0.038, 0.94);
  }
}

function attic(f, u, kind) {
  const corner = kind === 'corner';
  const glazed = kind === 'glazed';
  const width = corner ? 1.16 : 1.98;
  const z = ORDER + 0.28;
  const spring = 27.4;
  const r = width / 2;
  if (glazed) {
    f.arch('glass', u, z, width, spring + r - z, 0.018, 0.054);
    f.box('frame', u, 0.097, z, 0.066, 0.07, spring + r - z);
    for (const h of [z + 1.60, z + 3.42]) f.box('frame', u, 0.097, h, width, 0.07, 0.065);
  } else {
    if (!corner) f.arch('reveal', u, z, width, spring + r - z, 0.013, 0.044);
    pane(f, u, z + 0.57, 1.03, 1.50, false, 0.067);
    pane(f, u, 26.18, 1.02, 1.82, true, 0.066);
  }
  if (corner) return;
  molding(f, 'stone', u, spring, r, 0.145, 0.052, 0.295);
  for (const s of [-1, 1]) {
    const edge = u + s * (r + 0.074);
    f.box('stone', edge, 0.17, z, 0.15, 0.34, spring - z);
    f.box('trim', edge, 0.22, spring - 0.15, 0.28, 0.40, 0.14);
    if (glazed) {
      f.column('trim', edge + s * 0.095, 0.23, z + 0.16, 0.128, spring - z - 0.31);
      f.box('trim', edge + s * 0.095, 0.23, z, 0.34, 0.44, 0.17);
    }
  }
}

const ACANTHUS = [[-0.09, 0], [-0.12, 0.19], [-0.15, 0.30], [-0.08, 0.26], [-0.10, 0.40],
  [-0.025, 0.33], [0, 0.44], [0.025, 0.33], [0.10, 0.40], [0.08, 0.26], [0.15, 0.30], [0.12, 0.19], [0.09, 0]];

function order(f, axes, corners, glazed = false) {
  for (const u of axes) {
    lowerWindows(f, u, true);
    attic(f, u, glazed ? 'glazed' : 'recess');
  }
  const step = axes[1] - axes[0];
  for (const u of spread(axes[0] - step / 2, axes.at(-1) + step / 2, axes.length + 1)) {
    f.box('stone', u, 0.17, BASE, 0.77, 0.34, 0.30);
    f.box('trim', u, 0.13, BASE + 0.30, 0.54, 0.29, ORDER - BASE - 1.07);
    f.box('trim', u, 0.23, ORDER - 0.77, 0.73, 0.42, 0.59);
    if (glazed) {
      for (const dx of [-0.22, 0, 0.22]) {
        f.panel('trim', ACANTHUS.map(([a, b]) => [a, ORDER - 0.68 + b]), 0.44, 0.065, u + dx);
      }
      for (const dx of [-0.27, 0.27]) {
        f.sphere('trim', u + dx, 0.48, ORDER - 0.30, 0.11, 0.09, 0.105);
      }
    }
    f.box('trim', u, 0.24, ORDER - 0.19, 0.85, 0.51, 0.15);
  }
  for (const u of corners) {
    lowerWindows(f, u, false);
    attic(f, u, 'corner');
  }
}

function courtFacade(f) {
  band(f, 'stone', 0, BASE, 0.085);
  for (const z of spread(0.82, BASE - 0.98, 10)) band(f, 'reveal', z, 0.037, 0.095);
  for (const u of bays(f.length, 3.96, 1.95)) {
    pane(f, u, 1.15, 1.62, 3.40, false, 0.105);
    pane(f, u, 5.55, 1.53, 2.25, false, 0.105);
    lowerWindows(f, u, false);
    attic(f, u, 'corner');
  }
}

function officeEntrance(f) {
  const u = f.length / 2;
  band(f, 'mortar', 0, BASE, 0.034);
  rustication(f, []);
  f.arch('arch', u, 0.18, 4.1, 7.25, 0.155, 0.37);
  f.arch('shop', u, 0.33, 3.25, 6.70, 0.53, 0.049);
  storefront(f, u, 3.15, 0.55);
  for (let i = 0; i < 3; i++) f.box('arch', u, 1.07 - i * 0.18, i * 0.12, 4.67 - i * 0.16, 1.81 - i * 0.36, 0.12);
  for (const at of bays(f.length, 3.23, 1.9)) {
    if (Math.abs(at - u) > 2.5) pane(f, at, 2.50, 1.27, 2.40, false, 0.14);
    lowerWindows(f, at, false);
    attic(f, at, 'corner');
  }
}

function awning(f, u) {
  const radius = 2.20;
  const depth = 1.78;
  const back = 0.22;
  const z = SPRING - 0.14;
  const crown = 2.12;
  const points = [0, back, z + crown];
  const indices = [];
  const across = 22;
  const ribs = 7;
  for (let i = 1; i <= ribs; i++) {
    const p = i / ribs * Math.PI / 2;
    for (let j = 0; j <= across; j++) {
      const a = j / across * Math.PI;
      points.push(radius * Math.cos(a) * Math.sin(p), back + depth * Math.sin(a) * Math.sin(p), z + crown * Math.cos(p));
      if (j === 0) continue;
      const k = points.length / 3 - 1;
      if (i === 1) indices.push(k, k - 1, 0);
      else indices.push(k, k - 1, k - across - 2, k, k - across - 2, k - across - 1);
    }
  }
  const valance = points.length / 3;
  for (let j = 0; j <= across; j++) {
    const a = j / across * Math.PI;
    points.push(radius * Math.cos(a), back + depth * Math.sin(a), z - 0.30 + 0.074 * (j % 2));
    if (j === 0) continue;
    const k = valance + j;
    indices.push(k, k - across - 1, k - across - 2, k, k - across - 2, k - 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  f.parts.own('canvas', g, f.matrix(u, 0, 0));
  for (const p of [Math.PI / 3, Math.PI / 2]) {
    let last;
    for (const a of spread(0, Math.PI, 13)) {
      const [x, y] = f.point(u + radius * Math.cos(a) * Math.sin(p), back + depth * Math.sin(a) * Math.sin(p));
      const vertex = [x, y, z + crown * Math.cos(p) + 0.012];
      if (last) f.parts.rod('piping', last, vertex, 0.019);
      last = vertex;
    }
  }
}

const RIDGE = EAVE + 2.35;
const ROOF = { west: -22.34, east: 22.26, south: -49.73, north: 44.15 };
const TERRACE = { west: -12.6, east: 12.6, south: -34.5, north: 31 };

function roofCorners({ west, east, south, north }, z) {
  return [[west, south, z], [east, south, z], [east, north, z], [west, north, z]];
}

function roof(P) {
  const eaves = roofCorners(ROOF, EAVE);
  const ridge = roofCorners(TERRACE, RIDGE);
  P.box('roof', 0, (TERRACE.north + TERRACE.south) / 2, EAVE - 0.05,
    TERRACE.east - TERRACE.west, TERRACE.north - TERRACE.south, RIDGE - EAVE + 0.05);
  for (let i = 0; i < eaves.length; i++) {
    const j = (i + 1) % eaves.length;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...eaves[i], ...eaves[j], ...ridge[j], ...ridge[i]], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    P.own('roof', g, new THREE.Matrix4());
    P.rod('seam', eaves[i], ridge[i], 0.055);
  }

  // Отделен четирискатен покрив на северния ризалит и два квадратни светлинника.
  P.hip('roof', -1.1, 43.30, EAVE, 26.0, 15.8, 2.95, 10.1, 2.2);
  for (const y of [-20, 14.7]) {
    const half = 6.26;
    const height = 1.23;
    const base = RIDGE + 0.26;
    P.box('flashing', -0.7, y, RIDGE, 13.0, 13.0, 0.26);
    P.hip('skylight', -0.7, y, base, half * 2, half * 2, height, 0.06, 0.06);
    const square = roofCorners({ west: -0.7 - half, east: -0.7 + half, south: y - half, north: y + half }, base + 0.025);
    const apex = [-0.7, y, base + height + 0.037];
    for (let i = 0; i < square.length; i++) {
      const a = square[i];
      const b = square[(i + 1) % square.length];
      P.rod('flashing', a, apex, 0.062);
      P.rod('seam', a, b, 0.065);
      for (const t of [0.25, 0.50, 0.75]) {
        const at = (p, q) => p.map((v, k) => v + (q[k] - v) * t);
        P.rod('seam', at(a, b), apex, 0.023);
        P.rod('seam', at(a, apex), at(b, apex), 0.027);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const y of spread(-37.1, 26.5, 23)) {
      P.box('flashing', side * 17.5, y, EAVE + 0.99, 1.32, 1.50, 0.38);
      P.hip('skylight', side * 17.5, y, EAVE + 1.37, 1.14, 1.31, 0.22, 0.93, 1.07);
    }
    for (const y of spread(-25.9, 19.8, 12)) P.box('plant', side * 9.7, y, RIDGE, 0.79, 0.92, 0.32);
  }
  for (const [x, y, w, d, h] of [[-5.8, -4.6, 6.7, 9.0, 1.43], [2.4, -4.7, 7.5, 8.0, 2.34], [4.1, 0.13, 8.1, 3.4, 2.72]]) {
    P.box('plant', x, y, RIDGE, w, d, h);
    P.box('flashing', x, y, RIDGE + h, w + 0.23, d + 0.23, 0.18);
  }
  for (const x of spread(-8.1, -3.55, 6)) {
    P.box('seam', x, -3.3, RIDGE + 1.43, 0.69, 3.40, 0.37);
    P.box('plant', x, -4.1, RIDGE + 1.80, 0.76, 1.69, 0.28);
  }
  P.box('plant', 10.8, 26.8, RIDGE, 3.05, 4.35, 1.75);
  P.box('flashing', 10.8, 26.8, RIDGE + 1.75, 3.29, 4.56, 0.18);
}

export function build() {
  const P = new Parts(palette);
  limestone(P.materials.wall);
  standingSeams(P.materials.roof);
  P.prism('mortar', [CORE], 0, BASE + 0.04);
  P.prism('wall', [PLAN], BASE, EAVE - BASE);
  P.prism('arcadeFloor', [PLAN], 0, 0.055);
  const walls = outline(P, PLAN);
  const south = walls[0];
  const court = walls[5];
  const north = walls[10];
  const westNorth = walls[13];
  const west = walls[15];
  const westSouth = walls[17];
  const entrances = [];

  for (const f of walls) {
    if (f === west) {
      const doors = spread(3.96, f.length - 3.56, 11);
      arcade(f, doors, 3.61, 2.13);
      order(f, spread(2.07, f.length - 2.12, 22), []);
      for (const u of doors.slice(0, 5)) awning(f, u);
      entrances.push([f, doors[0]]);
    } else if (f === south) {
      const doors = [4.12, 12.2, 18.68, 25.14, 31.56, 38.25];
      arcade(f, doors, 4.0, 2.15);
      order(f, spread(11.02, 31.10, 7), [3.15, 39.05], true);
      for (const u of doors.slice(1, 5)) awning(f, u);
      entrances.push([f, doors[1]], [f, doors[3]]);
    } else if (f === westNorth || f === westSouth) {
      const u = f.length * (f === westNorth ? 0.53 : 0.46);
      arcade(f, [u], 4.17, 2.27);
      lowerWindows(f, u, false);
      attic(f, u, 'corner');
    } else if (f === north) {
      officeEntrance(f);
    } else if (f === court || f.n[1] > 0.9 && f.length > 6) {
      courtFacade(f);
    } else {
      f.box('mortar', f.length / 2, -0.17, 0, f.length, 0.38, BASE);
      rustication(f, []);
      if (f.length > 6 && f.n[1] < -0.9) {
        lowerWindows(f, f.length / 2, false);
        attic(f, f.length / 2, 'corner');
      }
    }
    cornices(f, f !== court);
  }

  roof(P);
  const model = new THREE.Group();
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  model.add(body);
  if (typeof document !== 'undefined') {
    for (const [f, u] of entrances) {
      inscription(body, f, 'ЦУМ', u, 2.024, SPRING - 0.30, 0.54, 0.29, '#785451');
    }
  }
  return model;
}
