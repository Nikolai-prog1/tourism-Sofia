// Тематичните слоеве (музеи, галерии, маршрути, паркове…) от каталога data/layers.json.
// Каталогът следва схемата на webgis-kit: групи → слоеве със style, minZoom, search, filter.
import { boundsOf as coordinateBounds, cssVar } from './geom.js';
import { legendIcon, registerIcon } from './icons.js';
import { once, readJSON } from './data.js';
import { createSites } from './sites.js';

// Кой запис към кое място сочи, решава sites.js (по `sites` в data/layers.json).
let sites;

export async function loadThemes() {
  const catalog = await readJSON('data/layers.json');
  const layers = [];
  for (const g of catalog.groups) {
    g.hex = cssVar(g.color);
    for (const l of g.layers) {
      l.group = g;
      l.load = once(async () => (l.data = await readJSON(`data/layers/${l.file}`)));
      layers.push(l);
    }
  }
  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  sites = createSites(catalog);
  for (const site of catalog.sites ?? []) {
    if (!site.underground) continue;
    for (const key of site.features) if (byId[key.split(':')[0]]) byId[key.split(':')[0]].hasUnderground = true;
  }
  return { catalog, groups: catalog.groups, layers, byId, sites, on: new Set(), route: '' };
}

export const norm = (s) => s.toLowerCase().replace(/[„“”"'.,]/g, '');

const lid = (l, part) => `th-${l.id}-${part}`;

export const siteOf = (l, f) => f && sites.site(`${l.id}:${f.id}`);
/** Мястото на записа: контур, маркер, модел (вж. sites.js). */
export const placeOf = (atlas, l, f) => sites.place(`${l.id}:${f.id}`, atlas);
export const isUnderground = (l, f) => siteOf(l, f)?.underground === true;
export const iconOf = (l, f) => isUnderground(l, f) ? 'underground' : l.style?.icon;
export const iconId = (l, f) => `poi-${l.id}${isUnderground(l, f) ? '-underground' : ''}`;
export const footprintRef = (atlas, l, f) => placeOf(atlas, l, f).ref;
export const footprintOf = (atlas, l, f) => placeOf(atlas, l, f).footprint;
export const markerAt = (atlas, l, f) => placeOf(atlas, l, f).marker;

export function registerThemeIcons(map, l) {
  const icon = iconId(l);
  const underground = l.hasUnderground === true;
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
    if (l.geometry === 'line') {
      // Линии с цвят от данните (маркировка, трудност на пистата, работи ли лифтът; build_vitosha.py).
      const tow = ['all', ['has', 'lift'], ['!', ['in', ['get', 'lift'], ['literal', ['gondola', 'chair_lift', 'cable_car', 'mixed_lift']]]]];
      const width = ['interpolate', ['linear'], ['zoom'], 10, 1.6, 14, 3, 17, 5];
      map.addLayer({
        id: lid(l, 'casing'), type: 'line', source: src,
        layout: { ...vis, 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': halo, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.2, 14, 5.4, 17, 8], 'line-opacity': 0.85 },
      }, beforeId);
      map.addLayer({
        id: lid(l, 'line'), type: 'line', source: src,
        layout: { ...vis, 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], color], 'line-width': width,
          'line-dasharray': ['case', tow, ['literal', [1.2, 1]], ['literal', [1, 0]]],
        },
      }, beforeId);
      // Широка невидима линия: по тънката линия се цели трудно с пръст.
      map.addLayer({
        id: lid(l, 'hit'), type: 'line', source: src, layout: vis,
        paint: { 'line-color': '#000', 'line-opacity': 0.001, 'line-width': 18 },
      }, beforeId);
      map.addLayer({
        id: lid(l, 'label'), type: 'symbol', source: src, minzoom: 13,
        layout: {
          ...vis, 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'],
          'text-size': 12, 'text-max-angle': 30, 'symbol-spacing': 400,
        },
        paint: { 'text-color': ['coalesce', ['get', 'color'], color], 'text-halo-color': halo, 'text-halo-width': 1.6 },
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

const PARTS = ['casing', 'fill', 'line', 'hit', 'pt', 'label'];
const partsOf = (l) => PARTS.map((p) => lid(l, p));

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
    ['pt', 'label', 'hit', 'line', 'fill'].forEach((p) => { const id = lid(l, p); if (map.getLayer(id)) ids.push(id); });
  }
  return ids;
}
export function layerOfHit(T, f) { return T.byId[f.layer.id.replace(/^th-/, '').replace(/-(fill|line|hit|pt|label)$/, '')]; }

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
  if (g.type === 'LineString' || g.type === 'MultiLineString') {
    // Линия: средата на най-дългата ѝ част (по брой точки).
    const line = g.type === 'LineString' ? g.coordinates : [...g.coordinates].sort((a, b) => b.length - a.length)[0];
    return line[Math.floor(line.length / 2)];
  }
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon'
    ? g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length)[0] : g.coordinates;
  const n = ring.length;
  return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
}
export const boundsOf = (f) => coordinateBounds(f.geometry.coordinates);
export function stopsOf(l, routeId) {
  return l.data.features.filter((f) => !f.properties.line && f.properties.route_id === routeId).sort((a, b) => a.properties.n - b.properties.n);
}
