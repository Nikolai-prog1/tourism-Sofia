// Плочките на релефа. Градът и едрата плочка за хоризонта са готови при сайта (scripts/build_terrain.py): без
// покривите, които иначе се рисуват втори път под 3D сградите. Останалото идва направо от Mapterhorn.
import { pixelReader } from './pixels.js?v=5b881977';
import { fetchAgain } from './retry.js?v=5b881977';

export const DEM_TILE_SIZE = 512;
export const DEM_MAX_ZOOM = 12;
export const EXAGGERATION = 1.25;

const size = DEM_TILE_SIZE;
export const mercX = (lon) => (lon + 180) / 360;
export const mercY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
const CITY = { west: mercX(23.15), east: mercX(23.52), north: mercY(42.78), south: mercY(42.60) };

/** Плочката е в data/terrain/. Същото правило е и в скрипта (tiles и HORIZON). */
export function ours(z, x, y) {
  const n = 2 ** z;
  return z === 5 || (z >= 7 && (x + 1) / n > CITY.west && x / n < CITY.east && (y + 1) / n > CITY.north && y / n < CITY.south);
}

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

/** Плочките за релефа, сенчестия релеф и височината на камерата ползват едни и същи кешове. */
export function createTerrainTiles(createCanvas, { transfer = false, light = false } = {}) {
  const read = pixelReader(createCanvas, size);
  const rawTile = cacheTiles(async (z, x, y) => {
    const path = `${z}/${x}/${y}.webp`;
    const response = await fetchAgain(ours(z, x, y) ? new URL(`../data/terrain/${path}`, import.meta.url) : `https://tiles.mapterhorn.com/${path}`);
    if (!response.ok) throw new Error(`Релеф ${path}: HTTP ${response.status}`);
    return response.arrayBuffer();
  });
  // Разчетена плочка е 1 MB; в лекия режим остават по-малко, а свалените байтове стигат да се разчете пак.
  const pixelTile = cacheTiles(async (z, x, y) => {
    const bytes = await rawTile(z, x, y);
    const bitmap = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    try {
      return await read(bitmap);
    } finally {
      bitmap.close();
    }
  }, light ? 12 : 24);

  async function tile(z, x, y) {
    if (!transfer) return (await rawTile(z, x, y)).slice(0);
    const pixels = await pixelTile(z, x, y), canvas = createCanvas(size);
    canvas.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
    return canvas.transferToImageBitmap();
  }

  async function groundAt([lon, lat]) {
    const n = 2 ** DEM_MAX_ZOOM;
    const x = mercX(lon) * n, y = mercY(lat) * n;
    const tileX = Math.floor(x), tileY = Math.floor(y);
    const px = (x - tileX) * size, py = (y - tileY) * size;
    const east = px >= size - 1, south = py >= size - 1;
    const at = (tx, ty) => pixelTile(DEM_MAX_ZOOM, tx, ty);
    const tiles = await Promise.all([
      at(tileX, tileY),
      east && at(tileX + 1, tileY),
      south && at(tileX, tileY + 1),
      east && south && at(tileX + 1, tileY + 1),
    ]);
    return EXAGGERATION * sampleTerrarium(px, py, (ix, iy) => {
      const pixels = tiles[2 * Number(iy === size) + Number(ix === size)];
      const start = ((iy % size) * size + ix % size) * 4;
      return pixels.subarray(start, start + 3);
    });
  }

  return { tile, groundAt };
}
