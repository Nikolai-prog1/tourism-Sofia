// Народен театър „Иван Вазов“. Мерки в метри от средата на предния
// ръб на стълбището. +Y сочи към Градската градина, сцената е към −Y.
import * as THREE from 'three';
import { ringsAround } from './frame.js?v=6785295';
import { Parts, inscription, lathe, spread } from './buildings/kit.js?v=6785295';
import { balconyDecor, capital, cartouche, chariot, cornerStatues, festoon, frieze, tympanum } from './theatre-sculpture.js?v=6785295';
import { hallRoof, hip, octagon, rearRoof, scales, stageRoof } from './theatre-roofs.js?v=6785295';

const AXIS = 50.5;
export const THEATRE_VIEW = { bearing: 114, pitch: 65, maxZoom: 19 };

const palette = {
  brick: '#983b38', wine: '#722a2b', rust: '#873431',
  granite: '#808384', plinth: '#a2a19d', stone: '#d5c9b8', ivory: '#ede5d7', shade: '#a49484',
  trim: '#c0b49f', dark: '#282326', wood: '#50302b',
  glass: { color: '#485f71', metalness: 0.18, roughness: 0.29 },
  sky: { color: '#7894a2', metalness: 0.19, roughness: 0.32 },
  gold: { color: '#e4a42c', metalness: 0.48, roughness: 0.32 },
  bronze: { color: '#575149', metalness: 0.36, roughness: 0.56 },
  patina: { color: '#6a6456', metalness: 0.4, roughness: 0.49 },
  roof: { color: '#738a78', metalness: 0.12, roughness: 0.69 },
  copper: { color: '#687e73', metalness: 0.24, roughness: 0.61 },
  joint: '#435951', edge: { color: '#586e61', metalness: 0.24, roughness: 0.51 },
  yew: '#315345', boxwood: '#526740',
};
const sides = [-1, 1];
const columns = [-9.84, -7.88, -2.63, 2.63, 7.88, 9.84];
const dentil = new THREE.BoxGeometry(1, 1, 1);
const shaft = lathe([[0.7, 0], [0.676, 0.22], [0.652, 2.6], [0.59, 6.32],
  [0.534, 9.11], [0.541, 9.28], [0.59, 9.32], [0.598, 9.42]], 32);
const base = lathe([[0.817, 0], [0.816, 0.081], [0.769, 0.097], [0.72, 0.163], [0.735, 0.208],
  [0.79, 0.25], [0.802, 0.321], [0.69, 0.396]], 24);
const bell = lathe([[0.56, 0], [0.613, 0.063], [0.585, 0.151], [0.643, 0.44],
  [0.79, 0.668], [0.748, 0.764], [0.81, 0.808]], 22);
const baluster = lathe([[0.081, 0], [0.081, 0.11], [0.052, 0.19], [0.083, 0.36],
  [0.046, 0.68], [0.054, 0.86], [0.084, 0.94], [0.084, 1]], 7);

function front(P, y, x = 0) {
  return P.wall([x, y], [x - 1, y]);
}

function side(P, x, y = 0) {
  return P.wall([x, y], [x, y + Math.sign(x)]);
}

// Корнизите застъпват стената отвътре. Долният пояс остава в сянка.
function cornice(P, x, y, w, d, z) {
  for (const [mat, offset, extra, h] of [['shade', 0, 0.32, 0.135], ['stone', 0.135, 0.57, 0.38],
    ['ivory', 0.515, 0.84, 0.117], ['trim', 0.632, 0.71, 0.2], ['ivory', 0.832, 1.18, 0.205],
    ['joint', 1.037, 1.26, 0.078]]) P.box(mat, x, y, z + offset, w + extra, d + extra, h);
}

function railing(f, u, o, z, width, h, count) {
  f.box('trim', u, o, z, width, 0.224, 0.104);
  f.box('stone', u, o, z + h - 0.12, width, 0.294, 0.12);
  f.box('shade', u, o, z + h, width + 0.064, 0.315, 0.048);
  const a = width / 2 - 0.093;
  for (const s of sides) f.box('stone', u + s * a, o, z + 0.1, 0.194, 0.219, h - 0.214);
  for (const x of spread(-a + 0.24, a - 0.24, count)) f.shape('stone', baluster, x + u, o, z + 0.1, [1, 1, h - 0.213]);
}

function pilaster(f, u, z, w, height, flutes = false) {
  f.box('stone', u, 0.117, z, w, 0.27, height);
  if (flutes) {
    for (let k = -2; k <= 2; k++) f.box('trim', u + k * w / 6, 0.258, z + 0.34, w / 13, 0.025, height - 1.14);
    capital(f, u, 0.34, z + height - 0.396, w + 0.29);
  }
  for (const [dz, dw, h] of [[0, 0.13, 0.23], [0.23, 0.066, 0.092], [height - 0.17, 0.22, 0.176]]) {
    f.box('ivory', u, 0.164, z + dz, w + dw, 0.357, h);
  }
}

// Фугите на рустираната зидария са под дълбочината на касите.
function joints(f, u, w, z, top, pitch = 0.39) {
  for (let h = z; h < top; h += pitch) f.box('wine', u, 0.009, h, w, 0.023, 0.032);
}

function sash(f, u, z, w, h, mat = 'stone') {
  f.box('dark', u, 0.048, z - 0.059, w + 0.12, 0.076, h + 0.129);
  f.box('glass', u, 0.087, z, w, 0.043, h);
  f.box('sky', u, 0.113, z + h * 0.689, w, 0.027, h * 0.311);
  for (const s of sides) f.box(mat, u + s * (w / 2 + 0.088), 0.089, z - 0.086, 0.155, 0.206, h + 0.192);
  f.box('trim', u, 0.151, z, 0.069, 0.07, h);
  f.box('trim', u, 0.151, z + h * 0.681, w, 0.081, 0.09);
  f.box(mat, u, 0.117, z + h, w + 0.34, 0.241, 0.136);
  f.box(mat, u, 0.156, z - 0.18, w + 0.45, 0.362, 0.154);
}

function archedBay(f, u, z, w, h, door = false) {
  const spring = z + h - w / 2;
  const frame = door ? 'wood' : 'trim';
  f.arch('shade', u, z - 0.094, w + 0.69, h + 0.44, 0, 0.112);
  f.arch('stone', u, z - 0.061, w + 0.532, h + 0.323, 0.11, 0.141);
  f.archFrame('ivory', u, z, w + 0.039, h + 0.02, 0.078, 0.245, 0.077);
  f.arch('dark', u, z, w, h, 0.25, 0.018);
  f.arch(door ? 'glass' : 'sky', u, z + 0.069, w - 0.24, h - 0.194, 0.263, 0.024);
  f.box(door ? 'wood' : 'glass', u, 0.298, z, w - 0.182, 0.026, spring - z);
  for (let i = -2; i <= 2; i++) {
    const dx = i * (w - 0.316) / 5;
    const rise = Math.sqrt((w / 2 - 0.12) ** 2 - dx * dx);
    f.box(frame, u + dx, 0.332, spring, 0.052, 0.057, rise);
  }
  f.box(frame, u, 0.33, spring - 0.059, w, 0.086, 0.134);
  f.box(frame, u, 0.33, spring + w * 0.195, w * 0.827, 0.063, 0.064);
  if (!door) {
    f.box('sky', u, 0.317, spring - 0.816, w - 0.166, 0.021, 0.775);
    f.box(frame, u, 0.344, spring - 0.919, w, 0.091, 0.148);
    f.segment(frame, u, spring - 0.801, 0.524 * w, 0.126, 0.114, 0.321, 0.061);
  }
  for (const s of sides) {
    const x = u + s * (w / 2 + 0.153);
    f.box('ivory', x, 0.216, spring - 0.142, 0.413, 0.342, 0.19);
    f.box('stone', x, 0.26, z, 0.161, 0.173, spring - z - 0.142);
    if (door) {
      f.box('glass', u + s * w * 0.217, 0.333, z + 0.921, w * 0.364, 0.086, spring - z - 1.21);
      f.box('dark', u + s * w * 0.217, 0.331, z + 0.152, w * 0.35, 0.079, 0.63);
      f.box('wood', u + s * w * 0.217, 0.374, z + 0.22, w * 0.295, 0.048, 0.496);
      f.box('bronze', u + s * 0.109, 0.391, z + 0.984, 0.091, 0.042, 0.538);
      f.box('gold', u + s * 0.109, 0.469, z + 1.02, 0.041, 0.043, 0.46);
      for (const dz of [1.052, 1.45]) f.box('gold', u + s * 0.109, 0.436, z + dz, 0.054, 0.082, 0.053);
      for (const dz of [0.263, 0.642]) f.box('bronze', u + s * w * 0.217, 0.403, z + dz, w * 0.25, 0.027, 0.032);
    } else {
      f.box(frame, u + s * w * 0.258, 0.337, z, 0.113, 0.081, spring - z);
      f.box('stone', u + s * w * 0.258, 0.378, z, 0.036, 0.025, spring - z);
      f.box('ivory', x, 0.358, z + 0.123, 0.083, 0.048, spring - z - 0.265);
    }
  }
  f.box(frame, u, 0.338, z, 0.093, 0.101, spring - z);
  if (door) f.box('wood', u, 0.346, spring - 0.285, w, 0.092, 0.224);
  f.box('stone', u, 0.248, z - 0.17, w + 0.773, 0.518, 0.172);
  f.panel('ivory', [[-0.101, z + h - 0.035], [0.101, z + h - 0.035],
    [0.195, z + h + 0.414], [-0.195, z + h + 0.414]], 0.229, 0.176, u);
}

// Каменно стълбище с по-нисък първи ред и плътни странични бордове.
function entrance(P) {
  const f = front(P, -6.21);
  P.box('brick', 0, -7.86, 0.21, 17.54, 3.3, 13.95);
  f.box('stone', 0, 0.039, 1.226, 16.138, 0.104, 1.294);
  f.box('trim', 0, 0.071, 2.507, 16.146, 0.128, 0.076);
  f.box('stone', 0, 0.063, 12.89, 15.9, 0.287, 0.502);
  P.box('granite', 0, -3.711, 0.119, 21.64, 5.057, 1.028);
  P.box('plinth', 0, -3.711, 1.146, 21.76, 5.167, 0.105);
  for (let j = 0; j < 7; j++) {
    const y = 0.733 - j * 0.286, h = (j + 1) * 0.174;
    P.box('granite', 0, y, 0, 18.33, 0.292, h);
    P.box('plinth', 0, y, h, 18.34, 0.327, 0.034);
  }
  for (const s of sides) {
    P.box('granite', 10.376 * s, -2.146, 0.134, 2.67, 3.662, 1.101);
    P.box('plinth', 10.376 * s, -2.187, 1.235, 2.714, 3.72, 0.121);
    for (let j = 0; j < 3; j++) {
      P.box('granite', s * 9.633, 0.651 - 0.456 * j, 0, 1.091, 0.491, 0.429 + j * 0.403);
      P.box('plinth', s * 9.633, 0.651 - 0.456 * j, 0.412 + j * 0.403, 1.14, 0.515, 0.056);
    }
    for (const x of [6.8, 8.86]) pilaster(f, s * x, 1.27, 0.88, 11.96, true);
  }
  for (const u of [-5.26, 0, 5.26]) {
    archedBay(f, u, 1.25, 2.12, 4.06, true);
    archedBay(f, u, 6.541, 2.687, 5.593);
    for (const s of sides) {
      f.box('dark', u + s * 0.364, 0.221, 12.941, 0.623, 0.057, 0.361);
      for (const dz of [13.026, 13.156]) f.box('bronze', u + s * 0.364, 0.253, dz, 0.624, 0.03, 0.037);
    }
    f.box('shade', u, 0.491, 5.993, 3.181, 1.031, 0.293);
    f.box('ivory', u, 0.52, 6.286, 3.46, 1.106, 0.224);
    railing(f, u, 0.937, 6.51, 3.354, 0.929, 11);
    for (const i of sides) {
      f.box('stone', u + i * 1.55, 0.601, 6.5, 0.16, 0.71, 0.907);
      f.box('trim', u + i * 1.32, 0.322, 5.716, 0.32, 0.544, 0.284);
    }
    balconyDecor(f, u);
  }
  for (const u of [-2.63, 2.63]) pilaster(f, u, 1.269, 0.89, 11.96, true);
  for (const u of columns) {
    const y = -1.99;
    P.box('granite', u, y, 0.145, 1.833, 1.841, 2.223);
    P.box('stone', u, y, 2.368, 1.716, 1.716, 0.125);
    P.at('ivory', base, u, y, 2.492);
    P.at('ivory', shaft, u, y, 2.887);
    P.at('stone', bell, u, y, 12.305);
    for (const s of sides) {
      capital(P.wall([u, y + s * 0.68], [u - s, y + s * 0.68]), 0, 0, 12.852, 1.57);
      capital(P.wall([u + s * 0.68, y], [u + s * 0.68, y + s]), 0, 0, 12.852, 1.57);
    }
    P.box('bronze', u, -1.034, 1.324, 0.244, 0.143, 0.174);
    P.box('ivory', u, -0.956, 1.353, 0.172, 0.031, 0.109);
    P.box('ivory', u, y, 13.11, 1.666, 1.666, 0.183);
    P.box('shade', u, y, 13.292, 1.745, 1.745, 0.099);
  }
  // Касети на тавана в портика.
  P.box('shade', 0, -3.684, 13.38, 21.556, 5.487, 0.361);
  for (const u of [-8.85, -5.26, 0, 5.26, 8.85]) {
    const w = Math.abs(u) > 8 ? 1.786 : 4.87;
    for (const y of [-3.264, -5.158]) {
      P.box('trim', u, y, 13.307, w - 0.159, 1.603, 0.084);
      P.box('stone', u, y, 13.268, w - 0.365, 1.419, 0.045);
      P.column('bronze', u, y, 13.184, 0.301, 0.089);
      P.column('ivory', u, y, 13.154, 0.239, 0.039);
    }
  }
}

// Ниските лехи заемат уширенията на цокъла от двете страни на входа.
function planting(P) {
  const bush = new THREE.IcosahedronGeometry(1, 4);
  const p = bush.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 1 - 0.23 * z + 0.11 * Math.sin(37 * x + 24 * y - 16 * z) + 0.083 * Math.sin(48 * z + 18 * x);
    p.setXYZ(i, r * x, r * y, z + 0.038 * Math.sin(x * 41 - y * 62));
  }
  bush.computeVertexNormals();
  for (const s of sides) {
    const bed = (inset) => [octagon(15.191 * s, -6.325, 4.997 - inset, 4.982 - inset, 0.727)];
    P.prism('plinth', bed(0), 0.134, 0.221);
    P.prism('boxwood', bed(0.26), 0.349, 0.094);
    P.at('yew', bush, 15.03 * s, -6.263, 2.523, [1.341, 1.452, 2.326]);
    P.at('yew', bush, 16.308 * s, -7.199, 1.47, [0.834, 0.839, 1.349]);
    P.at('boxwood', bush, 13.893 * s, -5.216, 1.329, [1.07, 0.914, 1.217]);
    P.at('yew', bush, 15.284 * s, -4.958, 0.996, [1.101, 0.912, 0.899]);
    P.at('boxwood', bush, 16.674 * s, -5.794, 0.841, [0.821, 1.035, 0.702]);
  }
  P.owned.push(bush);
}

function pediment(P) {
  // Антаблеманът стъпва върху шестте капитела, акцентите са в двата края на надписа.
  for (const [mat, z, width, offset, h] of [['ivory', 13.701, 21.715, 0.774, 0.197],
    ['trim', 13.898, 21.53, 0.88, 0.098], ['stone', 13.996, 21.48, 0.892, 0.953],
    ['ivory', 14.949, 21.676, 0.798, 0.113], ['shade', 15.062, 21.787, 0.728, 0.302],
    ['stone', 15.364, 22.621, 0.426, 0.277], ['ivory', 15.641, 23.243, 0.269, 0.182],
    ['shade', 15.823, 23.324, 0.205, 0.091]]) {
    P.box(mat, 0, -(6.482 + offset) / 2, z, width, 6.482 - offset, h);
  }
  const f = front(P, -0.892);
  frieze(f);
  for (const u of spread(-10.31, 10.31, 21)) f.box('ivory', u, 0.284, 15.143, 0.462, 0.416, 0.226);
  for (const u of spread(-10.573, 10.573, 94)) f.box('trim', u, 0.194, 15.058, 0.132, 0.124, 0.1);
  // Тимпан, три пояса по наклонените стрехи и два реда зъбци.
  const g = front(P, -0.696);
  g.gable('stone', 0, 15.91, 23.265, 5.319, -0.355, 0.388);
  g.gable('shade', 0, 15.923, 21.49, 4.666, 0.03, 0.047);
  for (const s of sides) {
    for (const [mat, x, z, h, out] of [['trim', 10.77, 15.92, 0.102, 0.25],
      ['stone', 11.24, 15.912, 0.262, 0.397], ['ivory', 11.68, 15.953, 0.146, 0.586],
      ['edge', 11.74, 16.106, 0.097, 0.609]]) {
      const top = 15.91 + 0.443 * x;
      g.panel(mat, [[0, top], [s * x, z], [s * x, z + h], [0, top + h]], -0.054, out);
    }
    for (let i = 0; i < 10; i++) {
      const x = 0.49 + i * 1.051;
      g.box('stone', x * s, 0.173, 20.591 - 0.443 * x, 0.449, 0.438, 0.265);
    }
    for (let j = 0; j < 47; j++) {
      const x = 0.103 + j * 0.217;
      g.box('trim', x * s, 0.126, 20.437 - 0.443 * x, 0.108, 0.224, 0.164);
    }
  }
  tympanum(elevated(front(P, -0.618), 15.976));
  return (body) => inscription(body, f, 'Н А Р О Д Е Н   Т Е А Т Ъ Р · И В А Н   В А З О В ·', 0,
    0.047, 14.441, 13.18, 1.074, '#332d2a', '500 52px Arial, sans-serif');
}

// Кулите преминават от правоъгълна основа към осмоъгълник. Върху всяка
// широка страна има прозорец с плитка арка, над нея фронтон и гирлянди.
function tower(P, s) {
  const x = 10.434 * s, y = -7.33;
  const w = 5.745, cut = 1.074;
  const rings = (delta) => [octagon(x, y, w + delta, w + delta, cut + delta * 0.28)];
  P.box('brick', x, -6.79, 0.134, 5.17, 5.873, 13.46);
  P.box('granite', x, -6.79, 0.13, 5.28, 5.97, 1.208);
  const lower = front(P, -3.853, x);
  joints(lower, 0, 5.17, 1.56, 13.34);
  joints(side(P, x + s * 2.585, -6.53), 0, 5.352, 1.56, 13.359);
  sash(lower, 0, 6.218, 1.892, 2.753);
  sash(lower, 0, 9.365, 1.892, 2.81);
  railing(lower, 0, 0.377, 6.216, 2.396, 0.746, 8);
  lower.box('ivory', 0, 0.263, 9.02, 2.211, 0.166, 0.572);
  P.box('stone', x, -6.79, 13.437, 5.406, 6.126, 0.883);
  cornice(P, x, -6.79, 5.372, 6.132, 14.32);
  P.prism('brick', rings(0), 15.414, 8.361);
  for (const [mat, z, delta, h] of [['ivory', 15.448, 0.24, 0.16], ['stone', 19.933, 0.179, 0.168],
    ['trim', 20.498, 0.23, 0.34], ['ivory', 20.838, 0.569, 0.196], ['stone', 23.578, 0.242, 0.2],
    ['ivory', 23.778, 0.462, 0.177], ['joint', 23.955, 0.489, 0.095]]) {
    P.prism(mat, rings(delta), z, h);
  }
  const ring = rings(0)[0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const f = P.wall([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b);
    if (i % 2) {
      joints(f, 0, f.length * 2, 15.947, 19.929, 0.414);
      cartouche(f, 0, 0.097, 19.087, 0.371, 'trim');
      f.box('stone', 0, 0.059, 21.32, 0.618, 0.154, 2.24);
      continue;
    }
    for (const j of sides) pilaster(f, j * 1.469, 15.597, 0.404, 5.078);
    f.segment('stone', 0, 15.846, 2.016, 3.684, 0.341, 0.012, 0.149);
    f.segment('glass', 0, 16.024, 1.681, 3.349, 0.298, 0.135, 0.069);
    f.box('trim', 0, 0.218, 16.032, 0.108, 0.081, 3.342);
    f.box('trim', 0, 0.218, 18.515, 1.661, 0.082, 0.132);
    railing(f, 0, 0.27, 15.631, 2.279, 0.604, 7);
    for (const j of sides) festoon(f, 'ivory', j * 0.481, 0.131, 19.723, 0.86, 0.18, 0.068);
    f.segment('stone', 0, 20.996, 4.132, 1.381, 1.332, 0.021, 0.281);
    f.segment('shade', 0, 21.042, 3.642, 1.123, 1.07, 0.297, 0.071);
    f.segment('wine', 0, 21.08, 3.381, 0.953, 0.927, 0.361, 0.043);
    // Зъбците следват вътрешната дъга на люнета.
    for (let j = -8; j <= 8; j++) {
      const a = j * 0.123;
      const m = f.matrix(1.946 * Math.sin(a), 0.425, 20.171 + 1.948 * Math.cos(a));
      m.multiply(new THREE.Matrix4().makeRotationY(a)).scale(new THREE.Vector3(0.103, 0.126, 0.174));
      P.add('stone', dentil, m);
    }
    cartouche(f, 0, 0.449, 21.521, 0.347);
    for (const j of sides) {
      festoon(f, 'ivory', 0.871 * j, 0.426, 21.471, 0.891, 0.223, 0.063);
      f.box('ivory', 1.713 * j, 0.137, 21.919, 0.202, 0.355, 1.641);
    }
    for (let j = -2; j <= 2; j++) festoon(f, 'ivory', j * 0.756, 0.153, 23.43, 0.756, 0.54, 0.079);
  }
  scales(P, x, y, 24.05, 5.974, 5.974, 1.167, 1.139, 1.576, 7);
  P.box('edge', x, y, 25.548, 3.903, 3.91, 0.193);
  chariot(elevated(front(P, y, x), 25.766), -s);
}

function elevated(f, h) {
  // Запазва осите и посоката на стената за местните координати на скулптурата.
  return Object.assign(Object.create(f), { matrix: (u, o, z) => f.matrix(u, o, z + h) });
}

function auditorium(P) {
  P.box('brick', 0, -22.58, 0.135, 34.04, 26.544, 13.435);
  P.box('plinth', 0, -22.58, 0.125, 34.237, 26.643, 1.045);
  cornice(P, 0, -22.58, 34.189, 26.606, 13.44);
  for (const s of sides) {
    // Малкото крило към градината, с двойка пиластри на външния ъгъл.
    const wing = front(P, -9.308, s * 14.815);
    archedBay(wing, 0, 6.167, 1.761, 4.524);
    sash(wing, 0, 1.921, 1.445, 2.409, 'rust');
    railing(wing, 0, 0.4, 6.102, 2.297, 0.788, 8);
    cartouche(wing, 0, 0.133, 11.61, 0.292);
    for (const u of [1.077, 1.901]) pilaster(wing, -s * u, 1.124, 0.579, 11.16, true);
    wing.box('stone', -s * 0.169, 0.127, 12.288, 4.67, 0.385, 1.159);
    wing.box('ivory', -s * 0.17, 0.241, 13.206, 4.746, 0.537, 0.146);
    railing(wing, 0.166 * s, 0.087, 14.554, 2.513, 0.586, 8);
    wing.box('stone', -s * 1.422, 0.02, 14.554, 1.109, 0.6, 0.692);
    wing.box('ivory', -s * 1.422, 0.02, 15.246, 1.217, 0.707, 0.087);
    const f = side(P, s * 17.02, -17.089);
    joints(f, 0, 15.58, 1.233, 4.992);
    for (const u of [-5.64, -1.88, 1.88, 5.64]) {
      archedBay(f, u, 6.14, 1.826, 4.665);
      sash(f, u, 1.917, 1.357, 2.284);
      railing(f, u, 0.376, 6.064, 2.338, 0.788, 8);
    }
    for (const u of [-7.404, -3.76, 0, 3.76, 7.404]) pilaster(f, u, 1.164, 0.617, 11.203, true);
    f.box('stone', 0, 0.093, 12.367, 15.871, 0.28, 1.09);
    f.box('ivory', 0, 0.164, 5.579, 15.871, 0.364, 0.136);
    for (const u of spread(-7.431, 7.431, 17)) f.box('stone', u, 0.237, 13.327, 0.276, 0.426, 0.211);
    // Кадастърът е асиметричен при страничните входове.
    const x = s > 0 ? 22.015 : -17.56, w = Math.abs(x) - 13;
    P.box('rust', x - s * w / 2, -30.036, 0.141, w, 10.33, 13.513);
    cornice(P, x - s * w / 2, -30.036, w, 10.35, 13.44);
    hip(P, x - s * w / 2, -30.036, 14.554, w + 0.273, 10.813, 1.716, 0.12, 4.388);
    const entry = side(P, x, -30.036);
    joints(entry, 0, 10.31, 0.53, 5.68);
    for (const u of [-3.319, 0, 3.319]) {
      archedBay(entry, u, 6.156, 1.878, 4.766);
      if (u) sash(entry, u, 1.619, 1.39, 2.661);
      else archedBay(entry, u, 0.355, 2.136, 4.033, true);
    }
    for (const u of [-4.786, -1.721, 1.721, 4.786]) pilaster(entry, u, 0.376, 0.592, 12.828);
    entry.box('plinth', 0, 0.535, 0.112, 3.36, 1.176, 0.25);
    if (s > 0) {
      const ret = front(P, -24.87, 19.611);
      for (const u of [-1.17, 1.17]) {
        sash(ret, u, 1.916, 1.148, 2.476);
        sash(ret, u, 6.169, 1.18, 4.02);
      }
    }
  }
  hallRoof(P);
}

// Сценичната кула е по-висока от колесниците. Широките червени полета
// под фриза са глухи. Горните розети се редуват с бели пиластри.
function stage(P) {
  P.box('brick', 0, -46.865, 0.145, 21.971, 23.152, 20.665);
  P.box('rust', 0, -51.55, 16.002, 21.882, 24.085, 13.616);
  cornice(P, 0, -51.55, 21.867, 24.085, 29.505);
  P.box('brick', 0, -37.46, 14.129, 18.577, 4.646, 8.484);
  cornice(P, 0, -37.466, 18.615, 4.647, 22.478);
  P.hip('edge', 0, -37.479, 23.593, 18.768, 4.608, 0.791, 15.36, 0.153);
  const attic = front(P, -35.136);
  for (const x of spread(-6.984, 6.984, 8)) {
    attic.box('dark', x, 0.063, 21.327, 1.277, 0.146, 0.978);
    for (const s of sides) attic.box('stone', x + s * 0.689, 0.116, 21.306, 0.12, 0.242, 0.99);
  }
  for (const s of sides) {
    const t = P.wall([0, -51.55 + s * 12.0425], [-s, -51.55 + s * 12.0425]);
    const g = side(P, s * 10.941, -51.55);
    for (const [f, w] of [[t, 21.882], [g, 24.085]]) {
      for (const sign of sides) joints(f, sign * (w * 0.5 - 1.976), 3.951, 22.15, 26.673, 0.38);
      f.box('wine', 0, 0.022, 21.841, w, 0.063, 0.152);
      f.box('trim', 0, 0.062, 21.993, w, 0.179, 0.126);
      for (const u of spread(-6.181, 6.181, 5)) pilaster(f, u, 22.107, 0.457, 4.839);
      f.box('stone', 0, 0.092, 26.748, w, 0.336, 0.196);
      f.box('stone', 0, 0.133, 28.616, w, 0.434, 0.894);
      f.box('ivory', 0, 0.176, 28.526, w + 0.411, 0.44, 0.145);
      const span = (w - 0.694) / 8;
      for (let i = 0; i <= 8; i++) {
        const u = (i - 4) * span;
        pilaster(f, u, 26.934, 0.299, 1.595);
        if (i === 8) break;
        if (f === t || i === 0 || i === 7) {
          f.box('stone', u + span / 2, 0.031, 26.985, span - 0.357, 0.126, 1.494);
          festoon(f, 'trim', u + span / 2, 0.178, 28.199, span - 0.656, 0.953, 0.098);
        } else cartouche(f, u + span / 2, 0.164, 27.743, 0.51);
      }
    }

    // Двете странични сценични крила, с бели скулптурни групи върху ъглите.
    const x = 17.251 * s, y = -46.56;
    P.box('brick', x, y, 0.127, 12.742, 22.56, 20.431);
    cornice(P, x, y, 12.764, 22.578, 20.555);
    P.box('wine', x, y, 0.135, 13.035, 22.603, 1.18);
    const outer = side(P, 23.622 * s, y);
    const face = front(P, -35.28, x);
    for (const [f, width, n] of [[outer, 22.552, 6], [face, 12.732, 3]]) {
      joints(f, 0, width, 1.646, 4.666);
      for (const z of [1.328, 4.85, 15.643, 19.857]) f.box('trim', 0, 0.11, z, width, 0.278, 0.153);
      const step = (width - 0.767) / n;
      for (let i = 0; i <= n; i++) {
        const u = (i - n / 2) * step;
        f.box('rust', u, 0.051, 5.005, 0.629, 0.16, 10.605);
        pilaster(f, u, 15.812, 0.464, 4.71);
        if (!i) continue;
        const mid = u - step / 2;
        if (f === outer || (s < 0 && mid > 2.67)) {
          sash(f, mid, 2.132, 1.223, 1.912, 'rust');
          sash(f, mid, 5.969, 1.537, 3.445);
          sash(f, mid, 10.967, 1.537, 3.442);
        }
        f.box('wine', mid, 0.038, 16.79, 1.614, 0.104, 2.421);
        f.box('brick', mid, 0.102, 16.906, 1.409, 0.071, 2.189);
        cartouche(f, mid, 0.156, 18.073, 0.417);
      }
    }
    const rear = P.wall([x, -57.84], [x + 1, -57.84]);
    for (const u of [-4.18, 0, 4.18]) sash(rear, u, 17.231, 1.341, 2.134);
    for (const u of spread(-5.963, 5.963, 4)) pilaster(rear, u, 16.719, 0.45, 3.817);
    rear.box('trim', 0, 0.121, 16.503, 12.73, 0.37, 0.227);
    const perch = 21.73 * s;
    P.box('stone', perch, -36.387, 21.586, 2.827, 2.143, 0.446);
    cornerStatues(elevated(front(P, -36.339, perch), 22.036), s);
  }
  stageRoof(P);
}

// Късите задни стени имат само една ос с прозорци. Между двете
// четириетажни крила е покритият служебен вход, отворен към двора.
function serviceWing(f, length, count, end = false) {
  joints(f, 0, length, 1.116, 4.146, 0.465);
  for (const z of [4.227, 12.379, 13.216]) f.box('trim', 0, 0.079, z, length, 0.275, 0.151);
  f.box('plinth', 0, 0.049, 0.122, length, 0.171, 1.078);
  const step = (length - 0.634) / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5 - count / 2) * step;
    if (i === 0 || i === count - 1 || (end && (i === 1 || i === 3))) {
      const x = i === count - 1 || (end && i === 3) ? u + step / 2 : u - step / 2;
      for (const [z, h] of [[4.39, 7.975], [13.375, 2.311]]) {
        f.box('rust', x, 0.082, z, 0.622, 0.198, h);
        joints(f.wall(x - 0.31, 0.18, x + 0.31, 0.18), 0.31, 0.62, z, z + h, 0.402);
      }
    }
    if (end && i !== 2) continue;
    f.box('dark', u, 0.096, 0.276, 0.832, 0.064, 0.53);
    sash(f, u, 1.894, 0.912, 1.664, 'rust');
    for (const z of [4.838, 8.983]) sash(f, u, z, 1.307, 2.584);
    if (!end) sash(f, u, 13.711, 1.04, 1.56, 'rust');
  }
}

function backstage(P) {
  P.box('rust', 0.166, -65.25, 0.132, 17.496, 14.091, 16.154);
  P.box('joint', 0.166, -65.249, 16.286, 17.838, 14.428, 0.336);
  hip(P, 0.166, -66.05, 16.622, 17.496, 12.756, 1.076, 11.421, 0.971);
  const court = P.wall([0, -72.296], [1, -72.296]);
  const back = P.wall([0, -63.595], [1, -63.595]);
  for (const u of spread(-7.811, 7.811, 8)) sash(back, u, 18.052, 1.342, 2.436, 'trim');
  for (const s of sides) joints(back, s * 9.883, 2.093, 16.793, 21.888);
  for (const u of spread(-6.43, 6.43, 5)) {
    for (const z of [4.837, 8.984, 13.23]) sash(court, u, z, 1.276, 2.257);
    court.box('dark', u, 0.048, 0.125, 2.424, 0.106, 3.48);
    court.box('glass', u, 0.13, 0.394, 2.179, 0.078, 2.984);
    court.box('trim', u, 0.186, 0.358, 0.089, 0.089, 3.058);
  }
  court.box('trim', 0, 1.873, 3.64, 16.286, 3.901, 0.326);
  court.box('edge', 0, 1.943, 3.967, 16.497, 4.118, 0.141);
  for (const u of spread(-7.805, 7.805, 6)) court.box('plinth', u, 3.492, 0.14, 0.47, 0.47, 3.504);
  for (const s of sides) {
    const x = 0.169 + s * 14.493;
    P.box('brick', x, -71.36, 0.128, 13.014, 27.46, 15.435);
    cornice(P, x, -71.36, 13.052, 27.462, 15.554);
    serviceWing(side(P, x + s * 6.507, -71.36), 27.45, 10);
    serviceWing(P.wall([x, -85.09], [x + 1, -85.09]), 13.012, 5, true);
    serviceWing(P.wall([x - s * 6.507, -78.689], [x - s * 6.507, -78.689 - s]), 12.795, 5);
    rearRoof(P, x);
  }
}

export function buildNationalTheatre(footprint, project) {
  const plan = ringsAround(footprint.rings, footprint.at, project, AXIS);
  const y0 = Math.max(...plan[0].map(([, y]) => y));
  const edge = plan[0].filter(([, y]) => y > y0 - 0.85).map(([x]) => x);
  const x0 = (Math.min(...edge) + Math.max(...edge)) / 2;
  const P = new Parts(palette);
  P.prism('granite', plan.map((ring) => ring.map(([x, y]) => [x - x0, y - y0])), 0, 0.145);
  auditorium(P);
  stage(P);
  backstage(P);
  for (const s of sides) tower(P, s);
  entrance(P);
  planting(P);
  const sign = pediment(P);
  const body = P.build({ indexed: true });
  sign(body);
  const a = THREE.MathUtils.degToRad(AXIS);
  body.rotation.z = a;
  body.position.set(Math.cos(a) * x0 - Math.sin(a) * y0, Math.sin(a) * x0 + Math.cos(a) * y0, 0);
  return new THREE.Group().add(body);
}
