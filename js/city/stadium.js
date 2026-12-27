// Стадионът: терен с линии и врати, писта, трибуни със седалки, козирки и мачти.
//
//   addStadium(pen, building)   // building.shapes: фигурите от format.js, направени от scripts/build_stadiums.mjs
//
// Моделът е обобщен. Местата и контурите са истински, а височините, редовете и цветовете са приблизителни.
// Всичко е една „сграда“, затова стои на една височина: теренът е равен, а под него и под трибуните има
// стена надолу, за да не виси над наклонена земя.
import { mix, WHITE } from './design.js?v=5ae1bfb5';
import { BAND, LAWN, LIGHT } from './format.js?v=5ae1bfb5';
import { KIND } from './pen.js?v=5ae1bfb5';
import { lathe, lengthOf } from './props.js?v=5ae1bfb5';

const FOOT = 9, GROUND = 0.5, WALK = 1.6, RAIL = 1.1; // м: под земята, полето, пътеката и парапетът отзад
const LANE = 1.22, SECTOR = 14;                        // м: коридор на пистата; през толкова има стълби (shader.js)
const GRASS = [116, 168, 84], STEEL = [226, 228, 226], SHELL = [214, 208, 196], DARK = [92, 98, 104];
// Бетон, сиво-зелено, червено, синьо, бяло, обрасли стъпала, тартан, сгурия, светла настилка.
export const TONES = [[196, 192, 182], [126, 164, 158], [206, 72, 62], [66, 98, 176], [232, 230, 222], [158, 172, 124], [200, 104, 78], [200, 156, 112], [212, 205, 190]];
const YELLOW_STAIRS = new Set([1, 3]); // при тези седалки стълбите са жълти

const at = ([x, y], z) => [x, y, z];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pairs = (points) => Array.from({ length: points.length / 2 }, (_, i) => [points[2 * i], points[2 * i + 1]]);

/** Рамка от две греди и напречник на всяка от късите страни на терена. */
function goals(pen, [a, b, c]) {
  const length = lengthOf(a, b), u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], v = [-u[1], u[0]];
  if (length < 60) return;
  pen.core = false;
  pen.paint(WHITE, KIND.trim);
  for (const middle of [between(b, c, 0.5), between(a, [a[0] + c[0] - b[0], a[1] + c[1] - b[1]], 0.5)]) {
    for (const side of [-3.66, 3.66]) pen.box([middle[0] + v[0] * side, middle[1] + v[1] * side], v, 0.16, 0.16, GROUND, GROUND + 2.44);
    pen.box(middle, v, 7.48, 0.16, GROUND + 2.44, GROUND + 2.6);
  }
  pen.core = true;
}

function lawn(pen, { params: [lined], points }) {
  const ring = lined ? points.slice(0, -3) : points;
  if (lined) {
    const [a, b, c] = points.slice(-3), middle = between(a, c, 0.5), length = lengthOf(a, b), width = lengthOf(b, c);
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    pen.paint(GRASS, KIND.pitch);
    pen.face(ring.map((p) => at(p, GROUND)), [0, 0, 1], (x, y) => {
      const dx = x - middle[0], dy = y - middle[1];
      return [(dx * u[0] + dy * u[1]) * 105 / length, (dy * u[0] - dx * u[1]) * 68 / width];
    });
    goals(pen, [a, b, c]);
  } else {
    pen.paint(GRASS, KIND.green);
    pen.deck(ring, GROUND);
  }
  pen.paint(mix(GRASS, DARK, 0.3), KIND.plain);
  ring.forEach((p, i) => pen.wall(p, ring[(i + 1) % ring.length], -FOOT, GROUND));
}

function band(pen, { params: [tone, lanes], points }) {
  const strip = pairs(points), z = lanes ? GROUND : GROUND - 0.1;
  for (let i = 0; i + 1 < strip.length; i++) {
    const [[a, b], [c, d]] = [strip[i], strip[i + 1]];
    pen.paint(TONES[tone], KIND.track, { floors: lanes ? 1 : 0 });
    pen.quad(at(a, z), at(b, z), at(d, z), at(c, z), [0, 0], [0, lanes], [1, lanes], [1, 0]);
    pen.paint(mix(TONES[tone], DARK, 0.3), KIND.plain);
    pen.wall(b, d, -FOOT, z);
  }
}

function stand(pen, { params: [tone, ...sizes], points }) {
  const [h, foot, over] = sizes.map((n) => n / 5), strip = pairs(points), shell = tone === 5 ? TONES[5] : SHELL;
  const z0 = foot ? foot : Math.min(1.1, 0.4 * h), low = foot || -FOOT, brim = h + RAIL, seed = YELLOW_STAIRS.has(tone) ? 1 : 0;
  const roofAt = h + 4.2, roofUp = 1.4, first = strip[0], last = strip.at(-1);
  let along = 0;
  for (let i = 0; i + 1 < strip.length; i++) {
    const [[a, b], [c, d]] = [strip[i], strip[i + 1]], step = (lengthOf(a, c) + lengthOf(b, d)) / 2;
    if (step < 0.01) continue;
    // Стълбите продължават от клетка в клетка; номерът на сектора не е нужен и числото остава малко.
    const u0 = along % (2 * SECTOR), u1 = u0 + step;
    along += step;
    const deep = [lengthOf(a, b), lengthOf(c, d)], walk = Math.min(WALK, 0.3 * Math.min(...deep));
    const rb = between(b, a, walk / deep[0]), rd = between(d, c, walk / deep[1]), slope = Math.min(51, (deep[0] + deep[1]) / 2 - walk);
    pen.paint(shell, KIND.plain, { seed });
    pen.wall(c, a, low, z0, [0, step], [0, 1]);
    pen.paint(TONES[tone], KIND.seats, { seed, bay: 0.5 * slope });
    pen.quad(at(a, z0), at(rb, h), at(rd, h), at(c, z0), [u0, 0], [u0, slope], [u1, slope], [u1, 0]);
    pen.paint(shell, KIND.gravel, { seed });
    pen.quad(at(rb, h), at(b, h), at(d, h), at(rd, h));
    pen.paint(shell, KIND.plain, { seed });
    pen.wall(d, b, h, brim);
    // Гърбът: при високите трибуни с ред отвори под парапета.
    pen.paint(shell, h > 8 && tone !== 5 ? KIND.shed : KIND.plain, { seed, bay: 4, storey: h > 8 ? brim / 2 : 1, floors: 2 });
    const bays = Math.max(1, Math.round(step / 4)), rows = h > 8 ? brim / 2 : 1;
    pen.wall(b, d, low, brim, [0, bays], [low / rows, brim / rows]);
    if (!over) continue;
    const ra = between(b, a, Math.min(0.92, over / deep[0])), rc = between(d, c, Math.min(0.92, over / deep[1]));
    pen.paint(STEEL, KIND.seam);
    pen.quad(at(ra, roofAt + roofUp), at(b, roofAt), at(d, roofAt), at(rc, roofAt + roofUp), [u0, 0], [u0, over], [u1, over], [u1, 0]);
    pen.paint(mix(STEEL, DARK, 0.35), KIND.trim);
    pen.quad(at(rc, roofAt + roofUp - 0.5), at(d, roofAt - 0.5), at(b, roofAt - 0.5), at(ra, roofAt + roofUp - 0.5));
    pen.paint(WHITE, KIND.trim);
    pen.wall(rc, ra, roofAt + roofUp - 0.5, roofAt + roofUp);
    pen.wall(b, d, roofAt - 0.5, roofAt);
    pen.paint(DARK, KIND.trim);
    const posts = Math.max(1, Math.round(step / 9)), dx = (d[0] - b[0]) / lengthOf(b, d), dy = (d[1] - b[1]) / lengthOf(b, d);
    for (let k = 0; k < posts; k++) pen.box(between(between(b, d, (k + 0.5) / posts), between(a, c, (k + 0.5) / posts), 0.4 / deep[0]), [dx, dy], 0.4, 0.4, h, roofAt - 0.3);
  }
  if (first === last || lengthOf(first[0], last[0]) < 0.05) return;
  // Двата края: стена по наклона на редовете.
  pen.paint(shell, KIND.plain, { seed });
  const [[a, b], [c, d]] = [first, last];
  pen.quad(at(a, low), at(b, low), at(b, brim), at(a, z0));
  pen.quad(at(d, low), at(c, low), at(c, z0), at(d, brim));
  if (!over) return;
  pen.paint(WHITE, KIND.trim);
  const ra = between(b, a, Math.min(0.92, over / lengthOf(a, b))), rc = between(d, c, Math.min(0.92, over / lengthOf(c, d)));
  pen.quad(at(ra, roofAt + roofUp - 0.5), at(b, roofAt - 0.5), at(b, roofAt), at(ra, roofAt + roofUp));
  pen.quad(at(d, roofAt - 0.5), at(rc, roofAt + roofUp - 0.5), at(rc, roofAt + roofUp), at(d, roofAt));
}

function lights(pen, { params: [height], points }, centre) {
  for (const p of points) {
    const length = lengthOf(p, centre), aside = [-(centre[1] - p[1]) / length, (centre[0] - p[0]) / length];
    pen.paint(STEEL, KIND.trim);
    lathe(pen, p, 0, [[1.5, -FOOT], [1.3, 0], [0.45, height]], 4);
    pen.paint(DARK, KIND.trim);
    pen.box(p, aside, 7, 0.9, height, height + 4.5, [WHITE, KIND.trim]);
  }
}

export function addStadium(pen, { ring, shapes }) {
  const centre = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
  for (const shape of shapes) {
    if (shape.type === LAWN) lawn(pen, shape);
    else if (shape.type === BAND) band(pen, shape);
    else if (shape.type === LIGHT) lights(pen, shape, centre);
    else stand(pen, shape);
  }
}
