// Кадастърът се зарежда на векторни плочки от КАИС, по видимия обхват на картата.
import { insideRing } from './geom.js?v=0741d10f';
import { tr } from './i18n.js?v=0741d10f';
import { cityShade } from './city-shade.js?v=0741d10f';
import { addCityLook, FACADE_SCALE, ROOF } from './city-look.js?v=0741d10f';

const partPointsByMap = new WeakMap();

export function modeledPartPoints(map, ids) {
  const points = partPointsByMap.get(map);
  return points ? ids.flatMap((id) => points[id]?.partPoints ?? []) : [];
}

export async function loadCity() {
  try {
    const response = await fetch('data/city/manifest.json', { cache: 'no-cache' });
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
    const key = new URL(url).pathname.slice(1);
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
  map.addSource('kais-buildings', {
    type: 'vector',
    tiles: ['kais-tile://buildings/{z}/{x}/{y}'],
    minzoom: atlas.minzoom,
    maxzoom: atlas.maxzoom,
    bounds: atlas.bounds,
    attribution: '<a href="https://kais.cadastre.bg/bg/OpenData" target="_blank" rel="noopener">' + tr('Сгради © КАИС / АГКК') + '</a>',
  });
  map.addLayer({
    id: 'context', metadata: { facadePixelsPerMetre: FACADE_SCALE }, type: 'fill-extrusion', source: 'kais-buildings', 'source-layer': 'buildings',
    minzoom: atlas.minzoom,
    // Плътни обеми в един цвят. Улиците и надписите от подложката не прозират през тях.
    // Градският изглед (city-look.js) слага върху тях шарка с прозорци и отделен слой с покривите.
    paint: {
      'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-color': '#EFEFEE',
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
    },
  });
  addCityLook(map, atlas.minzoom);
  map.addLayer(cityShade(map, atlas.minzoom), 'models-3d');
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
  for (const id of ['context', ROOF]) if (map.getLayer(id)) map.setFilter(id, filters.length ? ['all', ...filters] : null);
}
