// Бронзът при Незнайния воин: чинията на вечния огън с войнишките ножове („flame“), двата лаврови венеца
// („wreaths“) и лъвът на Андрей Николов („lion“). +Y е напред; лъвът лежи напред и е извърнал глава наляво (−X).
import * as THREE from '../../../vendor/three/three.module.js';
import { berry, lay, leaf, lock, wreath } from './ornament.js?v=34edf107';
import { SIDES } from './people.js?v=34edf107';
import { BRONZE, Cast, Clay, ball, block, both, chain, ellipsoid, half, limb, loft, placed, pose, smooth, torus } from './sculpt.js?v=34edf107';

const DARK = { ...BRONZE, deep: '#0d0f10', base: '#2d3133', high: '#666b6b', patina: '#4c5a58', amount: 0.2 };
const GREEN = { ...BRONZE, deep: '#1c2622', base: '#4f5f55', high: '#93a596', patina: '#83a08e', amount: 0.5, roughness: 0.55 };

function flame(detail) {
  const cast = new Cast(), c = new Clay();
  c.add(block([0, 0, 0.05], [0.8, 0.8, 0.05], 0.01)).add(block([0, 0, 0.14], [0.76, 0.76, 0.05], 0.012), { k: 0.004 });
  // Чинията с жлебове по ръба.
  c.add(loft([[0.19, 0, 0, 0.55, 0.55], [0.27, 0, 0, 0.635, 0.635], [0.325, 0, 0, 0.65, 0.65]], { round: 0.008, amp: 0.022, fold: (a, z) => -0.022 * smooth(0.335, 0.3, z) * Math.max(0, Math.cos(a * 32)) }), { k: 0.004 });
  c.add(torus([0, 0, 0.325], 0.632, 0.012), { k: 0.004 });
  c.add(loft([[0.31, 0, 0, 0.3, 0.3], [0.35, 0, 0, 0.27, 0.27], [0.395, 0, 0, 0.16, 0.16]], { round: 0.01 }), { k: 0.006 });
  c.cut(ellipsoid([0, 0, 0.41], [0.13, 0.13, 0.06]), { k: 0.006, tone: 0.4 });
  // Четирите ножа сочат към ъглите.
  for (let i = 0; i < 4; i++) {
    const m = pose([0, 0, 0.2], 0, 0, Math.PI / 4 + i * Math.PI / 2);
    c.add(placed(both(ellipsoid([0, 0.8, -0.005], [0.05, 0.24, 0.022]), half([0, 1.02, 0], [0, 1, 0])), m), { k: 0.002 });
    c.add(placed(limb([-0.055, 0.665, 0.012], [0.055, 0.665, 0.012], 0.017), m), { k: 0.004 });
    c.add(placed(ball([0.055, 0.665, 0.015], 0.02), m), { k: 0.004 }).add(placed(ball([-0.055, 0.665, 0.015], 0.02), m), { k: 0.004 });
  }
  cast.add(c.mesh(0.0135 * detail));
  // Маслиновите листа по чинията.
  const blade = leaf(0.115, 0.034, 0.12), fruit = berry(0.012);
  for (let ring = 0; ring < 5; ring++) {
    const r = 0.335 + ring * 0.058, n = Math.round(r * 62);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + ring * 0.7, turn = a + 0.5 * Math.sin(i * 2.1 + ring) + (i % 2 ? 0.55 : -0.25);
      cast.add(blade, new THREE.Matrix4().makeTranslation(r * Math.cos(a), r * Math.sin(a), 0.331 + 0.004 * (i % 3)).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.09)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)));
      if ((i + ring) % 6 === 0) cast.add(fruit, new THREE.Matrix4().makeTranslation((r + 0.02) * Math.cos(a + 0.03), (r + 0.02) * Math.sin(a + 0.03), 0.345));
    }
  }
  return cast.arrays(DARK);
}

function wreaths() {
  const cast = new Cast();
  for (const s of SIDES) {
    const m = new THREE.Matrix4().makeTranslation(s * 2.33, 0.06, 0.5);
    wreath(cast, m, 0.31, { thick: 0.36, size: 0.4, rows: 7 });
    const boss = new Clay().add(ellipsoid([0, 0.04, 0.2], [0.075, 0.035, 0.075])).add(torus([0, 0, 0], 0.052, 0.008), { k: 0.002 });
    cast.add(boss.mesh(0.012), m);
  }
  return cast.arrays(DARK);
}

/** Лъвът в метри: дължина на тялото около 3,3 м, начало е средата на плинта. */
function lion(detail) {
  const cast = new Cast(), c = new Clay();
  // Трупът, гърдите, крупата.
  c.add(chain([[0, -1.2, 0.55, 0.47], [0, -0.6, 0.58, 0.47], [0, 0.0, 0.63, 0.49], [0, 0.55, 0.72, 0.53]], 5));
  c.add(ellipsoid([0, 0.62, 0.62], [0.5, 0.52, 0.6]), { k: 0.2 });
  for (const s of SIDES) {
    // Задни крака: свито бедро, скакателна става, лапа.
    c.add(ellipsoid([s * 0.42, -1.05, 0.46], [0.27, 0.55, 0.47]), { k: 0.09 });
    c.add(chain([[s * 0.5, -0.62, 0.28, 0.2], [s * 0.54, -0.42, 0.2, 0.17], [s * 0.55, -0.72, 0.13, 0.12]], 4), { k: 0.07 });
    c.add(chain([[s * 0.56, -0.95, 0.12, 0.12], [s * 0.57, -0.5, 0.1, 0.11], [s * 0.57, -0.24, 0.11, 0.125]], 4), { k: 0.04 });
    // Предни крака, изпънати напред.
    c.add(ellipsoid([s * 0.39, 0.5, 0.55], [0.23, 0.36, 0.42]), { k: 0.12 });
    c.add(chain([[s * 0.42, 0.42, 0.22, 0.19], [s * 0.42, 0.85, 0.17, 0.155], [s * 0.41, 1.35, 0.14, 0.135], [s * 0.41, 1.58, 0.13, 0.15]], 5), { k: 0.06 });
    c.add(ball([s * 0.44, 0.28, 0.17], 0.16), { k: 0.08 });
    for (let i = -1; i <= 2; i++) {
      const x = s * 0.41 + (i - 0.5) * 0.078;
      c.add(chain([[x, 1.56, 0.17, 0.055], [x, 1.7, 0.13, 0.058], [x, 1.76, 0.06, 0.045]], 3), { k: 0.018 });
      const h = s * 0.57 + (i - 0.5) * 0.066;
      c.add(chain([[h, -0.25, 0.14, 0.048], [h, -0.13, 0.11, 0.05], [h, -0.08, 0.05, 0.04]], 3), { k: 0.016 });
    }
  }
  c.cut(limb([0, 1.2, 0.3], [0, 1.9, 0.2], 0.12), { k: 0.08 });
  // Плитката гънка между ребрата и бедрото.
  for (const s of SIDES) c.cut(chain([[s * 0.4, -0.52, 0.98, 0.01], [s * 0.53, -0.47, 0.7, 0.03], [s * 0.52, -0.52, 0.42, 0.01]], 4), { k: 0.09, tone: 0.85 });
  // Опашката лежи по десния хълбок.
  c.add(chain([[0.1, -1.66, 0.4, 0.075], [0.45, -1.72, 0.12, 0.065], [0.78, -1.35, 0.075, 0.055], [0.84, -0.85, 0.075, 0.052], [0.8, -0.5, 0.09, 0.09], [0.76, -0.3, 0.07, 0.03]], 5), { k: 0.03 });
  // Врат с грива: редове кичури, които падат от темето към гърдите.
  const neck = chain([[0, 0.42, 0.95, 0.47], [0.03, 0.6, 1.2, 0.4], [0.07, 0.7, 1.4, 0.33]], 5);
  const chest = ellipsoid([0, 0.78, 0.8], [0.42, 0.36, 0.5]);
  c.add(neck, { k: 0.05 }).add(chest, { k: 0.08 });
  cast.add(c.mesh(0.034 * detail));

  // Главата гледа наляво; в собствената ѝ рамка +Y е към муцуната.
  const h = new Clay();
  h.shade = 3;
  h.add(ellipsoid([0, -0.02, 0.02], [0.225, 0.27, 0.235]));
  h.add(chain([[0, 0.12, 0.0, 0.175], [0, 0.25, -0.05, 0.15], [0, 0.325, -0.075, 0.13]], 4), { k: 0.06 });
  h.add(limb([0, 0.12, 0.115], [0, 0.35, 0.02], 0.092, 0.07), { k: 0.04 });
  h.add(ellipsoid([0, 0.29, -0.17], [0.115, 0.125, 0.07]), { k: 0.03 });
  h.add(ellipsoid([0, 0.418, 0.014], [0.07, 0.034, 0.04]), { k: 0.012, tone: 0.75 });
  h.cut(chain([[-0.15, 0.26, -0.128, 0.009], [-0.08, 0.415, -0.125, 0.013], [0, 0.45, -0.105, 0.013], [0.08, 0.415, -0.125, 0.013], [0.15, 0.26, -0.128, 0.009]], 4), { k: 0.014, tone: 0.45 });
  for (const s of SIDES) {
    h.add(ellipsoid([s * 0.07, 0.355, -0.068], [0.082, 0.085, 0.066]), { k: 0.025 });
    h.cut(ellipsoid([s * 0.036, 0.448, 0.004], [0.018, 0.016, 0.013]), { k: 0.006, tone: 0.4 });
    h.add(chain([[s * 0.05, 0.22, 0.115, 0.032], [s * 0.115, 0.205, 0.125, 0.035], [s * 0.17, 0.13, 0.095, 0.028]], 4), { k: 0.03 });
    h.cut(ellipsoid([s * 0.118, 0.235, 0.065], [0.05, 0.045, 0.027]), { k: 0.02 });
    h.add(ball([s * 0.112, 0.196, 0.064], 0.036), { k: 0.002, tone: 1.1 });
    h.cut(ball([s * 0.113, 0.23, 0.066], 0.012), { k: 0.002, tone: 0.4 });
    h.add(chain([[s * 0.066, 0.228, 0.052, 0.009], [s * 0.115, 0.236, 0.038, 0.011], [s * 0.165, 0.19, 0.055, 0.008]], 3), { k: 0.01 });
    for (let i = 0; i < 4; i++) h.cut(chain([[s * 0.075, 0.432, -0.045 - i * 0.02, 0.002], [s * 0.135, 0.385, -0.05 - i * 0.021, 0.004], [s * 0.16, 0.31, -0.045 - i * 0.023, 0.002]], 3), { k: 0.012, tone: 0.8 });
    // Ушите стърчат от яката на гривата.
    h.add(placed(loft([[-0.03, 0, 0, 0.075, 0.035, 0.05], [0.07, 0, 0, 0.08, 0.035, 0.05], [0.15, 0, 0, 0.035, 0.022, 0.028]], { round: 0.015 }), pose([s * 0.185, -0.02, 0.195], 0.1, s * 0.5, s * -0.3)), { k: 0.03 });
    h.cut(placed(ellipsoid([0, 0.05, 0.06], [0.045, 0.045, 0.07]), pose([s * 0.185, -0.02, 0.195], 0.1, s * 0.5, s * -0.3)), { k: 0.02, tone: 0.6 });
  }
  // Яката от сплетени кичури около лицето.
  for (let i = 0; i < 26; i++) {
    const a = -2.35 + i / 25 * 4.7 + Math.PI / 2, x = 0.255 * Math.cos(a), z = 0.255 * Math.sin(a) - 0.02;
    h.add(chain([[x * 0.86, 0.09, z * 0.9, 0.03], [x * 1.08, 0.03, z * 1.08, 0.036], [x * 1.16, -0.09, z * 1.16 - 0.02, 0.03], [x * 1.12, -0.2, z * 1.14 - 0.05, 0.012]], 3), { k: 0.012, tone: 0.92 });
  }
  h.add(ellipsoid([0, -0.12, -0.01], [0.3, 0.26, 0.32]), { k: 0.03 });
  const face = pose([-0.12, 0.82, 1.73], 0.02, 0, 1.45).scale(new THREE.Vector3(1.18, 1.18, 1.18));
  cast.add(h.mesh(0.0165 * detail), face);

  // Гривата: застъпени кичури по врата и гърдите, после назад от лицето.
  const hide = new Clay().add(neck).add(chest, { k: 0.08 }).add(ellipsoid([0, 0.62, 0.62], [0.5, 0.52, 0.6]), { k: 0.12 });
  const tress = [lock(0.3, 0.052, 0.14), lock(0.27, 0.048, -0.17)], back = new Clay().add(ellipsoid([0, -0.12, -0.01], [0.3, 0.26, 0.32]));
  for (let row = 0; row < 15; row++) {
    const z = 0.42 + row * 0.105, open = z < 0.98 ? 1.15 : z < 1.1 ? 1.9 : Math.PI, n = Math.round(open * (z > 1.4 ? 7 : 8.5));
    for (let i = -n; i <= n; i++) {
      const a = Math.PI / 2 + (i + (row % 2) * 0.5) / n * open, r = 0.62;
      if (open === Math.PI && i === n) continue;
      lay(cast, tress[(i + row) & 1], hide, [r * Math.cos(a), 0.55 + r * Math.sin(a), z], [-0.25 * Math.cos(a), 0, -1], { size: 1 + 0.12 * Math.sin(i * 2.3 + row) });
    }
  }
  const short = [lock(0.2, 0.036, 0.15), lock(0.18, 0.034, -0.18)];
  for (let row = 5; row >= 0; row--) {
    const y = 0.05 - row * 0.075, ring = 0.34 * Math.sqrt(Math.max(0.05, 1 - ((y + 0.12) / 0.28) ** 2)), n = Math.max(7, Math.round(ring * 58));
    for (let i = 0; i < n; i++) {
      const a = (i + (row % 2) * 0.5) / n * Math.PI * 2;
      lay(cast, short[(i + row) & 1], back, [ring * Math.cos(a), y, ring * Math.sin(a)], [0.15 * Math.cos(a), -1, -0.35], { matrix: face });
    }
  }
  return cast.arrays(GREEN);
}

export function sculpt(detail = 1) {
  return { flame: flame(detail), wreaths: wreaths(), lion: lion(detail) };
}
