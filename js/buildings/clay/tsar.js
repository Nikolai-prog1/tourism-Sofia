// Паметник на Цар Освободител, бронзът. „rider“: Александър II на спокойно стоящ кон. „frieze“: четирите страни на
// горелефа, отпред Нике и войниците, отстрани големите ездачи, отзад посрещачите. „panels“: релефните плочи и
// венецът, „laurel“: каменната лаврова лента. Рамката е на tsar.js: +Y е лицето, +X е вляво за зрителя отпред.
import * as THREE from '../../../vendor/three/three.module.js';
import { garland, lay, leaf, lock, mini, part, side, wreath } from './ornament.js?v=4eeb4dbc';
import { SIDES, boot, button, grip, hand, head, horse, leg, pleats, ridge, robe, sleeve } from './people.js?v=4eeb4dbc';
import { BRONZE, Cast, Clay, along, ball, bell, block, both, chain, ellipsoid, girdle, half, limb, loft, placed, chainTube, curve, pose, smooth, torus } from './sculpt.js?v=4eeb4dbc';

const RIDER = { ...BRONZE, deep: '#120f0c', base: '#3d352d', high: '#77695a', patina: '#4e6a5f', amount: 0.22, roughness: 0.42, metalness: 0.4 };
const FRIEZE = { ...BRONZE, deep: '#0e1413', base: '#38463f', high: '#75897b', patina: '#64907f', amount: 0.36, roughness: 0.5, metalness: 0.3 };
const STONE = { deep: '#7c7266', base: '#b8aca0', high: '#cdc2b6', patina: '#9c9184', amount: 0.2, roughness: 0.92, metalness: 0 };
// По-груба стъпка на мрежата за телефон; задава я sculpt.
let GRAIN = 1;
const V3 = (x, y = x, z = x) => new THREE.Vector3(x, y, z);

const STAND = [[[0.15, 0.5, 1.05], [0.15, 0.53, 0.6], [0.15, 0.5, 0.15], [0.15, 0.55, 0.0]], [[-0.15, 0.5, 1.05], [-0.15, 0.6, 0.61], [-0.15, 0.64, 0.15], [-0.15, 0.7, 0.0]],
  [[0.16, -0.5, 1.15], [0.17, -0.42, 0.88], [0.16, -0.76, 0.15], [0.16, -0.7, 0.0]], [[-0.16, -0.5, 1.15], [-0.17, -0.36, 0.88], [-0.16, -0.58, 0.15], [-0.16, -0.52, 0.0]]];
// Вдигнат на задните крака: двата предни са прибрани под гърдите.
const REAR = [[[0.15, 0.5, 1.05], [0.17, 0.86, 0.98], [0.16, 0.8, 0.55], [0.16, 0.68, 0.46]], [[-0.15, 0.5, 1.05], [-0.17, 0.9, 0.82], [-0.16, 0.72, 0.44], [-0.16, 0.6, 0.38]],
  [[0.16, -0.5, 1.15], [0.18, -0.26, 0.94], [0.18, -0.36, 0.3], [0.18, -0.26, 0.2]], [[-0.16, -0.5, 1.15], [-0.18, -0.2, 0.92], [-0.18, -0.2, 0.33], [-0.18, -0.1, 0.24]]];
const TROT = [[[0.15, 0.5, 1.05], [0.15, 0.62, 0.61], [0.15, 0.72, 0.15], [0.15, 0.79, 0.0]], [[-0.15, 0.5, 1.05], [-0.16, 0.88, 0.86], [-0.15, 0.76, 0.46], [-0.15, 0.66, 0.36]],
  [[0.16, -0.5, 1.15], [0.17, -0.3, 0.88], [0.16, -0.42, 0.15], [0.16, -0.35, 0.0]], [[-0.16, -0.5, 1.15], [-0.17, -0.46, 0.88], [-0.16, -0.95, 0.17], [-0.16, -0.89, 0.02]]];

/** Чапракът и седлото: слой върху гръдния кош на коня. */
function saddle(c) {
  const barrel = along([0, -0.72, 1.24], [0, 0.72, 1.24], [0, 0, 1]);
  const cloth = placed(loft([[0.24, 0, 0.02, 0.286, 0.304, 0.3], [0.62, 0, -0.03, 0.288, 0.278, 0.325], [0.9, 0, -0.03, 0.285, 0.288, 0.365]], { round: 0.008 }), barrel);
  c.add(both(cloth, half([0, 0, 1.08], [0, 0, -1])), { k: 0.003 });
  c.add(placed(loft([[0.42, 0, 0.0, 0.2, 0.36, 0.1], [0.5, 0, 0, 0.21, 0.32, 0.1], [0.72, 0, 0, 0.2, 0.31, 0.1], [0.86, 0, 0, 0.16, 0.37, 0.1]], { round: 0.02 }), barrel), { k: 0.02 });
  for (const s of SIDES) {
    c.add(chain([[s * 0.29, 0.16, 1.4, 0.009], [s * 0.36, 0.17, 1.15, 0.009], [s * 0.37, 0.16, 0.92, 0.009]], 3), { k: 0.003 });
    c.add(placed(torus([0, 0, 0], 0.055, 0.009), pose([s * 0.37, 0.16, 0.87], 0, 0, Math.PI / 2)), { k: 0.003 });
  }
}

/** Ездач в естествен ръст върху коня: шинел с поли, ботуши, портупей; arms са [рамо, лакът, китка] за двете ръце. */
function trooperOnHorse({ arms, folds = 0.012, phase = 0, sash = false }) {
  const c = new Clay();
  const coat = loft([[1.54, 0, -0.08, 0.2, 0.165, 0.185], [1.68, 0, -0.075, 0.182, 0.142, 0.15], [1.79, 0, -0.068, 0.172, 0.132, 0.13], [1.93, 0, -0.058, 0.194, 0.15, 0.138], [2.05, 0, -0.055, 0.206, 0.148, 0.146], [2.14, 0, -0.066, 0.17, 0.098, 0.12], [2.21, 0, -0.072, 0.083, 0.07, 0.08]],
    { square: 2.2, round: 0.012, amp: 0.02, fold: (a, z) => folds * smooth(1.76, 1.56, z) * (ridge(a * 3.5 + phase) - 0.4) + 0.006 * bell(z, 1.82, 0.08) * Math.sin(z * 70 + 3 * Math.sin(a * 2 + phase)) });
  c.add(coat);
  for (const s of SIDES) c.add(limb([s * 0.07, -0.072, 2.185], [s * 0.19, -0.066, 2.13], 0.056, 0.076), { k: 0.05 });
  c.add(ellipsoid([0, 0.045, 2.0], [0.155, 0.05, 0.1]), { k: 0.06 });
  const on = c.skin();
  c.wire(on.line([[0, 2.17], [0.002, 1.95], [0, 1.75], [0, 1.6]], 0.0055, { n: 6 }), 0.85);
  for (let i = 0; i < 6; i++) for (const s of SIDES) button(c, on(s * (0.05 + 0.004 * i), 2.08 - i * 0.068), 0.0115);
  c.add(girdle(coat, 1.755, 1.795, 0.011), { k: 0.003 });
  if (sash) for (let i = 0; i < 3; i++) c.wire(on.line([[0.13, 2.13 - 0.012 * i], [0.03, 1.98 - 0.02 * i], [-0.1, 1.83 - 0.012 * i], [-0.15, 1.79]], 0.009, { n: 6 }), 0.95);
  else c.wire(on.line([[-0.13, 2.13], [-0.03, 1.98], [0.1, 1.83], [0.15, 1.79]], 0.011, { n: 6 }), 0.95);
  // Пагони и яка.
  for (const s of SIDES) {
    c.add(placed(block([0, 0, 0], [0.07, 0.036, 0.008], 0.005), pose([s * 0.17, -0.068, 2.207], 0, s * 0.34)), { k: 0.003, tone: 1.1 });
    for (let i = -3; i <= 3; i++) c.add(limb([s * 0.236, -0.068 + i * 0.014, 2.18], [s * 0.25, -0.066 + i * 0.015, 2.135], 0.008), { k: 0.002 });
  }
  c.add(loft([[2.17, 0, -0.066, 0.078, 0.08, 0.082], [2.25, 0, -0.06, 0.068, 0.073, 0.07]], { round: 0.006 }), { k: 0.005 });
  // Полите се разстилат по чапрака.
  c.add(loft([[1.36, 0, -0.16, 0.355, 0.27, 0.36], [1.46, 0, -0.12, 0.3, 0.23, 0.29], [1.6, 0, -0.08, 0.195, 0.16, 0.185]], { round: 0.012, amp: 0.03, fold: (a, z) => 0.022 * smooth(1.6, 1.4, z) * (ridge(a * 4 + phase) - 0.45) }), { k: 0.03 });
  for (const s of SIDES) {
    const H = [s * 0.1, 0.0, 1.6], K = [s * 0.335, 0.32, 1.37], A = [s * 0.365, 0.14, 0.955];
    leg(c, [H, K, A], { r: [0.115, 0.085, 0.07, 0.06], folds: 0.012, phase: s + phase, hem: false });
    boot(c, K, A, [s * 0.25, 1], { r: [0.077, 0.062, 0.05], top: 0.14, pitch: -0.12, spur: true });
  }
  arms.forEach((arm, i) => sleeve(c, arm, { r: [0.075, 0.062, 0.06, 0.047], folds: 0.013, phase: i * 2 + phase }));
  // Дръжката на сабята; ножницата е отделна тръба в mounted.
  c.add(chain([[-0.25, 0.0, 1.66, 0.013], [-0.24, 0.09, 1.76, 0.013]], 2), { k: 0.004 }).add(ellipsoid([-0.26, -0.01, 1.645], [0.035, 0.035, 0.012]), { k: 0.004 });
  return c;
}

/** Ездач с кон като един Cast. */
function mounted({ legs, neck = 0, turn = 0, arms, hands, cells = [0.02, 0.0125, 0.0066], face, tail = 1, look = 0, phase = 0, extra, sash }) {
  const cast = new Cast(), mount = horse({ legs, neck, turn, tail, mane: 0 });
  saddle(mount);
  // Юздата: от лявата ръка до устата.
  const skull = pose([0, 0.55, 1.42], neck, 0, turn).multiply(pose([0, 0.42, 0.66], -0.85)), fist = arms[1][2];
  for (const s of SIDES) {
    const mouth = new THREE.Vector3(s * 0.06, 0.425, -0.06).applyMatrix4(skull).toArray();
    cast.add(chainTube(curve([[...fist, 0.009], [s * 0.17, lerp(fist[1], mouth[1], 0.45), Math.min(fist[2], mouth[2]) - 0.08, 0.009], [mouth[0] * 1.08, mouth[1], mouth[2], 0.009]], 8), 1, 5));
  }
  const wide = new THREE.Matrix4().makeScale(1.09, 1, 1);
  cast.add(mount.mesh(cells[0]), wide);
  // Нагръдникът, подпругата и подопашникът лежат по тялото: точките се прибират до повърхността.
  for (const line of [[[0.29, 0.2, 1.3], [0.27, 0.45, 1.26], [0.2, 0.7, 1.2], [0, 0.84, 1.16], [-0.2, 0.7, 1.2], [-0.27, 0.45, 1.26], [-0.29, 0.2, 1.3]], [[0.29, 0.12, 1.2], [0.26, 0.12, 1.03], [0.12, 0.12, 0.92], [-0.12, 0.12, 0.92], [-0.26, 0.12, 1.03], [-0.29, 0.12, 1.2]], [[0.25, -0.4, 1.42], [0.14, -0.66, 1.49], [0, -0.74, 1.46], [-0.14, -0.66, 1.49], [-0.25, -0.4, 1.42]]]) {
    const path = curve(line.map((p) => [...p, 0.011]), 4).map(([x, y, z, r]) => {
      const n = V3(x, (y > 0.3 || y < -0.5) ? (y - Math.sign(y) * 0.4) * 0.8 : 0, z - 1.24).normalize();
      let at = V3(x, y, z).addScaledVector(n, 0.12);
      for (let i = 0; i < 10; i++) at = at.addScaledVector(n, -0.9 * mount.distance(at.x, at.y, at.z));
      return [at.x, at.y, at.z, r];
    });
    cast.add(chainTube(path, 1, 6), wide, 1.05);
  }
  // Гривата пада наляво в два реда кичури.
  const crest = pose([0, 0.55, 1.42], neck, 0, turn), tress = [lock(0.27, 0.042, 0.12), lock(0.24, 0.04, -0.15)];
  const strands = cells[0] > 0.035 ? 15 : 26;
  for (let i = 0; i < strands; i++) {
    const t = i / (strands - 1), y = lerp(0.36, -0.12, t) - 0.06 * Math.sin(Math.PI * t), z = lerp(0.8, 0.12, t) + 0.045 * Math.sin(Math.PI * t);
    for (const [x, fall] of i % 2 ? [[-0.035, 0]] : [[-0.02, 0], [-0.13, 0.07]]) lay(cast, tress[i & 1], mount, new THREE.Vector3(x, y, z - fall).applyMatrix4(crest).toArray(), [-0.25, -0.35, -1], { size: 0.8 + 0.35 * Math.sin(Math.PI * t), lift: -0.006 });
  }
  const man = trooperOnHorse({ arms, phase, sash });
  extra?.(man);
  cast.add(man.mesh(cells[1]));
  cast.add(head(face).mesh(cells[2]), pose([0, -0.04, 2.405], 0, 0, look).scale(V3(1.04)));
  cast.add(chainTube(curve([[-0.27, -0.02, 1.62, 0.021], [-0.43, -0.2, 1.3, 0.021], [-0.47, -0.46, 0.95, 0.02], [-0.45, -0.66, 0.72, 0.018]], 6), 1, 8), new THREE.Matrix4(), 0.95);
  hands.forEach(([aim, back, curl], i) => cast.add(hand({ curl, thumb: { in: 0.8 } }).mesh(cells[2] * 1.25), grip(arms[i][2], aim, back, i === 1).scale(V3(1.1))));
  return cast;
}
const { lerp } = THREE.MathUtils;
const FIST = [1.7, 1.75, 1.8, 1.85];
const join = (cast, other, m, tone = 1) => other.parts.forEach((p) => cast.add(p.mesh, m.clone().multiply(p.matrix), p.tone * tone));

function emperor(detail) {
  return mounted({
    legs: STAND, neck: -0.12, turn: 0.06, look: 0.12, sash: true, tail: 1.05, cells: [0.0255 * detail, 0.0175 * detail, 0.0082 * detail],
    face: { moustache: 1.1, beard: 'sides', hat: 'cap', hair: 'short', brow: 0.35 },
    arms: [[[0.215, -0.062, 2.115], [0.33, -0.12, 1.84], [0.3, 0.1, 1.68]], [[-0.215, -0.062, 2.115], [-0.31, -0.06, 1.85], [-0.09, 0.2, 1.8]]],
    hands: [[[0, 0.8, -0.5], [1, 0, 0.1], FIST], [[0.75, 0.6, 0], [0, 0.3, 1], FIST]],
    // Свитъкът на манифеста в дясната ръка.
    extra: (c) => { c.add(limb([0.3, 0.02, 1.5], [0.29, 0.27, 1.78], 0.026), { k: 0.002 }).add(limb([0.325, 0.02, 1.5], [0.315, 0.27, 1.78], 0.02), { k: 0.004 }); },
  });
}

/** Конник от горелефа, по-груб от царя. */
const lancer = (o) => mounted({ cells: [0.042 * GRAIN, 0.035 * GRAIN, 0.016 * GRAIN], hands: [[[0, 1, 0], [1, 0, 0], FIST], [[0.7, 0.6, 0], [0, 0.3, 1], FIST]], ...o,
  arms: o.arms ?? [[[0.215, -0.062, 2.115], [0.36, -0.02, 1.86], [0.3, 0.22, 1.76]], [[-0.215, -0.062, 2.115], [-0.32, -0.04, 1.86], [-0.1, 0.22, 1.8]]] });

/** Пеш войник: куртка с колан и портупей, бричове и ботуши. arms са ъглите на ръцете както в пластиката отпред. */
const RIFLE = [[0.2, 0.3, 0.42, 0.042], [0.16, 0.285, 0.8, 0.032], [0.14, 0.27, 1.0, 0.022], [0.02, 0.2, 1.95, 0.019], [0.015, 0.198, 1.98, 0.009], [-0.02, 0.18, 2.3, 0.005]];
function soldier({ arms, step = 0.12, phase = 0, face, skirt = 0.74, blanket = true, rifle }) {
  const cast = new Cast(), c = new Clay();
  const H = [[0.09, 0, 0.92], [-0.09, 0, 0.92]], K = [[0.12, 0.09 + step * 0.4, 0.49], [-0.11, 0.05 - step * 0.2, 0.49]], A = [[0.13, step, 0.085], [-0.13, -step, 0.085]];
  H.forEach((h, i) => { leg(c, [h, K[i], A[i]], { r: [0.115, 0.092, 0.075, 0.06], folds: 0.018, phase: phase + i * 2, hem: false }); boot(c, K[i], A[i], [i ? -0.35 : 0.35, 1], { r: [0.075, 0.062, 0.052], top: 0.1 }); });
  const coat = loft([[skirt, 0, 0, 0.235, 0.185, 0.18], [0.9, 0, 0, 0.21, 0.165, 0.16], [1.05, 0, 0.004, 0.18, 0.14, 0.132], [1.25, 0, 0.01, 0.195, 0.152, 0.134], [1.37, 0, 0.008, 0.21, 0.15, 0.144], [1.46, 0, -0.004, 0.172, 0.1, 0.12], [1.53, 0, -0.012, 0.083, 0.07, 0.08]],
    { square: 2.2, round: 0.012, amp: 0.03, fold: (a, z) => 0.022 * smooth(1.06, skirt, z) * (ridge(a * 3.5 + phase) - 0.45) + 0.009 * bell(z, 1.18, 0.09) * (ridge(z * 36 + 2 * Math.sin(a * 2 + phase)) - 0.4) });
  c.add(coat, { k: 0.02 });
  for (const s of SIDES) c.add(limb([s * 0.07, -0.012, 1.505], [s * 0.19, -0.006, 1.452], 0.056, 0.078), { k: 0.05 });
  c.add(girdle(coat, 1.04, 1.085, 0.012), { k: 0.003 });
  const on = c.skin();
  for (let i = 0; i < 5; i++) button(c, on(0.002, 1.42 - i * 0.075), 0.013);
  if (blanket) c.add(torusBand(phase > 1 ? -1 : 1), { k: 0.004 });
  for (const s of SIDES) c.add(placed(block([0, 0, 0], [0.045, 0.03, 0.035], 0.008), pose([s * 0.1, 0.16, 1.035])), { k: 0.004 });
  arms.forEach((arm, i) => { sleeve(c, arm, { r: [0.077, 0.065, 0.062, 0.05], folds: 0.015, phase: i * 2 + phase }); c.add(ellipsoid(arm[2], [0.045, 0.05, 0.05]), { k: 0.02 }); });
  if (rifle) cast.add(chainTube(rifle, 1, 6));
  cast.add(c.mesh(0.034 * GRAIN));
  return cast.add(head(face).mesh(0.0158 * GRAIN), pose([0, 0.02, 1.715], 0.06, 0, 0.2 * Math.sin(phase * 3)).scale(V3(1.05)));
}
/** Навито през рамо одеяло. */
function torusBand(s) {
  return chain([[s * 0.12, 0.05, 1.5, 0.036], [s * 0.05, 0.165, 1.37, 0.038], [s * -0.1, 0.17, 1.15, 0.036], [s * -0.19, 0.06, 1.0, 0.034], [s * -0.13, -0.13, 1.1, 0.034], [s * 0.06, -0.15, 1.35, 0.034], [s * 0.14, -0.05, 1.5, 0.034]], 5);
}

/** Селянин или селянка: дълга дреха, наметало или потури с пояс; гледат към стената. */
function villager({ kind, phase = 0, arms, face, extra, rifle }) {
  const cast = new Cast(), c = new Clay();
  if (kind === 'man') {
    for (const [i, s] of [1, -1].entries()) {
      c.add(chain([[s * 0.09, 0, 0.9, 0.13], [s * 0.13, 0.03 + 0.05 * i, 0.68, 0.135], [s * 0.12, 0.02 + 0.08 * i, 0.46, 0.095], [s * 0.12, 0.08 * i, 0.3, 0.062]], 5), { k: 0.05 });
      boot(c, [s * 0.12, 0.08 * i, 0.44], [s * 0.13, 0.1 * i - 0.04, 0.085], [s * 0.3, 1], { r: [0.066, 0.056, 0.05], top: 0.15 });
      for (let j = 0; j < 5; j++) c.add(placed(torus([0, 0, 0], 0.062, 0.008), pose([s * 0.122, 0.07 * i - 0.01, 0.16 + 0.04 * j], 0.2 * (j % 2 ? 1 : -1))), { k: 0.004 });
    }
    robe(c, { rows: [[0.86, 0, 0, 0.2, 0.155, 0.155], [1.05, 0, 0, 0.18, 0.142, 0.135], [1.3, 0, 0, 0.206, 0.155, 0.142], [1.45, 0, -0.004, 0.172, 0.1, 0.12], [1.53, 0, -0.012, 0.08, 0.066, 0.076]], folds: 0.012, count: 6, phase });
    for (let i = 0; i < 5; i++) c.add(placed(torus([0, 0, 0], 0.165, 0.019), pose([0, 0, 0.93 + i * 0.03], 0.06 * (i % 2 ? 1 : -1))), { k: 0.008 });
  } else {
    robe(c, { w: kind === 'cloak' ? 1.18 : 1.05, folds: kind === 'cloak' ? 0.06 : 0.034, count: kind === 'cloak' ? 4 : 8, phase });
    if (kind === 'woman') { c.add(placed(torus([0, 0, 0], 0.172, 0.022), pose([0, 0, 1.06])), { k: 0.01 }); for (const z of [0.12, 0.2]) c.add(placed(torus([0, 0, 0], 0.222, 0.011), pose([0, 0, z])), { k: 0.012 }); }
  }
  arms.forEach((arm, i) => { sleeve(c, arm, { r: [0.075, 0.066, 0.064, 0.054], folds: 0.014, phase: i * 2 + phase }); c.add(ellipsoid(arm[2], [0.04, 0.045, 0.05]), { k: 0.02 }); });
  extra?.(c);
  if (rifle) cast.add(chainTube(rifle, 1, 6));
  cast.add(c.mesh(0.037 * GRAIN));
  return cast.add(head(face).mesh(0.0168 * GRAIN), pose([0, 0.02, 1.715], -0.12, 0, 0.35 * Math.sin(phase * 2)).scale(V3(1.04)));
}

/** Нике: летяща дреха, шлем с гребен, криле от пера, меч в дясната ръка и кръгъл щит на лявата. */
function victory() {
  const cast = new Cast(), c = new Clay();
  const flow = pleats(0.045, 7, 0.6, 1.1, 0.0);
  c.add(loft([[-0.06, 0.1, -0.3, 0.2, 0.12, 0.22], [0.3, 0.05, -0.12, 0.235, 0.17, 0.22], [0.7, 0.01, 0.0, 0.215, 0.17, 0.17], [0.98, 0, 0.02, 0.178, 0.14, 0.135], [1.12, 0, 0.02, 0.15, 0.122, 0.115], [1.3, 0, 0.02, 0.18, 0.14, 0.13], [1.43, 0, 0.01, 0.17, 0.105, 0.115], [1.53, 0, 0.0, 0.07, 0.06, 0.065]], { fold: flow, amp: 0.08, round: 0.015 }));
  c.add(ellipsoid([0.075, 0.13, 1.31], [0.068, 0.058, 0.065]), { k: 0.03 }).add(ellipsoid([-0.075, 0.13, 1.31], [0.068, 0.058, 0.065]), { k: 0.03 });
  // Напред изнесено коляно и развят пеплум.
  c.add(chain([[-0.07, 0.05, 0.9, 0.12], [-0.09, 0.24, 0.62, 0.095], [-0.07, 0.12, 0.25, 0.075], [-0.05, 0.02, 0.0, 0.05]], 5), { k: 0.06 });
  for (let i = 0; i < 7; i++) c.add(chain([[0.13 - 0.04 * i, 0.13, 1.08 - 0.01 * i, 0.022], [0.17 - 0.05 * i, 0.2, 0.93, 0.03], [0.28 - 0.06 * i, 0.12 - 0.05 * (i % 2), 0.76 - 0.03 * (i % 3), 0.026]], 4), { k: 0.02 });
  for (let i = 0; i < 6; i++) c.add(chain([[-0.12, -0.02, 1.44 - 0.02 * i, 0.03], [-0.36, -0.1 - 0.02 * i, 1.42 - 0.09 * i, 0.04], [-0.6, -0.2, 1.22 - 0.12 * i, 0.034], [-0.78, -0.22 - 0.02 * i, 1.12 - 0.17 * i, 0.014]], 4), { k: 0.035 });
  for (const s of SIDES) c.add(chain([[s * 0.06, 0.05, 0.02, 0.05], [s * 0.06, 0.0, -0.08, 0.036], [s * 0.065, 0.09, -0.16, 0.03]], 3), { k: 0.012 });
  // Дясната ръка с меча е вдигната напред, на лявата е щитът.
  c.add(chain([[0.19, 0.02, 1.43, 0.066], [0.34, 0.24, 1.52, 0.052], [0.42, 0.46, 1.66, 0.038]], 4), { k: 0.03 }).add(ellipsoid([0.43, 0.5, 1.69], [0.04, 0.045, 0.045]), { k: 0.015 });
  c.add(limb([0.43, 0.5, 1.6], [0.445, 0.52, 1.79], 0.017), { k: 0.003 }).add(limb([0.36, 0.5, 1.785], [0.53, 0.53, 1.785], 0.016), { k: 0.003 });
  for (const [z, l, a, b] of [[1.96, 0.36, 0.034, 0.05], [2.26, 0.24, 0.05, 0.002]]) cast.add(part(new THREE.CylinderGeometry(b, a, l, 4).scale(1, 1, 0.3).rotateX(Math.PI / 2)), pose([0.446, 0.52 + 0.05 * (z - 1.79), z], -0.05));
  c.add(chain([[-0.19, 0.02, 1.43, 0.066], [-0.37, 0.08, 1.24, 0.052], [-0.33, 0.28, 1.12, 0.038]], 4), { k: 0.03 });
  cast.add(c.mesh(0.026 * GRAIN));
  const shield = new Clay().add(ellipsoid([0, 0, 0], [0.33, 0.33, 0.075])).cut(ellipsoid([0, 0, -0.05], [0.34, 0.34, 0.07])).add(torus([0, 0, 0.004], 0.315, 0.02), { k: 0.006 }).add(torus([0, 0, 0.05], 0.18, 0.012), { k: 0.006 }).add(ball([0, 0, 0.07], 0.05), { k: 0.015 });
  for (let i = 0; i < 16; i++) shield.add(ball([0.25 * Math.cos(i * Math.PI / 8), 0.25 * Math.sin(i * Math.PI / 8), 0.035], 0.018), { k: 0.006 });
  cast.add(shield.mesh(0.026 * GRAIN), pose([-0.43, 0.2, 1.17], -0.5, -1.25));
  // Главата с шлем.
  const h = head({ hair: 'long', brow: 0.2, nose: 0.9 });
  h.add(both(ellipsoid([0, -0.012, 0.045], [0.092, 0.115, 0.1]), half([0, 0.02, 0.028], [0, 0.25, -1])), { k: 0.004 });
  h.add(chain([[0, 0.1, 0.07, 0.012], [0, 0.055, 0.15, 0.016], [0, -0.05, 0.175, 0.02], [0, -0.14, 0.12, 0.018], [0, -0.17, 0.02, 0.01]], 5), { k: 0.008 });
  for (const s of SIDES) h.add(chain([[s * 0.08, 0.06, 0.045, 0.009], [s * 0.05, 0.1, 0.055, 0.01], [0, 0.11, 0.075, 0.011]], 3), { k: 0.004 });
  cast.add(h.mesh(0.0125 * GRAIN), pose([0, 0.055, 1.72], 0.14, 0, 0.12).scale(V3(1.06)));
  // Крилете: три реда пера по костта на крилото.
  for (const s of SIDES) {
    const bone = new THREE.CatmullRomCurve3([V3(s * 0.08, -0.12, 1.36), V3(s * 0.22, -0.24, 1.62), V3(s * 0.42, -0.34, 1.84), V3(s * 0.62, -0.4, 1.9)]);
    cast.add(new Clay().add(chain(bone.getPoints(6).map((p, i) => [p.x, p.y, p.z, 0.06 - 0.006 * i]), 2)).mesh(0.022));
    for (const [row, n, size, w, lift] of [[0, 13, 0.6, 0.125, 0], [1, 12, 0.38, 0.11, 0.024], [2, 10, 0.22, 0.09, 0.046]]) {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, p = bone.getPointAt(t), a = lerp(2.7, 0.75, t ** 1.1);
        const m = new THREE.Matrix4().makeTranslation(p.x, p.y + lift, p.z).multiply(new THREE.Matrix4().makeRotationZ(-s * 0.3)).multiply(new THREE.Matrix4().makeRotationY(s * a));
        cast.add(leaf(size * (0.72 + 0.42 * t), w, 0.1), m, 1 - 0.08 * (row === 0));
      }
    }
  }
  return cast;
}

/** Релефната стена зад фигурите: редици войници с пушки и знамена. */
function crowd(w, h, seed, flags) {
  const c = new Clay();
  const n = Math.round(w / 0.3);
  for (let row = 1; row < 3; row++) {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + 0.3 * (row % 2)) / n * w - w / 2, q = Math.sin(i * 12.9 + row * 78.2 + seed) * 0.5 + 0.5;
      if (Math.abs(u) > w / 2 - 0.12) continue;
      mini(c, { u, z: -0.1 + row * 0.38 + 0.06 * q, s: 1.4, y: 0.12 - row * 0.045, dir: q > 0.8 ? -1 : 1, lean: 0.12 + 0.1 * q, step: 0.22, arms: q > 0.55 ? [1.3, 2.6] : [0.5, 1.0], hat: q > 0.4 ? 'cap' : 'kalpak', tool: i % 2 ? 'rifle' : null, k: 0.012 });
    }
  }
  for (const [u, z, s] of flags) {
    c.add(limb([-u, 0.08, z - 0.9], [-(u + s * 0.35), 0.1, z + 0.35], 0.018), { k: 0.004 });
    for (let i = 0; i < 5; i++) c.add(chain([[-(u + s * 0.33), 0.1, z + 0.3 - i * 0.075, 0.04], [-(u + s * 0.02), 0.13 + 0.02 * (i % 2), z + 0.16 - i * 0.09, 0.05], [-(u - s * 0.28), 0.1, z + 0.1 - i * 0.1, 0.045], [-(u - s * 0.5), 0.11, z - 0.06 - i * 0.09, 0.02]], 4), { k: 0.03 });
  }
  return c.clip({ f: (x, y, z) => Math.max(Math.abs(x) - w / 2, z - h, -z), lo: [-w, -1, -1], hi: [w, 1, h + 1] }).mesh(0.05 * GRAIN);
}

const WORLD = 1.14; // фигурите от горелефа спрямо естествения ръст
function frieze() {
  const cast = new Cast(), F = 4.92, put = (unit, x, y, face, { z = 0, s = WORLD, tilt = 0 } = {}) => join(cast, unit, pose([x, y, F + z], tilt, 0, face).scale(V3(s)));
  // Стените на ядрото.
  const narrow = crowd(2.3, 2.5, 0, [[-0.7, 1.9, -1], [0.7, 1.9, 1]]), wide = crowd(4.1, 2.5, 3.1, [[-1.2, 2.0, 1], [1.0, 1.9, -1]]);
  for (const k of [0, 2]) cast.add(narrow, side(k, 2.03, F));
  for (const k of [1, 3]) cast.add(wide, side(k, 1.13, F));
  // Неравната бронзова земя под фигурите.
  const ground = new Clay().add(block([0, 0, 0.0], [2.0, 2.95, 0.05], 0.03));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.4 + 0.11 * i; ground.add(ellipsoid([Math.cos(a) * Math.min(1.75, r * 0.7), Math.sin(a) * Math.min(2.75, r), 0.02], [0.42, 0.38, 0.1]), { k: 0.08 }); }
  cast.add(ground.mesh(0.12), pose([0, 0, F]));

  const hip = [[[0.215, -0.006, 1.435], [0.4, -0.05, 1.22], [0.22, 0.06, 1.06]], [[-0.215, -0.006, 1.435], [-0.29, -0.02, 1.16], [-0.27, 0.12, 0.92]]];
  const carry = [[[0.215, -0.006, 1.435], [0.29, 0.08, 1.17], [0.1, 0.25, 1.2]], [[-0.215, -0.006, 1.435], [-0.28, 0.06, 1.17], [-0.12, 0.24, 1.05]]];
  const guard = soldier({ arms: hip, phase: 0.4, face: { moustache: 1, beard: 'full', hat: 'cap' }, step: 0.14 });
  const wounded = soldier({ arms: carry, phase: 1.7, face: { moustache: 1.1, beard: 'short', hat: 'cap' }, rifle: RIFLE, skirt: 0.62 });
  const opal = soldier({ arms: carry, phase: 2.6, face: { moustache: 1.2, hat: 'kalpak' }, rifle: RIFLE, blanket: false });
  put(guard, 0.72, 2.72, -0.1);
  put(wounded, -0.78, 2.66, 0.2);
  put(opal, 1.32, 2.36, -0.35);
  put(guard, -1.28, 2.42, 0.35, { s: 1.1 });
  put(opal, -0.28, 2.42, 0.1, { s: 1.08 });
  join(cast, victory(), pose([0, 2.78, F + 0.85], -0.2).scale(V3(1.36)));

  // Предните конници от двете страни на Нике.
  const calm = lancer({ legs: TROT, neck: -0.12, turn: 0.18, phase: 1, face: { moustache: 1.2, beard: 'full', hat: 'cap' } });
  put(calm, 1.92, 1.35, -0.14, { s: 1.1 });
  put(calm, -1.92, 1.25, 0.14, { s: 1.1 });
  // Големите конници на страничните издатини: вляво се изправя, вдясно подскача.
  const sabre = [[[0.215, -0.062, 2.115], [0.5, -0.12, 2.0], [0.72, -0.02, 1.86]], [[-0.215, -0.062, 2.115], [-0.32, -0.04, 1.86], [-0.1, 0.22, 1.8]]];
  const charge = lancer({ legs: REAR, neck: -0.18, turn: 0.2, phase: 2, arms: sabre, face: { moustache: 1.3, beard: 'sides', hat: 'cap' }, hands: [[[1, 0.2, -0.3], [0, 0.3, 1], FIST], [[0.7, 0.6, 0], [0, 0.3, 1], FIST]], tail: 1.25,
  });
  charge.add(chainTube(curve([[0.7, -0.03, 1.87, 0.019], [0.98, 0.12, 1.75, 0.018], [1.24, 0.12, 1.7, 0.015], [1.46, 0.06, 1.74, 0.004]], 5), 1, 5));
  put(charge, 2.6, -0.45, -0.06, { s: 1.2, tilt: 0.3, z: -0.78 });
  const prance = lancer({ legs: REAR, neck: -0.05, turn: -0.25, phase: 0.3, face: { moustache: 1.3, beard: 'sides', hat: 'cap' }, tail: 1.2 });
  put(prance, -2.6, -0.45, 0.08, { s: 1.2, tilt: 0.24, z: -0.74 });

  // Посрещачите: народът е с лице към войниците, зрителят отзад вижда гърбовете.
  const up = (l) => [[[0.215, -0.006, 1.435], [0.33, 0.1, l ? 1.62 : 1.25], [0.24, 0.3, l ? 1.86 : 1.38]], [[-0.215, -0.006, 1.435], [-0.32, 0.1, 1.24], [-0.16, 0.32, 1.3]]];
  const gun = [[0.25, 0.24, 0.16, 0.046], [0.265, 0.17, 0.5, 0.034], [0.27, 0.12, 0.75, 0.023], [0.31, -0.2, 1.8, 0.017]];
  const braid = (c) => { for (const s of SIDES) c.add(chain([[s * 0.05, -0.12, 1.6, 0.022], [s * 0.05, -0.17, 1.35, 0.022], [s * 0.04, -0.17, 1.05, 0.016]], 5), { k: 0.004 }); c.add(chain([[0.24, 0.3, 1.38, 0.07], [0.0, 0.34, 1.2, 0.09], [-0.16, 0.32, 1.3, 0.07]], 4), { k: 0.03 }); };
  const wife = villager({ kind: 'woman', arms: up(false), phase: 0.5, face: { hat: 'hood', brow: 0.1 }, extra: braid });
  const lad = villager({ kind: 'man', arms: up(true), phase: 1.4, face: { hat: 'kalpak', moustache: 1 }, rifle: gun });
  const elder = villager({ kind: 'cloak', arms: up(false), phase: 2.2, face: { hair: 'long', beard: 'long', moustache: 1 } });
  const crowdAt = [[lad, 0.05, -2.66, 0.05], [elder, 0.76, -2.7, -0.2], [wife, -0.66, -2.66, 0.15], [wife, 1.4, -2.46, -0.45], [elder, -1.32, -2.46, 0.4], [wife, 1.74, -1.72, -0.9], [lad, 1.96, -2.25, -0.8], [wife, -1.86, -1.9, 0.75]];
  crowdAt.forEach(([who, x, y, a], i) => put(who, x, y, a, { s: 1.04 + 0.05 * (i % 3) }));
  return cast.arrays(FRIEZE);
}

/** Релефните плочи: битката отзад, подписването в Сан Стефано и откриването на Учредителното събрание отстрани. */
function panels() {
  const cast = new Cast(), W = 3.3, H = 0.98;
  const slab = () => new Clay();
  const curtain = (c, u) => { for (let i = 0; i < 5; i++) c.add(chain([[-(u + i * 0.05 - 0.1), 0.012, H - 0.02, 0.022], [-(u + i * 0.03 - 0.06), 0.03, H * 0.55, 0.024], [-(u + i * 0.055 - 0.11), 0.01, 0.12, 0.022]], 4), { k: 0.012 }); };
  const battle = slab();
  const arms = [];
  for (let i = 0; i < 17; i++) {
    const q = Math.sin(i * 7.3) * 0.5 + 0.5, row = i % 2, foe = i > 9;
    mini(battle, { u: -1.42 + (i + 0.5) / 17 * 2.84, z: 0.05 + row * 0.2, s: 0.78 - row * 0.04, y: 0.055 - row * 0.02, dir: foe ? -1 : 1, lean: 0.2 + 0.3 * q, step: 0.3 + 0.12 * q, arms: q > 0.5 ? [2.4, 1.2] : [1.3, 0.8], hat: foe ? 'kalpak' : 'cap', robe: i % 5 === 3, k: 0.01 });
    // Пушка с щик, при вдигнатите ръце сабя.
    const x = 1.42 - (i + 0.5) / 17 * 2.84, d = foe ? 1 : -1, z0 = 0.05 + row * 0.2, y0 = 0.13 - row * 0.03;
    arms.push(q > 0.5 ? [[x + d * 0.16, y0, z0 + 0.6, 0.011], [x + d * 0.32, y0, z0 + 0.66, 0.01], [x + d * 0.46, y0, z0 + 0.68, 0.003]]
      : [[x - d * 0.12, y0, z0 + 0.42, 0.02], [x + d * 0.05, y0, z0 + 0.48, 0.014], [x + d * 0.36, y0, z0 + 0.55, 0.01], [x + d * 0.52, y0, z0 + 0.59, 0.004]]);
  }
  const signing = slab();
  curtain(signing, -1.35); curtain(signing, 1.35);
  for (const [x, w] of [[0.3, 0.3], [-0.55, 0.36]]) { signing.add(block([x, 0.03, 0.4], [w, 0.045, 0.018], 0.005)).add(block([x, 0.02, 0.24], [w * 0.8, 0.02, 0.15], 0.005), { k: 0.004 }); }
  for (const [u, dir, arms] of [[-0.95, 1, [0.9, 0.7]], [-0.28, -1, [0.8, 0.4]], [0.12, 1, [0.9, 0.5]], [1.0, -1, [1.1, 0.9]], [-0.6, 1, [0.5, 0.6]]]) {
    mini(signing, { u, z: 0.12, s: 0.72, y: 0.05, dir, lean: 0.12, kneel: 0.75, step: 0.2, arms, hat: 'none' });
    signing.add(block([-(u - dir * 0.13), 0.03, 0.4], [0.018, 0.035, 0.24], 0.006), { k: 0.004 });
  }
  const assembly = slab();
  curtain(assembly, -0.12); curtain(assembly, 0.12);
  assembly.add(block([0, 0.03, 0.24], [0.26, 0.05, 0.16], 0.006));
  for (let i = 0; i < 9; i++) mini(assembly, { u: 0.45 + i * 0.128, z: 0.08, s: 0.74, y: 0.035 + 0.02 * (i % 2), dir: -1, lean: 0.02, step: 0.08, arms: i % 3 ? [0.2, 0.3] : [0.7, 0.3], hat: 'none' });
  for (let i = 0; i < 7; i++) mini(assembly, { u: -1.48 + i * 0.145, z: 0.08, s: 0.74, y: 0.035 + 0.02 * (i % 2), dir: 1, lean: 0.02, step: 0.08, arms: [0.3, i % 2 ? 0.8 : 0.2], hat: i < 3 ? 'kalpak' : 'cap', robe: i < 3 });
  for (const [k, c, out] of [[2, battle, 4.18], [1, assembly, 3.13], [3, signing, 3.13]]) {
    const m = side(k, out, 2.32);
    if (k === 2) for (const path of arms) cast.add(chainTube(path, 1, 5), m);
    cast.add(c.mesh(0.024 * GRAIN), m).add(part(new THREE.BoxGeometry(W, 0.04, H)), m.clone().multiply(pose([0, -0.015, H / 2])));
    for (const [x, z, a, b] of [[0, -0.03, W / 2 + 0.07, 0.035], [0, H + 0.03, W / 2 + 0.07, 0.035], [W / 2 + 0.035, H / 2, 0.035, H / 2], [-W / 2 - 0.035, H / 2, 0.035, H / 2]]) cast.add(part(new THREE.BoxGeometry(2 * a, 0.12, 2 * b)), m.clone().multiply(pose([x, 0.01, z])));
  }
  wreath(cast, pose([0, 4.74, 0.98], -0.25), 0.36, { thick: 0.26, size: 0.3, rows: 6 });
  return cast.arrays(FRIEZE);
}

/** Лавровата лента по горния каменен блок; от двете страни я прекъсва издатината на конника. */
function laurel() {
  const cast = new Cast(), z = 4.2;
  for (const y of SIDES) garland(cast, [[-2.2, y * 3.24, z, 0.1], [0, y * 3.25, z, 0.105], [2.2, y * 3.24, z, 0.1]], { size: 0.17, out: [0, y, 0], step: 0.6, rows: 4, berries: false });
  for (const x of SIDES) for (const y of SIDES) garland(cast, [[x * 2.34, y * 1.2, z, 0.1], [x * 2.35, y * 2.1, z, 0.105], [x * 2.34, y * 3.1, z, 0.1]], { size: 0.17, out: [x, 0, 0], step: 0.6, rows: 4, berries: false });
  return cast.arrays(STONE);
}

export function sculpt(detail = 1) {
  GRAIN = detail > 1 ? 1.4 : 1;
  const rider = new Cast();
  join(rider, emperor(detail), pose([0, -0.05, 9.52]).scale(V3(1.74)));
  return { rider: rider.arrays(RIDER), frieze: frieze(), panels: panels(), laurel: laurel() };
}
