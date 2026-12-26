// Св. Климент Охридски: висока фигура от три груби каменни блока с вдигнати ръце. Главата, дланите и двете
// пера са от бронз. Мерките са от снимка отпред; +Y е напред.
import * as THREE from '../../../vendor/three/three.module.js';
import { SIDES, grip, hand } from './people.js?v=4eeb4dbc';
import { BRONZE, Cast, Clay, along, block, both, chain, ellipsoid, half, limb, loft, placed, plate, pose, relief } from './sculpt.js?v=4eeb4dbc';

const STONE = { deep: '#6d6552', base: '#aaa28e', high: '#d3ccba', patina: '#8c8673', amount: 0.12, roughness: 0.96, metalness: 0 };
const DARK = { ...BRONZE, deep: '#0d0e0e', base: '#2f3130', high: '#5b5c57', patina: '#55685f', amount: 0.12, roughness: 0.55 };

/** Следи от шпиц: къси хоризонтални редове по камъка. */
const pecked = (amp) => (x, y, z) => {
  const row = Math.sin(z * 68 + 1.3 * Math.sin(x * 8 + y * 6 + 2 * Math.sin(z * 4)));
  return amp * (0.45 + 0.4 * row * (0.55 + 0.45 * Math.sin(x * 47 + 5 * Math.sin(z * 17) + y * 39)) + 0.3 * Math.sin(x * 13 + z * 9) * Math.sin(y * 14 - z * 11));
};

/** Призматична колона с остър ръб отпред: сечение ромб между две нива. */
function prism(a, b, wa, wb, da, db = da) {
  const l = Math.hypot(...a.map((v, i) => b[i] - v));
  return placed({ f: (x, y, z) => {
    const t = Math.min(1, Math.max(0, z / l)), w = wa + (wb - wa) * t, d = da + (db - da) * t;
    return Math.max((Math.abs(x) / w + Math.abs(y) / d - 1) * Math.min(w, d) * 0.72, Math.abs(x) - w * 0.72, -z, z - l);
  }, lo: [-Math.max(wa, wb), -Math.max(da, db), 0], hi: [Math.max(wa, wb), Math.max(da, db), l] }, along(a, b, [0, 1, 0]));
}

function saint() {
  const c = new Clay(), rough = pecked(0.017), rock = (body, k = 0.02) => c.add(relief(body, 0.026, rough), { k });
  rock(loft([[0, 0, 0, 0.37, 0.26, 0.3], [1.3, 0, 0, 0.4, 0.26, 0.3], [2.76, 0, 0, 0.5, 0.28, 0.32]], { square: 4, round: 0.03 }));
  rock(loft([[2.72, 0, 0, 0.5, 0.27, 0.32], [3.2, 0, 0, 0.47, 0.24, 0.32], [3.6, 0, -0.02, 0.36, 0.18, 0.28]], { square: 4, round: 0.05 }), 0.03);
  for (const s of SIDES) {
    // Двата отвесни ръба на епитрахила с дълбока сянка между тях.
    rock(prism([s * 0.2, 0.2, 0.06], [s * 0.225, 0.22, 2.7], 0.155, 0.19, 0.17));
    rock(prism([s * 0.4, 0.05, 0.0], [s * 0.49, 0.06, 2.74], 0.13, 0.15, 0.2));
    // Вдигнатата ръка: широкият ръкав се стеснява към китката.
    rock(prism([s * 0.46, 0.0, 2.8], [s * 0.86, 0.06, 4.6], 0.27, 0.16, 0.3, 0.2), 0.04);
    rock(prism([s * 0.66, -0.03, 2.95], [s * 0.93, 0.04, 4.62], 0.2, 0.13, 0.24, 0.17), 0.04);
    rock(prism([s * 0.35, 0.2, 2.86], [s * 0.42, 0.18, 3.75], 0.13, 0.11, 0.15, 0.1), 0.03);
    rock(prism([s * 0.6, 0.18, 3.28], [s * 0.78, 0.15, 4.35], 0.12, 0.1, 0.13, 0.1), 0.03);
    c.cut(limb([s * 0.13, 0.06, 4.35], [s * 0.36, 0.06, 4.75], 0.02), { k: 0.02 });
  }
  c.cut(both(block([0, 0.36, 1.35], [0.055, 0.16, 1.5], 0.02), half([0, 0, 2.72], [0, 0, 1])), { k: 0.05, tone: 0.75 });
  // Фугите между трите блока.
  for (const z of [1.38, 2.745]) c.cut(block([0, 0, z], [2, 2, 0.011]), { k: 0.012, tone: 0.55 });
  return c;
}

/** Издължена, почти архитектурна глава с кубична килимявка. */
function face() {
  const c = new Clay();
  c.add(loft([[-0.42, 0, 0.02, 0.17, 0.13, 0.15], [-0.3, 0, 0, 0.115, 0.1, 0.12], [-0.12, 0, 0, 0.11, 0.12, 0.13]], { square: 3 }));
  c.add(loft([[-0.36, 0, 0.1, 0.03, 0.05, 0.05], [-0.24, 0, 0.06, 0.09, 0.09, 0.09], [-0.1, 0, 0.02, 0.125, 0.135, 0.12], [0.1, 0, 0, 0.13, 0.14, 0.14], [0.2, 0, 0, 0.135, 0.145, 0.145], [0.33, 0, 0, 0.142, 0.15, 0.15]], { square: 3.6, round: 0.014 }), { k: 0.03 });
  for (const s of SIDES) {
    c.cut(ellipsoid([s * 0.055, 0.15, 0.085], [0.042, 0.055, 0.032]), { k: 0.018 });
    c.add(ellipsoid([s * 0.054, 0.108, 0.082], [0.024, 0.022, 0.017]), { k: 0.004 });
    c.add(chain([[s * 0.012, 0.148, 0.115, 0.012], [s * 0.06, 0.142, 0.13, 0.014], [s * 0.112, 0.11, 0.108, 0.01]], 3), { k: 0.012 });
    c.add(chain([[s * 0.008, 0.155, -0.055, 0.011], [s * 0.04, 0.142, -0.085, 0.012], [s * 0.058, 0.115, -0.2, 0.007]], 3), { k: 0.008 });
    c.cut(ellipsoid([s * 0.1, 0.12, -0.03], [0.035, 0.05, 0.075]), { k: 0.04 });
    for (let i = 0; i < 4; i++) c.add(chain([[s * (0.012 + 0.018 * i), 0.142 - 0.012 * i, -0.13, 0.009], [s * (0.01 + 0.015 * i), 0.13 - 0.01 * i, -0.24, 0.011], [s * 0.006 * i, 0.11, -0.35 + 0.02 * i, 0.004]], 3), { k: 0.006 });
    c.add(chain([[s * 0.132, 0.03, 0.12, 0.014], [s * 0.128, 0.05, -0.06, 0.017], [s * 0.09, 0.06, -0.22, 0.01]], 3), { k: 0.012 });
  }
  c.add(chain([[0, 0.142, 0.115, 0.012], [0, 0.165, 0.03, 0.014], [0, 0.178, -0.02, 0.018]], 3), { k: 0.012 });
  c.cut(chain([[-0.03, 0.15, -0.095, 0.005], [0, 0.16, -0.09, 0.007], [0.03, 0.15, -0.095, 0.005]], 3), { k: 0.006, tone: 0.5 });
  for (const z of [0.155, 0.18]) c.cut(chain([[-0.08, 0.145, z, 0.003], [0, 0.155, z + 0.006, 0.004], [0.08, 0.145, z, 0.003]], 3), { k: 0.008 });
  c.cut(block([0, 0, 0.215], [0.3, 0.3, 0.004]), { k: 0.004 });
  return c;
}

/** Перо като копие: дръжка, гарда и разцепен връх. */
function pen() {
  const c = new Clay();
  c.add(limb([0, 0, -0.42], [0, 0, 0.0], 0.034, 0.03)).add(limb([0, 0, -0.44], [0, 0, -0.38], 0.04, 0.036), { k: 0.006 });
  c.add(block([0, 0, 0.05], [0.052, 0.05, 0.03], 0.008), { k: 0.006 });
  for (const s of SIDES) {
    c.add(placed(plate([[0, 0.07], [s * 0.066, 0.12], [s * 0.056, 0.42], [s * 0.012, 0.66], [s * 0.008, 0.2]], -0.028, 0.028, 0.006), new THREE.Matrix4().makeRotationX(Math.PI / 2)), { k: 0.004 });
  }
  c.cut(block([0, 0, 0.45], [0.006, 0.1, 0.26], 0.002), { k: 0.003 });
  return c;
}

export function sculpt(detail = 1) {
  const stone = new Cast().add(saint().mesh(0.031 * detail)), bronze = new Cast();
  bronze.add(face().mesh(0.0125 * detail), pose([0, 0.06, 3.96], 0.02));
  const quill = pen().mesh(0.014 * detail), palm = hand({ curl: [2.4, 2.5, 2.55, 2.6], thumb: { in: 1, up: 0.5 } }).mesh(0.0085 * detail);
  for (const s of SIDES) {
    const wrist = [s * 0.9, 0.05, 4.62], top = [s * 0.98, 0.09, 5.35];
    bronze.add(quill, along([s * 0.925, 0.1, 4.95], [s * 1.02, 0.2, 5.62], [0, 1, 0]));
    const m = grip([s * 0.915, 0.03, 4.72], [top[0] - wrist[0], 0.12, 0.7], [s * 0.4, -1, 0], s < 0);
    bronze.add(palm, m.scale(new THREE.Vector3(1.75, 1.75, 1.75)));
    const arm = new Clay().add(limb(wrist, [s * 0.92, 0.035, 4.8], 0.085, 0.058));
    bronze.add(arm.mesh(0.018 * detail));
    // Нозете под расото.
    const toe = new Clay().add(ellipsoid([s * 0.32, 0.2, 0.0], [0.1, 0.2, 0.09]));
    bronze.add(toe.mesh(0.02 * detail));
  }
  return { stone: stone.arrays(STONE), bronze: bronze.arrays(DARK) };
}
