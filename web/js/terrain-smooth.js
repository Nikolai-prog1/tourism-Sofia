// Mapterhorn съдържа и покриви. В градската зона премахваме тесните върхове,
// които иначе се изобразяват втори път под 3D сградите. Планините остават непроменени.
export const DEM_TILE_SIZE = 512;
const CITY = {
  outer: { west: 23.15, east: 23.52, south: 42.60, north: 42.78 },
  inner: { west: 23.18, east: 23.48, south: 42.62, north: 42.76 },
};
// Градската част е равна: всичко под подножията (около 640 м) става на котата на центъра.
// Над подножията склоновете остават, само плавно свалени с разликата, за да няма стъпало.
const FLAT = { level: 550, foothills: 640, knee: 25 };
export const FLAT_LEVEL = FLAT.level;
const TERRARIUM_ZERO = 32768 * 256; // стойността в 1/256 м, която отговаря на 0 м
function flatten(value) {
  const height = value / 256 - 32768;
  const t = (height - FLAT.foothills) / FLAT.knee;
  const excess = t > 30 ? t : Math.log1p(Math.exp(t));
  return Math.round((FLAT.level + FLAT.knee * excess) * 256) + TERRARIUM_ZERO;
}
/** Равна земя на котата на центъра: стои в града, когато няма данни за релефа (terrain-tiles.js). */
export function flatTile(size = DEM_TILE_SIZE) {
  const value = FLAT.level * 256 + TERRARIUM_ZERO, pixels = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = value >> 16;
    pixels[i + 1] = value >> 8 & 255;
    pixels[i + 2] = value & 255;
    pixels[i + 3] = 255;
  }
  return pixels;
}
export const mercX = (lon) => (lon + 180) / 360;
export const mercY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
const CITY_WORLD = Object.fromEntries(Object.entries(CITY).map(([name, box]) => [name, {
  west: mercX(box.west), east: mercX(box.east), north: mercY(box.north), south: mercY(box.south),
}]));

export function intersectsCity(z, x, y) {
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
export function smoothUrbanTile(neighbours, z, tileX, tileY, size = DEM_TILE_SIZE) {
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
