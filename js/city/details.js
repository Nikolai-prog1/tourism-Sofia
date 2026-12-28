// Дребното по сградите, което се вижда отблизо: комини, капандури, балкони, еркери, кулички и
// сенници. Стените и покривите са в build.js, а каквото стои върху плосък покрив, е в rooftop.js.
//
//   addDetails(pen, building, { d, roof })   // d е описанието от design.js, roof е от roofOf
//
// Всяко нещо стъпва върху готовата форма: балконът и еркерът са точно на оста на прозорец, който
// шейдърът рисува, а коминът и капандурата са върху намерения скат.
import { mix, WHITE } from './design.js?v=62aba3a5';
import { COURT, PARTY, STREET } from './format.js?v=62aba3a5';
import { insideRing } from './inside.js?v=62aba3a5';
import { KIND } from './pen.js?v=62aba3a5';
import { bush, CLOTH, dice, frame, lathe, lengthOf, umbrella } from './props.js?v=62aba3a5';
import { addRooftop } from './rooftop.js?v=62aba3a5';

const FLAG = [[250, 248, 240], [58, 142, 98], [206, 62, 52]]; // отгоре надолу
const BRICK = [184, 104, 78], CAP = [226, 216, 200], COPPER = [122, 172, 150], SLATE = [92, 104, 118];

function chimney(pen, [x, y], dir, top, next) {
  const long = 0.75 + 0.75 * next(), z = top + 0.8 + 0.5 * next();
  pen.paint(next() < 0.7 ? BRICK : CAP, KIND.flue);
  pen.box([x, y], dir, long, 0.7, top - 1.4, z, [CAP, KIND.trim]);
}

function chimneys(pen, b, d, roof, next) {
  // Най-високите върхове на покрива: краищата на билото.
  const peaks = [];
  roof.faces.forEach((face, i) => face.forEach(([x, y, t]) => {
    if (t > 0.75 * roof.height && !peaks.some((p) => Math.hypot(p.x - x, p.y - y) < 3)) peaks.push({ x, y, t, i });
  }));
  let left = Math.round(d.chimneys * (0.5 + next()));
  if (d.size > 320) left++;
  while (left-- > 0 && peaks.length) {
    const [{ x, y, t, i }] = peaks.splice(Math.floor(next() * peaks.length), 1);
    const { dx, dy } = frame(roof.ring, i);
    const down = 0.5 + next(), side = next() < 0.5 ? 1 : -1;
    const at = [x + dy * down + dx * side * 0.6, y - dx * down + dy * side * 0.6];
    if (insideRing(...at, b.ring)) chimney(pen, at, [dx, dy], roof.z(t), next);
  }
}

/** Капандура: лице с прозорец и двускатно покривче, което влиза в ската. */
function dormer(pen, d, f, s, t, z, tan, width, height) {
  const w = width / 2, rise = 0.5 * width * 0.75;
  const zf = z(t), back = height / tan, ridge = (height + rise) / tan;
  const p = (ds, dt, up) => [...f.at(s + ds, -(t + dt)), up];
  const wall = mix(d.trim, d.wall, 0.3);
  pen.paint(wall, KIND.pane);
  pen.quad(p(-w, 0, zf - 0.1), p(w, 0, zf - 0.1), p(w, 0, zf + height), p(-w, 0, zf + height));
  pen.paint(wall, KIND.trim);
  pen.tri(p(-w, 0, zf + height), p(w, 0, zf + height), p(0, 0, zf + height + rise));
  pen.tri(p(w, 0, zf), p(w, back, zf + height), p(w, 0, zf + height));
  pen.tri(p(-w, back, zf + height), p(-w, 0, zf), p(-w, 0, zf + height));
  const o = 0.16, drop = o * 0.75;
  pen.paint(d.roof, d.roofKind);
  pen.quad(p(w + o, -o, zf + height - drop), p(w + o, back, zf + height - drop), p(0, ridge, zf + height + rise), p(0, -o, zf + height + rise));
  pen.quad(p(-w - o, back, zf + height - drop), p(-w - o, -o, zf + height - drop), p(0, -o, zf + height + rise), p(0, ridge, zf + height + rise));
}

function dormers(pen, b, d, roof, next) {
  const every = next() < 0.5 ? 2 : 3, height = 1.15 + 0.25 * next(), width = 1.25 + 0.3 * next();
  // На полегат покрив капандурата би се проточила до билото: там са покривни прозорци.
  const windows = next() < 0.35 || roof.tan < 0.42;
  roof.ring.forEach((_, i) => {
    if (roof.still[i] || b.walls[i] === PARTY) return;
    const f = frame(roof.ring, i), wall = lengthOf(b.ring[i], b.ring[(i + 1) % b.ring.length]);
    const bays = Math.round(wall / d.bay);
    if (bays < 2) return;
    const face = roof.faces[i].map(([x, y, t]) => [(x - f.a[0]) * f.dx + (y - f.a[1]) * f.dy, t]);
    const start = (f.length - wall) / 2, step = wall / bays, t = d.mansard ? 0.3 : 0.9 + roof.eave;
    const back = Math.min((height + 0.7) / roof.tan, 3.4);
    for (let bay = every - 1 >> 1; bay < bays; bay += every) {
      const s = start + (bay + 0.5) * step;
      const fits = [[-width, 0], [width, 0], [-0.8, back], [0.8, back]].every(([ds, dt]) => insideRing(s + ds, t + dt, face));
      if (!fits) continue;
      if (windows && !d.mansard) {
        // Покривен прозорец: равна плочка малко над ската.
        const k = 1 / Math.hypot(1, roof.tan), up = 0.09;
        const q = (ds, dt) => [...f.at(s + ds, -(t + 0.5 + dt * k)), roof.z(t + 0.5 + dt * k) + up];
        pen.paint([120, 116, 112], KIND.solar);
        pen.quad(q(-0.45, 0), q(0.45, 0), q(0.45, 1.3), q(-0.45, 1.3));
      } else dormer(pen, d, f, s, t, roof.z, roof.tan, width, height);
    }
  });
}

/** Балкон: парапет от три страни и под. Затвореният стига до горния и е остъклен. */
function balcony(pen, f, s, width, depth, z, height, color, kind) {
  const a = f.at(s - width / 2), b = f.at(s - width / 2, depth), c = f.at(s + width / 2, depth), e = f.at(s + width / 2);
  pen.paint(color, kind);
  pen.wall(a, b, z, z + height, [0, depth], [0, 1]);
  pen.wall(b, c, z, z + height, [0, width], [0, 1]);
  pen.wall(c, e, z, z + height, [0, depth], [0, 1]);
  pen.paint(kind === KIND.closed ? color : CAP, KIND.trim);
  const top = kind === KIND.closed ? z + height : z + 0.16;
  pen.quad([...a, top], [...b, top], [...c, top], [...e, top]);
}

function balconies(pen, b, d, next) {
  const top = d.upper ? b.floors - 1 : b.floors;
  const panel = d.style === KIND.panel, every = panel ? 2 : 2 + Math.floor(next() * 2), depth = panel ? 1.15 : 0.95 + 0.3 * next();
  const solid = next() < 0.45, color = solid ? mix(d.wall, next() < 0.35 ? d.accent : WHITE, 0.55) : mix(d.wall, WHITE, 0.5);
  const phase = Math.floor(next() * every);
  b.ring.forEach((_, i) => {
    if (b.walls[i] === PARTY) return;
    const f = frame(b.ring, i), bays = Math.round(f.length / d.bay);
    if (bays < 2 || (b.walls[i] === COURT && f.length < 9)) return;
    const step = f.length / bays, width = step * (panel ? 0.94 : 0.8);
    for (let bay = phase; bay < bays; bay += every) {
      if (!panel && next() < 0.2) continue;
      for (let floor = 1; floor < top; floor++) {
        const closed = panel ? next() < 0.38 : next() < 0.08;
        const tone = closed ? mix(d.wall, next() < 0.4 ? d.accent : WHITE, 0.25 + 0.4 * next()) : color;
        balcony(pen, f, (bay + 0.5) * step, width, depth, floor * d.storey - 0.12, closed ? d.storey - 0.1 : 1.1, tone,
          closed ? KIND.closed : solid || panel ? KIND.planks : KIND.rail);
      }
    }
  });
}

/** Еркери: издадени на оста на прозорец, от първия етаж нагоре, със същата фасада. */
function bays(pen, b, d, next) {
  const top = d.upper ? b.floors - 1 : b.floors, depth = 0.75 + 0.3 * next();
  b.ring.forEach((_, i) => {
    if (b.walls[i] !== STREET) return;
    const f = frame(b.ring, i), count = Math.round(f.length / d.bay);
    if (count < 3) return;
    const step = f.length / count, wide = count >= 6 ? 2 : 1;
    const at = count < 5 ? [Math.floor((count - wide) / 2)] : [1, count - 1 - wide];
    const z0 = d.storey, z1 = b.h - (next() < 0.5 && top > 3 ? d.storey : 0.45);
    for (const bay of at) {
      const s0 = bay * step, s1 = s0 + wide * step;
      const a = f.at(s0), p = f.at(s0, depth), q = f.at(s1, depth), e = f.at(s1);
      const v = [z0 / d.storey, z1 / d.storey];
      pen.paint(mix(d.wall, WHITE, 0.22), d.style, { seed: d.seed, bay: step, storey: d.storey, floors: b.floors });
      pen.wall(p, q, z0, z1, [bay, bay + wide], v);
      pen.paint(mix(d.wall, WHITE, 0.22), KIND.trim);
      pen.wall(a, p, z0, z1);
      pen.wall(q, e, z0, z1);
      pen.paint(z1 < b.h - 1 ? d.trim : d.roof ?? d.trim, KIND.trim);
      pen.quad([...a, z1 + 0.35], [...p, z1], [...q, z1], [...e, z1 + 0.35]);
      pen.paint(d.trim, KIND.trim);
      pen.quad([...e, z0 - 0.7], [...q, z0], [...p, z0], [...a, z0 - 0.7]);
    }
  });
}

/** Ъглова куличка с купол там, където две улици се срещат. */
function turret(pen, b, d, roof, next) {
  const n = b.ring.length;
  for (let i = 0; i < n; i++) {
    if (b.walls[i] !== STREET || b.walls[(i || n) - 1] !== STREET) continue;
    const f = frame(b.ring, i), g = frame(b.ring, (i || n) - 1);
    const cross = g.dx * f.dy - g.dy * f.dx;
    if (cross < 0.7 || f.length < 7 || g.length < 7) continue;
    const r = 1.9 + 0.5 * next(), [x, y] = b.ring[i];
    // Навътре по ъглополовящата, така че куличката да се издава наполовина.
    const ix = f.dx - g.dx, iy = f.dy - g.dy, k = 0.55 * r / Math.hypot(ix, iy);
    const cx = x + ix * k, cy = y + iy * k, sides = 8, z0 = d.storey * (next() < 0.6 ? 1 : 0) - (0.01), z1 = b.h + 1.1 + next();
    const point = (a, radius) => [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
    const angle = (j) => (j + 0.5) / sides * 2 * Math.PI;
    for (let j = 0; j < sides; j++) {
      const p = point(angle(j), r), q = point(angle(j + 1), r);
      pen.paint(mix(d.wall, WHITE, 0.25), d.style, { seed: d.seed, bay: lengthOf(p, q), storey: d.storey, floors: b.floors });
      pen.wall(p, q, z0, z1, [j, j + 1], [z0 / d.storey, z1 / d.storey]);
      pen.paint(d.trim, KIND.trim);
      const p1 = point(angle(j), r + 0.28), q1 = point(angle(j + 1), r + 0.28);
      pen.wall(p1, q1, z1 - 0.1, z1 + 0.3);
      if (z0 > 0) pen.quad([...point(angle(j), r * 0.3), z0 - 1.3], [...point(angle(j + 1), r * 0.3), z0 - 1.3], [...q, z0], [...p, z0]);
    }
    // Куполът: сечения отдолу нагоре [радиус, височина].
    const dome = next() < 0.55 ? [[1.13, 0], [1.02, 0.45], [0.72, 1.0], [0.3, 1.35], [0.1, 1.5], [0.05, 2.3]] : [[1.15, 0], [0.62, 0.9], [0.05, 2.5]];
    const roofed = next() < 0.45 ? COPPER : next() < 0.6 ? SLATE : d.roof ?? SLATE;
    pen.paint(roofed, KIND.trim);
    lathe(pen, [cx, cy], z1 + 0.3, dome.map(([out, up]) => [r * out, r * up]), sides);
    return;
  }
}

/** Сенници над витрините. */
function awnings(pen, b, d, next) {
  b.ring.forEach((_, i) => {
    if (b.walls[i] !== STREET) return;
    const f = frame(b.ring, i), count = Math.round(f.length / d.bay);
    if (count < 2) return;
    const step = f.length / count, z = 0.78 * d.storey;
    for (let bay = 0; bay < count; bay++) {
      if (next() > d.awnings) continue;
      const color = next() < 0.5 ? d.accent : [[196, 84, 70], [86, 132, 104], [222, 170, 84], [92, 128, 158], [150, 92, 86]][Math.floor(next() * 5)];
      const s0 = bay * step + 0.2, s1 = (bay + 1) * step - 0.2;
      pen.paint(color, KIND.awning);
      const a = f.at(s0, 0.03), b1 = f.at(s0, 1.25), c = f.at(s1, 1.25), e = f.at(s1, 0.03);
      pen.quad([...b1, z - 0.65], [...c, z - 0.65], [...e, z], [...a, z], [0, 0], [s1 - s0, 0], [s1 - s0, 1], [0, 1]);
      pen.wall(b1, c, z - 0.9, z - 0.65, [0, s1 - s0], [0, 1]);
    }
  });
}

/** Тераса на отстъпения етаж: кашпи с храсти, чадъри и пергола край ръба. */
function terrace(pen, b, d, next) {
  const z = d.upper.z, n = b.ring.length, cloth = CLOTH[Math.floor(next() * CLOTH.length)];
  for (let i = 0; i < n; i++) {
    if (b.walls[i] === PARTY || next() > 0.8) continue;
    const f = frame(b.ring, i), depth = d.setback;
    if (f.length < 7) continue;
    for (let s = 2 + next() * 2; s < f.length - 2; s += 2.6 + 3 * next()) {
      const what = next(), at = f.at(s, -(0.45 + depth * 0.45));
      if (!insideRing(...at, b.ring) || insideRing(...at, d.upper.ring)) continue;
      if (what < 0.6) bush(pen, f.at(s, -0.95), z, 0.42 + 0.25 * next());
      else if (what < 0.85) umbrella(pen, at, z, Math.min(1.25, depth * 0.55), cloth);
    }
  }
}

/** Знаме на прът над средата на най-дългата стена към улицата. Вее го шейдърът: повече към свободния край. */
function flag(pen, b, top) {
  let best = null;
  b.ring.forEach((_, i) => {
    const f = frame(b.ring, i);
    if (b.walls[i] === STREET && f.length > (best?.length ?? 8)) best = f;
  });
  if (!best) return;
  const { dx, dy } = best, at = best.at(best.length / 2, -0.5), z = Math.max(top, b.h) + 5.6;
  pen.paint([206, 202, 194], KIND.trim);
  pen.box(at, [dx, dy], 0.14, 0.14, b.h - 0.5, z + 0.15);
  const wide = 2.7, high = 0.56, parts = 4;
  FLAG.forEach((color, row) => {
    pen.paint(color, KIND.flag);
    const z1 = z - row * high, z0 = z1 - high;
    for (let k = 0; k < parts; k++) {
      const [s0, s1] = [k / parts, (k + 1) / parts], a = [at[0] + dx * wide * s0, at[1] + dy * wide * s0], c = [at[0] + dx * wide * s1, at[1] + dy * wide * s1];
      pen.wall(a, c, z0, z1, [s0, s1]);
      pen.wall(c, a, z0, z1, [-s1, -s0]); // гърбът; знакът на u казва, че нормалата му е обратна
    }
  });
}

export function addDetails(pen, b, { d, roof }) {
  const next = dice(b.seed);
  pen.seed = d.seed;
  if (roof) {
    if (d.chimneys) chimneys(pen, b, d, roof, next);
    if (next() < d.dormers) dormers(pen, b, d, roof, next);
  } else if (d.size > 70) addRooftop(pen, b, d, next);
  if (d.upper && next() < d.terrace + 0.2) terrace(pen, b, d, next);
  if (b.floors >= 2 && next() < d.bays) bays(pen, b, d, next);
  else if (b.floors >= 2 && next() < d.balconies) balconies(pen, b, d, next);
  if (d.turret && b.floors >= 3 && b.floors <= 7) turret(pen, b, d, roof, next);
  if (d.awnings) awnings(pen, b, d, next);
  if (d.flag) flag(pen, b, roof ? Math.min(roof.top - 3, b.h + 1) : b.h);
}
