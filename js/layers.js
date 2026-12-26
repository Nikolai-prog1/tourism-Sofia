// Тематичните слоеве (музеи, галерии, маршрути, паркове…) от каталога data/layers.json.
// Каталогът следва схемата на webgis-kit: групи → слоеве със style, minZoom, search, filter.
import { lang, tr } from './i18n.js?v=34edf107';
import { boundsOf as coordinateBounds, cssVar, metres } from './geom.js?v=34edf107';
import { legendIcon, registerIcon } from './icons.js?v=34edf107';
import { once, readJSON } from './data.js?v=34edf107';
import { createSites } from './sites.js?v=34edf107';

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

export const norm = (s) => s.toLowerCase().replace(/[„“”‘’"'.,]/g, '');

const lid = (l, part) => `th-${l.id}-${part}`;

export const siteOf = (l, f) => f && sites.site(`${l.id}:${f.id}`);
/** Мястото на записа: контур, маркер, модел (вж. sites.js). */
export const placeOf = (atlas, l, f) => sites.place(`${l.id}:${f.id}`, atlas);
export const isUnderground = (l, f) => siteOf(l, f)?.underground === true;
export const iconOf = (l, f) => isUnderground(l, f) ? 'underground' : l.style?.icon;
export const iconId = (l, f) => `poi-${l.id}${isUnderground(l, f) ? '-underground' : ''}`;
/** Затворен обект (хижа, спрян лифт): знакът му е червен. */
export const isClosed = (f) => f?.properties.closed === true;
export const colorOf = (l, f) => isClosed(f) ? cssVar('--layer-closed') : l.group.hex;
export const footprintRef = (atlas, l, f) => placeOf(atlas, l, f).ref;
export const footprintOf = (atlas, l, f) => placeOf(atlas, l, f).footprint;
export const markerAt = (atlas, l, f) => placeOf(atlas, l, f).marker;

export function registerThemeIcons(map, l) {
  const icon = iconId(l);
  const underground = l.hasUnderground === true;
  const closed = l.data?.features.some(isClosed) === true;
  registerIcon(map, icon, l.style?.icon, l.group.hex);
  if (underground) registerIcon(map, `${icon}-underground`, 'underground', l.group.hex);
  if (closed) registerIcon(map, `${icon}-closed`, l.style?.icon, cssVar('--layer-closed'));
  const cases = [
    ...(underground ? [['==', ['get', 'underground'], true], `${icon}-underground`] : []),
    ...(closed ? [['==', ['get', 'closed'], true], `${icon}-closed`] : []),
  ];
  return cases.length ? ['case', ...cases, icon] : icon;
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
    // Знакът и името на въжена линия са в средата ѝ; точката носи номера на линията.
    if (l.geometry === 'line') {
      features.push(...l.data.features.map((f) => ({ ...f, geometry: { type: 'Point', coordinates: middleOf(f.geometry.coordinates) } })));
    }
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
    if (l.geometry === 'line') {
      const closed = ['==', ['get', 'closed'], true];
      const width = (far, near) => ({ 'line-width': ['interpolate', ['linear'], ['zoom'], 10, far, 16, near] });
      const line = (part, filter, paint) => map.addLayer({
        id: lid(l, part), type: 'line', source: src, filter: ['all', ['==', ['geometry-type'], 'LineString'], filter],
        layout: { ...vis, 'line-join': 'round', 'line-cap': part === 'closed' ? 'butt' : 'round' },
        paint: { 'line-color': color, ...width(2, 4.5), ...paint },
      }, beforeId);
      // Бялата основа отделя линията от пътищата и гората; спрените линии са с прекъсната черта.
      line('casing', true, { 'line-color': halo, ...width(4.5, 8) });
      line('line', ['!', closed], {});
      line('closed', closed, { 'line-dasharray': [2, 1.4] });
    }
    const isStop = l.geometry === 'route';
    const text = isStop
      ? ['step', ['zoom'], ['to-string', ['get', 'n']], 15.5, ['concat', ['to-string', ['get', 'n']], '  ', ['get', 'name']]]
      : ['step', ['zoom'], '', st.labelZoom ?? 15.5, st.elevation
        ? ['concat', ['get', 'name'], '\n', ['to-string', ['get', 'ele']], tr('{n} м', { n: '' })] : ['get', 'name']];
    map.addLayer({
      id: lid(l, 'pt'), type: 'symbol', source: src,
      minzoom: l.minZoom ?? 0,
      filter: ['==', ['geometry-type'], 'Point'],
      layout: {
        ...vis,
        'icon-image': icon,
        'icon-size': l.search === false ? 0.72 : ['interpolate', ['linear'], ['zoom'], 11, 0.62, 16, 0.85, 19, 0.95],
        'icon-pitch-alignment': 'viewport',
        // Върховете се виждат всички, а името на по-високия е с предимство.
        ...(st.elevation ? { 'icon-allow-overlap': true, 'symbol-sort-key': ['-', ['get', 'ele']] } : {}),
        ...(l.search !== false ? {
          'text-field': text, 'text-font': [isStop ? 'Noto Sans Bold' : 'Noto Sans Regular'],
          'text-size': 12, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true,
        } : {}),
      },
      paint: { 'text-color': isStop ? color : labelColor, 'text-halo-color': halo, 'text-halo-width': 1.6 },
    });
  }
}

const partsOf = (l) => ['fill', 'casing', 'line', 'closed', 'pt', 'label'].map((p) => lid(l, p));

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

/** Слоевете, по които се цели с мишката, отгоре надолу: знаците ('pt', 'label') или линиите и площите ('line', 'closed', 'fill'). */
export function hitLayers(map, T, parts) {
  const ids = [];
  for (const l of [...T.layers].reverse()) {
    if (!T.on.has(l.id)) continue;
    parts.forEach((p) => { const id = lid(l, p); if (map.getLayer(id)) ids.push(id); });
  }
  return ids;
}
export function layerOfHit(T, f) { return T.byId[f.layer.id.replace(/^th-/, '').replace(/-(fill|line|closed|pt|label)$/, '')]; }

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
  return legendIcon(iconOf(l, f), colorOf(l, f));
}

export function buildPanel(root, T, toggle, decorate, onFilter) {
  for (const g of T.groups) {
    // Група с `host` (манастирите) няма свой раздел: редовете ѝ отиват в съществуващ раздел.
    const host = g.host ? document.getElementById(g.host) : null;
    const fs = host ? null : el('details', 'group');
    g.count = el('span', 'group__count');
    g.count.hidden = true;
    if (fs) {
      fs.dataset.topic = g.id;
      fs.style.setProperty('--group', `var(${g.color})`);
      const summary = el('summary', 'group__summary', g.title);
      summary.append(g.count);
      fs.append(summary);
    }
    const body = host ?? el('div', 'group__body');
    for (const l of g.layers) {
      const row = el('div', 'lrow');
      const s = switchEl(l.title, { theme: l.id }, keyEl(l));
      if (l.minZoom) s.label.title = tr('Вижда се при приближаване');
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
    if (fs) {
      fs.append(body);
      root.append(fs);
    }
  }
}

export function updateGroup(T, g) {
  const active = g.layers.filter((l) => T.on.has(l.id));
  g.count.hidden = !active.length;
  g.count.textContent = String(active.length);
  g.count.setAttribute('aria-label', tr('{n} включени слоя', { n: active.length }));
  if (!g.routeSelect) return;
  const names = new Set(active.flatMap((l) => l.data.features
    .filter((f) => f.properties.line).map((f) => f.properties.route_name)));
  if (!names.has(T.route)) T.route = '';
  g.routeSelect.replaceChildren(new Option(g.filter.all, ''),
    ...[...names].sort((a, b) => a.localeCompare(b, lang)).map((n) => new Option(n, n)));
  g.routeSelect.value = T.route;
  g.routeSelect.parentElement.hidden = !names.size;
}

/* ---------- геометрия ---------- */
/** Точката по средата на дължината на линията. */
export function middleOf(line) {
  const steps = line.slice(1).map((p, i) => metres(line[i], p));
  let left = steps.reduce((a, b) => a + b, 0) / 2;
  for (const [i, step] of steps.entries()) {
    if (left <= step && step > 0) return line[i].map((v, k) => v + (line[i + 1][k] - v) * left / step);
    left -= step;
  }
  return line[0];
}
/** Точката на обекта; при въжена линия това е долната станция, от която започва. */
export function anchorOf(f) {
  const g = f.geometry;
  if (g.type === 'Point') return g.coordinates;
  if (g.type === 'LineString') return g.coordinates[0];
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon'
    ? g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length)[0] : g.coordinates;
  const n = ring.length;
  return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
}
export const boundsOf = (f) => coordinateBounds(f.geometry.coordinates);
export function stopsOf(l, routeId) {
  return l.data.features.filter((f) => !f.properties.line && f.properties.route_id === routeId).sort((a, b) => a.properties.n - b.properties.n);
}
