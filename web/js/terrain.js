// Релеф от Mapterhorn и височина за собствените three.js модели.
import { DEM_TILE_SIZE, FLAT_LEVEL } from './terrain-smooth.js';
import { createTerrainTiles, DEM_MAX_ZOOM, EXAGGERATION } from './terrain-tiles.js';

const SOURCE = 'mapterhorn-dem';
const DEM_PROTOCOL = 'sofia-ground';

// Обхватът на цялата карта: Софийско поле и планините около него, на юг до Рилския манастир
// и главното било на Рила, на север до билото на Стара планина. Извън него не се теглят плочки.
export const REGION = [[22.85, 42.02], [23.85, 42.98]];
export const INITIAL_ELEVATION = FLAT_LEVEL * EXAGGERATION;

const aborted = () => new DOMException('Отказана плочка', 'AbortError');

function createTerrainRequests() {
  let worker, fallback, nextId = 0;
  const pending = new Map();
  if (typeof Worker === 'function' && typeof globalThis.OffscreenCanvas?.prototype.transferToImageBitmap === 'function') {
    try {
      worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
    } catch (error) {
      console.warn('Релефът се обработва в основната нишка:', error);
    }
  }
  if (worker) {
    worker.onmessage = ({ data: { id, result, error } }) => {
      const request = pending.get(id);
      if (!request) {
        result?.close?.();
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
    fallback ??= createTerrainTiles((size) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      return canvas;
    });
    const result = await fallback[method](...args);
    if (!signal?.aborted) return result;
    result?.close?.();
    throw aborted();
  };
}

let terrainRequests;
const terrainRequest = (...args) => (terrainRequests ??= createTerrainRequests())(...args);

function addUrbanTerrainProtocol() {
  window.maplibregl.addProtocol(DEM_PROTOCOL, async ({ url }, { signal }) => {
    const match = url.match(/^sofia-ground:\/\/(\d+)\/(\d+)\/(\d+)/);
    if (!match) throw new Error(`Невалидна плочка на релефа: ${url}`);
    return { data: await terrainRequest('tile', match.slice(1).map(Number), signal) };
  });
}

export function createTerrain(map, origin, scale) {
  const modelState = new WeakMap();
  const instanceState = new WeakMap();
  let revision = 0;
  let refreshTimer;
  let elevations = new Map();

  function refresh() {
    revision++;
    elevations = new Map();
    map.triggerRepaint();
  }

  map.on('sourcedata', (event) => {
    if (event.sourceId !== SOURCE || event.sourceDataType !== 'content') return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 120);
  });

  function heightAt(x, y, approximate = false) {
    if (!map.getTerrain()) return 0;
    if (approximate) {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
    }
    const key = `${x},${y}`;
    if (elevations.has(key)) return elevations.get(key);
    const point = new window.maplibregl.MercatorCoordinate(origin.x + x * scale, origin.y - y * scale);
    const elevation = map.queryTerrainElevation(point.toLngLat());
    if (!Number.isFinite(elevation)) return null;
    const height = elevation * point.meterInMercatorCoordinateUnits() / scale;
    elevations.set(key, height);
    return height;
  }

  function alignFoundation(model, centerHeight) {
    const foundation = model.terrainFoundation;
    if (!foundation) return;
    const positions = foundation.base.geometry.getAttribute('position');
    const data = positions.array;
    for (const z of foundation.bottoms) {
      const ground = heightAt(model.position.x + data[z - 2], model.position.y + data[z - 1]);
      data[z] = ground === null ? -1 : Math.max(-25, Math.min(-0.15, ground - centerHeight - 1));
    }
    positions.needsUpdate = true;
    foundation.base.visible = true;
  }

  function alignModel(model) {
    if (!model.visible) return;
    const { x, y } = model.position;
    let state = modelState.get(model);
    if (!state) {
      state = { base: model.position.z, revision: -1 };
      modelState.set(model, state);
    }
    if (state.revision === revision && state.x === x && state.y === y) return;
    const height = heightAt(x, y);
    if (height === null) return;
    model.position.z = state.base + height;
    alignFoundation(model, height);
    Object.assign(state, { x, y, revision });
  }

  function alignInstances(mesh) {
    if (!mesh.visible || !mesh.count) return;
    const attribute = mesh.instanceMatrix;
    const values = attribute.array;
    let state = instanceState.get(mesh);
    if (!state || state.version !== attribute.version || state.heights.length !== mesh.count) {
      const heights = new Float32Array(mesh.count);
      for (let i = 0; i < mesh.count; i++) heights[i] = values[i * 16 + 14];
      state = { heights, version: attribute.version, revision: -1 };
      instanceState.set(mesh, state);
    }
    if (state.revision === revision) return;
    for (let i = 0; i < mesh.count; i++) {
      const offset = i * 16;
      const height = heightAt(values[offset + 12], values[offset + 13], true);
      if (height !== null) values[offset + 14] = state.heights[i] + height;
    }
    attribute.needsUpdate = true;
    state.version = attribute.version;
    state.revision = revision;
    mesh.computeBoundingSphere();
  }

  return {
    addToMap() {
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
      map.addSource('mapterhorn-hillshade-dem', { ...source });
      const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'terrain-hillshade', type: 'hillshade', source: 'mapterhorn-hillshade-dem',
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
    groundAt: (center) => terrainRequest('groundAt', [center]),
    /** Височината на релефа в метри на сцената в точка (x, y) или null, докато плочката не е заредена. */
    heightAt,
    align(temples, places, scans, facades, procedural) {
      if (temples.visible) temples.children.forEach(alignModel);
      if (places.visible) {
        for (const model of places.children) {
          if (model.userData.terrainInstances) {
            if (model.visible) model.children.forEach(alignInstances);
          } else alignModel(model);
        }
      }
      if (scans.visible) scans.children.forEach(alignModel);
      if (facades.visible) {
        for (const batch of facades.children) {
          if (batch.visible) batch.children.forEach(alignModel);
        }
      }
      if (procedural.visible) procedural.children.forEach(alignInstances);
    },
  };
}
