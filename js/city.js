// Кадастърът се зарежда на векторни плочки от КАИС, по видимия обхват на картата.
import { tr } from './i18n.js?v=6785295';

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
  window.maplibregl.addProtocol('kais-tile', async ({ url }, controller) => {
    const key = new URL(url).pathname.slice(1);
    if (!tiles.has(key)) return { data: new ArrayBuffer(0) };
    const response = await fetch(new URL(key + '.pbf', folder), { signal: controller.signal });
    if (!response.ok) throw new Error('Плочка ' + key + ': HTTP ' + response.status);
    return { data: await response.arrayBuffer() };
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
    id: 'context', type: 'fill-extrusion', source: 'kais-buildings', 'source-layer': 'buildings',
    minzoom: atlas.minzoom,
    // Както `building-3d` в web/style/osm-liberty.json: един цвят, непрозрачност 0,8 и вертикален градиент.
    paint: {
      'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-color': '#E4DACB',
      'fill-extrusion-opacity': 0.8,
      'fill-extrusion-vertical-gradient': true,
    },
  });
}

export function omitModeledBuildings(map, ids, locations = []) {
  if (!map.getLayer('context')) return;
  const filters = [];
  if (ids.length) filters.push(['!', ['in', ['coalesce', ['get', 'model'], 0], ['literal', ids]]]);
  if (locations.length) filters.push(['!=', ['distance', { type: 'MultiPoint', coordinates: locations }], 0]);
  map.setFilter('context', filters.length ? ['all', ...filters] : null);
}
