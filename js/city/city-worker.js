// Нишка, която строи обикновените сгради: взима плочка, разчита я и връща готови масиви за GPU.
//
//   { id, key, url, size, offset }   → { id, result }   плочката: четири четвърти и данни за сградите
//   { id, key, cell }                → { id, result }   детайлите на един от 16-те квадрата
//   { drop: key }                    плочката вече не трябва
//   { id }                           → { id }   нишката е тръгнала
//
// При грешка отговорът е { id, error }.
import { buildBase, buildDetails } from './build.js?v=5b881977';
import { decode, LAWN } from './format.js?v=5b881977';
import { fetchAgain } from '../retry.js?v=5b881977';

const tiles = new Map();

/** Сградите на квадрата (wide = 1) или на четвъртта от плочката (wide = 4): те са една след друга. */
function rangeOf(buildings, cell, wide = 1) {
  const inside = (b) => Math.floor(b.cell / wide) === cell;
  const from = buildings.findIndex(inside);
  if (from < 0) return null;
  let count = 0;
  while (from + count < buildings.length && inside(buildings[from + count])) count++;
  return { from, count };
}

/** Сферата около четвъртта, за да не се рисува извън изгледа. */
function sphere(position, step) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 4) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], position[i + k]);
    max[k] = Math.max(max[k], position[i + k]);
  }
  const at = min.map((v, k) => (v + max[k]) / 2 * step);
  return [...at, Math.hypot(...min.map((v, k) => (max[k] - v) / 2 * step))];
}

/** Точки по ръба и във вътрешността на тревата: под тях слоят търси най-високата земя. */
function under(points) {
  const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length), out = [];
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length], steps = Math.ceil(Math.hypot(u - x, v - y) / 12);
    for (let s = 0; s < steps; s++) for (const k of [0, 0.5]) {
      const px = x + (u - x) * s / steps, py = y + (v - y) * s / steps;
      out.push(px + (middle[0] - px) * k, py + (middle[1] - py) * k);
    }
  });
  return out;
}

const buffers = (mesh) => [mesh.position, mesh.normal, mesh.color, mesh.uv, mesh.extra, mesh.index].map((a) => a.buffer);

async function tile({ key, url, size, offset }) {
  const response = await fetchAgain(url);
  if (!response.ok) throw new Error(`Плочка ${key}: HTTP ${response.status}`);
  const { buildings, trees: found } = decode(await response.arrayBuffer(), size);
  // Дърветата са след сградите: номерът им продължава техните.
  const trees = found.map((tree, i) => [buildings.length + i, tree]);
  tiles.set(key, { buildings, trees, offset });
  const n = buildings.length + trees.length, count = buildings.length;
  const starts = new Uint32Array(count + 1), middles = new Float32Array(2 * n), heights = new Float32Array(count);
  const models = [], wide = [], shown = new Float32Array(n), rings = [];
  buildings.forEach(({ ring, h, model, kind, shapes }, i) => {
    let x = 0, y = 0;
    for (const p of ring) { x += p[0]; y += p[1]; rings.push(p[0], p[1]); }
    starts[i + 1] = rings.length;
    middles[2 * i] = x / ring.length;
    middles[2 * i + 1] = y / ring.length;
    // Посоченото през трибуните е пред тях: за лъча стадионът е равен.
    heights[i] = shapes ? 1 : h;
    if (shapes) wide.push([i, under(shapes.find(({ type }) => type === LAWN).points)]);
    shown[i] = kind === 'annex' ? -1 : 1;
    if (model) models.push([i, model]);
  });
  for (const [i, { x, y }] of trees) {
    middles[2 * i] = x;
    middles[2 * i + 1] = y;
    shown[i] = -2;
  }
  const cells = [0, 1, 2, 3].map((cell) => {
    const range = rangeOf(buildings, cell, 4), own = trees.filter(([, tree]) => tree.cell >> 2 === cell);
    const mesh = (range || own.length) && buildBase(buildings, { ...range ?? { count: 0 }, offset, trees: own });
    // Без сгради и дървета в четвъртта mesh е 0, а не меш.
    return mesh?.index?.length ? { ...mesh, sphere: sphere(mesh.position, 0.02) } : null;
  });
  const result = { starts, middles, heights, shown, models, wide, rings: Float32Array.from(rings), cells };
  return { result, transfer: [starts, middles, heights, shown, result.rings].map((a) => a.buffer).concat(cells.flatMap((c) => (c ? buffers(c) : []))) };
}

function details({ key, cell }) {
  const { buildings, trees = [], offset } = tiles.get(key) ?? {};
  const range = buildings && rangeOf(buildings, cell), own = trees.filter(([, tree]) => tree.cell === cell);
  const mesh = (range || own.length) && buildDetails(buildings, { ...range ?? { count: 0 }, offset, trees: own });
  if (!mesh?.index?.length) return { result: null, transfer: [] };
  return { result: { ...mesh, sphere: sphere(mesh.position, 0.02) }, transfer: buffers(mesh) };
}

self.onmessage = async ({ data }) => {
  if (data.drop) { tiles.delete(data.drop); return; }
  if (!data.key) { self.postMessage({ id: data.id }); return; }
  try {
    const { result, transfer } = data.cell === undefined ? await tile(data) : details(data);
    self.postMessage({ id: data.id, result }, transfer);
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) });
  }
};
