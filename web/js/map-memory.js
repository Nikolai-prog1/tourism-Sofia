// Помни в рамките на един кадър това, което MapLibre иначе търси наново.
//
//   rememberLookups(map)   // веднъж, след като релефът е добавен (tuneMap в phone.js)
//
// При включен релеф MapLibre 5.24.1 пита едно и също стотици пъти в кадър: коя плочка на релефа лежи под
// всяка буква и плочка, с кои от нарисуваните плочки на земята се застъпва всяка плочка и колко висока е тя
// при избора на плочки за всеки източник. Отделно за всеки скрит слой рисува маска, която нищо не ползва.
// Това е около една пета от работата на процесора за кадър. Отговорите не се сменят, докато кадърът се
// рисува, затова се помнят; числата са същите до последния бит (tests/map-memory.test.mjs).
//
// Кукичките са по имената на методите във вградената библиотека. Ако нова версия ги няма, картата
// работи, както без този файл; тестът казва, че трябва да се проверят.

const EXTENT = 8192;

// Паметта на кадъра, който се рисува в момента. Извън кадър е null: тогава плочките идват и се сменят.
let frame = null;

export const HOOKS = {
  terrain: ['getTerrainData', 'getDEMElevation'],
  tileManager: ['update', '_getTerrainCoordsForRegularTile'],
  painter: ['_renderTileClippingMasks', 'maybeDrawDepth'],
  coverage: ['getTileBoundingVolume'],
};

/** Заменя метод на класа веднъж; make(оригинала) връща новия. */
function replace(prototype, name, make) {
  const original = prototype[name];
  if (typeof original !== 'function' || original.remembers) return;
  prototype[name] = Object.assign(make(original), { remembers: true });
}

function forget() {
  frame?.data.clear();
  frame?.grids.clear();
  frame?.volumes.clear();
}

/** Котите на плочка: байтовете им и къде в тях попада плочката. null, докато няма данни. */
function gridOf(terrain, tileID) {
  const { tile, u_terrain_matrix: m } = terrain.getTerrainData(tileID);
  const dem = tile?.dem;
  return dem ? { m, dim: dem.dim, stride: dem.stride, bytes: new Uint8Array(dem.data.buffer),
    r: dem.redFactor, g: dem.greenFactor, b: dem.blueFactor, shift: dem.baseShift } : null;
}

/** Котата в точка (x, y) от плочката, както Terrain.getDEMElevation: билинейно между четири съседни. */
export function elevationIn({ m, dim, stride, bytes, r, g, b, shift }, x, y) {
  const px = (m[0] * x + m[4] * y + m[12]) * dim, py = (m[1] * x + m[5] * y + m[13]) * dim;
  const cx = Math.floor(px), cy = Math.floor(py), tx = px - cx, ty = py - cy;
  const at = 4 * ((cy + 1) * stride + cx + 1), below = at + 4 * stride;
  const height = (i) => bytes[i] * r + bytes[i + 1] * g + bytes[i + 2] * b - shift;
  return height(at) * (1 - tx) * (1 - ty) + height(at + 4) * tx * (1 - ty)
    + height(below) * (1 - tx) * ty + height(below + 4) * tx * ty;
}

function rememberTerrain(prototype) {
  replace(prototype, 'getTerrainData', (original) => function (tileID) {
    if (!frame) return original.call(this, tileID);
    let data = frame.data.get(tileID.key);
    if (!data) frame.data.set(tileID.key, data = original.call(this, tileID));
    return data;
  });
  replace(prototype, 'getDEMElevation', (original) => function (tileID, x, y, extent = EXTENT) {
    // Точка извън плочката е в съседната: това остава на библиотеката.
    if (!frame || !(x >= 0 && x < extent && y >= 0 && y < extent)) return original.call(this, tileID, x, y, extent);
    let grid = frame.grids.get(tileID.key);
    if (grid === undefined) frame.grids.set(tileID.key, grid = gridOf(this, tileID));
    return grid ? elevationIn(grid, x / extent * EXTENT, y / extent * EXTENT) : 0;
  });
}

function rememberTiles(prototype) {
  const overlaps = new WeakMap(); // плочките на земята → { ключовете им, застъпванията }
  replace(prototype, 'update', (original) => function (...args) {
    const result = original.apply(this, args);
    forget(); // може да са дошли или да са махнати плочки на релефа
    const keys = this._renderableTilesKeys.join();
    if (overlaps.get(this)?.keys !== keys) overlaps.set(this, { keys, found: new Map() });
    return result;
  });
  replace(prototype, '_getTerrainCoordsForRegularTile', (original) => function (tileID) {
    const found = frame && overlaps.get(this)?.found;
    if (!found) return original.call(this, tileID);
    let coords = found.get(tileID.key);
    if (!coords) found.set(tileID.key, coords = original.call(this, tileID));
    return coords;
  });
}

function skipHiddenMasks(prototype) {
  replace(prototype, '_renderTileClippingMasks', (original) => function (layer, ...args) {
    if (!layer.isHidden(this.transform.zoom)) original.call(this, layer, ...args);
  });
  // Тук се прави текстурата с дълбочината, която getTerrainData връща.
  replace(prototype, 'maybeDrawDepth', (original) => function (...args) {
    const result = original.apply(this, args);
    forget();
    return result;
  });
}

function rememberVolumes(prototype) {
  replace(prototype, 'getTileBoundingVolume', (original) => function (tileID, wrap, elevation, options) {
    if (!frame || !options?.terrain) return original.call(this, tileID, wrap, elevation, options);
    if (frame.elevation !== elevation) {
      frame.elevation = elevation;
      frame.volumes.clear();
    }
    const key = `${tileID.z}/${tileID.x}/${tileID.y}/${wrap}`;
    let volume = frame.volumes.get(key);
    if (!volume) frame.volumes.set(key, volume = original.call(this, tileID, wrap, elevation, options));
    return volume;
  });
}

export function rememberLookups(map) {
  const owners = {
    terrain: map.terrain, tileManager: map.terrain?.tileManager, painter: map.painter,
    coverage: map.transform?.getCoveringTilesDetailsProvider?.(),
  };
  const known = typeof map._render === 'function' && Object.entries(HOOKS)
    .every(([owner, names]) => names.every((name) => typeof owners[owner]?.[name] === 'function'));
  if (!known) return;
  const classOf = (owner) => Object.getPrototypeOf(owners[owner]);
  rememberTerrain(classOf('terrain'));
  rememberTiles(classOf('tileManager'));
  skipHiddenMasks(classOf('painter'));
  rememberVolumes(classOf('coverage'));

  const render = map._render;
  const memory = { data: new Map(), grids: new Map(), volumes: new Map(), elevation: NaN };
  map._render = function (...args) {
    frame = memory;
    forget();
    try {
      return render.apply(this, args);
    } finally {
      forget();
      frame = null;
    }
  };
}
