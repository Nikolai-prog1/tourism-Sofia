// Дом № 1 на резиденция „Бояна“, днес Национален исторически музей.
// Планът е от КАИС, пропорциите на северната фасада са по две съвременни
// снимки, южният вход — по кадър 102, покривите — по ортоизображение.
import * as THREE from 'three';
import { building, inscription, spread } from './kit.js?v=6785295';

const AXIS = -11.8;
const WEST = -27.6, EAST = 27.6, SOUTH = -30.25, NORTH = 30.25;
const BALCONY = 2.85, SOFFIT = 9.65, EAVES = 13.72, ROOF = 16.5;
const CANOPY_W = 68.2, CANOPY_D = 74.4;

export const view = { bearing: 165, pitch: 65, maxZoom: 18.2 };

const palette = {
  stone: '#b7a587', trim: '#c4b598', pale: '#d3c8b3', seam: '#99886e',
  relief: '#aa9e83', reliefLight: '#c3b69a',
  timber: '#4d3628', slat: '#6f4a32', dark: '#282727', groundFrame: '#3d3932',
  glass: { color: '#4b5357', roughness: 0.26, metalness: 0.15 },
  glassShade: { color: '#323c40', roughness: 0.31, metalness: 0.12 },
  bronze: { color: '#645c42', roughness: 0.47, metalness: 0.38 },
  copper: '#66847c', copperSeam: '#4d6c65', copperDark: '#516963',
  paving: '#a29c8c', metal: '#767976',
  white: '#f0efea', green: '#178457', red: '#af3029',
};

function rectangle(x0, x1, y0, y1) {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function rectangleWalls(P, w, d) {
  const corners = rectangle(-w / 2, w / 2, -d / 2, d / 2);
  return corners.map((a, i) => P.wall(a, corners[(i + 1) % corners.length]));
}

// Прозорците са зад каменните ръбове. Делителите излизат пред стъклото.
function glazing(f, u, o, z, w, h, columns, transom, mat = 'glass') {
  f.box('dark', u, o - 0.075, z, w, 0.16, h);
  f.box(mat, u, o + 0.016, z + 0.06, w - 0.12, 0.04, h - 0.12);
  for (const x of spread(u - w / 2 + 0.034, u + w / 2 - 0.034, columns + 1)) {
    f.box('groundFrame', x, o + 0.055, z, 0.068, 0.09, h);
  }
  for (const level of [0.02, transom, h - 0.08]) {
    f.box('groundFrame', u, o + 0.055, z + level, w, 0.09, 0.065);
  }
}

function stoneFace(f, a, b, z, top, o = 0) {
  const w = b - a;
  f.box('stone', (a + b) / 2, o - 0.27, z, w, 0.54, top - z);
  // Тесни вертикални фуги в облицовката и два реда големи плочи.
  for (const u of spread(a, b, Math.ceil(w / 1.15) + 1).slice(1, -1)) {
    f.box('seam', u, o + 0.002, z, 0.012, 0.011, top - z);
  }
  for (const h of [2.77, 5.84]) {
    f.box('seam', (a + b) / 2, o + 0.002, z + h, w, 0.011, 0.013);
  }
}

// Квадратен елемент с отвор по средата. През решетката се вижда остъкляването.
const screenBlock = (() => {
  const outline = new THREE.Shape().setFromPoints(rectangle(-0.5, 0.5, -0.5, 0.5)
    .map(([u, z]) => new THREE.Vector2(u, z)));
  const hole = Array.from({ length: 28 }, (_, i) => {
    const angle = i * 2 * Math.PI / 28;
    return new THREE.Vector2(0.365 * Math.cos(angle), 0.365 * Math.sin(angle));
  });
  outline.holes.push(new THREE.Path(hole));
  return new THREE.ExtrudeGeometry(outline, { depth: 0.17, bevelEnabled: false })
    .rotateX(Math.PI / 2);
})();

function screen(f, u) {
  const width = 4.12, bottom = 0.37, height = 9.17;
  const dx = width / 5, dz = height / 12;
  glazing(f, u, -0.96, bottom, width + 0.12, height, 5, 2.38, 'glassShade');
  for (let row = 0; row < 12; row++) {
    const z = bottom + dz * (row + 0.5);
    for (let col = 0; col < 5; col++) {
      const x = u + (col - 2) * dx;
      f.shape('reliefLight', screenBlock, x, 0, z, [dx * 0.68, 1, dz * 0.75]);
      if (row < 11) f.box('trim', x, -0.075, z + dz * 0.36, 0.095, 0.15, dz * 0.28);
      if (col < 4) f.box('trim', x + dx / 2, -0.075, z - 0.047, dx * 0.36, 0.15, 0.094);
    }
    for (const s of [-1, 1]) f.box('trim', u + s * dx * 2.42, -0.075, z - 0.047, dx * 0.21, 0.15, 0.094);
  }
  f.box('trim', u, -0.01, 0, width + 0.13, 0.49, bottom);
}

// Релефите са плитки. Издадените линии следват завоите на орнамента.
function reliefLine(f, u, o, z, points, radius = 0.031) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, h]) => new THREE.Vector3(x, 0, h)));
  const geometry = new THREE.TubeGeometry(path, points.length * 3, radius, 5, false);
  f.parts.own('reliefLight', geometry, f.matrix(u, o, z));
}

const branch = [
  [0.1, 0.08], [0.1, 0.53], [0.04, 0.85], [-0.06, 0.94], [-0.16, 0.9],
  [-0.16, 0.73], [-0.17, 0.6], [-0.34, 0.61], [-0.41, 0.7], [-0.4, 0.78],
  [-0.33, 0.81], [-0.3, 0.72],
];
const scroll = [
  [0.6, 0.09], [0.57, 0.23], [0.44, 0.3], [0.25, 0.25], [0.22, 0.16],
  [0.33, 0.14], [0.38, 0.21],
];
const griffin = [
  [0.27, 0.06], [0.44, 0.24], [0.67, 0.31], [0.59, 0.48], [0.83, 0.6],
  [0.94, 0.91], [1.01, 1.04], [1.18, 1.09], [1.15, 0.98], [1.04, 0.93],
  [1.02, 0.76], [1.23, 0.67], [1.3, 0.55], [1.22, 0.36], [1.38, 0.16],
  [1.25, 0.07], [1.14, 0.19], [1.07, 0.36], [0.94, 0.29], [0.83, 0.1],
  [0.69, 0.06], [0.79, 0.35], [0.63, 0.23], [0.52, 0.1],
];

function balconyRelief(f, u, o, z, middle) {
  f.box('relief', u, o, z, 4.14, 0.28, 1.68);
  for (const x of [-1.97, 1.97]) f.box('pale', u + x, o + 0.13, z, 0.2, 0.18, 1.68);
  for (const h of [0, 1.43]) f.box('pale', u, o + 0.13, z + h, 3.78, 0.18, 0.25);
  for (const x of [-0.14, 0.14]) f.box('pale', u + x, o + 0.235, z + 0.96, 0.18, 0.24, 0.72);
  const face = o + 0.139;
  for (const s of [-1, 1]) {
    if (middle) {
      f.panel('reliefLight', griffin.map(([x, h]) => [s * (x + 0.14), z + 0.32 + h]), face, 0.053, u);
      reliefLine(f, u, face + 0.033, z + 0.32,
        [[0.86, 0.48], [0.67, 0.75], [0.53, 0.81], [0.5, 0.88], [0.58, 0.87], [0.66, 0.78], [0.74, 0.61]]
          .map(([x, h]) => [s * (x + 0.14), h]), 0.018);
      reliefLine(f, u, face + 0.026, z + 0.39,
        [[1.31, 0.35], [1.63, 0.43], [1.66, 0.72], [1.51, 0.84], [1.47, 0.93]]
          .map(([x, h]) => [s * x, h]));
    } else {
      for (const x0 of [-1.17, 1.17]) {
        reliefLine(f, u, face, z + 0.32, branch.map(([x, h]) => [x0 + s * x, h]));
        reliefLine(f, u, face, z + 0.33, scroll.map(([x, h]) => [x0 + s * x, h]));
      }
    }
    reliefLine(f, u, face, z + 0.3, [[0, 0], [s * 0.37, 0.27], [s * 0.34, 0.47], [0, 0.47]]);
    reliefLine(f, u, face, z + 0.38, [[0, 0], [s * 0.21, 0.19], [s * 0.17, 0.25], [0, 0.25]], 0.025);
  }
}

function doors(f, u, o, w) {
  glazing(f, u, o, 0.15, w, 2.75, 4, 2.19, 'glassShade');
  for (const x of [-0.14, 0.14]) f.box('bronze', u + x, o + 0.125, 0.96, 0.045, 0.065, 0.34);
  f.box('metal', u, o + 0.06, 0.13, w, 0.15, 0.045);
}

function entrance(f) {
  const middle = f.length / 2;
  const centers = spread(middle - 9.6, middle + 9.6, 5);
  for (const [a, b] of [[0, 7.04], [11.16, 15.6], [39.6, 44.04], [48.16, f.length]]) {
    stoneFace(f, a, b, 0.035, SOFFIT);
  }
  for (const s of [-1, 1]) screen(f, middle + s * 18.5);
  for (const u of spread(middle - 12, middle + 12, 6)) {
    f.box('stone', u, -0.24, 0, 0.52, 2.05, SOFFIT);
    f.box('trim', u, 0.82, BALCONY, 0.28, 0.24, SOFFIT - BALCONY);
  }
  for (const [i, u] of centers.entries()) {
    doors(f, u, -1.02, 4.18);
    glazing(f, u, -1.21, BALCONY + 0.24, 4.14, 5.89, 2, 1.82);
    f.box('trim', u, 0.025, BALCONY, 4.18, 1.93, 0.27);
    balconyRelief(f, u, 1.02, BALCONY + 0.24, i === 2);
    for (const x of [-1.95, 1.95]) f.box('groundFrame', u + x, -0.15, BALCONY + 1.35, 0.07, 2.02, 0.095);
    f.box('trim', u, 0.11, 8.55, 4.16, 2.24, 0.73);
    f.box('timber', u, 0.11, 8.51, 3.88, 2.04, 0.08);
    for (const x of spread(u - 1.86, u + 1.86, 14)) f.box('slat', x, 0.11, 8.49, 0.055, 1.99, 0.034);
  }
}

function side(f, count) {
  const margin = 4.25;
  const step = (f.length - margin * 2) / count;
  stoneFace(f, 0, margin, 0, SOFFIT);
  stoneFace(f, f.length - margin, f.length, 0, SOFFIT);
  for (let i = 0; i < count; i++) {
    const u = margin + (i + 0.5) * step;
    f.box('stone', u - step / 2, -0.26, 0, 0.59, 1.48, SOFFIT);
    glazing(f, u, -0.74, 0.36, step - 0.59, 2.55, 2, 1.92, 'glassShade');
    glazing(f, u, -0.8, 3.16, step - 0.58, 5.92, 3, 2.09, i % 3 ? 'glass' : 'glassShade');
    f.box('trim', u, -0.34, 2.86, step, 0.89, 0.3);
    f.box('trim', u, -0.27, 9.06, step, 0.69, 0.59);
  }
  f.box('stone', f.length - margin, -0.26, 0, 0.59, 1.48, SOFFIT);
}

function south(P, plan) {
  const arc = plan[0].filter(([x, y]) => Math.abs(x) < 10.4 && y < -30.2).sort((a, b) => a[0] - b[0]);
  // Каменните стойки стоят по дъгата, прозорците следват същите пет хорди.
  const ends = [[-10.2, SOUTH], ...[-6.3, -2.05, 2.05, 6.3].map((x) =>
    arc.reduce((nearest, point) => Math.abs(point[0] - x) < Math.abs(nearest[0] - x) ? point : nearest)),
  [10.2, SOUTH]];
  P.prism('trim', [ends], 2.72, 0.35);
  P.prism('stone', [ends], 8.41, SOFFIT - 8.41);
  for (let i = 1; i < ends.length; i++) {
    const f = P.wall(ends[i - 1], ends[i]);
    const u = f.length / 2;
    doors(f, u, -0.16, f.length - 0.45);
    glazing(f, u, -0.27, 3.08, f.length - 0.48, 5.31, 3, 1.58);
    f.box('trim', 0, 0, 0.04, 0.47, 0.68, SOFFIT - 0.04);
    f.box('trim', u, 0.055, 8.17, f.length - 0.48, 0.53, 0.58);
  }
  for (const f of [P.wall([WEST, SOUTH], ends[0]), P.wall(ends.at(-1), [EAST, SOUTH])]) {
    stoneFace(f, 0, 3.25, 0, SOFFIT);
    stoneFace(f, f.length - 3.25, f.length, 0, SOFFIT);
    for (const u of spread(5.05, f.length - 5.05, 3)) {
      glazing(f, u, -0.44, 0.27, 3.0, 3.28, 2, 2.47, 'glassShade');
      glazing(f, u, -0.58, 3.78, 3.0, 5.05, 2, 1.86);
      f.box('trim', u - 1.67, -0.22, 0.04, 0.4, 0.72, SOFFIT - 0.04);
    }
    f.box('stone', f.length / 2, -0.38, 3.54, f.length - 6.5, 0.67, 0.26);
    f.box('stone', f.length / 2, -0.38, 8.82, f.length - 6.5, 0.67, 0.83);
  }
}

function soffitBoards(f) {
  const strips = [];
  for (const u of spread(1.63, f.length - 1.63, Math.round(f.length / 0.38))) {
    const [a, b] = [u - 0.052, u + 0.052];
    const [inside, outside] = [-6.95, -1.55];
    for (const [x, o] of [[a, inside], [b, inside], [b, outside], [a, inside], [b, outside], [a, outside]]) {
      strips.push(...f.point(x, o), SOFFIT - 0.002);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(strips, 3));
  geometry.computeVertexNormals();
  f.parts.own('slat', geometry, new THREE.Matrix4());
}

function gallery(P) {
  const width = CANOPY_W - 3.1, depth = CANOPY_D - 3.1;
  P.box('timber', 0, 0, SOFFIT, width + 0.6, depth + 0.6, 0.18);
  P.box('trim', 0, 0, SOFFIT + 0.18, width + 0.54, depth + 0.54, 0.68);
  P.box('trim', 0, 0, 10.51, width + 0.14, depth + 0.14, 0.82);
  P.box('glass', 0, 0, 11.32, width, depth, EAVES - 11.32);
  P.box('timber', 0, 0, EAVES - 0.14, CANOPY_W, CANOPY_D, 0.16);
  P.box('pale', 0, 0, EAVES, CANOPY_W, CANOPY_D, ROOF - EAVES);
  P.box('copperSeam', 0, 0, ROOF - 0.03, CANOPY_W + 0.1, CANOPY_D + 0.1, 0.10);

  for (const [i, f] of rectangleWalls(P, width, depth).entries()) {
    const count = i % 2 ? 26 : 24;
    const step = f.length / count;
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * step;
      for (const du of [-0.125, 0.125]) f.box('timber', j * step + du, 0.14, 10.51, 0.16, 0.55, 3.1);
      if (j % 4 === 0) f.box('glassShade', u, 0.015, 11.34, step - 0.32, 0.03, 2.24);
    }
    f.box('timber', f.length, 0.14, 10.51, 0.2, 0.53, 3.1);
  }
  for (const f of rectangleWalls(P, CANOPY_W, CANOPY_D)) {
    // Надвесът носи тесни дървени дъски и фина ламаринена обшивка по челото.
    soffitBoards(f);
    for (const u of spread(0, f.length, Math.ceil(f.length / 1.45) + 1).slice(1, -1)) {
      f.box('trim', u, 0.002, EAVES + 0.07, 0.014, 0.011, ROOF - EAVES - 0.12);
    }
  }
}

function copperDeck(P, x, y, z, w, d, mat = 'copper') {
  P.box(mat, x, y, z, w, d, 0.12);
  for (const u of spread(x - w / 2, x + w / 2, Math.ceil(w / 0.85) + 1).slice(1, -1)) {
    P.box('copperSeam', u, y, z + 0.10, 0.023, d, 0.044);
  }
}

function roof(P) {
  copperDeck(P, 0, 0, ROOF + 0.08, CANOPY_W - 0.7, CANOPY_D - 0.7);
  P.box('stone', 0, 0.8, ROOF + 0.18, 35.6, 35, 1.7);
  copperDeck(P, 0, 0.8, 18.38, 36.0, 35.5, 'copperDark');
  P.box('pale', 0, 0.6, 18.49, 27.4, 26.4, 0.33);
  copperDeck(P, 0, 0.6, 18.82, 27.55, 26.55);
  for (const x of [-22.4, 22.4]) {
    P.box('copperDark', x, 0.1, ROOF + 0.2, 9.25, 31.7, 0.65);
    copperDeck(P, x, 0.1, 17.35, 9.35, 31.8);
    P.box('copperDark', x, 22.4, ROOF + 0.2, 14.14, 10.94, 0.35);
    copperDeck(P, x, 22.4, 17.05, 14.2, 11);
    P.box('copperDark', x, -22.55, ROOF + 0.2, 12.45, 12.75, 0.15);
    copperDeck(P, x, -22.55, 16.85, 12.5, 12.8, 'copperDark');
    for (const y of [-12.2, -7.3, -2.4, 2.5, 7.4, 12.3]) {
      P.column('copperSeam', x * 0.82, y, 17.48, 0.29, 0.31);
      P.box('metal', x * 0.82, y, 17.76, 0.45, 0.45, 0.12);
    }
    P.box('bronze', x, 23.8, 17.15, 12.1, 0.4, 1.02);
    for (const u of spread(x - 5.8, x + 5.8, 19)) P.box('slat', u, 24.03, 17.15, 0.105, 0.16, 1.02);
    for (const u of [x - 3.9, x + 4.6]) P.box('pale', u, 28.1, ROOF + 0.17, 5.4, 2.5, 1.1);
  }
  const rear = Array.from({ length: 25 }, (_, i) => {
    const angle = Math.PI * i / 24;
    return [9.5 * Math.cos(angle), -20.0 - 8.9 * Math.sin(angle)];
  });
  P.prism('copper', [rear], ROOF + 0.2, 0.32);
  const lip = rear.map(([x, y]) => [x * 0.98, -20 + (y + 20) * 0.98]);
  P.prism('copperSeam', [lip], ROOF + 0.51, 0.055);
  for (const x of [-10.2, -5.15, 0, 5.15, 10.2]) {
    P.box('pale', x, 20.25, ROOF + 0.2, 4.65, 1.42, 2.25);
    P.box('metal', x, 21.05, ROOF + 0.23, 0.45, 0.75, 0.23);
  }
  P.box('metal', 0, 27.4, ROOF + 0.18, 0.52, 0.52, 0.31);
  P.rod('metal', [0, 27.4, ROOF + 0.45], [0, 27.4, 23.1], 0.051);
  for (const [i, mat] of ['red', 'green', 'white'].entries()) {
    P.box(mat, -0.67, 27.4, 21.98 + i * 0.29, 1.25, 0.037, 0.29);
  }
}

function thresholds(P) {
  P.box('paving', 0, NORTH + 1.55, -0.13, 55.35, 3.15, 0.17);
  for (const x of spread(-27.55, 27.55, 39)) P.box('seam', x, NORTH + 1.55, 0.041, 0.021, 3.09, 0.006);
  P.box('pale', 0, NORTH + 0.11, -0.035, 23.4, 0.48, 0.17);
  for (const x of [-18.9, 18.9]) {
    for (let i = 0; i < 4; i++) P.box('trim', x, SOUTH - 1.8 + i * 0.33, -0.28 + i * 0.14, 5.5, 0.39, 0.15);
  }
}

function draw(P, plan) {
  P.prism('stone', plan, -0.67, 0.69);
  P.box('dark', 0, 0, 0, 52.75, 57.65, SOFFIT);
  thresholds(P);
  entrance(P.wall([EAST, NORTH], [WEST, NORTH]));
  side(P.wall([WEST, NORTH], [WEST, SOUTH]), 9);
  side(P.wall([EAST, SOUTH], [EAST, NORTH]), 9);
  south(P, plan);
  gallery(P);
  roof(P);

  return (body) => {
    // Фалцовете и фугите приемат сянката на надвеса. В картата на сенките
    // са под един тексел и ако хвърлят собствена сянка, се виждат като точки.
    const thin = new Set([P.materials.seam, P.materials.slat]);
    const copper = new Set([P.materials.copper, P.materials.copperDark, P.materials.copperSeam]);
    for (const mesh of body.children) {
      if (thin.has(mesh.material)) {
        mesh.receiveShadow = true;
        mesh.userData.shadowMarked = true;
      }
      if (copper.has(mesh.material)) {
        // Плоските листове и фалцовете са близо един до друг. При ниско
        // слънце картата на сенките оставя собствената им сянка като растер.
        mesh.castShadow = mesh.material !== P.materials.copperSeam;
        mesh.userData.shadowMarked = true;
      }
    }
    if (typeof document === 'undefined') return;
    const fascia = P.wall([CANOPY_W / 2, CANOPY_D / 2], [-CANOPY_W / 2, CANOPY_D / 2]);
    inscription(body, fascia, 'НАЦИОНАЛЕН ИСТОРИЧЕСКИ МУЗЕЙ',
      fascia.length / 2, 0.021, 15.09, 21.4, 2.12, '#3c3a34', 'bold 54px Arial, sans-serif');
  };
}

export const build = building(AXIS, palette, draw);
