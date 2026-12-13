// Сведения за обект в страничния панел: какво пише за храм и за обект от тематичен слой
// и накъде гледа картата при избора му. Съдържанието е без DOM и без карта (тестове в
// tests/details.test.mjs); fillFacts и fillLinks само го слагат в списъците на панела.
//
//   templeCard(храм, wiki, височина) → { kind, name, address, description, history, source, route, facts, links, data }
//   templeCamera(контур, височина, посока) → { center, zoom, pitch, bearing }
//   poiCard(слой, обект, { underground, fields, stops, at, website }) → { kind, name, address, route, website, facts, links, description, history }
//   poiCamera({ geometry, footprint, at, view, line, route, zoom, bearing }) → { fly } или { fit, options }
//
// Редовете на facts са [етикет, стойност, { wide, figure }]; празна стойност не се показва.
import { boundsOf, fromCenter, metres } from './geom.js';

export const FAITH = { orthodox: 'Православен храм', catholic: 'Католически храм', islam: 'Джамия', jewish: 'Синагога' };
const METHOD = {
  inside: 'точката на обекта е в контура ѝ', address: 'по адреса, на {d} м от точката',
  nearest: 'най-близката, на {d} м от точката', none: 'не е намерена',
};
const fmt = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });
const km = (m) => (m >= 1000 ? `${fmt(m / 1000)} км` : `${Math.round(m)} м`);
const roman = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');
const wide = { wide: true }, figure = { figure: true };

/** Адрес от данните става връзка само ако е http(s), mailto или tel: `javascript:` не минава. */
export const safeUrl = (url) => (typeof url === 'string' && /^(https?:|mailto:|tel:)/i.test(url.trim()) ? url.trim() : '');

/** Пешеходен маршрут до точката в Google Maps. */
export const walkTo = ([lon, lat]) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;

export function templeCard(t, w = {}, height) {
  const b = t.building;
  const facts = [];
  if (w.built) facts.push(['Основан', w.built < 1500 ? `${roman(Math.ceil(w.built / 100))} век` : `${w.built} г.`, figure]);
  if (height != null) facts.push(['Височина, прибл.', `${height} м`, figure]);
  facts.push(['От пл. „Св. Неделя“', fromCenter(t.lon, t.lat), wide]);
  if (w.architects?.length) facts.push([w.architects.length > 1 ? 'Архитекти' : 'Архитект', w.architects.join(', '), wide]);
  if (w.styles?.length) facts.push(['Стил', w.styles.join(', '), wide]);
  if (w.heritage?.length) facts.push(['Статут', w.heritage.join(', '), wide]);

  const data = b ? [
    ['Застроена площ', `${fmt(b.area)} м²`],
    ['Етажи по кадастъра', String(b.floors)],
    ['Кадастрален идентификатор', b.cadnum, wide],
    ['Сградата е намерена', METHOD[t.match.method].replace('{d}', fmt(t.match.distance)), wide],
    ['Wikidata', w.wikidata, wide],
  ] : [['Сграда', 'не е намерена в кадастъра', wide]];

  return {
    kind: FAITH[t.faith], name: t.name, address: t.address, description: t.description,
    history: t.history || '', source: safeUrl(t.url), route: walkTo([t.lon, t.lat]),
    facts, data,
    links: [[w.wikipedia, 'Статия в Уикипедия'], [w.website, 'Официален сайт']]
      .map(([href, text]) => ({ href: safeUrl(href), text })).filter(({ href }) => href),
  };
}

/** Камерата към храм в кадастъра: по-голямата и по-високата сграда се гледа отдалеч. */
export function templeCamera(b, height = 10, bearing = 0, view) {
  const size = Math.max(20, Math.sqrt(b.area), height * 1.2);
  return {
    center: b.centroid,
    zoom: Math.min(view?.maxZoom ?? 18.6, 19.7 - Math.log2(size / 14)),
    pitch: view?.pitch ?? 60,
    bearing: view?.bearing ?? bearing + 25,
  };
}

const POI_FIELDS = ['kind', 'area', 'trees', 'opening_hours', 'price_range', 'seating_capacity', 'district', 'public_transport',
  // слоят „Витоша“
  'status', 'elevation', 'beds', 'length', 'difficulty', 'marking', 'capacity', 'seats'];
const NARROW = new Set(['kind', 'area', 'seating_capacity', 'district', 'elevation', 'beds', 'length', 'difficulty', 'marking', 'capacity', 'seats']);

/** Обект от тематичен слой. stops са спирките на маршрута му (за линия или спирка), at е точката му. */
export function poiCard(l, f, { underground = false, fields = {}, stops = [], at, website } = {}) {
  const p = f.properties;
  const facts = [];
  if (p.line) {
    const length = stops.reduce((s, x, k) => (k ? s + metres(stops[k - 1].geometry.coordinates, x.geometry.coordinates) : 0), 0);
    facts.push(['Спирки', String(stops.length)], ['Дължина по права', km(length)], ['Начало', fromCenter(...at), wide]);
  } else {
    if (p.n) facts.push(['Спирка', `${p.n} от ${p.stops}`]);
    if (underground) facts.push(['Ниво', 'Под улицата']);
    for (const k of POI_FIELDS) facts.push([fields[k], p[k], NARROW.has(k) ? undefined : wide]);
    facts.push(['От пл. „Св. Неделя“', fromCenter(...at), wide]);
  }
  const links = [];
  if (p.phone) links.push({ href: `tel:${p.phone.replace(/[^\d+]/g, '')}`, text: p.phone });
  if (p.email) links.push({ href: `mailto:${p.email}`, text: p.email });
  if (safeUrl(p.osm)) links.push({ href: p.osm, text: 'В OpenStreetMap' });
  return {
    kind: p.line ? (l.id === 'marshruti' ? 'Туристически маршрут' : 'Поклоннически път')
      : underground ? 'Подземен обект' : l.one,
    name: p.line ? p.route_name : p.name,
    address: p.address || '',
    route: walkTo(at),
    website: safeUrl(website || p.website),
    facts, links,
    description: (p.line ? '' : p.description) || '',
    history: p.history || '',
  };
}

/**
 * Камерата към обект от слой. Точка без контур: прелитане до нея (под ъгъла на модела, ако има view).
 * Иначе: побиране на контура или на линията/площта на обекта.
 */
export function poiCamera({ geometry, footprint, at, view, line = false, route = false, zoom, bearing }) {
  if (geometry.type === 'Point' && !footprint) {
    return { fly: { center: at, zoom: Math.max(zoom, route ? 17.5 : 18), pitch: 55, bearing: view?.bearing ?? bearing } };
  }
  return {
    fit: boundsOf(footprint ? footprint.rings : geometry.coordinates),
    options: { padding: 22, pitch: line ? 30 : 55, bearing, maxZoom: footprint ? 18.5 : 17, ...view },
  };
}

/** Изглед, който побира обхвата в свободната част на екрана при зададените посока и наклон. */
export function fitView([[west, south], [east, north]], {
  width, height, padding = {}, margin = 22, bearing = 0, pitch = 0, maxZoom = 22,
}) {
  const radians = Math.PI / 180;
  const mercatorNorth = (lat) => Math.asinh(Math.tan(lat * radians));
  const southY = mercatorNorth(south), northY = mercatorNorth(north);
  const lat = Math.atan(Math.sinh((southY + northY) / 2)) / radians;
  const parallel = 40075016.686 * Math.cos(lat * radians);
  const dx = (east - west) / 360 * parallel;
  const dy = (northY - southY) / (2 * Math.PI) * parallel;
  const c = Math.abs(Math.cos(bearing * radians)), s = Math.abs(Math.sin(bearing * radians));
  const availableWidth = Math.max(1, width - (padding.left ?? 0) - (padding.right ?? 0) - 2 * margin);
  const availableHeight = Math.max(1, height - (padding.top ?? 0) - (padding.bottom ?? 0) - 2 * margin);
  const metresPerPixel = Math.max((dx * c + dy * s) / availableWidth,
    (dx * s + dy * c) * Math.cos(pitch * radians) / availableHeight);
  const zoom = Math.min(maxZoom, Math.log2(parallel / (512 * metresPerPixel)));
  return { center: [(west + east) / 2, lat], zoom, bearing, pitch };
}

/** Слага редовете в <dl>; празните пропуска, а празният списък скрива. */
export function fillFacts(dl, rows) {
  dl.replaceChildren();
  for (const [dt, dd, { wide: isWide, figure: isFigure } = {}] of rows) {
    if (!dd) continue;
    const row = document.createElement('div');
    if (isWide) row.className = 'wide';
    const term = document.createElement('dt'); term.textContent = dt;
    const value = document.createElement('dd'); value.textContent = dd;
    if (isFigure) value.className = 'figure';
    row.append(term, value);
    dl.append(row);
  }
  dl.hidden = !dl.children.length;
}

/** Слага връзките в <ul>; външните се отварят в нов раздел. */
export function fillLinks(ul, links) {
  ul.replaceChildren(...links.filter(({ href }) => safeUrl(href)).map(({ href, text }) => {
    const li = document.createElement('li'); const a = document.createElement('a');
    a.href = safeUrl(href); a.textContent = text;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    li.append(a);
    return li;
  }));
}
