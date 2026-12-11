import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleTerrarium } from '../web/js/terrain.js';

test('Terrarium декодира дробни и отрицателни височини и интерполира по двете оси', () => {
  const pixels = [[[128, 0, 128], [128, 2, 0]], [[127, 255, 0], [128, 4, 0]]];
  const at = (x, y) => pixels[y]?.[x] ?? [128, 0, 0];
  assert.equal(sampleTerrarium(0, 0, at), 0.5);
  assert.equal(sampleTerrarium(0, 1, at), -1);
  assert.equal(sampleTerrarium(0.25, 0.75, at), 0.40625);
});
