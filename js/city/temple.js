// Храмът: кубе с барабан в средата, малки кубета по ъглите на големите и камбанария на запад;
// джамията е с ниско широко кубе и минаре, синагогата е с четири кулички.
//
//   wallOf(ring)                    височина на стените в метри според широчината на контура
//   addTemple(pen, building, d, roof)
//
// Кадастърът знае само контура и води почти всяка църква като един етаж от 3 м. Размерите тук са обичайните
// за църква с такава широчина, а не измерени: истинският вид е в подробните модели (web/js/temple.js).
import { mix, WHITE } from './design.js?v=4b58d7f5';
import { insideRing } from './inside.js?v=4b58d7f5';
import { axisAngle } from './outline.js?v=4b58d7f5';
import { BANDS, KIND } from './pen.js?v=4b58d7f5';
import { lathe, sideOf } from './props.js?v=4b58d7f5';
import { area, skeleton } from './skeleton.js?v=4b58d7f5';

const GOLD = [224, 184, 92];
const DOME = [[1.1, 0], [1.08, 0.2], [0.96, 0.52], [0.72, 0.82], [0.4, 1.03], [0.13, 1.12], [0.13, 1.3], [0.02, 1.45]];
const SMALL = [[1.1, 0], [0.98, 0.45], [0.6, 0.92], [0.13, 1.12], [0.02, 1.45]]; // същото с по-малко стени
const LOW_DOME = [[1.08, 0], [1.03, 0.22], [0.87, 0.5], [0.6, 0.73], [0.3, 0.86], [0.05, 0.9], [0.02, 1.15]];
const SPIRE = [[1.18, 0], [0.5, 0.95], [0.03, 2.1]];

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/** Най-вътрешната точка на контура (средата на билото, ако е продълговат) и колко е далеч от стените. */
function heart(ring) {
  const shape = skeleton(ring, ring.map(() => 1));
  const peaks = shape ? shape.faces.flat().filter(([, , t]) => t > shape.height - 0.05) : ring;
  const at = [0, 1].map((k) => peaks.reduce((sum, p) => sum + p[k], 0) / peaks.length);
  return { at: insideRing(...at, ring) ? at : peaks[0].slice(0, 2), wide: shape?.height ?? 0.35 * Math.sqrt(area(ring)) };
}

export const wallOf = (ring) => clamp(0.62 * heart(ring).wide + 3.2, 3.6, 11);

/** Многостенна кула с височина от z0 до z1 и по един сводест прозорец на страна. */
function drum(pen, d, at, r, z0, z1, sides, turn) {
  // Един етаж над земята (v от 1 до 2): така шейдърът не му слага врата и сянката долу.
  pen.paint(d.wall, KIND.classic | BANDS, { seed: d.seed, bay: sideOf(r, sides), storey: z1 - z0, floors: 2 });
  lathe(pen, at, 0, [[r, z0], [r, z1]], sides, turn, [1, 2]);
  pen.paint(d.trim, KIND.trim);
  lathe(pen, at, z1, [[r + 0.05, -0.3], [r + 0.22, -0.1], [r + 0.22, 0.12], [r * 0.9, 0.14]], sides, turn);
}

function cross(pen, [x, y], z, height, [dx, dy]) {
  const thick = 0.1 + 0.03 * height;
  pen.core = false;
  pen.paint(GOLD, KIND.trim);
  pen.box([x, y], [dx, dy], thick, thick, z, z + height);
  pen.box([x, y], [dx, dy], height * 0.62, thick, z + height * 0.58, z + height * 0.58 + thick);
  pen.core = true;
}

function cupola(pen, d, at, r, z, profile, sides, turn, aside) {
  pen.paint(d.dome, KIND.trim);
  lathe(pen, at, z, profile.map(([out, up]) => [out * r, up * r]), sides, turn);
  if (aside) cross(pen, at, z + profile.at(-1)[1] * r - 0.1, 0.7 + 0.32 * r, aside);
}

/** Мястото на кулата: на оста, възможно най на запад, с целия си контур в сградата. */
function west(ring, [x, y], [wx, wy], half, from, across = 0) {
  const fits = (px, py) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => insideRing(
    px + (i * wx - j * wy) * (half + 0.1), py + (i * wy + j * wx) * (half + 0.1), ring));
  for (let s = 60; s > from; s -= 0.4) {
    const at = [x + wx * s - wy * across, y + wy * s + wx * across];
    if (fits(...at)) return at;
  }
  return null;
}

export function addTemple(pen, { ring, kind }, d, roof) {
  const { at: c, wide } = heart(ring), axis = axisAngle(ring);
  const to = [-Math.cos(axis), -Math.sin(axis)], aside = [-to[1], to[0]]; // на запад и напреко
  const at = (s, o) => [c[0] + to[0] * s + aside[0] * o, c[1] + to[1] * s + aside[1] * o];
  const turn = axis / (2 * Math.PI);

  if (kind === 'mosque') {
    const r = clamp(0.62 * wide, 1.4, 8), z = roof.z(Math.max(0, wide - r)) - 0.2, sides = 12;
    drum(pen, d, c, r, z, z + 1.1 + 0.16 * r, sides, turn);
    cupola(pen, d, c, r, z + 1.2 + 0.16 * r, LOW_DOME, sides, turn);
    const foot = [0.7, 0.4, 0].map((k) => west(ring, c, to, 1.1, r, k * wide)).find(Boolean) ?? at(wide - 1.2, 0);
    const top = 2.9 * roof.low + 2;
    pen.paint(mix(d.wall, WHITE, 0.4), KIND.plain, { seed: d.seed });
    lathe(pen, foot, 0, [[1, 0], [0.92, 0.72 * top], [1.4, 0.76 * top], [1.4, 0.8 * top], [0.7, 0.8 * top], [0.66, top]]);
    pen.paint(d.dome, KIND.trim);
    lathe(pen, foot, top, [[0.95, 0], [0.04, 3.2], [0.02, 4]]);
    return;
  }

  const sides = wide > 6 ? 12 : 8, r = clamp(0.4 * wide + 0.4, 1, 7);
  const foot = roof.z(Math.max(0, wide - r)) - 0.3, high = roof.top + 0.7 + 0.5 * r;
  const faith = kind === 'church' ? aside : null;
  drum(pen, d, c, r, foot, high, sides, turn);
  cupola(pen, d, c, r, high + 0.12, r > 2 ? DOME : SMALL, sides, turn, faith);

  // Големият храм е с още четири кубета, ако ъглите му са в контура.
  const small = 0.34 * r, off = 0.62 * wide;
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => at(i * off, j * off));
  if ((wide > 7 || kind === 'synagogue') && corners.every(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .every(([i, j]) => insideRing(x + i * small * 1.3, y + j * small * 1.3, ring)))) {
    for (const corner of corners) {
      const z = roof.top + 0.2 * r;
      drum(pen, d, corner, small, roof.low - 0.5, z, 8, turn);
      cupola(pen, d, corner, small, z + 0.12, kind === 'synagogue' ? SPIRE : SMALL, 8, turn, faith);
    }
  }
  if (kind !== 'church' || d.size < 60) return;

  const half = clamp(0.2 * wide + 0.45, 1, 2.7);
  const spot = [half, 0.75 * half].map((a) => ({ a, at: west(ring, c, to, a, r + a + 0.4) })).find((s) => s.at);
  if (!spot) return;
  // Кулата е четиристенна: радиусът е до ъгъла ѝ, а половин стъпка завъртане я изравнява със стените.
  const corner = spot.a * Math.SQRT2, belfry = roof.top + 0.5, open = 1.6 * spot.a + 1.3;
  pen.paint(d.wall, KIND.plain, { seed: d.seed });
  lathe(pen, spot.at, 0, [[corner, roof.low - 1], [corner, belfry]], 4, turn, [1, 2]);
  drum(pen, d, spot.at, corner, belfry, belfry + open, 4, turn);
  cupola(pen, d, spot.at, spot.a, belfry + open + 0.12, d.spire ? SPIRE : SMALL, d.spire ? 4 : 8, turn, faith);
}
