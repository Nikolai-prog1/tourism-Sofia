// София Туризъм: MapLibre карта + three.js слой със стилизираните модели на храмовете.
import * as THREE from 'three';
import { makeProjector, cssVar } from './geom.js';
import { buildTemple, addLights } from './temple.js';
import { buildCity } from './city.js';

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

const state = { data: null, context: null, selected: -1, hover: -1, exploring: false, baseLabels: [], faiths: new Set(Object.keys(FAITH)) };

/* ---------- данни ---------- */
const [data, context] = await Promise.all([
  fetch('data/hramove.json').then((r) => r.json()),
  fetch('data/hramove_context.json').then((r) => r.json()),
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
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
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

  applyLayerToggles();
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
function wireMapEvents() {
  popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'tip' });
  const hit = ['temple-hit', 'temples-points'];
  map.on('mousemove', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: hit.filter((id) => map.getLayoutProperty(id, 'visibility') !== 'none') })[0];
    const i = f ? f.properties.i : -1;
    map.getCanvas().style.cursor = f ? 'pointer' : '';
    if (i !== state.hover) {
      if (state.hover >= 0) mark(state.hover, 'hover', false);
      state.hover = i;
      if (i >= 0) mark(i, 'hover', true);
      if (i >= 0) {
        const t = temples[i];
        const tip = document.createElement('div');
        const s = document.createElement('strong'); s.textContent = t.name;
        const sp = document.createElement('span'); sp.textContent = FAITH[t.faith];
        const ph = wiki[t.id]?.photo;
        if (ph?.thumb) {
          const im = document.createElement('img'); im.src = ph.thumb; im.alt = ''; im.width = 220; im.height = Math.round((220 * ph.height) / ph.width);
          tip.append(im);
        }
        tip.append(s, sp);
        popup.setLngLat(t.building ? t.building.centroid : [t.lon, t.lat]).setDOMContent(tip).addTo(map);
      } else popup.remove();
    }
  });
  map.on('mouseout', () => { if (state.hover >= 0) mark(state.hover, 'hover', false); state.hover = -1; popup.remove(); });
  map.on('click', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: hit })[0];
    if (f) { if (!state.exploring) enterExplore(false); select(f.properties.i); }
  });
}

function mark(i, key, val) {
  map.setFeatureState({ source: 'temple-points', id: i }, { [key]: val });
  if (temples[i].building) map.setFeatureState({ source: 'temple-footprints', id: i }, { [key]: val });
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
const fmt = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });
const METHOD = { inside: 'точката на обекта е в контура ѝ', address: 'по адреса, на {d} м от точката', nearest: 'най-близката, на {d} м от точката', none: 'не е намерена' };
const CENTER = [23.3215, 42.6965]; // пл. „Св. Неделя“
function fromCenter(t) {
  const k = Math.cos((t.lat * Math.PI) / 180);
  const m = Math.hypot((t.lon - CENTER[0]) * 111320 * k, (t.lat - CENTER[1]) * 110574);
  const walk = Math.max(1, Math.round((m * 1.3) / 80)); // ~1,3 пъти по-дълго от права линия, 80 м/мин
  return m < 150 ? 'в самия център' : `${fmt(m / 1000)} км, ~${walk} мин пеша`;
}

const roman = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');

function select(i) {
  const t = temples[i];
  if (!t) return;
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
  src.href = t.url || 'https://visitsofia.bg'; src.hidden = !t.url;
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
  add(facts, 'От пл. „Св. Неделя“', fromCenter(t), 'wide');
  if (w.architects?.length) add(facts, w.architects.length > 1 ? 'Архитекти' : 'Архитект', w.architects.join(', '), 'wide');
  if (w.styles?.length) add(facts, 'Стил', w.styles.join(', '), 'wide');
  if (w.heritage?.length) add(facts, 'Статут', w.heritage.join(', '), 'wide');

  // снимка от Wikimedia Commons с автор и лиценз
  const fig = $('#d-photo');
  const ph = w.photo;
  fig.hidden = !ph?.thumb;
  if (ph?.thumb) {
    let img = fig.querySelector('img');
    if (!img) { img = document.createElement('img'); img.decoding = 'async'; fig.prepend(img); }
    img.src = ph.thumb; img.width = ph.width; img.height = ph.height; img.alt = t.name;
    const cap = $('#d-credit');
    const a = document.createElement('a'); a.href = ph.page; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = `Снимка: ${ph.author || 'Wikimedia Commons'}${ph.license ? `, ${ph.license}` : ''}`;
    cap.replaceChildren(a);
  }
  const links = $('#d-links');
  links.replaceChildren();
  [[w.wikipedia, 'Статия в Уикипедия'], [w.website, 'Официален сайт']].forEach(([href, text]) => {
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

/* ---------- търсачка в панела ---------- */
const order = temples.map((t, i) => i).sort((a, b) => temples[a].name.localeCompare(temples[b].name, 'bg'));
function renderFinder(q = '') {
  const list = $('#finder-list');
  const norm = (s) => s.toLowerCase().replace(/[„“"'.]/g, '');
  const hits = order.filter((i) => state.faiths.has(temples[i].faith) && norm(temples[i].name + ' ' + temples[i].address).includes(norm(q.trim())));
  list.replaceChildren(...hits.map((i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.dataset.i = i; btn.setAttribute('aria-current', String(i === state.selected));
    const n = document.createElement('span'); n.textContent = temples[i].name;
    const h = document.createElement('span'); h.className = `key key--${temples[i].faith}`; h.setAttribute('aria-label', FAITH[temples[i].faith]);
    btn.append(n, h);
    btn.addEventListener('click', () => select(i));
    li.append(btn);
    return li;
  }));
  if (!hits.length) {
    const li = document.createElement('li'); li.className = 'finder__empty'; li.textContent = 'Няма храм с такова име при избраните филтри.';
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
