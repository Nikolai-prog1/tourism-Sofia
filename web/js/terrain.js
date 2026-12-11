// Релеф от Mapterhorn и височина за собствените three.js модели.
const SOURCE = 'mapterhorn-dem';

// Обхватът на цялата карта: Софийско поле и планините около него, на юг до Рилския манастир
// и главното било на Рила, на север до билото на Стара планина. Извън него не се теглят плочки.
export const REGION = [[22.85, 42.02], [23.85, 42.98]];
const EXAGGERATION = 1.25;

// Mapterhorn съдържа и покриви. В градската зона премахваме тесните върхове,
// които иначе се изобразяват втори път под 3D сградите. Планините остават непроменени.
const DEM_TILE_SIZE = 512;
const DEM_MAX_ZOOM = 12;
const DEM_PROTOCOL = 'sofia-ground';
const CITY = {
  outer: { west: 23.15, east: 23.52, south: 42.60, north: 42.78 },
  inner: { west: 23.18, east: 23.48, south: 42.62, north: 42.76 },
};
// Градската част е равна: всичко под подножията (около 640 м) става на котата на центъра.
// Над подножията склоновете остават, само плавно свалени с разликата, за да няма стъпало.
const FLAT = { level: 550, foothills: 640, knee: 25 };
export const INITIAL_ELEVATION = FLAT.level * EXAGGERATION;
const TERRARIUM_ZERO = 32768 * 256; // стойността в 1/256 м, която отговаря на 0 м
function flatten(value) {
  const height = value / 256 - 32768;
  const t = (height - FLAT.foothills) / FLAT.knee;
  const excess = t > 30 ? t : Math.log1p(Math.exp(t));
  return Math.round((FLAT.level + FLAT.knee * excess) * 256) + TERRARIUM_ZERO;
}
const mercX = (lon) => (lon + 180) / 360;
const mercY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
const CITY_WORLD = Object.fromEntries(Object.entries(CITY).map(([name, box]) => [name, {
  west: mercX(box.west), east: mercX(box.east), north: mercY(box.north), south: mercY(box.south),
}]));

function intersectsCity(z, x, y) {
  const n = 2 ** z;
  const b = CITY_WORLD.outer;
  return (x + 1) / n > b.west && x / n < b.east
    && (y + 1) / n > b.north && y / n < b.south;
}

function cityWeight(x, y) {
  const o = CITY_WORLD.outer;
  const i = CITY_WORLD.inner;
  const t = Math.max(0, Math.min(1, (x - o.west) / (i.west - o.west),
    (o.east - x) / (o.east - i.east), (y - o.north) / (i.north - o.north),
    (o.south - y) / (o.south - i.south)));
  return t * t * (3 - 2 * t);
}

// Плъзгащ минимум/максимум за всеки ред или стълб; времето е линейно спрямо пикселите.
function extrema(source, width, radius, vertical, minimum) {
  const output = new Uint32Array(source.length);
  const queue = new Int32Array(width);
  for (let line = 0; line < width; line++) {
    const base = vertical ? line : line * width;
    const step = vertical ? width : 1;
    let head = 0;
    let tail = 0;
    let end = -1;
    for (let pos = 0; pos < width; pos++) {
      const limit = Math.min(width - 1, pos + radius);
      while (end < limit) {
        end++;
        const value = source[base + end * step];
        while (tail > head && (minimum
          ? source[base + queue[tail - 1] * step] >= value
          : source[base + queue[tail - 1] * step] <= value)) tail--;
        queue[tail++] = end;
      }
      while (head < tail && queue[head] < pos - radius) head++;
      output[base + pos * step] = source[base + queue[head] * step];
    }
  }
  return output;
}

// Деветте съседни плочки осигуряват непрекъснат резултат и по границите им.
export function smoothUrbanTile(neighbours, z, tileX, tileY) {
  const size = DEM_TILE_SIZE;
  const metresPerPixel = 40075016.6856 * Math.cos(42.6965 * Math.PI / 180) / (size * 2 ** z);
  const radius = Math.max(1, Math.round(80 / metresPerPixel));
  const pad = 2 * radius;
  const width = size + 2 * pad;
  const values = new Uint32Array(width * width);
  for (let y = 0; y < width; y++) {
    const sourceY = y - pad;
    const dy = sourceY < 0 ? -1 : sourceY >= size ? 1 : 0;
    const py = sourceY - dy * size;
    for (let x = 0; x < width; x++) {
      const sourceX = x - pad;
      const dx = sourceX < 0 ? -1 : sourceX >= size ? 1 : 0;
      const px = sourceX - dx * size;
      const pixel = neighbours[(dy + 1) * 3 + dx + 1];
      const at = (py * size + px) * 4;
      values[y * width + x] = pixel[at] * 65536 + pixel[at + 1] * 256 + pixel[at + 2];
    }
  }
  const minX = extrema(values, width, radius, false, true);
  const minY = extrema(minX, width, radius, true, true);
  const maxX = extrema(minY, width, radius, false, false);
  const opened = extrema(maxX, width, radius, true, false);
  const result = new Uint8ClampedArray(neighbours[4]);
  const n = 2 ** z;
  for (let y = 0; y < size; y++) {
    const worldY = (tileY + (y + 0.5) / size) / n;
    for (let x = 0; x < size; x++) {
      const weight = cityWeight((tileX + (x + 0.5) / size) / n, worldY);
      if (!weight) continue;
      const src = (y + pad) * width + x + pad;
      const original = values[src];
      // Запазват се до два метра естествена микронеравност в повърхността.
      const cap = flatten(Math.min(original, opened[src] + 2 * 256));
      const height = Math.round(original + (cap - original) * weight);
      const at = (y * size + x) * 4;
      result[at] = Math.floor(height / 65536);
      result[at + 1] = Math.floor(height / 256) % 256;
      result[at + 2] = height % 256;
    }
  }
  return result;
}

function cachePromise(cache, key, load) {
  if (cache.has(key)) return cache.get(key);
  const promise = Promise.resolve().then(load);
  cache.set(key, promise);
  promise.catch(() => { if (cache.get(key) === promise) cache.delete(key); });
  if (cache.size > 24) cache.delete(cache.keys().next().value);
  return promise;
}

const raw = new Map(), decoded = new Map(), corrected = new Map();
const rawTile = (z, x, y) => cachePromise(raw, `${z}/${x}/${y}`, async () => {
  const response = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`);
  if (!response.ok) throw new Error(`Mapterhorn: HTTP ${response.status}`);
  return response.arrayBuffer();
});
const pixelTile = (z, x, y) => cachePromise(decoded, `${z}/${x}/${y}`, async () => {
  const bytes = await rawTile(z, x, y);
  const bitmap = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = DEM_TILE_SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, DEM_TILE_SIZE, DEM_TILE_SIZE).data;
});
const correctedTile = (z, x, y) => cachePromise(corrected, `${z}/${x}/${y}`, async () => {
  const requests = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) requests.push(pixelTile(z, x + dx, y + dy));
  }
  return smoothUrbanTile(await Promise.all(requests), z, x, y);
});

/** Надморска височина от четирите съседни пиксела Terrarium. */
export function sampleTerrarium(x, y, rgbaAt) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const dx = x - ix, dy = y - iy;
  const height = (px, py) => {
    const [r, g, b] = rgbaAt(px, py);
    return r * 256 + g + b / 256 - 32768;
  };
  const top = height(ix, iy) * (1 - dx) + height(ix + 1, iy) * dx;
  const bottom = height(ix, iy + 1) * (1 - dx) + height(ix + 1, iy + 1) * dx;
  return top * (1 - dy) + bottom * dy;
}

async function groundAt([lon, lat]) {
  const n = 2 ** DEM_MAX_ZOOM, size = DEM_TILE_SIZE;
  const x = mercX(lon) * n, y = mercY(lat) * n;
  const tileX = Math.floor(x), tileY = Math.floor(y);
  const px = (x - tileX) * size, py = (y - tileY) * size;
  const east = px >= size - 1, south = py >= size - 1;
  const pixelsOf = (tx, ty) => intersectsCity(DEM_MAX_ZOOM, tx, ty)
    ? correctedTile(DEM_MAX_ZOOM, tx, ty).catch(() => pixelTile(DEM_MAX_ZOOM, tx, ty))
    : pixelTile(DEM_MAX_ZOOM, tx, ty);
  const tiles = await Promise.all([
    pixelsOf(tileX, tileY),
    east && pixelsOf(tileX + 1, tileY),
    south && pixelsOf(tileX, tileY + 1),
    east && south && pixelsOf(tileX + 1, tileY + 1),
  ]);
  return EXAGGERATION * sampleTerrarium(px, py, (ix, iy) => {
    const tile = tiles[2 * Number(iy === size) + Number(ix === size)];
    const at = ((iy % size) * size + ix % size) * 4;
    return tile.subarray(at, at + 3);
  });
}

function addUrbanTerrainProtocol() {
  window.maplibregl.addProtocol(DEM_PROTOCOL, async ({ url }, controller) => {
    const match = url.match(/^sofia-ground:\/\/(\d+)\/(\d+)\/(\d+)/);
    if (!match) throw new Error(`Невалидна плочка на релефа: ${url}`);
    const [, zs, xs, ys] = match;
    const z = Number(zs), x = Number(xs), y = Number(ys);
    const bytes = await rawTile(z, x, y);
    // Изравняването важи и за едрите плочки, за да е градът равен и при отдалечен изглед.
    if (z < 7 || !intersectsCity(z, x, y)) return { data: bytes.slice(0) };
    try {
      const pixels = await correctedTile(z, x, y);
      if (controller.signal.aborted) throw new DOMException('Отказана плочка', 'AbortError');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = DEM_TILE_SIZE;
      const context = canvas.getContext('2d');
      const image = context.createImageData(DEM_TILE_SIZE, DEM_TILE_SIZE);
      image.data.set(pixels);
      context.putImageData(image, 0, 0);
      return { data: await createImageBitmap(canvas, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
    } catch (error) {
      if (controller.signal.aborted) throw error;
      console.warn('Градският релеф остава без корекция:', error);
      return { data: bytes.slice(0) };
    }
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
        tileSize: 512,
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
    groundAt,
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
