import { createTerrainTiles } from './terrain-tiles.js?v=9d1bca7c';

const tiles = createTerrainTiles((size) => new OffscreenCanvas(size, size), { transfer: true, phone: self.name === 'phone' });
const pending = new Set();

self.onmessage = async ({ data: { id, method, args, cancel } }) => {
  if (cancel) {
    pending.delete(id);
    return;
  }
  pending.add(id);
  try {
    const result = await tiles[method](...args);
    if (pending.delete(id)) self.postMessage({ id, result }, method === 'tile' ? [result] : []);
    else if (method === 'tile') result.close();
  } catch (error) {
    if (pending.delete(id)) self.postMessage({ id, error: error.message });
  }
};
