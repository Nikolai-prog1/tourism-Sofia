// Обща геометрия: проекция lon/lat → метри и четене на CSS токени.

/** Една и съща проекция и мерна единица за базовата карта и three.js сцената. */
import { locale, tr } from './i18n.js?v=6785295';

export function makeProjector(originLon, originLat) {
  const mercator = window.maplibregl.MercatorCoordinate;
  const origin = mercator.fromLngLat([originLon, originLat]);
  const unit = origin.meterInMercatorCoordinateUnits();
  return ([lon, lat]) => {
    const point = mercator.fromLngLat([lon, lat]);
    return [(point.x - origin.x) / unit, (origin.y - point.y) / unit];
  };
}

export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const CENTER = [23.3215, 42.6965]; // пл. „Св. Неделя“
const fmtKm = (n) => Number(n).toLocaleString(locale, { maximumFractionDigits: 1 });

/** Разстояние в метри между две точки lon/lat (равноъгълно приближение, достатъчно за града). */
export function metres(a, b) {
  const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110574);
}

/** Обхватът [[запад, юг], [изток, север]] на координати с всякаква вложеност (точка, линия, пръстени). */
export function boundsOf(coordinates) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (c) => {
    if (typeof c[0] !== 'number') return c.forEach(walk);
    b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]);
  };
  walk(coordinates);
  return [[b[0], b[1]], [b[2], b[3]]];
}

export function insideRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** „2,1 км, ~34 мин пеша“ от пл. „Св. Неделя“; над 8 км без пешеходното време. */
export function fromCenter(lon, lat) {
  const m = metres([lon, lat], CENTER);
  if (m < 150) return tr('в самия център');
  if (m > 8000) return tr('{n} км по права линия', { n: fmtKm(m / 1000) });
  const walk = Math.max(1, Math.round((m * 1.3) / 80)); // ~1,3 пъти по-дълго от права линия, 80 м/мин
  return tr('{n} км, ~{walk} мин пеша', { n: fmtKm(m / 1000), walk });
}
