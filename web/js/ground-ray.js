// Коя точка от земята е под пиксел от екрана, сметната от котите в паметта.
//
// MapLibre 5.24.1 рисува координатите на релефа в отделна текстура и чете от нея един пиксел (readPixels). Така
// процесорът чака видеокартата да довърши всичко започнато, а това става при всяко движение на мишката или
// пръста и при всяко търсене под курсора: 20–70 мс насред движението. Котите ги има и в паметта, затова лъчът
// през пиксела се проследява по тях за под 0,1 мс. Закача се в map-memory.js (Terrain.pointCoordinate).
//
//   surfaceOf(плочки)  → { heightAt(x, y), low, high }; плочка е { x, y, size, height(u, v), low, high } в дялове
//                        от света (0–1), u и v са дяловете в нея, а котите са в метри
//   firstGround(матрица, пиксел, surface, { worldSize, metre }) → [x, y, кота] или null, ако лъчът е в небето
//
// Тестове: tests/ground-ray.test.mjs.
import { Matrix4, Vector3 } from '../vendor/three/three.module.js'; // phone.js се зарежда и в нишка, без import map

const NEAR = 0.006; // стъпката е поне такава част от изминатото: по-тесни гънки в релефа няма
const SLOPE = 0.2; // частта от височината над земята, която лъчът прескача наведнъж
const HALVINGS = 18; // уточняване между последната точка над земята и първата под нея

export function surfaceOf(tiles) {
  const levels = new Map(); // размер на плочката → плочките по място
  let low = Infinity, high = -Infinity, last = null;
  for (const tile of tiles) {
    if (!levels.has(tile.size)) levels.set(tile.size, new Map());
    levels.get(tile.size).set(`${Math.round(tile.x / tile.size)},${Math.round(tile.y / tile.size)}`, tile);
    low = Math.min(low, tile.low);
    high = Math.max(high, tile.high);
  }
  const covers = ({ x, y, size }, px, py) => px >= x && py >= y && px < x + size && py < y + size;
  function tileAt(x, y) {
    if (last && covers(last, x, y)) return last;
    for (const [size, found] of levels) {
      const tile = found.get(`${Math.floor(x / size)},${Math.floor(y / size)}`);
      if (tile) return (last = tile);
    }
    return null;
  }
  return {
    low, high,
    /** Котата в метри или null извън нарисуваните плочки. */
    heightAt(x, y) {
      const tile = tileAt(x, y);
      return tile && tile.height((x - tile.x) / tile.size, (y - tile.y) / tile.size);
    },
  };
}

const inverse = new Matrix4(), from = new Vector3(), to = new Vector3();

/** matrix: (x, y в пиксели на света, кота в метри) → пиксел от екрана; metre: пиксели на света за един метър. */
export function firstGround(matrix, { x, y }, { heightAt, low, high }, { worldSize, metre }) {
  inverse.fromArray(matrix).invert();
  from.set(x, y, -1).applyMatrix4(inverse);
  to.set(x, y, 1).applyMatrix4(inverse);
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const length = Math.hypot(dx, dy, dz * metre); // в пиксели на света
  if (!(length > 0) || low > high) return null;

  // Лъчът се следи само там, където е между най-ниската и най-високата кота.
  let start = 0, end = 1;
  if (from.z > high) {
    if (dz >= 0) return null;
    start = (high - from.z) / dz;
  }
  if (dz < 0) end = Math.min(1, (low - from.z) / dz + 1e-9);

  /** Колко метра е лъчът над земята; null, ако там няма плочка. */
  const above = (s) => {
    const ground = heightAt((from.x + s * dx) / worldSize, (from.y + s * dy) / worldSize);
    return ground === null ? null : from.z + s * dz - ground;
  };
  let over = null; // последното място над земята
  for (let s = start; ;) {
    const gap = above(s);
    if (gap !== null && gap <= 0) {
      // Първата плочка започва под лъча: земята е точно тук.
      let top = over ?? s, bottom = s;
      for (let i = 0; i < HALVINGS && top !== bottom; i++) {
        const middle = (top + bottom) / 2, rest = above(middle);
        if (rest === null || rest > 0) top = middle;
        else bottom = middle;
      }
      return [(from.x + bottom * dx) / worldSize, (from.y + bottom * dy) / worldSize, from.z + bottom * dz];
    }
    if (s >= end) return null;
    if (gap !== null) over = s;
    s = Math.min(end, s + Math.max(NEAR * s, SLOPE * (gap ?? 0) * metre / length, 1 / length));
  }
}
