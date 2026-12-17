import { lang, latin, locale, tr } from './i18n.js?v=6785295';
import { once, readJSON } from './data.js?v=6785295';
import { metres } from './geom.js?v=6785295';
import { decodeRealtime } from './gtfs-rt.js?v=6785295';
import { routeTracks, updateMotion, vehiclePosition } from './vehicle-motion.js?v=6785295';
import { lineLabel, modes, vehicleMarkers } from './vehicle-markers.js?v=6785295';
export { travelBearing } from './vehicle-motion.js?v=6785295';

const DATA = 'data/transport/';
const keys = Object.keys(modes);
const network = once(() => readJSON(DATA + 'network.json'));
const shapes = Object.fromEntries(keys.map((mode) => [mode, once(() => readJSON(DATA + mode + '.geojson'))]));
const feature = (coordinates, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
const collection = (features = []) => ({ type: 'FeatureCollection', features });
const color = ['match', ['get', 'mode'], ...keys.flatMap((mode) => [mode, modes[mode][1]]), '#42505b'];
const attribution = '<a href="https://urbandata.sofia.bg/dataset/gtfs-static">' + tr('ЦГМ') + ' · GTFS</a>';
const timeLabel = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Sofia' });
const byLine = new Intl.Collator(lang, { numeric: true });
const maxAge = 90;
const liveInterval = 1000; // пакетът на ЦГМ се сглобява веднъж в секунда (проверено 08.12.2026)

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
const stopName = (name) => latin(name.replace(/(^|[\s-])([\p{L}]+)/gu, (_, space, word) =>
  space + (word.length <= 2 || ['НДК', 'ЦУМ', 'БАН', 'МБАЛ', 'НБУ', 'БНТ', 'ПЖИ', 'БНБ', 'ВМА'].includes(word)
    ? word : word[0] + word.slice(1).toLocaleLowerCase('bg'))));

function badges(routes, lines) {
  const box = el('span', '', 'transit-badges');
  for (const id of [...lines].sort((a, b) => keys.indexOf(routes[a].mode) - keys.indexOf(routes[b].mode)
    || byLine.compare(routes[a].name, routes[b].name))) {
    const r = routes[id];
    const badge = el('span', lineLabel(r.mode, r.name), 'transit-badge');
    badge.style.setProperty('--mode', modes[r.mode][1]);
    badge.title = `${modes[r.mode][0]} ${latin(r.name)}`;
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
  const heading = el('h3', tr('С градски транспорт'));
  const trip = external(tr('Планирай пътуване'), transitUrl(access[0]));
  content.append(heading, trip);
  try {
    const { stops, routes } = await network();
    if (content.parentNode !== host) return;
    const list = el('ul', '', 'nearby__stops');
    for (const stop of nearestStops(stops, access)) {
      const row = el('li');
      const title = el('strong', stopName(stop.name));
      const path = external(tr('{n} м · пеша оттук', { n: Math.round(stop.distance / 5) * 5 }), walkUrl(stop.at, stop.access));
      path.title = tr('Разстояние по права линия. Отвори пешеходен маршрут в OpenStreetMap.');
      row.append(title, badges(routes, stop.lines.keys()), path);
      list.append(row);
    }
    if (list.childElementCount) content.append(el('p', tr('Близки спирки · разстояния по права линия')), list);
    else content.append(el('p', tr('Няма спирки от пакета на ЦГМ до 1,5 км.')));
  } catch {
    if (content.parentNode === host) content.append(el('p', tr('Спирките временно не са достъпни.')));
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

export function createTransport(map, { Popup, status, label, halo, vehicles }) {
  const active = new Set();
  let data, live = false, popup, stopPopup, vehiclePopup, stopPositions, stopArrivals;
  let fleet = new Map(), tracks, markers, vehicleFrame = 0, liveRequest = 0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stopId = 'transit-stops', liveId = 'transit-vehicles';
  const insert = (layer) => map.addLayer(layer, 'temples-points');
  function addStops() {
    map.addSource(stopId, { type: 'geojson', data: collection(), attribution });
    insert({ id: stopId, type: 'circle', source: stopId, minzoom: 13.8, paint: {
      'circle-color': '#fff', 'circle-radius': 4.7, 'circle-pitch-alignment': 'viewport',
      'circle-stroke-color': color, 'circle-stroke-width': 2,
    } });
    insert({ id: stopId + '-labels', type: 'symbol', source: stopId, minzoom: 16, layout: {
      'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 11,
      'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 15,
    }, paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 2 } });
  }
  const visibility = (id, shown) => {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', shown ? 'visible' : 'none');
  };
  const routeId = (mode) => `transit-${mode}`;
  const sourceData = async () => (data ??= await network());
  function stops() {
    const visible = active.size > 0;
    if (visible && !map.getSource(stopId)) addStops();
    const source = map.getSource(stopId);
    if (!source) return;
    source.setData(collection(visible ? data.stops.flatMap((s) => {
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
  async function toggleMode(mode, input) {
    const id = routeId(mode);
    if (input.checked && !map.getSource(id)) {
      const [, paths] = await Promise.all([sourceData(), shapes[mode]()]);
      if (!input.checked) return;
      if (!map.getSource(id)) {
        map.addSource(id, { type: 'geojson', data: paths, attribution, tolerance: 0.05 });
        const paint = { 'line-color': modes[mode][1], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.3, 15, 3.4, 18, 5], 'line-opacity': 0.85 };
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
    host.append(el('p', tr('Зареждат се прогнози…')));
    stopArrivals = pollRealtime('trip-updates', (result) => {
      host.replaceChildren(el('h4', tr('Следващи по прогноза')));
      const now = Date.now() / 1000;
      const rows = result?.arrivals.filter((a) => a.stop === id && a.time >= now - 20 && a.time <= now + 3600 && data.routes[a.route])
        .sort((a, b) => a.time - b.time).slice(0, 5);
      if (!rows?.length) {
        host.append(el('p', result ? tr('Няма прогнози за следващия час.') : tr('Прогнозите временно не са достъпни.')));
        return;
      }
      const list = el('ul', '', 'transit-arrivals');
      for (const row of rows) {
        const item = el('li');
        const minutes = Math.max(0, Math.ceil((row.time - now) / 60));
        item.append(badges(data.routes, [row.route]), el('span', minutes > 0 ? tr('{n} мин', { n: minutes }) : tr('сега')));
        list.append(item);
      }
      host.append(list);
    });
  }
  function renderVehicles() {
    cancelAnimationFrame(vehicleFrame);
    const now = performance.now(), bounds = map.getBounds(), frame = [];
    let moving = false;
    for (const { motion, point } of fleet.values()) {
      const current = vehiclePosition(motion, now);
      point.geometry.coordinates = current.at;
      point.properties.bearing = current.bearing;
      if (vehiclePopup?.id === point.properties.id) popup.setLngLat(current.at);
      if (map.getZoom() < 10.5 || !bounds.contains(current.at)) continue;
      frame.push(point);
      if (current !== motion.to) moving = true;
    }
    markers.draw(frame);
    vehicles(frame);
    if (moving) vehicleFrame = requestAnimationFrame(renderVehicles);
  }

  function drawVehicles(result) {
    const now = Date.now() / 1000, start = performance.now();
    const next = new Map();
    for (const v of result?.vehicles ?? []) {
      const r = data.routes[v.route];
      const observedAt = v.time ?? result.time;
      if (!r || now - observedAt > maxAge || observedAt - now > 60) continue;
      const id = v.id || `p:${v.route}:${v.at.join(',')}`;
      const last = next.get(id) ?? fleet.get(id);
      const motion = updateMotion({ ...v, time: observedAt }, tracks.get(v.route) ?? [], last?.motion, start, reduceMotion.matches);
      if (motion === last?.motion) {
        next.set(id, last);
        continue;
      }
      const point = feature(motion.to.at, { id, route: v.route, mode: r.mode, label: lineLabel(r.mode, r.name),
        number: v.vehicle, observedAt });
      point.layer = { id: liveId };
      next.set(id, { motion, point });
    }
    fleet = next;
    if (vehiclePopup) {
      const current = fleet.get(vehiclePopup.id);
      if (!current || current.motion.route !== vehiclePopup.route) hidePopup();
      else vehiclePopup.time.textContent = `GPS · ${timeLabel.format(current.motion.time * 1000)}`;
    }
    renderVehicles();
    return next.size;
  }
  async function toggleLive(input) {
    const request = ++liveRequest;
    if (!input.checked) {
      live = false; stopPositions?.(); stopPositions = null;
      map.off('move', renderVehicles);
      if (markers) drawVehicles(null);
      status.textContent = ''; status.hidden = true;
      updateArrivals();
      return;
    }
    const [, paths] = await Promise.all([sourceData(), Promise.all(keys.map((mode) =>
      shapes[mode]().catch(() => ({ features: [] }))))]);
    if (request !== liveRequest || !input.checked || stopPositions) return;
    tracks = routeTracks(paths);
    markers ??= vehicleMarkers(map);
    map.on('move', renderVehicles);
    live = true;
    status.hidden = false;
    const message = el('span', tr('Свързване с ЦГМ…'));
    status.replaceChildren(message, ' · ', external(tr('ЦГМ'), 'https://urbandata.sofia.bg/dataset/gtfs-vehicle-positions'));
    stopPositions = pollRealtime('vehicle-positions', (result, error) => {
      const shown = drawVehicles(result);
      const text = result && shown ? `${tr('{n} превозни средства', { n: shown })} · ${timeLabel.format(result.time * 1000)}`
        : error ? tr('Временна грешка при връзка с ЦГМ.') : tr('Изчакват се актуални позиции от ЦГМ.');
      if (message.textContent !== text) message.textContent = text;
    }, liveInterval);
    updateArrivals();
  }
  function hitAt(point, allowRoute) {
    const vehicle = markers?.hitAt(point);
    if (vehicle) return vehicle;
    const ids = [stopId, stopId + '-labels',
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
      body.append(el('h3', stopName(s.name)), el('p', s.code ? tr('Спирка {n}', { n: s.code }) : tr('Спирка')), badges(data.routes, s.lines));
      const host = el('div', '', 'transit-predictions');
      body.append(host);
      stopPopup = { id: s.id, host };
      updateArrivals();
    } else {
      const r = data.routes[route];
      body.append(el('h3', `${modes[r.mode][0]} ${latin(r.name)}`));
      if (r.longName) body.append(el('p', latin(r.longName)));
      if (isVehicle) {
        if (number) body.append(el('p', tr('Кола {n}', { n: number })));
        const time = el('p', `GPS · ${timeLabel.format(observedAt * 1000)}`);
        body.append(time);
        vehiclePopup = { id, route, time };
      }
      if (approximate) body.append(el('p', tr('Приблизително трасе между спирките')));
    }
    const p = new Popup({ className: 'transit-popup', maxWidth: '290px', offset: 10, closeOnClick: false });
    popup = p;
    p.setLngLat(stop || isVehicle ? hit.geometry.coordinates : e.lngLat).setDOMContent(body).addTo(map);
    p.on('close', () => { if (p === popup) { popup = null; hidePopup(); } });
  }
  return { toggleMode, toggleLive, hitAt, show, hidePopup };
}
