// Плочките на релефа (web/js/terrain-tiles.js): готовите при сайта и тези от Mapterhorn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { REGION } from '../web/js/terrain.js';
import { createTerrainTiles, DEM_MAX_ZOOM, DEM_TILE_SIZE, mercX, mercY, ours } from '../web/js/terrain-tiles.js';

const folder = new URL('../web/data/terrain/', import.meta.url);
const CITY = [12, 2313, 1510], VITOSHA = [12, 2312, 1513];

test('При сайта са точно плочките, които страницата търси там', () => {
  const [[west, south], [east, north]] = REGION, wanted = [];
  for (let z = 0; z <= DEM_MAX_ZOOM; z++) {
    for (let x = Math.floor(mercX(west) * 2 ** z); x <= mercX(east) * 2 ** z; x++) {
      for (let y = Math.floor(mercY(north) * 2 ** z); y <= mercY(south) * 2 ** z; y++) if (ours(z, x, y)) wanted.push(`${z}/${x}/${y}.webp`);
    }
  }
  const found = readdirSync(folder, { recursive: true }).map((name) => name.replaceAll('\\', '/')).filter((name) => name.endsWith('.webp'));
  assert.deepEqual(found.sort(), wanted.sort(), 'пусни python scripts/build_terrain.py');
  for (const name of found) {
    const file = readFileSync(new URL(name, folder)), sides = file.readUInt32LE(21);
    assert.equal(file.toString('latin1', 8, 16), 'WEBPVP8L', `${name}: само без загуби, иначе височините са грешни`);
    assert.deepEqual([(sides & 0x3fff) + 1, (sides >> 14 & 0x3fff) + 1], [DEM_TILE_SIZE, DEM_TILE_SIZE], name);
  }
});

/** Платно, на което всеки пиксел е на височина 550 м. */
function tiles(answer, options) {
  const asked = [];
  globalThis.ImageData = class { constructor(data) { this.data = data; } };
  globalThis.createImageBitmap = async () => ({ width: DEM_TILE_SIZE, height: DEM_TILE_SIZE, close() {} });
  globalThis.fetch = async (url) => { asked.push(String(url)); return answer(); };
  const ground = new Uint8ClampedArray(DEM_TILE_SIZE ** 2 * 4);
  for (let i = 0; i < ground.length; i += 4) ground.set([130, 38, 0, 255], i);
  const canvas = () => ({
    getContext() { return { putImageData: (image) => { this.image = image; }, clearRect() {}, drawImage() {}, getImageData: () => ({ data: ground }) }; },
    transferToImageBitmap() { return this.image; },
  });
  return { asked, ground, ...createTerrainTiles(canvas, options) };
}
const good = () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) });

test('Градът и хоризонтът идват от сайта, останалото от Mapterhorn, и нищо не се тегли два пъти', async () => {
  const { tile, groundAt, asked, ground } = tiles(good, { transfer: true });
  assert.equal((await tile(...CITY)).data, ground);
  await tile(...CITY);
  await tile(5, 18, 11);
  await tile(...VITOSHA);
  assert.equal(await groundAt([23.3297, 42.63]), 550 * 1.25);
  assert.deepEqual(asked.map((url) => url.replace(folder.href, '')), ['12/2313/1510.webp', '5/18/11.webp', 'https://tiles.mapterhorn.com/12/2312/1513.webp']);
  assert.ok(existsSync(new URL(asked[0])));
});

test('Без нишка MapLibre получава самия файл', async () => {
  const { tile } = tiles(good);
  assert.ok(await tile(...CITY) instanceof ArrayBuffer);
});

test('Липсваща плочка е грешка: MapLibre показва по-едрата, а retry.js я иска пак', async () => {
  const { tile, asked } = tiles(() => ({ ok: false, status: 404 }), { transfer: true });
  await assert.rejects(tile(...VITOSHA), /404/);
  await assert.rejects(tile(...VITOSHA), /404/);
  assert.equal(asked.length, 2, 'неуспехът не се помни');
});
