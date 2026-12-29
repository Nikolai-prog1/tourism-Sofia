// София Туризъм: кадастрални плочки, тематични слоеве и 3D модели.
import { english, MAP_NAME, tr } from './i18n.js?v=5b881977';
import { makeProjector, cssVar, metres, ORIGIN } from './geom.js?v=5b881977';
import * as TH from './layers.js?v=5b881977';
import { addCityLayer, chooseCityLook, cityLookChosen, cityMinzoom, loadCity, showCityLayer } from './city.js?v=5b881977';
import { ALWAYS_KEYS, ALWAYS_LAYERS, createPlaces, ENTRANCES_ZOOM, PLACES_ZOOM } from './places.js?v=5b881977';
import { createTerrain, REGION } from './terrain.js?v=5b881977';
import { createFlight } from './flight.js?v=5b881977';
import { legendIcon, paintIcon, registerIcon } from './icons.js?v=5b881977';
import { loadScan } from './scan.js?v=5b881977';
import { OWN_VIEW } from './models.js?v=5b881977';
import { viewOf } from './model-builder.js?v=5b881977';
import { templeJob } from './model-recipes.js?v=5b881977';
import { photoGallery, showPhoto } from './photos.js?v=5b881977';
import { getThemes, getPhotos, loadIndex, photoOf, placePhotos, searchData, wiki } from './catalog.js?v=5b881977';
import { createScene } from './scene.js?v=5b881977';
import { createHover } from './hover.js?v=5b881977';
import { preferredKey } from './pick.js?v=5b881977';
import { once, readJSON } from './data.js?v=5b881977';
import { askAgain, fetchAgain } from './retry.js?v=5b881977';
import { dropKeptMaps, releaseOnLeave } from './leave.js?v=5b881977';
import { createFinder } from './finder.js?v=5b881977';
import { createObjLists } from './objlist.js?v=5b881977';
import { addOverview } from './overview.js?v=5b881977';
import { addLocate } from './locate.js?v=5b881977';
import { bindViewLink, readView, viewHash } from './view-link.js?v=5b881977';
import { keepVisit, lastVisit } from './visit.js?v=5b881977';
import { lightView, phone, restAfterTouch, tuneMap } from './phone.js?v=5b881977';
import { createVehicles } from './vehicles.js?v=5b881977';
import { FAITH, fillFacts, fillLinks, poiCard, poiCamera, templeCamera, templeCard } from './details.js?v=5b881977';

const maplibregl = window.maplibregl;
if (location.hash.startsWith('#hram-')) history.scrollRestoration = 'manual';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s) => document.querySelector(s);
const said = new WeakMap(); // последното съобщение на елемента: преводачът в браузъра сменя показаното

const HOME = { center: [23.32965, 42.69542], zoom: 16.8, pitch: 51, bearing: 101 };
const visit = lastVisit(REGION);
dropKeptMaps();

const C = {
  land: cssVar('--map-land'), land2: cssVar('--map-land-2'), park: cssVar('--map-park'), water: cssVar('--map-water'),
  road: cssVar('--map-road'), roadMajor: cssVar('--map-road-major'), label: cssVar('--map-label'), halo: cssVar('--map-halo'),
  temple: cssVar('--map-temple'), templeSel: cssVar('--map-temple-selected'),
  faith: { orthodox: cssVar('--faith-orthodox'), catholic: cssVar('--faith-catholic'), islam: cssVar('--faith-islam'), jewish: cssVar('--faith-jewish') },
};
const faithColor = ['match', ['get', 'faith'], 'catholic', C.faith.catholic, 'islam', C.faith.islam, 'jewish', C.faith.jewish, C.faith.orthodox];

const state = { selected: -1, poi: null, intro: true, baseLabels: [], baseBuildings: [], basePoi: [] };

const [style, start, themes] = await Promise.all([
  readJSON('style/osm-liberty.json'),
  readJSON('data/start.json'),
  getThemes(),
]);
let atlas = start.atlas;
const getAtlas = once(async () => {
  const city = await loadCity();
  if (!city) throw new Error('Липсва каталогът на кадастъра.');
  atlas = city;
  return city;
});
const getScans = once(async () => (await readJSON('data/scans.json')).scans);
let landmarks;
const getLandmarks = once(async () => (landmarks = await import('./landmarks.js?v=5b881977')));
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
const photoOfTemple = (t) => photoOf(`t:${t.id}`);
let transport;
const transportModule = once(() => import('./transport.js?v=5b881977'));
const getTransport = once(async () => {
  const [{ createTransport }] = await Promise.all([transportModule(), mapReady]);
  return (transport = createTransport(map, {
    Popup: maplibregl.Popup, status: $('#transit-status'), label: C.label, halo: C.halo,
    flying: flight.active,
    vehicles: createVehicles(map, scene.layer.scene, project, terrain),
  }));
});
const nearby = async (host, access) => (await transportModule()).showNearby(host, access);

const collection = (features = []) => ({ type: 'FeatureCollection', features });
const point = (coordinates, properties, id) => ({ type: 'Feature', id, properties, geometry: { type: 'Point', coordinates } });

/* ---------- карта ---------- */
// Ограничаваме чакането само за външните знаци и шрифтове.
// Срокът включва и четенето на отговора. При отказ MapLibre продължава без тези надписи.
const labelSources = [style.sprite, style.glyphs.split('{')[0]];
maplibregl.addProtocol('labels', async ({ url, type }, controller) => {
  const source = url.replace(/^labels:/, 'https:');
  if (!labelSources.some(prefix => source.startsWith(prefix))) throw new Error('Непознат източник на надписи');
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetchAgain(source, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = type === 'json' ? await response.json() : await response.arrayBuffer();
    return { data };
  } catch (error) {
    // Без шрифт надписите са с този на устройството, а без знаците няма икони: retry.js ги иска пак.
    throw Object.assign(error, { sprite: source.startsWith(style.sprite) });
  } finally {
    clearTimeout(timeout);
  }
});

const map = new maplibregl.Map({
  transformRequest(url) {
    return { url: labelSources.some(prefix => url.startsWith(prefix)) ? url.replace(/^https:/, 'labels:') : url };
  },
  container: 'map',
  style,
  locale: {
    'NavigationControl.ZoomIn': tr('Приближи'),
    'NavigationControl.ZoomOut': tr('Отдалечи'),
    'NavigationControl.ResetBearing': tr('Завърти картата или натисни за север'),
    'GeolocateControl.FindMyLocation': tr('Къде съм'),
    'GeolocateControl.LocationNotAvailable': tr('Няма достъп до местоположението'),
    'AttributionControl.ToggleAttribution': tr('Покажи или скрий източниците'),
    'Popup.Close': tr('Затвори прозореца'),
  },
  ...HOME,
  ...visit?.view,
  // Докато релефът се зарежда, центърът на изгледа е на земята: когато дойде плочката, камерата
  // се вдига заедно с нея и картината не подскача. Полетите (flight.js) управляват височината сами.
  centerClampedToGround: true,
  maxPitch: 85,
  // Хоризонталното влачене запазва посоката си и при пресичане на средата на картата.
  aroundCenter: false,
  maxBounds: REGION,
  minZoom: 8,
  antialias: true,
  attributionControl: { compact: true },
  ...lightView(),
});
releaseOnLeave(map);
askAgain(map);
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
addLocate(map, (text) => message($('#map-status'), text, Boolean(text)));

// Докато плочките на подложката и релефа не са дошли, моделите стоят в празно поле.
// Картата се показва плавно, когато стилът, източниците и плочките под изгледа са заредени,
// и най-късно след 3 с. (areTilesLoaded е вярно и преди първата заявка за плочка.)
let mapShown;
const shown = new Promise((resolve) => { mapShown = resolve; });
function showLoadedMap() {
  map.getContainer().classList.remove('is-loading');
  mapShown();
  map.off('render', showWhenLoaded);
}
function showWhenLoaded() {
  if (map.getTerrain() && map.loaded()) showLoadedMap();
}
map.getContainer().classList.add('is-loading');
map.on('render', showWhenLoaded);
setTimeout(showLoadedMap, 3000);

// Подложката сравнява с число свойства, които липсват в част от обектите (ref_length на път без
// номер). MapLibre тогава пише в конзолата „Expected value to be of type number, but found null“.
// Липсващата стойност става число, при което сравнението е невярно, както е било замислено.
const ORDER = { '<': 1e9, '<=': 1e9, '>': -1e9, '>=': -1e9 };
function guardNumbers(expression) {
  if (!Array.isArray(expression)) return expression;
  const [op, a, b] = expression;
  if (op in ORDER && expression.length === 3) {
    const get = (x) => Array.isArray(x) && x[0] === 'get' && x.length === 2;
    if (get(a) && typeof b === 'number') return [op, ['coalesce', a, ORDER[op]], b];
    if (typeof a === 'number' && get(b)) return [op, a, ['coalesce', b, -ORDER[op]]];
  }
  return expression.map(guardNumbers);
}

// Цветовете на основната карта са в стила (web/style/osm-liberty.json), не в --map-* променливите.
// Тук се събират слоевете за включване и изключване и се поправят филтрите.
function recolorBase() {
  for (const l of map.getStyle().layers) {
    const id = l.id.toLowerCase();
    if (l.filter) {
      const filter = guardNumbers(l.filter);
      if (JSON.stringify(filter) !== JSON.stringify(l.filter)) map.setFilter(l.id, filter);
    }
    if (l.type === 'fill') {
      if (id.includes('building')) state.baseBuildings.push(l.id);
    } else if (l.type === 'fill-extrusion') map.setLayoutProperty(l.id, 'visibility', 'none');
    else if (l.type === 'symbol') {
      state.baseLabels.push(l.id);
      if (/poi/.test(id)) state.basePoi.push(l.id);
      if (english && /^\{name/.test(map.getLayoutProperty(l.id, 'text-field'))) {
        map.setLayoutProperty(l.id, 'text-field', MAP_NAME);
      }
    }
  }
}

/* ---------- three.js слой ---------- */
const origin = maplibregl.MercatorCoordinate.fromLngLat(ORIGIN, 0);
const mScale = origin.meterInMercatorCoordinateUnits();
const project = makeProjector(...ORIGIN);
const terrain = createTerrain(map, origin, mScale);
const flight = createFlight(map, terrain, { reduced: () => motion.matches, shown });

// Контурът → храмът, който винаги стои на него със своя модел (loadLandmarkModels).
const templeOnSite = new Map();
const placeModels = createPlaces(themes, project,
  (l, f, modelAtlas, footprint) => landmarks?.buildLandmark(l, f, modelAtlas, project, footprint), (ref) => templeOnSite.get(ref));
// Народният театър се строи, докато картата зарежда стила си.
const theatreBuilt = placeModels.prepare(featuredLayer, start.theatre, atlas, { urgent: true });
const scene = createScene({ map, origin, project, terrain, places: placeModels, hoverColor: cssVar('--map-hover') });
const models = scene.temples;
const addTemple = scene.addTemple;
let scans = [];
const showScans = once(async () => {
  scans = await getScans();
  map.getSource('scan-points').setData(collection(scans.map((s, i) => point([s.lon, s.lat], { i, name: s.name }, i))));
  await Promise.all(scans.filter((s) => !scene.hasScan(s.id)).map(async (s) => {
    const g = await loadScan(s);
    g.position.set(...project([s.lon, s.lat]), 0);
    scene.addScan(s.id, g);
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
  if (request !== selection || !input.checked) return;
  if (!s) return invalidAddress();
  if (compact.matches) togglePanel(false);
  recordObject(`#sken-${s.id}`);
  document.title = s.name + ' · ' + pageTitle;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  aim(request, { center: [s.lon, s.lat], zoom: 19, pitch: 62, bearing: map.getBearing() + 25 },
    { padding: { left: 0, right: 0, top: 0, bottom: 0 } });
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
      'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 4, 1.6],
    },
  });
  map.addLayer(scene.layer);
  map.addSource('scan-points', { type: 'geojson', data: collection() });
  map.addLayer({
    id: 'scan-labels', type: 'symbol', source: 'scan-points',
    layout: {
      'text-field': ['concat', ['get', 'name'], tr('\n3D сканиране')], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14],
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 14, 'text-optional': true,
    },
    paint: { 'text-color': C.templeSel, 'text-halo-color': C.halo, 'text-halo-width': 2 },
  });
  map.addLayer({
    id: 'scan-points', type: 'symbol', source: 'scan-points', maxzoom: 17.5,
    layout: { 'icon-image': 'scan-marker', 'icon-size': 0.9, 'icon-allow-overlap': true },
  });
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
      'text-field': tr('Народен театър'), 'text-font': ['Noto Sans Bold'], 'text-size': 12,
      'text-anchor': 'top', 'text-offset': [0, 1.15], 'text-optional': true,
    },
    paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.8 },
  });
  theatreBuilt?.then(() => addPrepared(featuredLayer, start.theatre));
  // Посочен парк или маршрут; сградите се очертават в 3D сцената (highlight.js).
  map.addSource('th-hover', { type: 'geojson', data: collection() });
  map.addLayer({ id: 'th-hover-fill', type: 'fill', source: 'th-hover', maxzoom: 15.5, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': cssVar('--map-hover'), 'fill-opacity': 0.16 } }, 'models-3d');
  // Отблизо парковете са тънка плоча (th-…-relief в layers.js) и закриват земята под нея.
  map.addLayer({ id: 'th-hover-relief', type: 'fill-extrusion', source: 'th-hover', minzoom: 15.5, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-extrusion-height': 0.4, 'fill-extrusion-color': cssVar('--map-hover'), 'fill-extrusion-opacity': 0.22 } }, 'models-3d');
  map.addLayer({ id: 'th-hover-line', type: 'line', source: 'th-hover', paint: { 'line-color': cssVar('--map-hover'), 'line-width': 2.25 } }, 'models-3d');
  map.addSource('th-selected', { type: 'geojson', data: collection() });
    map.addLayer({ id: 'th-selected-line', type: 'line', source: 'th-selected', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': C.templeSel, 'line-width': 3.5 } });
    map.addLayer({ id: 'th-selected-pt', type: 'circle', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': C.templeSel, 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    map.addLayer({
      id: 'th-selected-icon', type: 'symbol', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'icon-image': ['get', 'selectedIcon'], 'icon-size': 0.95, 'icon-allow-overlap': true },
    });
  setVis(Object.values(OUTLINES).flat(), false);
  tuneMap(map);
  updateTemples();
  applyLayerToggles();
  const band = () => [PLACES_ZOOM, ENTRANCES_ZOOM].filter((zoom) => map.getZoom() >= zoom).length;
  let zoomBand = band();
  map.on('zoom', () => {
    const next = band();
    if (zoomBand === next) return;
    zoomBand = next;
    syncModels();
  });
  wireMapEvents();
  if (visit) flight.to(visit.view, { padding: visit.padding, initial: true });
  else homeView(true);
  loadLandmarksWithRetry();
  resolve();
}));

// Помни се при презареждане и при смяна на езика в същия раздел. Споделените адреси пазят единствено камерата.
const layerInputs = () => [...document.querySelectorAll('input[data-layer], input[data-theme], input[data-transit], input[data-faith]')];
const layerId = input => ['layer', 'theme', 'transit', 'faith'].map(key => input.dataset[key] || '').join(':');
const keep = keepVisit(() => ({ view: viewHash(map), padding: map.getPadding(), arrived: true,
  layers: layerInputs().filter(input => input.checked).map(layerId) }));
map.on('moveend', () => keep());
$('#layers').addEventListener('change', () => keep());

export function switchLanguage(link) {
  // Изгледът е и в адреса, за да се пази и при забранено локално съхранение.
  if (location.hash === '#stage' || location.hash.startsWith('#view=')) link.hash = viewHash(map);
  keep({ url: link.href });
}

function restoreLayers() {
  if (!visit) return;
  for (const input of layerInputs()) {
    const checked = visit.layers.includes(layerId(input));
    if (input.checked === checked) continue;
    input.checked = checked;
    if (input.dataset.theme) toggleTheme(themes.byId[input.dataset.theme], false);
    else if (!input.dataset.transit) input.dispatchEvent(new Event('change'));
  }
  keep();
}
const pageTitle = document.title;

function recordObject(hash) {
  if (location.hash !== hash) history.pushState(null, '', hash);
  keep({ arrived: false }); // камерата тепърва ще лети към обекта
}

function focusCard(selector) {
  const heading = $(selector);
  document.title = heading.textContent + ' · ' + pageTitle;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function clearObject() {
  document.title = pageTitle;
  history.replaceState(null, '', '#stage');
  keep();
  if (compact.matches || document.activeElement === document.body || document.activeElement.closest('.panel--detail'))
    showLayers.focus({ preventScroll: true });
}

function invalidAddress() {
  closePoi();
  closeDetail();
  clearObject();
  message($('#map-status'), tr('Невалиден адрес на картата.'), true);
}

let selection = 0;
// Изборът, с който след презареждане се отваря същият обект: камерата вече е на мястото си.
let resumed;
const aim = (request, ...view) => { if (request !== resumed) flight.to(...view); };
const layerRequests = new Map();
function message(el, text = '', error = false) {
  el.textContent = text;
  said.set(el, text);
  el.hidden = !text;
  el.classList.toggle('is-error', error);
}
async function loadToggle(input, load, status = $('#map-status')) {
  const request = { status };
  if (!input.checked) {
    layerRequests.delete(input);
    if (![...layerRequests.values()].some(r => r.status === status)) message(status);
    return;
  }
  layerRequests.set(input, request);
  message(status, tr('Зарежда се…'));
  try {
    await mapReady;
    if (input.checked) await load();
  } catch (error) {
    if (layerRequests.get(input) === request) {
      input.checked = false;
      message(status, tr('Слоят не се зареди. Включи го отново за нов опит.'), true);
    }
    console.warn(error);
  } finally {
    if (layerRequests.get(input) === request) {
      layerRequests.delete(input);
      if (![...layerRequests.values()].some(r => r.status === status) && said.get(status) === tr('Зарежда се…'))
        message(status);
    }
  }
}

// Слоевете за посоченото и за избраното. Докато няма такова, са изключени: иначе MapLibre обхожда празните им
// плочки във всеки кадър и прерисува земята под тях.
const OUTLINES = {
  'th-hover': ['th-hover-fill', 'th-hover-relief', 'th-hover-line'],
  'th-selected': ['th-selected-line', 'th-selected-pt', 'th-selected-icon'],
};
function outline(source, features) {
  const ids = OUTLINES[source], shown = map.getLayer(ids[0]) && map.getLayoutProperty(ids[0], 'visibility') !== 'none';
  if (!features.length && !shown) return;
  map.getSource(source).setData(collection(features));
  setVis(ids, features.length > 0);
}

const LAYER_IDS = {
  'temples-points': ['temples-points'],
  'temples-outline': ['temples-outline'],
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

function dismissIntro() {
  if (!state.intro) return;
  state.intro = false;
  updateTemples();
  applyThemeVisibility();
}

let templeBatch = 0;
function addTemples(visible) {
  const batch = ++templeBatch, center = map.getCenter().toArray();
  const queue = visible.filter((temple) => temple.building && !models.has(temple.id)).map((temple) => {
    const order = metres(center, temple.building.centroid);
    return { order, ready: scene.prepareTemple(temple, { order }), add: () => addTemple(temple) };
  });
  return enterScene(queue, () => batch === templeBatch);
}

function updateTemples() {
  if (!map.getSource('temple-points')) return;
  const all = [...temples.values()];
  const visible = all.filter(templeVisible);
  const footprints = all.filter((t) => t.building && (featuredTemples.has(t.id) || templeVisible(t)));
  addTemples(visible).catch(console.warn);
  map.getSource('temple-points').setData(collection(visible.map((t) =>
    point(t.building?.centroid ?? [t.lon, t.lat], { i: t.id, name: t.name, faith: t.faith }, t.id))));
  map.getSource('temple-footprints').setData(collection(footprints.map((t) => ({
    type: 'Feature', id: t.id, properties: { i: t.id, faith: t.faith },
    geometry: { type: 'Polygon', coordinates: t.building.rings },
  }))));
  syncModels();
}

// Забележителните сгради, манастирите и избраните обекти са с 3D модел винаги.
// Храм в такава сграда се показва със своя модел, дори вероизповеданието да е изключено.
const alwaysTemples = new Set(featuredTemples);
const allTempleData = once(() => Promise.all(Object.values(templeData).map((load) => load())));
// Оставяме един кадър между моделите. Последователните scheduler.yield() могат
// да се изпълнят преди едно и също рисуване и да задържат кадъра.
const yieldToBrowser = () => new Promise((resolve) => requestAnimationFrame(() => {
  if (window.scheduler?.yield) window.scheduler.yield().then(resolve);
  else setTimeout(resolve, 0);
}));
// Натискането предхожда първия кадър на завъртането, в който isMoving() става вярно.
let rotationRelease;
map.getCanvasContainer().addEventListener('mousedown', ({ button, ctrlKey }) => {
  const startsRotation = button === 2 || (button === 0 && ctrlKey);
  if (!startsRotation || rotationRelease || !map.dragRotate.isEnabled()) return;
  const release = new AbortController();
  const options = { capture: true, signal: release.signal };
  rotationRelease = new Promise((resolve) => {
    function finish() {
      release.abort();
      rotationRelease = null;
      resolve();
    }
    window.addEventListener('mouseup', (up) => { if (up.button === button) finish(); }, options);
    window.addEventListener('blur', finish, options);
  });
}, { capture: true });

const fingerRest = phone ? restAfterTouch(map.getCanvasContainer()) : null;
async function waitForLandmarkTurn() {
  await yieldToBrowser();
  await fingerRest?.();
  while (rotationRelease || map.isMoving()) {
    await (rotationRelease ?? new Promise((resolve) => map.once('moveend', resolve)));
    await yieldToBrowser();
    await fingerRest?.();
  }
}

async function loadLandmarksWithRetry(retry = true) {
  try {
    await loadLandmarkModels();
    const status = $('#map-status');
    if (status.querySelector('button')) message(status);
    return;
  } catch (error) {
    console.warn('3D забележителности:', error);
  }
  if (retry) {
    const again = () => {
      window.removeEventListener('online', again);
      map.off('moveend', again);
      loadLandmarksWithRetry(false);
    };
    window.addEventListener('online', again);
    map.on('moveend', again);
  }
  const status = $('#map-status');
  if (status.hidden) {
    message(status, tr('Част от 3D моделите не се заредиха.'), true);
    const button = document.createElement('button');
    button.textContent = tr('Опитай отново');
    button.onclick = () => location.reload();
    status.append(' ', button);
  }
}

/** Обещания за задачите по реда, в който стават готови: бавна отливка не задържа построените след нея. */
function asReady(items) {
  const slots = items.map(() => {
    let fill;
    return { turn: new Promise((resolve) => { fill = resolve; }), fill };
  });
  let next = 0;
  for (const item of items) Promise.resolve(item.ready).then(() => slots[next++].fill(item));
  return slots.map(({ turn }) => turn);
}

/** Подготвя шейдърите на новия модел, докато още е скрит, за да не спре картата в кадъра, в който се появи. */
async function warmUp(model) {
  if (model.visible) return; // сграда с няколко записа идва по веднъж за всеки, а вече се вижда
  await scene.prewarm(model).catch((error) => console.warn('Подготовка на шейдърите:', error));
}
async function showModel(model) {
  if (!model) return;
  await warmUp(model);
  syncModels();
}
/**
 * Моделите от queue ({ order, ready, add }) влизат в сцената един по един, щом се построят, най-близкият пръв.
 * Докато картата се движи, чакат. wanted() спира опашката, ако вече не е нужна.
 */
async function enterScene(queue, wanted = () => true) {
  for (const turn of asReady(queue.sort((a, b) => a.order - b.order))) {
    const { add } = await turn;
    await waitForLandmarkTurn();
    if (!wanted()) return;
    const model = add();
    if (!model) continue;
    await warmUp(model);
    await waitForLandmarkTurn();
    syncModels();
  }
}

const loadLandmarkModels = once(async () => {
  const ids = new Set([...ALWAYS_LAYERS, ...[...ALWAYS_KEYS].map((key) => key.split(':')[0])]);
  const layers = [...ids].map((id) => themes.byId[id]).filter(Boolean);
  const [, , results] = await Promise.all([getAtlas(), getLandmarks(),
    Promise.allSettled([allTempleData(), ...layers.map((l) => l.load())])]);
  await waitForLandmarkTurn();

  const center = map.getCenter().toArray();
  const records = [];
  const refs = new Set();
  for (const l of layers) {
    for (const f of l.data?.features ?? []) {
      if (f.geometry.type !== 'Point') continue;
      // Останалите записи от слоя (например другите разкопки) се строят, когато слоят се включи.
      if (!ALWAYS_LAYERS.has(l.id) && !ALWAYS_KEYS.has(`${l.id}:${f.id}`)) continue;
      const { ref, footprint, marker } = TH.placeOf(atlas, l, f);
      if (ref != null) refs.add(ref);
      records.push({ l, f, order: metres(center, footprint?.at ?? marker ?? f.geometry.coordinates) });
    }
  }
  const queue = [];
  for (const [key, ref] of Object.entries(atlas.refs)) {
    const id = Number(key.slice(2));
    if (!key.startsWith('t:') || !refs.has(ref) || !temples.has(id)) continue;
    alwaysTemples.add(id);
    const temple = temples.get(id);
    if (!temple.building) continue;
    templeOnSite.set(ref, temple);
    const order = metres(center, temple.building.centroid);
    queue.push({ order, ready: scene.prepareTemple(temple, { order }), add: () => addTemple(temple) });
  }
  for (const { l, f, order } of records) {
    queue.push({ order, ready: placeModels.prepare(l, f, atlas, { order }), add: () => placeModels.addRecord(l, f, atlas) });
  }
  await scene.prewarm().catch((error) => console.warn('Подготовка на шейдърите:', error));
  await enterScene(queue);
  syncModels();
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
  performance.mark('landmarks-ready'); // scripts/dev/flight.py мери след това
});

/** Подробните модели от слоя; останалите вече са добавени (placeModels.addLayer). */
function addPreparedModels(l) {
  const center = map.getCenter().toArray();
  return enterScene(l.data.features.filter((f) => f.geometry.type === 'Point').map((f) => {
    const order = metres(center, f.geometry.coordinates);
    return { order, ready: placeModels.prepare(l, f, atlas, { order }), add: () => placeModels.addRecord(l, f, atlas) };
  }).filter(({ ready }) => ready));
}
const addPrepared = (l, f) => showModel(placeModels.addRecord(l, f, atlas));

// Кое се вижда, решават visibility.js и scene.js; тук се събира състоянието на страницата.
function syncModels() {
  scene.sync({
    show: modelsOn(), zoom: map.getZoom(), refs: atlas?.refs,
    themesOn: themes.on, route: themes.route,
    selected: state.poi ? `${state.poi.l.id}:${state.poi.f.id}` : '',
    featured: state.intro ? featuredKey : '',
    templeOn: (id) => templeVisible(temples.get(id)) || alwaysTemples.has(id),
    scans: checked('scans-3d') ? scans : [],
  });
}

function applyThemeVisibility() {
  TH.applyThemes(map, themes, modelsOn());
  setVis(['featured-theatre'], state.intro);
  syncModels();
}

function applyLayerToggles() {
  scene.scans.visible = checked('scans-3d');
  document.querySelectorAll('[data-layer]').forEach((el) => {
    const key = el.dataset.layer;
    if (key === 'basemap-labels') setVis(state.baseLabels.filter((id) => !/poi/.test(id)), el.checked);
    else if (key === 'basemap-poi') setVis(state.basePoi, el.checked);
    else setVis(LAYER_IDS[key], el.checked);
  });
  setVis(state.baseBuildings, !checked('context') || !map.getLayer('context'));
  // Градският изглед важи само за кадастралните сгради; изключен, те са сиви.
  $('#city-look').disabled = !checked('context');
  showCity();
  applyThemeVisibility();
}

/** Градският изглед строи сградите в 3D сцената; без него (или ако не тръгне) ги рисува MapLibre в сиво. */
let cityReady = false;
function showCity() {
  const look = !checked('context') ? null : $('#city-look').checked && cityReady ? 'look' : 'grey';
  scene.city.show(look === 'look');
  showCityLayer(map, look);
}

async function loadCityContext(input) {
  await getAtlas();
  if (input.checked && !map.getLayer('context')) {
    try {
      await scene.city.open();
      cityReady = true;
    } catch (error) {
      console.warn('Градски изглед:', error);
    }
    addCityLayer(map, atlas);
    map.moveLayer('context', 'temple-hit');
    showCity();
  }
}

/** Група с `area` (Витоша) е далеч от центъра: при включване картата отлита до нея, ако е другаде. */
function showArea(g) {
  if (!g.area || state.poi || state.selected >= 0) return;
  const [[w, s], [e, n]] = g.area;
  const { lng, lat } = map.getCenter();
  if (lng > w && lng < e && lat > s && lat < n) return;
  // На телефон панелът е отдолу: планината се побира във видимата ивица над него.
  const side = $('#layers').hidden ? null : $('#layers').getBoundingClientRect();
  const left = !side || compact.matches ? 24 : side.right + 20;
  const bottom = side && compact.matches ? Math.max(30, innerHeight - side.top + 12) : 30;
  flight.to({ bounds: g.area, bearing: 0, pitch: 55 }, { padding: { left, top: 85, right: 30, bottom } });
}

async function toggleTheme(l, navigate = true) {
  dismissIntro();
  if (l.input.checked) {
    await loadToggle(l.input, async () => {
      await l.load();
      if (!l.input.checked) return;
      if (l.geometry !== 'polygon' && l.style.icon !== 'gate') await Promise.all([getAtlas(), getLandmarks()]);
      if (!l.input.checked) return;
      TH.addThemeLayer(map, l, { atlas, beforeId: map.getLayer('context') ? 'context' : 'temple-hit', labelColor: C.label, halo: C.halo });
      placeModels.addLayer(l, atlas);
      if (atlas) addPreparedModels(l).catch(console.warn);
      themes.on.add(l.id);
      if (navigate) showArea(l.group);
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
$('#city-look').checked = cityLookChosen();
$('#city-look').addEventListener('change', (e) => {
  chooseCityLook(e.target.checked);
  showCity();
});
async function applyTransit(input) {
  const toggle = (t) => input.dataset.transit === 'live' ? t.toggleLive(input) : t.toggleMode(input.dataset.transit, input);
  if (!input.checked) {
    message($('#transit-load'));
    if (transport) await toggle(transport);
    return;
  }
  await loadToggle(input, async () => {
    const t = await getTransport();
    if (!$('#stage').inert) await toggle(t);
  }, $('#transit-load'));
}
/* Живите позиции са включени по подразбиране (линиите не); зареждат се при първото отваряне на картата. */
document.querySelectorAll('[data-transit]').forEach((input) => input.addEventListener('change', () => {
  dismissIntro();
  applyTransit(input);
}));

/* ---------- взаимодействие с картата ---------- */
let parkPopup;
function detailPadding(panel) {
  const frame = map.getContainer().getBoundingClientRect();
  const detail = panel.getBoundingClientRect();
  if (compact.matches && detail.width >= frame.width * 0.8) {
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
// Масив, защото обикновен обект { x, y } MapLibre приема за настройки и търси в целия екран.
const hitAt = ({ x, y }, layers) => layers.length ? map.queryRenderedFeatures([x, y], { layers })[0] : undefined;

// Записите с контур по слоеве. Не се менят, докато атласът е същият.
const siteRecords = new WeakMap();
function recordsOf(l) {
  let cached = siteRecords.get(l);
  if (cached?.atlas !== atlas) {
    const items = [];
    for (const f of l.data?.features ?? []) {
      const { ref, footprint, underground } = TH.placeOf(atlas, l, f);
      if (f.geometry.type !== 'Point' || underground || !footprint) continue;
      items.push({ key: `${l.id}:${f.id}`, route: f.properties.route_name, ref, footprint });
    }
    cached = { atlas, items };
    if (l.data) siteRecords.set(l, cached);
  }
  return cached.items;
}

/** Сградите с контур, които могат да се изберат: от включените слоеве, винаги видимите и храмовете. */
function siteTargets() {
  const context = map.getZoom() >= cityMinzoom(map);
  const flat = (footprint) => (context ? footprint : { ...footprint, height: 0.3 });
  const records = themes.layers.flatMap((l) => recordsOf(l).filter((r) => isOn(r.key, r.route) || (modelsOn() && isAlways(r.key))));
  if (!modelsOn()) for (const t of temples.values()) {
    if (!t.building || !templeVisible(t)) continue;
    const ref = atlas.refs[`t:${t.id}`];
    const { centroid: at, rings } = t.building;
    records.push({ key: `t:${t.id}`, ref, footprint: { at, rings, height: atlas.footprints[ref]?.height ?? 8 } });
  }
  return records.map((r) => ({ ...r, footprint: flat(r.footprint) }));
}
function isOn(key, route) {
  if (key.startsWith('t:')) return templeVisible(temples.get(Number(key.slice(2))));
  return themes.on.has(key.split(':')[0]) && (!route || !themes.route || route === themes.route);
}
const isAlways = (key) => ALWAYS_LAYERS.has(key.split(':')[0]) || ALWAYS_KEYS.has(key);

/** Записът по ключ във вида, който връща pick. */
function hitOf(key, ref) {
  const [kind, id] = key.split(':');
  if (kind === 't') return { key, ref, temple: Number(id) };
  if (kind === 's') return { key, ref, scan: scans.find((s) => s.id === id) };
  const layer = themes.byId[kind];
  const f = layer.data?.features.find((x) => x.id === Number(id)) ?? (key === featuredKey ? start.theatre : null);
  return f && { key, ref, layer, f };
}

/** Какво има под курсора: знак или надпис, после сграда, накрая линия или площ от слой. */
function pick(point) {
  const t = hitAt(point, visibleOnly(['temples-points']));
  if (t) return hitOf(`t:${t.properties.i}`, atlas.refs[`t:${t.properties.i}`]);
  const scan = hitAt(point, visibleOnly(['scan-points']));
  if (scan) return hitOf(`s:${scans[scan.properties.i].id}`);
  const themed = (parts) => {
    const f = hitAt(point, TH.hitLayers(map, themes, parts));
    const l = f && TH.layerOfHit(themes, f);
    return l && hitOf(`${l.id}:${f.id}`, TH.footprintRef(atlas, l, f));
  };
  const icon = themed(['pt', 'label']);
  if (icon) return icon;
  if (hitAt(point, visibleOnly(['featured-theatre']))) return hitOf(featuredKey, atlas.refs[featuredKey]);
  const building = scene.pick(point, siteTargets());
  if (building === 'blocked') return null;
  if (!building) return themed(['line', 'closed', 'fill']);
  const { ref } = building;
  const others = ref == null ? [] : themes.layers.filter((l) => themes.on.has(l.id)).flatMap(recordsOf).filter((r) => r.ref === ref);
  return hitOf(preferredKey([...building.keys, ...others.map((r) => r.key)], { isOn, isAlways }), ref);
}
// С пръст малък обект трудно се уцелва: ако под него няма нищо, се търси и наоколо.
const coarse = matchMedia('(pointer: coarse)');
function pickNear(point) {
  const around = coarse.matches ? [[12, 0], [-12, 0], [0, 12], [0, -12]] : [];
  for (const [dx, dy] of [[0, 0], ...around]) {
    const hit = pick({ x: point.x + dx, y: point.y + dy });
    if (hit) return hit;
  }
  return null;
}

/** Надписът до курсора; обектът, който вече е отворен, не се посочва. */
function hoverInfo(point) {
  const hit = pick(point);
  if (transport?.hitAt(point, !hit)) return { target: null };
  if (!hit) return null;
  const open = state.poi ? `${state.poi.l.id}:${state.poi.f.id}` : `t:${state.selected}`;
  if (hit.key === open) return { target: null };
  if (hit.scan) return { title: hit.scan.name, sub: tr('3D сканиране'), target: hit };
  if (!hit.layer) {
    const t = temples.get(hit.temple);
    return { title: t.name, sub: FAITH[t.faith], target: hit };
  }
  const p = hit.f.properties;
  const type = TH.isUnderground(hit.layer, hit.f) ? tr('Подземен обект') : hit.layer.one;
  const sub = p.line ? tr('Маршрут') : p.n ? `${type} · ${tr('спирка {n} от {stops}', p)}` : p.note ? `${type} · ${p.note}` : type;
  return { title: p.line ? p.route_name : p.name, sub, target: hit };
}
function highlight(hit) {
  const area = hit?.f && hit.f.geometry.type !== 'Point';
  outline('th-hover', area ? [hit.f] : []);
  scene.highlight(area ? null : hit, hit ? siteTargets() : []);
}

function wireMapEvents() {
  if (matchMedia('(any-hover: hover)').matches) createHover({ map, find: hoverInfo, highlight });
  map.on('click', (e) => {
    const hit = pickNear(e.point);
    const stop = transport?.hitAt(e.point, !hit);
    if (stop) {
      if (parkPopup) closePoi();
      transport.show(e, stop);
      return;
    }
    transport?.hidePopup();
    if (!hit) return;
    if (hit.scan) flyToScan(hit.scan.id);
    else if (hit.layer) openPoi(hit.layer, hit.f, e.lngLat.toArray());
    else select(hit.temple);
  });
}

function mark(i, key, val) {
  map.setFeatureState({ source: 'temple-points', id: i }, { [key]: val });
  if (temples.get(i)?.building) map.setFeatureState({ source: 'temple-footprints', id: i }, { [key]: val });
}

const compact = matchMedia('(max-width: 1020px)');
const showLayers = $('#show-layers');
function togglePanel(open) {
  $('#layers').hidden = !open;
  showLayers.setAttribute('aria-expanded', String(open));
}
togglePanel(!compact.matches);
compact.addEventListener('change', () => togglePanel(!compact.matches));
// След завъртане отчитаме новото място на панела и размера на платното.
map.on('resize', () => {
  // MapLibre задава физическия размер на общото платно. При завъртане
  // three.js също трябва да рисува в новия правоъгълник.
  const canvas = map.getCanvas();
  scene.layer.renderer?.setViewport(0, 0, canvas.width, canvas.height);
  const panel = $('.panel--detail:not([hidden])');
  if (panel && !panel.classList.contains('is-full')) map.setPadding(detailPadding(panel));
});
showLayers.addEventListener('click', () => {
  if (compact.matches && $('#layers').hidden) {
    selection++;
    closePoi();
    closeDetail();
    transport?.hidePopup();
  }
  togglePanel($('#layers').hidden);
});
$('#exit-explore').addEventListener('click', () => { togglePanel(false); showLayers.focus(); });

function homeView(initial = false) {
  const side = $('#layers').hidden ? null : $('#layers');
  const left = !side || compact.matches ? 24 : side.getBoundingClientRect().right + 20;
  flight.to({ bounds: [[23.32558, 42.69383], [23.33347, 42.69694]], bearing: HOME.bearing,
    pitch: HOME.pitch, maxZoom: 17.45 }, { padding: { left, top: 85, right: 30, bottom: 30 }, initial });
}
$('#map-home').addEventListener('click', async () => {
  selection++;
  await mapReady;
  closePoi();
  closeDetail();
  transport?.hidePopup();
  if (compact.matches) togglePanel(false);
  homeView();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#stage').inert) return;
  selection++;
  flight.stop();
  if (state.poi) closePoi();
  else if (state.selected >= 0) closeDetail();
  else if (transport?.hidePopup()) return;
  else if (!$('#layers').hidden) togglePanel(false);
});

/* ---------- избор и детайли ---------- */
/** Обещанието или undefined, ако не е изпълнено за толкова милисекунди: картата не чака модел до безкрай. */
const within = (ms, promise) => Promise.race([promise, new Promise((resolve) => { setTimeout(resolve, ms); })]);
const modelLift = (height) => height >= 30 ? height / 3 : 0;
async function prepareModel(model) {
  if (!model?.visible) return;
  let timeout;
  try {
    await Promise.race([scene.prewarm(model), new Promise((resolve) => { timeout = setTimeout(resolve, 300); })]);
  } catch (error) {
    console.warn('Подготовка на шейдърите:', error);
  } finally {
    clearTimeout(timeout);
  }
}
async function select(id) {
  const request = ++selection;
  try {
    if (!temples.has(id)) {
      const match = (await searchData()).temples.find((t) => t.id === id);
      if (!match) return request === selection && invalidAddress();
      await templeData[match.faith]();
    }
    await Promise.all([getPhotos(), mapReady]);
  } catch (error) {
    if (request === selection) message($('#map-status'), tr('Обектът не се зареди. Опитай отново.'), true);
    return;
  }
  if (request !== selection) return;
  flight.stop();
  const t = temples.get(id);
  message($('#map-status'));
  if (compact.matches) togglePanel(false);
  recordObject(`#hram-${t.id}`);
  closePoi(false);
  transport?.hidePopup();
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = id;
  // Избраният храм минава пръв. Картончето не го чака: височината му идва с модела.
  const built = scene.prepareTemple(t, { urgent: true });
  const describe = () => templeCard(t, wiki[t.id], models.get(id)?.userData.height);
  built?.then(() => {
    showModel(addTemple(t));
    if (request === selection) fillFacts($('#d-facts'), describe().facts);
  });
  dismissIntro();
  updateTemples();
  mark(id, 'selected', true);

  const b = t.building;
  const card = describe();
  const tag = $('#d-faith');
  tag.replaceChildren(legendIcon(t.faith, C.faith[t.faith]), document.createTextNode(card.kind));
  tag.className = `tag tag--${t.faith}`;
  $('#d-name').textContent = card.name;
  $('#d-addr').textContent = card.address;
  $('#d-desc').textContent = card.description;
  $('#d-hist').textContent = card.history;
  $('#d-hist').closest('details').hidden = !card.history;
  const src = $('#d-src');
  src.href = card.source || 'https://visitsofia.bg'; src.hidden = !card.source;
  $('#d-route').href = card.route;
  nearby($('#d-nearby'), [[t.lon, t.lat]]);
  fillFacts($('#d-facts'), card.facts);
  showPhoto($('#d-photo'), photoOfTemple(t), t.name);
  fillLinks($('#d-links'), card.links);
  fillFacts($('#d-data'), card.data);

  $('#detail').hidden = false;
  focusCard('#d-name');
  document.body.classList.add('has-detail');
  $('#detail').scrollTop = 0;

  if (b) {
    // Камерата се цели по височината на модела.
    const [view] = await Promise.all([OWN_VIEW.has(id) && within(4000, viewOf(templeJob(t))), within(4000, built)]);
    const model = models.get(id), height = model?.userData.height;
    await prepareModel(model);
    if (request !== selection) return;
    aim(request, templeCamera(b, height, map.getBearing(), view || undefined),
      { padding: detailPadding($('#detail')), lift: modelLift(height) });
  }
  markCurrent(`t:${id}`);
}
function closeDetail() {
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = -1;
  $('#detail').hidden = true;
  if (!state.poi) document.body.classList.remove('has-detail');
  if (lists.current().startsWith('t:')) markCurrent();
  if (location.hash.startsWith('#hram-')) clearObject();
  updateTemples();
}
$('#d-close').addEventListener('click', () => { selection++; flight.stop(); closeDetail(); });
async function stepTemple(step) {
  const { temples: index } = await searchData();
  const i = index.findIndex((t) => t.id === state.selected);
  if (i >= 0) select(index[(i + step + index.length) % index.length].id);
}
$('#d-prev').addEventListener('click', () => stepTemple(-1));
$('#d-next').addEventListener('click', () => stepTemple(1));

/* ---------- обект от тематичен слой ---------- */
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
    if (request === selection) message($('#map-status'), tr('Обектът не се зареди. Опитай отново.'), true);
    return;
  }
  if (request !== selection) return;
  if (!f) return invalidAddress();
  flight.stop();
  message($('#map-status'));
  if (compact.matches) togglePanel(false);
  recordObject(`#obekt-${l.id}-${f.id}`);
  if (state.selected >= 0) closeDetail();
  closePoi(true, false);
  transport?.hidePopup();
  state.poi = { l, f };
  dismissIntro();
  TH.registerThemeIcons(map, l);
  placeModels.addRecord(l, f, atlas);
  syncModels();
  // Избраният обект минава пръв и се появява, щом е готов.
  const built = placeModels.prepare(l, f, atlas, { urgent: true });
  built?.then(() => addPrepared(l, f));
  const p = f.properties;
  const place = TH.siteOf(l, f);
  const underground = TH.isUnderground(l, f);
  const route = p.line || p.route_id != null;
  const at = p.line ? TH.stopsOf(l, p.route_id)[0]?.geometry.coordinates || TH.anchorOf(f)
    : place?.marker ?? (place?.cadastre ? TH.footprintOf(atlas, l, f)?.at : null) ?? TH.anchorOf(f);
  const key = `${l.id}:${f.id}`;
  markCurrent(key);
  if (l.id === 'parkove') {
    document.title = p.name + ' · ' + pageTitle;
    outline('th-selected', [f]);
    openPark(f, placePhotos.get(key) ?? [], clickAt, at, request);
    return;
  }

  const stops = route ? TH.stopsOf(l, p.route_id) : [];
  const card = poiCard(l, f, { underground, fields: themes.catalog.fields, stops, at, website: place?.website });
  const tag = $('#p-kind');
  tag.replaceChildren(TH.keyEl(l, f), document.createTextNode(card.kind));
  $('#poi').style.setProperty('--faith', `var(${l.group.color})`);
  $('#p-name').textContent = card.name;
  $('#p-addr').textContent = card.address;
  $('#p-addr').hidden = !card.address;
  showPhoto($('#p-photo'), placePhotos.get(key)?.[0], p.name);
  nearby($('#p-nearby'), [at]);
  fillFacts($('#p-facts'), card.facts);

  $('#p-route').href = card.route;
  const site = $('#p-site');
  site.hidden = !card.website;
  if (card.website) site.href = card.website;
  const links = $('#p-links');
  fillLinks(links, card.links);
  links.hidden = !links.children.length;

  $('#p-desc').textContent = card.description;
  $('#p-desc').hidden = !card.description;
  $('#p-hist').textContent = card.history;
  $('#p-hist-box').hidden = !card.history;

  // маршрутът, от който е спирката: описание и всички спирки по ред
  const trip = $('#p-trip');
  trip.hidden = !route;
  if (route) {
    $('#p-trip-name').textContent = p.line ? tr('Спирки по маршрута') : p.route_name;
    $('#p-trip-desc').textContent = (p.line ? stops[0]?.properties.route_description : p.route_description) || '';
    $('#p-stops').replaceChildren(...stops.map((x) => {
      const item = finder.poi(l, x);
      item.subtitle = TH.isUnderground(l, x) ? tr('Подземен обект') : x.properties.address;
      return lists.button(item);
    }));
    const line = l.data.features.find((x) => x.properties.line && x.properties.route_id === p.route_id);
    $('#p-trip-all').hidden = !line || !!p.line;
    $('#p-trip-all').onclick = () => line && openPoi(l, line);
  }

  const footprint = TH.footprintOf(atlas, l, f);
  const marker = TH.markerAt(atlas, l, f);
  const geometry = marker ? { type: 'Point', coordinates: marker } : f.geometry;
  const selected = { ...f, geometry, properties: { ...p, selectedIcon: TH.iconId(l, f) } };
  outline('th-selected', [selected]);
  $('#poi').hidden = false;
  focusCard('#p-name');
  document.body.classList.add('has-detail');
  $('#poi').scrollTop = 0;

  // Камерата се цели по височината на сградата, затова я чака. Паметник не чака: отливката е около секунда.
  const [own] = await Promise.all([within(4000, placeModels.viewOf(l, f, atlas)), footprint && within(4000, built)]);
  // На място с храм записът няма свой модел: стои този на храма.
  const model = placeModels.modelOf(key) ?? models.get(templeOnSite.get(TH.footprintRef(atlas, l, f))?.id);
  await prepareModel(model);
  if (request !== selection) return;
  const padding = detailPadding($('#poi'));
  const view = own ?? l.view ?? landmarks?.landmarkView(l, f, atlas);
  const camera = poiCamera({ geometry: f.geometry, footprint, at, view, line: !!p.line, route, zoom: map.getZoom(), bearing: map.getBearing() });
  const { padding: margin, ...frame } = camera.options ?? {};
  aim(request, camera.fly ?? { bounds: camera.fit, margin, ...frame },
    { padding, lift: modelLift(placeModels.boundsOf(model)?.max.z) });
}

function openPark(f, photos, clickAt, at, request) {
  const p = f.properties;
  const body = document.createElement('section');
  body.className = 'park-card';
  const heading = document.createElement('h3');
  heading.textContent = p.name;
  body.append(heading);
  if (photos.length) body.append(photoGallery(photos, p.name));
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = tr('Градски транспорт до парка');
  const section = document.createElement('div');
  section.className = 'nearby';
  details.append(summary, section);
  body.append(details);
  const access = [...(p.entrances ?? [])].sort((a, b) => metres(a, clickAt ?? at) - metres(b, clickAt ?? at));
  details.addEventListener('toggle', () => {
    if (details.open && !section.firstChild) nearby(section, access.length ? access : [clickAt ?? at]);
  });
  if (!clickAt) {
    aim(request, { bounds: TH.boundsOf(f), margin: 28, pitch: 32, maxZoom: 16.9 }, { padding: {
      top: 60, left: $('#layers').hidden ? 18 : $('#layers').getBoundingClientRect().right + 12, right: 20,
      bottom: compact.matches ? Math.ceil(map.getContainer().clientHeight * 0.42) : 20,
    } });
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
function closePoi(hide = true, resetAddress = hide) {
  if (!state.poi) return;
  const previousHash = `#obekt-${state.poi.l.id}-${state.poi.f.id}`;
  state.poi = null;
  const park = parkPopup;
  parkPopup = null;
  park?.remove();
  syncModels();
  outline('th-selected', []);
  $('#poi').hidden = true;
  if (hide) {
    document.body.classList.remove('has-detail');
    markCurrent();
  }
  if (resetAddress && location.hash === previousHash) clearObject();
}
$('#p-close').addEventListener('click', () => { selection++; flight.stop(); closePoi(); });

/* ---------- списъци с обекти и търсачка в панела ---------- */
const finder = createFinder({
  themes, photoOf, colors: { faith: C.faith, scan: C.templeSel },
  open: { temple: select, scan: flyToScan, poi: openPoi },
});
const lists = createObjLists(loadIndex);
const markCurrent = lists.markCurrent;
const refreshLists = lists.refresh;

document.querySelectorAll('canvas[data-icon]').forEach((canvas) => {
  const icon = canvas.dataset.icon;
  paintIcon(canvas, icon, C.faith[icon] ?? C.templeSel);
});
document.querySelectorAll('#temples-sub [data-faith]').forEach((input) => {
  const { faith } = input.dataset, row = input.closest('.lrow');
  lists.attach(row, start.counts[faith], (index) => finder.temples(index, faith));
});
lists.attach($('#scan-row'), start.counts.scans, finder.scans);
TH.buildPanel($('#theme-layers'), themes, toggleTheme,
  (row, l) => lists.attach(row, start.counts[l.id], (index) => finder.layer(index, l)),
  () => { applyThemeVisibility(); refreshLists(); });

let searchRequest = 0;
async function renderFinder(q = '') {
  const request = ++searchRequest;
  const box = $('#finder-list');
  const needle = TH.norm(q.trim());
  box.hidden = !needle;
  if (!needle) { box.replaceChildren(); return; }
  message(box, tr('Търсене…'));
  let index;
  try {
    index = await loadIndex();
  } catch (error) {
    if (request === searchRequest) message(box, tr('Търсенето не се зареди. Въведи заявката отново.'), true);
    return;
  }
  if (request !== searchRequest) return;
  lists.sections(box, finder.sections(index, needle));
}
$('#q').addEventListener('input', (e) => renderFinder(e.target.value));
$('#q').addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); e.target.value = ''; renderFinder(''); } });

/* ---------- преходи между началната страница и картата ---------- */
export function leaveMap() {
  document.title = pageTitle;
  selection++;
  flight.stop();
  closePoi();
  closeDetail();
  transport?.hidePopup();
  if (compact.matches) togglePanel(false);
  const live = $('[data-transit="live"]');
  if (live.checked) transport?.toggleLive({ checked: false });
}

let opened = false;
export async function openMap(hash, returning) {
  const request = ++selection;
  await mapReady;
  if (request !== selection || $('#stage').inert) return;
  const again = !opened && visit?.arrived;
  opened = true;
  const live = $('[data-transit="live"]');
  if (transport) { if (live.checked && returning) transport.toggleLive(live); }
  else document.querySelectorAll('[data-transit]:checked').forEach(applyTransit);
  if (hash === '#stage') {
    markCurrent();
    const hadCard = state.poi || state.selected >= 0;
    flight.stop();
    closePoi();
    closeDetail();
    document.title = pageTitle;
    if (hadCard) showLayers.focus({ preventScroll: true });
    if (returning) homeView();
    return;
  }
  document.title = pageTitle;
  const view = readView(hash, REGION);
  if (view) {
    closePoi();
    closeDetail();
    transport?.hidePopup();
    if (compact.matches) togglePanel(false);
    if (again) return;
    const left = $('#layers').hidden ? 24 : $('#layers').getBoundingClientRect().right + 20;
    return flight.to(view, { padding: { left, top: 85, right: 30, bottom: 30 }, initial: true });
  }
  if (again) resumed = selection + 1;
  const temple = hash.match(/^#hram-(\d+)$/);
  const scan = hash.match(/^#sken-([a-z0-9_-]+)$/);
  const poi = hash.match(/^#obekt-([a-z_]+)-(\d+)$/);
  if (temple) return select(Number(temple[1]));
  if (scan) return flyToScan(scan[1]);
  if (poi && themes.byId[poi[1]]) return openPoi(themes.byId[poi[1]], { id: Number(poi[2]) });
  invalidAddress();
}

mapReady.then(() => {
  restoreLayers();
  const context = $('[data-layer="context"]');
  if (context.checked) loadToggle(context, () => loadCityContext(context)).then(applyLayerToggles);
  bindViewLink(map);
  addOverview(map);
});
