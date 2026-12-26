// Джон Атанасов: портрет-маска пред корона от кубчета с отвори, като чипове и листа на дърво, върху два
// стълба с тесен процеп между тях. Начало е горното стъпало, +Y е напред. Мерките са от снимка отпред.
import * as THREE from '../../../vendor/three/three.module.js';
import { SIDES, daub, head } from './people.js?v=4eeb4dbc';
import { BRONZE, Cast, Clay, block, both, chain, half, placed, pose, relief, smooth } from './sculpt.js?v=4eeb4dbc';

const LOOK = { ...BRONZE, deep: '#0d0f12', base: '#33373b', high: '#62676a', patina: '#54685f', amount: 0.12, roughness: 0.6 };
const CENTRE = [0, 3.28], CELL = 0.205;
// Повтаряеми „случайни“ числа: короната е еднаква при всяко зареждане.
const dice = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };

/** Очертанието на короната: горе е кръгла, долу двете половини висят над стълбовете. */
function inside(x, z) {
  const u = Math.abs(x), v = z - CENTRE[1], r = Math.hypot(u * 1.0, v * 1.04);
  if (u < 0.1 && v > 0.5) return false;
  return v > -0.25 ? r < 1.25 : u > 0.22 && u < 1.14 + v * 0.36 && v > -1.18 + 0.34 * u;
}

function crown(s) {
  const c = new Clay();
  for (let i = 0; i < 7; i++) {
    for (let j = -6; j < 7; j++) {
      const x = 0.11 + (i + 0.5) * CELL, z = CENTRE[1] + (j + (i % 2) * 0.5) * CELL;
      if (!inside(x, z)) continue;
      const a = dice(i + (s > 0 ? 0 : 20), j, 1), b = dice(i, j + (s > 0 ? 0 : 20), 2), d = dice(i + 3, j, s + 3);
      const w = 0.108 + 0.028 * a, h = 0.108 + 0.026 * b, y = 0.1 * (d - 0.5) - 0.05 * smooth(0.6, 1.2, Math.hypot(x, z - CENTRE[1]));
      const at = [s * (x + 0.02 * (b - 0.5)), y, z + 0.02 * (a - 0.5)], turn = pose(at, 0.05 * (a - 0.5), 0.09 * (b - 0.5), 0.05 * (d - 0.5));
      c.add(placed(block([0, 0, 0], [w, 0.15 + 0.07 * a, h], 0.012), turn), { k: 0.006, tone: 0.92 + 0.16 * b });
      if (b > 0.36 && x > 0.3) c.cut(placed(block([0.02 * (a - 0.5), 0, 0.02 * (d - 0.5)], [0.034 + 0.016 * a, 0.5, 0.036 + 0.014 * d], 0.008), turn), { k: 0.008, tone: 0.55 });
      else if (d > 0.55) c.cut(placed(block([0, 0.24 + 0.07 * a, 0], [0.05, 0.06, 0.04], 0.006), turn), { k: 0.006, tone: 0.7 });
    }
  }
  return c;
}

function pillars() {
  const c = new Clay(), mark = daub(0.0028);
  for (const s of SIDES) {
    c.add(relief(block([s * 0.318, 0, 1.52], [0.265, 0.24, 1.52], 0.012), 0.004, mark));
    // Жилите от стълба към короната.
    for (let i = 0; i < 5; i++) {
      c.add(chain([[s * (0.2 + 0.07 * i), 0.22, 2.02 + 0.03 * i, 0.012], [s * (0.24 + 0.085 * i), 0.25, 2.24 + 0.02 * i, 0.03], [s * (0.38 + 0.12 * i), 0.24, 2.42 - 0.02 * i, 0.03], [s * (0.5 + 0.13 * i), 0.2, 2.62 - 0.06 * i, 0.012]], 4), { k: 0.03 });
    }
    // Врязани плочки като по печатна платка.
    for (const [x, z, w, h] of [[0.3, 1.35, 0.17, 0.004], [0.42, 0.95, 0.004, 0.34], [0.26, 0.62, 0.2, 0.004], [0.2, 1.05, 0.004, 0.22]]) c.cut(block([s * x, 0.24, z], [w, 0.012, h]), { k: 0.003, tone: 0.6 });
  }
  // Върховете на двата стълба се показват над короната; левият за зрителя е нащърбен.
  c.add(block([-0.33, -0.02, 4.02], [0.215, 0.15, 0.48], 0.015));
  c.add(block([0.3, -0.03, 4.05], [0.17, 0.14, 0.46], 0.015)).add(placed(block([0.44, 0, 3.98], [0.12, 0.17, 0.2], 0.012), pose([0, 0, 0], 0, 0.04)), { k: 0.006 });
  return c;
}

/** Маската: челото, зализаната назад коса и тънките рамки на очилата. */
function mask() {
  const c = head({ hair: 'swept', gaunt: 0.35, brow: 0.6, width: 1.04 });
  for (const s of SIDES) {
    const rim = Array.from({ length: 13 }, (_, i) => {
      const a = i / 12 * Math.PI * 2, x = 0.034 + 0.0275 * Math.cos(a), z = -0.001 + 0.0195 * Math.sin(a) - 0.004 * Math.max(0, Math.cos(a)) * Math.max(0, -Math.sin(a));
      return [s * x, 0.1105 - 9 * (x - 0.02) ** 2, z, 0.0021];
    });
    c.wire(rim, 1.25);
    c.wire([[s * 0.0615, 0.095, 0.004, 0.0021], [s * 0.074, 0.06, 0.006, 0.0021], [s * 0.081, 0.01, 0.006, 0.0021]], 1.25);
    for (let i = 0; i < 5; i++) c.add(chain([[s * (0.03 + i * 0.012), 0.062 - 0.012 * i, 0.108 - 0.008 * i, 0.008], [s * (0.044 + 0.014 * i), 0.025 - 0.012 * i, 0.135 - 0.012 * i, 0.0095], [s * (0.056 + 0.012 * i), -0.03, 0.142 - 0.018 * i, 0.004]], 3), { k: 0.004, tone: 0.85 });
  }
  c.wire([[0.0075, 0.1105, 0.004, 0.0021], [0, 0.1135, 0.007, 0.0021], [-0.0075, 0.1105, 0.004, 0.0021]], 1.25);
  return c.clip(both(half([0, -0.045, 0], [0, -1, 0]), half([0, 0.02, -0.116], [0, -0.6, -1])));
}

export function sculpt(detail = 1) {
  const cast = new Cast();
  cast.add(pillars().mesh(0.024 * detail));
  for (const s of SIDES) cast.add(crown(s).mesh(0.0195 * detail));
  cast.add(mask().mesh(0.0052 * detail), pose([0, 0.17, 3.36], 0.03).scale(new THREE.Vector3(4.9, 4.4, 5.2)));
  return { figure: cast.arrays(LOOK) };
}
