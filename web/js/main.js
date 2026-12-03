// София Туризъм: MapLibre карта + three.js слой със стилизираните модели на храмовете.
import * as THREE from 'three';
import { makeProjector, cssVar, fromCenter, metres } from './geom.js?v=20261203b';
import * as TH from './layers.js?v=20261203b';
import { buildTemple, addLights } from './temple.js?v=20261203b';
import { buildCity } from './city.js?v=20261203b';

const maplibregl = window.maplibregl;
if (location.hash.startsWith('#hram-')) history.scrollRestoration = 'manual';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

const ORIGIN = [23.3225, 42.6965]; // център на сцената (пл. „Св. Неделя“)
const HOME = { center: [23.33277, 42.69582], zoom: 17.35, pitch: 62, bearing: -30 }; // Ал. Невски
const heroPadding = () => (innerWidth > 900 ? { left: innerWidth * 0.45, bottom: innerHeight * 0.18, top: 60, right: 0 } : { top: 40, bottom: innerHeight * 0.45, left: 0, right: 0 });

const C = {
  land: cssVar('--map-land'), land2: cssVar('--map-land-2'), park: cssVar('--map-park'), water: cssVar('--map-water'),
  road: cssVar('--map-road'), roadMajor: cssVar('--map-road-major'), label: cssVar('--map-label'), halo: cssVar('--map-halo'),
  temple: cssVar('--map-temple'), templeSel: cssVar('--map-temple-selected'),
  context: cssVar('--map-context'), contextTop: cssVar('--map-context-top'), edge: cssVar('--map-edge'),
  faith: { orthodox: cssVar('--faith-orthodox'), catholic: cssVar('--faith-catholic'), islam: cssVar('--faith-islam'), jewish: cssVar('--faith-jewish') },
};
const FAITH = { orthodox: 'Православен храм', catholic: 'Католически храм', islam: 'Джамия', jewish: 'Синагога' };
const faithColor = ['match', ['get', 'faith'], 'catholic', C.faith.catholic, 'islam', C.faith.islam, 'jewish', C.faith.jewish, C.faith.orthodox];

/** Кратко съобщение за екранния четец (вместо aria-live върху целия панел). */
const announce = (text) => { const s = $('#sr-status'); s.textContent = ''; requestAnimationFrame(() => { s.textContent = text; }); };
/** Само http(s), mailto и tel: адресите идват от данните и не трябва да могат да носят javascript:. */
const safeHref = (u) => (typeof u === 'string' && /^(https?:|mailto:|tel:)/i.test(u.trim()) ? u.trim() : '');

const state = { data: null, context: null, selected: -1, hover: -1, hoverKey: '', poi: null, exploring: false, baseLabels: [], faiths: new Set(Object.keys(FAITH)) };

/* ---------- данни ---------- */
const [data, context, themes] = await Promise.all([
  fetch('data/hramove.json').then((r) => r.json()),
  fetch('data/hramove_context.json').then((r) => r.json()),
  TH.loadThemes(), // тематичните слоеве от data/layers.json; без тях остават само храмовете
]);
// снимки и атрибути от Wikidata / Wikimedia Commons (scripts/fetch_wikidata.py); без тях страницата пак работи
const wiki = await fetch('data/hramove_wiki.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
state.data = data;
state.context = context;
const temples = data.features;

const templePoints = {
  type: 'FeatureCollection',
  features: temples.map((t, i) => ({ type: 'Feature', id: i, properties: { i, name: t.name, faith: t.faith }, geometry: { type: 'Point', coordinates: [t.lon, t.lat] } })),
};
const templeFootprints = {
  type: 'FeatureCollection',
  features: temples.filter((t) => t.building).map((t) => ({
    type: 'Feature', id: temples.indexOf(t), properties: { i: temples.indexOf(t), faith: t.faith },
    geometry: { type: 'Polygon', coordinates: t.building.rings },
  })),
};

/* ---------- карта ---------- */
// Без WebGL няма карта: казваме го и пращаме към списъка, вместо празно поле.
const probe = document.createElement('canvas');
if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) {
  $('#map-fallback').hidden = false;
  throw new Error('WebGL не се поддържа');
}

// Базовата карта е единствената външна услуга. Ако OpenFreeMap не отговори, храмовете и слоевете
// пак се показват върху празна подложка (собствените данни не зависят от чужд сървър).
const BASE_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': C.land } }],
};
const style = await fetch(BASE_STYLE, { signal: AbortSignal.timeout(8000) })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
  .catch(() => FALLBACK_STYLE);

// Интерфейсът на MapLibre на български (WCAG 3.1.2: език на частите)
const LOCALE = {
  'Map.Title': 'Интерактивна 3D карта на храмовете в София. Същите обекти са в търсачката на картата и в списъка под нея.',
  'NavigationControl.ZoomIn': 'Приближи', 'NavigationControl.ZoomOut': 'Отдалечи', 'NavigationControl.ResetBearing': 'Завърти на север',
  'AttributionControl.ToggleAttribution': 'Покажи източниците на картата', 'AttributionControl.MapFeedback': 'Обратна връзка за картата',
  'FullscreenControl.Enter': 'На цял екран', 'FullscreenControl.Exit': 'Изход от цял екран',
  'GeolocateControl.FindMyLocation': 'Покажи къде съм', 'GeolocateControl.LocationNotAvailable': 'Местоположението не е достъпно',
  'Popup.Close': 'Затвори', 'Marker.Title': 'Маркер', 'LogoControl.Title': 'Лого на MapLibre',
  'ScaleControl.Meters': 'м', 'ScaleControl.Kilometers': 'км',
  'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + колелцето приближава картата',
  'CooperativeGesturesHandler.MacHelpText': '⌘ + колелцето приближава картата',
  'CooperativeGesturesHandler.MobileHelpText': 'Местете картата с два пръста',
};

const map = new maplibregl.Map({
  container: 'map',
  style,
  ...HOME,
  maxPitch: 75,
  antialias: true,
  scrollZoom: false,
  attributionControl: { compact: true },
  locale: LOCALE,
});
map.setPadding(heroPadding());
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 120 }), 'bottom-right');

function recolorBase() {
  for (const l of map.getStyle().layers) {
    const id = l.id.toLowerCase();
    const set = (p, v) => { try { map.setPaintProperty(l.id, p, v); } catch { /* слой без това свойство */ } };
    if (l.type === 'background') set('background-color', C.land);
    else if (l.type === 'fill') {
      if (id.includes('water')) set('fill-color', C.water);
      else if (/park|wood|grass|landcover|forest|garden|cemetery/.test(id)) set('fill-color', C.park);
      else if (id.includes('building')) map.setLayoutProperty(l.id, 'visibility', 'none');
      else if (/landuse|residential/.test(id)) set('fill-color', C.land2);
    } else if (l.type === 'fill-extrusion') map.setLayoutProperty(l.id, 'visibility', 'none');
    else if (l.type === 'line') {
      if (id.includes('water') || id.includes('river')) set('line-color', C.water);
      else if (/motorway|trunk|primary|major/.test(id)) set('line-color', C.roadMajor);
      else if (/road|street|highway|path|minor|service|tunnel|bridge|rail/.test(id)) set('line-color', C.road);
      else if (id.includes('boundary')) set('line-color', C.road);
    } else if (l.type === 'symbol') {
      state.baseLabels.push(l.id);
      // OpenFreeMap пише „латиница + кирилица“ (November 15th 15-ти ноември); за българската публика само на български
      if (l.layout?.['text-field'] && !/shield/.test(id)) {
        map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:bg'], ['get', 'name'], ['get', 'name_en']]);
      }
      set('text-color', C.label);
      set('text-halo-color', C.halo);
      if (/poi/.test(id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    }
  }
}

/* ---------- three.js слой ---------- */
const origin = maplibregl.MercatorCoordinate.fromLngLat(ORIGIN, 0);
const mScale = origin.meterInMercatorCoordinateUnits();
const project = makeProjector(...ORIGIN);

/** Контурът на сградата в локални метри спрямо центроида ѝ. */
const localRing = (b) => { const p = makeProjector(...b.centroid); return b.rings[0].map(p); };
const models = temples.map((t) => (t.building ? buildTemple(localRing(t.building), t) : null));

/** MapLibre custom layer със собствена three.js сцена, в метри спрямо ORIGIN. */
function threeLayer(id, populate) {
  return {
    id, type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      this.map = m;
      this.camera = new THREE.Camera();
      this.scene = new THREE.Scene();
      this.renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      this.renderer.autoClear = false;
      addLights(this.scene, this.renderer).then(() => m.triggerRepaint());
      populate(this.scene);
    },
    render(gl, args) {
      const raw = args && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
      const m = new THREE.Matrix4().fromArray(raw);
      const l = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z).scale(new THREE.Vector3(mScale, -mScale, mScale));
      this.camera.projectionMatrix = m.multiply(l);
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
    },
  };
}

const templeLayer = Object.assign(threeLayer('temples-3d', (scene) => {
  temples.forEach((t, i) => {
    const g = models[i];
    if (!g) return;
    const [x, y] = project(t.building.centroid);
    g.position.set(x, y, 0);
    scene.add(g);
  });
}), {
  restyle() {
    models.forEach((g, i) => { if (g) g.visible = state.faiths.has(temples[i].faith); });
    this.map?.triggerRepaint();
  },
});
const cityLayer = threeLayer('context', (scene) => scene.add(buildCity(context, project)));

/* ---------- слоеве ---------- */
// Слоевете се добавят веднага щом стилът е готов, без да чакат плочките на основата:
// храмовете и околните сгради са локални данни и се виждат преди картата отдолу.
map.once('style.load', () => {
  recolorBase();

  map.addSource('temple-footprints', { type: 'geojson', data: templeFootprints });
  map.addSource('temple-points', { type: 'geojson', data: templePoints });

  map.addLayer(cityLayer);
  map.addLayer({ id: 'temple-hit', type: 'fill', source: 'temple-footprints', paint: { 'fill-color': C.temple, 'fill-opacity': 0 } });
  map.addLayer({
    id: 'temples-outline', type: 'line', source: 'temple-footprints',
    paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'selected'], false], C.templeSel, faithColor],
      'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 4, ['boolean', ['feature-state', 'hover'], false], 3, 1.6],
    },
  });
  map.addLayer(templeLayer);
  map.addLayer({
    id: 'temples-points', type: 'circle', source: 'temple-points',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 5, 16, 7, 19, 9],
      'circle-color': faithColor,
      'circle-stroke-color': ['case', ['boolean', ['feature-state', 'selected'], false], C.templeSel, C.halo],
      'circle-stroke-width': ['case', ['boolean', ['feature-state', 'selected'], false], 4, 2],
      'circle-pitch-alignment': 'map',
    },
  });
  map.addLayer({
    id: 'temples-labels', type: 'symbol', source: 'temple-points',
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14],
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
    },
    paint: { 'text-color': C.templeSel, 'text-halo-color': C.halo, 'text-halo-width': 2 },
  });

  if (themes) {
    TH.addThemeLayers(map, themes, { beforeId: 'context', labelColor: C.label, halo: C.halo });
    // избраният обект: пръстен около точката или очертание на парка/маршрута
    map.addSource('th-selected', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'th-selected-line', type: 'line', source: 'th-selected', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': C.templeSel, 'line-width': 3.5 } });
    map.addLayer({ id: 'th-selected-pt', type: 'circle', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': C.templeSel, 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    TH.buildPanel($('#theme-layers'), themes, () => { TH.applyThemes(map, themes); renderFinder($('#q').value); });
    TH.applyThemes(map, themes);
  }

  applyLayerToggles();
  wireMapEvents();
  orbitBtn.hidden = false;
  setOrbitPaused(orbitPaused);
  const fromHash = location.hash.match(/^#hram-(\d+)/);
  if (fromHash) {
    const i = temples.findIndex((t) => String(t.id) === fromHash[1]);
    if (i >= 0) { enterExplore(false); select(i); }
  }
  const poiHash = location.hash.match(/^#obekt-([a-z_]+)-(\d+)/);
  if (poiHash && themes?.byId[poiHash[1]]) {
    const l = themes.byId[poiHash[1]];
    const f = l.data.features.find((x) => String(x.id) === poiHash[2]);
    if (f) { enterExplore(false); openPoi(l, f); }
  }
});

const LAYER_IDS = {
  'temples-3d': ['temples-3d'],
  'temples-points': ['temples-points', 'temples-labels'],
  'temples-outline': ['temples-outline'],
  context: ['context'],
};
function setVis(ids, on) { ids.forEach((id) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')); }

function applyLayerToggles() {
  const all = $('#lyr-temples').checked;
  $('#temples-sub').classList.toggle('is-off', !all);
  document.querySelectorAll('#temples-sub input').forEach((el) => { el.disabled = !all; });
  state.faiths = new Set([...document.querySelectorAll('[data-faith]')].filter((el) => el.checked).map((el) => el.dataset.faith));
  const filter = ['in', ['get', 'faith'], ['literal', [...state.faiths]]];
  ['temples-points', 'temples-labels', 'temples-outline', 'temple-hit'].forEach((id) => map.getLayer(id) && map.setFilter(id, filter));
  document.querySelectorAll('[data-layer]').forEach((el) => {
    const key = el.dataset.layer;
    const on = el.checked && (key.startsWith('temples') ? all : true);
    if (key === 'basemap-labels') setVis(state.baseLabels.filter((id) => !/poi/.test(id)), el.checked);
    else setVis(LAYER_IDS[key], on);
  });
  setVis(['temple-hit'], all);
  templeLayer.restyle();
  renderFinder($('#q').value);
}
document.querySelectorAll('#layers input[type=checkbox]').forEach((el) => el.addEventListener('change', applyLayerToggles));

/* ---------- взаимодействие с картата ---------- */
let popup;
function tipEl(title, sub, photo) {
  const tip = document.createElement('div');
  if (photo?.src) {
    const im = document.createElement('img'); im.src = photo.src; im.alt = ''; im.width = 220; im.height = Math.round((220 * photo.height) / photo.width);
    tip.append(im);
  }
  const s = document.createElement('strong'); s.textContent = title;
  const sp = document.createElement('span'); sp.textContent = sub;
  tip.append(s, sp);
  return tip;
}
const visibleOnly = (ids) => ids.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');

/** Какво има под курсора: първо храмовете, после тематичните слоеве. */
function pick(point) {
  const t = map.queryRenderedFeatures(point, { layers: visibleOnly(['temple-hit', 'temples-points']) })[0];
  if (t) return { temple: t.properties.i };
  if (!themes) return null;
  const f = map.queryRenderedFeatures(point, { layers: TH.hitLayers(map, themes) })[0];
  if (!f) return null;
  const l = TH.layerOfHit(themes, f);
  const src = l.data.features.find((x) => x.id === f.id) || f;
  return { layer: l, f: src };
}

function wireMapEvents() {
  popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'tip' });
  map.on('mousemove', (e) => {
    const hit = pick(e.point);
    map.getCanvas().style.cursor = hit ? 'pointer' : '';
    const i = hit?.temple ?? -1;
    if (i !== state.hover) {
      if (state.hover >= 0) mark(state.hover, 'hover', false);
      state.hover = i;
      if (i >= 0) mark(i, 'hover', true);
    }
    const key = !hit ? '' : hit.layer ? `${hit.layer.id}:${hit.f.id}` : `t:${i}`;
    if (key === state.hoverKey) return;
    state.hoverKey = key;
    if (!hit) { popup.remove(); return; }
    if (hit.layer) {
      const p = hit.f.properties;
      const sub = p.line ? 'Маршрут' : p.n ? `${hit.layer.one}, спирка ${p.n} от ${p.stops}` : p.note ? `${hit.layer.one}, ${p.note}` : hit.layer.one;
      popup.setLngLat(p.line ? e.lngLat : TH.anchorOf(hit.f)).setDOMContent(tipEl(p.line ? p.route_name : p.name, sub)).addTo(map);
    } else {
      const t = temples[i];
      popup.setLngLat(t.building ? t.building.centroid : [t.lon, t.lat]).setDOMContent(tipEl(t.name, FAITH[t.faith], wiki[t.id]?.photo)).addTo(map);
    }
  });
  map.on('mouseout', () => { if (state.hover >= 0) mark(state.hover, 'hover', false); state.hover = -1; state.hoverKey = ''; popup.remove(); });
  map.on('click', (e) => {
    const hit = pick(e.point);
    if (!hit) return;
    if (!state.exploring) enterExplore(false);
    if (hit.layer) openPoi(hit.layer, hit.f);
    else select(hit.temple);
  });
}

function mark(i, key, val) {
  map.setFeatureState({ source: 'temple-points', id: i }, { [key]: val });
  if (temples[i].building) map.setFeatureState({ source: 'temple-footprints', id: i }, { [key]: val });
}

/* бавно обикаляне в началото; спира се с бутон (WCAG 2.2.2) и не тръгва при „по-малко движение“ */
let orbitRaf = 0;
let orbitPaused = reduced;
const orbitBtn = $('#orbit-toggle');
function setOrbitPaused(p) {
  orbitPaused = p;
  orbitBtn.dataset.paused = String(p);
  orbitBtn.querySelector('span').textContent = p ? 'Пусни въртенето' : 'Спри въртенето';
  if (p) stopOrbit(); else if (!state.exploring) startOrbit();
}
orbitBtn.addEventListener('click', () => setOrbitPaused(!orbitPaused));
function startOrbit() {
  if (orbitPaused) return;
  cancelAnimationFrame(orbitRaf);
  let last = performance.now();
  const step = (now) => {
    if (state.exploring) return;
    map.setBearing(map.getBearing() + (now - last) * 0.0016);
    last = now;
    orbitRaf = requestAnimationFrame(step);
  };
  orbitRaf = requestAnimationFrame(step);
}
function stopOrbit() { cancelAnimationFrame(orbitRaf); }
// докосване на картата в началото спира въртенето и бутонът го показва
['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.getCanvasContainer().addEventListener(ev, () => (state.exploring ? stopOrbit() : setOrbitPaused(true)), { passive: true }));

/* ---------- режим „карта“ ---------- */
function enterExplore(focus = true) {
  state.exploring = true;
  stopOrbit();
  document.body.classList.add('is-exploring');
  $('#layers').hidden = false;
  map.scrollZoom.enable();
  map.easeTo({ padding: { left: 0, bottom: 0, top: 0, right: 0 }, duration: reduced ? 0 : 900 });
  $('#stage').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  if (focus) $('#lyr-temples').focus({ preventScroll: true });
}
function exitExplore() {
  state.exploring = false;
  closeDetail();
  closePoi();
  document.body.classList.remove('is-exploring');
  $('#layers').hidden = true;
  map.scrollZoom.disable();
  map.flyTo({ ...HOME, padding: heroPadding(), duration: reduced ? 0 : 1600 });
  map.once('moveend', () => !state.exploring && startOrbit());
  document.querySelector('.hero [data-explore]').focus({ preventScroll: true });
}
document.querySelectorAll('[data-explore]').forEach((b) => b.addEventListener('click', () => enterExplore()));
$('#exit-explore').addEventListener('click', exitExplore);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !state.exploring) return;
  if (state.poi) closePoi(); else if (state.selected >= 0) closeDetail(); else exitExplore();
});

/* ---------- избор и детайли ---------- */
const fmt = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });
const METHOD = { inside: 'точката на обекта е в контура ѝ', address: 'по адреса, на {d} м от точката', nearest: 'най-близката, на {d} м от точката', none: 'не е намерена' };
const roman = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');

function select(i) {
  const t = temples[i];
  if (!t) return;
  closePoi(false);
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = i;
  mark(i, 'selected', true);

  const b = t.building;
  const model = models[i];
  const tag = $('#d-faith');
  tag.textContent = FAITH[t.faith];
  tag.className = `tag tag--${t.faith}`;
  $('#d-name').textContent = t.name;
  $('#d-addr').textContent = t.address;
  $('#d-desc').textContent = t.description;
  $('#d-hist').textContent = t.history || '';
  $('#d-hist').closest('details').hidden = !t.history;
  const src = $('#d-src');
  src.href = safeHref(t.url) || 'https://visitsofia.bg'; src.hidden = !safeHref(t.url);
  $('#d-route').href = `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking`;

  const facts = $('#d-facts');
  facts.replaceChildren();
  const add = (list, dt, dd, cls = '') => {
    const d = document.createElement('div'); if (cls.includes('wide')) d.className = 'wide';
    const a = document.createElement('dt'); a.textContent = dt;
    const v = document.createElement('dd'); v.textContent = dd; if (cls.includes('figure')) v.className = 'figure';
    d.append(a, v); list.append(d);
  };
  const w = wiki[t.id] || {};
  if (w.built) add(facts, 'Основан', w.built < 1500 ? `${roman(Math.ceil(w.built / 100))} век` : `${w.built} г.`, 'figure');
  if (model) add(facts, 'Височина, прибл.', `${model.userData.height} м`, 'figure');
  add(facts, 'От пл. „Св. Неделя“', fromCenter(t.lon, t.lat), 'wide');
  if (w.architects?.length) add(facts, w.architects.length > 1 ? 'Архитекти' : 'Архитект', w.architects.join(', '), 'wide');
  if (w.styles?.length) add(facts, 'Стил', w.styles.join(', '), 'wide');
  if (w.heritage?.length) add(facts, 'Статут', w.heritage.join(', '), 'wide');

  // снимка от Wikimedia Commons с автор и лиценз
  const fig = $('#d-photo');
  const ph = w.photo;
  fig.hidden = !ph?.src;
  if (ph?.src) {
    let img = fig.querySelector('img');
    if (!img) { img = document.createElement('img'); img.decoding = 'async'; fig.prepend(img); }
    img.src = ph.src; img.width = ph.width; img.height = ph.height; img.alt = t.name;
    const cap = $('#d-credit');
    const a = document.createElement('a'); a.href = safeHref(ph.page) || '#sources'; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = `Снимка: ${ph.author || 'Wikimedia Commons'}${ph.license ? `, ${ph.license}` : ''}`;
    cap.replaceChildren(a);
  }
  const links = $('#d-links');
  links.replaceChildren();
  [[safeHref(w.wikipedia), 'Статия в Уикипедия'], [safeHref(w.website), 'Официален сайт']].forEach(([href, text]) => {
    if (!href) return;
    const li = document.createElement('li'); const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; li.append(a); links.append(li);
  });

  const data = $('#d-data');
  data.replaceChildren();
  if (b) {
    add(data, 'Застроена площ', `${fmt(b.area)} м²`);
    add(data, 'Етажи по кадастъра', String(b.floors));
    add(data, 'Кадастрален идентификатор', b.cadnum, 'wide');
    add(data, 'Сградата е намерена', METHOD[t.match.method].replace('{d}', fmt(t.match.distance)), 'wide');
    if (w.wikidata) add(data, 'Wikidata', w.wikidata, 'wide');
  } else add(data, 'Сграда', 'не е намерена в кадастъра', 'wide');

  $('#detail').hidden = false;
  document.body.classList.add('has-detail');
  $('#detail').scrollTop = 0;
  announce(`${t.name}, ${FAITH[t.faith]}. Описанието е отворено.`);

  if (b) {
    const w = window.innerWidth;
    const h = model ? model.userData.height : 10;
    map.flyTo({
      center: b.centroid, zoom: Math.min(18.6, 19.7 - Math.log2(Math.max(20, Math.sqrt(b.area), h * 1.2) / 14)),
      pitch: 60, bearing: map.getBearing() + 25,
      padding: w > 900 ? { left: 380, right: 440, top: 60, bottom: 20 } : { top: 40, bottom: 40, left: 10, right: 10 },
      duration: reduced ? 0 : 2200, essential: true,
    });
  }
  document.querySelectorAll('#finder-list button').forEach((el) => el.setAttribute('aria-current', String(Number(el.dataset.i) === i)));
  history.replaceState(null, '', `#hram-${t.id}`);
}
function closeDetail() {
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = -1;
  $('#detail').hidden = true;
  document.body.classList.remove('has-detail');
  document.querySelectorAll('#finder-list button').forEach((el) => el.setAttribute('aria-current', 'false'));
  if (location.hash.startsWith('#hram-')) history.replaceState(null, '', location.pathname);
}
$('#d-close').addEventListener('click', closeDetail);
$('#d-prev').addEventListener('click', () => select((state.selected - 1 + temples.length) % temples.length));
$('#d-next').addEventListener('click', () => select((state.selected + 1) % temples.length));

/* ---------- обект от тематичен слой ---------- */
const KM = (m) => (m >= 1000 ? `${fmt(m / 1000)} км` : `${Math.round(m)} м`);
function factList(dl, rows) {
  dl.replaceChildren();
  for (const [dt, dd, wide] of rows) {
    if (!dd) continue;
    const d = document.createElement('div'); if (wide) d.className = 'wide';
    const a = document.createElement('dt'); a.textContent = dt;
    const v = document.createElement('dd'); v.textContent = dd;
    d.append(a, v); dl.append(d);
  }
  dl.hidden = !dl.children.length;
}
function linkLi(href, text) {
  href = safeHref(href) || '#';
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = href; a.textContent = text;
  if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
  li.append(a);
  return li;
}

function openPoi(l, f) {
  if (state.selected >= 0) { mark(state.selected, 'selected', false); state.selected = -1; $('#detail').hidden = true; }
  TH.ensureOn(themes, l);
  state.poi = { l, f };
  const p = f.properties;
  const F = themes.catalog.fields;
  const route = p.line || p.route_id != null;
  const at = p.line ? TH.stopsOf(l, p.route_id)[0]?.geometry.coordinates || TH.anchorOf(f) : TH.anchorOf(f);

  const tag = $('#p-kind');
  tag.textContent = p.line ? (l.id === 'marshruti' ? 'Туристически маршрут' : 'Поклоннически път') : l.one;
  $('#poi').style.setProperty('--faith', `var(${l.group.color})`);
  $('#p-name').textContent = p.line ? p.route_name : p.name;
  $('#p-addr').textContent = p.address || '';
  $('#p-addr').hidden = !p.address;

  const rows = [];
  if (p.line) {
    const stops = TH.stopsOf(l, p.route_id);
    const len = stops.reduce((s, x, k) => (k ? s + metres(stops[k - 1].geometry.coordinates, x.geometry.coordinates) : 0), 0);
    rows.push(['Спирки', String(stops.length)], ['Дължина по права', KM(len)]);
    rows.push(['Начало', fromCenter(...at), true]);
  } else {
    if (p.n) rows.push(['Спирка', `${p.n} от ${p.stops}`]);
    for (const k of ['kind', 'area', 'trees', 'opening_hours', 'price_range', 'seating_capacity', 'district', 'public_transport']) {
      rows.push([F[k], p[k], !['kind', 'area', 'seating_capacity', 'district'].includes(k)]);
    }
    rows.push(['От пл. „Св. Неделя“', fromCenter(...at), true]);
  }
  factList($('#p-facts'), rows);

  $('#p-route').href = `https://www.google.com/maps/dir/?api=1&destination=${at[1]},${at[0]}&travelmode=walking`;
  const site = $('#p-site');
  const web = safeHref(p.website);
  site.hidden = !web;
  if (web) site.href = web;
  const links = $('#p-links');
  links.replaceChildren();
  if (p.phone) links.append(linkLi(`tel:${p.phone.replace(/[^\d+]/g, '')}`, p.phone));
  if (p.email && /^[^\s@:]+@[^\s@]+$/.test(p.email)) links.append(linkLi(`mailto:${p.email}`, p.email));
  links.hidden = !links.querySelector('a');

  const desc = p.line ? null : p.description;
  $('#p-desc').textContent = desc || '';
  $('#p-desc').hidden = !desc;
  $('#p-hist').textContent = p.history || '';
  $('#p-hist-box').hidden = !p.history;

  // маршрутът, от който е спирката: описание и всички спирки по ред
  const trip = $('#p-trip');
  trip.hidden = !route;
  if (route) {
    const stops = TH.stopsOf(l, p.route_id);
    $('#p-trip-name').textContent = p.line ? 'Спирки по маршрута' : p.route_name;
    $('#p-trip-desc').textContent = (p.line ? stops[0]?.properties.route_description : p.route_description) || '';
    $('#p-stops').replaceChildren(...stops.map((x) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = x.properties.name || `Спирка ${x.properties.n}`;
      b.setAttribute('aria-current', String(x === f));
      b.addEventListener('click', () => openPoi(l, x));
      li.append(b);
      return li;
    }));
    const line = l.data.features.find((x) => x.properties.line && x.properties.route_id === p.route_id);
    $('#p-trip-all').hidden = !line || !!p.line;
    $('#p-trip-all').onclick = () => line && openPoi(l, line);
  }

  map.getSource('th-selected').setData({ type: 'FeatureCollection', features: [f] });
  $('#poi').hidden = false;
  document.body.classList.add('has-detail');
  $('#poi').scrollTop = 0;
  announce(`${p.line ? p.route_name : p.name}, ${tag.textContent}. Описанието е отворено.`);

  const w = window.innerWidth;
  const padding = w > 900 ? { left: 380, right: 440, top: 60, bottom: 20 } : { top: 40, bottom: 40, left: 10, right: 10 };
  if (f.geometry.type === 'Point') {
    map.flyTo({ center: at, zoom: Math.max(map.getZoom(), 16.5), pitch: 55, padding, duration: reduced ? 0 : 1800, essential: true });
  } else {
    // fitBounds събира своето отстояние с текущото на картата, затова то се задава веднъж тук
    map.setPadding(padding);
    map.fitBounds(TH.boundsOf(f), { padding: 40, maxZoom: 17, pitch: p.line ? 30 : 50, bearing: map.getBearing(), duration: reduced ? 0 : 1800 });
  }
  history.replaceState(null, '', `#obekt-${l.id}-${f.id}`);
  document.querySelectorAll('#finder-list button').forEach((el) => el.setAttribute('aria-current', String(el.dataset.key === `${l.id}:${f.id}`)));
}
function closePoi(hide = true) {
  if (!state.poi) return;
  state.poi = null;
  map.getSource('th-selected')?.setData({ type: 'FeatureCollection', features: [] });
  $('#poi').hidden = true;
  if (hide) document.body.classList.remove('has-detail');
  if (location.hash.startsWith('#obekt-')) history.replaceState(null, '', location.pathname);
}
$('#p-close').addEventListener('click', () => closePoi());

/* ---------- търсачка в панела ---------- */
const order = temples.map((t, i) => i).sort((a, b) => temples[a].name.localeCompare(temples[b].name, 'bg'));
function finderRow(text, key, onPick, current) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.dataset.key = key; btn.setAttribute('aria-current', String(current));
  const n = document.createElement('span'); n.textContent = text;
  btn.append(n);
  btn.addEventListener('click', onPick);
  li.append(btn);
  return { li, btn };
}
/** Една търсачка за храмовете и всички тематични слоеве (като attribute-search в webgis-kit). */
function renderFinder(q = '') {
  const list = $('#finder-list');
  const needle = TH.norm(q.trim());
  const templesOn = $('#lyr-temples').checked;
  const rows = [];
  order.filter((i) => (needle ? true : templesOn && state.faiths.has(temples[i].faith))
    && TH.norm(`${temples[i].name} ${temples[i].address} храм ${FAITH[temples[i].faith]}`).includes(needle)).forEach((i) => {
    const { li, btn } = finderRow(temples[i].name, `t:${i}`, () => select(i), i === state.selected);
    btn.dataset.i = i;
    const h = document.createElement('span'); h.className = `key key--${temples[i].faith}`; h.setAttribute('aria-label', FAITH[temples[i].faith]);
    btn.append(h);
    rows.push(li);
  });
  if (themes) {
    // без заявка: обектите на включените слоеве; със заявка: всички слоеве
    const hits = themes.items.filter((it) => (needle ? it.text.includes(needle) : themes.on.has(it.layer.id) && (!themes.route || it.f.properties.route_name === themes.route)));
    hits.sort((a, b) => a.f.properties.name.localeCompare(b.f.properties.name, 'bg'));
    for (const it of hits.slice(0, needle ? 60 : 200)) {
      const cur = !!state.poi && state.poi.f === it.f;
      const { li, btn } = finderRow(it.f.properties.name, `${it.layer.id}:${it.f.id}`, () => openPoi(it.layer, it.f), cur);
      const k = TH.keyEl(it.layer); k.removeAttribute('aria-hidden'); k.setAttribute('aria-label', it.layer.one);
      btn.append(k);
      rows.push(li);
    }
  }
  list.replaceChildren(...rows);
  if (!rows.length) {
    const li = document.createElement('li'); li.className = 'finder__empty';
    li.textContent = needle ? 'Нищо не отговаря на търсенето.' : 'Включи слой, за да видиш обектите му тук.';
    list.append(li);
  }
}
$('#q').addEventListener('input', (e) => renderFinder(e.target.value));
renderFinder();

/* ---------- регистърът под картата ---------- */
document.querySelectorAll('#index [data-id]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const i = temples.findIndex((t) => String(t.id) === btn.dataset.id);
    if (i < 0) return;
    enterExplore(false);
    select(i);
    $('#d-close').focus({ preventScroll: true });
  });
});
