// Иван Вазов по снимките на паметника: седнал върху скала, с книга в дясната ръка и обърната наляво глава.
// +Y е напред, +X е дясната му ръка; начало е плинтът.
import * as THREE from '../../../vendor/three/three.module.js';
import { crags } from './ornament.js?v=34edf107';
import { SIDES, foot, grip, hand, head, leg, ridge, shoe, sitting, sleeve, suit, within } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, block, ellipsoid, limb, placed, pose, relief } from './sculpt.js?v=34edf107';

const SCALE = 1.72;
const LOOK = { ...BRONZE, deep: '#111514', base: '#343b3a', high: '#6a716b', patina: '#86a093', amount: 0.42, roughness: 0.55 };
const TORSO = sitting([0.01, 0.0], 0.62, -0.05);
const R = { elbow: [0.32, 0.06, 0.86], wrist: [0.175, 0.33, 0.755] }, L = { elbow: [-0.36, 0.03, 0.87], wrist: [-0.215, 0.27, 0.765] };

function upper() {
  const c = new Clay(), at = (p) => within(TORSO, p);
  suit(c, { belly: 0.012, gap: (z) => Math.max(0, Math.min(0.062, (z - 1.12) * 0.2)), low: 1.12, hem: 0.86, tie: 'bow', lapel: 1.05, phase: 1 });
  sleeve(c, [[0.215, -0.006, 1.435], at(R.elbow), at(R.wrist)], { r: [0.08, 0.069, 0.064, 0.051], folds: 0.016 });
  sleeve(c, [[-0.215, -0.006, 1.435], at(L.elbow), at(L.wrist)], { r: [0.08, 0.069, 0.064, 0.051], folds: 0.016, phase: 2 });
  return c;
}

function lower() {
  const c = new Clay();
  c.add(ellipsoid([0, -0.03, 0.66], [0.225, 0.2, 0.17]));
  leg(c, [[0.095, 0.02, 0.645], [0.245, 0.49, 0.64], [0.3, 0.45, 0.13]], { r: [0.112, 0.092, 0.088, 0.08], folds: 0.017, phase: 1 });
  leg(c, [[-0.095, 0.02, 0.645], [-0.135, 0.48, 0.625], [-0.12, 0.37, 0.13]], { r: [0.112, 0.092, 0.088, 0.08], folds: 0.017, phase: 3 });
  shoe(c, foot([0.31, 0.45, 0.085], [0.42, 1]));
  shoe(c, foot([-0.12, 0.37, 0.085], [-0.06, 1]));
  // Полите на сакото и палтото, преметнато през скалата отляво.
  for (const s of SIDES) c.add(limb([s * 0.13, -0.08, 0.74], [s * 0.17, 0.1, 0.62], 0.1, 0.08), { k: 0.08 });
  const cloth = placed(block([0, 0, 0], [0.13, 0.27, 0.07], 0.05), pose([-0.27, -0.02, 0.585], 0.1, -0.42, 0));
  c.add(relief(cloth, 0.03, (x, y, z) => 0.026 * (ridge(y * 17 + 6 * x + 1.2 * Math.sin(z * 9)) - 0.4)), { k: 0.03 });
  const fall = block([-0.385, -0.03, 0.44], [0.035, 0.24, 0.17], 0.03);
  c.add(relief(fall, 0.05, (x, y, z) => 0.024 * (ridge(y * 17 - 2.3 + z * 3) - 0.4) - 0.6 * Math.max(0, 0.36 + 0.05 * Math.sin(y * 15) - z)), { k: 0.03 });
  return c;
}

/** Скалата: едри цепени блокове с остри ръбове и плоча с груби страни. */
function rock() {
  const c = new Clay(), rough = crags(0.022, 2.6), stone = (at, size, turn, k = 0.012) =>
    c.add(relief(placed(block([0, 0, 0], size, 0.012), pose(at, ...turn)), 0.022, rough), { k });
  stone([-0.02, -0.03, 0.27], [0.2, 0.25, 0.27], [0.12, -0.1, 0.35]);
  stone([0.12, 0.1, 0.24], [0.13, 0.17, 0.3], [-0.24, 0.16, 0.75]);
  stone([-0.08, 0.16, 0.2], [0.12, 0.13, 0.24], [-0.3, -0.14, -0.4]);
  stone([-0.3, -0.13, 0.22], [0.14, 0.22, 0.25], [0.1, 0.22, 0.2]);
  stone([-0.36, -0.3, 0.13], [0.15, 0.16, 0.2], [0.2, 0.3, -0.3]);
  stone([0.27, -0.2, 0.18], [0.12, 0.2, 0.22], [0.12, -0.3, -0.15]);
  stone([0.02, -0.33, 0.24], [0.27, 0.12, 0.27], [0.22, 0.05, 0.1]);
  c.add(relief(block([-0.02, 0.09, -0.045], [0.5, 0.57, 0.047], 0.012), 0.014, crags(0.014, 3.4)), { k: 0.01 });
  return c;
}

export function sculpt(detail = 1) {
  const cast = new Cast(), size = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE);
  const set = (clay, cell, m = new THREE.Matrix4(), tone = 1) => cast.add(clay.mesh(cell * detail), size.clone().multiply(m), tone);
  set(upper(), 0.0115, TORSO);
  set(lower(), 0.0125);
  set(rock(), 0.0165, new THREE.Matrix4(), 0.82);
  set(head({ moustache: 1.7, hair: 'crop', brow: 0.75, gaunt: 0.2, width: 1.03 }), 0.0058, TORSO.clone().multiply(pose([-0.004, 0.012, 1.668], 0.03, 0, 0.42)));
  set(hand({ curl: [0.8, 0.9, 1.0, 1.2], thumb: { in: 0.9 } }), 0.0066, grip(R.wrist, [-0.32, 0.62, -0.72], [0.35, 0.75, 0.5]));
  set(hand({ curl: [0.55, 0.6, 0.65, 0.8], thumb: { in: 0.2 }, spread: 0.09 }), 0.0066, grip(L.wrist, [0.32, 0.92, -0.2], [0.1, 0.25, 1], true));
  // Книгата, спусната между коленете.
  const book = new Clay(), m = pose([0.098, 0.47, 0.605], 0.62, 0.3, 0.42);
  book.add(block([0, 0, 0], [0.058, 0.014, 0.1], 0.002)).cut(block([0.056, 0, 0], [0.006, 0.009, 0.11], 0.001), { tone: 1.3 });
  book.add(limb([-0.058, 0, -0.1], [-0.058, 0, 0.1], 0.014), { k: 0.003 });
  set(book, 0.0062, m);
  return { figure: cast.arrays(LOOK) };
}
