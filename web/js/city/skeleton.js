// Скатовете на покрив над произволен контур (straight skeleton).
//
//   skeleton(ring, speeds, limit) → { faces, tops, height } или null, ако не излиза верен покрив
//
// Всяка стреха се прибира навътре с еднаква скорост и мястото, където две стрехи се срещнат, е
// ръб, улама или било. Стена със скорост 0 стои на място: от нея няма скат, а калкан или фронтон.
//
//   ring    контур обратно на часовника [[x, y], …], без повторена крайна точка
//   speeds  за стена i (от точка i до i + 1): 1 = скат, 0 = калкан
//   limit   докъде се качва скатът; над него остава плоска площадка (tops)
//   faces   за всяка стена многоъгълник [[x, y, t], …], t е разстоянието до стрехата. Обикаля обратно
//           на часовника, гледан отгоре (калканът: гледан отвън). Празен, ако стената няма лице.
//
// Чиста сметка, без three и DOM: върви в нишката на града (worker.js) и в тестовете. Дали резултатът
// е верен, се проверява накрая с площта: скатовете и площадките трябва точно да покрият контура.

const EPS = 1e-7;
const SNAP = 0.02; // м: по-близки възли от това са един връх
const AREA_ERROR = 0.01;

export function area(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return sum / 2;
}

export function skeleton(ring, speeds, limit = Infinity) {
  const n = ring.length;
  if (n < 3) return null;
  const dirs = ring.map(([x, y], i) => {
    const [u, v] = ring[(i + 1) % n];
    const length = Math.hypot(u - x, v - y);
    return length > EPS ? [(u - x) / length, (v - y) / length] : null;
  });
  if (dirs.includes(null)) return null;

  const nodes = ring.map(([x, y]) => [x, y, 0]);
  const arcs = Array.from({ length: n }, () => []); // за всяка стена: ръбовете на нейния скат
  const tops = [];

  function node(x, y, t) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const q = nodes[i];
      if (Math.abs(q[0] - x) < SNAP && Math.abs(q[1] - y) < SNAP && Math.abs(q[2] - t) < SNAP) return i;
    }
    return nodes.push([x, y, t]) - 1;
  }
  function arc(a, b, left, right) {
    if (a === b || left === right) return;
    arcs[left].push([a, b]);
    if (right >= 0) arcs[right].push([a, b]);
  }

  /** Скоростта на върха между стените a и b: остава и върху двете. */
  function velocity(a, b) {
    const [ax, ay] = dirs[a], [bx, by] = dirs[b];
    const sa = speeds[a], sb = speeds[b];
    if (sa === sb) {
      if (!sa) return [0, 0];
      const k = 1 + ax * bx + ay * by;
      return k < 1e-9 ? null : [-(ay + by) / k, (ax + bx) / k];
    }
    const cross = ax * by - ay * bx;
    if (Math.abs(cross) < 1e-6) return null;
    // Нормалите навътре са (-dy, dx); решението на n_a·v = s_a, n_b·v = s_b.
    return [(sa * bx - sb * ax) / cross, (sa * by - sb * ay) / cross];
  }

  /** Свитият до линия контур: всяка част от билото е между стената напред и стената назад. */
  function collapse(loop, t) {
    let far = 0, best = -1;
    for (let i = 1; i < loop.length; i++) {
      const d = Math.hypot(loop[i].x - loop[0].x, loop[i].y - loop[0].y);
      if (d > best) { best = d; far = i; }
    }
    const at = loop.map((v) => node(v.x, v.y, t));
    loop.forEach((v, i) => arc(v.node, at[i], loop[(i || loop.length) - 1].e, v.e));
    if (best < EPS) return;
    const ux = (loop[far].x - loop[0].x) / best, uy = (loop[far].y - loop[0].y) / best;
    const s = loop.map((v) => (v.x - loop[0].x) * ux + (v.y - loop[0].y) * uy);
    const order = [...s.keys()].sort((i, j) => s[i] - s[j]);
    for (let k = 0; k + 1 < order.length; k++) {
      const from = order[k], to = order[k + 1];
      if (at[from] === at[to]) continue;
      const mid = (s[from] + s[to]) / 2;
      let forward = -1, backward = -1;
      for (let i = 0; i < loop.length; i++) {
        const a = s[i], b = s[(i + 1) % loop.length];
        if (a < mid && b > mid) forward = loop[i].e;
        else if (b < mid && a > mid) backward = loop[i].e;
      }
      if (forward >= 0 && backward >= 0) arc(at[from], at[to], forward, backward);
    }
  }

  const work = [{ t: 0, loop: ring.map(([x, y], i) => ({ x, y, e: i, node: i })) }];
  let steps = 12 * n + 40;
  while (work.length) {
    const { loop, t } = work.pop();
    if (--steps < 0) return null;
    const m = loop.length;
    if (m < 2) continue;
    let twice = 0, perimeter = 0;
    for (let i = 0; i < m; i++) {
      const a = loop[i], b = loop[(i + 1) % m];
      twice += (a.x - loop[0].x) * (b.y - loop[0].y) - (b.x - loop[0].x) * (a.y - loop[0].y);
      perimeter += Math.hypot(b.x - a.x, b.y - a.y);
    }
    if (m === 2 || Math.abs(twice) < 1e-5 * perimeter + 1e-9) {
      collapse(loop, t);
      continue;
    }

    const speed = loop.map((v, i) => velocity(loop[(i || m) - 1].e, v.e));
    if (speed.some((v, i) => !v && Math.hypot(loop[(i + 1) % m].x - loop[(i || m) - 1].x,
      loop[(i + 1) % m].y - loop[(i || m) - 1].y) > perimeter)) return null;
    const vel = speed.map((v) => v ?? [0, 0]);

    // Кое се случва първо: стена се свива до точка или вдлъбнат ъгъл стига срещуположна стена.
    let next = Infinity, edge = -1, corner = -1, target = -1;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const [dx, dy] = dirs[loop[i].e];
      const length = (loop[j].x - loop[i].x) * dx + (loop[j].y - loop[i].y) * dy;
      const growth = (vel[j][0] - vel[i][0]) * dx + (vel[j][1] - vel[i][1]) * dy;
      if (length < EPS && growth <= 1e-9) { next = 0; edge = i; corner = -1; break; }
      if (growth >= -1e-9) continue;
      const when = Math.max(0, -length / growth);
      if (when < next - 1e-10) { next = when; edge = i; corner = -1; }
    }
    if (next > 0) for (let i = 0; i < m; i++) {
      const [ax, ay] = dirs[loop[(i || m) - 1].e], [bx, by] = dirs[loop[i].e];
      if (ax * by - ay * bx > -1e-6) continue; // само вдлъбнатите ъгли
      for (let k = 0; k < m; k++) {
        if (k === i || (k + 1) % m === i) continue;
        const a = loop[k], b = loop[(k + 1) % m], va = vel[k], vb = vel[(k + 1) % m];
        const [dx, dy] = dirs[a.e];
        const gap = -(loop[i].x - a.x) * dy + (loop[i].y - a.y) * dx;
        const closing = speeds[a.e] - (-vel[i][0] * dy + vel[i][1] * dx);
        if (gap < -1e-6 || closing < 1e-9) continue;
        const when = Math.max(0, gap / closing);
        if (when >= next - 1e-10) continue;
        const px = loop[i].x + vel[i][0] * when, py = loop[i].y + vel[i][1] * when;
        const from = (a.x + va[0] * when - px) * dx + (a.y + va[1] * when - py) * dy;
        const to = (b.x + vb[0] * when - px) * dx + (b.y + vb[1] * when - py) * dy;
        if (from > 1e-6 || to < -1e-6) continue;
        next = when; edge = -1; corner = i; target = k;
      }
    }
    if (next === Infinity && limit === Infinity) return null;
    if (t + next >= limit) {
      const rest = Math.max(0, limit - t);
      const at = loop.map((v, i) => node(v.x + vel[i][0] * rest, v.y + vel[i][1] * rest, limit));
      loop.forEach((v, i) => {
        arc(v.node, at[i], loop[(i || m) - 1].e, v.e);
        arc(at[i], at[(i + 1) % m], v.e, -1);
      });
      const top = at.filter((id, i) => id !== at[(i || m) - 1]).map((id) => nodes[id].slice(0, 2));
      if (top.length > 2) tops.push(top);
      continue;
    }

    const time = t + next;
    loop.forEach((v, i) => { v.x += vel[i][0] * next; v.y += vel[i][1] * next; });
    const prev = (i) => loop[(i || m) - 1];
    if (edge >= 0) {
      const a = loop[edge], b = loop[(edge + 1) % m];
      const id = node(a.x, a.y, time);
      arc(a.node, id, prev(edge).e, a.e);
      arc(b.node, id, a.e, b.e);
      b.node = id;
      loop.splice(edge, 1);
      work.push({ loop, t: time });
    } else {
      const v = loop[corner];
      const id = node(v.x, v.y, time);
      arc(v.node, id, prev(corner).e, v.e);
      const first = [{ x: v.x, y: v.y, e: v.e, node: id }], second = [{ x: v.x, y: v.y, e: loop[target].e, node: id }];
      for (let i = (corner + 1) % m; ; i = (i + 1) % m) { first.push(loop[i]); if (i === target) break; }
      for (let i = (target + 1) % m; i !== corner; i = (i + 1) % m) second.push(loop[i]);
      work.push({ loop: first, t: time }, { loop: second, t: time });
    }
  }

  // Ръбовете на всеки скат се нареждат от края на стената обратно до началото ѝ.
  const faces = [];
  let covered = 0, height = 0;
  for (let i = 0; i < n; i++) {
    const end = i, start = (i + 1) % n;
    const links = new Map();
    for (const [a, b] of arcs[i]) {
      if (!links.has(a)) links.set(a, []);
      if (!links.has(b)) links.set(b, []);
      links.get(a).push(b);
      links.get(b).push(a);
    }
    const face = [nodes[i], nodes[start]];
    let at = start, from = -1;
    for (let guard = arcs[i].length + 1; at !== end; guard--) {
      const to = guard > 0 && links.get(at)?.find((id) => id !== from);
      if (to === undefined || to === false) return null;
      from = at;
      at = to;
      if (at !== end) face.push(nodes[at]);
      height = Math.max(height, nodes[at][2]);
    }
    const flat = area(face);
    if (speeds[i]) {
      if (flat < -1e-3) return null;
      covered += flat;
    }
    faces.push(face.length > 2 ? face : []);
  }
  for (const top of tops) covered += area(top);
  // Възел извън контура е признак за грешка, която площта може да не хване.
  const xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y);
  const inside = (v, all) => v > Math.min(...all) - 0.1 && v < Math.max(...all) + 0.1;
  if (!nodes.every(([x, y]) => inside(x, xs) && inside(y, ys))) return null;
  const whole = area(ring);
  if (!(whole > 0) || !(Math.abs(covered - whole) <= AREA_ERROR * whole + 0.05)) return null;
  return { faces, tops, height };
}
