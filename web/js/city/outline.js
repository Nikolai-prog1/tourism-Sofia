// Контурът на покрива. Кадастралният контур има чупки по половин метър, които истинският покрив
// прескача със стрехата си; оставени, всяка от тях би дала свой накриво скат.
//
//   outline(ring, party)  → { ring, party } без дребните чупки, с изправени по оста стени, или null
//   grow(ring, amounts)   → контурът с всяка стена, изместена навън с amounts[i] метра, или null
//   axisAngle(ring)       → главната ос в радиани, (-π/4, π/4]
//
// ring е обратно на часовника, без повторена крайна точка; party[i] е вярно, ако стена i е калкан.
import { area } from './skeleton.js';

const JOG = 1.3;       // м: по-къса чупка се изглажда
const DEVIATION = 0.3; // м: толкова може да се отмести стената при сливане и изправяне
const PARALLEL = 0.94; // косинус на ъгъла, под който две стени са успоредни

/** Посоката на стените, претеглена по дължина; ъглите се сравняват по модул 90°. */
export function axisAngle(ring) {
  let x = 0, y = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
    const length = Math.hypot(bx - ax, by - ay), angle = 4 * Math.atan2(by - ay, bx - ax);
    x += length * Math.cos(angle);
    y += length * Math.sin(angle);
  }
  return Math.atan2(y, x) / 4;
}

/** Върховете, в които се пресичат съседните прави; null, ако някоя стена се обръща или изчезва. */
function corners(lines, minimum = 0.05) {
  const n = lines.length;
  if (n < 3) return null;
  const points = [];
  for (let i = 0; i < n; i++) {
    const a = lines[(i || n) - 1], b = lines[i];
    const cross = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(cross) < 0.04) return null;
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / cross;
    points.push([a.x + a.dx * t, a.y + a.dy * t]);
  }
  for (let i = 0; i < n; i++) {
    const [ax, ay] = points[i], [bx, by] = points[(i + 1) % n], line = lines[i];
    const length = (bx - ax) * line.dx + (by - ay) * line.dy;
    if (length < minimum) return null;
    line.next = length;
  }
  return points;
}

function lineOf([ax, ay], [bx, by], party) {
  const length = Math.hypot(bx - ax, by - ay);
  return { x: (ax + bx) / 2, y: (ay + by) / 2, dx: (bx - ax) / length, dy: (by - ay) / length, length, party: party ? length : 0 };
}

/** Точките, които не личат: по-близо от DEVIATION до отсечката между съседите си. */
function thin(ring, party) {
  let points = ring.map((p, i) => ({ p, party: party[i] }));
  for (let changed = true; changed && points.length > 4;) {
    changed = false;
    for (let i = 0; i < points.length && points.length > 4; i++) {
      const a = points[(i || points.length) - 1], b = points[i], c = points[(i + 1) % points.length];
      const ux = c.p[0] - a.p[0], uy = c.p[1] - a.p[1], length = Math.hypot(ux, uy);
      const before = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), after = Math.hypot(c.p[0] - b.p[0], c.p[1] - b.p[1]);
      const off = length ? Math.abs((b.p[0] - a.p[0]) * uy - (b.p[1] - a.p[1]) * ux) / length : before;
      const ahead = (b.p[0] - a.p[0]) * (c.p[0] - b.p[0]) + (b.p[1] - a.p[1]) * (c.p[1] - b.p[1]);
      if (before > 0.05 && after > 0.05 && (off > DEVIATION * 0.6 || ahead < 0.9 * before * after)) continue;
      // Свободният участък и калканът на една права остават един скат, според по-дългия.
      a.party = before >= after ? a.party : b.party;
      points.splice(i, 1);
      changed = true;
      i--;
    }
  }
  return points;
}

function joined(a, b) {
  const [long, short] = a.length >= b.length ? [a, b] : [b, a];
  return { ...long, length: a.length + b.length, party: a.party + b.party, kept: long.kept && short.kept };
}

export function outline(ring, party) {
  const points = thin(ring, party);
  if (points.length < 3) return null;
  let lines = points.map((point, i) => lineOf(point.p, points[(i + 1) % points.length].p, point.party));
  const whole = area(ring);
  const slack = Math.max(0.06 * whole, 3);

  for (let guard = 3 * lines.length; guard > 0; guard--) {
    let short = -1;
    lines.forEach((line, i) => {
      if (!line.kept && line.length < JOG && (short < 0 || line.length < lines[short].length)) short = i;
    });
    if (short < 0) break;
    const n = lines.length, before = lines[(short || n) - 1], after = lines[(short + 1) % n];
    const along = before.dx * after.dx + before.dy * after.dy;
    let next;
    if (along > PARALLEL) next = lines.map((l) => (l === before ? joined(before, after) : l)).filter((l) => l !== lines[short] && l !== after);
    else if (along < -PARALLEL) {
      const drop = before.length < after.length ? before : after;
      next = lines.filter((l) => l !== lines[short] && l !== drop);
    } else next = lines.filter((l) => l !== lines[short]);
    next = next.map((l) => ({ ...l }));
    const shape = corners(next);
    if (shape && Math.abs(area(shape) - whole) < slack) {
      for (const line of next) line.length = line.next;
      lines = next;
    } else lines[short].kept = true;
  }

  // Изправяне: стените близо до оста на сградата стават точно успоредни или перпендикулярни и билото е хоризонтално.
  const axis = axisAngle(ring);
  const straight = lines.map((line) => {
    const angle = Math.atan2(line.dy, line.dx);
    const square = axis + Math.round((angle - axis) / (Math.PI / 2)) * (Math.PI / 2);
    const off = Math.atan2(Math.sin(angle - square), Math.cos(angle - square));
    return Math.abs(off) < 0.12 && Math.abs(Math.sin(off)) * line.length / 2 < DEVIATION
      ? { ...line, dx: Math.cos(square), dy: Math.sin(square) } : { ...line };
  });
  let shape = corners(straight);
  if (shape) lines = straight;
  else shape = corners(lines);
  if (!shape || Math.abs(area(shape) - whole) > slack) return null;

  const blind = lines.map((line) => line.party > 0.55 * line.length);
  // Скат до калкан почти на една права няма общ връх: и двете стават според по-дългата.
  for (let i = 0; i < lines.length; i++) {
    const j = (i + 1) % lines.length;
    if (blind[i] !== blind[j] && lines[i].dx * lines[j].dx + lines[i].dy * lines[j].dy > PARALLEL) {
      if (lines[i].next >= lines[j].next) blind[j] = blind[i];
      else blind[i] = blind[j];
    }
  }
  return { ring: shape, party: blind };
}

export function grow(ring, amounts) {
  const lines = ring.map((p, i) => {
    const line = lineOf(p, ring[(i + 1) % ring.length], false);
    line.x += line.dy * amounts[i];
    line.y -= line.dx * amounts[i];
    return line;
  });
  const grown = corners(lines, 0.01);
  // Почти успоредни съседни стени се пресичат далеч: такъв ъгъл би изстрелял стрехата извън сградата.
  const most = 3 * Math.max(...amounts.map(Math.abs)) + 0.3;
  return grown?.every(([x, y], i) => Math.hypot(x - ring[i][0], y - ring[i][1]) < most) ? grown : null;
}
