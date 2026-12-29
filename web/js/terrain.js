// Релеф от Mapterhorn и височина за собствените three.js модели.
import { renew } from './ground-textures.js';
import { light } from './phone.js';
import { hidesPixels } from './pixels.js';
import { DEM_TILE_SIZE } from './terrain-smooth.js';
import { createTerrainTiles, DEM_MAX_ZOOM, EXAGGERATION } from './terrain-tiles.js';

const SOURCE = 'mapterhorn-dem', SHADE = 'mapterhorn-hillshade-dem';
const DEM_PROTOCOL = 'sofia-ground';

// Обхватът на цялата карта: Софийско поле и планините около него, на юг до Рилския манастир
// и главното било на Рила, на север до билото на Стара планина, на запад до Земенския манастир.
// Извън него не се теглят плочки. tests/region.test.mjs проверява, че всички обекти са вътре.
export const REGION = [[22.6, 42.02], [23.85, 42.98]];

// MapLibre рисува релефа по плочки с едно ниво по-едри от изобразените (deltaZoom 1).
// При това ниво взема най-подробната заредена плочка (12), а без нея най-близката заредена по-едра.
// Така котата е от същите данни, от които е нарисувана земята под близките модели.
export const SAMPLE_ZOOM = DEM_MAX_ZOOM + 1;
// Докато картата се движи, плочките идват на поредици: цокълът и копията се преизчисляват най-много
// 4 пъти в секунда. Самите модели следват земята веднага (followGround).
const MOVING_REFRESH_MS = 250;
// Наместването заема най-много толкова от кадъра; останалите модели продължават в следващия. С 4 мс при
// накланяне веднага след зареждане се пропускаха с четвърт повече кадри.
const FRAME_BUDGET_MS = 2;

const aborted = () => new DOMException('Отказана плочка', 'AbortError');

function pageCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}
// Ако браузърът крие пикселите, вместо височини идват случайни числа: тогава картата остава без релеф.
let hidden;
const flat = () => (hidden ??= hidesPixels(pageCanvas));

function createTerrainRequests() {
  let worker, fallback, nextId = 0;
  const pending = new Map();
  if (typeof Worker === 'function' && typeof globalThis.OffscreenCanvas?.prototype.transferToImageBitmap === 'function') {
    try {
      worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module', name: light ? 'light' : '' });
    } catch (error) {
      console.warn('Релефът се обработва в основната нишка:', error);
    }
  }
  if (worker) {
    worker.onmessage = ({ data: { id, result, error } }) => {
      const request = pending.get(id);
      if (!request) {
        result?.data?.close?.();
        return;
      }
      if (error !== undefined) request.reject(new Error(error));
      else request.resolve(result);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      worker.terminate();
      worker = null;
      const error = new Error(event.message || 'Нишката за релефа спря.');
      for (const request of pending.values()) request.reject(error);
      console.warn('Релефът се обработва в основната нишка:', error);
    };
  }

  function askWorker(method, args, signal) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      function finish() {
        pending.delete(id);
        signal?.removeEventListener('abort', cancel);
      }
      function cancel() {
        finish();
        worker?.postMessage({ id, cancel: true });
        reject(aborted());
      }
      pending.set(id, {
        resolve(result) { finish(); resolve(result); },
        reject(error) { finish(); reject(error); },
      });
      signal?.addEventListener('abort', cancel, { once: true });
      worker.postMessage({ id, method, args });
    });
  }

  return async (method, args, signal) => {
    if (signal?.aborted) throw aborted();
    if (worker) {
      try {
        return await askWorker(method, args, signal);
      } catch (error) {
        if (worker || signal?.aborted) throw error;
      }
    }
    fallback ??= createTerrainTiles(pageCanvas, { light });
    const result = await fallback[method](...args);
    if (!signal?.aborted) return result;
    result?.data?.close?.();
    throw aborted();
  };
}

let terrainRequests;
const terrainRequest = (...args) => (terrainRequests ??= createTerrainRequests())(...args);

function addUrbanTerrainProtocol() {
  window.maplibregl.addProtocol(DEM_PROTOCOL, async ({ url }, { signal }) => {
    const match = url.match(/^sofia-ground:\/\/(\d+)\/(\d+)\/(\d+)/);
    if (!match) throw new Error(`Невалидна плочка на релефа: ${url}`);
    return terrainRequest('tile', match.slice(1).map(Number), signal);
  });
}

/**
 * Котите на моделите следват релефа, който MapLibre рисува в момента.
 *
 * Всяка заредена плочка на релефа сменя „ревизията“: кешът на котите се изчиства и видимите
 * модели се наместват наново. Така модел, наместен по едра плочка (отдалечен изглед, полет),
 * сяда на земята, когато дойде подробната плочка, и не остава да виси или да потъва.
 */
export function createTerrain(map, origin, scale) {
  const modelState = new WeakMap();
  const instanceState = new WeakMap();
  const elevations = new Map();
  let revision = 0;
  let arrivals = 0;
  let changed = false;
  let arrived = false;
  let refreshedAt = -Infinity;
  let deadline = Infinity;
  let unfinished = false;

  map.on('sourcedata', (event) => {
    if ([SOURCE, SHADE].includes(event.sourceId) && event.tile?.refreshedUponExpiration) mendEdges(event);
    // MapLibre подава всяка заредена плочка в event.tile; 'content' е смяна на целия източник.
    if (event.sourceId === SOURCE && (event.tile || event.sourceDataType === 'content')) {
      changed = arrived = true;
      arrivals++;
    }
  });

  /**
   * Всяка плочка носи и ръба на съседните си, а MapLibre го взема само първия път. Когато на мястото на земята
   * без данни дойде истинската, ръбовете се сменят и тук, иначе между плочките остава цепнатина.
   */
  function mendEdges({ sourceId, tile }) {
    const manager = map.style.tileManagers[sourceId], { key, canonical: at } = tile.tileID;
    for (const other of manager.getIds().map((id) => manager.getTileByID(id))) {
      if (!tile.dem || !other.dem || !other.neighboringTiles?.[key]) continue;
      const dx = at.x - other.tileID.canonical.x, dy = at.y - other.tileID.canonical.y;
      other.dem.backfillBorder(tile.dem, dx, dy);
      tile.dem.backfillBorder(other.dem, -dx, -dy);
      other.needsTerrainPrepare = other.needsHillshadePrepare = true;
      renew(other.dem);
    }
  }

  function refresh(now) {
    if (!changed) return;
    if (map.isMoving?.() && now - refreshedAt < MOVING_REFRESH_MS) return;
    changed = false;
    refreshedAt = now;
    elevations.clear();
    revision++;
  }

  function demElevation(lngLat) {
    const dem = map.terrain;
    return typeof dem?.getElevationForLngLatZoom === 'function'
      ? dem.getElevationForLngLatZoom(lngLat, SAMPLE_ZOOM)
      : map.queryTerrainElevation(lngLat);
  }

  /**
   * Височината на релефа в метри на сцената или null, ако за точката още няма плочка.
   * И липсващата плочка се помни до следващата ревизия, за да не се търси във всеки кадър.
   */
  function sample(x, y) {
    if (!map.getTerrain()) return 0;
    const cached = elevations.get(x)?.get(y);
    return cached === undefined ? keep(x, y, measure(x, y)) : cached;
  }

  // По x, после по y: колите питат стотици пъти в кадър, а ключ от текст се прави по-бавно от самото търсене.
  function keep(x, y, height) {
    if (!elevations.has(x)) elevations.set(x, new Map());
    elevations.get(x).set(y, height);
    return height;
  }

  /** Същото, но без кеша: от плочките, които са заредени в този момент. */
  function measure(x, y) {
    const point = new window.maplibregl.MercatorCoordinate(origin.x + x * scale, origin.y - y * scale);
    const elevation = demElevation(point.toLngLat());
    // В обхвата на картата няма морско равнище: нулата значи, че за точката няма плочка.
    return !Number.isFinite(elevation) || elevation === 0
      ? null : elevation * point.meterInMercatorCoordinateUnits() / scale;
  }

  function heightAt(x, y, approximate = false) {
    if (approximate) {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
    }
    return sample(x, y);
  }

  function alignFoundation(model, centerHeight) {
    const foundation = model.terrainFoundation;
    if (!foundation) return;
    const positions = foundation.base.geometry.getAttribute('position');
    const data = positions.array;
    for (const z of foundation.bottoms) {
      const ground = sample(model.position.x + data[z - 2], model.position.y + data[z - 1]);
      data[z] = ground === null ? -1 : Math.max(-25, Math.min(-0.15, ground - centerHeight - 1));
    }
    positions.needsUpdate = true;
    foundation.base.visible = true;
  }

  /**
   * Новата плочка сменя нарисуваната земя веднага. Ако пълното наместване чака, вече наместеният
   * модел се мести заедно със земята в същия кадър, иначе виси или потъва и после подскача.
   */
  function followGround(model) {
    const state = modelState.get(model);
    if (!model.visible || !state || state.height === undefined) return;
    const { x, y } = model.position;
    if (state.x !== x || state.y !== y) return;
    const height = measure(x, y);
    if (height === null) return;
    keep(x, y, height);
    model.position.z += height - state.height;
    state.height = height;
  }

  /** Връща false, ако времето на кадъра свърши преди модела. */
  function alignModel(model) {
    if (!model.visible) return true;
    const { x, y } = model.position;
    let state = modelState.get(model);
    if (!state) {
      state = { base: model.position.z, revision: -1 };
      modelState.set(model, state);
    }
    if (state.revision === revision && state.x === x && state.y === y) return true;
    // Ненаместен модел е под земята, затова той не чака; чака само повторното наместване.
    if (state.revision !== -1 && performance.now() > deadline) return false;
    const height = sample(x, y);
    // Без плочка моделът остава, където е, и опитва отново при следващата ревизия.
    if (height !== null) {
      state.height = height;
      if (model.fitTerrain) {
        model.position.z = state.base + model.fitTerrain((dx, dy) => sample(x + dx, y + dy), height);
      } else {
        model.position.z = state.base + height;
        alignFoundation(model, height);
      }
    }
    Object.assign(state, { x, y, revision });
    return true;
  }

  /**
   * Копията в InstancedMesh (дървета, входове, прозорци) се наместват по клетки от 10 м.
   * Матрицата се изпраща наново само ако котата на някоя клетка се е сменила.
   */
  function alignInstances(mesh) {
    if (!mesh.visible || !mesh.count) return true;
    const attribute = mesh.instanceMatrix;
    const values = attribute.array;
    let state = instanceState.get(mesh);
    if (!state || state.version !== attribute.version || state.count !== mesh.count) {
      const cells = new Map();
      const base = new Float32Array(mesh.count);
      const cellOf = new Uint32Array(mesh.count);
      const at = [];
      for (let i = 0; i < mesh.count; i++) {
        const offset = i * 16;
        base[i] = values[offset + 14];
        const cx = Math.round(values[offset + 12] / 10) * 10, cy = Math.round(values[offset + 13] / 10) * 10;
        const key = `${cx},${cy}`;
        let cell = cells.get(key);
        if (cell === undefined) {
          cell = at.length / 2;
          cells.set(key, cell);
          at.push(cx, cy);
        }
        cellOf[i] = cell;
      }
      state = { base, cellOf, at, heights: new Float64Array(at.length / 2).fill(NaN),
        count: mesh.count, version: attribute.version, revision: -1 };
      instanceState.set(mesh, state);
    }
    if (state.revision === revision) return true;
    if (performance.now() > deadline) return false;
    let moved = false;
    for (let cell = 0; cell < state.heights.length; cell++) {
      const height = sample(state.at[2 * cell], state.at[2 * cell + 1]);
      if (height === null || Math.abs(height - state.heights[cell]) < 0.01) continue;
      state.heights[cell] = height;
      moved = true;
    }
    if (moved) {
      for (let i = 0; i < mesh.count; i++) {
        const height = state.heights[state.cellOf[i]];
        if (Number.isFinite(height)) values[i * 16 + 14] = state.base[i] + height;
      }
      attribute.needsUpdate = true;
      state.version = attribute.version;
      mesh.computeBoundingSphere();
    }
    state.revision = revision;
    return true;
  }

  return {
    addToMap() {
      if (flat()) return;
      const source = {
        type: 'raster-dem',
        tiles: [`${DEM_PROTOCOL}://{z}/{x}/{y}`],
        tileSize: DEM_TILE_SIZE,
        encoding: 'terrarium',
        maxzoom: DEM_MAX_ZOOM,
        bounds: REGION.flat(),
        attribution: '<a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener">© Mapterhorn</a>',
      };
      addUrbanTerrainProtocol();
      map.addSource(SOURCE, source);
      map.addSource(SHADE, { ...source });
      const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'terrain-hillshade', type: 'hillshade', source: SHADE,
        paint: {
          'hillshade-exaggeration': 0.25,
          'hillshade-shadow-color': '#788879',
          'hillshade-highlight-color': '#fffaf0',
          'hillshade-illumination-anchor': 'map',
        },
      }, firstLabel);
      map.setTerrain({ source: SOURCE, exaggeration: EXAGGERATION });
      // Небе и лека мъгла към хоризонта, за да се вижда Витоша при наклонен изглед.
      map.setSky({
        'sky-color': '#b9d3e8',
        'horizon-color': '#e8eef2',
        'fog-color': '#eef1ee',
        'sky-horizon-blend': 0.6,
        'horizon-fog-blend': 0.6,
        'fog-ground-blend': 0.85,
        'atmosphere-blend': 0,
      });
    },
    groundAt: async (center) => (flat() ? 0 : terrainRequest('groundAt', [center])),
    /** Височината на релефа в метри на сцената в точка (x, y) или null, докато плочката не е заредена. */
    heightAt,
    /** Същата височина от плочките, заредени в този момент; arrivals расте с всяка нова. */
    heightNow: (x, y) => (map.getTerrain() ? measure(x, y) : 0),
    get arrivals() { return arrivals; },
    /** Връща true, ако в този кадър някой модел може да се е преместил. */
    align(temples, places, scans) {
      const now = performance.now();
      const before = revision;
      const pending = unfinished || arrived;
      refresh(now);
      if (arrived) {
        arrived = false;
        for (const group of [temples, places, scans]) if (group.visible) group.children.forEach(followGround);
      }
      deadline = now + FRAME_BUDGET_MS;
      let done = true;
      if (temples.visible) for (const model of temples.children) done = alignModel(model) && done;
      if (places.visible) {
        for (const model of places.children) {
          if (!model.userData.terrainInstances) done = alignModel(model) && done;
          else if (model.visible) for (const mesh of model.children) done = alignInstances(mesh) && done;
        }
      }
      if (scans.visible) for (const model of scans.children) done = alignModel(model) && done;
      deadline = Infinity;
      // Без нов кадър MapLibre не рисува, докато картата стои: довършваме в следващия.
      if (!done || changed) map.triggerRepaint();
      unfinished = !done;
      return pending || revision !== before;
    },
  };
}
