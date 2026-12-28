// Дребни помощници и предмети, общи за покривите и фасадите: стена като отсечка, поредица от случайни
// числа за сградата, храст и чадър.
import { draw } from './design.js?v=4b58d7f5';
import { KIND } from './pen.js?v=4b58d7f5';

export const LEAF = [126, 156, 88], WOOD = [178, 132, 92];
export const CLOTH = [[222, 96, 78], [238, 186, 92], [98, 154, 146], [244, 232, 206], [112, 148, 188]];

export const lengthOf = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

/** Поредица от числа 0–1 за сградата: при всяко построяване е същата. */
export function dice(seed, from = 100) {
  let i = from;
  return () => draw(seed, i++);
}

/** Стена i на контура: at(s, out) е точка на s метра по нея и out навън. */
export function frame(ring, i) {
  const a = ring[i], b = ring[(i + 1) % ring.length], length = lengthOf(a, b);
  const dx = (b[0] - a[0]) / length, dy = (b[1] - a[1]) / length;
  return { a, b, length, dx, dy, at: (s, out = 0) => [a[0] + dx * s + dy * out, a[1] + dy * s - dx * out] };
}

/** Широчината на страната на правилен многоъгълник с радиус r до ъгъла. */
export const sideOf = (r, sides) => 2 * r * Math.sin(Math.PI / sides);

/**
 * Многостенно тяло около оста през точката: сечения [радиус до ъгъла, височина над z] отдолу нагоре.
 * turn е завъртането в части от пълен оборот; без него стените гледат по осите. v е обхватът на uv по височина.
 */
export function lathe(pen, [x, y], z, profile, sides = 8, turn = 0, v = [0, 1]) {
  const point = (j, radius) => {
    const angle = ((j + 0.5) / sides + turn) * 2 * Math.PI;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  };
  for (let k = 0; k + 1 < profile.length; k++) for (let j = 0; j < sides; j++) {
    const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
    pen.quad([...point(j, r0), z + h0], [...point(j + 1, r0), z + h0], [...point(j + 1, r1), z + h1], [...point(j, r1), z + h1],
      [j, v[0]], [j + 1, v[0]], [j + 1, v[1]], [j, v[1]]);
  }
}

/** Храст: ниска петостенна топка. */
export function bush(pen, [x, y], z, r) {
  const ring = (radius, up) => Array.from({ length: 6 }, (_, i) => [x + radius * Math.cos(i * 1.2566), y + radius * Math.sin(i * 1.2566), z + up]);
  const low = ring(r * 0.8, 0), high = ring(r, r * 0.7), top = [x, y, z + r * 1.5];
  pen.paint(LEAF, KIND.green);
  for (let i = 0; i < 5; i++) {
    pen.quad(low[i], low[i + 1], high[i + 1], high[i]);
    pen.tri(high[i], high[i + 1], top);
  }
}

/** Чадър над маса: осмоъгълен конус; прътът не се вижда отгоре. */
export function umbrella(pen, [x, y], z, r, color) {
  const p = (i, radius, up) => [x + radius * Math.cos(i * Math.PI / 4), y + radius * Math.sin(i * Math.PI / 4), z + up];
  for (let i = 0; i < 8; i++) {
    pen.paint(i % 2 ? color : [248, 240, 224], KIND.trim);
    pen.tri(p(i, r, 2.1), p(i + 1, r, 2.1), [x, y, z + 2.75]);
  }
}
