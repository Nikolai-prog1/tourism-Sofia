// Възпроизвеждане със закъснение по трасето на самия курс.
// Положението по трасето s(t) е линейното между GPS записите, усреднено в прозорец от 5 с:
// непрекъсната скорост, без връщане назад, без спиране между записите.
const LON0 = 23.32, LAT0 = 42.69, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110574;
export const toXY = ([lon, lat]) => [(lon - LON0) * KX, (lat - LAT0) * KY];

export function makeTrack(coords) {
  const p = coords.map(toXY), cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, cum, length: cum.at(-1) };
}
export function pointAt(track, s) {
  const { p, cum } = track;
  s = Math.max(0, Math.min(track.length, s));
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
  const L = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / L;
  return [p[lo][0] + (p[hi][0] - p[lo][0]) * t, p[lo][1] + (p[hi][1] - p[lo][1]) * t];
}
export function project(track, q, from = -Infinity, to = Infinity) {
  const { p, cum } = track;
  let best = null, gap = Infinity;
  for (let i = 1; i < p.length; i++) {
    if (cum[i] < from) continue;
    if (cum[i - 1] > to) break;
    const ax = p[i - 1][0], ay = p[i - 1][1], dx = p[i][0] - ax, dy = p[i][1] - ay;
    const L2 = dx * dx + dy * dy; if (!L2) continue;
    let t = ((q[0] - ax) * dx + (q[1] - ay) * dy) / L2; t = Math.max(0, Math.min(1, t));
    const s = cum[i - 1] + t * (cum[i] - cum[i - 1]);
    if (s < from || s > to) continue;
    const g = Math.hypot(q[0] - ax - t * dx, q[1] - ay - t * dy);
    if (g < gap) { gap = g; best = s; }
  }
  return best == null ? null : { s: best, gap };
}

const WINDOW = 5;           // с, ширина на усредняването (интервалът между записите)
export const DELAY = 11;    // с, колко назад във времето се показва (замерено с margin.mjs)
// Интеграл на начупената линия през записите; преди първия и след последния — задържане.
function integral(samples, tau, key) {
  const n = samples.length;
  if (tau <= samples[0].t) return (tau - samples[0].t) * samples[0][key];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const a = samples[i - 1], b = samples[i];
    if (tau <= b.t) {
      const u = (tau - a.t) / (b.t - a.t), sTau = a[key] + (b[key] - a[key]) * u;
      return acc + (tau - a.t) * (a[key] + sTau) / 2;
    }
    acc += (b.t - a.t) * (a[key] + b[key]) / 2;
  }
  return acc + (tau - samples[n - 1].t) * samples[n - 1][key];
}
export function along(samples, t, key = 's') {
  return (integral(samples, t + WINDOW / 2, key) - integral(samples, t - WINDOW / 2, key)) / WINDOW;
}

export const toGeo = ([x, y]) => [LON0 + x / KX, LAT0 + y / KY];

// Кодираните линии са в ред ширина, дължина с точност 1e-6.
export function decodeLine(line) {
  let i = 0, lat = 0, lon = 0;
  function delta() {
    let n = 0, shift = 0, b;
    do {
      b = line.charCodeAt(i++) - 63;
      n |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32);
    return (n >>> 1) ^ -(n & 1);
  }
  const points = [];
  while (i < line.length) {
    lat += delta();
    lon += delta();
    points.push([lon / 1e6, lat / 1e6]);
  }
  return points;
}

export function routeTracks(files) {
  const lines = Object.assign(Object.create(null), ...files.map(f => f.shapes));
  const cache = new Map();
  return id => {
    if (!lines[id]) return null;
    if (!cache.has(id)) cache.set(id, makeTrack(decodeLine(lines[id])));
    return cache.get(id);
  };
}

export function serverClock() {
  const offsets = [];
  let offset, target, last;
  return (now, header) => {
    if (header) {
      offsets.push(header - now);
      if (offsets.length > 60) offsets.shift();
      target = Math.max(...offsets);
    }
    if (target == null) return now;
    const step = Math.max(0, now - (last ?? now)) * 0.05;
    last = Math.max(last ?? now, now);
    if (offset == null || Math.abs(target - offset) > 2) offset = target;
    else offset += Math.max(-step, Math.min(step, target - offset));
    return now + offset;
  };
}

const smooth = u => u * u * (3 - 2 * u);
function coordinate(state, t, key) {
  const correction = state.correction;
  const u = correction && t - correction.t;
  return along(state.samples, t, key) + (u >= 0 && u < 1 ? correction[key] * (1 - smooth(u)) : 0);
}

// Върху трасе s е изминатият път. При неизвестен курс двойката (s,y) е GPS в метри.
export function receive(state, record, tracks, now) {
  const { trip, t, at, speed } = record;
  const last = state?.samples.at(-1);
  if (last && t <= last.t) return state;
  const track = tracks(trip.split('-')[1]);
  const q = toXY(at);
  if (state && state.trip === trip && track === state.track) {
    const dt = t - last.t;
    const hit = track && project(track, q, last.s - 30, last.s + 35 * dt + 60);
    if (track ? hit && hit.gap <= 40 : Math.hypot(q[0] - last.s, q[1] - last.y) <= 35 * dt + 40) {
      const shown = now - DELAY;
      const late = shown + WINDOW / 2 > last.t;
      const before = late && [coordinate(state, shown, 's'), coordinate(state, shown, 'y')];
      const s = track ? Math.max(last.s, hit.s) : q[0];
      state.samples.push({ t, s, y: q[1] });
      if (state.samples.length > 8) state.samples.shift();
      if (late) state.correction = { t: shown, s: before[0] - along(state.samples, shown),
        y: before[1] - along(state.samples, shown, 'y') };
      return state;
    }
  }
  const hit = track && project(track, q);
  const s = hit?.s ?? q[0];
  const v = hit ? Math.min(25, Math.max(0, speed || 0) / 3.6) : 0;
  const samples = [3, 2, 1, 0].map(k => ({ t: t - 5 * k, s: hit ? Math.max(0, s - v * 5 * k) : s, y: q[1] }));
  return { trip, track: hit ? track : null, samples, start: t, bearing: record.bearing ?? state?.bearing ?? 0,
    previous: state };
}

export function displayed(state, now) {
  const t = now - DELAY;
  if (state.previous && t < state.start) return displayed(state.previous, now);
  const { track, samples } = state;
  const s = coordinate(state, t, 's');
  let at, bearing;
  if (track) {
    at = pointAt(track, s);
    const a = pointAt(track, s - 2.6), b = pointAt(track, s + 3.3);
    bearing = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;
  } else {
    at = [s, coordinate(state, t, 'y')];
    const dx = along(samples, t + 1) - along(samples, t - 1);
    const dy = along(samples, t + 1, 'y') - along(samples, t - 1, 'y');
    if (Math.hypot(dx, dy) > 1) state.bearing = Math.atan2(dx, dy) * 180 / Math.PI;
    bearing = state.bearing;
  }
  if (state.previous && t < state.start + 1.5) {
    const u = smooth((t - state.start) / 1.5);
    // Не прокарваме права през сградите при смяна на курс или голяма GPS поправка.
    const opacity = Math.max(0, (Math.abs(u - 0.5) - 0.05) / 0.45);
    if (u < 0.5) return { ...displayed(state.previous, now), opacity };
    return { at, bearing, s, track, trip: state.trip, opacity };
  }
  state.previous = null;
  return { at, bearing, s, track, trip: state.trip };
}
