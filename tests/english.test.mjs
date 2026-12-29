// Английската версия: всичко, което се вижда, има превод, а en.html съвпада с index.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { english } from '../scripts/build_en.mjs';
import words from '../web/js/en.js';
import { fill, localize, transliterate } from '../web/js/i18n.js';

const web = new URL('../web/', import.meta.url);
const read = (path) => readFileSync(new URL(path, web), 'utf8');
const json = (path) => JSON.parse(read(path));
const CYRILLIC = /[А-Яа-я]/;

test('en.html е обновен и няма непреведени текстове', () => {
  const { page, missing } = english(read('index.html'), words);
  assert.deepEqual(missing, [], 'добави ги в web/js/en.js');
  assert.equal(read('en.html').replaceAll('\r\n', '\n'), page.replaceAll('\r\n', '\n'), 'пусни node scripts/build_en.mjs');
});

test('Всеки текст в tr(…) има превод', () => {
  const missing = [];
  for (const file of readdirSync(new URL('js/', web)).filter((name) => name.endsWith('.js') && name !== 'i18n.js')) {
    for (const [, raw] of read(`js/${file}`).matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) {
      const text = raw.replaceAll('\\n', '\n');
      if (CYRILLIC.test(text) && !Object.hasOwn(words, text)) missing.push(`${file}: ${text}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('Кодът не сравнява показания текст: преводачът в браузъра го сменя', () => {
  const found = readdirSync(new URL('js/', web), { recursive: true }).filter((name) => name.endsWith('.js'))
    .filter((name) => /\b(?:textContent|innerText)\s*[!=]==|[!=]==\s*[\w$.]*\.(?:textContent|innerText)\b/.test(read(`js/${name.replaceAll('\\', '/')}`)));
  assert.deepEqual(found, []);
});

test('Показваните данни са преведени', () => {
  // Тези полета не се показват.
  const hidden = new Set(['file', 'building', 'about', 'source', 'fit']);
  const missing = new Set();
  function check(value, key) {
    if (hidden.has(key)) return;
    if (typeof value === 'string') { if (CYRILLIC.test(value)) missing.add(value); }
    else if (value && typeof value === 'object') for (const [name, child] of Object.entries(value)) check(child, name);
  }
  const catalog = json('data/layers.json');
  const layers = catalog.groups.flatMap((g) => g.layers.map((l) => `data/layers/${l.file}`));
  // В search.json има и слоеве, които не са в каталога (маршрутите); те не се показват.
  const ids = new Set(catalog.groups.flatMap((g) => g.layers.map((l) => l.id)));
  const search = json('data/search.json');
  for (const id of Object.keys(search.layers)) if (!ids.has(id)) delete search.layers[id];
  const start = json('data/start.json');
  delete start.atlas;
  const temples = readdirSync(new URL('data/temples/', web)).map((name) => `data/temples/${name}`);
  for (const data of [catalog, start, search, ...[...layers, ...temples, 'data/scans.json',
    'data/hramove_wiki.json', 'data/place_photos.json'].map(json)]) check(localize(data, words));
  assert.deepEqual([...missing], []);
});

test('Преводите пазят местата за числата и не съдържат кирилица', () => {
  for (const [bg, en] of Object.entries(words)) {
    assert.ok(en && !CYRILLIC.test(en), bg);
    // Векът е „XII“ на български и „12th“ на английски.
    const slots = (text) => [...text.replace('{nth}', '{n}').matchAll(/\{\w+\}/g)].map(String).sort();
    assert.deepEqual(slots(en), slots(bg), bg);
  }
  assert.equal(fill('{n} of {stops}', { n: 2, stops: 9 }), '2 of 9');
});

test('Имената на спирките са на латиница по обтекаемата система', () => {
  assert.equal(transliterate('Метростанция Сердика'), 'Metro station Serdika');
  assert.equal(transliterate('Ж.К. Младост-4'), 'zh.k. Mladost-4');
  assert.equal(transliterate('Щъркел'), 'Shtarkel');
  assert.equal(transliterate('НДК'), 'NDK');
  assert.equal(transliterate('ЦЕНТРАЛНА ГАРА - ЖУРНАЛИСТ'), 'Central Railway Station - ZHURNALIST');
  assert.equal(transliterate('12ТМ'), '12TM');
  for (const stop of json('data/transport/network.json').stops) assert.ok(!CYRILLIC.test(transliterate(stop.name)), stop.name);
});
