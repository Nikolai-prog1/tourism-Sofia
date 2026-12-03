// Тематичните слоеве (музеи, галерии, маршрути, паркове…) от каталога data/layers.json.
// Каталогът следва схемата на webgis-kit: групи → слоеве със style, minZoom, search, filter.
// Всичко е локален GeoJSON (data/layers/*), без сървър.
import { cssVar } from './geom.js?v=20261203b';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];
const ICON_PX = 48; // платното на иконата при pixelRatio 2 → 24 CSS px

/** Зарежда каталога и данните на всички слоеве. Без каталог картата пак работи само с храмовете. */
export async function loadThemes() {
  const catalog = await fetch('data/layers.json?v=20261203b').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!catalog) return null;
  const layers = [];
  for (const g of catalog.groups) {
    g.hex = cssVar(g.color);
    for (const l of g.layers) { l.group = g; layers.push(l); }
  }
  await Promise.all(layers.map(async (l) => {
    l.data = await fetch(`data/layers/${l.file}?v=20261203b`).then((r) => r.json());
  }));
  const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
  // записите за търсачката: само именувани обекти (без безименните градинки и входовете)
  const items = [];
  for (const l of layers) {
    if (l.search === false) continue;
    for (const f of l.data.features) {
      const p = f.properties;
      if (p.line || p.unnamed || !p.name) continue;
      items.push({ layer: l, f, text: norm(`${p.name} ${p.address || ''} ${l.title} ${p.route_name || ''}`) });
    }
  }
  return { catalog, groups: catalog.groups, layers, byId, items, on: new Set(), route: '' };
}

export const norm = (s) => s.toLowerCase().replace(/[„“”"'.,]/g, '');

/** Форми за иконите като SDF, за да се оцветяват по група. */
function shapeImage(shape) {
  const c = document.createElement('canvas');
  c.width = c.height = ICON_PX;
  const g = c.getContext('2d');
  const m = ICON_PX / 2, r = ICON_PX * 0.38;
  g.fillStyle = '#fff';
  g.beginPath();
  if (shape === 'square') g.rect(m - r * 0.86, m - r * 0.86, r * 1.72, r * 1.72);
  else if (shape === 'diamond') { g.moveTo(m, m - r * 1.15); g.lineTo(m + r * 1.15, m); g.lineTo(m, m + r * 1.15); g.lineTo(m - r * 1.15, m); }
  else if (shape === 'triangle') { g.moveTo(m, m - r * 1.1); g.lineTo(m + r * 1.12, m + r * 0.85); g.lineTo(m - r * 1.12, m + r * 0.85); }
  else g.arc(m, m, r, 0, Math.PI * 2);
  g.closePath();
  g.fill();
  return g.getImageData(0, 0, ICON_PX, ICON_PX);
}

const lid = (l, part) => `th-${l.id}-${part}`;

/** Добавя слоевете в картата. Площите и линиите отиват под 3D сградите (beforeId). */
export function addThemeLayers(map, T, { beforeId, labelColor, halo }) {
  for (const s of SHAPES) if (!map.hasImage(`shape-${s}`)) map.addImage(`shape-${s}`, shapeImage(s), { sdf: true, pixelRatio: 2 });
  for (const l of T.layers) {
    const color = l.group.hex;
    const st = l.style || {};
    const vis = { visibility: 'none' };
    map.addSource(`th-${l.id}`, { type: 'geojson', data: l.data });
    const src = `th-${l.id}`;
    if (l.geometry === 'polygon') {
      map.addLayer({ id: lid(l, 'fill'), type: 'fill', source: src, layout: vis, paint: { 'fill-color': color, 'fill-opacity': st.fillOpacity ?? 0.3 } }, beforeId);
      map.addLayer({ id: lid(l, 'line'), type: 'line', source: src, layout: vis, paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 17, 1.6] } }, beforeId);
      map.addLayer({
        id: lid(l, 'label'), type: 'symbol', source: src, minzoom: 13,
        filter: ['!', ['has', 'unnamed']],
        layout: { ...vis, 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-max-width': 9 },
        paint: { 'text-color': color, 'text-halo-color': halo, 'text-halo-width': 1.6 },
      });
      continue;
    }
    if (l.geometry === 'route') {
      map.addLayer({
        id: lid(l, 'line'), type: 'line', source: src, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { ...vis, 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 16, 4], 'line-opacity': 0.8, ...(st.dasharray ? { 'line-dasharray': st.dasharray } : {}) },
      }, beforeId);
    }
    const isStop = l.geometry === 'route';
    map.addLayer({
      id: lid(l, 'pt'), type: 'symbol', source: src,
      minzoom: l.minZoom ?? 0,
      filter: ['==', ['geometry-type'], 'Point'],
      layout: {
        ...vis,
        'icon-image': `shape-${st.shape || 'circle'}`,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 11, (st.radius ?? 6) / 9, 17, (st.radius ?? 7) / 7],
        'icon-allow-overlap': true,
        'icon-pitch-alignment': 'viewport',
        ...(isStop ? { 'text-field': ['to-string', ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 10, 'text-allow-overlap': true } : {}),
      },
      paint: { 'icon-color': color, 'icon-halo-color': halo, 'icon-halo-width': 1.5, ...(isStop ? { 'text-color': halo } : {}) },
    });
    if (l.search !== false) {
      map.addLayer({
        id: lid(l, 'label'), type: 'symbol', source: src, minzoom: 15.5,
        filter: ['==', ['geometry-type'], 'Point'],
        layout: { ...vis, 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true },
        paint: { 'text-color': labelColor, 'text-halo-color': halo, 'text-halo-width': 1.6 },
      });
    }
  }
}

const partsOf = (l) => ['fill', 'line', 'pt', 'label'].map((p) => lid(l, p));

/** Видимост и филтър на маршрута според T.on и T.route. */
export function applyThemes(map, T) {
  for (const l of T.layers) {
    const on = T.on.has(l.id);
    for (const id of partsOf(l)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (l.geometry === 'route') {
      const geom = (t) => ['==', ['geometry-type'], t];
      const byRoute = T.route ? ['==', ['get', 'route_name'], T.route] : true;
      map.setFilter(lid(l, 'line'), ['all', geom('LineString'), byRoute]);
      map.setFilter(lid(l, 'pt'), ['all', geom('Point'), byRoute]);
      map.setFilter(lid(l, 'label'), ['all', geom('Point'), byRoute]);
    }
  }
}

/** Слоевете, по които се цели с мишката, отгоре надолу. */
export function hitLayers(map, T) {
  const ids = [];
  for (const l of [...T.layers].reverse()) {
    if (!T.on.has(l.id)) continue;
    ['pt', 'line', 'fill'].forEach((p) => { const id = lid(l, p); if (map.getLayer(id)) ids.push(id); });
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
export function keyEl(l) {
  const k = el('span', `key key--shape key--${(l.style && l.style.shape) || 'circle'}`);
  k.style.setProperty('--faith', `var(${l.group.color})`);
  k.setAttribute('aria-hidden', 'true');
  return k;
}

export function buildPanel(root, T, onChange) {
  for (const g of T.groups) {
    const fs = el('fieldset', 'group');
    const legend = el('legend', 'group__legend');
    const major = switchEl(g.title, { group: g.id });
    major.label.classList.add('switch--major');
    legend.append(major.label);
    fs.append(legend);
    const body = el('div', 'group__body');
    body.style.borderLeftColor = `var(${g.color})`;
    const subs = g.layers.map((l) => {
      const s = switchEl(l.title, { theme: l.id }, keyEl(l));
      if (l.minZoom) s.label.title = 'Вижда се при приближаване';
      body.append(s.label);
      return s.input;
    });
    if (g.filter) {
      const wrap = el('label', 'select');
      wrap.append(el('span', null, g.filter.label));
      const sel = el('select');
      sel.append(new Option(g.filter.all, ''));
      const names = [...new Set(g.layers.flatMap((l) => l.data.features.filter((f) => f.properties.line).map((f) => f.properties[g.filter.field])))];
      names.sort((a, b) => a.localeCompare(b, 'bg')).forEach((n) => sel.append(new Option(n, n)));
      sel.addEventListener('change', () => { T.route = sel.value; if (sel.value) subs.forEach((i) => { i.checked = true; }); sync(); });
      wrap.append(sel);
      body.append(wrap);
      T.routeSelect = sel;
    }
    fs.append(body);
    root.append(fs);

    const sync = () => {
      major.input.checked = subs.some((i) => i.checked);
      body.classList.toggle('is-off', !major.input.checked);
      g.layers.forEach((l, k) => (subs[k].checked ? T.on.add(l.id) : T.on.delete(l.id)));
      onChange(g);
    };
    major.input.addEventListener('change', () => { subs.forEach((i) => { i.checked = major.input.checked; }); sync(); });
    subs.forEach((i) => i.addEventListener('change', sync));
    g.sync = sync;
    g.inputs = subs;
    // начално състояние от каталога (`visible`, както в webgis-kit)
    g.layers.forEach((l, k) => { subs[k].checked = !!l.visible; if (l.visible) T.on.add(l.id); });
    major.input.checked = subs.some((i) => i.checked);
    body.classList.toggle('is-off', !major.input.checked);
  }
}

/** Включва слоя (например при избор от търсачката), както showLayerOnSearch в webgis-kit. */
export function ensureOn(T, l) {
  if (T.on.has(l.id)) return;
  const k = l.group.layers.indexOf(l);
  l.group.inputs[k].checked = true;
  l.group.sync();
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
