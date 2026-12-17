// Разстояние по трасето в метри. Всяка посока и всеки вариант на курса
// остават отделни, включително когато минават през едно и също кръстовище.
import { metres } from './geom.js?v=6785295';

const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const turn = (a, b) => (b - a + 540) % 360 - 180;
const heading = (a, b) => (360 + Math.atan2((b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180),
  b[1] - a[1]) * 180 / Math.PI) % 360;

function measuredDirection(vehicle, raw, moved) {
  if (Number.isFinite(vehicle.bearing)) return vehicle.bearing;
  if (moved >= 3 && moved < 350) return heading(raw, vehicle.at);
}

export function travelBearing(vehicle, previous) {
  const prior = previous?.properties.route === vehicle.route ? previous : null;
  const raw = prior?.geometry.coordinates;
  return measuredDirection(vehicle, raw, raw && metres(raw, vehicle.at)) ?? prior?.properties.bearing ?? 0;
}

export function routeTracks(collections) {
  const routes = new Map();
  for (const { features } of collections) for (const { properties, geometry } of features) {
    if (properties.approximate) continue;
    const paths = routes.get(properties.route) ?? [];
    for (const line of geometry.coordinates) {
      const path = [];
      let distance = 0;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], length = metres(a, b);
        if (!length) continue;
        path.push({ a, b, length, distance, bearing: heading(a, b) });
        distance += length;
      }
      if (path.length) paths.push(path);
    }
    routes.set(properties.route, paths);
  }
  return routes;
}

function along(path, distance) {
  let lo = 0, hi = path.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (path[mid].distance <= distance) lo = mid;
    else hi = mid - 1;
  }
  const { a, b, length, distance: start } = path[lo];
  return between(a, b, Math.max(0, Math.min(1, (distance - start) / length)));
}

function onTrack(path, distance, reverse) {
  // Посоката на каросерията се променя постепенно около чупката.
  const bearing = heading(along(path, distance - 5), along(path, distance + 5));
  return { path, distance, at: along(path, distance), bearing: (bearing + (reverse ? 180 : 0)) % 360 };
}

function match(paths, at, direction, last) {
  const east = 111320 * Math.cos(at[1] * Math.PI / 180);
  let best, score = Infinity;
  for (const path of paths) for (const s of path) {
    const x = (at[0] - s.a[0]) * east, y = (at[1] - s.a[1]) * 110574;
    const dx = (s.b[0] - s.a[0]) * east, dy = (s.b[1] - s.a[1]) * 110574;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)));
    const gap = Math.hypot(x - t * dx, y - t * dy);
    if (gap > 30 || gap >= score) continue;
    const distance = s.distance + t * s.length;
    const same = path === last?.path;
    const angle = direction == null ? 0 : Math.abs(turn(direction, s.bearing));
    const cost = gap + 24 * Math.max(0, -Math.cos(angle * Math.PI / 180))
      + (last?.path && !same ? 4 : 0)
      + (same && Math.abs(last.distance - distance) > 350 ? 20 : 0);
    if (cost < score) {
      score = cost;
      best = { path, distance, reverse: angle > 100 };
    }
  }
  return best && onTrack(best.path, best.distance, best.reverse);
}

export function vehiclePosition(motion, now) {
  const { from, to, start, duration, entry } = motion;
  if (!duration || now >= start + duration) return to;
  const t = Math.max(0, (now - start) / duration);
  if (entry) {
    const position = onTrack(to.path, mix(entry.distance, to.distance, t), to.distance < entry.distance);
    // При смяна на варианта отместването към новия коловоз се стопява
    // заедно с движението по него, без скок в първия кадър.
    if (entry !== from) {
      position.at = position.at.map((x, i) => x + (from.at[i] - entry.at[i]) * (1 - t));
    }
    return position;
  }
  return { at: between(from.at, to.at, t), bearing: (from.bearing + turn(from.bearing, to.bearing) * t + 360) % 360 };
}

export function updateMotion(v, paths, previous, now, reduced) {
  const last = previous?.route === v.route ? previous : null;
  // Пакетът идва всяка секунда, но един и същ GPS запис се повтаря
  // в няколко пакета. Не прекъсваме движението към него.
  if (last && last.time >= v.time) return last;
  const moved = last ? metres(last.raw, v.at) : Infinity;
  const direction = measuredDirection(v, last?.raw, moved);
  let to = last && moved < 2.5 ? last.to
    : match(paths, v.at, direction, last?.to) ?? { at: v.at, bearing: direction ?? last?.to.bearing ?? 0 };
  if (last && metres(last.to.at, to.at) < 2.5) to = last.to;
  const from = last && vehiclePosition(last, now);
  const entry = from && to.path && (from.path === to.path ? from : match([to.path], from.at, direction, to));
  const distance = from && Math.max(metres(from.at, to.at), entry ? Math.abs(to.distance - entry.distance) : 0);
  const duration = !reduced && distance > 0 && distance < 350 && moved < 350
    ? Math.min(6000, (v.time - last.time) * 1000) : 0;
  return { route: v.route, time: v.time, raw: to === last?.to ? last.raw : v.at, from, to, entry, start: now, duration };
}
