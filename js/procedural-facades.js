import * as THREE from 'three';
import { once, readJSON } from './data.js?v=6785295';
import { insideRing } from './geom.js?v=6785295';

const PATH = 'data/city/procedural/';
const TILE_ZOOM = 15;
// Сградата принадлежи на плочката на представителната ѝ точка.
// Запасът покрива измереното отстояние до най-крайните стени в износа.
const TILE_MARGIN_LON = 0.004;
const TILE_MARGIN_LAT = 0.0025;
const COORDINATE_UNIT = 1e-7;
const MAX_TILES = 24;
const MAX_BUILDINGS = 450;
const CACHE_SIZE = 24;

const styles = {
  historic: { walls: ['#dbc6a7', '#d2ad8f', '#dfcdb9'], trim: '#e8d6bd', plinth: true },
  panel: { walls: ['#cdc9bc', '#d8d1c0', '#babbb3'], trim: '#a29c90' },
  modern: { walls: ['#c5c6bf', '#d7d0c3', '#b9bcb7'], trim: '#9a9e97' },
  house: { walls: ['#dfcdb2', '#d7bea2', '#e3d6c1'], trim: '#c4aa8e' },
  industrial: { walls: ['#bfc4be', '#c4c6bf', '#cecac0'], trim: '#a6a8a0' },
  neutral: { walls: ['#d7cdbb', '#e3d8c5', '#c8c0b3'], trim: '#c4b8a5' },
};
const profiles = { urban: 'historic', panel: 'panel', office: 'modern', house: 'house', industrial: 'industrial' };

function tileAt(lon, lat) {
  const scale = 2 ** TILE_ZOOM;
  const y = Math.asinh(Math.tan(THREE.MathUtils.degToRad(lat)));
  return [Math.floor(scale * (lon + 180) / 360), Math.floor(scale * (1 - y / Math.PI) / 2)];
}

function overlaps([west, south, east, north], [left, bottom, right, top]) {
  return west <= right && east >= left && south <= top && north >= bottom;
}

function visibleTiles(bounds, center, cityBounds, tiles) {
  if (!overlaps(bounds, cityBounds)) return [];
  const [west, south, east, north] = bounds;
  const [left, bottom, right, top] = cityBounds;
  const [x0, y0] = tileAt(Math.max(west - TILE_MARGIN_LON, left), Math.min(north + TILE_MARGIN_LAT, top));
  const [x1, y1] = tileAt(Math.min(east + TILE_MARGIN_LON, right), Math.max(south - TILE_MARGIN_LAT, bottom));
  const [cx, cy] = tileAt(...center);
  const candidates = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const key = `${TILE_ZOOM}/${x}/${y}`;
      if (tiles.has(key)) candidates.push({ key, distance: (x - cx) ** 2 + (y - cy) ** 2 });
    }
  }
  return candidates.sort((a, b) => a.distance - b.distance).slice(0, MAX_TILES).map(({ key }) => key);
}

const isPosition = (point) => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);

function readFootprints(data) {
  if (!Array.isArray(data?.buildings)) throw new Error('Липсва списъкът на сградите в плочката.');
  const footprints = [];
  for (const item of data.buildings) {
    if (!Number.isFinite(item?.h) || item.h <= 0 || !isPosition(item.at)
      || !Array.isArray(item.rings) || !item.rings.length
      || !item.rings.every((ring) => Array.isArray(ring) && ring.length >= 6
        && ring.length % 2 === 0 && ring.every(Number.isInteger))) continue;
    const [lon, lat] = item.at;
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const ring of item.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        west = Math.min(west, ring[i]);
        south = Math.min(south, ring[i + 1]);
        east = Math.max(east, ring[i]);
        north = Math.max(north, ring[i + 1]);
      }
    }
    const id = item.id || `contour:${item.at.join(',')}:${item.h}`;
    const bounds = [lon + west * COORDINATE_UNIT, lat + south * COORDINATE_UNIT,
      lon + east * COORDINATE_UNIT, lat + north * COORDINATE_UNIT];
    footprints.push({ id, bounds, item });
  }
  return footprints;
}

function decodeBuilding({ id, bounds, item }) {
  const [lon, lat] = item.at;
  const rings = item.rings.map((encoded) => {
    const ring = [];
    for (let i = 0; i < encoded.length; i += 2) {
      ring.push([lon + encoded[i] * COORDINATE_UNIT, lat + encoded[i + 1] * COORDINATE_UNIT]);
    }
    ring.push(ring[0]);
    return ring;
  });
  const height = item.h;
  const walls = [];
  for (const [r, ring] of rings.entries()) {
    for (let i = 0; i < ring.length - 1; i++) {
      const kind = item.walls?.[r]?.[i];
      walls.push({ from: ring[i], to: ring[i + 1], street: kind === 's' && item.class !== 'annex' });
    }
  }
  const style = Object.hasOwn(profiles, item.class) ? profiles[item.class] : 'neutral';
  return { id, height, style, model: item.model, walls, rings, bounds };
}

function detailedAt(building, ids, locations) {
  if (ids.has(building.model)) return true;
  const [outline, ...holes] = building.rings;
  return locations.some(([x, y]) =>
    overlaps([x, y, x, y], building.bounds)
    && insideRing(x, y, outline) && !holes.some((hole) => insideRing(x, y, hole)));
}

function shadeFor(id, shades) {
  let hash = 0;
  for (const char of id) hash = Math.imul(hash, 31) + char.charCodeAt(0) | 0;
  return shades[(hash >>> 0) % shades.length];
}

// Само стените, цокълът и корнизът: прозорци имат единствено моделите по снимки.
function buildingPanels(building, project, panels) {
  const profile = styles[building.style];
  const wallColor = shadeFor(building.id, profile.walls);
  const { height } = building;

  for (const wall of building.walls) {
    const [x, y] = project(wall.from);
    const [u, v] = project(wall.to);
    const length = Math.hypot(u - x, v - y);
    if (length < 0.22) continue;
    const dx = (u - x) / length, dy = (v - y) / length;
    const panel = (along, z, width, tall, offset, color) => {
      panels.push([dx, dy, x + dx * along + dy * offset, y + dy * along - dx * offset, z, width, tall, color]);
    };

    panel(length / 2, height / 2, length, height, 0.22, wallColor);
    if (profile.plinth && wall.street && length >= 1.65) {
      panel(length / 2, 0.39, length, 0.78, 0.29, profile.trim);
      panel(length / 2, height - 0.13, length, 0.22, 0.33, profile.trim);
    }
  }
}

export function createProceduralFacades(project) {
  const group = new THREE.Group();
  group.name = 'procedural-facades';
  group.visible = false;
  const plane = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const cache = new Map();
  const loadManifest = once(async () => {
    const response = await fetch(PATH + 'manifest.json', { cache: 'no-cache' });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Каталогът на процедурните фасади върна HTTP ${response.status}.`);
    const data = await response.json();
    if (data.format !== 1 || data.zoom !== TILE_ZOOM || !Array.isArray(data.tiles)
      || typeof data.directory !== 'string' || !/^[a-z0-9-]+$/.test(data.directory)) return null;
    return { cityDirectory: data.cityDirectory, folder: PATH + data.directory + '/', tiles: new Set(data.tiles) };
  });
  let mesh;
  let buildings = [];
  let buildingsKey = '';
  let revision = 0;
  let overridesKey = '';
  let modelIds = new Set();
  let locations = [];

  function draw() {
    const panels = [];
    for (const building of buildings) {
      if (!detailedAt(building, modelIds, locations)) buildingPanels(building, project, panels);
    }
    if (!panels.length) {
      if (mesh) mesh.count = 0;
      return;
    }
    if (!mesh || mesh.instanceMatrix.count < panels.length) {
      if (mesh) {
        group.remove(mesh);
        mesh.dispose();
      }
      const capacity = 2 ** Math.ceil(Math.log2(panels.length));
      mesh = new THREE.InstancedMesh(plane, material, capacity);
      mesh.name = 'procedural-facade-panels';
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
    }
    mesh.count = panels.length;
    panels.forEach(([dx, dy, x, y, z, width, tall, tint], i) => {
      matrix.set(
        dx * width, 0, dy, x,
        dy * width, 0, -dx, y,
        0, tall, 0, z,
        0, 0, 0, 1,
      );
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(tint));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  function setBuildings(next) {
    const key = next.map(({ id }) => id).sort().join('|');
    if (key === buildingsKey) return;
    buildings = next.map(decodeBuilding);
    buildingsKey = key;
    draw();
  }

  function loadTile(folder, key) {
    const cached = cache.get(key);
    cache.delete(key);
    const load = cached ?? readJSON(folder + key + '.json').then(readFootprints).catch((error) => {
      if (cache.get(key) === load) cache.delete(key);
      console.warn('Процедурни фасади', key, error);
      return [];
    });
    cache.set(key, load);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
    return load;
  }

  return {
    group,
    setDetailed(ids, points) {
      const key = JSON.stringify([ids, points]);
      if (key === overridesKey) return;
      overridesKey = key;
      modelIds = new Set(ids);
      locations = points;
      draw();
    },
    async update(view, center, atlas) {
      const request = ++revision;
      if (!view || !atlas?.bounds) {
        setBuildings([]);
        return;
      }
      const index = await loadManifest();
      if (request !== revision) return;
      if (!index || index.cityDirectory !== atlas.directory) {
        setBuildings([]);
        return;
      }
      const bounds = [view.getWest(), view.getSouth(), view.getEast(), view.getNorth()];
      const [x, y] = center;
      const keys = visibleTiles(bounds, center, atlas.bounds, index.tiles);
      const records = await Promise.all(keys.map((key) => loadTile(index.folder, key)));
      if (request !== revision) return;
      const byId = new Map();
      for (const tile of records) {
        for (const building of tile) {
          if (overlaps(bounds, building.bounds)) byId.set(building.id, building);
        }
      }
      const distance = ({ bounds: [left, bottom, right, top] }) => (left + right - 2 * x) ** 2 + (bottom + top - 2 * y) ** 2;
      setBuildings([...byId.values()].sort((a, b) => distance(a) - distance(b)).slice(0, MAX_BUILDINGS));
    },
  };
}
