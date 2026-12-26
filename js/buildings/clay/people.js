// Анатомия за скулптурите: глава, ръка, крайници с дрехи, обувки, кон. Всичко е в естествен ръст
// (човек около 1,78 м), в метри; паметникът мащабира готовата мрежа.
//
//   head({ moustache: 1, beard: 'full' })  → Clay с център между ушите; брадичката е на z = -0,115
//   hand({ curl: [0.4, 0.4, 0.5, 0.6] })   → Clay на дясна ръка: китката е в началото, пръстите сочат към +Z,
//                                            опакото гледа към +Y, палецът е към -X; лявата е с огледална матрица
//   sleeve, leg, boot, shoe                → добавят тела към Clay по ставите
import * as THREE from '../../../vendor/three/three.module.js';
import { Clay, along, ball, bell, block, both, chain, ellipsoid, half, limb, loft, meet, patch, placed, pose, relief, smooth, torus } from './sculpt.js?v=4eeb4dbc';

export const SIDES = [-1, 1];
const { lerp } = THREE.MathUtils;
const wave = (v) => 0.5 + 0.5 * Math.sin(v);

/** Остри гребени и широки долове, както ляга дебел плат. */
export const ridge = (v) => 1.06 - Math.sqrt(Math.sin(v) ** 2 + 0.03);

/**
 * Глава. moustache е размерът на мустака (0 без), beard: 'full' | 'long' | 'short' | 'sides',
 * hair: 'short' | 'crop' (ниско подстригана) | 'swept' | 'long' | 'bald' | 'curly', hat: 'cap' | 'kalpak' | 'felt' | 'helmet' | 'hood'.
 * gaunt изпива бузите, brow свива веждите, width разширява лицето.
 */
export function head({ moustache = 0, beard = null, hair = 'short', hat = null, gaunt = 0, brow = 0.5, width = 1, nose = 1 } = {}) {
  const c = new Clay();
  c.shade = 2.4; // орбитите да не потъмняват като очила
  const w = width;
  c.add(ellipsoid([0, -0.012, 0.042], [0.076 * w, 0.098, 0.083]));
  c.add(loft([
    [-0.119, 0, 0.018, 0.020 * w, 0.062, 0.02], [-0.108, 0, 0.012, 0.036 * w, 0.077, 0.03], [-0.085, 0, 0.006, 0.050 * w, 0.081, 0.05],
    [-0.055, 0, 0, 0.060 * w, 0.085, 0.06], [-0.025, 0, 0, 0.066 * w, 0.085, 0.07], [0.01, 0, 0, 0.069 * w, 0.087, 0.07],
    [0.04, 0, 0, 0.071 * w, 0.093, 0.07], [0.075, 0, 0, 0.069 * w, 0.085, 0.07], [0.105, 0, 0, 0.052 * w, 0.055, 0.06],
  ], { square: 2.35 }), { k: 0.02 });
  // Врат с двата жилави мускула към ключиците.
  c.add(limb([0, -0.024, -0.045], [0, -0.034, -0.21], 0.055, 0.062), { k: 0.022 });
  for (const s of SIDES) {
    c.add(chain([[s * 0.066, -0.022, -0.045, 0.012], [s * 0.052, 0.004, -0.11, 0.012], [s * 0.022, 0.03, -0.18, 0.011]], 3), { k: 0.018 });
    c.add(limb([s * 0.058 * w, 0.006, -0.055], [s * 0.022 * w, 0.066, -0.1], 0.016, 0.017), { k: 0.022 });
    c.add(ellipsoid([s * 0.043 * w, 0.068, -0.017], [0.021, 0.019, 0.013]), { k: 0.02 });
    c.cut(ellipsoid([s * 0.052 * w, 0.075, -0.05], [0.016, 0.018 + 0.012 * gaunt, 0.022]), { k: 0.022 });
  }
  c.add(ball([0, 0.074, -0.101], 0.0165), { k: 0.016 });
  // Нос.
  c.add(chain([[0, 0.088, 0.016, 0.0085], [0, 0.103, -0.008, 0.0088 * nose], [0, 0.1165, -0.031, 0.0112 * nose]], 3), { k: 0.012 });
  for (const s of SIDES) {
    c.add(ball([s * 0.0125, 0.1, -0.0345], 0.0088 * nose), { k: 0.006 });
    c.cut(ellipsoid([s * 0.0075, 0.1045, -0.0455], [0.003, 0.005, 0.0032]), { k: 0.002, tone: 0.4 });
  }
  // Очи: орбита, ябълка с пробита зеница, клепачи и вежда.
  for (const s of SIDES) {
    c.cut(ellipsoid([s * 0.0325, 0.104, 0.003], [0.0215, 0.0185, 0.0125]), { k: 0.012 });
    c.add(ball([s * 0.0318, 0.0765, 0.001], 0.0138), { k: 0.001, tone: 1.1 });
    c.cut(ball([s * 0.0305, 0.0925, 0.0018], 0.0036), { k: 0.001, tone: 0.45 });
    c.add(chain([[s * 0.0155, 0.083, -0.002, 0.0026], [s * 0.023, 0.0905, 0.0082, 0.0036], [s * 0.034, 0.0905, 0.0102, 0.0038],
      [s * 0.044, 0.084, 0.0055, 0.0034], [s * 0.0505, 0.0755, -0.002, 0.0024]], 3), { k: 0.003 });
    c.add(chain([[s * 0.0165, 0.083, -0.0035, 0.0022], [s * 0.027, 0.088, -0.0105, 0.0028], [s * 0.039, 0.0855, -0.0098, 0.0028],
      [s * 0.049, 0.0765, -0.003, 0.0022]], 3), { k: 0.004 });
    c.add(chain([[s * 0.0115, 0.0945, 0.0165 - 0.004 * brow, 0.007], [s * 0.026, 0.0985, 0.0215 - 0.001 * brow, 0.0075],
      [s * 0.044, 0.0895, 0.0215, 0.0062], [s * 0.057, 0.0745, 0.0135, 0.004]], 3), { k: 0.009, tone: 0.85 });
    if (brow > 0.4) c.cut(limb([s * 0.004, 0.1035, 0.014], [s * 0.0045, 0.1025, 0.029], 0.0016), { k: 0.004 });
    // Бръчката от носа към устата.
    c.cut(chain([[s * 0.019, 0.1, -0.031, 0.0016], [s * 0.0275, 0.0935, -0.046, 0.0022], [s * 0.031, 0.0855, -0.064, 0.0015]], 3), { k: 0.007 });
  }
  if (brow > 0.4) {
    for (const z of [0.045, 0.057]) c.cut(chain([[-0.034, 0.0885, z, 0.0008], [0, 0.0965, z + 0.002, 0.0013], [0.034, 0.0885, z, 0.0008]], 3), { k: 0.005 });
  }
  // Устни.
  c.add(chain([[-0.0245, 0.084, -0.0635, 0.0028], [-0.0095, 0.0955, -0.0588, 0.0052], [0, 0.0962, -0.0602, 0.0046],
    [0.0095, 0.0955, -0.0588, 0.0052], [0.0245, 0.084, -0.0635, 0.0028]], 3), { k: 0.006 });
  c.add(chain([[-0.0215, 0.0835, -0.0672, 0.003], [0, 0.0935, -0.0715, 0.0072], [0.0215, 0.0835, -0.0672, 0.003]], 3), { k: 0.006 });
  c.cut(chain([[-0.0265, 0.0905, -0.0648, 0.0012], [0, 0.1022, -0.0652, 0.002], [0.0265, 0.0905, -0.0648, 0.0012]], 3), { k: 0.002, tone: 0.5 });
  ears(c, w);
  hairOf(c, hair, hat, w);
  if (moustache) whiskers(c, moustache);
  if (beard) beardOf(c, beard, w);
  if (hat) hatOf(c, hat, w);
  return c;
}

function ears(c, w) {
  for (const s of SIDES) {
    const m = pose([s * 0.0765 * w, -0.012, -0.004], 0.18, 0, s * -0.42);
    c.add(placed(ellipsoid([0, 0, 0], [0.007, 0.0185, 0.031]), m), { k: 0.005 });
    c.add(placed(chain([[s * 0.003, 0.012, 0.004, 0.003], [s * 0.006, 0.013, 0.021, 0.0034], [s * 0.007, -0.002, 0.031, 0.0036],
      [s * 0.007, -0.017, 0.019, 0.0036], [s * 0.005, -0.016, -0.004, 0.0032], [s * 0.003, -0.004, -0.028, 0.0048]], 3), m), { k: 0.002 });
    c.cut(placed(ellipsoid([s * 0.011, 0.001, 0.001], [0.008, 0.0095, 0.016]), m), { k: 0.004, tone: 0.6 });
  }
}

/** Кичурите следват посоката на сресване; amp е дълбочината им. */
const strands = (amp, from = 0) => (x, y, z) => {
  const a = Math.atan2(x, -(y - 0.03)), t = Math.hypot(x, y) * 30 + z * 22;
  return amp * (0.62 * ridge(a * 13 + 1.3 * Math.sin(t * 0.5 + from)) + 0.38 * wave(a * 41 + 3 * Math.sin(t + from)));
};

function hairOf(c, kind, hat, w) {
  if (kind === 'none') return;
  const full = { short: 0.0125, swept: 0.0125, long: 0.014, bald: 0.004, crop: 0.0045, curly: 0.018 }[kind] ?? 0.0125;
  // Линията на косата: чело, слепоочия, бакенбарди пред ухото и тил.
  const line = (z) => (kind === 'crop' ? lerp(0.006, 0.052, smooth(0.06, 0.1, z)) : kind === 'bald' ? lerp(-0.035, 0.0, smooth(0.09, 0.02, z)) : lerp(0.012, 0.064, smooth(0.052, 0.085, z)))
    - 0.05 * smooth(0.012, -0.012, z);
  const top = kind === 'bald' ? 0.075 : 1;
  const edge = { f: (x, y, z) => Math.max((y - line(z) - 0.25 * Math.abs(x) * (kind === 'swept' ? -0.4 : 0.4)) * 0.75, -0.078 - z, z - top),
    lo: [-0.2, -0.2, -0.09], hi: [0.2, 0.2, 0.2] };
  const bulk = ellipsoid([0, -0.012, 0.046], [(0.0785 + full) * w, 0.1 + full, 0.0845 + full]);
  const curls = (x, y, z) => 0.0075 * (Math.sin(x * 150 + 2 * Math.sin(z * 90)) * Math.sin(y * 140 + 1.7) * Math.sin(z * 150 + 2 * Math.sin(x * 80)) + 0.35);
  c.add(both(relief(bulk, 0.009, kind === 'curly' ? curls : strands({ swept: 0.0062, crop: 0.0022, bald: 0.0022 }[kind] ?? 0.0038)), edge), { k: 0.004, tone: 0.82 });
  if (kind === 'swept') {
    // Зализаните назад кичури над челото.
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.0165;
      c.add(chain([[x * 0.9, 0.078 - 6 * x * x, 0.082, 0.004], [x * 1.1 + 0.002, 0.058, 0.109, 0.0095], [x * 1.25, 0.005, 0.129, 0.01], [x * 1.3, -0.055, 0.115, 0.006]], 3), { k: 0.006, tone: 0.8 });
    }
  } else if (kind === 'long') {
    for (const s of SIDES) {
      for (let i = 0; i < 5; i++) {
        const y = 0.012 - i * 0.026, x = 0.078 - 0.004 * i * i * 0.6;
        c.add(chain([[s * x * w, y + 0.006, 0.045, 0.009], [s * (x + 0.012) * w, y, -0.01, 0.0135], [s * (x + 0.008), y - 0.016, -0.075, 0.0145],
          [s * (x + 0.004 - 0.006 * i), y - 0.03, -0.135, 0.008]], 3), { k: 0.007, tone: 0.82 });
      }
    }
    c.add(relief(loft([[-0.16, 0, -0.07, 0.05, 0.02, 0.03], [-0.08, 0, -0.07, 0.07, 0.02, 0.048], [0.03, 0, -0.06, 0.077, 0.03, 0.05]]), 0.006, strands(0.005)), { k: 0.02, tone: 0.82 });
  }
}

function whiskers(c, size) {
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) {
      const u = i / 3, r = 0.0052 + 0.0022 * size;
      c.add(chain([[s * (0.002 + 0.002 * i), 0.1055 - 0.002 * i, -0.0465 - 0.0035 * i, r * 0.8],
        [s * (0.017 + 0.004 * i), 0.101 - 0.002 * i, -0.0525 - 0.0045 * i, r * (1 + 0.2 * (1 - u))],
        [s * (0.031 + 0.004 * size), 0.091, -0.0625 - 0.0045 * i, r * 0.85],
        [s * (0.041 + 0.012 * size - 0.003 * i), 0.079 - 0.003 * size, -0.0665 - 0.003 * i - 0.006 * (size - 1), 0.0016]], 4), { k: 0.0026, tone: 0.8 });
    }
  }
}

function beardOf(c, kind, w) {
  const combed = (amp) => (x, y, z) => amp * (0.6 * ridge(x * 170 + 2.2 * Math.sin(z * 38 + 9 * Math.abs(x))) + 0.4 * wave(x * 410 + 3 * Math.sin(z * 55)));
  if (kind === 'sides') {
    // Бакенбарди, слети с мустака; брадичката е обръсната.
    for (const s of SIDES) {
      const m = relief(chain([[s * 0.072 * w, 0.02, 0.012, 0.0095], [s * 0.069 * w, 0.034, -0.03, 0.0145], [s * 0.057 * w, 0.056, -0.068, 0.0185],
        [s * 0.046 * w, 0.064, -0.098, 0.0145], [s * 0.044 * w, 0.058, -0.122, 0.006]], 4), 0.006,
      (x, y, z) => 0.0055 * ridge((x + y) * 160 + 2 * Math.sin(z * 90)));
      c.add(m, { k: 0.006, tone: 0.82 });
    }
    return;
  }
  const depth = { short: 0.145, full: 0.215, long: 0.31 }[kind];
  const rows = [
    [-depth, 0, 0.082 - 0.1 * (depth - 0.145), 0.012, 0.012, 0.014], [-depth + 0.03, 0, 0.074 - 0.07 * (depth - 0.145), 0.032 * w, 0.021, 0.032],
    [lerp(-depth, -0.05, 0.5), 0, 0.055, 0.053 * w, 0.045, 0.045], [-0.09, 0, 0.032, 0.0635 * w, 0.071, 0.05], [-0.06, 0, 0.022, 0.068 * w, 0.07, 0.05],
    [-0.028, 0, 0.012, 0.072 * w, 0.06, 0.035], [0.012, 0, 0.004, 0.0745 * w, 0.035, 0.02],
  ];
  // Брадата покрива бузите под линия от ухото към мустака.
  const cheek = { f: (x, y, z) => (z + 0.041 - 0.62 * Math.max(0, Math.abs(x) - 0.024) - 0.018 * smooth(0.05, 0, y)) * 0.8,
    lo: [-0.2, -0.2, -0.5], hi: [0.2, 0.2, 0.05] };
  c.add(both(relief(loft(rows), 0.008, combed(0.0075)), cheek), { k: 0.005, tone: 0.82 });
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) {
      const x = s * (0.008 + 0.0145 * i);
      c.add(chain([[x * 1.1, 0.094 - 0.006 * i, -0.082, 0.004], [x * 1.25, 0.092 - 0.008 * i, -0.112, 0.0095],
        [x * 0.95, lerp(0.092, 0.075, i / 3), lerp(-0.12, -depth, 0.55), 0.0085], [x * 0.5, 0.083 - 0.08 * (depth - 0.145), -depth + 0.012 * i, 0.002]], 4), { k: 0.005, tone: 0.8 });
    }
  }
  if (kind !== 'short') return;
  c.cut(ellipsoid([0, 0.1, -0.0805], [0.011, 0.012, 0.004]), { k: 0.006 });
}

function hatOf(c, kind, w) {
  if (kind === 'cap') {
    // Офицерска фуражка с козирка, околожка и кокарда.
    const m = pose([0, -0.008, 0.052], -0.06);
    c.add(placed(loft([[0.0, 0, 0, 0.0865 * w, 0.108, 0.108], [0.044, 0, 0, 0.0885 * w, 0.111, 0.111]], { round: 0.003 }), m), { k: 0.002 });
    c.add(placed(loft([[0.043, 0, 0, 0.0895 * w, 0.113, 0.113], [0.064, 0, 0.002, 0.111 * w, 0.133, 0.13], [0.078, 0, 0.002, 0.114 * w, 0.137, 0.133], [0.092, 0, 0, 0.095 * w, 0.113, 0.112]], { round: 0.008 }), m), { k: 0.003 });
    c.add(placed(torus([0, 0, 0.0425], 0.1, 0.003), m.clone().scale(new THREE.Vector3(1, 1, 1))), { k: 0.002 });
    const visor = both(ellipsoid([0, 0.05, 0.004], [0.079, 0.112, 0.03]), half([0, 0, 0.013], [0, 0.32, 1]));
    c.add(placed(both(both(visor, half([0, 0.075, 0], [0, -1, 0])), { f: (x, y, z) => -ellipsoid([0, 0.05, -0.004], [0.079, 0.112, 0.03]).f(x, y, z), lo: [-1, -1, -1], hi: [1, 1, 1] }), m), { k: 0.002 });
    c.add(placed(ellipsoid([0, 0.113, 0.024], [0.0095, 0.004, 0.012]), m), { k: 0.001 });
  } else if (kind === 'kalpak') {
    const fur = (x, y, z) => 0.006 * (Math.sin(x * 210 + 3 * Math.sin(z * 120)) * Math.sin(z * 190 + 2.4 * Math.sin(y * 110)) + 0.6 * Math.sin(y * 230 + x * 90) + 0.5);
    c.add(relief(loft([[0.047, 0, -0.008, 0.089 * w, 0.112, 0.108], [0.075, 0, -0.01, 0.095 * w, 0.117, 0.113], [0.143, 0, -0.014, 0.1 * w, 0.12, 0.119], [0.158, 0, -0.014, 0.088 * w, 0.105, 0.105]], { round: 0.012 }), 0.011, fur), { k: 0.002, tone: 0.85 });
    // Кръстът на ополчението отпред.
    c.add(block([0, 0.112, 0.102], [0.0042, 0.006, 0.019], 0.001), { tone: 1.15 }).add(block([0, 0.112, 0.106], [0.015, 0.006, 0.0042], 0.001), { tone: 1.15 });
  } else if (kind === 'felt') {
    // Мека шапка с широка подвита периферия и вдлъбнато дъно.
    const m = pose([0, -0.004, 0.058], -0.05);
    c.add(placed({ f: (x, y, z) => {
      const r = Math.hypot(x / 0.95, y), curl = 0.03 * smooth(0.12, 0.175, r) * (0.35 + 0.65 * (x / Math.max(r, 0.01)) ** 2);
      return Math.max(Math.abs(z - curl + 0.012 * Math.max(0, y / 0.17)) - 0.0042, r - 0.176) * 0.8;
    }, lo: [-0.18, -0.18, -0.03], hi: [0.18, 0.18, 0.05] }, m), { k: 0.008 });
    c.add(placed(loft([[-0.004, 0, 0, 0.09, 0.113, 0.111], [0.03, 0, 0, 0.0905, 0.112, 0.11], [0.085, 0, 0, 0.082, 0.1, 0.103], [0.112, 0, -0.004, 0.066, 0.078, 0.086]], { round: 0.02 }), m), { k: 0.01 });
    c.add(placed(loft([[0.002, 0, 0, 0.0935, 0.116, 0.114], [0.026, 0, 0, 0.0925, 0.115, 0.113]], { round: 0.002 }), m), { k: 0.001, tone: 0.8 });
    c.cut(placed(ellipsoid([0, 0.004, 0.124], [0.022, 0.08, 0.026]), m), { k: 0.02 });
    for (const s of SIDES) c.cut(placed(ellipsoid([s * 0.068, 0.074, 0.09], [0.022, 0.026, 0.028]), m), { k: 0.018 });
  } else if (kind === 'helmet') {
    // Кожен летателен шлем с очила на челото и каишка.
    c.add(both(ellipsoid([0, -0.013, 0.04], [0.0865 * w, 0.108, 0.0945]), { f: (x, y, z) => (y - lerp(0.03, 0.078, smooth(0.03, 0.075, z))) * 0.8, lo: [-1, -1, -0.09], hi: [1, 1, 1] }), { k: 0.003 });
    for (const s of SIDES) {
      c.add(chain([[s * 0.08 * w, 0.012, 0.0, 0.016], [s * 0.077 * w, 0.02, -0.05, 0.016], [s * 0.05 * w, 0.045, -0.1, 0.01], [0, 0.06, -0.128, 0.006]], 3), { k: 0.008 });
    }
  } else if (kind === 'hood') {
    c.add(both(ellipsoid([0, -0.018, 0.034], [0.094, 0.115, 0.112]), { f: (x, y) => (y - 0.045) * 0.9, lo: [-1, -1, -1], hi: [1, 1, 1] }), { k: 0.004 });
  }
}

/** Дясна ръка. curl са сгъвките на показалеца до кутрето (радиани общо), thumb е {in, up}. */
export function hand({ curl = [0.5, 0.55, 0.6, 0.7], thumb = {}, spread = 0.05, glove = 1 } = {}) {
  const c = new Clay(), g = glove;
  c.add(limb([0, 0, -0.05], [0, 0, 0.008], 0.0275 * g, 0.026 * g));
  c.add(placed(block([0, 0, 0.055], [0.0405 * g, 0.0135 * g, 0.044], 0.0125), pose([0, 0, 0])), { k: 0.016 });
  c.add(ellipsoid([-0.024, -0.008, 0.038], [0.019, 0.017, 0.03]), { k: 0.012 });
  c.add(ellipsoid([0.026, -0.008, 0.04], [0.014, 0.014, 0.032]), { k: 0.012 });
  [[-0.0305, 0.093, 0.076], [-0.0102, 0.098, 0.086], [0.0105, 0.096, 0.08], [0.0305, 0.088, 0.062]].forEach(([x, z, length], i) => {
    const points = [[x * 0.92, 0.002, z - 0.016, 0.0102 * g]];
    let p = [x, 0.002, z], a = curl[i] * 0.28;
    const out = (i - 1.5) * spread;
    [0.44, 0.32, 0.24].forEach((part, j) => {
      points.push([...p, (0.0098 - 0.0008 * j) * g * (i === 3 ? 0.88 : 1)]);
      const l = part * length;
      p = [p[0] + Math.sin(out) * l * Math.cos(a), p[1] - Math.sin(a) * l, p[2] + Math.cos(a) * l];
      a += curl[i] * [0.42, 0.3, 0][j];
    });
    points.push([...p, 0.0072 * g]);
    for (let j = 1; j < points.length; j++) c.add(limb(points[j - 1], points[j], points[j - 1][3], points[j][3]), { k: j === 1 ? 0.007 : 0.0035 });
    c.add(ball([points[1][0], points[1][1] + 0.0035, points[1][2] - 0.002], 0.0098 * g), { k: 0.006 }); // кокалче
    if (g < 1.06) c.add(ellipsoid([p[0], p[1] + 0.0055 * Math.cos(a), p[2] + 0.001 + 0.0055 * Math.sin(a)], [0.0045, 0.0025, 0.0062]), { k: 0.0008 });
  });
  const { in: t = 0.3, up = 0 } = thumb;
  c.add(chain([[-0.026, -0.004, 0.018, 0.0155 * g], [-0.047 + 0.012 * t, -0.01 - 0.02 * t, 0.048 + 0.01 * up, 0.0125 * g],
    [-0.055 + 0.034 * t, -0.014 - 0.034 * t, 0.079 + 0.016 * up, 0.0108 * g], [-0.053 + 0.058 * t, -0.016 - 0.04 * t, 0.104 + 0.02 * up, 0.0082 * g]], 2), { k: 0.008 });
  return c;
}

/** Матрица за ръка: китка в at, пръсти по посока aim, опакото гледа към back. left е за лявата ръка. */
export function grip(at, aim, back, left = false) {
  const z = new THREE.Vector3(...aim).normalize(), y = new THREE.Vector3(...back);
  y.addScaledVector(z, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  if (left) x.negate();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}

/** Гънки по крайник: към ставата се сгъстяват в зигзаг, а към средата изчезват. */
const pucker = (amp, length, atStart, atEnd, phase = 0, freq = 1) => (a, z) => {
  const near = atEnd * bell(z, length, length * 0.36) + atStart * bell(z, 0, length * 0.34) + 0.42;
  const patch = 0.55 + 0.45 * Math.sin(a + phase * 1.7 + z * 7);
  return amp * near * (patch * ridge(z * 27 * freq + 2.7 * Math.sin(a + phase) + phase) - 0.3 + 0.32 * Math.sin(2 * a + z * 19 + phase * 2));
};

/** Ръкав от рамото през лакътя до китката; r са радиусите при рамото, над лакътя, под лакътя и маншета. */
export function sleeve(c, [S, E, W], { r = [0.075, 0.06, 0.057, 0.044], folds = 0.011, cuff = 0.006, k = 0.03, tone = 1, phase = 0 } = {}) {
  const upper = Math.hypot(...S.map((v, i) => E[i] - v)), lower = Math.hypot(...E.map((v, i) => W[i] - v));
  c.add(ball(S, r[0]), { k: 0.05, tone });
  c.add(placed(loft([[-0.01, 0, 0, r[0], r[0], r[0]], [upper * 0.5, 0, 0, lerp(r[0], r[1], 0.45), lerp(r[0], r[1], 0.5), lerp(r[0], r[1], 0.4)], [upper + 0.02, 0, 0, r[1], r[1], r[1]]],
    { fold: pucker(folds, upper, 0.3, 1, phase), amp: folds * 1.6, round: 0.03 }), along(S, E, [0.3, 1, 0.2])), { k, tone });
  c.add(ball(E, r[1] * 0.98), { k: 0.02, tone });
  c.add(placed(loft([[-0.02, 0, 0, r[1] * 0.98, r[1], r[1]], [lower * 0.45, 0, 0, r[2], r[2], r[2]], [lower, 0, 0, r[3], r[3], r[3]]],
    { fold: pucker(folds, lower, 0.9, 0.35, phase + 2, 1.1), amp: folds * 1.6, round: 0.008 }), along(E, W, [0.3, 1, 0.2])), { k: 0.02, tone });
  if (cuff) {
    const m = along(E, W, [0.3, 1, 0.2]);
    c.add(placed(loft([[lower - 0.05, 0, 0, r[3] + 0.007 + cuff, r[3] + 0.007 + cuff, r[3] + 0.007 + cuff], [lower + 0.006, 0, 0, r[3] + cuff, r[3] + cuff, r[3] + cuff]], { round: 0.004 }), m), { k: 0.004, tone });
  }
}

/** Крачол от таза през коляното до глезена. */
export function leg(c, [H, K, A], { r = [0.105, 0.078, 0.07, 0.062], folds = 0.013, k = 0.04, tone = 1, phase = 0, hem = true } = {}) {
  const upper = Math.hypot(...H.map((v, i) => K[i] - v)), lower = Math.hypot(...K.map((v, i) => A[i] - v));
  c.add(placed(loft([[-0.05, 0, 0, r[0] * 0.95, r[0], r[0]], [upper * 0.5, 0, 0, lerp(r[0], r[1], 0.45), lerp(r[0], r[1], 0.4), lerp(r[0], r[1], 0.4)], [upper + 0.02, 0, 0, r[1], r[1], r[1]]],
    { fold: pucker(folds, upper, 0.7, 0.8, phase, 0.8), amp: folds * 1.6, round: 0.03 }), along(H, K, [0, 1, 0.2])), { k, tone });
  c.add(ball(K, r[1] * 1.0), { k: 0.025, tone });
  c.add(placed(loft([[-0.02, 0, 0, r[1], r[1], r[1]], [lower * 0.35, 0, -0.008, r[2] * 1.04, r[2], r[2] * 1.12], [lower, 0, 0, r[3], r[3] * 1.05, r[3] * 1.05]],
    { fold: pucker(folds, lower, 0.7, hem ? 1 : 0.3, phase + 1.4, 0.8), amp: folds * 1.6, round: 0.008 }), along(K, A, [0, 1, 0.2])), { k: 0.025, tone });
}

/** Матрица за стъпало: петата е под глезена at, върхът сочи към aim; pitch повдига петата. */
export const foot = (at, aim, pitch = 0) => new THREE.Matrix4().makeTranslation(...at)
  .multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(-aim[0], aim[1]))).multiply(new THREE.Matrix4().makeRotationX(-pitch));

/** Обувка с ток, капе и връзки; началото е глезенът на 0,085 м над подметката. */
export function shoe(c, m, { size = 1, tone = 0.9 } = {}) {
  const put = (body, options) => c.add(placed(body, m), { tone, ...options });
  put(loft([[-0.085, 0, 0.075, 0.046 * size, 0.145, 0.12], [-0.068, 0, 0.075, 0.049 * size, 0.147, 0.124]], { round: 0.004, square: 2.4 }), { k: 0.001, tone: tone * 0.75 });
  put(both(ellipsoid([0, 0.07, -0.068], [0.047 * size, 0.143, 0.066]), half([0, 0, -0.07], [0, 0, -1])), { k: 0.004 });
  put(limb([0, -0.006, 0.02], [0, -0.012, -0.045], 0.044 * size, 0.044 * size), { k: 0.03 });
  put(ellipsoid([0, 0.165, -0.052], [0.041 * size, 0.045, 0.03]), { k: 0.012 });
  for (let i = 0; i < 4; i++) put(limb([-0.018, 0.045 + i * 0.022, -0.008 - i * 0.0095], [0.018, 0.045 + i * 0.022, -0.008 - i * 0.0095], 0.0028), { k: 0.002 });
}

/** Ботуш с висок кончов и набори при глезена, от коляното K до глезена A. */
export function boot(c, K, A, aim, { r = [0.075, 0.062, 0.05], pitch = 0, top = 0.12, tone = 0.95, spur = false } = {}) {
  const m = foot(A, aim, pitch), length = Math.hypot(...K.map((v, i) => A[i] - v));
  const shaft = along(K, A, [aim[0], aim[1], 0.1]);
  c.add(placed(loft([[length * top, 0, 0, r[0], r[0], r[0] * 1.02], [length * 0.42, 0, -0.012, r[0] * 0.96, r[0] * 0.92, r[0] * 1.08], [length * 0.78, 0, 0, r[2] * 1.08, r[2] * 1.05, r[2] * 1.12], [length + 0.02, 0, 0.004, r[2], r[2] * 1.1, r[2] * 1.05]],
    { fold: (a, z) => 0.007 * smooth(length * 0.55, length * 0.85, z) * (ridge(z * 62 + 1.2 * Math.sin(a)) - 0.3) + 0.002 * Math.sin(5 * a + z * 20), amp: 0.01, round: 0.006 }), shaft), { k: 0.006, tone });
  c.add(placed(loft([[length * top - 0.006, 0, 0, r[0] + 0.005, r[0] + 0.005, r[0] + 0.006], [length * top + 0.022, 0, 0, r[0] + 0.004, r[0] + 0.004, r[0] + 0.005]], { round: 0.003 }), shaft), { k: 0.003, tone });
  shoe(c, m, { tone });
  if (spur) c.add(placed(chain([[-0.04, 0.0, -0.035, 0.004], [0, -0.062, -0.035, 0.0045], [0.04, 0, -0.035, 0.004]], 3), m), { k: 0.001 }).add(placed(limb([0, -0.06, -0.035], [0, -0.105, -0.03], 0.0045, 0.009), m), { k: 0.001 });
}

/** Копче върху повърхността; seat е матрица от Clay.skin. */
export const button = (c, seat, r = 0.0105, tone = 1.15) => c.add(placed(ellipsoid([0, 0.001, 0], [r, r * 0.6, r]), seat), { k: 0.0015, tone });

/**
 * Плосък детайл от дрехата по контур [[x, z], ...]: ревер, капак на джоб. trunk е тялото под него, on е
 * Clay.skin на същото тяло; шевът по ръба го прави четлив и при едра мрежа.
 */
export function flap(c, trunk, on, points, { t = 0.01, seam = 0.0048, back = false, tone = 0.92 } = {}) {
  c.add(patch(trunk, points, t, back), { k: 0.003 });
  if (!seam) return;
  const dir = back ? [0, 1, 0] : [0, -1, 0], ring = [...points, points[0]];
  for (let i = 1; i < ring.length; i++) {
    const [[x0, z0], [x1, z1]] = [ring[i - 1], ring[i]], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.02));
    const line = Array.from({ length: n + 1 }, (_, j) => [x0 + (x1 - x0) * j / n, z0 + (z1 - z0) * j / n]);
    c.wire(on.line(back ? line.map(([x, z]) => [x, 0, z]) : line, seam, { dir, n: 1, lift: t * 0.75 }), tone);
  }
}

/** Орден: лентичка и кръст, медал или звезда под нея. */
export function medal(c, seat, kind = 'cross') {
  c.add(placed(block([0, 0.002, 0.024], [0.013, 0.0032, 0.018], 0.001), seat), { k: 0.001 });
  if (kind === 'cross') {
    c.add(placed(block([0, 0.003, -0.016], [0.0055, 0.004, 0.021], 0.001), seat), { k: 0.001, tone: 1.15 });
    c.add(placed(block([0, 0.003, -0.016], [0.021, 0.004, 0.0055], 0.001), seat), { k: 0.001, tone: 1.15 });
  } else c.add(placed(ellipsoid([0, 0.002, -0.014], [0.0175, 0.0055, 0.0175]), seat), { k: 0.001, tone: 1.15 });
}

/**
 * Горната част на костюм в изправена стойка: жилетка, сако с ревери, яка и вратовръзка. gap(z) е половината
 * отвор на сакото, low е височината, от която тръгват реверите, hem е долният край. Връща { on, trunk } за
 * шевове и копчета. За седнал човек целият Clay се мести с матрицата от sitting.
 */
export function suit(c, { belly = 0, gap = () => 0, low = 1.08, hem = 0.84, lapel = 1, tie = 'bow', folds = 0.013, phase = 0, vest = true, chain: fob = false } = {}) {
  const rows = (t, z0) => [[z0, 0, 0, 0.186 + t, 0.15 + belly + t, 0.152 + t], [0.98, 0, 0.004, 0.18 + t, 0.143 + belly + t, 0.134 + t], [1.12, 0, 0.006, 0.176 + t, 0.137 + belly * 0.8 + t, 0.121 + t],
    [1.25, 0, 0.01, 0.192 + t, 0.147 + belly * 0.4 + t, 0.13 + t], [1.37, 0, 0.008, 0.205 + t, 0.145 + t, 0.14 + t], [1.46, 0, -0.004, 0.168 + t, 0.096 + t, 0.116 + t], [1.53, 0, -0.012, 0.082, 0.067, 0.077]];
  const inner = loft(rows(0, Math.min(hem, 0.86)), { square: 2.2, round: 0.012, amp: 0.008, fold: (a, z) => 0.005 * bell(z, 1.02, 0.1) * Math.sin(z * 75 + 3 * Math.sin(a * 2)) });
  c.add(inner, { k: 0.02 });
  for (const s of SIDES) c.add(limb([s * 0.07, -0.012, 1.505], [s * 0.183, -0.006, 1.452], 0.055, 0.077), { k: 0.05 });
  c.add(ellipsoid([0, 0.105, 1.335], [0.15, 0.05, 0.1]), { k: 0.06 });
  const outer = loft(rows(0.018, hem), { square: 2.2, round: 0.012, amp: 0.022, fold: (a, z) => folds * smooth(1.12, hem, z) * (ridge(a * 3 + phase + 2 * z) - 0.45)
    + 0.6 * folds * bell(z, 1.15, 0.09) * (ridge(z * 38 + 2.2 * Math.sin(a * 2 + phase)) - 0.4) });
  c.add({ ...outer, f: (x, y, z) => meet(outer.f(x, y, z), (y > 0 && gap(z) > 0 ? gap(z) - Math.abs(x) : -1) * 0.8, 0.009) }, { k: 0.008 });
  const base = new Clay();
  base.bodies = [...c.bodies];
  const trunk = { ...outer, f: (x, y, z) => base.distance(x, y, z) }, on = c.skin();
  for (const s of SIDES) {
    const g = (z) => gap(z) + 0.002, w = lapel;
    flap(c, trunk, on, [[g(low), low], [g(1.39) + 0.062 * w, 1.39], [g(1.39) + 0.038 * w, 1.418], [g(1.39) + 0.052 * w, 1.455], [0.066, 1.525], [g(1.45), 1.45], [g((low + 1.45) / 2), (low + 1.45) / 2]].map(([x, z]) => [s * x, z]), { t: 0.011 });
    // Предният ръб под реверите и джобът.
    c.wire(on.line([low, (low + hem) / 2, hem + 0.02].map((z) => [s * (g(z) + (gap(low) ? 0.004 : s > 0 ? 0 : 0.002)), z]), 0.0045, { n: 6 }), 0.9);
    c.wire(on.line([[s * 0.1, 0.99], [s * 0.165, 0.975]], 0.006), 0.9);
  }
  // Ризата: колосана яка, под нея папийонка или вратовръзка.
  c.add(loft([[1.498, 0, -0.008, 0.075, 0.074, 0.08], [1.562, 0, -0.002, 0.066, 0.07, 0.068]], { round: 0.005 }), { k: 0.004, tone: 1.1 });
  const throat = c.skin();
  for (const s of SIDES) c.wire(throat.line([[s * 0.006, 1.556], [s * 0.034, 1.51], [s * 0.052, 1.535]], 0.004));
  if (tie === 'bow') {
    for (const s of SIDES) c.add(placed(loft([[-0.05, 0, 0, 0.022, 0.008, 0.008], [-0.012, 0, 0, 0.011, 0.007, 0.007], [0, 0, 0, 0.009, 0.008, 0.008]], { round: 0.004 }), pose([0, 0.088, 1.508], -0.2, -s * Math.PI / 2, 0)), { k: 0.002 });
    c.add(ellipsoid([0, 0.092, 1.508], [0.011, 0.01, 0.013]), { k: 0.002 });
  } else {
    c.add(ellipsoid([0, 0.083, 1.505], [0.019, 0.016, 0.02]), { k: 0.004 });
    c.add(patch(trunk, [[-0.013, 1.5], [0.013, 1.5], [0.026, 1.34], [-0.026, 1.34]], 0.014), { k: 0.003 });
  }
  if (vest && gap(1.2) > 0.012) {
    const v = c.skin();
    for (const s of SIDES) c.wire(v.line([[s * 0.056, 1.45], [s * 0.034, 1.4], [0.002 * s, 1.335]], 0.005, { n: 6 }));
    c.wire(v.line([[0.004, 1.335], [0.006, 1.15], [0.006, 0.93]], 0.0035, { n: 8 }), 0.85);
    for (const z of [1.3, 1.235, 1.17, 1.105, 1.04, 0.98]) button(c, v(-0.006, z), 0.0085);
    if (fob) c.wire(v.line([[-0.008, 1.17], [0.03, 1.125], [Math.min(0.08, gap(1.15) - 0.005), 1.15]], 0.0034, { lift: 0.003, n: 6 }), 1.3);
  }
  if (gap(1.0) < 0.012) for (const z of [low - 0.02, low - 0.1]) button(c, on(-0.014, z), 0.0125);
  return { on, trunk };
}

/** Седнала стойка: матрицата мести торса от изправена стойка (таз на 0,92 м) върху седалка с височина на таза seat; lean > 0 е назад. */
export const sitting = (at, seat, lean = 0, turn = 0) => pose([at[0], at[1], seat], lean, 0, turn).multiply(pose([0, 0, -0.92]));

/** Точка от модела в изправената стойка на торса. */
export const within = (matrix, p) => new THREE.Vector3(...p).applyMatrix4(matrix.clone().invert()).toArray();

const ROBE = [[0.01, 0, 0, 0.238, 0.19, 0.2], [0.35, 0, 0, 0.214, 0.168, 0.178], [0.8, 0, 0, 0.196, 0.152, 0.155], [1.05, 0, 0, 0.183, 0.142, 0.132],
  [1.3, 0, 0, 0.206, 0.155, 0.142], [1.45, 0, -0.004, 0.172, 0.1, 0.12], [1.53, 0, -0.012, 0.08, 0.066, 0.076]];

/** Дълбоки отвесни дипли с неравна ширина, които се разтварят надолу; count е броят им по обиколката. */
export const pleats = (amp, count = 6, phase = 0, top = 1.15, foot = 0.2) => (a, z) => {
  const t = smooth(top, foot, z), v = a * count + phase + 1.1 * Math.sin(a + phase) + 0.5 * Math.sin(z * 3.1 + phase);
  return amp * t * (1.7 * ridge(v) - 0.75 + 0.4 * Math.sin(2 * a * count + phase * 3)) + 0.1 * amp * Math.sin(z * 21 + 4 * Math.sin(a * 2 + phase));
};

/** Груба следа от пръстите на скулптора: дребни петна по дрехата. */
export const daub = (amp) => (x, y, z) => amp * Math.sin(47 * x + 3 * Math.sin(31 * z)) * Math.sin(53 * z + 2.4 * Math.sin(37 * y + 11 * x));

/** Раса до земята с раменете; at е мястото на стъпалата. Връща тялото за skin, girdle и patch. */
export function robe(c, { at: [x, y] = [0, 0], w = 1, rows = ROBE, folds = 0.032, count = 6, phase = 0, rough = 0 } = {}) {
  const body = loft(rows.map(([z, cx, cy, rx, front, back]) => [z, x + cx, y + cy, rx * w, front, back ?? front]),
    { fold: pleats(folds, count, phase), amp: folds * 1.4, round: 0.015 });
  const worked = rough ? relief(body, rough, daub(rough)) : body;
  c.add(worked, { k: 0.02 });
  for (const s of SIDES) c.add(limb([x + s * 0.06 * w, y - 0.012, 1.5], [x + s * 0.178 * w, y - 0.006, 1.44], 0.056, 0.076), { k: 0.05 });
  return worked;
}

/**
 * Наметало по сеченията rows с отвор отпред. open(z) връща [от, до] по x, hem(x, y) е долният ръб, а t е
 * заоблянето му. Плътно е, защото отвътре стои расото.
 */
export function mantle(c, rows, { open, hem = () => -1, folds = 0.03, count = 7, phase = 0, t = 0.013, k = 0.015, rough = 0, top = 1.3 } = {}) {
  const outer = loft(rows, { fold: pleats(folds, count, phase, top), amp: folds * 1.4, round: 0.02 }), mark = daub(rough);
  const body = { f: (x, y, z) => {
    const d = outer.f(x, y, z) - (rough ? mark(x, y, z) : 0), [a, b] = open(z);
    const gap = y > rows[0][2] ? Math.min(x - a, b - x) : -1;
    return meet(meet(d, gap * 0.8, t), (hem(x, y) - z) * 0.8, t);
  }, lo: outer.lo, hi: outer.hi };
  c.add(body, { k });
  return outer;
}

/**
 * Кон в естествен ръст: холката е на 1,6 м, главата гледа към +Y. legs са [бедро/рамо, коляно, китка, копито]
 * за десен преден, ляв преден, десен заден и ляв заден крак; neck е наклонът на шията.
 */
export function horse({ legs, neck = 0, turn = 0, tail = 1, mane = 1, bridle = true } = {}) {
  const c = new Clay();
  // Тяло: гръден кош, корем, крупа.
  const barrel = along([0, -0.72, 1.24], [0, 0.72, 1.24], [0, 0, 1]);
  c.add(placed(loft([[0, 0, 0.0, 0.12, 0.15, 0.17], [0.12, 0, 0.02, 0.22, 0.26, 0.25], [0.34, 0, 0.02, 0.272, 0.29, 0.29], [0.62, 0, -0.03, 0.27, 0.26, 0.31],
    [0.92, 0, -0.03, 0.265, 0.27, 0.35], [1.16, 0, 0.0, 0.245, 0.31, 0.35], [1.34, 0, 0.03, 0.2, 0.25, 0.3], [1.46, 0, 0.02, 0.11, 0.13, 0.18]], { round: 0.06 }), barrel));
  for (const s of SIDES) {
    c.add(ellipsoid([s * 0.125, -0.5, 1.27], [0.165, 0.26, 0.27]), { k: 0.08 });
    c.add(ellipsoid([s * 0.13, 0.44, 1.2], [0.13, 0.2, 0.31]), { k: 0.07 });
    c.add(ellipsoid([s * 0.085, 0.66, 1.17], [0.1, 0.13, 0.17]), { k: 0.05 });
  }
  c.cut(limb([0, 0.82, 1.3], [0, 0.8, 1.0], 0.02), { k: 0.06 });
  for (const [i, [a, b, d, e]] of legs.entries()) {
    const back = i > 1, s = i % 2 ? -1 : 1;
    const thick = back ? [0.15, 0.085, 0.052, 0.04, 0.047] : [0.115, 0.068, 0.05, 0.037, 0.045];
    c.add(limb(a, b, thick[0], thick[1]), { k: 0.09 });
    if (back) {
      const hock = b.map((v, k) => lerp(v, d[k], 0.0));
      c.add(ellipsoid([b[0], b[1] + 0.02, b[2] + 0.1], [0.075, 0.095, 0.13]), { k: 0.05 });
      c.add(ball(hock, 0.07), { k: 0.03 });
    } else c.add(ellipsoid([b[0], b[1] + 0.005, b[2] + 0.13], [0.066, 0.075, 0.13]), { k: 0.05 });
    // Подбедрица, става, пищял с жила отзад, глезен и копито.
    const mid = b.map((v, k) => lerp(v, d[k], back ? 0.52 : 0.46));
    if (back) mid[1] -= 0.1 * (b[2] - d[2]) / 0.75;
    c.add(limb(b, mid, thick[1], thick[2]), { k: 0.03 });
    c.add(ellipsoid(mid, [0.052, back ? 0.062 : 0.054, 0.062]), { k: 0.025 });
    if (back) c.add(limb([mid[0], mid[1] - 0.045, mid[2] + 0.055], [mid[0], mid[1] - 0.03, mid[2] - 0.05], 0.018, 0.022), { k: 0.02 });
    c.add(limb(mid, d, thick[3] + 0.004, thick[3]), { k: 0.02 });
    c.add(limb([mid[0], mid[1] - 0.03, mid[2] - 0.03], [d[0], d[1] - 0.026, d[2]], 0.016, 0.018), { k: 0.012 });
    c.add(ball(d, 0.0485), { k: 0.022 });
    c.add(limb(d, e.map((v, k) => lerp(d[k], v, 0.62)), 0.036, 0.046), { k: 0.02 });
    const hoof = along(e, d, [0, 1, 0]);
    c.add(placed(loft([[-0.045, 0, 0.012, 0.074, 0.086, 0.066], [0.03, 0, -0.004, 0.056, 0.062, 0.052], [0.044, 0, -0.006, 0.05, 0.054, 0.046]], { round: 0.006 }), hoof), { k: 0.004, tone: 0.8 });
    c.add(placed(torusAt([0, -0.004, 0.036], 0.05, 0.009), hoof), { k: 0.008 });
    void s;
  }
  // Шия и глава в собствена рамка: завъртат се заедно.
  const base = pose([0, 0.55, 1.42], neck, 0, turn);
  c.add(placed(chain([[0, -0.03, -0.12, 0.23], [0, 0.13, 0.14, 0.185], [0, 0.285, 0.4, 0.138], [0, 0.385, 0.6, 0.112]], 5), base), { k: 0.1 });
  c.add(placed(chain([[0, 0.12, -0.14, 0.15], [0, 0.27, 0.12, 0.11], [0, 0.38, 0.38, 0.082]], 4), base), { k: 0.06 });
  const skull = base.clone().multiply(pose([0, 0.42, 0.66], -0.85));
  horseHead(c, skull, bridle);
  if (mane) {
    for (let i = 0; i < 15; i++) {
      const t = i / 14, y = lerp(0.36, -0.12, t) - 0.06 * Math.sin(Math.PI * t), z = lerp(0.79, 0.1, t) + 0.045 * Math.sin(Math.PI * t);
      const l = 0.17 + 0.09 * Math.sin(Math.PI * t);
      c.add(placed(chain([[0.0, y, z - 0.01, 0.026], [-0.075 - 0.03 * t, y - 0.012, z - l * 0.33, 0.03], [-0.12 - 0.06 * t, y + 0.02, z - l * 0.75, 0.024], [-0.125 - 0.07 * t, y + 0.03, z - l * 1.15, 0.007]], 3), base), { k: 0.014, tone: 0.85 });
      c.add(placed(chain([[0.0, y - 0.018, z - 0.008, 0.02], [-0.085 - 0.03 * t, y - 0.035, z - l * 0.4, 0.021], [-0.13 - 0.06 * t, y - 0.01, z - l, 0.006]], 3), base), { k: 0.01, tone: 0.8 });
    }
  }
  if (tail) {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, r = i ? 0.042 : 0;
      const x = r * Math.cos(a), y = r * Math.sin(a), swing = 0.05 * Math.sin(i * 1.9);
      c.add(chain([[x * 0.3, -0.72 + y * 0.3, 1.42, 0.04], [x * 0.9, -0.865 + y, 1.38, 0.042], [x * 1.5, -0.955 + y * 1.4, 1.14, 0.042], [x * 1.7 + swing * 0.5, -0.96 + y * 1.6, 0.82, 0.036], [x * 1.2 + swing, -0.9 + y + swing * 0.4, 0.5 + 0.03 * i, 0.008]].map(([u, v, h, q]) => [u, v * (h < 1.4 ? tail : 1) + (h < 1.4 ? (tail - 1) * -0.72 : 0), h, q]), 3), { k: 0.012, tone: 0.82 });
    }
  }
  return c;
}

const torusAt = ([x, y, z], R, r) => torus([x, y, z], R, r);

function horseHead(c, m, bridle) {
  // +Y е към муцуната; +Z е челото.
  const put = (body, options) => c.add(placed(body, m), options);
  put(limb([0, 0.0, -0.01], [0, 0.2, -0.02], 0.098, 0.082), { k: 0.06 });
  put(limb([0, 0.16, 0.0], [0, 0.44, -0.022], 0.07, 0.056), { k: 0.03 });
  put(ellipsoid([0, 0.475, -0.03], [0.057, 0.064, 0.058]), { k: 0.022 });
  put(ellipsoid([0, 0.05, -0.085], [0.066, 0.105, 0.08]), { k: 0.035 });
  put(limb([0, 0.12, -0.105], [0, 0.42, -0.078], 0.042, 0.03), { k: 0.03 });
  put(ellipsoid([0, 0.455, -0.077], [0.034, 0.036, 0.026]), { k: 0.014 });
  c.cut(placed(chain([[-0.06, 0.41, -0.062, 0.003], [-0.03, 0.5, -0.063, 0.005], [0.03, 0.5, -0.063, 0.005], [0.06, 0.41, -0.062, 0.003]], 3), m), { k: 0.006, tone: 0.5 });
  for (const s of SIDES) {
    put(limb([s * 0.047, 0.1, 0.045], [s * 0.032, 0.36, -0.012], 0.024, 0.014), { k: 0.02 });
    c.cut(placed(ellipsoid([s * 0.093, 0.115, 0.022], [0.02, 0.03, 0.02]), m), { k: 0.012 });
    put(ellipsoid([s * 0.076, 0.115, 0.022], [0.0145, 0.023, 0.0175]), { k: 0.001, tone: 0.7 });
    put(chain([[s * 0.073, 0.088, 0.02, 0.006], [s * 0.084, 0.108, 0.042, 0.0085], [s * 0.074, 0.145, 0.026, 0.006]], 3), { k: 0.007 });
    put(chain([[s * 0.074, 0.09, 0.014, 0.005], [s * 0.085, 0.115, 0.002, 0.006], [s * 0.074, 0.143, 0.018, 0.005]], 3), { k: 0.005 });
    put(chain([[s * 0.036, 0.468, 0.0, 0.012], [s * 0.052, 0.498, -0.012, 0.014], [s * 0.046, 0.503, -0.036, 0.011]], 3), { k: 0.01 });
    c.cut(placed(ellipsoid([s * 0.052, 0.492, -0.02], [0.014, 0.013, 0.017]), m), { k: 0.006, tone: 0.4 });
    // Ухо: свита фунийка.
    const ear = m.clone().multiply(pose([s * 0.05, -0.035, 0.085], 0.5, s * 0.2, s * 0.35));
    c.add(placed(loft([[-0.02, 0, 0, 0.022, 0.018, 0.018], [0.05, 0, 0, 0.029, 0.018, 0.022], [0.1, 0, 0, 0.021, 0.013, 0.016], [0.15, 0, 0, 0.004, 0.004, 0.004]], { round: 0.004 }), ear), { k: 0.012 });
    c.cut(placed(loft([[0.01, 0, 0.014, 0.011, 0.018, 0.008], [0.06, 0, 0.014, 0.018, 0.018, 0.012], [0.125, 0, 0.012, 0.006, 0.01, 0.006]]), ear), { k: 0.004, tone: 0.6 });
    // Изпъкнала вена и скула.
    put(chain([[s * 0.066, 0.19, -0.03, 0.003], [s * 0.058, 0.28, -0.045, 0.004], [s * 0.05, 0.36, -0.03, 0.003]], 3), { k: 0.01 });
  }
  // Кичур между ушите.
  for (let i = -2; i <= 2; i++) put(chain([[i * 0.011, -0.03, 0.1, 0.014], [i * 0.018, 0.05, 0.1, 0.014], [i * 0.017, 0.13, 0.077, 0.004]], 3), { k: 0.008, tone: 0.82 });
  if (!bridle) return;
  const strap = (points, r = 0.0075) => put(chain(points, 3), { k: 0.001, tone: 1.1 }) && r;
  const around = (y, rx, rz, cz) => Array.from({ length: 13 }, (_, i) => {
    const a = i / 12 * Math.PI * 2;
    return [rx * Math.cos(a), y, cz + rz * Math.sin(a), 0.0068];
  });
  strap(around(0.33, 0.069, 0.086, -0.045));
  for (const s of SIDES) {
    strap([[s * 0.04, -0.012, 0.088, 0.0068], [s * 0.094, 0.03, 0.03, 0.0068], [s * 0.088, 0.17, -0.045, 0.0068], [s * 0.071, 0.33, -0.055, 0.0068], [s * 0.056, 0.425, -0.06, 0.0068]]);
    put(ball([s * 0.071, 0.33, -0.055], 0.012), { k: 0.001, tone: 1.15 });
    put(placed(torus([0, 0, 0], 0.024, 0.0055), pose([s * 0.06, 0.43, -0.072], 0, Math.PI / 2, 0)), { k: 0.001, tone: 1.15 });
  }
  strap([[-0.094, 0.03, 0.036, 0.0068], [-0.05, 0.045, 0.089, 0.0068], [0.05, 0.045, 0.089, 0.0068], [0.094, 0.03, 0.036, 0.0068]]);
}
