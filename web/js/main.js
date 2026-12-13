// София Туризъм: кадастрални плочки, тематични слоеве и 3D модели.
import { makeProjector, cssVar, metres } from './geom.js';
import * as TH from './layers.js';
import { addCityLayer, loadCity } from './city.js';
import { createCityFacades, FACADES_ZOOM, SAMPLE_FACADES } from './facades.js';
import { createProceduralFacades } from './procedural-facades.js';
import { ALWAYS_KEYS, ALWAYS_LAYERS, createPlaces, ENTRANCES_ZOOM, PLACES_ZOOM } from './places.js';
import { createTerrain, REGION } from './terrain.js';
import { createFlight } from './flight.js';
import { legendIcon, paintIcon, registerIcon } from './icons.js';
import { loadScan } from './scan.js';
import { THEATRE_VIEW } from './theatre.js';
import { templeViews } from './models.js';
import { loadPlacePhotos, photoGallery, showPhoto } from './photos.js';
import { createIntro } from './intro.js';
import { createScene } from './scene.js';
import { once, readJSON } from './data.js';
import { createFinder } from './finder.js';
import { createObjLists } from './objlist.js';
import { FAITH, fillFacts, fillLinks, poiCard, poiCamera, templeCamera, templeCard } from './details.js';

const maplibregl = window.maplibregl;
if (location.hash.startsWith('#hram-')) history.scrollRestoration = 'manual';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s) => document.querySelector(s);

const ORIGIN = [23.3225, 42.6965]; // център на сцената (пл. „Св. Неделя“)
const HOME = { center: [23.32965, 42.69542], zoom: 16.8, pitch: 51, bearing: 101 };

const C = {
  land: cssVar('--map-land'), land2: cssVar('--map-land-2'), park: cssVar('--map-park'), water: cssVar('--map-water'),
  road: cssVar('--map-road'), roadMajor: cssVar('--map-road-major'), label: cssVar('--map-label'), halo: cssVar('--map-halo'),
  temple: cssVar('--map-temple'), templeSel: cssVar('--map-temple-selected'),
  faith: { orthodox: cssVar('--faith-orthodox'), catholic: cssVar('--faith-catholic'), islam: cssVar('--faith-islam'), jewish: cssVar('--faith-jewish') },
};
const faithColor = ['match', ['get', 'faith'], 'catholic', C.faith.catholic, 'islam', C.faith.islam, 'jewish', C.faith.jewish, C.faith.orthodox];

const state = { selected: -1, hover: -1, hoverKey: '', poi: null, intro: true, baseLabels: [], baseBuildings: [] };

// Без WebGL 2 няма карта (three.js и MapLibre 5): казваме го и пращаме към списъка, вместо празно поле.
if (!document.createElement('canvas').getContext('webgl2')) {
  $('#map-fallback').hidden = false;
  throw new Error('Браузърът няма WebGL 2.');
}

// Подложката е единствената външна услуга, без която картата не тръгва. Ако OpenFreeMap не отговори
// за 8 с, картата започва с празна подложка: обектите, релефът и 3D моделите са от сайта.
const BASE_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const loadBaseStyle = () => fetch(BASE_STYLE, { signal: AbortSignal.timeout(8000) })
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`подложка: HTTP ${r.status}`))))
  .catch((error) => { console.warn(error); return null; });

const [start, themes, baseStyle] = await Promise.all([
  readJSON('data/start.json'),
  TH.loadThemes(),
  loadBaseStyle(),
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
/** Снимката на обект по ключ; храмовете без своя снимка вземат тази от Уикипедия. */
const photoOf = (key) => placePhotos.get(key)?.[0] ?? (key.startsWith('t:') ? wiki[key.slice(2)]?.photo : undefined);
const photoOfTemple = (t) => photoOf(`t:${t.id}`);
let transport;
const transportModule = once(() => import('./transport.js'));
const getTransport = once(async () => {
  const [{ createTransport }] = await Promise.all([transportModule(), mapReady]);
  return (transport = createTransport(map, {
    Popup: maplibregl.Popup, status: $('#transit-status'), label: C.label, halo: C.halo,
    onLine: (r) => lineFinder?.show(r),
  }));
});
// Търсачката на линии се зарежда с транспорта: при първото докосване на полето или включване на вид.
let lineFinder;
const getLineFinder = once(async () => {
  const [{ createLineFinder }, t] = await Promise.all([import('./transit-finder.js'), getTransport()]);
  lineFinder = createLineFinder({
    input: $('#transit-q'), list: $('#transit-lines'), current: $('#transit-line'),
    lines: (query) => t.lines(query), pick: pickLine, clear: () => t.clearLine(),
  });
  lineFinder.show(null);
  return lineFinder;
});
$('#transit-q').addEventListener('focus', () => getLineFinder().then((f) => f.refresh()), { once: true });
const nearby = async (host, access) => (await transportModule()).showNearby(host, access);

const collection = (features = []) => ({ type: 'FeatureCollection', features });
const point = (coordinates, properties, id) => ({ type: 'Feature', id, properties, geometry: { type: 'Point', coordinates } });

/* ---------- карта ---------- */
const FALLBACK_STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': C.land } }],
};
// Бутоните и описанието на картата са на български (WCAG 3.1.2), а описанието чете екранният четец.
const LOCALE = {
  'Map.Title': 'Интерактивна 3D карта на София. Същите обекти са в търсачката и в списъка с храмове под картата.',
  'NavigationControl.ZoomIn': 'Приближи', 'NavigationControl.ZoomOut': 'Отдалечи',
  'NavigationControl.ResetBearing': 'Завърти на север',
  'AttributionControl.ToggleAttribution': 'Източници на картата', 'AttributionControl.MapFeedback': 'Обратна връзка за картата',
  'Popup.Close': 'Затвори', 'ScaleControl.Meters': 'м', 'ScaleControl.Kilometers': 'км',
};
const map = new maplibregl.Map({
  container: 'map',
  style: baseStyle ?? FALLBACK_STYLE,
  locale: LOCALE,
  ...HOME,
  // Докато релефът се зарежда, центърът на изгледа е на земята: когато дойде плочката, камерата
  // се вдига заедно с нея и картината не подскача. Полетите (flight.js) управляват височината сами.
  centerClampedToGround: true,
  maxPitch: 85,
  maxBounds: REGION,
  minZoom: 8,
  // Изглаждане на ръбовете (MSAA): без него прозорците и тънките части на 3D моделите трептят при
  // движение. В MapLibre 5 се задава тук; старата опция antialias вече не се чете.
  canvasContextAttributes: { antialias: true },
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-right');
if (!baseStyle) {
  const notice = $('#base-notice');
  notice.hidden = false;
  notice.querySelector('button').addEventListener('click', () => location.reload());
}

// Докато плочките на подложката и релефа не са дошли, моделите стоят в празно поле.
// Картата се показва плавно, когато стилът, източниците и плочките под изгледа са заредени,
// и най-късно след 3 с. (areTilesLoaded е вярно и преди първата заявка за плочка.)
function showLoadedMap() {
  map.getContainer().classList.remove('is-loading');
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

function recolorBase() {
  for (const l of map.getStyle().layers) {
    const id = l.id.toLowerCase();
    const set = (p, v) => { try { map.setPaintProperty(l.id, p, v); } catch { /* слой без това свойство */ } };
    if (l.filter) {
      const filter = guardNumbers(l.filter);
      if (JSON.stringify(filter) !== JSON.stringify(l.filter)) map.setFilter(l.id, filter);
    }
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
const terrain = createTerrain(map, origin, mScale);
const flight = createFlight(map, terrain, { reduced: () => motion.matches });

const placeModels = createPlaces(themes, project, (l, f, modelAtlas, footprint) => landmarks?.buildLandmark(l, f, modelAtlas, project, footprint));
// По подразбиране само няколко сгради са с прозорци, а останалите са сиви обеми (facades.js).
// С ?facades=all се виждат всички фасади и процедурните прозорци по всяка сграда.
const allFacades = new URLSearchParams(location.search).get('facades') === 'all';
const cityFacades = createCityFacades(project, getLandmarks, allFacades ? null : SAMPLE_FACADES);
const proceduralFacades = createProceduralFacades(project);
const scene = createScene({ map, origin, project, terrain, places: placeModels, cityFacades, proceduralFacades });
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
  if (!s || request !== selection || !input.checked) return;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  flight.to({ center: [s.lon, s.lat], zoom: 19, pitch: 62, bearing: map.getBearing() + 25 },
    { padding: { left: 0, right: 0, top: 0, bottom: 0 } });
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
  map.addLayer(scene.layer);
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
  placeModels.addRecord(featuredLayer, start.theatre, atlas);
  map.addSource('th-selected', { type: 'geojson', data: collection() });
    map.addLayer({ id: 'th-selected-line', type: 'line', source: 'th-selected', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': C.templeSel, 'line-width': 3.5 } });
    map.addLayer({ id: 'th-selected-pt', type: 'circle', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': C.templeSel, 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    map.addLayer({
      id: 'th-selected-icon', type: 'symbol', source: 'th-selected', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'icon-image': ['get', 'selectedIcon'], 'icon-size': 0.95, 'icon-allow-overlap': true },
    });
  updateTemples();
  applyLayerToggles();
  // Кадастралните сгради са включени от началото (сивите обеми; три сгради с фасади).
  const context = $('[data-layer="context"]');
  if (context.checked) loadToggle(context, () => loadCityContext(context)).then(applyLayerToggles);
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
  homeView(true);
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
const dismissIntro = () => intro?.hide();
/**
 * Въведението е отворено или скрито. Докато е отворено, се виждат избраните храмове и театърът.
 * „Разгледай картата“ (explore) връща началния изглед към новия отстъп, ако камерата не е местена.
 */
function introToggled(open, { explore = false } = {}) {
  togglePanel(!$('#layers').hidden);
  if (state.intro !== open) {
    state.intro = open;
    updateTemples();
    applyThemeVisibility();
  }
  if (!open && explore && homeFramed && !map.isMoving()) homeView();
}

function updateTemples() {
  if (!map.getSource('temple-points')) return;
  const all = [...temples.values()];
  const visible = all.filter(templeVisible);
  const footprints = all.filter((t) => t.building && (featuredTemples.has(t.id) || templeVisible(t)));
  visible.forEach(addTemple);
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
function prewarmLandmarks() {
  if (map.isMoving()) {
    map.once('moveend', prewarmLandmarks);
    return;
  }
  scene.prewarm().catch((error) => console.warn('Подготовка на шейдърите:', error));
}

// Оставяме един кадър между моделите. Последователните scheduler.yield() могат
// да се изпълнят преди едно и също рисуване и да задържат кадъра.
const yieldToBrowser = () => new Promise((resolve) => requestAnimationFrame(() => {
  if (window.scheduler?.yield) window.scheduler.yield().then(resolve);
  else setTimeout(resolve, 0);
}));
async function waitForLandmarkTurn() {
  await yieldToBrowser();
  while (map.isMoving()) {
    await new Promise((resolve) => map.once('moveend', resolve));
    await yieldToBrowser();
  }
}

const loadLandmarkModels = once(async () => {
  const ids = new Set([...ALWAYS_LAYERS, ...[...ALWAYS_KEYS].map((key) => key.split(':')[0])]);
  const layers = [...ids].map((id) => themes.byId[id]).filter(Boolean);
  await Promise.all([getAtlas(), getLandmarks(), allTempleData(), ...layers.map((l) => l.load())]);
  await waitForLandmarkTurn();

  const center = map.getCenter().toArray();
  const queue = [];
  const refs = new Set();
  for (const l of layers) {
    for (const f of l.data.features) {
      if (f.geometry.type !== 'Point') continue;
      const key = `${l.id}:${f.id}`;
      // Останалите записи от слоя (например другите разкопки) се строят, когато слоят се включи.
      if (!ALWAYS_LAYERS.has(l.id) && !ALWAYS_KEYS.has(key)) continue;
      const { ref, footprint, marker } = TH.placeOf(atlas, l, f);
      if (ref != null) refs.add(ref);
      queue.push({
        distance: metres(center, footprint?.at ?? marker ?? f.geometry.coordinates),
        build: () => placeModels.addRecord(l, f, atlas),
        prepareBounds: () => placeModels.boundsOf(key),
      });
    }
  }
  for (const [key, ref] of Object.entries(atlas.refs)) {
    const id = Number(key.slice(2));
    if (!key.startsWith('t:') || !refs.has(ref) || !temples.has(id)) continue;
    alwaysTemples.add(id);
    const temple = temples.get(id);
    if (temple.building) queue.push({ distance: metres(center, temple.building.centroid), build: () => {
      if (models.has(id)) return false;
      addTemple(temple);
      return true;
    } });
  }
  queue.sort((a, b) => a.distance - b.distance);
  // Обемите за клик са на картата от самото начало: за още непостроен модел обемът е по контура
  // от кадастъра, а всяка секунда се обновява по построените модели.
  addLandmarkHit(layers);
  let hitsAt = performance.now();
  for (const { build, prepareBounds } of queue) {
    const started = performance.now();
    if (build()) {
      if (performance.now() - started >= 8) await waitForLandmarkTurn();
      prepareBounds?.();
      syncModels();
      if (performance.now() - hitsAt >= 1000) {
        addLandmarkHit(layers);
        hitsAt = performance.now();
      }
    }
    await waitForLandmarkTurn();
  }
  addLandmarkHit(layers);
  syncModels();
  if (window.requestIdleCallback) requestIdleCallback(prewarmLandmarks);
  else setTimeout(prewarmLandmarks, 0);
});

/** Невидимите обеми за клик върху моделите, които се виждат винаги (places.hitAreas). */
function addLandmarkHit(layers) {
  const data = collection(placeModels.hitAreas(layers, atlas));
  if (map.getSource('landmark-hit')) map.getSource('landmark-hit').setData(data);
  else map.addSource('landmark-hit', { type: 'geojson', data });
  if (!map.getLayer('landmark-hit')) {
    map.addLayer({
      id: 'landmark-hit', type: 'fill-extrusion', source: 'landmark-hit',
      paint: { 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-color': '#000', 'fill-extrusion-opacity': 0 },
    }, 'temple-hit');
  }
}

// Кое се вижда, решават visibility.js и scene.js; тук се събира състоянието на страницата.
function syncModels() {
  scene.sync({
    show: modelsOn(), context: checked('context'), zoom: map.getZoom(), refs: atlas?.refs,
    themesOn: themes.on, route: themes.route,
    selected: state.poi ? `${state.poi.l.id}:${state.poi.f.id}` : '',
    featured: state.intro ? featuredKey : '',
    templeOn: (id) => templeVisible(temples.get(id)) || alwaysTemples.has(id),
    scans: checked('scans-3d') ? scans : [],
  });
}

function updateCityFacades() {
  const show = cityFacades.group.visible && map.getLayer('context');
  const bounds = show ? map.getBounds() : null;
  cityFacades.update(bounds, atlas?.directory)
    .then(syncModels)
    .catch((error) => console.warn('Градски фасади:', error));
  if (!allFacades) return;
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
  scene.scans.visible = checked('scans-3d');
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
    lineFinder?.refresh();
    return;
  }
  await loadToggle(input, async () => toggle(await getTransport()), $('#transit-load'));
  if (input.dataset.transit !== 'live') (await getLineFinder()).refresh();
}));

/** Линия от търсачката: включва вида ѝ, оставя ярка само нея и я показва цялата. */
async function pickLine(r) {
  dismissIntro();
  selection++;
  const request = selection;
  const input = $(`[data-transit="${r.mode}"]`);
  if (!input.checked) {
    input.checked = true;
    await loadToggle(input, async () => (await getTransport()).toggleMode(r.mode, input), $('#transit-load'));
    lineFinder?.refresh();
  }
  if (!input.checked) return;
  const shown = await transport.selectLine(r.id);
  if (!shown?.bounds || request !== selection) return;
  if (state.poi) closePoi();
  if (state.selected >= 0) closeDetail();
  if (compact.matches) togglePanel(false);
  flight.to({ bounds: shown.bounds, bearing: map.getBearing(), pitch: Math.min(map.getPitch(), 25), maxZoom: 16 },
    { padding: mapPadding() });
}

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
  if (t && (modelsOn() || templeVisible(temples.get(t.properties.i)))) return { temple: t.properties.i };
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
const revealMap = () => $('#stage').scrollIntoView({ behavior: motion.matches ? 'auto' : 'smooth' });
function togglePanel(open) {
  $('#layers').hidden = !open;
  showLayers.setAttribute('aria-expanded', String(open && !intro?.isOpen()));
}
togglePanel(!compact.matches);
compact.addEventListener('change', () => togglePanel(!compact.matches));
showLayers.addEventListener('click', () => {
  revealMap();
  if (intro.isOpen()) {
    togglePanel(true);
    intro.hide({ explore: true });
    return;
  }
  if (compact.matches && $('#layers').hidden) { closePoi(); closeDetail(); }
  togglePanel($('#layers').hidden);
});
$('#exit-explore').addEventListener('click', () => { togglePanel(false); showLayers.focus(); });

// Менюто на тесен екран (popover): затваря се след избор, а Escape затваря само него.
const siteMenu = $('#site-menu');
const menuOpen = () => { try { return siteMenu.matches(':popover-open'); } catch { return false; } };
siteMenu.addEventListener('click', (e) => { if (e.target.closest('a')) siteMenu.hidePopover(); });
for (const el of [siteMenu, $('.nav__more')]) {
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen()) e.stopPropagation(); });
}

// Отстъпите на камерата: свободната част от картата между панелите (в пиксели от ръба ѝ).
function fitPadding({ top, bottom, left, right }) {
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  const room = (size, a, b) => Math.max(0, Math.min(1, (size - 160) / (a + b)));
  const v = room(height, top, bottom), h = room(width, left, right);
  return { top: Math.round(top * v), bottom: Math.round(bottom * v), left: Math.round(left * h), right: Math.round(right * h) };
}
function mapPadding() {
  const left = $('#layers').hidden || compact.matches ? 24 : $('#layers').getBoundingClientRect().right + 20;
  return fitPadding({ left, top: 85, right: 30, bottom: 30 });
}
/** До въведението камерата гледа в частта от картата вдясно от него и над акцентите. */
function introPadding() {
  const frame = map.getContainer().getBoundingClientRect();
  const nav = $('.nav').getBoundingClientRect().bottom - frame.top;
  const body = $('.intro__body').getBoundingClientRect();
  const card = $('.feature');
  const feature = card.hidden ? null : card.getBoundingClientRect();
  if (compact.matches) {
    return fitPadding({ left: 16, right: 16, top: (feature ? feature.bottom - frame.top : nav) + 16, bottom: frame.bottom - body.top + 16 });
  }
  return fitPadding({ left: body.right - frame.left + 32, right: 40, top: nav + 24, bottom: feature ? frame.bottom - feature.top + 24 : 40 });
}
const HOME_BOUNDS = [[23.32558, 42.69383], [23.33347, 42.69694]];
let homeFramed = false; // камерата е на началния изглед и потребителят не я е местил
map.on('movestart', (e) => { if (e.originalEvent) homeFramed = false; });
function homeView(initial = false) {
  homeFramed = true;
  flight.to({ bounds: HOME_BOUNDS, bearing: HOME.bearing, pitch: HOME.pitch, maxZoom: 17.45 },
    { padding: intro?.isOpen() ? introPadding() : mapPadding(), initial });
}
$('#map-home').addEventListener('click', async () => {
  selection++;
  revealMap();
  await mapReady;
  closePoi();
  closeDetail();
  transport?.hidePopup();
  intro?.reset();
  homeView();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || intro?.isOpen()) return;
  selection++;
  flight.stop();
  if (state.poi) closePoi();
  else if (state.selected >= 0) closeDetail();
  else if (transport?.hidePopup()) return;
  else if (!$('#layers').hidden) togglePanel(false);
});

/* ---------- избор и детайли ---------- */
const modelLift = (height) => height >= 30 ? height / 3 : 0;
// Изгледът към храм; подробните модели (landmarks.js) носят свой, ако вече са заредени.
const templeView = (id) => landmarks?.templeView(id) ?? templeViews[id];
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
async function templeById(id) {
  if (!temples.has(id)) {
    const match = (await searchData()).temples.find((t) => t.id === id);
    if (!match) return null;
    await templeData[match.faith]();
  }
  return temples.get(id) ?? null;
}
async function select(id) {
  const request = ++selection;
  let t;
  try {
    [t] = await Promise.all([templeById(id), getPhotos(), mapReady]);
  } catch (error) {
    if (request === selection) message($('#map-status'), 'Обектът не се зареди. Опитай отново.', true);
    return;
  }
  if (!t || request !== selection) return;
  flight.stop();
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
  const height = model?.userData.height;
  const card = templeCard(t, wiki[t.id], height);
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
  document.body.classList.add('has-detail');
  $('#detail').scrollTop = 0;

  if (b) {
    await prepareModel(model);
    if (request !== selection) return;
    flight.to(templeCamera(b, height, map.getBearing(), templeView(id)),
      { padding: detailPadding($('#detail')), lift: modelLift(height) });
  }
  markCurrent(`t:${id}`);
  history.replaceState(null, '', `#hram-${t.id}`);
}
function closeDetail() {
  if (state.selected >= 0) mark(state.selected, 'selected', false);
  state.selected = -1;
  $('#detail').hidden = true;
  if (!state.poi) document.body.classList.remove('has-detail');
  if (lists.current().startsWith('t:')) markCurrent();
  if (location.hash.startsWith('#hram-')) history.replaceState(null, '', location.pathname + location.search);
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
    if (request === selection) message($('#map-status'), 'Обектът не се зареди. Опитай отново.', true);
    return;
  }
  if (!f || request !== selection) return;
  flight.stop();
  message($('#map-status'));
  if (compact.matches) togglePanel(false);
  if (state.selected >= 0) closeDetail();
  closePoi();
  transport?.hidePopup();
  popup?.remove();
  state.poi = { l, f };
  dismissIntro();
  TH.registerThemeIcons(map, l);
  placeModels.addRecord(l, f, atlas);
  syncModels();
  const p = f.properties;
  const place = TH.siteOf(l, f);
  const underground = TH.isUnderground(l, f);
  const route = p.line || p.route_id != null;
  const at = poiAnchor(l, f, place);
  const key = `${l.id}:${f.id}`;
  history.replaceState(null, '', `#obekt-${l.id}-${f.id}`);
  markCurrent(key);
  if (l.id === 'parkove') {
    map.getSource('th-selected').setData(collection([f]));
    openPark(f, placePhotos.get(key) ?? [], clickAt, at);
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
    $('#p-trip-name').textContent = p.line ? 'Спирки по маршрута' : p.route_name;
    $('#p-trip-desc').textContent = (p.line ? stops[0]?.properties.route_description : p.route_description) || '';
    $('#p-stops').replaceChildren(...stops.map((x) => {
      const item = finder.poi(l, x);
      item.subtitle = TH.isUnderground(l, x) ? 'Подземен обект' : x.properties.address;
      return lists.button(item);
    }));
    const line = l.data.features.find((x) => x.properties.line && x.properties.route_id === p.route_id);
    $('#p-trip-all').hidden = !line || !!p.line;
    $('#p-trip-all').onclick = () => line && openPoi(l, line);
  }

  const marker = TH.markerAt(atlas, l, f);
  const geometry = marker ? { type: 'Point', coordinates: marker } : f.geometry;
  const selected = { ...f, geometry, properties: { ...p, selectedIcon: TH.iconId(l, f) } };
  map.getSource('th-selected').setData({ type: 'FeatureCollection', features: [selected] });
  $('#poi').hidden = false;
  document.body.classList.add('has-detail');
  $('#poi').scrollTop = 0;

  await prepareModel(placeModels.modelOf(key));
  if (request !== selection) return;
  const shot = poiShot(l, f, place, at);
  flight.to(shot.target, { padding: detailPadding($('#poi')), lift: shot.lift });
}

/** Точката на обекта: маркерът на мястото, контурът от кадастъра или самата геометрия. */
function poiAnchor(l, f, place = TH.siteOf(l, f)) {
  const p = f.properties;
  return p.line ? TH.stopsOf(l, p.route_id)[0]?.geometry.coordinates || TH.anchorOf(f)
    : place?.marker ?? (place?.cadastre ? TH.footprintOf(atlas, l, f)?.at : null) ?? TH.anchorOf(f);
}
/** Накъде гледа камерата при обект от слой (poiCamera в details.js) и колко над земята. */
function poiShot(l, f, place = TH.siteOf(l, f), at = poiAnchor(l, f, place)) {
  const p = f.properties;
  const view = place?.model === 'national-theatre' ? THEATRE_VIEW : landmarks?.landmarkView(l, f, atlas);
  const camera = poiCamera({ geometry: f.geometry, footprint: TH.footprintOf(atlas, l, f), at, view,
    line: !!p.line, route: p.line || p.route_id != null, zoom: map.getZoom(), bearing: map.getBearing() });
  const { padding: margin, ...frame } = camera.options ?? {};
  return { target: camera.fly ?? { bounds: camera.fit, margin, ...frame }, lift: modelLift(placeModels.boundsOf(`${l.id}:${f.id}`)?.max.z) };
}

/** Акцент от въведението: камерата отива до модела, а панелът остава затворен. */
async function previewKey(key) {
  const request = ++selection;
  homeFramed = false;
  const [kind, raw] = key.split(':');
  const id = Number(raw);
  let shot;
  try {
    await mapReady;
    if (kind === 't') {
      const [t] = await Promise.all([templeById(id), getLandmarks()]);
      if (!t?.building) return;
      const model = models.get(id);
      const height = model?.userData.height;
      const target = templeCamera(t.building, height, map.getBearing(), templeView(id));
      // В акцента малкият храм (Бояна, Ротондата) е по-отблизо: да се вижда моделът, а не полето около него.
      if (Math.sqrt(t.building.area) < 30) target.zoom = Math.min(target.zoom + 0.6, 20);
      shot = { target, lift: modelLift(height), model };
    } else {
      const l = themes.byId[kind];
      const [data] = await Promise.all([l.load(), getAtlas(), getLandmarks()]);
      const f = data.features.find((item) => item.id === id);
      if (!f) return;
      shot = { ...poiShot(l, f), model: placeModels.modelOf(key) };
    }
  } catch (error) {
    console.warn('Акцент:', error);
    return;
  }
  if (request !== selection || !intro.isOpen()) return;
  await prepareModel(shot.model);
  if (request !== selection || !intro.isOpen()) return;
  flight.to(shot.target, { padding: introPadding(), lift: shot.lift });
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
    flight.to({ bounds: TH.boundsOf(f), margin: 28, pitch: 32, maxZoom: 16.9 }, { padding: {
      top: 60, left: $('#layers').hidden ? 18 : $('#layers').getBoundingClientRect().right + 12, right: 20, bottom: 20,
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
$('#p-close').addEventListener('click', () => { selection++; flight.stop(); closePoi(); });

/* ---------- списъци с обекти и търсачка в панела ---------- */
const loadIndex = async () => (await Promise.all([searchData(), getPhotos()]))[0];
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
document.querySelectorAll('#temples-sub .lrow').forEach((row) => {
  const faith = row.querySelector('[data-faith]').dataset.faith;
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
  message(box, 'Търсене…');
  let index;
  try {
    index = await loadIndex();
  } catch (error) {
    if (request === searchRequest) message(box, 'Търсенето не се зареди. Въведи заявката отново.', true);
    return;
  }
  if (request !== searchRequest) return;
  lists.sections(box, finder.sections(index, needle));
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
// На телефон въведението е лист върху долния край на картата; източниците ѝ се качват над него.
new ResizeObserver(() => {
  const sheet = compact.matches && !$('#intro').hidden ? $('.intro__body').getBoundingClientRect() : null;
  const lift = sheet ? Math.max(0, map.getContainer().getBoundingClientRect().bottom - sheet.top) : 0;
  document.documentElement.style.setProperty('--sheet-h', `${Math.round(lift)}px`);
}).observe($('.intro__body'));
// Акценти: подбрани обекти с 3D модел и снимка. Ключът е като в place_photos.json; снимката е
// от сайта (своя или от place_photos.json), за да не тегли началната страница нищо отвън.
const HIGHLIGHTS = [
  ['t:2276', 'Александър Невски'],
  ['arhitektura:4', 'Народният театър', {
    src: 'data/photos/theatre.jpg', author: 'JukoFF', license: 'CC BY-SA 4.0',
    page: 'https://commons.wikimedia.org/wiki/File:National-theatre-Bulgaria_2022.jpg',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  }],
  ['t:2759', 'Ротонда „Св. Георги“'],
  ['t:1311', 'Боянската църква'],
];
const pickKey = (key) => {
  const [kind, id] = key.split(':');
  return kind === 't' ? select(Number(id)) : openPoi(themes.byId[kind], { id: Number(id) });
};
intro = createIntro($('#intro'), {
  render: lists.button,
  showPhoto,
  onToggle: introToggled,
  onFeature: (item) => previewKey(item.key),
  search: async (q) => finder.sections(await loadIndex(), TH.norm(q)).flatMap((s) => s.items),
  themes: [
    { id: 'temples', title: 'Храмове', color: C.temple,
      items: async () => { const index = await loadIndex(); return Object.keys(FAITH).flatMap((f) => finder.temples(index, f)); } },
    ...themes.groups.filter((g) => g.id !== 'info').map((g) => ({
      id: g.id, title: g.title, color: g.hex,
      items: async () => { const index = await loadIndex(); return g.layers.filter((l) => l.id !== 'parkove_vhodove').flatMap((l) => finder.layer(index, l)); },
    })),
  ],
  highlights: async () => {
    await getPhotos();
    return HIGHLIGHTS.map(([key, title, photo = photoOf(key)]) => ({ key, title, photo, pick: () => pickKey(key) }));
  },
});
// Адрес към обект отваря направо картата; иначе започваме с въведението.
if (/^#(hram|sken|obekt)-/.test(location.hash)) state.intro = false;
else intro.show();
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
  homeView();
});

mapReady.then(() => {
  const temple = location.hash.match(/^#hram-(\d+)$/);
  const scan = location.hash.match(/^#sken-([a-z0-9_-]+)$/);
  const poi = location.hash.match(/^#obekt-([a-z_]+)-(\d+)$/);
  if (temple) select(Number(temple[1]));
  else if (scan) flyToScan(scan[1]);
  else if (poi && themes.byId[poi[1]]) openPoi(themes.byId[poi[1]], { id: Number(poi[2]) });
});
