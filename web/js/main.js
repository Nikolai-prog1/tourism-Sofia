// София Туризъм: MapLibre карта + three.js слой с екструзия на храмовете.
import * as THREE from 'three';
import { makeProjector, extrudeBuilding, cssVar } from './geom.js';
import { Viewer } from './viewer.js';

const maplibregl = window.maplibregl;
if (location.hash.startsWith('#hram-')) history.scrollRestoration = 'manual';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

const ORIGIN = [23.3225, 42.6965]; // център на сцената (пл. „Св. Неделя“)
const HOME = { center: [23.3262, 42.6958], zoom: 15.6, pitch: 58, bearing: -24 };
const heroPadding = () => (innerWidth > 900 ? { left: innerWidth * 0.4, bottom: innerHeight * 0.12, top: 40, right: 0 } : { top: 40, bottom: innerHeight * 0.45, left: 0, right: 0 });

const C = {
  land: cssVar('--map-land'), land2: cssVar('--map-land-2'), park: cssVar('--map-park'), water: cssVar('--map-water'),
  road: cssVar('--map-road'), roadMajor: cssVar('--map-road-major'), label: cssVar('--map-label'), halo: cssVar('--map-halo'),
  temple: cssVar('--map-temple'), templeHover: cssVar('--map-temple-hover'), templeSel: cssVar('--map-temple-selected'),
  context: cssVar('--map-context'), contextTop: cssVar('--map-context-top'), edge: cssVar('--map-edge'),
};

const state = { data: null, context: null, selected: -1, hover: -1, exag: 1, exploring: false, baseLabels: [] };

/* ---------- данни ---------- */
const [data, context] = await Promise.all([
  fetch('data/hramove.json').then((r) => r.json()),
  fetch('data/hramove_context.json').then((r) => r.json()),
]);
state.data = data;
state.context = context;
const temples = data.features;

const templePoints = {
  type: 'FeatureCollection',
  features: temples.map((t, i) => ({ type: 'Feature', id: i, properties: { i, name: t.name }, geometry: { type: 'Point', coordinates: [t.lon, t.lat] } })),
};
const templeFootprints = {
  type: 'FeatureCollection',
  features: temples.filter((t) => t.building).map((t) => ({
    type: 'Feature', id: temples.indexOf(t), properties: { i: temples.indexOf(t) },
    geometry: { type: 'Polygon', coordinates: t.building.rings },
  })),
};
const contextGeo = {
  type: 'FeatureCollection',
  features: context.map((b) => ({ type: 'Feature', properties: { h: b.h, f: b.f, t: b.t }, geometry: { type: 'Polygon', coordinates: b.r } })),
};

/* ---------- карта ---------- */
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/dark',
  ...HOME,
  maxPitch: 75,
  antialias: true,
  scrollZoom: false,
  attributionControl: { compact: true },
});
map.setPadding(heroPadding());
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

function recolorBase() {
  for (const l of map.getStyle().layers) {
    const id = l.id.toLowerCase();
    const set = (p, v) => { try { map.setPaintProperty(l.id, p, v); } catch { /* слой без това свойство */ } };
    if (l.type === 'background') set('background-color', C.land2);
    else if (l.type === 'fill') {
      if (id.includes('water')) set('fill-color', C.water);
      else if (/park|wood|grass|landcover|forest|garden|cemetery/.test(id)) set('fill-color', C.park);
      else if (id.includes('building')) map.setLayoutProperty(l.id, 'visibility', 'none');
      else set('fill-color', C.land);
    } else if (l.type === 'fill-extrusion') map.setLayoutProperty(l.id, 'visibility', 'none');
    else if (l.type === 'line') {
      if (id.includes('water') || id.includes('river')) set('line-color', C.water);
      else if (/motorway|trunk|primary|major/.test(id)) set('line-color', C.roadMajor);
      else if (/road|street|highway|path|minor|service|tunnel|bridge|rail/.test(id)) set('line-color', C.road);
      else if (id.includes('boundary')) set('line-color', C.road);
    } else if (l.type === 'symbol') {
      state.baseLabels.push(l.id);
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

const mats = {
  base: new THREE.MeshLambertMaterial({ color: C.temple, side: THREE.DoubleSide }),
  hover: new THREE.MeshLambertMaterial({ color: C.templeHover, side: THREE.DoubleSide }),
  sel: new THREE.MeshLambertMaterial({ color: C.templeSel, side: THREE.DoubleSide, emissive: C.temple, emissiveIntensity: 0.18 }),
  edge: new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.55 }),
  floor: new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.35 }),
};

const templeLayer = {
  id: 'temples-3d',
  type: 'custom',
  renderingMode: '3d',
  groups: [],
  onAdd(m, gl) {
    this.map = m;
    this.camera = new THREE.Camera();
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(-0.45, -0.8, 1.1);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(0.6, 0.5, 0.4);
    this.scene.add(fill);

    temples.forEach((t, i) => {
      if (!t.building) { this.groups[i] = null; return; }
      const g = extrudeBuilding(t.building.rings[0] ? t.building.rings : [], project, t.building, { fill: mats.base, edge: mats.edge, floor: mats.floor });
      g.userData.i = i;
      this.scene.add(g);
      this.groups[i] = g;
    });

    this.renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
  },
  render(gl, args) {
    const raw = args && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
    const m = new THREE.Matrix4().fromArray(raw);
    const l = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z).scale(new THREE.Vector3(mScale, -mScale, mScale));
    this.camera.projectionMatrix = m.multiply(l);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
  },
  restyle() {
    this.groups.forEach((g, i) => {
      if (!g) return;
      g.userData.mesh.material = i === state.selected ? mats.sel : i === state.hover ? mats.hover : mats.base;
      g.scale.z = state.exag;
    });
    this.map?.triggerRepaint();
  },
};

/* ---------- слоеве ---------- */
map.once('style.load', recolorBase);
map.on('load', () => {

  map.addSource('context', { type: 'geojson', data: contextGeo });
  map.addSource('temple-footprints', { type: 'geojson', data: templeFootprints });
  map.addSource('temple-points', { type: 'geojson', data: templePoints });

  map.addLayer({
    id: 'context', type: 'fill-extrusion', source: 'context',
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h'], 3, C.context, 30, C.contextTop],
      'fill-extrusion-height': ['*', ['get', 'h'], 1],
      'fill-extrusion-opacity': 0.82,
      'fill-extrusion-vertical-gradient': true,
    },
  });
  map.addLayer({ id: 'temple-hit', type: 'fill', source: 'temple-footprints', paint: { 'fill-color': C.temple, 'fill-opacity': 0 } });
  map.addLayer(templeLayer);
  map.addLayer({
    id: 'temples-outline', type: 'line', source: 'temple-footprints',
    paint: { 'line-color': C.temple, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 18, 1.6] },
  });
  map.addLayer({
    id: 'temples-points', type: 'circle', source: 'temple-points',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 6, 19, 8],
      'circle-color': ['case', ['boolean', ['feature-state', 'selected'], false], C.templeSel, C.temple],
      'circle-stroke-color': C.halo, 'circle-stroke-width': 2,
      'circle-pitch-alignment': 'map',
    },
  });
  map.addLayer({
    id: 'temples-labels', type: 'symbol', source: 'temple-points',
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14],
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
    },
    paint: { 'text-color': cssVar('--map-temple-selected'), 'text-halo-color': C.halo, 'text-halo-width': 1.6 },
  });

  wireMapEvents();
  if (!reduced) startOrbit();
  const fromHash = location.hash.match(/^#hram-(\d+)/);
  if (fromHash) {
    const i = temples.findIndex((t) => String(t.id) === fromHash[1]);
    if (i >= 0) { enterExplore(false); select(i); }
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
  document.querySelectorAll('[data-layer]').forEach((el) => {
    const key = el.dataset.layer;
    const on = el.checked && (key.startsWith('temples') ? all : true);
    if (key === 'basemap-labels') setVis(state.baseLabels.filter((id) => !/poi/.test(id)), el.checked);
    else setVis(LAYER_IDS[key], on);
  });
  setVis(['temple-hit'], all);
}
document.querySelectorAll('#layers input[type=checkbox]').forEach((el) => el.addEventListener('change', applyLayerToggles));

$('#exag').addEventListener('input', (e) => {
  state.exag = Number(e.target.value);
  $('#exag-out').value = `${state.exag}×`;
  if (map.getLayer('context')) map.setPaintProperty('context', 'fill-extrusion-height', ['*', ['get', 'h'], state.exag]);
  templeLayer.restyle();
  viewer.setExaggeration(state.exag);
});

/* ---------- взаимодействие с картата ---------- */
let popup;
function wireMapEvents() {
  popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'tip' });
  const hit = ['temple-hit', 'temples-points'];
  map.on('mousemove', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: hit.filter((id) => map.getLayoutProperty(id, 'visibility') !== 'none') })[0];
    const i = f ? f.properties.i : -1;
    map.getCanvas().style.cursor = f ? 'pointer' : '';
    if (i !== state.hover) {
      state.hover = i;
      templeLayer.restyle();
      if (i >= 0) {
        const t = temples[i];
        const tip = document.createElement('div');
        const s = document.createElement('strong'); s.textContent = t.name;
        const sp = document.createElement('span'); sp.textContent = t.building ? `${t.building.floors} ет. · ${fmt(t.building.height)} м` : 'без сграда';
        tip.append(s, sp);
        popup.setLngLat(t.building ? t.building.centroid : [t.lon, t.lat]).setDOMContent(tip).addTo(map);
      } else popup.remove();
    }
  });
  map.on('mouseout', () => { state.hover = -1; templeLayer.restyle(); popup.remove(); });
  map.on('click', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: hit })[0];
    if (f) { if (!state.exploring) enterExplore(false); select(f.properties.i); }
  });
}

/* бавно обикаляне в началото */
let orbitRaf = 0;
function startOrbit() {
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
['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.getCanvasContainer().addEventListener(ev, stopOrbit, { passive: true }));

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
  document.body.classList.remove('is-exploring');
  $('#layers').hidden = true;
  map.scrollZoom.disable();
  map.flyTo({ ...HOME, padding: heroPadding(), duration: reduced ? 0 : 1600 });
  if (!reduced) map.once('moveend', () => !state.exploring && startOrbit());
  document.querySelector('.hero [data-explore]').focus({ preventScroll: true });
}
document.querySelectorAll('[data-explore]').forEach((b) => b.addEventListener('click', () => enterExplore()));
$('#exit-explore').addEventListener('click', exitExplore);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !state.exploring) return;
  if (state.selected >= 0) closeDetail(); else exitExplore();
});

/* ---------- избор и детайли ---------- */
const viewer = new Viewer($('#viewer'), C);
const fmt = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });
const METHOD = { inside: 'точката е в контура', address: 'по адрес, на {d} м', nearest: 'най-близка, на {d} м', none: 'не е намерена' };

function select(i) {
  const t = temples[i];
  if (!t) return;
  if (state.selected >= 0) map.setFeatureState({ source: 'temple-points', id: state.selected }, { selected: false });
  state.selected = i;
  map.setFeatureState({ source: 'temple-points', id: i }, { selected: true });
  templeLayer.restyle();

  const b = t.building;
  $('#d-district').textContent = b?.district?.replace(/^район\s*/i, 'район ') || '';
  $('#d-name').textContent = t.name;
  $('#d-addr').textContent = t.address;
  $('#d-desc').textContent = t.description;
  $('#d-hist').textContent = t.history || 'Няма описание.';
  $('#d-hist').closest('details').hidden = !t.history;
  const src = $('#d-src');
  src.href = t.url || 'https://visitsofia.bg'; src.hidden = !t.url;

  const facts = $('#d-facts');
  facts.replaceChildren();
  const add = (dt, dd, cls = '') => {
    const d = document.createElement('div'); if (cls.includes('wide')) d.className = 'wide';
    const a = document.createElement('dt'); a.textContent = dt;
    const v = document.createElement('dd'); v.textContent = dd; if (cls.includes('figure')) v.className = 'figure';
    d.append(a, v); facts.append(d);
  };
  if (b) {
    add('Височина', `${fmt(b.height)} м`, 'figure');
    add('Етажи', `${b.floors}${b.floorsKnown ? '' : ' (няма данни)'}`, 'figure');
    add('Застроена площ', `${fmt(b.area)} м²`);
    add('Височина на етаж', `${fmt(b.floorHeight)} м, ${b.floorHeightSource}`);
    add('Идентификатор', b.cadnum);
    add('Сграда', METHOD[t.match.method].replace('{d}', fmt(t.match.distance)));
    add('Предназначение', b.functype, 'wide');
  } else add('Сграда', 'не е намерена в кадастъра', 'wide');

  $('#detail').hidden = false;
  document.body.classList.add('has-detail');
  viewer.show(t, state.context, state.exag);

  if (b) {
    const w = window.innerWidth;
    map.flyTo({
      center: b.centroid, zoom: Math.min(18.6, 19.6 - Math.log2(Math.max(18, Math.sqrt(b.area)) / 12)),
      pitch: 62, bearing: map.getBearing() + 25,
      padding: w > 900 ? { left: 380, right: 440, top: 60, bottom: 20 } : { top: 40, bottom: 40, left: 10, right: 10 },
      duration: reduced ? 0 : 2200, essential: true,
    });
  }
  document.querySelectorAll('#finder-list button').forEach((el) => el.setAttribute('aria-current', String(Number(el.dataset.i) === i)));
  history.replaceState(null, '', `#hram-${t.id}`);
}
function closeDetail() {
  if (state.selected >= 0) map.setFeatureState({ source: 'temple-points', id: state.selected }, { selected: false });
  state.selected = -1;
  templeLayer.restyle();
  $('#detail').hidden = true;
  document.body.classList.remove('has-detail');
  viewer.hide();
  document.querySelectorAll('#finder-list button').forEach((el) => el.setAttribute('aria-current', 'false'));
  if (location.hash.startsWith('#hram-')) history.replaceState(null, '', location.pathname);
}
$('#d-close').addEventListener('click', closeDetail);
$('#d-prev').addEventListener('click', () => select((state.selected - 1 + temples.length) % temples.length));
$('#d-next').addEventListener('click', () => select((state.selected + 1) % temples.length));

/* ---------- търсачка в панела ---------- */
const order = temples.map((t, i) => i).sort((a, b) => temples[a].name.localeCompare(temples[b].name, 'bg'));
function renderFinder(q = '') {
  const list = $('#finder-list');
  const norm = (s) => s.toLowerCase().replace(/[„“"'.]/g, '');
  const hits = order.filter((i) => norm(temples[i].name + ' ' + temples[i].address).includes(norm(q.trim())));
  list.replaceChildren(...hits.map((i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.dataset.i = i; btn.setAttribute('aria-current', String(i === state.selected));
    const n = document.createElement('span'); n.textContent = temples[i].name;
    const h = document.createElement('span'); h.textContent = temples[i].building ? `${fmt(temples[i].building.height)} м` : '';
    btn.append(n, h);
    btn.addEventListener('click', () => select(i));
    li.append(btn);
    return li;
  }));
  if (!hits.length) {
    const li = document.createElement('li'); li.className = 'finder__empty'; li.textContent = 'Няма храм с такова име.';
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
