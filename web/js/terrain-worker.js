import { createTerrainTiles } from './terrain-tiles.js';

const tiles = createTerrainTiles((size) => new OffscreenCanvas(size, size), { transfer: true, light: self.name === 'light' });
const pending = new Set();

self.onmessage = async ({ data: { id, method, args, cancel } }) => {
  if (cancel) {
    pending.delete(id);
    return;
  }
  pending.add(id);
  try {
    const result = await tiles[method](...args);
    if (pending.delete(id)) self.postMessage({ id, result }, method === 'tile' ? [result.data] : []);
    else if (method === 'tile') result.data.close();
  } catch (error) {
    if (pending.delete(id)) self.postMessage({ id, error: error.message });
  }
};
