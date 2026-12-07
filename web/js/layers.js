// Тематичните слоеве (музеи, галерии, маршрути, паркове…) от каталога data/layers.json.
// Каталогът следва схемата на webgis-kit: групи → слоеве със style, minZoom, search, filter.
import { cssVar } from './geom.js?v=20261207e';
import { legendIcon, registerIcon } from './icons.js?v=20261207c';
import { once, readJSON } from './data.js';

// Слоевете и спирките могат да сочат към един и същ обект.
const aliases = {
  'arhitektura:0': 't:2679', 'arhitektura:8': 't:2276', 'arhitektura:10': 't:2757', 'arhitektura:22': 't:1322',
  'arheologia:7': 't:2759', 'muzei:2': 't:1311', 'muzei:14': 'arhitektura:2', 'muzei:24': 'arhitektura:6',
  'galerii:5': 'arhitektura:24', 'marshruti:37': 'arhitektura:28', 'marshruti:9': 'muzei:16',
  'marshruti:3': 't:2678', 'marshruti:4': 't:2760', 'marshruti:5': 't:2679', 'marshruti:6': 't:1322',
  'marshruti:10': 't:1311', 'marshruti:21': 't:1311', 'marshruti:38': 't:2758',
  'marshruti:40': 'arhitektura:9', 'marshruti:41': 't:2276', 'marshruti:44': 't:1323',
  'marshruti:50': 't:2760', 'marshruti:53': 't:2679', 'marshruti:55': 't:1322', 'marshruti:58': 't:2759',
  'marshruti:39': 'pametnici:10', 'marshruti:43': 'pametnici:11', 'marshruti:46': 'pametnici:9',
  'marshruti:57': 'pametnici:14', 'poklonnicheski_marshruti:0': 't:2759', 'poklonnicheski_marshruti:17': 't:1323',
};

export async function loadThemes() {
  const catalog = await readJSON('data/layers.json?v=20261207d');
  const layers = [];
  for (const g of catalog.groups) {
    g.hex = cssVar(g.color);
    for (const l of g.layers) {
      l.group = g;
      l.load = once(async () => (l.data = await readJSON(`data/layers/${l.file}?v=${l.id === 'parkove' ? '20261207e' : '20261203'}`)));
      layers.push(l);
    }
  }
  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  for (const site of catalog.sites ?? []) {
    for (const key of site.features) {
      const [layerId, featureId] = key.split(':');
      (byId[layerId].sites ??= new Map()).set(featureId, site);
    }
  }
  return { catalog, groups: catalog.groups, layers, byId, on: new Set(), route: '' };
}

export const norm = (s) => s.toLowerCase().replace(/[„“”"'.,]/g, '');

const lid = (l, part) => `th-${l.id}-${part}`;

export const siteOf = (l, f) => l.sites?.get(String(f?.id));
export const isUnderground = (l, f) => siteOf(l, f)?.underground === true;
export const iconOf = (l, f) => isUnderground(l, f) ? 'underground' : l.style?.icon;
export const iconId = (l, f) => `poi-${l.id}${isUnderground(l, f) ? '-underground' : ''}`;
export function landmarkKey(l, f) {
  const key = `${l.id}:${f.id}`;
  return aliases[key] ?? key;
}
export function footprintRef(atlas, l, f) {
  if (isUnderground(l, f) || !atlas) return undefined;
  const key = `${l.id}:${f.id}`;
  return atlas.refs[siteOf(l, f)?.footprint ?? landmarkKey(l, f)] ?? atlas.refs[key];
}
export const footprintOf = (atlas, l, f) => atlas?.footprints[footprintRef(atlas, l, f)];
export const markerAt = (atlas, l, f) => siteOf(l, f)?.marker ?? footprintOf(atlas, l, f)?.at;

export function registerThemeIcons(map, l) {
  const icon = iconId(l);
  const underground = l.sites && [...l.sites.values()].some((site) => site.underground);
  registerIcon(map, icon, l.style?.icon, l.group.hex);
  if (underground) registerIcon(map, `${icon}-underground`, 'underground', l.group.hex);
  return underground ? ['case', ['==', ['get', 'underground'], true], `${icon}-underground`, icon] : icon;
}

/** Площите и линиите отиват под 3D сградите. */
export function addThemeLayer(map, l, { atlas, beforeId, labelColor, halo }) {
  if (map.getSource(`th-${l.id}`)) return;
  {
    const color = l.group.hex;
    const st = l.style || {};
    const icon = registerThemeIcons(map, l);
    const src = `th-${l.id}`;
    const vis = { visibility: 'none' };
    const features = l.data.features.map((f) => {
      if (isUnderground(l, f)) return { ...f, properties: { ...f.properties, underground: true } };
      const marker = markerAt(atlas, l, f);
      return marker ? { ...f, geometry: { type: 'Point', coordinates: marker } } : f;
    });
    map.addSource(src, { type: 'geojson', data: { ...l.data, features } });
    if (l.geometry === 'polygon') {
      map.addLayer({ id: lid(l, 'fill'), type: 'fill', source: src, layout: vis, paint: { 'fill-color': color, 'fill-opacity': st.fillOpacity ?? 0.3 } }, beforeId);
      map.addLayer({ id: lid(l, 'line'), type: 'line', source: src, layout: vis, paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 17, 1.6] } }, beforeId);
      map.addLayer({
        id: lid(l, 'relief'), type: 'fill-extrusion', source: src, layout: vis, minzoom: 15.5,
        paint: { 'fill-extrusion-height': 0.25, 'fill-extrusion-color': '#a5be94', 'fill-extrusion-opacity': 0.55 },
      }, beforeId);
      map.addLayer({
        id: lid(l, 'label'), type: 'symbol', source: src, minzoom: 13,
        filter: ['!=', ['get', 'unnamed'], true],
        layout: {
          ...vis, 'icon-image': icon, 'icon-size': 0.85,
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12,
          'text-max-width': 9, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-optional': true,
        },
        paint: { 'text-color': color, 'text-halo-color': halo, 'text-halo-width': 1.6 },
      });
      return;
    }
    if (l.geometry === 'route') {
      map.addLayer({
        id: lid(l, 'line'), type: 'line', source: src, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { ...vis, 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 16, 4], 'line-opacity': 0.8, ...(st.dasharray ? { 'line-dasharray': st.dasharray } : {}) },
      }, beforeId);
    }
    const isStop = l.geometry === 'route';
    const text = isStop
      ? ['step', ['zoom'], ['to-string', ['get', 'n']], 15.5, ['concat', ['to-string', ['get', 'n']], '  ', ['get', 'name']]]
      : ['step', ['zoom'], '', 15.5, ['get', 'name']];
    map.addLayer({
      id: lid(l, 'pt'), type: 'symbol', source: src,
      minzoom: l.minZoom ?? 0,
      filter: ['==', ['geometry-type'], 'Point'],
      layout: {
        ...vis,
        'icon-image': icon,
        'icon-size': l.search === false ? 0.72 : ['interpolate', ['linear'], ['zoom'], 11, 0.62, 16, 0.85, 19, 0.95],
        'icon-pitch-alignment': 'viewport',
        ...(l.search !== false ? {
          'text-field': text, 'text-font': [isStop ? 'Noto Sans Bold' : 'Noto Sans Regular'],
          'text-size': 12, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true,
        } : {}),
      },
      paint: { 'text-color': isStop ? color : labelColor, 'text-halo-color': halo, 'text-halo-width': 1.6 },
    });
  }
}

const partsOf = (l) => ['fill', 'line', 'pt', 'label'].map((p) => lid(l, p));

/** Видимост и филтър на маршрута според T.on и T.route. */
export function applyThemes(map, T, showModels) {
  for (const l of T.layers) {
    if (!map.getSource(`th-${l.id}`)) continue;
    const on = T.on.has(l.id);
    for (const id of partsOf(l)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    const relief = lid(l, 'relief');
    if (map.getLayer(relief)) map.setLayoutProperty(relief, 'visibility', on && showModels ? 'visible' : 'none');
    if (l.geometry === 'route') {
      const geom = (t) => ['==', ['geometry-type'], t];
      const byRoute = T.route ? ['==', ['get', 'route_name'], T.route] : true;
      map.setFilter(lid(l, 'line'), ['all', geom('LineString'), byRoute]);
      map.setFilter(lid(l, 'pt'), ['all', geom('Point'), byRoute]);
    }
  }
}

/** Слоевете, по които се цели с мишката, отгоре надолу. */
export function hitLayers(map, T) {
  const ids = [];
  for (const l of [...T.layers].reverse()) {
    if (!T.on.has(l.id)) continue;
    ['pt', 'label', 'line', 'fill'].forEach((p) => { const id = lid(l, p); if (map.getLayer(id)) ids.push(id); });
  }
  return ids;
}
export function layerOfHit(T, f) { return T.byId[f.layer.id.replace(/^th-/, '').replace(/-(fill|line|pt|label)$/, '')]; }

/* ---------- панелът със слоевете ---------- */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function switchEl(text, attrs, key) {
  const label = el('label', 'switch');
  const input = el('input'); input.type = 'checkbox'; Object.assign(input.dataset, attrs);
  const track = el('span', 'switch__track'); track.setAttribute('aria-hidden', 'true');
  label.append(input, track);
  if (key) label.append(key);
  label.append(el('span', null, text));
  return { label, input };
}
export function keyEl(l, f) {
  return legendIcon(iconOf(l, f), l.group.hex);
}

export function buildPanel(root, T, toggle, decorate, onFilter) {
  for (const g of T.groups) {
    const fs = el('details', 'group');
    fs.style.setProperty('--group', `var(${g.color})`);
    const summary = el('summary', 'group__summary', g.title);
    g.count = el('span', 'group__count');
    g.count.hidden = true;
    summary.append(g.count);
    fs.append(summary);
    const body = el('div', 'group__body');
    for (const l of g.layers) {
      const row = el('div', 'lrow');
      const s = switchEl(l.title, { theme: l.id }, keyEl(l));
      if (l.minZoom) s.label.title = 'Вижда се при приближаване';
      row.append(s.label);
      body.append(row);
      l.input = s.input;
      l.message = el('p', 'layer-message');
      l.message.setAttribute('role', 'status');
      l.message.hidden = true;
      row.after(l.message);
      decorate(row, l);
      s.input.addEventListener('change', () => toggle(l));
    }
    if (g.filter) {
      const wrap = el('label', 'select');
      wrap.append(el('span', null, g.filter.label));
      const sel = el('select');
      sel.append(new Option(g.filter.all, ''));
      sel.addEventListener('change', () => { T.route = sel.value; onFilter(); });
      wrap.append(sel);
      body.prepend(wrap);
      g.routeSelect = sel;
      wrap.hidden = true;
    }
    fs.append(body);
    root.append(fs);

  }
}

export function updateGroup(T, g) {
  const active = g.layers.filter((l) => T.on.has(l.id));
  g.count.hidden = !active.length;
  g.count.textContent = String(active.length);
  g.count.setAttribute('aria-label', `${active.length} включени слоя`);
  if (!g.routeSelect) return;
  const names = new Set(active.flatMap((l) => l.data.features
    .filter((f) => f.properties.line).map((f) => f.properties.route_name)));
  if (!names.has(T.route)) T.route = '';
  g.routeSelect.replaceChildren(new Option(g.filter.all, ''),
    ...[...names].sort((a, b) => a.localeCompare(b, 'bg')).map((n) => new Option(n, n)));
  g.routeSelect.value = T.route;
  g.routeSelect.parentElement.hidden = !names.size;
}

/* ---------- геометрия ---------- */
export function anchorOf(f) {
  const g = f.geometry;
  if (g.type === 'Point') return g.coordinates;
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon'
    ? g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length)[0] : g.coordinates;
  const n = ring.length;
  return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
}
export function boundsOf(f) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (c) => { if (typeof c[0] === 'number') { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); } else c.forEach(walk); };
  walk(f.geometry.coordinates);
  return [[b[0], b[1]], [b[2], b[3]]];
}
export function stopsOf(l, routeId) {
  return l.data.features.filter((f) => !f.properties.line && f.properties.route_id === routeId).sort((a, b) => a.properties.n - b.properties.n);
}
