// Нишка, която строи обикновените сгради: взима плочка, разчита я и връща готови масиви за GPU.
//
//   { id, key, url, size, offset, sparse } → { id, result }   плочката: четири четвърти и данни за сградите;
//                                              sparse оставя всяко второ дърво (телефон)
//   { id, key, cell }                → { id, result }   детайлите на един от 16-те квадрата
//   { drop: key }                    плочката вече не трябва
//   { id }                           → { id }   нишката е тръгнала
//
// При грешка отговорът е { id, error }.
import { buildBase, buildDetails } from './build.js';
import { decode } from './format.js';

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

const buffers = (mesh) => [mesh.position, mesh.normal, mesh.color, mesh.uv, mesh.extra, mesh.index].map((a) => a.buffer);

async function tile({ key, url, size, offset, sparse }) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Плочка ${key}: HTTP ${response.status}`);
  const { buildings, trees: all } = decode(await response.arrayBuffer(), size);
  // Дърветата са след сградите: номерът им продължава техните.
  const trees = all.filter((_, i) => !sparse || i % 2 === 0).map((tree, i) => [buildings.length + i, tree]);
  tiles.set(key, { buildings, trees, offset });
  const n = buildings.length + trees.length, count = buildings.length;
  const starts = new Uint32Array(count + 1), middles = new Float32Array(2 * n), heights = new Float32Array(count);
  const models = [], shown = new Float32Array(n), rings = [];
  buildings.forEach(({ ring, h, model, kind }, i) => {
    let x = 0, y = 0;
    for (const p of ring) { x += p[0]; y += p[1]; rings.push(p[0], p[1]); }
    starts[i + 1] = rings.length;
    middles[2 * i] = x / ring.length;
    middles[2 * i + 1] = y / ring.length;
    heights[i] = h;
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
    return mesh?.index.length ? { ...mesh, sphere: sphere(mesh.position, 0.02) } : null;
  });
  const result = { starts, middles, heights, shown, models, rings: Float32Array.from(rings), cells };
  return { result, transfer: [starts, middles, heights, shown, result.rings].map((a) => a.buffer).concat(cells.flatMap((c) => (c ? buffers(c) : []))) };
}

function details({ key, cell }) {
  const { buildings, trees = [], offset } = tiles.get(key) ?? {};
  const range = buildings && rangeOf(buildings, cell), own = trees.filter(([, tree]) => tree.cell === cell);
  const mesh = (range || own.length) && buildDetails(buildings, { ...range ?? { count: 0 }, offset, trees: own });
  if (!mesh?.index.length) return { result: null, transfer: [] };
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
