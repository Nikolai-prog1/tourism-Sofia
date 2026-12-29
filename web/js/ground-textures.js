// Земята не се прерисува напразно, докато картата се движи.
//
//   calmGround(map)   // веднъж, след като релефът е добавен (tuneMap в phone.js)
//
// При релеф MapLibre 5.24.1 рисува плоските слоеве (улици, паркове, вода) в текстура за всяка плочка от земята:
// 2048 × 2048 пиксела, около милисекунда за видеокартата. Щом се зареди плочка на който и да е източник, дори
// празна, изхвърля текстурата под нея: повече от половината прерисувания са напразни и идват по 10–20 в кадър.
// Тук в движение текстура се рисува пак само ако в нея има нещо ново, най-много BUDGET на кадър; останалите
// изчакват със старата. Плочка без текстура се рисува веднага. В покой новото се рисува наведнъж, както в библиотеката.
//
// Дебелината на улиците е според мащаба в мига на рисуването. Библиотеката я оправя само покрай напразните
// прерисувания и улиците остават по-дебели или по-тънки до следващата плочка. Тук текстура, рисувана на STALE нива
// от сегашния мащаб, също чака ред, а щом картата спре, всички се дорисуват точно, пак по BUDGET на кадър. Същото е
// с пунктирите и щриховките: 0,3 с след смяна на мащаба те преливат от единия към другия вид (_crossFadingFactor).
//
// Кукичките са по имената на методите във вградената библиотека; ако нова версия ги няма, картата работи без тях,
// а tests/ground-textures.test.mjs казва да се проверят.
import { classOf, replace } from './map-memory.js';

export const HOOKS = { textures: ['prepareForRender'], tileManager: ['freeRtt', 'getRenderableTiles'] };
export const BUDGET = 3;
export const STALE = 0.5; // нива: дотогава улицата е най-много с една пета по-дебела или по-тънка
/** Видовете слоеве, които MapLibre рисува в текстурите на земята. */
export const DRAPED = new Set(['background', 'fill', 'line', 'raster', 'hillshade', 'color-relief']);

const versions = new WeakMap();
let count = 0;
const versionOf = (object) => versions.get(object) ?? (versions.set(object, ++count), count);
/** Обектът е сменен на място (ръбът на релефа в terrain.js): текстурите с него се рисуват наново. */
export const renew = (object) => versions.delete(object);

/** Номер на това, което плочката рисува върху земята; 0, ако в нея няма нищо за плоските слоеве. */
export function drawnIn(tile, layers) {
  if (!tile) return 0;
  const { buckets, dem } = tile;
  if (dem) return versionOf(dem);
  return Object.keys(buckets ?? {}).some((id) => DRAPED.has(layers[id]?.type)) ? versionOf(buckets) : 0;
}

/** Всичко, което се рисува в текстурата на плочка от земята: кои слоеве и кои плочки с какво в тях. */
function contentOf(textures, style, sources, layers, key) {
  let content = layers;
  for (const source of sources) {
    const manager = style.tileManagers[source];
    const tiles = (textures._coordsAscending[source]?.[key] ?? [])
      .map((id) => [id.key, drawnIn(manager.getTileByID(id.key), style._layers)]).filter(([, version]) => version);
    if (tiles.length) content += `|${source}#${manager.getState().revision}:${tiles.map((t) => t.join('.')).sort()}`;
  }
  return content;
}

export function calmGround(map) {
  const textures = classOf(map.painter?.renderToTexture, HOOKS.textures);
  const tileManager = classOf(map.terrain?.tileManager, HOOKS.tileManager);
  if (!textures || !tileManager) return;
  const drawn = new WeakMap(); // плочка от земята → какво има в текстурата ѝ, за кой мащаб е и докъде е било преливането

  // При всяка нова текстура MapLibre пита готова ли е и така чака видеокартата, до 4 мс. С тези формати винаги е.
  const { gl } = map.painter.context;
  gl.checkFramebufferStatus = () => (gl.isContextLost() ? gl.FRAMEBUFFER_UNSUPPORTED : gl.FRAMEBUFFER_COMPLETE);

  replace(tileManager, 'freeRtt', (original) => function (tileID) {
    // Плочка с растер може да смени пикселите си на място; за останалите prepareForRender вижда промяната.
    const seen = tileID && map.isMoving() && Object.values(map.style.tileManagers)
      .some((manager) => manager.getTileByID(tileID.key)?.tileID === tileID && manager.getSource().type !== 'raster');
    if (!seen) original.call(this, tileID);
  });

  replace(textures, 'prepareForRender', (original) => function (style, zoom) {
    const tiles = this.terrain.tileManager.getRenderableTiles(), before = tiles.map((tile) => tile.rtt);
    original.call(this, style, zoom);
    const draped = this._renderableLayerIds.filter((id) => DRAPED.has(style._layers[id].type));
    const sources = new Set(draped.map((id) => style._layers[id].source).filter((id) => style.tileManagers[id]));
    const layers = draped.join(), moving = map.isMoving(), waiting = [], fade = map._crossFadingFactor ?? 1;
    let left = BUDGET;
    const redraw = (tile, content) => {
      tile.rtt = [];
      drawn.set(tile, { content, zoom, fade });
      left--;
    };
    tiles.forEach((tile, i) => {
      const content = contentOf(this, style, sources, layers, tile.tileID.key), known = drawn.get(tile);
      const ready = before[i].length && before[i].every(({ id, stamp }) => this.pool.getObjectForId(id).stamp === stamp);
      if (!ready) return redraw(tile, content);
      tile.rtt = before[i];
      const off = known?.content === content ? Math.abs(known.zoom - zoom) : Infinity;
      if (off > (moving ? STALE : 0.01) || (!moving && known.fade < 1 && fade === 1)) waiting.push({ tile, content, off });
    });
    waiting.sort((a, b) => b.off - a.off || 0); // първо новото, после най-отдалечените по мащаб
    const now = waiting.filter(({ off }, i) => i < left || (!moving && off === Infinity));
    for (const { tile, content } of now) redraw(tile, content);
    if (now.length < waiting.length) map.triggerRepaint();
  });
}
