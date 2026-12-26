// Пластиката на паметника на Левски. „relief“: портретът на апостола в лавров венец, счупеният фронтон с
// веригите и четирите рамки за надписи. „lamps“: чугунените канделабри в ъглите. +Y е към лицето.
import * as THREE from '../../../vendor/three/three.module.js';
import { leaf, part, ribbon, side } from './ornament.js?v=34edf107';
import { SIDES, button, head } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, ball, block, both, chain, ellipsoid, half, limb, loft, placed, pose, relief, torus } from './sculpt.js?v=34edf107';

const DARK = { ...BRONZE, deep: '#101312', base: '#343a36', high: '#737a70', patina: '#5f7a6c', amount: 0.3 };
const STONE = { deep: '#5b5348', base: '#a39787', high: '#c6bcac', patina: '#8b8274', amount: 0.25, roughness: 0.92, metalness: 0 };
const IRON = { ...BRONZE, deep: '#0c1110', base: '#26312d', high: '#59665f', patina: '#4c6a5e', amount: 0.25 };
const HALF = Math.PI / 2;
const LAMP = 6.9; // мястото на канделабрите е и в levski.js

/** Портретът: висок релеф до гърдите, с палто, жилетка и мустаци. */
function portrait() {
  const cast = new Cast(), disc = new Clay();
  disc.add(loft([[-0.03, 0, 0, 0.5, 0.5], [0.0, 0, 0, 0.5, 0.5], [0.012, 0, 0, 0.44, 0.44]], { round: 0.01 }));
  disc.add(torus([0, 0, 0.012], 0.475, 0.022), { k: 0.006 }).add(torus([0, 0, 0.012], 0.425, 0.01), { k: 0.004 });
  cast.add(disc.mesh(0.0125), pose([0, 0, 0], -HALF));
  const bust = new Clay();
  bust.add(ellipsoid([0, 0.02, -0.25], [0.235, 0.085, 0.13]));
  bust.add(chain([[-0.21, 0.02, -0.24, 0.05], [0, 0.03, -0.155, 0.055], [0.21, 0.02, -0.24, 0.05]], 5), { k: 0.03 });
  for (const s of SIDES) {
    bust.add(chain([[s * 0.05, 0.075, -0.125, 0.012], [s * 0.075, 0.1, -0.2, 0.017], [s * 0.03, 0.105, -0.31, 0.014]], 4), { k: 0.012, tone: 0.95 });
    bust.wire([[s * 0.09, 0.098, -0.17, 0.004], [s * 0.115, 0.094, -0.235, 0.004], [s * 0.075, 0.098, -0.3, 0.004]], 0.7);
    bust.add(chain([[s * 0.02, 0.09, -0.115, 0.008], [s * 0.055, 0.075, -0.1, 0.012], [s * 0.075, 0.03, -0.09, 0.012]], 4), { k: 0.008 });
  }
  bust.add(ellipsoid([0, 0.095, -0.13], [0.034, 0.016, 0.014]), { k: 0.008 });
  for (let i = 0; i < 4; i++) button(bust, pose([0.004, 0.112, -0.18 - 0.036 * i]), 0.0065);
  // Наметалото е прехвърлено през лявото рамо и пада косо пред гърдите.
  for (let i = 0; i < 6; i++) bust.add(chain([[-0.2 + 0.018 * i, 0.06, -0.15 - 0.012 * i, 0.02], [-0.11 + 0.03 * i, 0.098 - 0.004 * i, -0.235 - 0.012 * i, 0.021], [0.06 + 0.03 * i, 0.09, -0.3 + 0.012 * i, 0.019], [0.21, 0.04, -0.27 + 0.03 * i, 0.014]], 5), { k: 0.02 });
  bust.clip(both(both(half([0, -0.005, 0], [0, -1, 0]), half([0, 0, -0.335], [0, 0, -1])), ellipsoid([0, 0, 0.05], [0.4, 0.5, 0.42])));
  cast.add(bust.mesh(0.0078), pose([0, 0.005, 0.085]).scale(new THREE.Vector3(1.38, 1.3, 1.38)));
  for (let i = 0; i < 9; i++) cast.add(leaf(0.1, 0.045, 0.2), pose([-0.12 + 0.026 * i, 0.1, -0.27 - 0.018 * i], 0.5, 1.2 - 0.5 * (i % 3), 0.3 * (i % 2)));
  cast.add(head({ moustache: 0.6, hair: 'swept', gaunt: 0.12, brow: 0.12 }).clip(half([0, -0.03, 0], [0, -1, 0])).mesh(0.0054), pose([0, 0.03, 0.07], 0.02, 0, 0.12).scale(new THREE.Vector3(1.72, 1.45, 1.72)));
  return cast;
}

/** Брънки от верига по път: през една са завъртени на 90°. */
function shackle(cast, matrix, points, r = 0.036) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = Math.round(path.getLength() / (r * 1.62));
  const link = part(new THREE.TorusGeometry(r, r * 0.3, 6, 12).scale(1, 0.72, 1));
  for (let i = 0; i <= n; i++) {
    const p = path.getPointAt(i / n), t = path.getTangentAt(i / n), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), t);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), i % 2 ? HALF : 0));
    cast.add(link, matrix.clone().multiply(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1))), 0.95);
  }
}

/** Каменната украса над надписа: счупеният дъгов фронтон, раковината, факлите и вързаният плат. */
function crest() {
  const cast = new Cast(), c = new Clay();
  // Двете рамена на фронтона с яйцевиден орнамент.
  for (const s of SIDES) {
    const arc = (r, a) => [s * r * Math.sin(a), 0, r * Math.cos(a) - 0.33];
    for (const [r, t, y] of [[0.86, 0.045, 0.1], [0.79, 0.03, 0.075], [0.93, 0.032, 0.12]]) {
      c.add(chain(Array.from({ length: 6 }, (_, i) => { const [x, , z] = arc(r, 0.42 + i * 0.145); return [x, y, z, t]; }), 3), { k: 0.012 });
    }
    for (let i = 0; i < 13; i++) { const a = 0.05 + i * 0.1, x = s * 0.47 * Math.sin(a), z = 0.47 * Math.cos(a) + 0.02; c.add(ellipsoid([x, 0.05, z], [0.019, 0.032, 0.025]), { k: 0.003 }); }
    c.add(chain(Array.from({ length: 7 }, (_, i) => [s * 0.53 * Math.sin(i * 0.22), 0.045, 0.53 * Math.cos(i * 0.22) + 0.02, 0.026]), 3), { k: 0.006 });
    const [ex, , ez] = arc(0.86, 0.36);
    c.add(placed(torus([0, 0, 0], 0.07, 0.036), pose([ex, 0.1, ez], HALF)), { k: 0.01 }).add(ball([ex, 0.12, ez], 0.038), { k: 0.01 });
    c.add(block([s * 0.86, 0.07, 0.17], [0.075, 0.07, 0.05], 0.01), { k: 0.012 });
  }
  cast.add(c.mesh(0.019));
  return cast;
}

/** Рамката на надписа с „уши“, волутен ключ, раковина и капки; под нея факли и вързан плат. */
function frame(w, h) {
  const c = new Clay();
  for (const [x, z, a, b] of [[0, h / 2, w / 2 + 0.05, 0.035], [0, -h / 2, w / 2 + 0.05, 0.035], [w / 2, 0, 0.035, h / 2], [-w / 2, 0, 0.035, h / 2]]) c.add(block([x, 0.03, z], [a, 0.045, b], 0.012), { k: 0.004 });
  for (const s of SIDES) {
    c.add(block([s * (w / 2 + 0.055), 0.028, h / 2 - 0.09], [0.05, 0.042, 0.11], 0.012), { k: 0.006 }).add(block([s * (w / 2 + 0.055), 0.028, -h / 2 + 0.07], [0.04, 0.04, 0.07], 0.012), { k: 0.006 });
    c.add(placed(torus([0, 0, 0], 0.045, 0.02), pose([s * (w / 2 + 0.07), 0.05, h / 2 + 0.05], HALF)), { k: 0.008 });
    for (let i = 0; i < 5; i++) c.add(loft([[-h / 2 - 0.1, s * (w / 2 - 0.06 - i * 0.045), 0.035, 0.017, 0.022], [-h / 2 - 0.04, s * (w / 2 - 0.06 - i * 0.045), 0.03, 0.01, 0.014]], { round: 0.004 }), { k: 0.003 });
  }
  // Раковината над рамката.
  for (let i = -4; i <= 4; i++) c.add(chain([[0, 0.05, h / 2 + 0.035, 0.02], [0.13 * Math.sin(i * 0.36), 0.085, h / 2 + 0.035 + 0.13 * Math.cos(i * 0.36), 0.026]], 2), { k: 0.008 });
  for (const s of SIDES) c.add(chain([[s * 0.13, 0.05, h / 2 + 0.05, 0.02], [s * 0.24, 0.06, h / 2 + 0.085, 0.026], [s * 0.33, 0.05, h / 2 + 0.045, 0.02]], 4), { k: 0.01 });
  return c;
}

function torches() {
  const c = new Clay();
  for (const s of SIDES) {
    const m = pose([0, 0.05, -0.62], 0, s * 1.15);
    c.add(placed(limb([0, 0, -0.42], [0, 0, 0.3], 0.018, 0.034), m), { k: 0.004 });
    c.add(placed(loft([[0.28, 0, 0, 0.035, 0.035], [0.33, 0, 0, 0.055, 0.055], [0.37, 0, 0, 0.05, 0.05]], { round: 0.006 }), m), { k: 0.004 });
    c.add(placed(chain([[0, 0, 0.36, 0.045], [0.02, 0.01, 0.45, 0.04], [-0.015, 0, 0.53, 0.022], [0.012, 0, 0.6, 0.005]], 4), m), { k: 0.02 });
  }
  c.add(ellipsoid([0, 0.09, -0.62], [0.06, 0.05, 0.05]), { k: 0.012 });
  return c;
}

/** Драпирано знаме, което пада отстрани на портрета. */
const drape = (s, k = 1) => ribbon([[s * 0.6, 0.08, 0.5, 0.015], [s * 0.69, 0.12, 0.3, 0.07], [s * 0.8, 0.13, -0.05, 0.13], [s * 0.78, 0.14, -0.45, 0.12], [s * 0.86, 0.12, -0.95 * k, 0.15], [s * 0.84, 0.1, -1.3 * k, 0.17]], [s, 0.12, 0],
  { t: 0.016, n: 7, columns: 16, wave: (u, v) => 0.034 * Math.sin(u * 8 + 2.4 * Math.sin(v * 5)) * (0.45 + 0.55 * v), light: 0.95, tone: 1 });

/** Волска глава с ленти за метопите на фриза. */
function bucranium() {
  const c = new Clay();
  c.add(ellipsoid([0, 0.03, 0.03], [0.062, 0.045, 0.06])).add(ellipsoid([0, 0.035, -0.055], [0.036, 0.035, 0.07]), { k: 0.025 });
  for (const s of SIDES) {
    c.add(chain([[s * 0.04, 0.03, 0.07, 0.018], [s * 0.11, 0.035, 0.085, 0.016], [s * 0.135, 0.035, 0.14, 0.006]], 4), { k: 0.012 });
    c.cut(ellipsoid([s * 0.036, 0.07, 0.022], [0.016, 0.018, 0.013]), { k: 0.006, tone: 0.5 });
    c.add(chain([[s * 0.12, 0.02, 0.09, 0.009], [s * 0.2, 0.03, 0.03, 0.013], [s * 0.17, 0.025, -0.04, 0.012], [s * 0.22, 0.025, -0.11, 0.008]], 4), { k: 0.004 });
  }
  return c.mesh(0.026);
}

const join = (cast, other, m) => other.parts.forEach((p) => cast.add(p.mesh, m.clone().multiply(p.matrix), p.tone));
const SCALE = 1.35;

function reliefs() {
  const stone = new Cast(), metal = new Cast(), top = crest(), low = torches().mesh(0.0165), skull = bucranium();
  const front = frame(1.12, 0.6).mesh(0.0235), rosette = new Clay();
  for (let i = 0; i < 8; i++) rosette.add(ellipsoid([0.045 * Math.cos(i * Math.PI / 4), 0.02, 0.045 * Math.sin(i * Math.PI / 4)], [0.028, 0.022, 0.028]), { k: 0.006 });
  const flower = rosette.add(ball([0, 0.035, 0], 0.024), { k: 0.004 }).mesh(0.009);
  for (let k = 0; k < 4; k++) {
    // k: 0 е лицето (запад), 1 и 3 са страните, 2 е гърбът. Мерките по-долу са преди мащаба SCALE.
    const at = side(k, 1.47, 4.2).scale(new THREE.Vector3(SCALE, 1.2, SCALE)), on = (m) => at.clone().multiply(m);
    join(stone, top, at);
    stone.add(front, on(pose([0, 0, -0.86])));
    stone.add(low, on(pose([0, -0.02, -0.98])));
    for (const s of SIDES) {
      stone.add(drape(s, 0.92), at);
      stone.add(ribbon([[0, 0.08, -1.42, 0.03], [s * 0.18, 0.09, -1.5, 0.06], [s * 0.4, 0.08, -1.42, 0.05], [s * 0.52, 0.06, -1.3, 0.03]], [0, 0.3, 1], { t: 0.014, n: 7, columns: 8, wave: (u, v) => 0.012 * Math.sin(v * 9), light: 1, tone: 1 }), at);
      stone.add(flower, on(pose([s * 0.56, 0.07, 0.17])));
      shackle(stone, at, [[s * 0.56, 0.1, 0.13], [s * 0.6, 0.1, -0.06], [s * 0.54, 0.1, -0.25], [s * 0.4, 0.11, -0.38], [s * 0.24, 0.13, -0.4]]);
      stone.add(new Clay().add(torus([0, 0, 0], 0.062, 0.02)).add(torus([0, 0, 0.022], 0.062, 0.012), { k: 0.004 }).mesh(0.009), on(pose([s * 0.17, 0.14, -0.41], 0.9, s * 0.5)));
      stone.add(skull, side(k, 1.36, 5.16, s * 0.55).scale(new THREE.Vector3(1.25, 1, 1.05)));
    }
    if (k === 0) join(metal, portrait(), on(pose([0, 0.05, 0.02]).scale(new THREE.Vector3(0.8, 0.95, 0.8))));
    else {
      // На другите три страни в кръга има само розета.
      const boss = new Clay().add(loft([[-0.02, 0, 0, 0.38, 0.38], [0.03, 0, 0, 0.34, 0.34]], { round: 0.02 })).add(torus([0, 0, 0.02], 0.36, 0.034), { k: 0.01 });
      for (let i = 0; i < 8; i++) boss.add(ellipsoid([0.14 * Math.cos(i * Math.PI / 4), 0.14 * Math.sin(i * Math.PI / 4), 0.045], [0.08, 0.08, 0.03]), { k: 0.012 });
      stone.add(boss.add(ball([0, 0, 0.06], 0.06), { k: 0.01 }).mesh(0.018), on(pose([0, 0.05, 0.02], -HALF)));
    }
  }
  return { stone: stone.arrays(STONE), portrait: metal.arrays(DARK) };
}

/** Канделабърът: крачета, канелиран стълб и три фенера. Стъклата са в модула на паметника. */
function candelabrum(detail) {
  const c = new Clay();
  c.add(loft([[0, 0, 0, 0.2, 0.2], [0.05, 0, 0, 0.19, 0.19], [0.08, 0, 0, 0.13, 0.13], [0.2, 0, 0, 0.12, 0.12], [0.3, 0, 0, 0.155, 0.155], [0.42, 0, 0, 0.1, 0.1], [0.5, 0, 0, 0.065, 0.065]], { round: 0.008, amp: 0.012, fold: (a) => 0.01 * Math.cos(a * 12) }));
  for (let i = 0; i < 4; i++) {
    const m = pose([0, 0, 0], 0, 0, i * HALF + Math.PI / 4);
    c.add(placed(chain([[0, 0.12, 0.24, 0.035], [0, 0.23, 0.2, 0.036], [0, 0.27, 0.1, 0.032], [0, 0.34, 0.035, 0.036]], 4), m), { k: 0.02 });
    c.add(placed(ball([0, 0.36, 0.035], 0.04), m), { k: 0.01 });
  }
  c.add(relief(limb([0, 0, 0.45], [0, 0, 2.05], 0.058, 0.04), 0.01, (x, y) => 0.007 * Math.cos(Math.atan2(y, x) * 10)), { k: 0.01 });
  for (const [z, r, t] of [[0.6, 0.066, 0.018], [1.05, 0.06, 0.016], [1.1, 0.052, 0.014], [2.0, 0.055, 0.02], [2.08, 0.045, 0.016]]) c.add(torus([0, 0, z], r, t), { k: 0.008 });
  c.add(ball([0, 0, 2.05], 0.07), { k: 0.012 });
  for (const s of SIDES) {
    c.add(chain([[0, 0, 1.92, 0.026], [s * 0.16, 0, 1.84, 0.024], [s * 0.32, 0, 1.9, 0.022], [s * 0.36, 0, 2.06, 0.022]], 5), { k: 0.02 });
    c.add(placed(torus([0, 0, 0], 0.055, 0.013), pose([s * 0.15, 0, 1.965], HALF)), { k: 0.008 });
  }
  c.add(limb([0, 0, 2.05], [0, 0, 2.34], 0.026), { k: 0.01 });
  // Фенерите: осемстенни клетки с покривче и връх.
  for (const [x, z] of [[-0.36, 2.06], [0.36, 2.06], [0, 2.34]]) {
    c.add(loft([[z, x, 0, 0.03, 0.03], [z + 0.04, x, 0, 0.075, 0.075], [z + 0.06, x, 0, 0.08, 0.08]], { round: 0.006 }), { k: 0.004 });
    c.add(loft([[z + 0.34, x, 0, 0.145, 0.145], [z + 0.37, x, 0, 0.15, 0.15], [z + 0.43, x, 0, 0.075, 0.075], [z + 0.48, x, 0, 0.05, 0.05], [z + 0.5, x, 0, 0.012, 0.012]], { round: 0.006 }), { k: 0.004 });
    c.add(limb([x, 0, z + 0.48], [x, 0, z + 0.58], 0.014, 0.004), { k: 0.008 });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, u = Math.cos(a), v = Math.sin(a); c.add(limb([x + 0.076 * u, 0.076 * v, z + 0.05], [x + 0.135 * u, 0.135 * v, z + 0.35], 0.0075), { k: 0.002 }); c.add(ball([x + 0.145 * u, 0.145 * v, z + 0.39], 0.016), { k: 0.004 }); }
  }
  return c.mesh(0.02 * detail);
}

export function sculpt(detail = 1) {
  const lamps = new Cast(), one = candelabrum(detail);
  for (const x of SIDES) for (const y of SIDES) lamps.add(one, pose([x * LAMP, y * LAMP, 0.5], 0, 0, x * y * Math.PI / 4).scale(new THREE.Vector3(1.22, 1.22, 1.22)));
  return { ...reliefs(), lamps: lamps.arrays(IRON) };
}
