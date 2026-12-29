// Плочките на релефа, когато Mapterhorn не отговаря (web/js/terrain-tiles.js): градът пак има земя.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainTiles } from '../web/js/terrain-tiles.js';

const CITY = [12, 2313, 1510], VITOSHA = [12, 2312, 1513];
globalThis.ImageData = class { constructor(data) { this.data = data; } };
globalThis.createImageBitmap = async (source) => ({ source, close() {} });
const canvas = () => ({
  getContext() { return { putImageData: (image) => { this.image = image; }, clearRect() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(512 * 512 * 4).fill(130) }) }; },
  transferToImageBitmap() { return this.image; },
});
const height = ({ data: { data } }, i = 0) => data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
let asked;
beforeEach(() => { asked = 0; });

test('Без Mapterhorn земята е равна на котата на центъра и не се пита за всяка плочка', async () => {
  globalThis.fetch = async () => { asked++; throw new TypeError('Failed to fetch'); };
  const tiles = createTerrainTiles(canvas, { transfer: true });
  const city = await tiles.tile(...CITY);
  assert.equal(city.data.data.length, 512 * 512 * 4);
  assert.ok(Math.abs(height(city) - 550) < 1 && Math.abs(height(city, 4 * 100000) - 550) < 1);
  const before = asked;
  assert.ok(Math.abs(height(await tiles.tile(...VITOSHA)) - 550) < 1);
  assert.equal(asked, before, 'след първия отказ не се чака пак');
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('Градът не чака закъсняла плочка, а тя продължава да идва и не се тегли отначало', async (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pass = async (ms) => { await settle(); now += ms; t.mock.timers.tick(ms); await settle(); };
  const arrive = [];
  globalThis.fetch = (url, { signal }) => new Promise((resolve, reject) => {
    asked++;
    signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
    arrive.push(() => resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  });
  const tiles = createTerrainTiles(canvas, { transfer: true });
  const first = tiles.tile(...CITY);
  await pass(8000);
  const flat = await first, requests = asked;
  assert.ok(Math.abs(height(flat) - 550) < 1);
  assert.equal(flat.cacheControl, 'max-age=10');
  const second = tiles.tile(...CITY);
  await pass(1000);
  assert.equal((await second).cacheControl, 'max-age=10', 'след първата закъсняла се чака само секунда');
  assert.equal(asked, requests, 'същите заявки, без нови');
  for (const done of arrive) done();
  await pass(0);
  const real = await tiles.tile(...CITY);
  assert.equal(real.cacheControl, 'max-age=86400');
  assert.ok(Math.abs(height(real) - 550) > 1);
  assert.equal(asked, requests);
});

test('Увиснала заявка се отказва след две минути и сайтът не се пита често', async (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pass = async (ms) => { await settle(); now += ms; t.mock.timers.tick(ms); await settle(); };
  globalThis.fetch = (url, { signal }) => new Promise((resolve, reject) => { asked++; signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))); });
  const tiles = createTerrainTiles(canvas, { transfer: true });
  const first = tiles.tile(...VITOSHA);
  await pass(8000);
  assert.ok(Math.abs(height(await first) - 550) < 1);
  await pass(112000);
  assert.equal((await tiles.tile(...VITOSHA)).cacheControl, 'max-age=60');
  assert.equal(asked, 1);
});

test('Ако само една плочка липсва, извън града остава грешка, а в града земята е равна', async () => {
  globalThis.fetch = async (url) => {
    asked++;
    return url.includes('/2312/1513') || url.includes('/2313/1510') ? { ok: false, status: 503 } : { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  const tiles = createTerrainTiles(canvas, { transfer: true });
  await tiles.tile(12, 2300, 1500);
  await assert.rejects(tiles.tile(...VITOSHA), /503/);
  const city = await tiles.tile(...CITY);
  assert.ok(city.data.data.length === 512 * 512 * 4);
});

test('Равната земя е временна: MapLibre я иска пак все по-рядко и получава истинската', async (t) => {
  let now = 1000, up = false;
  t.mock.method(performance, 'now', () => now);
  globalThis.fetch = async () => {
    asked++;
    if (!up) throw new TypeError('Failed to fetch');
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  const tiles = createTerrainTiles(canvas, { transfer: true }), pauses = [];
  for (let i = 0; i < 6; i++) {
    const { cacheControl } = await tiles.tile(...CITY);
    pauses.push(Number(cacheControl.replace('max-age=', '')));
    now += 1000 * pauses.at(-1);
  }
  assert.deepEqual(pauses, [4, 8, 16, 32, 60, 60]);
  up = true;
  const real = await tiles.tile(...CITY);
  assert.ok(Math.abs(height(real) - 550) > 1, 'равната земя не е запомнена');
  assert.equal(real.cacheControl, 'max-age=86400');
  const before = asked;
  await tiles.tile(...CITY);
  assert.equal(asked, before, 'истинската се помни');
});
