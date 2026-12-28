// Партийният дом: кулата над портика, от стъпалата под нея (32 м) до върха на пилона (69,9 м).
//
// Центърът е на x = 29,8, страната е 15,4 м. Тялото има ъглови пилони и вдлъбнато поле с шест
// йонийски пиластъра и три прозореца от всяка страна, корниз, парапет с балюстради и каменни
// факли по ъглите. Над него са две стъпала, осмостен с кръгли прозорци, фенер с колонки, меден
// купол и осмостенният обелиск, на който до 1990 г. е стояла петолъчката. Височините са по три
// снимки (±0,3 м до фенера, ±0,5 м за обелиска).
import * as THREE from '../../vendor/three/three.module.js';
import { lathe } from './kit.js?v=62aba3a5';
import { CORNICE, SHOULDER, around, crown } from './party-house-front.js?v=62aba3a5';
import {
  CY, balustrade, bead, cube, facet, glaze, lid, merge, move, openWall, plate, quads, size, slab, spin, surround, tau,
} from './party-house-kit.js?v=62aba3a5';
import { flag } from './party-house-parts.js?v=62aba3a5';

const TX = 29.8, T = 7.7;
const FOOT = 34.75, NECK = 39.95, TOP = 41.65, RAIL = 42.85, FIRST = 44.95, SECOND = 46.2, DECK = 49.3;

// Йонийски капител на пиластър с ширина 1 и височина 0,6, в рамката на стената.
const ionic = (() => {
  const scroll = merge([[new THREE.TorusGeometry(0.17, 0.07, 4, 9), spin('X', Math.PI / 2)], [bead, size(0.08, 0.1, 0.08)]]);
  const p = [[cube, move(0, 0.12, 0.5).multiply(size(1.3, 0.34, 0.14))], [cube, move(0, 0.08, 0.34).multiply(size(1.1, 0.2, 0.2))]];
  for (const s of [-1, 1]) p.push([scroll, move(s * 0.5, 0.2, 0.26)]);
  return merge(p);
})();

/** Каменна факла в ъгъл на парапета: призма с листа по страните, раменете ѝ и топка (3,4 м). */
const torch = (() => {
  const taper = (a, b, z, h) => {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lo = c.map(([x, y]) => [a * x, a * y, z]), hi = c.map(([x, y]) => [b * x, b * y, z + h]);
    return quads([...lo.map((q, i) => [q, lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]), hi]);
  };
  const body = [[taper(1.0, 1.0, 0, 0.5), move(0, 0, 0)], [taper(0.78, 0.78, 0.5, 0.35), move(0, 0, 0)],
    [taper(0.72, 0.84, 0.85, 1.25), move(0, 0, 0)], [taper(0.84, 0.5, 2.1, 0.14), move(0, 0, 0)], [taper(0.5, 0.4, 2.24, 0.62), move(0, 0, 0)],
    [taper(0.4, 0.18, 2.86, 0.12), move(0, 0, 0)], [new THREE.SphereGeometry(0.25, 8, 6), move(0, 0, 3.15)]];
  for (let k = 0; k < 4; k++) {
    const turn = spin('Z', k * tau / 4);
    body.push([cube, turn.clone().multiply(move(0.86, 0, 0.95)).multiply(size(0.3, 0.9, 0.16))]);
    // Венче от листа по средата на всяка страна и извити листа по ъглите.
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) body.push([bead, turn.clone().multiply(move(0.82 + i * 0.03, s * 0.12, 1.2 + i * 0.24)).multiply(spin('X', -s * 0.6)).multiply(size(0.12, 0.1, 0.19))]);
    }
    const corner = turn.clone().multiply(spin('Z', tau / 8));
    body.push([bead, corner.clone().multiply(move(1.12, 0, 1.6)).multiply(size(0.2, 0.26, 0.5))], [bead, corner.multiply(move(1.2, 0, 2.02)).multiply(size(0.2, 0.2, 0.16))]);
  }
  return merge(body);
})();

/** Гирлянда по фриза на пилона. */
function swag(f, u, z) {
  for (let i = 0; i <= 6; i++) {
    const t = i / 6 - 0.5;
    f.shape('trim', bead, u + t * 1.5, 0.05, z - 0.2 * (1 - 4 * t * t), [0.17, 0.09, 0.12 * (1 - 1.2 * t * t)]);
  }
  for (const s of [-1, 1]) f.shape('trim', bead, u + s * 0.86, 0.05, z - 0.12, [0.08, 0.08, 0.19]);
}

/** Една страна на тялото: пилони, вдлъбнато поле с пиластри и прозорци, фриз и парапет. */
function side(f) {
  const L = 2 * T, m = T, inner = 5.1, back = 0.45;
  for (const s of [-1, 1]) {
    const u = m + s * (T + inner) / 2, w = T - inner;
    slab(f, 'wall', u, FOOT, w, NECK - FOOT, back, -back);
    slab(f, 'trim', u, NECK - 0.45, w, 0.12, 0.05);
    slab(f, 'trim', u, FOOT, w, 0.35, 0.05);
    swag(f, u, 40.55);
  }
  const holes = [-3.17, 0, 3.17].map((d) => ({ u: m + d, z: 35.35, w: 1.0, h: 3.2, d: 0.25 }));
  openWall(f, 'wall', m - inner, m + inner, FOOT, NECK, holes, -back);
  for (const h of holes) {
    glaze(f, h, -back - 0.2, { cols: 3, rows: 7 });
    surround(f, h, { b: 0.26, d: 0.08, o: -back });
  }
  for (const d of [-4.38, -2.02, -1.15, 1.15, 2.02, 4.38]) {
    slab(f, 'trim', m + d, FOOT, 0.82, 0.35, 0.34, -back);
    slab(f, 'wall', m + d, FOOT + 0.35, 0.66, NECK - FOOT - 0.75, 0.26, -back);
    f.shape('trim', ionic, m + d, -back + 0.22, NECK - 0.42, [0.72, 0.72, 0.72]);
  }
  slab(f, 'trim', m, NECK, L, 0.38, 0.06);
  // Пилоните и корнизът над тях са малко пред полето.
  crown(f, 40.72, { out: 0.95, dentil: 0.27, h: TOP - 40.72 });
  for (const d of [-3.15, 0, 3.15]) balustrade(f, m + d - 1, m + d + 1, TOP, RAIL - TOP - 0.05, -0.42, 0.36);
  for (const d of [-4.55, -1.575, 1.575, 4.55]) {
    const w = Math.abs(d) > 2 ? 0.8 : 1.15;
    f.box('wall', m + d, -0.42, TOP, w, 0.42, RAIL - TOP - 0.2);
    f.box('trim', m + d, -0.42, RAIL - 0.2, w, 0.5, 0.2);
  }
  lid(f, m, RAIL, L - 0.5, 0.5, -0.68);
}

/** Осмостенът с кръглите прозорци, фенерът с осемте колонки, куполът, обелискът и знамето. */
function lanternAndSpire(P) {
  const at = (r, k, z) => [TX + r * Math.cos(k * tau / 8), CY + r * Math.sin(k * tau / 8), z];
  const walls = (r) => Array.from({ length: 8 }, (_, k) => P.wall(at(r, k).slice(0, 2), at(r, k + 1).slice(0, 2)));
  P.at('wall', facet([[3.4, 0], [3.4, 2.5], [3.5, 2.5], [3.5, 2.62], [2.6, 3.1], [2.05, 3.1]]), TX, CY, SECOND);
  const drum = lathe([[1, 0], [1, 0.1], [0.78, 0.1], [0.78, 0]], 14);
  for (const f of walls(3.4)) {
    const m = f.length / 2;
    for (const s of [-1, 1]) slab(f, 'trim', m + s * (m - 0.22), SECOND, 0.44, 2.5, 0.08);
    slab(f, 'trim', m, SECOND + 2.2, f.length - 0.8, 0.3, 0.06);
    f.parts.add('trim', drum, f.matrix(m, 0, 47.75).multiply(spin('X', -Math.PI / 2)).multiply(size(0.36, 0.36, 1)));
    f.parts.add('glass', drum, f.matrix(m, 0.02, 47.75).multiply(spin('X', -Math.PI / 2)).multiply(size(0.29, 0.29, 0.3)));
    f.shape('glass', bead, m, 0, 47.75, [0.26, 0.04, 0.26]);
  }
  walls(3.52).forEach((f) => lid(f, f.length / 2, SECOND + 2.6, f.length + 0.06, 0.06, -0.02));
  const post = lathe([[1.35, 0], [1.35, 0.35], [1, 0.4], [0.92, 2.55], [1.1, 2.62], [1.5, 2.95], [1.5, 3.05]], 9);
  for (const f of walls(2.05)) {
    const h = { u: f.length / 2, z: DECK + 0.6, w: 0.74, h: 2.05, d: 0.2, arch: true };
    openWall(f, 'wall', 0, f.length, DECK, 52.4, [h]);
    glaze(f, h, -0.17, { rows: 4 });
  }
  for (let k = 0; k < 8; k++) {
    const [x, y] = at(2.3, k, 0), a = k * tau / 8;
    P.at('trim', post, x, y, DECK, [0.2, 0.2, 1]);
    // Антаблементът се издава над всяка колонка, а над него е зъбецът със заоблен връх.
    P.turned('trim', x, y, 52.35, 0.75, 0.62, 0.42, a);
    P.turned('trim', x, y, 52.77, 1.05, 0.95, 0.16, a);
    P.turned('flash', x, y, 52.93, 1.08, 0.98, 0.04, a);
    const [px, py] = at(2.2, k, 0);
    P.turned('trim', px, py, 52.97, 0.36, 0.36, 1.25, a);
    P.at('trim', bead, px, py, 54.2, [0.2, 0.2, 0.62]);
  }
  P.at('trim', facet([[2.05, 0], [2.32, 0], [2.32, 0.42], [2.62, 0.45], [2.62, 0.58], [2.1, 0.62], [2.1, 1.3], [1.7, 1.3]]), TX, CY, 52.35);
  walls(2.1).forEach((f) => { for (let i = 1; i < 7; i++) plate(f, 'shade', f.length * i / 7, 53.05, 0.07, 0.42, 0.02); });

  const dome = [[1.86, 0], [1.84, 0.25], [1.66, 0.8], [1.3, 1.28], [0.85, 1.62], [0.62, 1.72]];
  P.at('copper', facet(dome), TX, CY, 53.68);
  for (let k = 0; k < 8; k++) {
    dome.slice(1).forEach(([r, z], i) => P.rod('copper', at(dome[i][0] + 0.02, k, 53.68 + dome[i][1]), at(r + 0.02, k, 53.68 + z), 0.045));
  }
  P.at('spire', lathe([[0.62, 0], [0.78, 0.1], [0.78, 0.24], [0.64, 0.34], [0.74, 0.46], [0.74, 0.56], [0.62, 0.62]], 16), TX, CY, 55.35);
  P.at('spire', facet([[0.66, 0], [0.62, 0.9], [0.8, 1.05], [0.8, 1.2], [0.58, 1.32], [0.48, 8], [0.42, 8.08], [0.2, 8.12]]), TX, CY, 55.95);
  for (let k = 0; k < 8; k++) P.rod('spire', at(0.58, k, 57.27), at(0.48, k, 63.95), 0.03);
  P.at('metal', lathe([[0.3, 0], [0.22, 0.2], [0.12, 0.45], [0.05, 0.5]], 8), TX, CY, 64.05);
  P.column('metal', TX, CY, 64.3, 0.055, 5.6);
  flag(P, TX, CY + 0.06, 67.7, 3.2, 2.0);
}

/** Цялата кула. */
export function tower(P) {
  for (const [grow, z0, z1] of [[0.65, SHOULDER, 33.6], [0.33, 33.6, FOOT]]) {
    P.box('wall', TX, CY, z0, 2 * (T + grow), 2 * (T + grow), z1 - z0);
    for (const f of around(P, TX - T - grow, TX + T + grow, T + grow)) {
      slab(f, 'trim', f.length / 2, z1 - 0.24, f.length + 0.2, 0.24, 0.1);
      lid(f, f.length / 2, z1, f.length + 0.24, 0.12);
    }
  }
  P.box('wall', TX, CY, CORNICE, 2 * T, 2 * T, SHOULDER - CORNICE);
  for (const f of around(P, TX - T, TX + T, T)) side(f);
  P.box('wall', TX, CY, NECK, 2 * T, 2 * T, TOP - NECK);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const [x, y] = [TX + sx * (T - 1.5), CY + sy * (T - 1.5)];
      P.box('wall', x, y, TOP, 2.6, 2.6, RAIL - TOP - 0.2);
      P.box('trim', x, y, RAIL - 0.2, 2.8, 2.8, 0.2);
      P.box('roof', x, y, RAIL, 2.84, 2.84, 0.05);
      P.at('trim', torch, x, y, RAIL + 0.05, 1);
    }
  }
  for (const [half, z0, z1] of [[4.75, TOP, FIRST], [4.15, FIRST, SECOND]]) {
    P.box('wall', TX, CY, z0, 2 * half - 0.5, 2 * half - 0.5, z1 - z0);
    for (const f of around(P, TX - half, TX + half, half)) {
      const m = half, low = z0 === TOP;
      const holes = low ? [-1.66, 0, 1.66].map((d) => ({ u: m + d, z: 43.35, w: 0.86, h: 0.8, d: 0.2 })) : [];
      openWall(f, 'wall', 0, 2 * half, z0, z1, holes);
      for (const h of holes) {
        glaze(f, h, -0.18);
        surround(f, h, { b: 0.14, d: 0.08, sill: false });
      }
      // По второто стъпало е фризът с канелюри.
      if (!low) for (let i = 1; i < 18; i++) slab(f, 'trim', 2 * half * i / 18, z0 + 0.25, 0.2, 0.62, 0.07);
      slab(f, 'trim', m, z1 - 0.26, 2 * half + 0.24, 0.26, 0.12);
      lid(f, m, z1, 2 * half + 0.3, 0.15);
    }
    P.box('roof', TX, CY, z1 - 0.05, 2 * half, 2 * half, 0.06);
  }
  lanternAndSpire(P);
}
