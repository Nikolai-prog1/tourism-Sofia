// Петко и Пенчо Славейкови (Георги Чапкънов, 1998) в естествен ръст: „people“ са двете фигури с бастуна,
// „iron“ са чугунените страници на пейката. Начало е паважът под средата на пейката, +Y е напред към площада;
// Петко е отдясно на композицията (+X), мястото до Пенчо е свободно.
import * as THREE from '../../../vendor/three/three.module.js';
import { SIDES, foot, grip, hand, head, leg, mantle, ridge, shoe, sitting, sleeve, suit, within } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, chain, curve, ellipsoid, limb, pose, smooth } from './sculpt.js?v=34edf107';

const LOOK = { ...BRONZE, deep: '#120f0b', base: '#3a332a', high: '#76684c', patina: '#5a5a48', amount: 0.1, roughness: 0.36, metalness: 0.45 };
const IRON = { deep: '#0b0b0c', base: '#1d1e20', high: '#393a3d', patina: '#2a2b2c', amount: 0.05, roughness: 0.5, metalness: 0.3 };
const GOLD = 2.1; // местата, излъскани от минувачите
const SEAT = 0.55;

function petko(put) {
  const x = 0.78, torso = sitting([x, -0.09], SEAT, -0.03), at = (p) => within(torso, p);
  const R = [[x + 0.3, 0.1, 0.83], [x + 0.13, 0.33, 0.93]], L = [[x - 0.29, 0.1, 0.83], [x - 0.05, 0.31, 0.93]];
  const c = new Clay();
  suit(c, { belly: 0.055, gap: (z) => 0.05 + 0.03 * smooth(1.1, 1.42, z), low: 1.2, tie: 'tie', lapel: 1.0, phase: 0.4 });
  // Широко палто, наметнато върху раменете: пада до пейката и оставя ръцете отпред.
  mantle(c, [[0.84, 0, -0.02, 0.315, 0.2, 0.2], [1.02, 0, -0.01, 0.325, 0.215, 0.185], [1.2, 0, 0, 0.32, 0.215, 0.172], [1.35, 0, 0, 0.272, 0.19, 0.162], [1.45, 0, -0.006, 0.205, 0.135, 0.136], [1.52, 0, -0.012, 0.105, 0.085, 0.09]],
    { open: (z) => [-0.12 - 0.1 * smooth(1.2, 0.9, z) + 0.05 * smooth(1.3, 1.5, z), 0.12 + 0.1 * smooth(1.2, 0.9, z) - 0.05 * smooth(1.3, 1.5, z)], folds: 0.024, count: 6, phase: 1, top: 1.42, t: 0.014, k: 0.012 });
  sleeve(c, [[0.215, 0.01, 1.42], at(R[0]), at(R[1])], { r: [0.095, 0.1, 0.092, 0.075], folds: 0.018, cuff: 0, phase: 1 });
  sleeve(c, [[-0.215, 0.01, 1.42], at(L[0]), at(L[1])], { r: [0.095, 0.1, 0.092, 0.075], folds: 0.018, cuff: 0, phase: 3 });
  put(c, 0.0112, torso);
  put(head({ hat: 'felt', beard: 'full', moustache: 1.1, hair: 'short', brow: 0.7, width: 1.03 }), 0.0055, torso.clone().multiply(pose([0, 0.03, 1.665], -0.06, 0, 0.3)));
  const low = new Clay();
  low.add(ellipsoid([x, -0.07, SEAT], [0.215, 0.18, 0.13]));
  leg(low, [[x + 0.1, -0.05, SEAT + 0.02], [x + 0.2, 0.4, 0.5], [x + 0.17, 0.44, 0.12]], { r: [0.112, 0.092, 0.088, 0.082], folds: 0.016, phase: 1 });
  leg(low, [[x - 0.1, -0.05, SEAT + 0.02], [x - 0.13, 0.4, 0.5], [x - 0.16, 0.5, 0.12]], { r: [0.112, 0.092, 0.088, 0.082], folds: 0.016, phase: 4 });
  put(low, 0.0125);
  for (const [px, py, aim] of [[x + 0.17, 0.44, [0.22, 1]], [x - 0.16, 0.5, [-0.12, 1]]]) {
    const s = new Clay();
    shoe(s, foot([px, py, 0.085], aim));
    put(s, 0.0085, undefined, 1.5);
  }
  // Двете длани върху дръжката на бастуна.
  put(hand({ curl: [1.3, 1.4, 1.5, 1.6], thumb: { in: 0.6 } }), 0.0062, grip([x + 0.125, 0.335, 0.945], [-0.9, 0.35, -0.05], [0.15, 0.35, 1]), GOLD);
  put(hand({ curl: [1.1, 1.2, 1.3, 1.5], thumb: { in: 0.5 } }), 0.0062, grip([x - 0.05, 0.315, 0.965], [0.85, 0.5, 0.0], [-0.1, 0.35, 1], true), GOLD);
  const cane = new Clay();
  cane.wire(curve([[x + 0.04, 0.4, 0.93, 0.0125], [x + 0.05, 0.44, 0.62, 0.0115], [x + 0.06, 0.49, 0.3, 0.0105], [x + 0.07, 0.53, 0.0, 0.0095]], 6), 1.1);
  for (const t of [0.12, 0.3, 0.5, 0.7]) cane.add(limb([x + 0.043 + 0.027 * t, 0.4 + 0.13 * t, 0.93 * (1 - t)], [x + 0.044 + 0.027 * t, 0.402 + 0.13 * t, 0.93 * (1 - t) - 0.008], 0.0138));
  cane.add(chain([[x + 0.03, 0.38, 0.93, 0.0135], [x + 0.045, 0.4, 0.955, 0.014], [x + 0.0, 0.4, 0.955, 0.013]], 4), { k: 0.004 });
  put(cane, 0.006, undefined, 1.25);
}

function pencho(put) {
  const x = 0.14, torso = sitting([x, -0.09], SEAT, 0.1), at = (p) => within(torso, p);
  const R = [[x + 0.36, -0.2, 0.93], [x + 0.52, -0.29, 0.9]], L = [[x - 0.31, 0.0, 0.8], [x - 0.24, 0.24, 0.655]];
  const c = new Clay();
  suit(c, { belly: 0.0, gap: (z) => 0.092 + 0.02 * smooth(1.1, 1.4, z) + 0.05 * smooth(1.0, 0.85, z), low: 1.16, tie: 'bow', lapel: 0.95, phase: 2, chain: true });
  sleeve(c, [[0.213, -0.006, 1.435], at(R[0]), at(R[1])], { r: [0.078, 0.067, 0.062, 0.05], folds: 0.015, phase: 1 });
  sleeve(c, [[-0.213, -0.006, 1.435], at(L[0]), at(L[1])], { r: [0.078, 0.067, 0.062, 0.05], folds: 0.015, phase: 3 });
  put(c, 0.0112, torso);
  put(head({ beard: 'short', moustache: 1.5, hair: 'swept', brow: 0.7, gaunt: 0.5 }), 0.0055, torso.clone().multiply(pose([0, 0.012, 1.668], 0.14, 0, -0.16)), 1.1);
  const low = new Clay();
  low.add(ellipsoid([x, -0.07, SEAT], [0.19, 0.17, 0.12]));
  // Глезените са кръстосани.
  leg(low, [[x + 0.09, -0.05, SEAT + 0.02], [x + 0.14, 0.41, 0.49], [x - 0.09, 0.66, 0.14]], { r: [0.105, 0.085, 0.08, 0.07], folds: 0.015, phase: 1 });
  leg(low, [[x - 0.09, -0.05, SEAT + 0.02], [x - 0.15, 0.41, 0.5], [x - 0.02, 0.58, 0.12]], { r: [0.105, 0.085, 0.08, 0.07], folds: 0.015, phase: 3 });
  for (const s of SIDES) low.add(chain([[x + s * 0.17, -0.14, 0.72, 0.05], [x + s * 0.22, -0.02, 0.63, 0.05], [x + s * 0.245, 0.09, 0.57, 0.03]], 4), { k: 0.05 });
  put(low, 0.012);
  // Лъскавото дясно коляно.
  for (const [px, py, pz, aim, pitch] of [[x - 0.09, 0.67, 0.1, [-0.5, 1], -0.12], [x - 0.02, 0.58, 0.085, [0.12, 1], 0]]) {
    const s = new Clay();
    shoe(s, foot([px, py, pz], aim, pitch));
    put(s, 0.0085, undefined, 1.5);
  }
  put(hand({ curl: [1.4, 1.5, 1.6, 1.7], thumb: { in: 0.6 } }), 0.0062, grip(L[1], [0.15, 0.95, -0.22], [-0.3, 0.3, 1], true), GOLD);
  put(hand({ curl: [1.6, 1.7, 1.8, 1.9], thumb: { in: 0.5 } }), 0.0062, grip(R[1], [0.9, 0.1, -0.15], [0.05, -0.6, 0.8]));
}

/** Чугунена страница: крака, облегалка и подлакътник със завъртян край. */
function side(c, x) {
  const rod = (points, r = 0.0165) => c.wire(curve(points.map(([y, z, q = r]) => [x, y, z, q]), 7));
  rod([[-0.42, 0.0, 0.024], [-0.35, 0.14], [-0.3, 0.3], [-0.29, 0.42], [-0.34, 0.6], [-0.4, 0.78], [-0.44, 0.9, 0.014]], 0.02);
  rod([[-0.44, 0.9], [-0.47, 0.925], [-0.5, 0.9], [-0.475, 0.875]], 0.012);
  rod([[0.27, 0.0, 0.026], [0.255, 0.06, 0.02], [0.26, 0.18, 0.026], [0.25, 0.3, 0.02], [0.22, 0.4, 0.022]], 0.022);
  rod([[-0.3, 0.42], [-0.1, 0.4], [0.1, 0.4], [0.24, 0.415]], 0.02);
  rod([[-0.32, 0.2], [-0.1, 0.32], [0.08, 0.33], [0.24, 0.24]], 0.011);
  // Подлакътникът се спуска от облегалката и се навива на охлюв над предния крак.
  const scroll = Array.from({ length: 13 }, (_, i) => {
    const a = 1.9 - i * 0.52, r = 0.082 * (1 - i / 15);
    return [0.205 + r * Math.cos(a), 0.555 + r * Math.sin(a), 0.017 * (1 - i / 26)];
  });
  rod([[-0.385, 0.72], [-0.3, 0.71], [-0.17, 0.655], [-0.02, 0.63], [0.1, 0.645], ...scroll], 0.018);
  rod([[0.24, 0.42], [0.275, 0.48], [0.262, 0.54]], 0.015);
  for (const [y, z, r] of [[0.255, 0.025, 0.036], [0.257, 0.1, 0.031], [0.255, 0.235, 0.032], [-0.42, 0.02, 0.032], [0.205, 0.555, 0.022], [-0.29, 0.42, 0.03]]) c.add(ellipsoid([x, y, z], [r * 0.85, r, r * 0.7]));
  for (const s of SIDES) c.add(ellipsoid([x + s * 0.012, 0.03, 0.5], [0.006, 0.028, 0.018]));
}

export function sculpt(detail = 1) {
  const people = new Cast(), iron = new Cast();
  const put = (clay, cell, m, tone = 1) => people.add(clay.mesh(cell * detail), m, tone);
  petko(put);
  pencho(put);
  const c = new Clay();
  for (const x of [1.17, -1.17]) side(c, x);
  iron.add(c.mesh(0.0095 * detail));
  void ridge;
  return { people: people.arrays(LOOK), iron: iron.arrays(IRON) };
}
