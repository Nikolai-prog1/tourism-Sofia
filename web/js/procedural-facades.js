import * as THREE from 'three';
import { once, readJSON } from './data.js';
import { insideRing } from './geom.js?v=20261207e';

const PATH = 'data/city/procedural/';
const TILE_ZOOM = 15;
const FRAME_ZOOM = 18;
// Сградата принадлежи на плочката на представителната ѝ точка.
// Запасът покрива измереното отстояние до най-крайните стени в износа.
const TILE_MARGIN_LON = 0.004;
const TILE_MARGIN_LAT = 0.0025;
const COORDINATE_UNIT = 1e-7;
const MAX_TILES = 24;
const MAX_BUILDINGS = 450;
const CACHE_SIZE = 24;

const styles = {
  historic: { walls: ['#dbc6a7', '#d2ad8f', '#dfcdb9'], trim: '#e8d6bd', glass: '#57676b', bay: 3.25, width: 0.47, height: 0.69, plinth: true },
  panel: { walls: ['#cdc9bc', '#d8d1c0', '#babbb3'], trim: '#a29c90', glass: '#687a7f', bay: 3.1, width: 0.65, height: 0.54, groups: true },
  modern: { walls: ['#c5c6bf', '#d7d0c3', '#b9bcb7'], trim: '#9a9e97', glass: '#56737a', bay: 3.6, width: 0.77, height: 0.68 },
  house: { walls: ['#dfcdb2', '#d7bea2', '#e3d6c1'], trim: '#c4aa8e', glass: '#657074', bay: 3.5, width: 0.49, height: 0.62 },
  industrial: { walls: ['#bfc4be', '#c4c6bf', '#cecac0'], trim: '#a6a8a0', glass: '#737e7b', bay: 5.6, width: 0.56, height: 0.47 },
  neutral: { walls: ['#d7cdbb', '#e3d8c5', '#c8c0b3'], trim: '#c4b8a5', glass: '#66767b', bay: 3.25, width: 0.55, height: 0.58 },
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
      const blind = item.blind?.[r]?.[i];
      let windowMin = null;
      if (item.class !== 'annex') {
        if (kind === 'p' && Number.isFinite(blind) && blind >= 0 && blind < height) windowMin = blind;
        if (kind === 's' || kind === 'o' || kind === 'c') windowMin = 0;
      }
      walls.push({ from: ring[i], to: ring[i + 1], street: kind === 's', windowMin });
    }
  }
  const style = Object.hasOwn(profiles, item.class) ? profiles[item.class] : 'neutral';
  const floors = item.floorsKnown ? item.floors : null;
  return { id, height, floors, style, model: item.model, walls, rings, bounds };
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

function buildingPanels(building, project, panels, frames) {
  const profile = styles[building.style];
  const wallColor = shadeFor(building.id, profile.walls);
  const { height } = building;
  const estimatedFloors = Math.max(1, Math.round(height / 3));
  const floors = Number.isInteger(building.floors) && building.floors > 0 && height / building.floors >= 1.8
    ? building.floors : estimatedFloors;
  const story = height / floors;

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
    if (wall.windowMin === null || wall.windowMin >= height || length < 1.65) continue;
    if (profile.plinth && wall.street) {
      panel(length / 2, 0.39, length, 0.78, 0.29, profile.trim);
      panel(length / 2, height - 0.13, length, 0.22, 0.33, profile.trim);
    }
    const bays = Math.max(1, Math.round(length / profile.bay));
    const span = length / bays;
    const windowHeight = story * profile.height;
    for (let floor = 0; floor < floors; floor++) {
      const z = story * (floor + 0.55);
      if (z - windowHeight / 2 < wall.windowMin - 0.01) continue;
      for (let bay = 0; bay < bays; bay++) {
        const paired = profile.groups && bay % 3 === 1;
        const width = span * (paired ? 0.83 : profile.width);
        const along = span * (bay + 0.5);
        if (frames && wall.street) panel(along, z, width + 0.13, windowHeight + 0.15, 0.29, profile.trim);
        panel(along, z, width, windowHeight, 0.35, profile.glass);
        if (frames && paired) panel(along, z, 0.10, windowHeight, 0.41, profile.trim);
      }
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
  let showFrames = false;
  let revision = 0;
  let overridesKey = '';
  let modelIds = new Set();
  let locations = [];

  function draw() {
    const panels = [];
    for (const building of buildings) {
      if (!detailedAt(building, modelIds, locations)) buildingPanels(building, project, panels, showFrames);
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

  function setBuildings(next, frames = false) {
    const key = next.map(({ id }) => id).sort().join('|');
    if (key === buildingsKey && showFrames === frames) return;
    if (key !== buildingsKey) buildings = next.map(decodeBuilding);
    buildingsKey = key;
    showFrames = frames;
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
    async update(view, center, atlas, zoom) {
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
      setBuildings([...byId.values()].sort((a, b) => distance(a) - distance(b)).slice(0, MAX_BUILDINGS), zoom >= FRAME_ZOOM);
    },
  };
}
