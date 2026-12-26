// Скулптурата на Паметника на българския опълченец: войникът със Самарското знаме, четирите релефа и
// гирляндата. „figure“ е с начало горния край на пиедестала, „reliefs“ е от горната площадка нагоре.
import * as THREE from '../../../vendor/three/three.module.js';
import { crags, garland, mini, side, tablet } from './ornament.js?v=34edf107';
import { SIDES, boot, button, grip, hand, head, leg, medal, ridge, sleeve } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, along, ball, bell, block, both, chain, ellipsoid, girdle, limb, loft, placed, plate, pose, relief, smooth } from './sculpt.js?v=34edf107';

const SCALE = 1.4;
const LOOK = { ...BRONZE, deep: '#1a1912', base: '#57533c', high: '#8f8866', patina: '#667a63', amount: 0.24 };

function soldier() {
  const c = new Clay();
  const H = [[0.09, 0, 0.93], [-0.09, 0, 0.93]], K = [[0.135, 0.045, 0.5], [-0.15, 0.06, 0.5]], A = [[0.175, 0.0, 0.085], [-0.2, 0.045, 0.085]];
  H.forEach((h, i) => leg(c, [h, K[i], [...A[i].slice(0, 2), 0.3]], { r: [0.108, 0.093, 0.09, 0.082], folds: 0.015, phase: i * 2 }));
  K.forEach((k, i) => boot(c, [k[0], k[1] - 0.012, k[2] - 0.02], A[i], i ? [-0.5, 1] : [0.45, 1], { r: [0.083, 0.07, 0.054], top: 0.06 }));

  // Мундир: стегнат в кръста, полите се разтварят на дълбоки дипли.
  const coat = loft([[0.7, 0, -0.005, 0.232, 0.172, 0.168], [0.86, 0, 0, 0.218, 0.158, 0.165], [1.0, 0, 0.004, 0.19, 0.14, 0.135], [1.09, 0, 0.006, 0.178, 0.133, 0.122],
    [1.24, 0, 0.01, 0.202, 0.158, 0.135], [1.36, 0, 0.008, 0.212, 0.155, 0.142], [1.46, 0, -0.004, 0.17, 0.1, 0.12], [1.53, 0, -0.012, 0.08, 0.066, 0.076]], {
    square: 2.25, round: 0.012, amp: 0.02,
    fold: (a, z) => 0.024 * smooth(1.04, 0.74, z) * (ridge(a * 4 + 0.6) - 0.45 + 0.5 * Math.sin(a * 7 + 1)) + 0.0035 * bell(z, 1.16, 0.08) * Math.sin(z * 90 + 3 * Math.sin(a * 2)),
  });
  c.add(coat, { k: 0.02 });
  for (const s of SIDES) c.add(limb([s * 0.07, -0.012, 1.505], [s * 0.185, -0.006, 1.452], 0.055, 0.076), { k: 0.05 });
  c.add(ellipsoid([0, 0.115, 1.32], [0.165, 0.055, 0.11]), { k: 0.06 });
  const chest = c.skin();

  const R = [[0.225, -0.008, 1.435], [0.445, -0.115, 1.215], [0.275, 0.06, 1.055]], L = [[-0.225, -0.008, 1.435], [-0.335, 0.0, 1.16], [-0.235, 0.225, 1.17]];
  sleeve(c, R, { r: [0.082, 0.068, 0.062, 0.048], folds: 0.014 });
  sleeve(c, L, { r: [0.082, 0.066, 0.062, 0.05], folds: 0.014, phase: 2 });

  // Закопчаване, яка, пагони, колан с плочка.
  let on = c.skin();
  c.wire(on.line([[-0.012, 1.47], [-0.012, 1.3], [-0.012, 1.1], [-0.012, 0.9], [-0.02, 0.72]], 0.0045), 0.9);
  for (const z of [1.42, 1.335, 1.25, 1.165, 1.0, 0.91, 0.82]) button(c, on(0.004, z), 0.0125);
  c.add(loft([[1.505, 0, -0.008, 0.075, 0.074, 0.08], [1.553, 0, -0.004, 0.069, 0.072, 0.07]], { round: 0.004 }), { k: 0.008 });
  for (const s of SIDES) {
    c.add(placed(plate([[0, 0], [s * 0.072, -0.012], [s * 0.082, -0.05], [s * 0.012, -0.066]].map(([u, v]) => [u, v]), -0.002, 0.006, 0.002),
      on(s * 0.012, 1.505).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(Math.PI))), { k: 0.002 });
    // Пагон.
    c.add(placed(block([0, 0, 0], [0.066, 0.031, 0.006], 0.004), pose([s * 0.17, -0.008, 1.531], 0, s * 0.31, 0)), { k: 0.003, tone: 1.1 });
    c.add(ball([s * 0.118, -0.008, 1.553], 0.009), { k: 0.001, tone: 1.15 });
  }
  c.add(girdle(coat, 1.052, 1.106, 0.011), { k: 0.003 });
  on = c.skin();
  c.add(placed(block([0, 0.004, 0], [0.036, 0.007, 0.032], 0.004), on(0, 1.079)), { k: 0.001, tone: 1.15 });
  c.add(placed(block([0, 0.011, 0], [0.02, 0.004, 0.018], 0.003), on(0, 1.079)), { k: 0.001, tone: 1.2 });
  // Револверният шнур от яката до кобура и паласките на колана.
  c.wire(chest.line([[-0.06, 1.5], [-0.05, 1.36], [0.05, 1.2], [0.15, 1.1]], 0.0068, { lift: 0.003, n: 8 }));
  c.wire(chest.line([[0.055, 1.5], [0.052, 1.4], [0.02, 1.305], [-0.02, 1.32]], 0.0055, { lift: 0.003 }));
  const hip = chest([0.17, 0.09, 0.98], [-0.75, -1, 0]);
  c.add(placed(block([0, 0.022, -0.035], [0.042, 0.028, 0.095], 0.016), hip), { k: 0.004 });
  c.add(placed(block([0, 0.04, 0.03], [0.046, 0.018, 0.04], 0.01), hip), { k: 0.003 });
  c.add(placed(block([0, 0.018, -0.022], [0.034, 0.02, 0.034], 0.007), on(-0.115, 1.062)), { k: 0.003 });
  // Кръстовете за храброст на лявата гръд.
  [[-0.055, 1.352], [-0.098, 1.35], [-0.139, 1.342]].forEach(([x, z], i) => medal(c, on(x, z), i === 2 ? 'coin' : 'cross'));
  medal(c, on(-0.09, 1.285), 'coin');
  // Джобове на полите и цепка отзад.
  for (const s of SIDES) c.wire(chest.line([[s * 0.085, 0.965], [s * 0.15, 0.95]], 0.006));
  c.cut(on.path([[0, -0.8, 1.02], [0, -0.8, 0.86], [0, -0.8, 0.7]], 0.004, { dir: [0, 1, 0] }), { k: 0.006 });

  // Сабя зад левия крак: ножница с халки и гард.
  c.add(chain([[-0.2, -0.13, 1.03, 0.017], [-0.06, -0.25, 0.72, 0.0185], [0.13, -0.32, 0.44, 0.0175], [0.31, -0.35, 0.27, 0.013]], 5), { k: 0.004 });
  c.add(chain([[-0.2, -0.13, 1.03, 0.012], [-0.235, -0.06, 1.12, 0.014], [-0.225, -0.005, 1.17, 0.012]], 3), { k: 0.004, tone: 1.1 });
  c.add(chain([[-0.21, -0.1, 1.05, 0.006], [-0.265, -0.04, 1.1, 0.006], [-0.235, 0.005, 1.165, 0.006]], 3), { k: 0.002, tone: 1.1 });
  return c;
}

/** Самарското знаме: наклонена дръжка с копие, платът е събран по нея и се издува над ръката. */
function banner() {
  const c = new Clay();
  const foot = new THREE.Vector3(0.05, 0.24, 0.0), top = new THREE.Vector3(-0.62, 0.17, 2.74);
  const at = (t, dx = 0, dy = 0) => {
    const p = foot.clone().lerp(top, t);
    return [p.x + dx, p.y + dy, p.z];
  };
  c.add(limb(at(0), at(1), 0.0175, 0.0165), { tone: 1.05 });
  c.add(limb(at(0), at(0.05), 0.012, 0.024), { k: 0.004, tone: 1.1 });
  for (const t of [0.05, 0.085]) c.add(limb(at(t), at(t + 0.006), 0.026), { k: 0.003, tone: 1.1 });
  // Наметнатият плат: надлъжни дипли, които се завъртат към ръката.
  const axis = along(at(0.36, -0.13, 0.0), at(0.985, -0.03, 0.0), [0, 1, 0]);
  const l = 0.625 * foot.distanceTo(top);
  c.add(placed(loft([[-0.02, 0.0, 0.0, 0.09, 0.075, 0.075], [0.07, 0.0, 0.0, 0.165, 0.115, 0.11], [0.25, 0, 0, 0.18, 0.12, 0.115], [0.6, 0, 0, 0.152, 0.1, 0.1], [1.05, 0, 0, 0.105, 0.075, 0.075], [1.5, 0, 0, 0.062, 0.052, 0.052], [l, 0, 0, 0.032, 0.032, 0.032]], {
    round: 0.03, amp: 0.036,
    fold: (a, z) => 0.034 * smooth(l, 0.9, z) * (ridge(a * 3.5 + 0.9 * Math.sin(z * 2.1) + 1.2 * smooth(0.5, 0, z)) - 0.42) + 0.012 * Math.sin(a * 9 + z * 5) * smooth(1.5, 0.4, z),
  }), axis), { k: 0.03 });
  // Дъното се подвива на рула към юмрука.
  for (let i = 0; i < 6; i++) {
    const w = 0.11 + i * 0.035, y = 0.075 - i * 0.026;
    c.add(chain([[...at(0.445, 0.01, y * 0.5), 0.022], [...at(0.385, -w * 0.75, y + 0.045), 0.03], [...at(0.4 + 0.012 * i, -w - 0.07, y + 0.01), 0.032], [...at(0.54 + i * 0.03, -w * 0.62, y), 0.014]], 5), { k: 0.028 });
  }
  // Панделките под върха, ябълката и копието с кръст.
  for (const s of SIDES) {
    c.add(chain([[...at(0.985), 0.02], [...at(0.985, s * 0.055, 0.03), 0.026], [...at(0.955, s * 0.085, 0.02), 0.022], [...at(0.925, s * 0.06, 0.01), 0.008]], 4), { k: 0.012 });
  }
  c.add(limb(at(0.975), at(0.992), 0.032, 0.028), { k: 0.008 });
  const tip = along(at(1), at(1.1), [0, 1, 0]);
  c.add(placed(ellipsoid([0, 0, 0.02], [0.026, 0.026, 0.03]), tip), { k: 0.004, tone: 1.1 });
  c.add(placed(plate([[-0.012, 0.03], [-0.05, 0.085], [-0.022, 0.1], [-0.036, 0.135], [0, 0.245], [0.036, 0.135], [0.022, 0.1], [0.05, 0.085], [0.012, 0.03]], -0.008, 0.008, 0.003),
    tip.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI))), { k: 0.003, tone: 1.15 });
  return c;
}

/** Скалата под нозете му. */
function rock() {
  const c = new Clay();
  c.add(relief(block([0, 0, -0.035], [0.44, 0.36, 0.05], 0.03), 0.035, crags(0.035, 2.2)));
  c.add(relief(ellipsoid([-0.24, 0.2, -0.02], [0.17, 0.15, 0.06]), 0.03, crags(0.03, 2.6)), { k: 0.03 });
  c.add(relief(ellipsoid([0.2, -0.16, -0.02], [0.2, 0.15, 0.055]), 0.03, crags(0.03, 2.4)), { k: 0.03 });
  return c;
}

const W = 1.12, HP = 0.82; // релефното пано
const FRAME = block([0, 0, HP / 2], [W / 2 + 0.005, 0.2, HP / 2 + 0.005]);

/** „Защитата на Орлово гнездо“ по картината на Алексей Попов. */
function eaglesNest() {
  const rough = crags(0.05, 2.4), c = tablet(W, HP, { relief: (x, z) => rough(x, z, 0.3) * 0.5 });
  c.add(relief(ellipsoid([-0.02, 0.0, 0.1], [0.36, 0.07, 0.17]), 0.03, crags(0.03, 5)), { k: 0.03 });
  c.add(relief(ellipsoid([-0.36, 0.0, 0.12], [0.2, 0.06, 0.12]), 0.03, crags(0.03, 5)), { k: 0.03 });
  mini(c, { u: 0.02, z: 0.2, s: 0.5, y: 0.05, step: 0.5, lean: -0.06, arms: [3.0, 2.8], turn: 0.05 });
  c.add(relief(ellipsoid([-0.06, 0.09, 0.77], [0.075, 0.045, 0.03]), 0.01, crags(0.012, 9)), { k: 0.005 });
  mini(c, { u: -0.17, z: 0.22, s: 0.42, y: 0.035, dir: -1, lean: 0.35, step: 0.42, arms: [1.0, 0.7], tool: 'rifle' });
  mini(c, { u: -0.12, z: 0.3, s: 0.42, y: 0.02, dir: -1, lean: 0.1, arms: [2.5, 0.8] });
  mini(c, { u: 0.15, z: 0.28, s: 0.4, y: 0.02, dir: -1, lean: 0.05, arms: [0.9, 1.1] });
  mini(c, { u: 0.22, z: 0.07, s: 0.42, y: 0.055, dir: -1, lean: 0.4, kneel: 1, arms: [1.7, 1.2] });
  mini(c, { u: 0.36, z: 0.18, s: 0.42, y: 0.035, dir: -1, lean: 0.55, step: 0.4, arms: [0.8, 0.4], tool: 'rifle' });
  mini(c, { u: 0.4, z: 0.02, s: 0.36, y: 0.06, dir: 1, lean: 0.7, kneel: 1, arms: [1.0, 0.6] });
  mini(c, { u: 0.49, z: 0.03, s: 0.34, y: 0.05, dir: -1, lean: 0.4, kneel: 1, arms: [0.9, null] });
  mini(c, { u: -0.33, z: 0.47, s: 0.3, y: 0.01, dir: 1, lean: 0.5, step: 0.4, arms: [1.4, 1.0] });
  return c.clip(FRAME);
}

/** Освещаването на Самарското знаме в Плоещ. */
function blessing() {
  const rough = crags(0.02, 2.2), c = tablet(W, HP, { relief: (x, z) => rough(x, z, 0.8) * smooth(0.3, 0.05, z) });
  for (let i = 0; i < 11; i++) {
    const u = -0.5 + i * 0.1;
    mini(c, { u, z: 0.36 + 0.02 * Math.sin(i * 2), s: 0.4, y: 0.012, dir: u < 0 ? 1 : -1, lean: 0.02, arms: [0.5, 0.2], hat: i % 3 ? 'cap' : 'kalpak' });
  }
  mini(c, { u: -0.2, z: 0.24, s: 0.52, y: 0.045, dir: 1, lean: 0.05, arms: [1.4, 1.1], robe: true, hat: 'kalpak' });
  mini(c, { u: -0.31, z: 0.27, s: 0.47, y: 0.03, dir: 1, lean: 0.05, arms: [1.0, 0.8], robe: true, hat: 'kalpak' });
  mini(c, { u: 0.12, z: 0.24, s: 0.54, y: 0.04, dir: -1, lean: 0.0, arms: [1.1, 0.2] });
  mini(c, { u: 0.21, z: 0.21, s: 0.5, y: 0.055, dir: -1, lean: 0.2, kneel: 1, arms: [1.6, 1.3], tool: 'flag' });
  // Знамето, разпънато между свещеника и опълченеца, с кръста по средата.
  const cloth = plate([[-0.1, 0.24], [0.13, 0.27], [0.11, 0.6], [-0.03, 0.55]], -0.055, -0.03, 0.006);
  c.add(placed(relief(cloth, 0.012, (x, y) => 0.011 * ridge(x * 42 + 3 * y)), new THREE.Matrix4().makeRotationX(Math.PI / 2)), { k: 0.006, tone: 1.05 });
  c.add(block([0.035, 0.066, 0.42], [0.009, 0.006, 0.075], 0.002), { k: 0.002, tone: 1.2 }).add(block([0.035, 0.066, 0.44], [0.048, 0.006, 0.009], 0.002), { k: 0.002, tone: 1.2 });
  for (const [u, dir] of [[-0.47, 1], [-0.36, 1], [-0.43, 1], [0.36, -1], [0.45, -1]]) {
    mini(c, { u, z: 0.1 + 0.07 * Math.abs(Math.sin(u * 9)), s: 0.42, y: 0.045, dir, lean: 0.25, kneel: 1, arms: [0.9, 0.6], hat: 'none' });
  }
  return c.clip(FRAME);
}

/** Кон за релеф: u е средата на тялото, dir накъде гледа, s е височината при холката. */
function pony(c, { u, z, s = 0.25, dir: to = 1, y = 0.03, tilt = 0, ox = false }) {
  const dir = -to, q = s / 1.5, P = (a, b, d = 0) => [-u + dir * (a * Math.cos(tilt) - (b - 1) * Math.sin(tilt)) * q, y + d * q, z + (b + a * Math.sin(tilt)) * q];
  const k = { k: 0.05 * s };
  c.add(limb(P(-0.55, 1.15), P(0.45, 1.12), 0.3 * q, 0.29 * q));
  for (const [a, b] of [[-0.68, -0.05], [-0.5, 0.05], [0.42, -0.05], [0.6, 0.05]]) c.add(limb(P(a, 1.0, b), P(a + 0.04, 0.5, b), 0.13 * q, 0.07 * q), k).add(limb(P(a + 0.04, 0.5, b), P(a, 0.05, b), 0.06 * q, 0.065 * q), k);
  const nose = ox ? P(1.25, 0.95) : P(1.2, 1.45), poll = ox ? P(0.88, 1.25) : P(0.92, 1.78);
  c.add(limb(P(0.5, 1.2), poll, 0.24 * q, 0.14 * q), k).add(limb(poll, nose, 0.13 * q, 0.075 * q), k);
  c.add(chain([[...P(-0.82, 1.25), 0.05 * q], [...P(-1.0, 1.0), 0.07 * q], [...P(-0.98, 0.45), 0.03 * q]], 3), k);
  if (ox) for (const e of SIDES) c.add(chain([[...poll, 0.04 * q], [...P(0.95, 1.5, e * 0.12), 0.035 * q], [...P(1.1, 1.65, e * 0.1), 0.015 * q]], 3), k);
}

/** Зимното преминаване на Балкана през Троянския проход. */
function mountainPass() {
  const rough = crags(0.06, 1.9), c = tablet(W, HP, { relief: (x, z) => rough(x, z, 1.7) * (0.35 + 0.5 * smooth(0.12, 0.4, Math.abs(x + 0.15 - (z - 0.4) * 0.5))) });
  c.add(relief(chain([[0.52, 0, 0.5, 0.06], [0.42, 0, 0.66, 0.07], [0.46, 0, 0.78, 0.05]], 3), 0.03, crags(0.03, 6)), { k: 0.03 });
  pony(c, { u: -0.36, z: 0.1, s: 0.2, dir: 1 });
  mini(c, { u: -0.37, z: 0.2, s: 0.27, y: 0.04, dir: 1, step: 0.1, arms: [0.9, null], hat: 'kalpak' });
  pony(c, { u: 0.02, z: 0.07, s: 0.18, dir: 1, ox: true });
  pony(c, { u: 0.1, z: 0.13, s: 0.17, dir: 1, ox: true, y: 0.02 });
  pony(c, { u: 0.07, z: 0.27, s: 0.12, dir: 1, ox: true, y: 0.02 });
  mini(c, { u: 0.3, z: 0.08, s: 0.24, y: 0.04, dir: -1, lean: -0.1, arms: [2.5, 0.6], robe: true, hat: 'kalpak' });
  pony(c, { u: -0.06, z: 0.42, s: 0.13, dir: -1, y: 0.02 });
  pony(c, { u: 0.06, z: 0.45, s: 0.13, dir: 1, y: 0.02 });
  pony(c, { u: 0.23, z: 0.42, s: 0.13, dir: 1, y: 0.02 });
  mini(c, { u: -0.07, z: 0.47, s: 0.18, y: 0.03, dir: -1, arms: [2.6, 0.4] });
  mini(c, { u: -0.17, z: 0.41, s: 0.18, y: 0.025, dir: 1, arms: [1.0, 0.4] });
  mini(c, { u: 0.23, z: 0.47, s: 0.17, y: 0.03, dir: 1, arms: [0.8, 0.4] });
  pony(c, { u: 0.12, z: 0.65, s: 0.11, dir: -1, y: 0.015 });
  pony(c, { u: 0.28, z: 0.62, s: 0.12, dir: 1, y: 0.015, tilt: -0.2 });
  return c.clip(FRAME);
}

/** Картата на бойния път: Дунав, Балканът и пътят от Плоещ до Сан Стефано. */
function campaign() {
  const rough = crags(0.05, 3.2), balkan = (x, z) => bell(z + 0.12 * x, 0.36, 0.11) * smooth(-0.5, -0.3, -x) * smooth(-0.36, -0.1, x + 0.6);
  const c = tablet(W, HP, { relief: (x, z) => 0.018 * balkan(x, z) + rough(x, z, 0.4) * 0.55 * balkan(x, z) });
  const line = (points, r, tone, cut) => c[cut ? 'cut' : 'add'](chain(points.map(([u, z]) => [-u, cut ? 0.002 : 0.006, z, r]), 5), { k: 0.004, tone });
  line([[-0.45, 0.76], [-0.36, 0.66], [-0.22, 0.6], [-0.19, 0.53], [0.05, 0.52], [0.2, 0.53], [0.33, 0.61], [0.45, 0.65], [0.52, 0.64]], 0.006, 0.8, true);
  line([[0.4, 0.75], [0.24, 0.7], [0.19, 0.58], [0.14, 0.51], [0.13, 0.4], [0.16, 0.32], [0.24, 0.27], [0.36, 0.23], [0.5, 0.17]], 0.0075, 1.5);
  for (const [u, z] of [[0.24, 0.7], [0.15, 0.5], [0.13, 0.44], [0.13, 0.38], [0.17, 0.32], [0.24, 0.27], [0.5, 0.17]]) c.add(ellipsoid([-u, 0.006, z], [0.013, 0.01, 0.013]), { k: 0.002, tone: 1.3 });
  return c.clip(FRAME);
}

export function sculpt(detail = 1) {
  const figure = new Cast(), size = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE);
  const set = (clay, cell, m = new THREE.Matrix4(), tone = 1) => figure.add(clay.mesh(cell * detail), size.clone().multiply(m), tone);
  set(soldier(), 0.0125);
  set(rock(), 0.02, new THREE.Matrix4(), 0.75);
  set(banner(), 0.0135);
  // Главата е леко наляво, към знамето.
  set(head({ moustache: 1.35, beard: 'sides', hat: 'kalpak', brow: 0.7 }), 0.0062, pose([-0.006, 0.014, 1.662], 0.02, 0, 0.42));
  set(hand({ curl: [0.9, 1.0, 1.05, 1.1], thumb: { in: 0.1, up: 0.3 } }), 0.0068, grip([0.272, 0.066, 1.052], [-0.62, 0.72, -0.62], [0.72, 0.6, 0.2]));
  set(hand({ curl: [2.5, 2.6, 2.65, 2.7], thumb: { in: 1, up: 0.5 } }), 0.0068, grip([-0.24, 0.215, 1.165], [0.35, 0.85, 0.12], [-0.9, 0.35, 0.3], true));

  const reliefs = new Cast(), z = 1.445, cell = 0.0145 * detail;
  const narrow = (k) => side(k, 0.685, z).scale(new THREE.Vector3(0.9, 1, 1));
  reliefs.add(eaglesNest().mesh(cell), side(0, 0.635, z));
  reliefs.add(blessing().mesh(cell), narrow(1)); // изток
  reliefs.add(campaign().mesh(cell), side(2, 0.635, z));
  reliefs.add(mountainPass().mesh(cell), narrow(3)); // запад
  // Лавровата гирлянда виси на два провеса по всяка страна на долния блок.
  for (let k = 0; k < 4; k++) {
    const w = k % 2 ? 0.83 : 0.88, out = k % 2 ? 0.88 : 0.83;
    for (const s of SIDES) {
      const swag = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8, u = (t - 0.5) * 2;
        return [s * w * (0.02 + 0.96 * t), 0.03 + 0.02 * (1 - u * u), 0.6 - 0.24 * (1 - u * u), 0.034 + 0.026 * (1 - u * u)];
      });
      garland(reliefs, swag, { size: 0.105, matrix: side(k, out), rows: 4, step: 0.36 });
    }
  }
  return { figure: figure.arrays(LOOK), reliefs: reliefs.arrays(LOOK) };
}
