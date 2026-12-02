// Обща геометрия: проекция lon/lat → метри и четене на CSS токени.

const R = 6378137;
const D2R = Math.PI / 180;

/** Web Mercator в метри (точна за ъгли; мащабът се коригира с cos(lat) на началото). */
export function makeProjector(originLon, originLat) {
  const k = Math.cos(originLat * D2R); // мащаб на Меркатор в точката → реални метри
  const ox = R * originLon * D2R;
  const oy = R * Math.log(Math.tan(Math.PI / 4 + (originLat * D2R) / 2));
  return ([lon, lat]) => [
    (R * lon * D2R - ox) * k,
    (R * Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2)) - oy) * k,
  ];
}

export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const CENTER = [23.3215, 42.6965]; // пл. „Св. Неделя“
const fmtKm = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });

/** Разстояние в метри между две точки lon/lat (равноъгълно приближение, достатъчно за града). */
export function metres(a, b) {
  const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110574);
}

/** „2,1 км, ~34 мин пеша“ от пл. „Св. Неделя“; над 8 км без пешеходното време. */
export function fromCenter(lon, lat) {
  const m = metres([lon, lat], CENTER);
  if (m < 150) return 'в самия център';
  if (m > 8000) return `${fmtKm(m / 1000)} км по права линия`;
  const walk = Math.max(1, Math.round((m * 1.3) / 80)); // ~1,3 пъти по-дълго от права линия, 80 м/мин
  return `${fmtKm(m / 1000)} км, ~${walk} мин пеша`;
}
