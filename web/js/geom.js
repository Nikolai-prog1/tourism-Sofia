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
