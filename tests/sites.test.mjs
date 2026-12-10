// Тестове на sites.js върху истинските данни от web/data.
//   node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSites } from '../web/js/sites.js';
import { detailed } from '../web/js/buildings/registry.js';

const web = new URL('../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
const catalog = read('data/layers.json');
const atlas = read('data/city/manifest.json');
const sites = createSites(catalog);
const place = (key) => sites.place(key, atlas);
const model = (key) => { const m = place(key).model; return m && `${m.kind}:${m.key}`; };

test('записите на едно място водят към един контур', () => {
  assert.equal(place('muzei:24').ref, place('arhitektura:6').ref);
  assert.equal(place('galerii:5').ref, place('arhitektura:24').ref);
  assert.equal(place('marshruti:5').ref, place('t:2679').ref);
  assert.ok(place('muzei:24').footprint);
});

test('главният запис е първият в `sites`', () => {
  assert.equal(place('muzei:24').key, 'arhitektura:6');
  assert.equal(place('arhitektura:0').key, 't:2679');
  assert.deepEqual(place('pametnici:10').keys, ['pametnici:10', 'marshruti:39']);
  assert.equal(place('muzei:0').key, 'muzei:0'); // запис без място в `sites`
});

test('моделът идва от мястото', () => {
  assert.equal(model('arhitektura:0'), 'temple:t:2679'); // Баня баши
  assert.equal(model('muzei:2'), 'detailed:t:1311'); // Боянската църква
  assert.equal(model('koncertni_zali:5'), 'detailed:arhitektura:19'); // зала в НДК
  assert.equal(model('marshruti:36'), 'national-theatre:teatri:1');
});

test('подробният модел има резервен параметричен', () => {
  const opera = Object.keys(detailed).find((k) => place(k).model?.fallback?.kind === 'design');
  assert.ok(opera, 'поне една сграда има резервен модел');
});

test('всеки подробен модел се намира по собствения си ключ', () => {
  for (const key of Object.keys(detailed)) {
    const m = place(key).model;
    assert.equal(m?.kind === 'detailed' && m.key, key, key);
  }
});

test('подземните обекти нямат контур', () => {
  const p = place('arheologia:6');
  assert.equal(p.underground, true);
  assert.equal(p.ref, undefined);
  assert.equal(p.footprint, undefined);
});

test('маркерът от `sites` има предимство пред контура', () => {
  assert.deepEqual(place('muzei:24').marker, [23.3234, 42.69939]);
  assert.deepEqual(place('arhitektura:9').marker, place('arhitektura:9').footprint.at);
});

test('`sites`: всеки запис е само на едно място и съществува', () => {
  const seen = new Set();
  const layers = Object.fromEntries(catalog.groups.flatMap((g) => g.layers).map((l) => [l.id, l]));
  const ids = (l) => new Set(read(`data/layers/${l.file}`).features.map((f) => String(f.id)));
  const temples = new Set(read('data/hramove.json').features.map((t) => String(t.id)));
  const cache = new Map();
  for (const s of catalog.sites) {
    for (const key of s.features) {
      assert.ok(!seen.has(key), `${key} е в две места`);
      seen.add(key);
      const [layer, id] = key.split(':');
      if (layer === 't') { assert.ok(temples.has(id), `няма храм ${key}`); continue; }
      assert.ok(layers[layer], `няма слой ${layer}`);
      if (!cache.has(layer)) cache.set(layer, ids(layers[layer]));
      assert.ok(cache.get(layer).has(id), `няма запис ${key}`);
    }
  }
});
