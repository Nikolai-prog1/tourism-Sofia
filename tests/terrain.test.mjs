import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mercX, mercY, sampleTerrarium, smoothUrbanTile } from '../web/js/terrain-smooth.js';

test('Terrarium декодира дробни и отрицателни височини и интерполира по двете оси', () => {
  const pixels = [[[128, 0, 128], [128, 2, 0]], [[127, 255, 0], [128, 4, 0]]];
  const at = (x, y) => pixels[y]?.[x] ?? [128, 0, 0];
  assert.equal(sampleTerrarium(0, 0, at), 0.5);
  assert.equal(sampleTerrarium(0, 1, at), -1);
  assert.equal(sampleTerrarium(0.25, 0.75, at), 0.40625);
});

test('изглаждането премахва тесен покрив и до ръба на плочката', () => {
  const size = 8, z = 12;
  const tileX = Math.floor(mercX(23.35) * 2 ** z), tileY = Math.floor(mercY(42.6965) * 2 ** z);
  const neighbours = Array.from({ length: 9 }, () => {
    const tile = new Uint8ClampedArray(size * size * 4);
    for (let at = 0; at < tile.length; at += 4) tile.set([130, 128, 0, 255], at);
    return tile;
  });
  const roof = (3 * size + 7) * 4;
  neighbours[4].set([133, 0, 0, 255], roof);
  const pixels = smoothUrbanTile(neighbours, z, tileX, tileY, size);
  const at = (data) => (x, y) => {
    const offset = (y * size + x) * 4;
    return data.subarray(offset, offset + 4);
  };
  const ground = sampleTerrarium(1, 1, at(pixels));
  const peak = sampleTerrarium(7, 3, at(pixels));
  assert.ok(ground > 567 && ground < 568);
  assert.ok(peak >= ground && peak - ground <= 2);
  assert.equal(sampleTerrarium(7, 3, at(neighbours[4])), 1280);
  assert.deepEqual(smoothUrbanTile(neighbours, z, tileX - 20, tileY, size), neighbours[4]);
});
