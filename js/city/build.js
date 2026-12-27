// Обикновените сгради като геометрия: стени, покриви и бордове; дребното по тях е в details.js.
//
//   buildBase(buildings, { from, count, offset, trees })   → { …, core }   стени, покриви и корони
//   buildDetails(buildings, …)                             → детайлите за изглед отблизо
//
// Резултатът е от Pen.finish() (pen.js). buildings са от format.decode; координатите са в метри от
// средата на плочката, а z = 0 е земята при сградата (височината ѝ слага шейдърът). trees е списък
// [номер, дърво]: за шейдъра номерата на дърветата продължават тези на сградите.
// offset е мястото на средата на плочката спрямо пл. „Св. Неделя“. Без three и DOM: върви в нишка.
import { addDetails } from './details.js?v=1337b760';
import { design, draw, mix, WHITE } from './design.js?v=1337b760';
import { COURT, PARTY, STREET } from './format.js?v=1337b760';
import { grow } from './outline.js?v=1337b760';
import { BANDS, KIND, Pen, SHOP, YARD } from './pen.js?v=1337b760';
import { lengthOf } from './props.js?v=1337b760';
import { addHuts } from './rooftop.js?v=1337b760';
import { area, skeleton } from './skeleton.js?v=1337b760';
import { addStadium } from './stadium.js?v=1337b760';
import { addTemple } from './temple.js?v=1337b760';
import { addLeaves, addTree } from './trees.js?v=1337b760';

const FOOT = 9;           // м под земята: на наклон стената стига до нея и от ниската страна
const FASCIA = 0.3;       // м: дебелината на стрехата
const EDGE = 0.34;        // м: широчината на борда
const MANSARD = 1.35;     // м навътре: докъде е стръмната част
const STEEP = 2.3, SHALLOW = 0.3;
const WIDE = 24, HALL = 15, FLATTEST = 0.12; // м навътре: по-широките сгради са с плоска средна част
const PLASTER = [214, 203, 187], BRICK = [186, 122, 94];
const MURAL = { width: 6.5, height: 7.5, share: 0.4 }; // м: каква част от големите голи калкани са със стенопис

/** Крайните стени на сградата и на крилата ѝ: там покривът свършва с фронтон. */
function gableEnds(ring, party) {
  const n = ring.length;
  const convex = ring.map((b, i) => {
    const a = ring[(i || n) - 1], c = ring[(i + 1) % n];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
  });
  const lengths = ring.map((p, i) => lengthOf(p, ring[(i + 1) % n]));
  return ring.map((_, i) => !party[i] && convex[i] && convex[(i + 1) % n] && lengths[i] < 14
    && lengths[i] < 0.97 * Math.max(lengths[(i || n) - 1], lengths[(i + 1) % n])
    && !(party[(i || n) - 1] && party[(i + 1) % n]));
}

/** Скатовете над контура или null, ако сградата остава с плосък покрив. */
export function roofOf({ ring, walls, h }, d) {
  if (!d.pitched) return null;
  const party = walls.map((wall) => wall === PARTY && d.type !== 'temple');
  const ends = d.gable ? gableEnds(ring, party) : null;
  const eave = d.mansard ? 0.12 : d.eave;
  const attempts = [], none = party.map(() => false);
  if (ends?.some(Boolean)) attempts.push([party.map((p, i) => p || ends[i]), eave]);
  if (party.some(Boolean)) attempts.push([party, eave]);
  // При ситно начупен контур понякога пречи само стрехата.
  attempts.push([none, eave], [none, 0]);
  const limit = d.mansard ? MANSARD + 6 : WIDE;
  for (const [still, out] of attempts) {
    if (still.every(Boolean)) continue;
    const base = grow(ring, still.map((s, i) => (s || party[i] ? 0 : out)));
    const shape = base && skeleton(base, still.map((s) => (s ? 0 : 1)), limit);
    if (!shape || shape.height < 0.6) continue;
    if (shape.height > HALL && !d.wide) return null; // молове и зали: керемиди там няма
    // Широката сграда е с по-полегат покрив, а не с по-висок.
    const tan = d.mansard ? SHALLOW : Math.max(FLATTEST, Math.min(d.tan, d.rise / shape.height));
    const low = h - out * (d.mansard ? STEEP : tan);
    const z = d.mansard
      ? (t) => low + Math.min(t, MANSARD) * STEEP + Math.max(0, t - MANSARD) * SHALLOW
      : (t) => low + t * tan;
    return { ...shape, ring: base, still, z, low, eave: out, tan: d.mansard ? STEEP : tan, top: z(shape.height) };
  }
  return null;
}

/** Частта от лицето с t от едната страна на границата. */
function clip(face, limit, below) {
  const out = [];
  face.forEach((a, i) => {
    const b = face[(i + 1) % face.length];
    const inA = below ? a[2] <= limit : a[2] >= limit, inB = below ? b[2] <= limit : b[2] >= limit;
    if (inA) out.push(a);
    if (inA !== inB) {
      const s = (limit - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, limit]);
    }
  });
  return out.length > 2 ? out : null;
}

function slopes(pen, b, d, roof) {
  const n = roof.ring.length;
  for (let i = 0; i < n; i++) {
    const face = roof.faces[i];
    if (face.length < 3) continue;
    const [ax, ay] = roof.ring[i], [bx, by] = roof.ring[(i + 1) % n];
    const length = lengthOf(roof.ring[i], roof.ring[(i + 1) % n]), dx = (bx - ax) / length, dy = (by - ay) / length;
    const along = (x, y) => (x - ax) * dx + (y - ay) * dy;
    if (roof.still[i]) {
      // Калкан или фронтон: вертикално лице от стрехата нагоре.
      const party = b.walls[i] === PARTY;
      pen.paint(party ? d.blind : d.wall, party ? KIND.party : KIND.plain, { seed: d.seed });
      const points = face.map(([x, y, t]) => [x, y, roof.z(t)]);
      pen.face(points, [dy, -dx, 0], (x, y, z) => [along(x, y), z], points.map(([x, y, z]) => [along(x, y), z]));
      continue;
    }
    const parts = d.mansard && roof.height > MANSARD
      ? [[clip(face, MANSARD, true), STEEP], [clip(face, MANSARD, false), SHALLOW]] : [[face, roof.tan]];
    for (const [part, tan] of parts) {
      if (!part) continue;
      const k = 1 / Math.hypot(1, tan);
      pen.paint(d.roof, d.roofKind, { seed: d.seed });
      const uv = part.map(([x, y, t]) => [along(x, y), t / k]);
      pen.face(part.map(([x, y, t]) => [x, y, roof.z(t)]), [dy * tan * k, -dx * tan * k, k], uv);
    }
    pen.core = false;
    pen.paint(d.trim, KIND.trim, { seed: d.seed });
    pen.wall(roof.ring[i], roof.ring[(i + 1) % n], roof.low - FASCIA, roof.low, [0, length], [0, FASCIA]);
    pen.core = d.core;
  }
  pen.paint(d.roofKind === KIND.tile ? mix(d.roof, [150, 140, 132], 0.45) : d.roof, KIND.gravel, { seed: d.seed });
  for (const top of roof.tops) pen.deck(top, roof.z(roof.height));
}

/** Плоска площадка с борд; връща контура ѝ навътре от борда. */
function terrace(pen, d, ring, z, height) {
  const inner = height > 0.1 ? grow(ring, ring.map(() => -EDGE)) : null;
  pen.paint(d.deck, d.lawn ? KIND.green : KIND.gravel, { seed: d.seed });
  if (!inner) { pen.deck(ring, z + height); return ring; }
  pen.deck(inner, z);
  pen.core = false;
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    pen.paint(d.trim, KIND.trim, { seed: d.seed });
    pen.quad([...a, z + height], [...ring[j], z + height], [...inner[j], z + height], [...inner[i], z + height]);
    pen.paint(d.stone, KIND.trim, { seed: d.seed });
    pen.wall(inner[j], inner[i], z, z + height);
  });
  pen.core = d.core;
  return inner;
}

function facades(pen, b, d, ring, walls, z0, z1, style) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n], length = lengthOf(a, c);
    if (walls[i] === PARTY) {
      const from = Math.max(z0, b.blind[i] - 3), to = z1[i], open = Math.max(z0, b.blind[i] + 0.3);
      if (to - from < 0.05) continue;
      const mural = to - open > MURAL.height && length > MURAL.width && d.type !== 'temple' && draw(b.seed, 300 + i) < MURAL.share;
      pen.paint(d.blind, KIND.party, { seed: d.seed });
      pen.wall(a, c, from, mural ? open : to, [0, length], [from, mural ? open : to]);
      if (!mural) continue;
      pen.paint(d.blind, KIND.mural, { seed: Math.floor(256 * draw(b.seed, 330 + i)), bay: length, storey: to - open });
      pen.wall(a, c, open, to);
      continue;
    }
    const bays = style === KIND.plain ? 0 : Math.round(length / d.bay) || (length > 1.7 ? 1 : 0);
    const kind = (bays ? style : KIND.plain) | (walls[i] === COURT ? YARD : 0) | (d.bands && bays ? BANDS : 0)
      | (d.shop && walls[i] === STREET && z0 < 0 && bays ? SHOP : 0);
    pen.paint(d.wall, kind, { seed: d.seed, bay: bays ? length / bays : 1, storey: d.storey, floors: b.floors });
    pen.wall(a, c, z0, z1[i], [0, bays || length], [z0 / d.storey, z1[i] / d.storey]);
  }
}

/** Всичко, което трябва да се знае за сградата, за да се построи и да ѝ се добавят детайли. */
export function plan(b, centre) {
  const d = design(b, centre);
  d.core = b.kind !== 'annex';
  d.blind = mix(mix(d.wall, PLASTER, 0.6), BRICK, d.seed % 9 === 0 ? 0.6 : 0);
  const roof = roofOf(b, d);
  if (!roof && d.setback && b.floors > 2) {
    const ring = grow(b.ring, b.walls.map((wall) => (wall === PARTY ? 0 : -d.setback)));
    if (ring && area(ring) > Math.max(40, 0.3 * d.size)) d.upper = { ring, z: b.h - d.storey };
  }
  return { d, roof };
}

function raise(pen, b, centre) {
  if (b.shapes) { pen.core = true; addStadium(pen, b); return; }
  const { d, roof } = plan(b, centre);
  pen.core = d.core;
  if (roof) {
    // Под фронтона стената свършва при стрехата; останалото е лицето на фронтона.
    facades(pen, b, d, b.ring, b.walls, -FOOT, b.walls.map((_, i) => (roof.still[i] ? roof.low : b.h)), d.style);
    slopes(pen, b, d, roof);
    if (d.type === 'temple') addTemple(pen, b, d, roof);
    return;
  }
  const z = d.upper ? d.upper.z : b.h;
  facades(pen, b, d, b.ring, b.walls, -FOOT, b.walls.map(() => z + d.parapet), d.style);
  terrace(pen, d, b.ring, z, d.parapet);
  if (d.upper) {
    const wall = d.wall;
    d.wall = mix(wall, WHITE, 0.45);
    facades(pen, b, d, d.upper.ring, b.walls, z, b.walls.map(() => b.h + 0.3), d.style === KIND.classic ? KIND.modern : d.style);
    d.wall = wall;
    terrace(pen, d, d.upper.ring, b.h, 0.3);
  }
  pen.core = false;
  addHuts(pen, b, d);
}

function build(buildings, { from = 0, count = buildings.length, offset = [0, 0], trees = [] }, draw, plant) {
  const pen = new Pen();
  for (let i = from; i < from + count; i++) {
    const [x, y] = buildings[i].ring[0];
    pen.building = i;
    draw(pen, buildings[i], Math.hypot(x + offset[0], y + offset[1]));
  }
  pen.core = false;
  for (const [id, tree] of trees) {
    pen.building = id;
    plant(pen, tree);
  }
  return pen.finish();
}

export const buildBase = (buildings, options = {}) => build(buildings, options, raise, addTree);
export const buildDetails = (buildings, options = {}) => build(buildings, options, (pen, b, centre) => {
  if (b.kind !== 'annex' && !b.shapes) addDetails(pen, b, plan(b, centre));
}, addLeaves);
