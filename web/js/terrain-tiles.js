import { DEM_TILE_SIZE, flatTile, intersectsCity, mercX, mercY, sampleTerrarium, smoothUrbanTile } from './terrain-smooth.js';

export const DEM_MAX_ZOOM = 12;
export const EXAGGERATION = 1.25;

const bitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const size = DEM_TILE_SIZE;
const correctedAt = (z, x, y) => z >= 7 && intersectsCity(z, x, y);
const ANSWER_MS = 8000; // толкова се чака плочка от Mapterhorn
const PAUSE_MS = 60000; // толкова не се пита пак, ако не е отговорил нито веднъж

// Запазваме незавършените заявки отделно, за да не ги измести пълен кеш.
function cacheTiles(load, limit = 24) {
  const ready = new Map(), pending = new Map();
  return async (z, x, y) => {
    const key = `${z}/${x}/${y}`;
    if (ready.has(key)) {
      const tile = ready.get(key);
      ready.delete(key);
      ready.set(key, tile);
      return tile;
    }
    if (pending.has(key)) return pending.get(key);
    const request = load(z, x, y).then((tile) => {
      ready.set(key, tile);
      if (ready.size > limit) ready.delete(ready.keys().next().value);
      return tile;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}

/** Плочките за релефа, сенчестия релеф и височината на камерата ползват едни и същи кешове. */
export function createTerrainTiles(createCanvas, { transfer = false, light = false } = {}) {
  // Разчетена плочка е 1 MB; в лекия режим остават по-малко, а свалените байтове стигат да се разчете пак.
  const [decodedLimit, correctedLimit] = light ? [12, 6] : [24, 24];
  let decodeContext, reached = false, silentUntil = 0;
  const rawTile = cacheTiles(async (z, x, y) => {
    if (performance.now() < silentUntil) throw new Error('Mapterhorn не отговаря');
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), ANSWER_MS);
    try {
      const response = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Mapterhorn: HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      reached = true;
      return bytes;
    } catch (error) {
      if (!reached) silentUntil = performance.now() + PAUSE_MS;
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  });
  // Сградите чакат земята под себе си. Без данни градът стои на равна земя, каквато е и иначе в чертите му; извън
  // него земята е равна само ако Mapterhorn изобщо не отговаря, иначе MapLibre взема по-едрата съседна плочка.
  const pixelTile = cacheTiles(async (z, x, y) => {
    let bytes;
    try {
      bytes = await rawTile(z, x, y);
    } catch (error) {
      if (reached && !correctedAt(z, x, y)) throw error;
      return flatTile(size);
    }
    const bitmap = await createImageBitmap(new Blob([bytes]), bitmapOptions);
    try {
      decodeContext ??= createCanvas(size).getContext('2d', { willReadFrequently: true });
      decodeContext.clearRect(0, 0, size, size);
      decodeContext.drawImage(bitmap, 0, 0);
      return decodeContext.getImageData(0, 0, size, size).data;
    } finally {
      bitmap.close();
    }
  }, decodedLimit);
  const correctedTile = cacheTiles(async (z, x, y) => {
    const neighbours = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) neighbours.push(pixelTile(z, x + dx, y + dy));
    }
    return smoothUrbanTile(await Promise.all(neighbours), z, x, y);
  }, correctedLimit);

  async function tile(z, x, y) {
    let pixels;
    if (correctedAt(z, x, y)) {
      try {
        pixels = await correctedTile(z, x, y);
      } catch (error) {
        console.warn('Градският релеф остава без корекция:', error);
      }
    }
    if (!pixels && !transfer) {
      const bytes = await rawTile(z, x, y).catch(() => null);
      if (bytes) return bytes.slice(0);
    }
    pixels ??= await pixelTile(z, x, y);
    const canvas = createCanvas(size);
    canvas.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
    return transfer ? canvas.transferToImageBitmap() : createImageBitmap(canvas, bitmapOptions);
  }

  async function groundAt([lon, lat]) {
    const n = 2 ** DEM_MAX_ZOOM;
    const x = mercX(lon) * n, y = mercY(lat) * n;
    const tileX = Math.floor(x), tileY = Math.floor(y);
    const px = (x - tileX) * size, py = (y - tileY) * size;
    const east = px >= size - 1, south = py >= size - 1;
    const pixelsOf = (tx, ty) => correctedAt(DEM_MAX_ZOOM, tx, ty)
      ? correctedTile(DEM_MAX_ZOOM, tx, ty).catch(() => pixelTile(DEM_MAX_ZOOM, tx, ty))
      : pixelTile(DEM_MAX_ZOOM, tx, ty);
    const tiles = await Promise.all([
      pixelsOf(tileX, tileY),
      east && pixelsOf(tileX + 1, tileY),
      south && pixelsOf(tileX, tileY + 1),
      east && south && pixelsOf(tileX + 1, tileY + 1),
    ]);
    return EXAGGERATION * sampleTerrarium(px, py, (ix, iy) => {
      const pixels = tiles[2 * Number(iy === size) + Number(ix === size)];
      const at = ((iy % size) * size + ix % size) * 4;
      return pixels.subarray(at, at + 3);
    });
  }

  return { tile, groundAt };
}
