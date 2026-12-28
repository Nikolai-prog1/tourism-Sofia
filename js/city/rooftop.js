// Плоският покрив: стълбищни клетки и машинни помещения, климатици, слънчеви панели и градини.
//
//   addHuts(pen, building, d)            // големите обеми; виждат се отдалеч, затова са в основата
//   addRooftop(pen, building, d, next)   // дребното между тях, само отблизо
//
// Двете се строят поотделно, но знаят едно за друго: местата на обемите се смятат от номера на сградата.
import { mix, WHITE } from './design.js?v=a4b34140';
import { insideRing } from './inside.js?v=a4b34140';
import { KIND } from './pen.js?v=a4b34140';
import { bush, CLOTH, dice, frame, lathe, LEAF, umbrella, WOOD } from './props.js?v=a4b34140';

const PLANT = [196, 193, 186], METAL = [176, 182, 186], GLASS = [112, 146, 164], BRICK = [190, 116, 86];

/** Покривът в собствена ос (u по дългата стена, v напреко) и заетите места по него. */
function deckOf(b, d) {
  const ring = d.upper?.ring ?? b.ring;
  let long = 0, dir = [1, 0];
  ring.forEach((_, i) => { const f = frame(ring, i); if (f.length > long) { long = f.length; dir = [f.dx, f.dy]; } });
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, y] of ring) {
    const u = x * dir[0] + y * dir[1], v = -x * dir[1] + y * dir[0];
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const place = (u, v) => [u * dir[0] - v * dir[1], u * dir[1] + v * dir[0]];
  const taken = [];
  /** Заема правоъгълник l × w около (u, v), ако е изцяло върху покрива и е свободен. */
  const take = (u, v, l, w) => {
    const hl = l / 2 + 0.7, hw = w / 2 + 0.7;
    const fits = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw], [0, 0]].every(([du, dv]) => insideRing(...place(u + du, v + dv), ring))
      && taken.every((t) => Math.abs(t.u - u) > (t.l + l) / 2 + 0.6 || Math.abs(t.v - v) > (t.w + w) / 2 + 0.6);
    if (fits) taken.push({ u, v, l, w });
    return fits;
  };
  return { dir, u0, u1, v0, v1, place, taken, take };
}

/** Обемите на покрива: [{ u, v, l, w, height, wide }]. Едни и същи при всяко извикване. */
function hutsOf(b, d) {
  const deck = deckOf(b, d), next = dice(b.seed, 1000), huts = [];
  if (b.kind === 'industrial' || b.kind === 'annex' || d.size < 90) return { deck, huts };
  const { u0, u1, v0, v1 } = deck;
  const put = (u, v, l, w, height, wide = false) => {
    if (deck.take(u, v, l, w)) huts.push({ u, v, l, w, height, wide });
  };
  // Технически етаж върху големите сгради.
  if (d.size > 420 && b.floors >= 3 && next() < 0.75) {
    const l = Math.min(16, (u1 - u0) * (0.22 + 0.16 * next())), w = Math.min(9, (v1 - v0) * (0.34 + 0.16 * next()));
    for (const [du, dv] of [[0.5, 0.5], [0.3, 0.5], [0.7, 0.5], [0.5, 0.3]]) {
      put(u0 + (u1 - u0) * du, v0 + (v1 - v0) * dv, l, w, 2.7 + 0.6 * next(), true);
      if (huts.length) break;
    }
  }
  // Стълбищна клетка с асансьор: една на вход, през около 20 м.
  if (b.floors >= 4) {
    const count = Math.min(24, Math.max(1, Math.round((u1 - u0) / 20))), step = (u1 - u0) / count;
    for (let i = 0; i < count; i++) {
      put(u0 + (i + 0.5) * step, (v0 + v1) / 2 + (next() - 0.5) * 1.5, 4.2 + next(), 3 + next(), 2.5 + 0.5 * next());
    }
  }
  return { deck, huts };
}

export function addHuts(pen, b, d) {
  const { deck, huts } = hutsOf(b, d);
  const wall = mix(d.wall, d.fresh ? d.accent : WHITE, 0.3), top = [mix(d.lawn ? PLANT : d.deck, WHITE, 0.35), KIND.gravel];
  for (const { u, v, l, w, height, wide } of huts) {
    pen.paint(wide ? mix(wall, METAL, 0.35) : wall, KIND.trim);
    pen.box(deck.place(u, v), deck.dir, l, w, b.h, b.h + height, top);
  }
}

export function addRooftop(pen, b, d, next) {
  const { deck } = hutsOf(b, d), { u0, u1, v0, v1, place, take, dir } = deck, z = b.h;
  const put = (u, v, l, w, height, color, kind, top) => {
    if (!take(u, v, l, w)) return false;
    pen.paint(color, kind);
    pen.box(place(u, v), dir, l, w, z, z + height, top);
    return true;
  };
  const count = Math.min(24, Math.round(d.plant * d.size / 80 * (0.6 + next())));
  const solar = !d.lawn && next() < 0.18, garden = !solar && next() < (d.lawn ? 1 : d.terrace * 0.6);
  const cloth = CLOTH[Math.floor(next() * CLOTH.length)];
  for (let i = 0; i < count; i++) {
    const u = u0 + (u1 - u0) * next(), v = v0 + (v1 - v0) * next(), what = next();
    if (solar) put(u, v, 5, 2, 0.45, [70, 88, 118], KIND.solar);
    else if (garden && what < 0.5) {
      const l = 2 + 2.5 * next();
      if (!put(u, v, l, 1.1, 0.45, WOOD, KIND.trim, [LEAF, KIND.green])) continue;
      for (let s = -l / 2 + 0.5; s < l / 2; s += 1.1) bush(pen, place(u + s, v), z + 0.4, 0.45 + 0.25 * next());
    } else if (garden && what < 0.75) {
      if (take(u, v, 2, 2)) umbrella(pen, place(u, v), z, 1.4, cloth);
    } else if (what > 0.82) {
      // Капандура с остъкление и до нея тухлен отдушник.
      if (put(u, v, 2.4, 1.5, 0.5, METAL, KIND.trim, [GLASS, KIND.solar])) put(u + 2.8, v, 0.8, 0.8, 1.3, BRICK, KIND.flue);
    } else if (what > 0.74 && d.size > 300) {
      if (!take(u, v, 2.6, 2.6)) continue;
      pen.paint(next() < 0.5 ? WOOD : METAL, KIND.planks);
      lathe(pen, place(u, v), z, [[1.2, 0.5], [1.2, 2.5], [0.05, 3.1]], 8);
    } else put(u, v, 1.2 + 1.6 * next(), 1 + 0.8 * next(), 0.7 + 0.8 * next(), next() < 0.5 ? PLANT : METAL, KIND.trim);
  }
}
