// Евлоги и Христо Георгиеви (Кирил Шиваров, 1934): двамата братя в кресла с висок гръб, с палта, преметнати
// през страничните облегалки. Всяка фигура е отделна отливка с начало пода на плинта.
import * as THREE from '../../../vendor/three/three.module.js';
import { SIDES, foot, grip, hand, head, leg, ridge, shoe, sitting, sleeve, suit, within } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, block, chain, ellipsoid, pose, relief, smooth } from './sculpt.js?v=34edf107';

const SCALE = 1.47;
const LOOK = { ...BRONZE, deep: '#101215', base: '#34383d', high: '#6b7076', patina: '#5f6e6c', amount: 0.14, roughness: 0.46, metalness: 0.34 };

/** Креслото с плата по страните; hem е височината на долния ръб отпред и отзад. */
function armchair(phase) {
  const c = new Clay();
  c.add(block([0, 0.08, -0.03], [0.5, 0.62, 0.032], 0.004));
  c.add(block([0, -0.12, 0.07], [0.44, 0.36, 0.075], 0.006), { k: 0.002 });
  c.add(block([0, -0.39, 0.6], [0.4, 0.07, 0.6], 0.012), { k: 0.004 });
  for (const s of SIDES) {
    c.add(block([s * 0.36, -0.39, 0.62], [0.05, 0.085, 0.62], 0.01), { k: 0.003 });
    c.add(block([s * 0.36, -0.39, 1.2], [0.062, 0.095, 0.03], 0.006), { k: 0.002 });
    c.add(block([s * 0.38, -0.1, 0.36], [0.055, 0.32, 0.36], 0.02), { k: 0.01 });
    // Палтото: дипли, които падат от облегалката и се разтварят към земята.
    const folds = (x, y, z) => 0.034 * smooth(0.82, 0.35, z) * (ridge(y * 13 + phase + s + 1.4 * Math.sin(z * 3 + y * 4)) - 0.35) + 0.007 * Math.sin(z * 17 + y * 9 + phase);
    const cloth = block([s * 0.43, -0.03, 0.47], [0.05, 0.4, 0.38], 0.05);
    const lean = { f: (x, y, z) => cloth.f(x - s * 0.06 * smooth(0.8, 0.1, z), y - 0.03 * (0.8 - z), z), lo: [cloth.lo[0] - 0.08, -0.45, 0.05], hi: [cloth.hi[0] + 0.08, 0.45, 0.87] };
    const cut = { f: (x, y, z) => Math.max(relief(lean, 0.04, folds).f(x, y, z), 0.14 + 0.09 * Math.sin(y * 7 + phase + s) - z), lo: lean.lo, hi: lean.hi };
    c.add({ ...cut, lo: cut.lo.map((v) => v - 0.04), hi: cut.hi.map((v) => v + 0.04) }, { k: 0.02 });
    c.add(chain([[s * 0.36, -0.34, 0.86, 0.05], [s * 0.39, -0.1, 0.845, 0.055], [s * 0.37, 0.16, 0.8, 0.05], [s * 0.33, 0.33, 0.7, 0.04]], 4), { k: 0.05 });
  }
  return c;
}

function brother(cast, { arms: [R, L], knees, feet, aims, belly, gap, portrait, turn, hands, phase }) {
  const size = new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE), torso = sitting([0, -0.12], 0.6, 0.09);
  const set = (clay, cell, m = new THREE.Matrix4(), tone = 1) => cast.add(clay.mesh(cell), size.clone().multiply(m), tone);
  const c = new Clay(), at = (p) => within(torso, p);
  suit(c, { belly, gap, low: 1.12, hem: 0.84, tie: 'bow', lapel: 1.15, phase, chain: true });
  sleeve(c, [[0.217, -0.006, 1.435], at(R[0]), at(R[1])], { r: [0.082, 0.072, 0.067, 0.052], folds: 0.016, phase });
  sleeve(c, [[-0.217, -0.006, 1.435], at(L[0]), at(L[1])], { r: [0.082, 0.072, 0.067, 0.052], folds: 0.016, phase: phase + 2 });
  set(c, 0.0118 * brother.detail, torso);

  const low = new Clay();
  low.add(ellipsoid([0, -0.1, 0.6], [0.21, 0.19, 0.14]));
  knees.forEach((k, i) => {
    const s = i ? -1 : 1, [x, y] = feet[i];
    leg(low, [[s * 0.1, -0.08, 0.62], k, [x, y, 0.13]], { r: [0.115, 0.095, 0.09, 0.082], folds: 0.018, phase: phase + i * 2 });
    shoe(low, foot([x, y, 0.085], aims[i]));
    low.add(chain([[s * 0.18, -0.14, 0.78, 0.06], [s * 0.24, 0.0, 0.7, 0.06], [s * 0.3, 0.14, 0.66, 0.04]], 4), { k: 0.05 });
  });
  // Полата на палтото между краката до плинта.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.055;
    low.add(chain([[x * 0.8, 0.14, 0.52, 0.045], [x, 0.2 + 0.01 * (i % 2), 0.36, 0.036], [x * 1.4, 0.2, 0.18, 0.034], [x * 1.9, 0.22 - 0.01 * i * i, 0.02, 0.03]], 4), { k: 0.026 });
  }
  set(low, 0.0132 * brother.detail);
  set(armchair(phase), 0.0165 * brother.detail, new THREE.Matrix4(), 0.9);
  set(head(portrait), 0.0058 * brother.detail, torso.clone().multiply(pose([0, 0.012, 1.668], -0.08, 0, turn)));
  hands.forEach(([shape, aim, back], i) => set(hand(shape), 0.0066 * brother.detail, grip([R, L][i][1], aim, back, i === 1)));
}

export function sculpt(detail = 1) {
  brother.detail = detail;
  const evlogi = new Cast(), hristo = new Cast();
  brother(evlogi, {
    arms: [[[0.37, 0.02, 0.84], [0.235, 0.25, 0.775]], [[-0.37, 0.02, 0.84], [-0.25, 0.25, 0.775]]],
    knees: [[0.24, 0.4, 0.62], [-0.22, 0.38, 0.62]], feet: [[0.19, 0.5], [-0.17, 0.42]], aims: [[0.3, 1], [-0.3, 1]],
    belly: 0.03, gap: (z) => 0.052 + 0.03 * smooth(1.1, 1.42, z), portrait: { moustache: 1.25, hair: 'crop', brow: 0.6, width: 1.05 }, turn: 0.06,
    hands: [[{ curl: [1.7, 1.8, 1.9, 2.0], thumb: { in: 0.9 } }, [-0.45, 0.85, 0.05], [0.25, 0.3, 1]], [{ curl: [1.4, 1.5, 1.7, 1.9], thumb: { in: 0.8 } }, [0.35, 0.92, -0.05], [-0.3, 0.2, 1]]], phase: 0.5,
  });
  brother(hristo, {
    arms: [[[0.38, 0.03, 0.85], [0.265, 0.24, 0.79]], [[-0.38, 0.0, 0.86], [-0.17, 0.17, 0.98]]],
    knees: [[0.24, 0.38, 0.62], [-0.24, 0.4, 0.62]], feet: [[0.14, 0.4], [-0.15, 0.54]], aims: [[0.25, 1], [-0.2, 1]],
    belly: 0.02, gap: (z) => 0.068 + 0.025 * smooth(1.1, 1.42, z), portrait: { moustache: 1.35, hair: 'crop', brow: 0.7, width: 1.02 }, turn: -0.04,
    hands: [[{ curl: [1.2, 1.3, 1.4, 1.6], thumb: { in: 0.7 } }, [-0.4, 0.85, -0.15], [0.2, 0.3, 1]], [{ curl: [2.5, 2.55, 2.6, 2.65], thumb: { in: 1, up: 0.4 } }, [0.85, 0.35, 0.35], [-0.3, 0.9, 0.2]]], phase: 2.2,
  });
  return { evlogi: evlogi.arrays(LOOK), hristo: hristo.arrays(LOOK) };
}
