// Кадастърът: атласът с контурите на записите и обикновените сгради в сиво, на векторни плочки от КАИС.
// Градският изглед (city/layer.js) ги строи в 3D сцената; тогава слоят 'context' е скрит и плочките му
// не се теглят. Тук се пази и изборът между двата вида.
//
//   addCityLayer(map, atlas)            // веднъж; после showCityLayer(map, 'grey' | 'look' | null)
//   cityMinzoom(map)                    // от кой мащаб се виждат сградите, в който и да е вид; undefined, ако са скрити
import { insideRing } from './geom.js?v=5b881977';
import { tr } from './i18n.js?v=5b881977';
import { cityShade } from './city-shade.js?v=5b881977';
import { fetchAgain } from './retry.js?v=5b881977';

const CHOICE = 'sofia-city-look';
const LOOK = 'city-look';
const partPointsByMap = new WeakMap();

/** Градският изглед е включен, докато потребителят не го изключи; изборът остава в браузъра. */
export function cityLookChosen() {
  try {
    return globalThis.localStorage?.getItem(CHOICE) !== 'off';
  } catch {
    return true;
  }
}

export function chooseCityLook(on) {
  try {
    if (on) globalThis.localStorage?.removeItem(CHOICE);
    else globalThis.localStorage?.setItem(CHOICE, 'off');
  } catch {
    // Без достъп до хранилището изборът важи до затваряне на страницата.
  }
}

export function modeledPartPoints(map, ids) {
  const points = partPointsByMap.get(map);
  return points ? ids.flatMap((id) => points[id]?.partPoints ?? []) : [];
}

export async function loadCity() {
  try {
    const response = await fetchAgain('data/city/manifest.json', { cache: 'no-cache' });
    if (response.ok) return await response.json();
  } catch (error) {
    console.warn('Кадастрален слой:', error);
  }
  return null;
}

export function addCityLayer(map, atlas) {
  if (!atlas) return;
  partPointsByMap.set(map, atlas.footprints);
  const tiles = new Set(atlas.tiles);
  const folder = new URL('data/city/' + atlas.directory + '/', document.baseURI);
  // Видът на сградите се дописва в същата папка, затова адресът носи и хеша на готовите плочки.
  const version = atlas.version ? '?v=' + atlas.version : '';
  // При смяна на филтъра MapLibre иска същите плочки отново.
  // Пазим само готови PBF от текущия атлас, до 1 MiB общо.
  const recent = new Map();
  const limit = 1024 * 1024;
  let bytes = 0;
  window.maplibregl.addProtocol('kais-tile', async ({ url }, controller) => {
    // Без new URL: Firefox и Chrome отпреди 2024 г. не разчитат адрес с непозната схема и сградите изчезват.
    const key = url.replace('kais-tile://buildings/', '');
    if (!tiles.has(key)) return { data: new ArrayBuffer(0) };
    const cached = recent.get(key);
    if (cached) {
      recent.delete(key);
      recent.set(key, cached);
      // MapLibre прехвърля буфера към worker и го отделя от основната нишка.
      return { data: cached.slice(0) };
    }
    const response = await fetch(new URL(key + '.pbf' + version, folder), { signal: controller.signal });
    if (!response.ok) throw new Error('Плочка ' + key + ': HTTP ' + response.status);
    const data = await response.arrayBuffer();
    if (data.byteLength && data.byteLength <= limit && !recent.has(key)) {
      while (bytes + data.byteLength > limit) {
        const oldest = recent.keys().next().value;
        bytes -= recent.get(oldest).byteLength;
        recent.delete(oldest);
      }
      recent.set(key, data.slice(0));
      bytes += data.byteLength;
    }
    return { data };
  });
  const attribution = '<a href="https://kais.cadastre.bg/bg/OpenData" target="_blank" rel="noopener">' + tr('Сгради © КАИС / АГКК') + '</a>';
  map.addSource('kais-buildings', {
    type: 'vector',
    tiles: ['kais-tile://buildings/{z}/{x}/{y}'],
    minzoom: atlas.minzoom,
    maxzoom: atlas.maxzoom,
    bounds: atlas.bounds,
    attribution,
  });
  map.addLayer({
    id: 'context', type: 'fill-extrusion', source: 'kais-buildings', 'source-layer': 'buildings',
    minzoom: atlas.minzoom,
    // Плътни обеми в един цвят. Улиците и надписите от подложката не прозират през тях.
    paint: {
      'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-color': '#EFEFEE',
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
    },
  });
  map.addLayer(cityShade(map, atlas.minzoom), 'models-3d');
  // MapLibre показва източника само на видими слоеве, а градският изглед е извън тях: вместо него стои празен слой.
  // С maxzoom 0 той е една плочка: иначе MapLibre обхожда по трийсетина празни във всеки кадър.
  map.addSource(LOOK, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, maxzoom: 0, attribution });
  map.addLayer({ id: LOOK, type: 'circle', source: LOOK, minzoom: atlas.minzoom, layout: { visibility: 'none' } }, 'context');
}

export function showCityLayer(map, look) {
  if (!map.getLayer('context')) return;
  map.setLayoutProperty('context', 'visibility', look === 'grey' ? 'visible' : 'none');
  map.setLayoutProperty(LOOK, 'visibility', look === 'look' ? 'visible' : 'none');
}

export function cityMinzoom(map) {
  if (map.style === null) return undefined; // загубен графичен контекст: MapLibre още няма стил
  const id = ['context', LOOK].find((name) => map.getLayer?.(name) && map.getLayoutProperty(name, 'visibility') !== 'none');
  return id && map.getLayer(id).minzoom;
}

/** Видимите обикновени сгради от заредените плочки, без тези на записите: [{ rings, height }] в lon/lat. */
export function plainBuildings(map) {
  const layer = map.getLayer('context');
  if (!layer || map.getLayoutProperty('context', 'visibility') === 'none' || map.getZoom() < layer.minzoom) return [];
  const parts = Object.values(partPointsByMap.get(map)).flatMap(({ partPoints }) => partPoints ?? []);
  return map.querySourceFeatures('kais-buildings', { sourceLayer: 'buildings', filter: ['!', ['has', 'model']] })
    .flatMap(({ geometry, properties }) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
      .map((rings) => ({ rings, height: properties.h })))
    .filter(({ rings }) => !parts.some(([x, y]) => insideRing(x, y, rings[0])));
}

export function omitModeledBuildings(map, ids, locations = []) {
  if (!map.getLayer('context')) return;
  const filters = [];
  if (ids.length) filters.push(['!', ['in', ['coalesce', ['get', 'model'], 0], ['literal', ids]]]);
  if (locations.length) filters.push(['!=', ['distance', { type: 'MultiPoint', coordinates: locations }], 0]);
  map.setFilter('context', filters.length ? ['all', ...filters] : null);
}
