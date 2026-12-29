import { lang, latin, locale, tr } from './i18n.js?v=5b881977';
import { once, readJSON } from './data.js?v=5b881977';
import { metres } from './geom.js?v=5b881977';
import { decodeRealtime } from './gtfs-rt.js?v=5b881977';
import { routeTracks, receive, displayed, toGeo, serverClock, decodeLine, DELAY } from './vehicle-motion.js?v=5b881977';
import { lineLabel, modes, vehicleMarkers } from './vehicle-markers.js?v=5b881977';

const DATA = 'data/transport/';
const keys = Object.keys(modes);
const network = once(() => readJSON(DATA + 'network.json'));
const shapes = Object.fromEntries(keys.map((mode) => [mode, once(() => readJSON(DATA + mode + '.json'))]));
const feature = (coordinates, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
const collection = (features = []) => ({ type: 'FeatureCollection', features });
const color = ['match', ['get', 'mode'], ...keys.flatMap((mode) => [mode, modes[mode][1]]), '#42505b'];
const attribution = '<a href="https://urbandata.sofia.bg/dataset/gtfs-static">' + tr('ЦГМ') + ' · GTFS</a>';
const timeLabel = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Sofia' });
const byLine = new Intl.Collator(lang, { numeric: true });
const maxAge = 90;
const liveInterval = 4000; // Интерполацията продължава между заявките към ЦГМ.
/** Мс между две пресмятания на местата: за толкова кола с 36 км/ч минава под един пиксел. */
const pace = (zoom) => Math.max(32, Math.min(120, 110 * 2 ** (15.15 - zoom)));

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

async function realtime(channel, controller) {
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    return await fetchPacket(channel, controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPacket(channel, signal) {
  const response = await fetch(`https://gtfs.sofiatraffic.bg/api/v1/${channel}`, {
    cache: 'no-store', signal,
  });
  if (!response.ok) throw new Error(`GTFS HTTP ${response.status}`);
  const result = decodeRealtime(await response.arrayBuffer());
  const date = Date.parse(response.headers.get('date'));
  const age = (Number.isFinite(date) ? date : Date.now()) / 1000 - result.time;
  if (!result.time) return null;
  return age <= (Number.isFinite(date) ? maxAge : 300) && age >= -60 ? result : null;
}

export function pollRealtime(channel, receive, interval = channel === 'vehicle-positions' ? liveInterval : 25000) {
  let task, timer, lastTime, changedAt, failures = 0;
  const pause = () => { clearTimeout(timer); task?.abort(); task = null; };
  async function refresh() {
    if (document.hidden) return;
    const current = new AbortController();
    const started = performance.now();
    task = current;
    try {
      const data = await realtime(channel, current);
      if (current !== task) return;
      failures = 0;
      if (data && data.time !== lastTime) {
        lastTime = data.time;
        changedAt = performance.now();
      }
      receive(data && performance.now() - changedAt < maxAge * 1000 ? data : null);
    } catch (error) {
      if (current === task) {
        failures++;
        receive(null, error);
      }
    } finally {
      if (current === task) {
        // При отказ не повтаряме веднага дори ако заявката е изчерпала срока.
        const delay = failures ? Math.min(60000, interval * 2 ** Math.min(failures, 4))
          : Math.max(0, interval - (performance.now() - started));
        timer = setTimeout(refresh, delay);
      }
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

export function createTransport(map, { Popup, status, label, halo, vehicles, flying }) {
  const active = new Set();
  let data, live = false, popup, stopPopup, vehiclePopup, stopPositions, stopArrivals;
  let fleet = new Map(), tracks, lines, markers, vehicleTimer = 0, vehicleFrame = 0, liveRequest = 0;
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
      const [, file] = await Promise.all([sourceData(), shapes[mode]()]);
      if (!input.checked) return;
      if (!map.getSource(id)) {
        const features = [];
        for (const [approximate, routes] of [[false, file.routes], [true, file.approximate]]) {
          for (const [route, lines] of Object.entries(routes)) {
            const coordinates = lines.map(line => decodeLine(approximate ? line : file.shapes[line]));
            features.push({ type: 'Feature', properties: { route, approximate },
              geometry: { type: 'MultiLineString', coordinates } });
          }
        }
        const paths = collection(features);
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
  let clock, stamp, frame, moving, models, drawnAt = 0;
  const frameTime = () => document.timeline.currentTime ?? performance.now();
  /** Местата на колите. И докато картата се движи, не се смятат във всеки кадър: тогава бърза камерата, а не те. */
  function positions() {
    const tick = frameTime(), zoom = map.getZoom();
    // С една четвърт по-рано, защото таймерът в renderVehicles не съвпада с кадрите.
    if (stamp != null && tick - stamp < 0.75 * pace(zoom)) return frame;
    stamp = tick;
    const now = clock(tick / 1000), bounds = map.getBounds();
    // Докато картата се движи, рамката е по-широка: до следващото пресмятане в изгледа влизат нови коли.
    const [[w, s], [e, n]] = bounds.toArray(), room = map.isMoving() ? 0.1 : 0, dx = room * (e - w), dy = room * (n - s);
    frame = [];
    moving = models = false;
    // При ново измерване винаги смятаме позицията. Между пакетите пропускаме
    // далечните коли, с резерв над километър за движението им до следващия пакет.
    const west = w - 0.015, east = e + 0.015, south = s - 0.015, north = n + 0.015;
    for (const { motion, point } of fleet.values()) {
      if (point.pose && !motion.previous && vehiclePopup?.id !== point.properties.id) {
        const [lon, lat] = point.geometry.coordinates;
        if (lon < west || lon > east || lat < south || lat > north) continue;
      }
      const last = motion.samples.at(-1);
      const current = displayed(motion, reduceMotion.matches ? last.t + DELAY + 3 : now);
      const at = toGeo(current.at);
      point.geometry.coordinates = at;
      point.properties.bearing = current.bearing;
      point.pose = current;
      if (vehiclePopup?.id === point.properties.id) popup.setLngLat(at);
      if (zoom < 10.5 || at[0] < w - dx || at[0] > e + dx || at[1] < s - dy || at[1] > n + dy) continue;
      if (current.opacity !== 0) frame.push(point);
      if (zoom >= 15.5 && point.properties.mode !== 'metro') models = true;
      if (!reduceMotion.matches && (now - DELAY < last.t + 2.5 || now - DELAY < motion.correction?.t + 1)) {
        const first = motion.samples[0];
        if (motion.previous || first.s !== last.s || (!motion.track && first.y !== last.y)) moving = true;
      }
    }
    return frame;
  }

  function stopWaiting() {
    clearTimeout(vehicleTimer);
    cancelAnimationFrame(vehicleFrame);
  }
  /**
   * Моделите се местят с кадър на картата, и то само с този, в който positions() ги премести. Той идва чак със следващия
   * кадър на екрана, затова се иска един по-рано. Празните кадри дотогава не струват нищо.
   */
  function frameWhenDue(gap, before) {
    vehicleFrame = requestAnimationFrame(() => {
      const tick = frameTime();
      if (2 * tick - before - stamp >= gap) map.triggerRepaint();
      else frameWhenDue(gap, tick);
    });
  }

  function renderVehicles(mapFrame) {
    stopWaiting();
    if (mapFrame) drawnAt = performance.now();
    // При автоматичен полет до обект не проектираме надписите през релефа
    // на всеки кадър. Последният кадър ги връща и при прекъснат полет.
    if (flying() && !vehiclePopup) {
      markers.draw([]);
      return;
    }
    markers.draw(positions(), vehiclePopup?.id);
    if (!moving) return;
    // Знаците са върху отделно платно. Когато на екрана няма модел, на картата стигат два кадъра в секунда: запасът
    // около екрана (vehicles.js) е за много повече.
    const wait = pace(map.getZoom()), still = !models || (!vehicles.shown() && performance.now() - drawnAt < 500);
    if (still) vehicleTimer = setTimeout(renderVehicles, wait);
    else frameWhenDue(0.75 * wait, frameTime());
  }

  function drawVehicles(result) {
    const start = performance.now() / 1000;
    const now = clock(start, result?.time);
    if (!result || !live || document.hidden) fleet.clear();
    for (const v of result?.vehicles ?? []) {
      const r = data.routes[v.route];
      const observedAt = v.time ?? result.time;
      if (!r || now - observedAt > maxAge || observedAt - now > 60) continue;
      const id = v.id || 'p:' + (v.trip || v.route + ':' + v.at.join(','));
      const last = fleet.get(id);
      const motion = receive(last?.motion, { ...v, t: observedAt }, tracks, now);
      if (last && observedAt <= last.point.properties.observedAt) {
        last.seen = start;
        continue;
      }
      const point = feature(v.at, { id, route: v.route, mode: r.mode, label: lineLabel(r.mode, r.name),
        line: latin(r.name), number: v.vehicle, observedAt });
      point.layer = { id: liveId };
      fleet.set(id, { motion, point, seen: start });
    }
    for (const [id, entry] of fleet) if (start - entry.seen >= 30) fleet.delete(id);
    if (vehiclePopup) {
      const current = fleet.get(vehiclePopup.id)?.point.properties;
      if (!current || current.route !== vehiclePopup.route) hidePopup();
      else vehiclePopup.time.textContent = 'GPS · ' + timeLabel.format(current.observedAt * 1000);
    }
    const hadModels = models;
    stamp = null;
    if (!live || document.hidden) {
      stopWaiting();
      markers.draw([]);
      vehicles(null);
      clock = serverClock();
    } else {
      vehicles(positions, lines);
      positions();
      if (models || hadModels) map.triggerRepaint();
      else renderVehicles();
    }
    return fleet.size;
  }
  async function toggleLive(input) {
    const request = ++liveRequest;
    if (!input.checked) {
      live = false; stopPositions?.(); stopPositions = null;
      map.off('render', renderVehicles);
      if (markers) drawVehicles(null);
      status.textContent = ''; status.hidden = true;
      updateArrivals();
      return;
    }
    const [, paths] = await Promise.all([sourceData(), Promise.all(keys.map((mode) =>
      shapes[mode]().catch(() => ({ shapes: {} }))))]);
    if (request !== liveRequest || !input.checked || stopPositions) return;
    tracks = routeTracks(paths);
    lines = [...new Set(Object.values(data.routes).filter((r) => r.mode !== 'metro').map((r) => latin(r.name)))];
    clock = serverClock();
    markers ??= vehicleMarkers(map);
    map.on('render', renderVehicles);
    live = true;
    status.hidden = false;
    const message = el('span', tr('Свързване с ЦГМ…'));
    const connection = el('span', '');
    connection.setAttribute('role', 'status');
    let said;
    status.replaceChildren(connection, message, ' · ', external(tr('ЦГМ'), 'https://urbandata.sofia.bg/dataset/gtfs-vehicle-positions'));
    stopPositions = pollRealtime('vehicle-positions', (result, error) => {
      const shown = drawVehicles(result);
      const text = result && shown ? `${tr('{n} превозни средства', { n: shown })} · ${timeLabel.format(result.time * 1000)}`
        : error ? tr('Временна грешка при връзка с ЦГМ.') : tr('Изчакват се актуални позиции от ЦГМ.');
      const state = result && shown ? tr('Свързано с ЦГМ.') : text;
      if (said !== state) connection.textContent = said = state;
      message.textContent = result && shown ? ' ' + text : '';
    });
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
