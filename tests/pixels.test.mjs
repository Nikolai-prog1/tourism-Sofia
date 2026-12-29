// Четенето на картина като числа, когато браузърът подменя прочетеното от платно (web/js/pixels.js).
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { hidesPixels, pixelReader } from '../web/js/pixels.js';

let format;
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.createImageBitmap = async ({ data, width, height }) => ({ data, width, height, close() {} });
beforeEach(() => {
  format = 'RGBA';
  globalThis.VideoFrame = class {
    constructor(bitmap) { this.bitmap = bitmap; this.format = format; }
    async copyTo(to) {
      to.set(this.bitmap.data);
      if (!format.startsWith('BGR')) return;
      for (let i = 0; i < to.length; i += 4) { [to[i], to[i + 2]] = [to[i + 2], to[i]]; to[i + 3] = 0; }
    }
    close() {}
  };
});

/** Платно, което връща нарисуваното, след като alter го смени. */
const canvas = (alter = () => {}) => () => ({ getContext() {
  let drawn;
  return { clearRect() {}, drawImage: (bitmap) => { drawn = bitmap.data; }, putImageData: (image) => { drawn = image.data; },
    getImageData() { const data = Uint8ClampedArray.from(drawn); alter(data); return { data }; } };
} });
const tile = { data: Uint8ClampedArray.from([130, 38, 7, 255, 132, 255, 9, 255]), width: 2, height: 1, close() {} };
const oneBit = (data) => { data[0] ^= 1; }; // 256 м в релефа
const random = (data) => { for (let i = 0; i < data.length; i++) data[i] = (i * 7919 >> 3) % 256; };

test('Обикновеното платно се чете направо', async () => {
  globalThis.VideoFrame = class { constructor() { throw new Error('не трябва'); } };
  assert.deepEqual(await pixelReader(canvas(), 512)(tile), tile.data);
});

test('При сменен бит числата идват през VideoFrame, в какъвто ред и да са цветовете', async () => {
  for (format of ['RGBA', 'BGRX']) assert.deepEqual(await pixelReader(canvas(oneBit), 512)(tile), tile.data, format);
});

test('Без точен начин остава платното', async () => {
  delete globalThis.VideoFrame;
  assert.deepEqual((await pixelReader(canvas(oneBit), 512)(tile))[0], 131);
});

test('Скрити са пикселите само когато прочетеното няма общо с нарисуваното', () => {
  assert.equal(hidesPixels(canvas()), false);
  assert.equal(hidesPixels(canvas(oneBit)), false);
  assert.equal(hidesPixels(canvas(random)), true);
  assert.equal(hidesPixels(canvas((data) => data.fill(255))), true);
});
