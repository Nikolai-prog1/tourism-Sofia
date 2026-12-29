import { pixelReader } from './pixels.js';
import { DEM_TILE_SIZE, flatTile, intersectsCity, mercX, mercY, sampleTerrarium, smoothUrbanTile } from './terrain-smooth.js';

export const DEM_MAX_ZOOM = 12;
export const EXAGGERATION = 1.25;

const bitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const size = DEM_TILE_SIZE;
const correctedAt = (z, x, y) => z >= 7 && intersectsCity(z, x, y);
const ANSWER_MS = 8000; // толкова градът чака земята си
const STUCK_MS = 120000; // след толкова заявката е увиснала
const MAX_PAUSE = 60; // s; паузата след отказ започва от 4 s и всеки път се удвоява, а ако заявката увисне, е толкова
const LATE_PAUSE = 10; // s; през толкова се пита дошла ли е закъснялата плочка
const guesses = new WeakSet(); // равна земя вместо липсващи данни; не се помни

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
      if (guesses.has(tile)) return tile;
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
  const read = pixelReader(createCanvas, size);
  // Ако не е отговорил нито веднъж, през паузата не се пита за всяка плочка поотделно.
  let reached = false, late = false, pause = 2, pausedUntil = 0;
  const rawTile = cacheTiles(async (z, x, y) => {
    const now = performance.now();
    if (!reached && now < pausedUntil) throw new Error('Mapterhorn не отговаря');
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), STUCK_MS);
    try {
      const response = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Mapterhorn: HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      reached = true;
      late = performance.now() - now > ANSWER_MS;
      pause = 2;
      return bytes;
    } catch (error) {
      if (performance.now() >= pausedUntil) {
        pause = controller.signal.aborted ? MAX_PAUSE : Math.min(MAX_PAUSE, 2 * pause);
        pausedUntil = performance.now() + 1000 * pause;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  });
  function guess() {
    const flat = flatTile(size);
    guesses.add(flat);
    return flat;
  }
  // При бавна връзка градът не чака: дотогава земята е равна, а плочката продължава да идва. Отказана и поискана
  // отначало, тя при 3G не стига никога и само хаби трафик. След първата закъсняла другите се чакат по секунда.
  const inTime = (tile) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { late = true; resolve(guess()); }, late ? 1000 : ANSWER_MS);
    tile.then(resolve, reject).finally(() => clearTimeout(timer));
  });
  // Сградите чакат земята под себе си. Без данни градът стои на равна земя, каквато е и иначе в чертите му; извън
  // него земята е равна само ако Mapterhorn изобщо не отговаря, иначе MapLibre взема по-едрата съседна плочка.
  const pixelTile = cacheTiles(async (z, x, y) => {
    let bytes;
    try {
      bytes = await rawTile(z, x, y);
    } catch (error) {
      if (reached && !correctedAt(z, x, y)) throw error;
      return guess();
    }
    const bitmap = await createImageBitmap(new Blob([bytes]), bitmapOptions);
    try {
      return await read(bitmap);
    } finally {
      bitmap.close();
    }
  }, decodedLimit);
  const correctedTile = cacheTiles(async (z, x, y) => {
    const asked = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) asked.push(inTime(pixelTile(z, x + dx, y + dy)));
    }
    const neighbours = await Promise.all(asked), corrected = smoothUrbanTile(neighbours, z, x, y);
    if (neighbours.some((tile) => guesses.has(tile))) guesses.add(corrected);
    return corrected;
  }, correctedLimit);

  /**
   * { data, cacheControl } – отговорът на протокола за MapLibre. Когато срокът мине, тя иска плочката отново:
   * така земята, показана без данни, става истинската, щом Mapterhorn отговори.
   */
  async function tile(z, x, y) {
    let pixels;
    if (correctedAt(z, x, y)) {
      try {
        pixels = await correctedTile(z, x, y);
      } catch (error) {
        console.warn('Градският релеф остава без корекция:', error);
      }
    }
    if (!pixels && !transfer && reached) {
      const bytes = await rawTile(z, x, y).catch(() => null);
      if (bytes) return { data: bytes.slice(0), cacheControl: 'max-age=86400' };
    }
    pixels ??= await (reached ? pixelTile(z, x, y) : inTime(pixelTile(z, x, y)));
    const canvas = createCanvas(size);
    canvas.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
    return {
      data: transfer ? canvas.transferToImageBitmap() : await createImageBitmap(canvas, bitmapOptions),
      cacheControl: `max-age=${guesses.has(pixels) ? Math.max(pause, late ? LATE_PAUSE : 0) : 86400}`,
    };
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
