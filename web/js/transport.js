import { once, readJSON } from './data.js';
import { boundsOf, metres } from './geom.js';
import { decodeRealtime } from './gtfs-rt.js';

const DATA = 'data/transport/';
const modes = {
  bus: ['Автобус', '#1d6e65'], trolley: ['Тролей', '#784e9c'],
  tram: ['Трамвай', '#a75328'], metro: ['Метро', '#325fa8'],
};
const keys = Object.keys(modes);
const network = once(() => readJSON(DATA + 'network.json'));
const shapes = Object.fromEntries(keys.map((mode) => [mode, once(() => readJSON(DATA + mode + '.geojson'))]));
const feature = (coordinates, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
const collection = (features = []) => ({ type: 'FeatureCollection', features });
const color = ['match', ['get', 'mode'], ...keys.flatMap((mode) => [mode, modes[mode][1]]), '#42505b'];
const attribution = '<a href="https://urbandata.sofia.bg/dataset/gtfs-static">ЦГМ · GTFS</a>';
const timeLabel = new Intl.DateTimeFormat('bg-BG', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Sofia' });
const byLine = new Intl.Collator('bg', { numeric: true });
const maxAge = 90;
const liveInterval = 1000; // пакетът на ЦГМ се сглобява веднъж в секунда (проверено 08.12.2026)
const glide = 900; // маркерите стигат новото място преди следващото опресняване

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const external = (text, href) => {
  const link = el('a', text);
  link.href = href; link.target = '_blank'; link.rel = 'noopener';
  return link;
};
const latLon = ([lon, lat]) => `${lat},${lon}`;
const walkUrl = (from, to) => 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route='
  + encodeURIComponent(`${latLon(from)};${latLon(to)}`);
const transitUrl = (to) => `https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${latLon(to)}`;
const stopName = (name) => name.replace(/(^|[\s-])([\p{L}]+)/gu, (_, space, word) =>
  space + (word.length <= 2 || ['НДК', 'ЦУМ', 'БАН', 'МБАЛ', 'НБУ', 'БНТ', 'ПЖИ', 'БНБ', 'ВМА'].includes(word)
    ? word : word[0] + word.slice(1).toLocaleLowerCase('bg')));

// Номерата идват ту на латиница, ту на кирилица (12TM, 10ТМ): еднаквите на вид букви са една буква.
const LOOKALIKE = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', X: 'Х', Y: 'У' };
export const lineKey = (text) => text.toLocaleUpperCase('bg').replace(/\s+/g, '').replace(/[ABEKMHOPCTXY]/g, (c) => LOOKALIKE[c]);

/** „Надлез Надежда – Ж.к. Люлин 3“: крайните спирки на линията без повторенията на кръговите курсове. */
export function lineTitle(r) {
  const ends = [...new Set((r.longName || '').split(/\s+-\s+/).map((part) => part.trim()).filter(Boolean))];
  return ends.map((end) => stopName(end).replace(/(^|\s)(Ж\.[Кк]\.|ПЛ\.|УЛ\.|Бул\.|БУЛ\.|Кв\.|КВ\.|НА)(?=\s|$)/gu,
    (_, space, word) => space + word.toLocaleLowerCase('bg'))).join(' – ');
}

/**
 * Линиите по номер или крайна спирка, подредени по вид транспорт и номер.
 * Без заявка: всички линии на включените видове (shown). Със заявка: от всички видове,
 * първо точният номер, после номерата, които започват така, после линиите с такава крайна спирка,
 * накрая линиите през такава спирка (stops от network.json).
 */
export function matchLines(routes, query = '', shown = keys, stops = []) {
  const q = lineKey(query.trim());
  const place = query.trim().toLocaleLowerCase('bg');
  const byPlace = place.length >= 2 && /\p{L}/u.test(place);
  const via = new Set(byPlace ? stops.filter((s) => s.name.toLocaleLowerCase('bg').includes(place)).flatMap((s) => s.lines) : []);
  const rank = (r) => {
    if (!q) return shown.includes(r.mode) ? 0 : -1;
    const name = lineKey(r.name), short = r.mode === 'metro' ? name.replace(/^М/, '') : name;
    if (name === q || short === q) return 0;
    if (name.startsWith(q) || short.startsWith(q)) return 1;
    if (byPlace && [r.longName, ...(r.destinations ?? [])].some((s) => s?.toLocaleLowerCase('bg').includes(place))) return 2;
    return -1;
  };
  return Object.entries(routes).map(([id, r]) => ({ id, ...r, rank: rank(r) }))
    .map((r) => (r.rank < 0 && via.has(r.id) ? { ...r, rank: 3 } : r)).filter((r) => r.rank >= 0)
    .sort((a, b) => a.rank - b.rank || keys.indexOf(a.mode) - keys.indexOf(b.mode) || byLine.compare(a.name, b.name)
      || lineTitle(a).localeCompare(lineTitle(b), 'bg'));
}

export const modeName = (mode) => modes[mode][0];
export const modeColor = (mode) => modes[mode][1];
export const badgeText = (r) => r.mode === 'metro' ? r.name.replace(/^М/, 'M').replace(/^(?=\d)/, 'M') : r.name;

function badges(routes, lines) {
  const box = el('span', '', 'transit-badges');
  for (const id of [...lines].sort((a, b) => keys.indexOf(routes[a].mode) - keys.indexOf(routes[b].mode)
    || byLine.compare(routes[a].name, routes[b].name))) {
    const r = routes[id];
    const badge = el('span', badgeText(r), 'transit-badge');
    badge.style.setProperty('--mode', modes[r.mode][1]);
    badge.title = `${modes[r.mode][0]} ${r.name}`;
    box.append(badge);
  }
  return box;
}

export function nearestStops(stops, access, limit = 3) {
  const groups = [];
  const candidates = stops.map((s) => {
    const at = access.reduce((best, point) => metres(s.at, point) < metres(s.at, best) ? point : best);
    return { ...s, access: at, distance: metres(s.at, at) };
  }).filter((s) => s.distance <= 1500).sort((a, b) => a.distance - b.distance);
  for (const s of candidates) {
    const match = groups.find((g) => (g.group && g.group === s.group) || (g.name === s.name && metres(g.at, s.at) < 150));
    if (match) s.lines.forEach((id) => match.lines.add(id));
    else if (groups.length < limit) groups.push({ ...s, lines: new Set(s.lines) });
  }
  return groups;
}

export async function showNearby(host, access) {
  const content = el('div', '', 'nearby__body');
  host.replaceChildren(content);
  const heading = el('h3', 'С градски транспорт');
  const trip = external('Планирай пътуване', transitUrl(access[0]));
  content.append(heading, trip);
  try {
    const { stops, routes } = await network();
    if (content.parentNode !== host) return;
    const list = el('ul', '', 'nearby__stops');
    for (const stop of nearestStops(stops, access)) {
      const row = el('li');
      const title = el('strong', stopName(stop.name));
      const path = external(`${Math.round(stop.distance / 5) * 5} м · пеша оттук`, walkUrl(stop.at, stop.access));
      path.title = 'Разстояние по права линия. Отвори пешеходен маршрут в OpenStreetMap.';
      row.append(title, badges(routes, stop.lines.keys()), path);
      list.append(row);
    }
    if (list.childElementCount) content.append(el('p', 'Близки спирки · разстояния по права линия'), list);
    else content.append(el('p', 'Няма спирки от пакета на ЦГМ до 1,5 км.'));
  } catch {
    if (content.parentNode === host) content.append(el('p', 'Спирките временно не са достъпни.'));
  }
}

async function realtime(channel, signal) {
  const response = await fetch(`https://gtfs.sofiatraffic.bg/api/v1/${channel}`, {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
  });
  if (!response.ok) throw new Error(`GTFS HTTP ${response.status}`);
  const result = decodeRealtime(await response.arrayBuffer());
  const age = Date.now() / 1000 - result.time;
  return age <= maxAge && age >= -60 ? result : null;
}

function pollRealtime(channel, receive, interval = 25000) {
  let task, timer;
  const pause = () => { clearTimeout(timer); task?.abort(); task = null; };
  async function refresh() {
    if (document.hidden) return;
    const current = new AbortController();
    task = current;
    try {
      const data = await realtime(channel, current.signal);
      if (current === task) receive(data);
    } catch (error) {
      if (current === task) receive(null, error);
    } finally {
      if (current === task) timer = setTimeout(refresh, interval);
    }
  }
  const visibility = () => {
    pause();
    if (document.hidden) receive(null);
    else refresh();
  };
  document.addEventListener('visibilitychange', visibility);
  refresh();
  return () => { pause(); document.removeEventListener('visibilitychange', visibility); };
}

export function createTransport(map, { Popup, status, label, halo, onLine = () => {} }) {
  const active = new Set();
  let selected = ''; // избраната от търсачката линия: само тя е ярка и само нейните спирки се виждат
  let data, live = false, popup, stopPopup, vehiclePopup, stopPositions, stopArrivals;
  let vehicleFeatures = new Map(), vehicleFrame = 0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stopId = 'transit-stops', liveId = 'transit-vehicles';
  const insert = (layer) => map.addLayer(layer, 'temples-points');
  const addPoints = (id, zoom, radius, labelZoom, sourceAttribution) => {
    map.addSource(id, { type: 'geojson', data: collection(), attribution: sourceAttribution });
    insert({ id, type: 'circle', source: id, minzoom: zoom, paint: {
      'circle-color': color, 'circle-radius': radius, 'circle-pitch-alignment': 'viewport',
      'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5,
    } });
    insert({ id: id + '-labels', type: 'symbol', source: id, minzoom: labelZoom, layout: {
      'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 11,
      'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 15,
    }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.7 } });
  };
  const visibility = (id, shown) => {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', shown ? 'visible' : 'none');
  };
  const routeId = (mode) => `transit-${mode}`;
  const sourceData = async () => (data ??= await network());
  function stops() {
    const visible = active.size > 0;
    if (visible && !map.getSource(stopId)) addPoints(stopId, 13.8, 4.7, 16, attribution);
    const source = map.getSource(stopId);
    if (!source) return;
    source.setData(collection(visible ? data.stops.flatMap((s) => {
      if (selected) return s.lines.includes(selected) ? [feature(s.at, { stop: s.id, mode: data.routes[selected].mode, label: stopName(s.name) })] : [];
      const mode = [...keys].reverse().find((key) => active.has(key) && s.lines.some((id) => data.routes[id].mode === key));
      return mode ? [feature(s.at, { stop: s.id, mode, label: stopName(s.name) })] : [];
    }) : []));
    visibility(stopId, visible);
    visibility(stopId + '-labels', visible);
  }
  function hidePopup() {
    const open = !!popup;
    stopArrivals?.();
    stopArrivals = null;
    stopPopup = null;
    vehiclePopup = null;
    const previous = popup;
    popup = null;
    previous?.remove();
    return open;
  }
  // Избраната линия е отгоре и по-дебела, другите линии на същите видове остават бледи за ориентир.
  function highlight() {
    const on = ['==', ['get', 'route'], selected];
    const width = (thin, thick) => selected ? ['case', on, thick, thin] : thin;
    for (const mode of keys) for (const id of [routeId(mode), routeId(mode) + '-approx']) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, 'line-opacity', selected ? ['case', on, 1, 0.12] : 0.85);
      map.setPaintProperty(id, 'line-width', ['interpolate', ['linear'], ['zoom'], 10, width(1.6, 3.2), 15, width(3.8, 7)]);
      map.setLayoutProperty(id, 'line-sort-key', selected ? ['case', on, 1, 0] : 0);
    }
  }
  function clearLine() {
    if (!selected) return;
    selected = '';
    highlight();
    stops();
    onLine(null);
  }
  /** Показва една линия; видът ѝ трябва да е включен. Връща линията и обхвата ѝ за камерата. */
  async function selectLine(id) {
    await sourceData();
    const r = data.routes[id];
    if (!r || !active.has(r.mode)) return null;
    const paths = await shapes[r.mode]();
    const path = paths.features.find((f) => f.properties.route === id);
    const at = data.stops.filter((s) => s.lines.includes(id)).map((s) => s.at);
    hidePopup();
    selected = id;
    highlight();
    stops();
    const route = { id, ...r, title: lineTitle(r), stops: at.length, path: !!path };
    onLine(route);
    return { ...route, bounds: path ? boundsOf(path.geometry.coordinates) : at.length ? boundsOf(at) : null };
  }
  /** Линиите за търсачката (matchLines) с включените в момента видове. */
  async function lines(query) {
    await sourceData();
    return matchLines(data.routes, query, keys.filter((mode) => active.has(mode)), data.stops);
  }
  async function toggleMode(mode, input) {
    const id = routeId(mode);
    if (input.checked && !map.getSource(id)) {
      const [, paths] = await Promise.all([sourceData(), shapes[mode]()]);
      if (!input.checked) return;
      if (!map.getSource(id)) {
        map.addSource(id, { type: 'geojson', data: paths, attribution });
        const paint = { 'line-color': modes[mode][1], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 15, 3.8], 'line-opacity': 0.85 };
        const variants = new Set(paths.features.map((f) => f.properties.approximate));
        for (const approx of variants) map.addLayer({
          id: approx ? id + '-approx' : id, source: id, type: 'line', filter: ['==', ['get', 'approximate'], approx],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: approx ? { ...paint, 'line-dasharray': [2, 2] } : paint,
        }, map.getLayer('context') ? 'context' : 'temple-hit');
      }
    }
    if (input.checked) active.add(mode); else active.delete(mode);
    visibility(id, input.checked);
    visibility(id + '-approx', input.checked);
    if (!input.checked && selected && data.routes[selected].mode === mode) clearLine();
    highlight();
    stops();
    if (!input.checked) hidePopup();
  }
  function updateArrivals() {
    stopArrivals?.();
    stopArrivals = null;
    if (!stopPopup) return;
    const { host, id } = stopPopup;
    host.replaceChildren();
    if (!live) return;
    host.append(el('p', 'Зареждат се прогнози…'));
    stopArrivals = pollRealtime('trip-updates', (result) => {
      host.replaceChildren(el('h4', 'Следващи по прогноза'));
      const now = Date.now() / 1000;
      const rows = result?.arrivals.filter((a) => a.stop === id && a.time >= now - 20 && a.time <= now + 3600 && data.routes[a.route])
        .sort((a, b) => a.time - b.time).slice(0, 5);
      if (!rows?.length) {
        host.append(el('p', result ? 'Няма прогнози за следващия час.' : 'Прогнозите временно не са достъпни.'));
        return;
      }
      const list = el('ul', '', 'transit-arrivals');
      for (const row of rows) {
        const item = el('li');
        const minutes = Math.max(0, Math.ceil((row.time - now) / 60));
        item.append(badges(data.routes, [row.route]), el('span', minutes > 0 ? `${minutes} мин` : 'сега'));
        list.append(item);
      }
      host.append(list);
    });
  }
  function drawVehicles(result) {
    cancelAnimationFrame(vehicleFrame);
    const source = map.getSource(liveId);
    if (!source) return 0;
    const now = Date.now() / 1000;
    const next = new Map();
    for (const v of result?.vehicles ?? []) {
      const r = data.routes[v.route];
      const observedAt = v.time ?? result.time;
      if (!r || now - observedAt > maxAge || observedAt - now > 60) continue;
      const id = v.id || `p:${v.route}:${v.at.join(',')}`;
      const last = next.get(id) ?? vehicleFeatures.get(id);
      const f = feature(v.at, { id, route: v.route, mode: r.mode, label: r.name, number: v.vehicle, observedAt });
      next.set(id, last?.properties.observedAt > observedAt ? last : f);
    }

    const origins = new Map();
    if (!reduceMotion.matches) for (const [id, f] of next) {
      const previous = vehicleFeatures.get(id);
      if (previous?.properties.route !== f.properties.route) continue;
      const from = previous.geometry.coordinates, to = f.geometry.coordinates;
      const distance = metres(from, to);
      if (distance > 2 && distance < 350) origins.set(id, from);
    }
    vehicleFeatures = next;
    if (vehiclePopup && !next.has(vehiclePopup.id)) hidePopup();

    const features = [...next.values()];
    const draw = (ratio) => {
      const frame = ratio === 1 ? features : features.map((f) => {
        const from = origins.get(f.properties.id);
        if (!from) return f;
        const to = f.geometry.coordinates;
        return { ...f, geometry: { type: 'Point', coordinates: from.map((a, i) => a + (to[i] - a) * ratio) } };
      });
      source.setData(collection(frame));
      if (vehiclePopup) {
        const f = frame.find((item) => item.properties.id === vehiclePopup.id);
        if (f) {
          popup.setLngLat(f.geometry.coordinates);
          const gps = `GPS · ${timeLabel.format(f.properties.observedAt * 1000)}`;
          if (vehiclePopup.time.textContent !== gps) vehiclePopup.time.textContent = gps;
        }
      }
    };
    if (!origins.size) draw(1);
    else {
      const begin = performance.now();
      let drawn = begin;
      const step = (time) => {
        const ratio = Math.min(1, (time - begin) / glide);
        if (ratio === 1 || time - drawn >= 48) {
          draw(ratio);
          drawn = time;
        }
        if (ratio < 1) vehicleFrame = requestAnimationFrame(step);
      };
      draw(0);
      vehicleFrame = requestAnimationFrame(step);
    }
    return next.size;
  }
  async function toggleLive(input) {
    if (!input.checked) {
      live = false; stopPositions?.(); stopPositions = null;
      drawVehicles(null);
      visibility(liveId, false); visibility(liveId + '-labels', false);
      status.textContent = ''; status.hidden = true;
      updateArrivals();
      return;
    }
    await sourceData();
    if (!input.checked || stopPositions) return;
    live = true;
    if (!map.getSource(liveId)) addPoints(liveId, 10.5, 6, 14.8,
      '<a href="https://urbandata.sofia.bg/dataset/gtfs-vehicle-positions">ЦГМ · GTFS в реално време</a>');
    visibility(liveId, true); visibility(liveId + '-labels', true);
    status.hidden = false;
    status.textContent = 'Свързване с ЦГМ…';
    stopPositions = pollRealtime('vehicle-positions', (result, error) => {
      const shown = drawVehicles(result);
      const text = result && shown ? `${shown} превозни средства · ${timeLabel.format(result.time * 1000)}`
        : error ? 'Временна грешка при връзка с ЦГМ.' : 'Изчакват се актуални позиции от ЦГМ.';
      if (status.textContent !== text) status.textContent = text;
    }, liveInterval);
    updateArrivals();
  }
  function hitAt(point, allowRoute) {
    const ids = [liveId, liveId + '-labels', stopId, stopId + '-labels',
      ...(allowRoute ? [...active].flatMap((mode) => [routeId(mode), routeId(mode) + '-approx']) : [])]
      .filter((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
    if (!ids.length) return;
    const hits = map.queryRenderedFeatures(point, { layers: ids });
    return ids.map((id) => hits.find((f) => f.layer.id === id)).find(Boolean);
  }
  function show(e, hit) {
    hidePopup();
    const body = el('section', '', 'transit-popup__body');
    const { stop, route, approximate, id, number, observedAt } = hit.properties;
    const isVehicle = hit.layer.id.startsWith(liveId);
    if (stop) {
      const s = data.stops.find((x) => x.id === stop);
      if (!s) return;
      body.append(el('h3', stopName(s.name)), el('p', s.code ? `Спирка ${s.code}` : 'Спирка'), badges(data.routes, s.lines));
      const host = el('div', '', 'transit-predictions');
      body.append(host);
      stopPopup = { id: s.id, host };
      updateArrivals();
    } else {
      const r = data.routes[route];
      body.append(el('h3', `${modes[r.mode][0]} ${r.name}`));
      if (r.longName) body.append(el('p', r.longName));
      if (isVehicle) {
        if (number) body.append(el('p', `Кола ${number}`));
        const time = el('p', `GPS · ${timeLabel.format(observedAt * 1000)}`);
        body.append(time);
        vehiclePopup = { id, time };
      }
      if (approximate) body.append(el('p', 'Приблизително трасе между спирките'));
    }
    const p = new Popup({ className: 'transit-popup', maxWidth: '290px', offset: 10, closeOnClick: false });
    popup = p;
    p.setLngLat(stop || isVehicle ? hit.geometry.coordinates : e.lngLat).setDOMContent(body).addTo(map);
    p.on('close', () => { if (p === popup) { popup = null; hidePopup(); } });
  }
  return { toggleMode, toggleLive, hitAt, show, hidePopup, lines, selectLine, clearLine, selected: () => selected };
}
