// София Туризъм: кадастрални плочки, тематични слоеве и 3D модели.
import * as THREE from 'three';
import { makeProjector, cssVar, fromCenter, metres } from './geom.js';
import * as TH from './layers.js';
import { buildTemple, addLights } from './temple.js';
import { addCityLayer, loadCity, omitModeledBuildings } from './city.js';
import { createCityFacades, FACADES_ZOOM } from './facades.js';
import { createProceduralFacades } from './procedural-facades.js';
import { addTerrainFoundation, ALWAYS_KEYS, ALWAYS_LAYERS, createPlaces, ENTRANCES_ZOOM, PLACES_ZOOM } from './places.js';
import { createTerrain, REGION } from './terrain.js';
import { legendIcon, paintIcon, registerIcon } from './icons.js';
import { loadScan } from './scan.js';
import { THEATRE_VIEW } from './theatre.js';
import { loadPlacePhotos, photoGallery, setPhotoSource, showPhoto } from './photos.js';
import { createIntro } from './intro.js';
import { visibleModels } from './visibility.js';
import { once, readJSON } from './data.js';

const maplibregl = window.maplibregl;
if (location.hash.startsWith('#hram-')) history.scrollRestoration = 'manual';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

const ORIGIN = [23.3225, 42.6965]; // център на сцената (пл. „Св. Неделя“)
const HOME = { center: [23.32965, 42.69542], zoom: 16.8, pitch: 51, bearing: 101 };

const C = {
  land: cssVar('--map-land'), land2: cssVar('--map-land-2'), park: cssVar('--map-park'), water: cssVar('--map-water'),
  road: cssVar('--map-road'), roadMajor: cssVar('--map-road-major'), label: cssVar('--map-label'), halo: cssVar('--map-halo'),
  temple: cssVar('--map-temple'), templeSel: cssVar('--map-temple-selected'),
  faith: { orthodox: cssVar('--faith-orthodox'), catholic: cssVar('--faith-catholic'), islam: cssVar('--faith-islam'), jewish: cssVar('--faith-jewish') },
};
const FAITH = { orthodox: 'Православен храм', catholic: 'Католически храм', islam: 'Джамия', jewish: 'Синагога' };
const faithColor = ['match', ['get', 'faith'], 'catholic', C.faith.catholic, 'islam', C.faith.islam, 'jewish', C.faith.jewish, C.faith.orthodox];

const state = { selected: -1, hover: -1, hoverKey: '', currentKey: '', poi: null, intro: true, baseLabels: [], baseBuildings: [] };

const [start, themes] = await Promise.all([
  readJSON('data/start.json'),
  TH.loadThemes(),
]);
let atlas = start.atlas;
const getAtlas = once(async () => {
  const city = await loadCity();
  if (!city) throw new Error('Липсва каталогът на кадастъра.');
  atlas = city;
  return city;
});
const searchData = once(() => readJSON('data/search.json'));
const getScans = once(async () => (await readJSON('data/scans.json')).scans);
let landmarks;
const getLandmarks = once(async () => (landmarks = await import('./landmarks.js')));
const temples = new Map(start.temples.map((t) => [t.id, t]));
const featuredTemples = new Set(temples.keys());
const featuredKey = 'teatri:1';
const featuredLayer = themes.byId.teatri;
const checked = (name) => $(`[data-layer="${name}"]`).checked;
const templeData = Object.fromEntries(Object.keys(FAITH).map((faith) => [faith, once(async () => {
  const records = await readJSON(`data/temples/${faith}.json`);
  records.forEach((t) => temples.set(t.id, t));
  return records;
})]));
let wiki = {};
let placePhotos = new Map();
const getPhotos = once(async () => {
  wiki = await readJSON('data/hramove_wiki.json').catch(() => ({}));
  placePhotos = await loadPlacePhotos(wiki);
});
const photoOfTemple = (t) => placePhotos.get(`t:${t.id}`)?.[0] ?? wiki[t.id]?.photo;
let transport;
const transportModule = once(() => import('./transport.js'));
const getTransport = once(async () => {
  const [{ createTransport }] = await Promise.all([transportModule(), mapReady]);
  return (transport = createTransport(map, { Popup: maplibregl.Popup, status: $('#transit-status'), label: C.label, halo: C.halo }));
});
const nearby = async (host, access) => (await transportModule()).showNearby(host, access);

const collection = (features = []) => ({ type: 'FeatureCollection', features });
const point = (coordinates, properties, id) => ({ type: 'Feature', id, properties, geometry: { type: 'Point', coordinates } });

/* ---------- карта ---------- */
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
  ...HOME,
  maxPitch: 85,
  maxBounds: REGION,
  minZoom: 8,
  antialias: true,
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

function recolorBase() {
  for (const l of map.getStyle().layers) {
    const id = l.id.toLowerCase();
    const set = (p, v) => { try { map.setPaintProperty(l.id, p, v); } catch { /* слой без това свойство */ } };
    if (l.type === 'background') set('background-color', C.land);
    else if (l.type === 'fill') {
      if (id.includes('water')) set('fill-color', C.water);
      else if (/park|wood|grass|landcover|forest|garden|cemetery/.test(id)) set('fill-color', C.park);
      else if (id.includes('building')) state.baseBuildings.push(l.id);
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
const terrain = createTerrain(map, origin, mScale);

/** Контурът на сградата в локални метри спрямо центроида ѝ. */
const localRing = (b) => {
  const [cx, cy] = project(b.centroid);
  return b.rings[0].map((point) => {
    const [x, y] = project(point);
    return [x - cx, y - cy];
  });
};
const models = new Map();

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
      terrain.align(templeGroup, placeModels.group, scanGroup, cityFacades.group, proceduralFacades.group);
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
    },
  };
}

const templeGroup = new THREE.Group();
function addTemple(t) {
  if (!t.building || models.has(t.id)) return;
  const model = buildTemple(localRing(t.building), t);
  model.position.set(...project(t.building.centroid), 0);
  addTerrainFoundation(model, { at: t.building.centroid, rings: t.building.rings }, project);
  models.set(t.id, model);
  templeGroup.add(model);
}
const placeModels = createPlaces(themes, project, (l, f, modelAtlas, footprint) => landmarks?.buildLandmark(l, f, modelAtlas, project, footprint));
const scanGroup = new THREE.Group();
const cityFacades = createCityFacades(project, getLandmarks);
const proceduralFacades = createProceduralFacades(project);
const modelLayer = threeLayer('models-3d', (scene) =>
  scene.add(templeGroup, placeModels.group, scanGroup, cityFacades.group, proceduralFacades.group));
const loadedScans = new Set();
let scans = [];
const showScans = once(async () => {
  scans = await getScans();
  map.getSource('scan-points').setData(collection(scans.map((s, i) => point([s.lon, s.lat], { i, name: s.name }, i))));
  await Promise.all(scans.filter((s) => !loadedScans.has(s.id)).map(async (s) => {
    const g = await loadScan(s);
    const [x, y] = project([s.lon, s.lat]);
    g.position.set(x, y, 0);
    scanGroup.add(g);
    loadedScans.add(s.id);
  }));
  syncModels();
});
async function flyToScan(id) {
  dismissIntro();
  transport?.hidePopup();
  const input = $('[data-layer="scans-3d"]');
  input.checked = true;
  const request = ++selection;
  await loadToggle(input, showScans);
  const s = scans.find((scan) => scan.id === id);
  if (!s || request !== selection || !input.checked) return;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  terrain.flyTo({ center: [s.lon, s.lat], zoom: 19, pitch: 62, bearing: map.getBearing() + 25, padding: { left: 0, right: 0, top: 0, bottom: 0 }, duration: reduced ? 0 : 2200, essential: true });
  history.replaceState(null, '', `#sken-${s.id}`);
  markCurrent(`s:${s.id}`);
}

/* ---------- слоеве ---------- */
const mapReady = new Promise((resolve) => map.once('style.load', () => {
  recolorBase();
  terrain.addToMap();
  for (const [faith, color] of Object.entries(C.faith)) registerIcon(map, `faith-${faith}`, faith, color);
  registerIcon(map, 'scan-marker', 'scan', C.templeSel);

  map.addSource('temple-footprints', { type: 'geojson', data: collection() });
  map.addSource('temple-points', { type: 'geojson', data: collection() });

  map.addLayer({ id: 'temple-hit', type: 'fill', source: 'temple-footprints', paint: { 'fill-color': C.temple, 'fill-opacity': 0 } });
  map.addLayer({
    id: 'temples-outline', type: 'line', source: 'temple-footprints',
    paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'selected'], false], C.templeSel, faithColor],
      'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 4, ['boolean', ['feature-state', 'hover'], false], 3, 1.6],
    },
  });
  map.addLayer(modelLayer);
  map.addSource('scan-points', { type: 'geojson', data: collection() });
  map.addLayer({
    id: 'scan-labels', type: 'symbol', source: 'scan-points',
    layout: {
      'text-field': ['concat', ['get', 'name'], '\n3D сканиране'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14],
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 14, 'text-optional': true,
    },
    paint: { 'text-color': C.templeSel, 'text-halo-color': C.halo, 'text-halo-width': 2 },
  });
  map.addLayer({
    id: 'scan-points', type: 'symbol', source: 'scan-points', maxzoom: 17.5,
    layout: { 'icon-image': 'scan-marker', 'icon-size': 0.9, 'icon-allow-overlap': true },
  });
  map.on('click', 'scan-points', (e) => flyToScan(scans[e.features[0].properties.i]?.id));
  map.addLayer({
    id: 'temples-points', type: 'symbol', source: 'temple-points',
    layout: {
      'icon-image': ['concat', 'faith-', ['get', 'faith']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.68, 16, 0.95, 19, 0.8],
      'icon-allow-overlap': true,
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14],
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
    },
    paint: { 'text-color': C.templeSel, 'text-halo-color': C.halo, 'text-halo-width': 2 },
  });

  TH.registerThemeIcons(map, featuredLayer);
  const theatreAt = TH.markerAt(atlas, featuredLayer, start.theatre);
  map.addSource('featured-theatre', { type: 'geojson', data: collection([point(theatreAt, start.theatre.properties, 1)]) });
  map.addLayer({
    id: 'featured-theatre', type: 'symbol', source: 'featured-theatre',
    layout: {
      'icon-image': TH.iconId(featuredLayer), 'icon-size': 0.9,
      'text-field': 'Народен театър', 'text-font': ['Noto Sans Bold'], 'text-size': 12,
      'text-anchor': 'top', 'text-offset': [0, 1.15], 'text-optional': true,
    },
    paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.8 },
  });
  placeModels.addPoint(featuredLayer, start.theatre, atlas);
  map.addSource('th-selected', { type: 'geojson', data: collection() });
    map.addLayer({ id: 'th-selected-line', type: 'line', source: 'th-selected', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': C.templeSel, 'line-width': 3.5 } });
    map.addLayer({ id: 'th-selected-pt', type: 'circle', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': C.templeSel, 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    map.addLayer({
      id: 'th-selected-icon', type: 'symbol', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'icon-image': ['get', 'selectedIcon'], 'icon-size': 0.95, 'icon-allow-overlap': true },
    });
  updateTemples();
  applyLayerToggles();
  const band = () => [PLACES_ZOOM, ENTRANCES_ZOOM, FACADES_ZOOM].filter((zoom) => map.getZoom() >= zoom).length;
  let zoomBand = band();
  map.on('zoom', () => {
    const next = band();
    if (zoomBand === next) return;
    zoomBand = next;
    syncModels();
  });
  map.on('moveend', updateCityFacades);
  wireMapEvents();
  homeView(0);
  loadLandmarkModels().catch((error) => console.warn('3D забележителности:', error));
  resolve();
}));

let selection = 0;
const layerRequests = new WeakMap();
function message(el, text = '', error = false) {
  el.textContent = text;
  el.hidden = !text;
  el.classList.toggle('is-error', error);
}
async function loadToggle(input, load, status = $('#map-status')) {
  const request = {};
  layerRequests.set(input, request);
  message(status, input.checked ? 'Зарежда се…' : '');
  if (!input.checked) return;
  try {
    await mapReady;
    if (input.checked) await load();
    if (layerRequests.get(input) === request) message(status);
  } catch (error) {
    if (layerRequests.get(input) === request) {
      input.checked = false;
      message(status, 'Слоят не се зареди. Включи го отново за нов опит.', true);
    }
    console.warn(error);
  }
}

const LAYER_IDS = {
  'temples-points': ['temples-points'],
  'temples-outline': ['temples-outline'],
  context: ['context'],
  'scans-3d': ['scan-points', 'scan-labels'],
};
function setVis(ids, on) {
  for (const id of ids ?? []) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }
}

const modelsOn = () => checked('models-3d');
const faithOn = (faith) => $(`[data-faith="${faith}"]`).checked;
const templeVisible = (t) => state.selected === t.id || faithOn(t.faith) || (state.intro && featuredTemples.has(t.id));

let intro; // въведението върху картата (js/intro.js), създава се най-долу
function dismissIntro() {
  intro?.hide();
  if (!state.intro) return;
  state.intro = false;
  updateTemples();
  applyThemeVisibility();
}
let cityFilter = '';

function updateTemples() {
  if (!map.getSource('temple-points')) return;
  const visible = [...temples.values()].filter(templeVisible);
  visible.forEach(addTemple);
  map.getSource('temple-points').setData(collection(visible.map((t) =>
    point(t.building?.centroid ?? [t.lon, t.lat], { i: t.id, name: t.name, faith: t.faith }, t.id))));
  map.getSource('temple-footprints').setData(collection(visible.filter((t) => t.building).map((t) => ({
    type: 'Feature', id: t.id, properties: { i: t.id, faith: t.faith },
    geometry: { type: 'Polygon', coordinates: t.building.rings },
  }))));
  syncModels();
}

// Забележителните сгради, манастирите и избраните обекти са с 3D модел винаги.
// Храм в такава сграда се показва със своя модел, дори вероизповеданието да е изключено.
const alwaysTemples = new Set();
const allTempleData = once(() => Promise.all(Object.values(templeData).map((load) => load())));
const loadLandmarkModels = once(async () => {
  const ids = new Set([...ALWAYS_LAYERS, ...[...ALWAYS_KEYS].map((key) => key.split(':')[0])]);
  const layers = [...ids].map((id) => themes.byId[id]).filter(Boolean);
  await Promise.all([getAtlas(), getLandmarks(), allTempleData(), ...layers.map((l) => l.load())]);
  const refs = new Set();
  for (const l of layers) {
    for (const f of l.data.features) {
      if (!ALWAYS_LAYERS.has(l.id) && !ALWAYS_KEYS.has(`${l.id}:${f.id}`)) continue;
      const ref = TH.footprintRef(atlas, l, f);
      if (ref != null) refs.add(ref);
    }
  }
  for (const [key, ref] of Object.entries(atlas.refs)) {
    const id = Number(key.slice(2));
    if (!key.startsWith('t:') || !refs.has(ref) || !temples.has(id)) continue;
    addTemple(temples.get(id));
    alwaysTemples.add(id);
  }
  layers.forEach((l) => placeModels.addLayer(l, atlas));
  addLandmarkHit(layers);
  syncModels();
});

// Невидим обем върху всеки модел, който се вижда винаги: така моделът се избира с клик
// и когато слоят му е изключен. Обемът е с височината на модела, за да се цели и в горната част.
function addLandmarkHit(layers) {
  const features = [];
  const seen = new Set();
  for (const l of layers) {
    for (const f of l.data.features) {
      const key = `${l.id}:${f.id}`;
      if (f.geometry.type !== 'Point' || TH.isUnderground(l, f)) continue;
      if (!ALWAYS_LAYERS.has(l.id) && !ALWAYS_KEYS.has(key)) continue;
      const ref = TH.footprintRef(atlas, l, f);
      if (ref != null && seen.has(ref)) continue;
      if (ref != null) seen.add(ref);
      const footprint = ref == null ? null : atlas.footprints[ref];
      const box = placeModels.boundsOf(key);
      const height = box && !box.isEmpty() ? box.max.z : footprint?.height || 10;
      // Контурът от кадастъра е най-точен, но моделът на комплекс (манастир) излиза извън него:
      // тогава се цели по правоъгълника на модела.
      const [lon, lat] = footprint?.at ?? f.geometry.coordinates;
      const my = 1 / 111320, mx = my / Math.cos((lat * Math.PI) / 180);
      const area = (r) => {
        const xs = r.map(([x]) => x / mx), ys = r.map(([, y]) => y / my);
        return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      };
      let rings = footprint?.rings;
      if (box && !box.isEmpty() && (!rings || (box.max.x - box.min.x) * (box.max.y - box.min.y) > 1.5 * area(rings[0]))) {
        const [x0, y0, x1, y1] = [lon + box.min.x * mx, lat + box.min.y * my, lon + box.max.x * mx, lat + box.max.y * my];
        rings = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
      } else if (!rings) {
        const d = 12;
        rings = [[[lon - d * mx, lat - d * my], [lon + d * mx, lat - d * my], [lon + d * mx, lat + d * my], [lon - d * mx, lat + d * my], [lon - d * mx, lat - d * my]]];
      }
      features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings }, properties: { layer: l.id, id: f.id, h: height } });
    }
  }
  if (map.getSource('landmark-hit')) map.getSource('landmark-hit').setData(collection(features));
  else map.addSource('landmark-hit', { type: 'geojson', data: collection(features) });
  if (!map.getLayer('landmark-hit')) {
    map.addLayer({
      id: 'landmark-hit', type: 'fill-extrusion', source: 'landmark-hit',
      paint: { 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-color': '#000', 'fill-extrusion-opacity': 0 },
    }, 'temple-hit');
  }
}

// Кое се вижда, решава visibleModels (visibility.js); тук се събира състоянието и се прилага.
function syncModels() {
  const showModels = modelsOn();
  const refs = atlas?.refs ?? {};
  const zoom = map.getZoom();
  const { shown, occupied } = visibleModels({
    show: showModels, zoom, minZoom: PLACES_ZOOM, themesOn: themes.on, route: themes.route,
    selected: state.poi ? `${state.poi.l.id}:${state.poi.f.id}` : '',
    featured: state.intro ? featuredKey : '',
    temples: [...models.keys()].map((id) => ({
      key: `temple:${id}`, ref: refs[`t:${id}`], on: templeVisible(temples.get(id)) || alwaysTemples.has(id),
    })),
    scans: checked('scans-3d') ? scans.filter((s) => loadedScans.has(s.id)).map((s) => ({ ref: refs[`s:${s.id}`] })) : [],
    buildings: placeModels.buildings(),
  });
  for (const [id, model] of models) model.visible = shown.has(`temple:${id}`);
  placeModels.restyle(zoom, showModels, shown);
  cityFacades.group.visible = showModels && checked('context') && map.getZoom() >= FACADES_ZOOM;
  const locations = cityFacades.group.visible ? cityFacades.locations() : [];
  const ids = [...occupied].sort((a, b) => a - b);
  proceduralFacades.group.visible = cityFacades.group.visible;
  proceduralFacades.setDetailed(ids, locations);
  const next = JSON.stringify([ids, locations]);
  if (cityFilter !== next) {
    omitModeledBuildings(map, ids, locations);
    if (map.getLayer('context')) cityFilter = next;
  }
  map.triggerRepaint();
}

function updateCityFacades() {
  const show = cityFacades.group.visible && map.getLayer('context');
  const bounds = show ? map.getBounds() : null;
  cityFacades.update(bounds, atlas?.directory)
    .then(syncModels)
    .catch((error) => console.warn('Градски фасади:', error));
  proceduralFacades.update(bounds, show ? map.getCenter().toArray() : null, atlas, map.getZoom())
    .then(() => map.triggerRepaint())
    .catch((error) => console.warn('Процедурни фасади:', error));
}

function applyThemeVisibility() {
  TH.applyThemes(map, themes, modelsOn());
  setVis(['featured-theatre'], state.intro);
  syncModels();
}

function applyLayerToggles() {
  scanGroup.visible = checked('scans-3d');
  document.querySelectorAll('[data-layer]').forEach((el) => {
    const key = el.dataset.layer;
    if (key === 'basemap-labels') setVis(state.baseLabels.filter((id) => !/poi/.test(id)), el.checked);
    else setVis(LAYER_IDS[key], el.checked);
  });
  setVis(state.baseBuildings, !checked('context') || !map.getLayer('context'));
  applyThemeVisibility();
  updateCityFacades();
}

async function loadCityContext(input) {
  await getAtlas();
  if (input.checked && !map.getLayer('context')) {
    addCityLayer(map, atlas);
    map.moveLayer('context', 'temple-hit');
  }
}

async function toggleTheme(l) {
  dismissIntro();
  if (l.input.checked) {
    await loadToggle(l.input, async () => {
      await l.load();
      if (!l.input.checked) return;
      if (l.geometry !== 'polygon' && l.style.icon !== 'gate') await Promise.all([getAtlas(), getLandmarks()]);
      if (!l.input.checked) return;
      TH.addThemeLayer(map, l, { atlas, beforeId: map.getLayer('context') ? 'context' : 'temple-hit', labelColor: C.label, halo: C.halo });
      placeModels.addLayer(l, atlas);
      themes.on.add(l.id);
    }, l.message);
  }
  if (!l.input.checked) {
    themes.on.delete(l.id);
    if (state.poi?.l === l) closePoi();
  }
  TH.updateGroup(themes, l.group);
  applyThemeVisibility();
  refreshLists();
}

document.querySelectorAll('[data-faith]').forEach((input) => input.addEventListener('change', async () => {
  dismissIntro();
  updateTemples();
  await loadToggle(input, templeData[input.dataset.faith]);
  updateTemples();
}));
document.querySelectorAll('[data-layer]').forEach((input) => input.addEventListener('change', async () => {
  dismissIntro();
  applyLayerToggles();
  if (input.dataset.layer === 'context') {
    await loadToggle(input, () => loadCityContext(input));
  } else if (input.dataset.layer === 'scans-3d') {
    await loadToggle(input, showScans);
  }
  applyLayerToggles();
}));
document.querySelectorAll('[data-transit]').forEach((input) => input.addEventListener('change', async () => {
  dismissIntro();
  const toggle = (t) => input.dataset.transit === 'live' ? t.toggleLive(input) : t.toggleMode(input.dataset.transit, input);
  if (!input.checked) {
    message($('#transit-load'));
    if (transport) await toggle(transport);
    return;
  }
  await loadToggle(input, async () => toggle(await getTransport()), $('#transit-load'));
}));

/* ---------- взаимодействие с картата ---------- */
let popup, parkPopup;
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
function detailPadding(panel) {
  const frame = map.getContainer().getBoundingClientRect();
  const detail = panel.getBoundingClientRect();
  if (detail.width >= frame.width * 0.8) {
    return { top: 84, bottom: Math.ceil(frame.bottom - detail.top + 16), left: 16, right: 16 };
  }
  const layers = $('#layers').getBoundingClientRect();
  return {
    top: 60, bottom: 20,
    left: $('#layers').hidden ? 16 : Math.max(12, Math.ceil(layers.right - frame.left + 12)),
    right: Math.max(12, Math.ceil(frame.right - detail.left + 12)),
  };
}
const visibleOnly = (ids) => ids.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
const hitAt = (point, layers) => layers.length ? map.queryRenderedFeatures(point, { layers })[0] : undefined;

/** Какво има под курсора: първо храмовете, после тематичните слоеве. */
function pick(point) {
  const t = hitAt(point, visibleOnly(['temple-hit', 'temples-points']));
  if (t) return { temple: t.properties.i };
  const f = hitAt(point, TH.hitLayers(map, themes));
  if (!f) {
    const featured = hitAt(point, visibleOnly(['featured-theatre']));
    if (featured) return { layer: featuredLayer, f: start.theatre };
    const lm = modelsOn() ? hitAt(point, visibleOnly(['landmark-hit'])) : undefined;
    const l = lm && themes.byId[lm.properties.layer];
    const src = l?.data?.features.find((x) => x.id === lm.properties.id);
    return src ? { layer: l, f: src } : null;
  }
  const l = TH.layerOfHit(themes, f);
  const src = l.data.features.find((x) => x.id === f.id) || f;
  return { layer: l, f: src };
}

function wireMapEvents() {
  popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'tip' });
  map.on('mousemove', (e) => {
    const hit = pick(e.point);
    const onScan = hitAt(e.point, visibleOnly(['scan-points']));
    const onTransit = transport?.hitAt(e.point, !hit);
    map.getCanvas().style.cursor = hit || onScan || onTransit ? 'pointer' : '';
    const i = hit?.temple ?? -1;
    if (i !== state.hover) {
      if (state.hover >= 0) mark(state.hover, 'hover', false);
      state.hover = i;
      if (i >= 0) mark(i, 'hover', true);
    }
    const key = !hit || parkPopup || onTransit ? '' : hit.layer ? `${hit.layer.id}:${hit.f.id}` : `t:${i}`;
    if (key === state.hoverKey) return;
    state.hoverKey = key;
    if (!key) { popup.remove(); return; }
    if (hit.layer) {
      const p = hit.f.properties;
      const type = TH.isUnderground(hit.layer, hit.f) ? 'Подземен обект' : hit.layer.one;
      const sub = p.line ? 'Маршрут' : p.n ? `${type} · спирка ${p.n} от ${p.stops}` : p.note ? `${type} · ${p.note}` : type;
      const at = p.line ? e.lngLat : TH.markerAt(atlas, hit.layer, hit.f) ?? TH.anchorOf(hit.f);
      popup.setLngLat(at).setDOMContent(tipEl(p.line ? p.route_name : p.name, sub)).addTo(map);
    } else {
      const t = temples.get(i);
      popup.setLngLat(t.building ? t.building.centroid : [t.lon, t.lat]).setDOMContent(tipEl(t.name, FAITH[t.faith], wiki[t.id]?.photo)).addTo(map);
    }
  });
  map.on('mouseout', () => { if (state.hover >= 0) mark(state.hover, 'hover', false); state.hover = -1; state.hoverKey = ''; popup.remove(); });
  map.on('click', (e) => {
    const hit = pick(e.point);
    const stop = transport?.hitAt(e.point, !hit);
    if (stop) {
      popup.remove();
      if (parkPopup) closePoi();
      transport.show(e, stop);
      return;
    }
    transport?.hidePopup();
    if (!hit) return;
    if (hit.layer) openPoi(hit.layer, hit.f, e.lngLat.toArray());
    else select(hit.temple);
  });
}

function mark(i, key, val) {
  map.setFeatureState({ source: 'temple-points', id: i }, { [key]: val });
  if (temples.get(i)?.building) map.setFeatureState({ source: 'temple-footprints', id: i }, { [key]: val });
}

const compact = matchMedia('(max-width: 860px)');
const showLayers = $('#show-layers');
const revealMap = () => $('#stage').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
function togglePanel(open) {
  $('#layers').hidden = !open;
  showLayers.setAttribute('aria-expanded', String(open));
}
togglePanel(!compact.matches);
compact.addEventListener('change', () => togglePanel(!compact.matches));
showLayers.addEventListener('click', () => {
  revealMap();
  if (compact.matches && $('#layers').hidden) { closePoi(); closeDetail(); }
  togglePanel($('#layers').hidden);
});
$('#exit-explore').addEventListener('click', () => { togglePanel(false); showLayers.focus(); });

function homeView(duration) {
  const side = intro?.isOpen() ? $('.intro__body') : $('#layers').hidden ? null : $('#layers');
  const left = !side || compact.matches ? 24 : side.getBoundingClientRect().right + 20;
  map.setPadding({ left, top: 85, right: 30, bottom: 30 });
  terrain.fitBounds([[23.32558, 42.69383], [23.33347, 42.69694]],
    { bearing: HOME.bearing, pitch: HOME.pitch, maxZoom: 17.45, duration });
}
$('#map-home').addEventListener('click', async () => {
  selection++;
  revealMap();
  await mapReady;
  closePoi();
  closeDetail();
  transport?.hidePopup();
  homeView(reduced ? 0 : 900);
});
$('#terrain-preview').addEventListener('click', async () => {
  selection++;
  revealMap();
  await mapReady;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  transport?.hidePopup();
  if (compact.matches) togglePanel(false);
  const left = $('#layers').hidden ? 24 : $('#layers').getBoundingClientRect().right + 20;
  terrain.flyTo({
    center: [23.33, 42.69], zoom: 9.7,
    padding: { left, top: 85, right: 30, bottom: 30 },
    bearing: 0, pitch: 55, duration: reduced ? 0 : 1200,
  });
});
$('#city-facades-preview').addEventListener('click', async () => {
  selection++;
  revealMap();
  await mapReady;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  if (compact.matches) togglePanel(false);
  const left = $('#layers').hidden ? 24 : $('#layers').getBoundingClientRect().right + 20;
  map.setPadding({ left, top: 84, right: 28, bottom: 32 });
  const input = $('[data-layer="context"]');
  $('[data-layer="models-3d"]').checked = input.checked = true;
  await loadToggle(input, () => loadCityContext(input));
  applyLayerToggles();
  terrain.flyTo({
    center: [23.32496, 42.69400], zoom: compact.matches ? 17.25 : 18.05,
    bearing: 172, pitch: 53, duration: reduced ? 0 : 1100,
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || intro?.isOpen()) return;
  selection++;
  if (state.poi) closePoi();
  else if (state.selected >= 0) closeDetail();
  else if (transport?.hidePopup()) return;
  else if (!$('#layers').hidden) togglePanel(false);
});

/* ---------- избор и детайли ---------- */
const fmt = (n) => Number(n).toLocaleString('bg-BG', { maximumFractionDigits: 1 });
const METHOD = { inside: 'точката на обекта е в контура ѝ', address: 'по адреса, на {d} м от точката', nearest: 'най-близката, на {d} м от точката', none: 'не е намерена' };
const roman = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');

async function select(id) {
  const request = ++selection;
  try {
    if (!temples.has(id)) {
      const match = (await searchData()).temples.find((t) => t.id === id);
      if (!match) return;
      await templeData[match.faith]();
    }
    await Promise.all([getPhotos(), mapReady]);
  } catch (error) {
    if (request === selection) message($('#map-status'), 'Обектът не се зареди. Опитай отново.', true);
    return;
  }
  if (request !== selection) return;
  const t = temples.get(id);
  message($('#map-status'));
  if (compact.matches) togglePanel(false);
  closePoi(false);
  transport?.hidePopup();
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = id;
  dismissIntro();
  updateTemples();
  mark(id, 'selected', true);

  const b = t.building;
  const model = models.get(id);
  const tag = $('#d-faith');
  tag.replaceChildren(legendIcon(t.faith, C.faith[t.faith]), document.createTextNode(FAITH[t.faith]));
  tag.className = `tag tag--${t.faith}`;
  $('#d-name').textContent = t.name;
  $('#d-addr').textContent = t.address;
  $('#d-desc').textContent = t.description;
  $('#d-hist').textContent = t.history || '';
  $('#d-hist').closest('details').hidden = !t.history;
  const src = $('#d-src');
  src.href = t.url || 'https://visitsofia.bg'; src.hidden = !t.url;
  $('#d-route').href = `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking`;
  nearby($('#d-nearby'), [[t.lon, t.lat]]);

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

  showPhoto($('#d-photo'), photoOfTemple(t), t.name);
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
    const h = model ? model.userData.height : 10;
    terrain.flyTo({
      center: b.centroid, zoom: Math.min(18.6, 19.7 - Math.log2(Math.max(20, Math.sqrt(b.area), h * 1.2) / 14)),
      pitch: 60, bearing: map.getBearing() + 25,
      padding: detailPadding($('#detail')),
      duration: reduced ? 0 : 2200, essential: true,
    });
  }
  markCurrent(`t:${id}`);
  history.replaceState(null, '', `#hram-${t.id}`);
}
function closeDetail() {
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = -1;
  $('#detail').hidden = true;
  if (!state.poi) document.body.classList.remove('has-detail');
  if (state.currentKey.startsWith('t:')) markCurrent();
  if (location.hash.startsWith('#hram-')) history.replaceState(null, '', location.pathname + location.search);
  updateTemples();
}
$('#d-close').addEventListener('click', () => { selection++; closeDetail(); });
async function stepTemple(step) {
  const { temples: index } = await searchData();
  const i = index.findIndex((t) => t.id === state.selected);
  if (i >= 0) select(index[(i + step + index.length) % index.length].id);
}
$('#d-prev').addEventListener('click', () => stepTemple(-1));
$('#d-next').addEventListener('click', () => stepTemple(1));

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
  const li = document.createElement('li'); const a = document.createElement('a');
  a.href = href; a.textContent = text;
  if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
  li.append(a);
  return li;
}

async function openPoi(l, record, clickAt) {
  const request = ++selection;
  const featured = l === featuredLayer && record.id === start.theatre.id;
  let f;
  try {
    const [data] = await Promise.all([featured ? null : l.load(), getPhotos(), mapReady]);
    f = featured ? start.theatre : data.features.find((item) => item.id === record.id);
    if (f?.geometry.type === 'Point' && !featured && !TH.isUnderground(l, f) && l.style.icon !== 'gate') {
      await Promise.all([getAtlas(), getLandmarks()]);
    }
  } catch (error) {
    if (request === selection) message($('#map-status'), 'Обектът не се зареди. Опитай отново.', true);
    return;
  }
  if (!f || request !== selection) return;
  message($('#map-status'));
  if (compact.matches) togglePanel(false);
  if (state.selected >= 0) closeDetail();
  closePoi();
  transport?.hidePopup();
  popup?.remove();
  state.poi = { l, f };
  dismissIntro();
  TH.registerThemeIcons(map, l);
  placeModels.addPoint(l, f, atlas);
  syncModels();
  const p = f.properties;
  const place = TH.siteOf(l, f);
  const underground = TH.isUnderground(l, f);
  const F = themes.catalog.fields;
  const route = p.line || p.route_id != null;
  const at = p.line ? TH.stopsOf(l, p.route_id)[0]?.geometry.coordinates || TH.anchorOf(f)
    : place?.marker ?? (place?.cadastre ? TH.footprintOf(atlas, l, f)?.at : null) ?? TH.anchorOf(f);
  const key = `${l.id}:${f.id}`;
  history.replaceState(null, '', `#obekt-${l.id}-${f.id}`);
  markCurrent(key);
  if (l.id === 'parkove') {
    map.getSource('th-selected').setData(collection([f]));
    openPark(f, placePhotos.get(key) ?? [], clickAt, at);
    return;
  }

  const tag = $('#p-kind');
  const kind = p.line ? (l.id === 'marshruti' ? 'Туристически маршрут' : 'Поклоннически път')
    : underground ? 'Подземен обект' : l.one;
  tag.replaceChildren(TH.keyEl(l, f), document.createTextNode(kind));
  $('#poi').style.setProperty('--faith', `var(${l.group.color})`);
  $('#p-name').textContent = p.line ? p.route_name : p.name;
  $('#p-addr').textContent = p.address || '';
  $('#p-addr').hidden = !p.address;
  showPhoto($('#p-photo'), placePhotos.get(key)?.[0], p.name);
  nearby($('#p-nearby'), [at]);

  const rows = [];
  if (p.line) {
    const stops = TH.stopsOf(l, p.route_id);
    const len = stops.reduce((s, x, k) => (k ? s + metres(stops[k - 1].geometry.coordinates, x.geometry.coordinates) : 0), 0);
    rows.push(['Спирки', String(stops.length)], ['Дължина по права', KM(len)]);
    rows.push(['Начало', fromCenter(...at), true]);
  } else {
    if (p.n) rows.push(['Спирка', `${p.n} от ${p.stops}`]);
    if (underground) rows.push(['Ниво', 'Под улицата']);
    for (const k of ['kind', 'area', 'trees', 'opening_hours', 'price_range', 'seating_capacity', 'district', 'public_transport']) {
      rows.push([F[k], p[k], !['kind', 'area', 'seating_capacity', 'district'].includes(k)]);
    }
    rows.push(['От пл. „Св. Неделя“', fromCenter(...at), true]);
  }
  factList($('#p-facts'), rows);

  $('#p-route').href = `https://www.google.com/maps/dir/?api=1&destination=${at[1]},${at[0]}&travelmode=walking`;
  const site = $('#p-site');
  const website = place?.website || p.website;
  site.hidden = !website;
  if (website) site.href = website;
  const links = $('#p-links');
  links.replaceChildren();
  if (p.phone) links.append(linkLi(`tel:${p.phone.replace(/[^\d+]/g, '')}`, p.phone));
  if (p.email) links.append(linkLi(`mailto:${p.email}`, p.email));
  links.hidden = !links.children.length;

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
      const item = poiItem(l, x);
      item.subtitle = TH.isUnderground(l, x) ? 'Подземен обект' : x.properties.address;
      return objButton(item);
    }));
    const line = l.data.features.find((x) => x.properties.line && x.properties.route_id === p.route_id);
    $('#p-trip-all').hidden = !line || !!p.line;
    $('#p-trip-all').onclick = () => line && openPoi(l, line);
  }

  const footprint = TH.footprintOf(atlas, l, f);
  const marker = TH.markerAt(atlas, l, f);
  const geometry = marker ? { type: 'Point', coordinates: marker } : f.geometry;
  const selected = { ...f, geometry, properties: { ...p, selectedIcon: TH.iconId(l, f) } };
  map.getSource('th-selected').setData({ type: 'FeatureCollection', features: [selected] });
  $('#poi').hidden = false;
  document.body.classList.add('has-detail');
  $('#poi').scrollTop = 0;

  const padding = detailPadding($('#poi'));
  const view = place?.model === 'national-theatre' ? THEATRE_VIEW : landmarks?.landmarkView(l, f, atlas);
  if (f.geometry.type === 'Point' && !footprint) {
    terrain.flyTo({ center: at, zoom: Math.max(map.getZoom(), route ? 17.5 : 18), pitch: 55, bearing: view?.bearing ?? map.getBearing(), padding, duration: reduced ? 0 : 1800, essential: true });
  } else {
    const bounds = footprint ? TH.boundsOf({ geometry: { coordinates: footprint.rings } }) : TH.boundsOf(f);
    map.setPadding(padding);
    terrain.fitBounds(bounds, { padding: 22, pitch: p.line ? 30 : 55, bearing: map.getBearing(),
      maxZoom: footprint ? 18.5 : 17, ...view, duration: reduced ? 0 : 1800 });
  }
}

function openPark(f, photos, clickAt, at) {
  const p = f.properties;
  const body = document.createElement('section');
  body.className = 'park-card';
  const heading = document.createElement('h3');
  heading.textContent = p.name;
  body.append(heading);
  if (photos.length) body.append(photoGallery(photos, p.name));
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Градски транспорт до парка';
  const section = document.createElement('div');
  section.className = 'nearby';
  details.append(summary, section);
  body.append(details);
  const access = [...(p.entrances ?? [])].sort((a, b) => metres(a, clickAt ?? at) - metres(b, clickAt ?? at));
  details.addEventListener('toggle', () => {
    if (details.open && !section.firstChild) nearby(section, access.length ? access : [clickAt ?? at]);
  });
  if (!clickAt) {
    map.setPadding({ top: 60, left: $('#layers').hidden ? 18 : $('#layers').getBoundingClientRect().right + 12, right: 20, bottom: 20 });
    terrain.fitBounds(TH.boundsOf(f), { padding: 28, pitch: 32, maxZoom: 16.9, duration: reduced ? 0 : 1000 });
  }
  const pMap = new maplibregl.Popup({ className: 'park-popup', maxWidth: 'min(320px, calc(100vw - 28px))', offset: 13, closeOnClick: false });
  parkPopup = pMap;
  pMap.setLngLat(clickAt ?? at).setDOMContent(body).addTo(map);
  pMap.on('close', () => {
    if (parkPopup !== pMap) return;
    parkPopup = null;
    closePoi();
  });
}
function closePoi(hide = true) {
  if (!state.poi) return;
  state.poi = null;
  const park = parkPopup;
  parkPopup = null;
  park?.remove();
  syncModels();
  map.getSource('th-selected')?.setData({ type: 'FeatureCollection', features: [] });
  $('#poi').hidden = true;
  if (hide) {
    document.body.classList.remove('has-detail');
    markCurrent();
  }
  if (location.hash.startsWith('#obekt-')) history.replaceState(null, '', location.pathname + location.search);
}
$('#p-close').addEventListener('click', () => { selection++; closePoi(); });

/* ---------- списъци с обекти и търсачка в панела ---------- */
const byName = (a, b) => a.name.localeCompare(b.name, 'bg');
const PREVIEW = 5;

function templeItem(t) {
  return {
    key: `t:${t.id}`, text: t.name, subtitle: t.address, icon: t.faith, color: C.faith[t.faith],
    photo: photoOfTemple(t), pick: () => select(t.id),
  };
}
const templeItems = (index, faith) => index.temples.filter((t) => t.faith === faith).sort(byName).map(templeItem);
const scanItem = (s) => ({
  key: `s:${s.id}`, text: s.name, subtitle: s.address, icon: 'scan', color: C.templeSel,
  photo: placePhotos.get(`s:${s.id}`)?.[0], pick: () => flyToScan(s.id),
});
function poiItem(l, f) {
  const p = f.properties;
  const key = `${l.id}:${f.id}`;
  const location = p.address || p.district || p.kind;
  const route = p.route_name && `Спирка ${p.n} · ${p.route_name}`;
  return {
    key, text: p.name || `Спирка ${p.n}`, subtitle: TH.isUnderground(l, f) ? 'Подземен обект' : route || location,
    icon: TH.iconOf(l, f), color: l.group.hex, photo: placePhotos.get(key)?.[0], pick: () => openPoi(l, f),
  };
}
function themeItems(index, l) {
  const route = l.geometry === 'route';
  return (index.layers[l.id] ?? [])
    .filter((f) => !route || !themes.route || f.properties.route_name === themes.route)
    .sort((a, b) => route ? a.properties.route_name.localeCompare(b.properties.route_name, 'bg')
      || a.properties.n - b.properties.n : byName(a.properties, b.properties))
    .map((f) => poiItem(l, f));
}

function objButton(it) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'objcard';
  btn.dataset.key = it.key;
  btn.style.setProperty('--item-color', it.color);
  const media = document.createElement('span');
  media.className = 'objcard__media';
  media.setAttribute('aria-hidden', 'true');
  media.append(legendIcon(it.icon, it.color));
  if (it.photo) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('load', () => media.classList.add('has-photo'), { once: true });
    media.append(img);
    setPhotoSource(img, it.photo, true);
  }
  const body = document.createElement('span');
  body.className = 'objcard__body';
  const name = document.createElement('span');
  name.className = 'objcard__name';
  name.textContent = it.text;
  body.append(name);
  if (it.subtitle) {
    const sub = document.createElement('span');
    sub.className = 'objcard__sub';
    sub.textContent = it.subtitle;
    body.append(sub);
  }
  btn.append(media, body);
  btn.setAttribute('aria-current', String(it.key === state.currentKey));
  btn.addEventListener('click', it.pick);
  li.append(btn);
  return li;
}

/** Отбелязва избрания обект във всички списъци на панела. */
function markCurrent(key = '') {
  state.currentKey = key;
  document.querySelectorAll('.objcard[data-key]').forEach((el) => el.setAttribute('aria-current', String(el.dataset.key === key)));
}

/** Брояч към реда на слоя, който разгъва списъка с обектите му (затворен по подразбиране). */
const lists = [];
function attachList(row, count, getItems) {
  if (!count) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'lrow__more'; btn.setAttribute('aria-expanded', 'false');
  const n = document.createElement('span');
  btn.append(n);
  btn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 10l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>');
  const ol = document.createElement('ol');
  ol.className = 'objlist objlist--nested'; ol.hidden = true;
  ol.id = `layer-objects-${lists.length + 1}`;
  btn.setAttribute('aria-controls', ol.id);
  row.append(btn);
  row.after(ol);
  const name = row.querySelector('.switch span:last-child')?.textContent || '';
  let index;
  let rendered = '';
  const refresh = () => {
    const items = index ? getItems(index) : [];
    n.textContent = index ? items.length : count;
    btn.setAttribute('aria-label', `${name} · ${n.textContent} · ${ol.hidden ? 'Покажи списъка' : 'Скрий списъка'}`);
    btn.setAttribute('aria-expanded', String(!ol.hidden));
    if (!ol.hidden && index) {
      const keys = items.map((item) => item.key).join('|');
      if (keys !== rendered) {
        ol.replaceChildren(...(items.length ? items.map(objButton) : [listNotice('Няма обекти за избрания маршрут.')]));
        ol.scrollTop = 0;
        rendered = keys;
      }
    }
  };
  btn.addEventListener('click', async () => {
    ol.hidden = !ol.hidden;
    refresh();
    if (ol.hidden || index) return;
    ol.replaceChildren(listNotice('Зарежда се…'));
    try {
      [index] = await Promise.all([searchData(), getPhotos()]);
      refresh();
    } catch (error) {
      ol.replaceChildren(listNotice('Списъкът не се зареди. Отвори го отново за нов опит.'));
    }
  });
  lists.push(refresh);
  refresh();
}
function listNotice(text) {
  const li = document.createElement('li');
  li.className = 'layer-message';
  li.setAttribute('role', 'status');
  li.textContent = text;
  return li;
}
const refreshLists = () => lists.forEach((r) => r());

document.querySelectorAll('canvas[data-icon]').forEach((canvas) => {
  const icon = canvas.dataset.icon;
  paintIcon(canvas, icon, C.faith[icon] ?? C.templeSel);
});
document.querySelectorAll('#temples-sub .lrow').forEach((row) => {
  const faith = row.querySelector('[data-faith]').dataset.faith;
  attachList(row, start.counts[faith], (index) => templeItems(index, faith));
});
attachList($('#scan-row'), start.counts.scans, (index) => index.scans.map(scanItem));
TH.buildPanel($('#theme-layers'), themes, toggleTheme,
  (row, l) => attachList(row, start.counts[l.id], (index) => themeItems(index, l)),
  () => { applyThemeVisibility(); refreshLists(); });

// Едно правило за търсене: ползват го панелът „Слоеве“ и въведението.
function finderSections(index, needle) {
  const out = [];
  for (const f of Object.keys(FAITH)) {
    const hits = index.temples.filter((t) => t.faith === f
      && TH.norm(`${t.name} ${t.address} храм ${FAITH[f]}`).includes(needle)).sort(byName);
    out.push({ title: f === 'orthodox' ? 'Православни храмове' : FAITH[f], key: () => legendIcon(f, C.faith[f]), items: hits.map(templeItem) });
  }
  out.push({ title: '3D сканирания', key: () => legendIcon('scan', C.templeSel), items: index.scans
    .filter((s) => TH.norm(`${s.name} ${s.address || ''} 3d сканиране`).includes(needle)).map(scanItem) });
  for (const l of themes.layers) {
    const hits = (index.layers[l.id] ?? []).filter(({ properties: p }) =>
      TH.norm(`${p.name} ${p.address || ''} ${l.title} ${p.route_name || ''}`).includes(needle))
      .sort((a, b) => byName(a.properties, b.properties));
    out.push({ title: l.title, key: () => TH.keyEl(l), items: hits.map((f) => poiItem(l, f)) });
  }
  return out.filter((s) => s.items.length);
}

let searchRequest = 0;
async function renderFinder(q = '') {
  const request = ++searchRequest;
  const box = $('#finder-list');
  const needle = TH.norm(q.trim());
  box.hidden = !needle;
  if (!needle) { box.replaceChildren(); return; }
  message(box, 'Търсене…');
  let index;
  try {
    [index] = await Promise.all([searchData(), getPhotos()]);
  } catch (error) {
    if (request === searchRequest) message(box, 'Търсенето не се зареди. Въведи заявката отново.', true);
    return;
  }
  if (request !== searchRequest) return;
  const sections = [];
  const section = (title, keyNode, items) => {
    if (!items.length) return;
    const sec = document.createElement('section');
    sec.className = 'finder__group';
    const h = document.createElement('h4');
    if (keyNode) h.append(keyNode);
    const t = document.createElement('span'); t.textContent = title;
    const count = document.createElement('span'); count.className = 'finder__count'; count.textContent = items.length;
    h.append(t, count);
    const ol = document.createElement('ol'); ol.className = 'objlist';
    ol.append(...items.slice(0, PREVIEW).map(objButton));
    sec.append(h, ol);
    if (items.length > PREVIEW) {
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'finder__more'; more.textContent = `Покажи още ${items.length - PREVIEW}`;
      more.addEventListener('click', () => { ol.replaceChildren(...items.map(objButton)); more.remove(); });
      sec.append(more);
    }
    sections.push(sec);
  };
  for (const s of finderSections(index, needle)) section(s.title, s.key(), s.items);
  if (!sections.length) {
    const p = document.createElement('p'); p.className = 'finder__empty'; p.textContent = 'Нищо не отговаря на търсенето.';
    sections.push(p);
  }
  box.replaceChildren(...sections);
}
$('#q').addEventListener('input', (e) => renderFinder(e.target.value));
$('#q').addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); e.target.value = ''; renderFinder(''); } });

/* ---------- регистърът под картата ---------- */
document.querySelectorAll('#index [data-id]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    revealMap();
    await select(Number(btn.dataset.id));
    if (!$('#detail').hidden) $('#d-close').focus({ preventScroll: true });
  });
});

/* ---------- въведение върху картата ---------- */
// Акценти: подбрани обекти със снимки. Ключът е като в place_photos.json.
const HIGHLIGHTS = [
  ['t:2276', 'Александър Невски'], ['arhitektura:4', 'Народният театър'], ['arheologia:6', 'Древна Сердика'],
  ['t:1311', 'Боянската църква'],
];
const pickKey = (key) => {
  const [kind, id] = key.split(':');
  return kind === 't' ? select(Number(id)) : openPoi(themes.byId[kind], { id: Number(id) });
};
const loaded = async () => (await Promise.all([searchData(), getPhotos()]))[0];
intro = createIntro($('#intro'), {
  render: objButton,
  setPhoto: setPhotoSource,
  search: async (q) => finderSections(await loaded(), TH.norm(q)).flatMap((s) => s.items).slice(0, 40),
  themes: [
    { id: 'temples', title: 'Храмове', color: C.temple,
      items: async () => { const index = await loaded(); return Object.keys(FAITH).flatMap((f) => templeItems(index, f)); } },
    ...themes.groups.filter((g) => g.id !== 'info').map((g) => ({
      id: g.id, title: g.title, color: g.hex,
      items: async () => { const index = await loaded(); return g.layers.filter((l) => l.id !== 'parkove_vhodove').flatMap((l) => themeItems(index, l)); },
    })),
  ],
  highlights: async () => {
    await getPhotos();
    return HIGHLIGHTS.map(([key, title]) => ({
      title, photo: placePhotos.get(key)?.[0] ?? (key.startsWith('t:') ? wiki[key.slice(2)]?.photo : null), pick: () => pickKey(key),
    }));
  },
});
// Адрес към обект отваря направо картата; иначе започваме с въведението.
if (!/^#(hram|sken|obekt)-/.test(location.hash)) {
  intro.show();
  mapReady.then(() => homeView(0));
}
$('.wordmark').addEventListener('click', async (e) => {
  if (intro.isOpen()) return;
  e.preventDefault();
  selection++;
  revealMap();
  closePoi();
  closeDetail();
  transport?.hidePopup();
  intro.show();
  await mapReady;
  homeView(reduced ? 0 : 900);
});

mapReady.then(() => {
  const temple = location.hash.match(/^#hram-(\d+)$/);
  const scan = location.hash.match(/^#sken-([a-z0-9_-]+)$/);
  const poi = location.hash.match(/^#obekt-([a-z_]+)-(\d+)$/);
  if (temple) select(Number(temple[1]));
  else if (scan) flyToScan(scan[1]);
  else if (poi && themes.byId[poi[1]]) openPoi(themes.byId[poi[1]], { id: Number(poi[2]) });
});
