// Прекъсваща връзка: пропадналото се иска пак (web/js/retry.js).
import { beforeEach, afterEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askAgain, fetchAgain } from '../web/js/retry.js';

const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');
const settle = () => new Promise(setImmediate);
const original = { fetch: globalThis.fetch, window: globalThis.window, document: globalThis.document };
let page;
beforeEach(() => {
  page = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { window: page, document: page });
  mock.timers.enable({ apis: ['setTimeout'] });
  mock.method(console, 'error', () => {});
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Object.assign(globalThis, original); });

/** fetch, което отговаря подред с дадените: Error или код на отговора. */
function answers(...list) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    const next = list.shift();
    if (next instanceof Error) throw next;
    return { ok: next < 400, status: next };
  };
  return asked;
}

test('Връзка, прекъснала за миг, не се усеща', async () => {
  const asked = answers(new TypeError('Failed to fetch'), 503, 200);
  const waiting = fetchAgain('data/start.json');
  for (const ms of [700, 2500]) { await settle(); mock.timers.tick(ms); }
  assert.equal((await waiting).status, 200);
  assert.equal(asked.length, 3);
});

test('Без връзка грешката идва след третия опит, а липсващ файл и отказана заявка не се чакат', async () => {
  const asked = answers(...Array.from({ length: 3 }, () => new TypeError('Failed to fetch')), 404, new Error('отказана'));
  const waiting = assert.rejects(fetchAgain('a'), /Failed to fetch/);
  for (const ms of [700, 2500]) { await settle(); mock.timers.tick(ms); }
  await waiting;
  assert.equal((await fetchAgain('b')).status, 404);
  await assert.rejects(fetchAgain('c', { signal: AbortSignal.abort() }), /отказана/);
  assert.deepEqual(asked, ['a', 'a', 'a', 'b', 'c']);
});

test('вградената библиотека праща грешките така, както ги чете askAgain', () => {
  assert.match(library.slice(0, 400), /v5\.24\.1\b/, 'новата версия на MapLibre трябва да се сравни с web/js/retry.js');
  assert.match(library, /isSourceLoaded:r\.loaded\(\),source:r\.serialize\(\),sourceId:e/);
  assert.match(library, /404!==i\.status\?this\._source\.fire\(new t\.l\(t\.d\(i\),\{tile:e\}\)\)/);
  assert.match(library, /refreshTiles\(e,i\)\{[^}]*tileManagers\[e\]/);
  assert.match(library, /"errored"==i\.state\)&&e\.some/, 'refreshTiles иска пак и пропадналите плочки');
  assert.match(library, /setUrl\(e\)\{return this\.setSourceProperty/);
  assert.match(library, /setSprite\(e,t=\{\}\)/);
});

function fakeMap() {
  const calls = [];
  let listener;
  const source = (id, type) => [id, { type, url: `https://${id}`, setUrl: (url) => calls.push(['описание', id, url]) }];
  const sources = Object.fromEntries([source('streets', 'vector'), source('relief', 'raster-dem'), source('points', 'geojson')]);
  const map = {
    style: {}, calls,
    on(name, handler) { assert.equal(name, 'error'); listener = handler; },
    getSource: (id) => sources[id],
    getSprite: () => [{ id: 'default', url: 'https://icons' }],
    setSprite: (url) => calls.push(['знаци', url]),
    refreshTiles: (id, tiles) => calls.push(['плочки', id, tiles.map(({ z, x, y }) => `${z}/${x}/${y}`).join(' ')]),
    fail: (sourceId, at, error = new Error('няма връзка')) => listener({
      error, sourceId, source: sources[sourceId], tile: at && { tileID: { canonical: { z: at[0], x: at[1], y: at[2] } } },
    }),
  };
  askAgain(map);
  return map;
}

test('Описанието на подложката, плочките и знаците се искат пак наведнъж', () => {
  const map = fakeMap();
  map.fail('streets');
  map.fail('relief', [12, 1, 2]);
  map.fail('relief', [12, 1, 3]);
  map.fail(undefined, null, Object.assign(new Error('HTTP 500'), { sprite: true }));
  map.fail('points', [0, 0, 0]);
  map.fail(undefined, null, new Error('сбъркан слой'));
  mock.timers.tick(999);
  assert.deepEqual(map.calls, []);
  mock.timers.tick(1);
  assert.deepEqual(map.calls, [
    ['знаци', 'https://icons'], ['описание', 'streets', 'https://streets'], ['плочки', 'relief', '12/1/2 12/1/3']]);
  mock.timers.tick(600000);
  assert.equal(map.calls.length, 3, 'щом няма нова грешка, не се пита');
  assert.equal(console.error.mock.callCount(), 6, 'грешките остават в конзолата');
});

test('Докато сайтът не отговаря, се пита все по-рядко', () => {
  const map = fakeMap();
  const waits = [];
  for (let i = 0; i < 7; i++) {
    const { length } = map.calls;
    map.fail('streets', [14, i, 0]);
    let waited = 0;
    for (; map.calls.length === length; waited += 500) mock.timers.tick(500);
    waits.push(waited / 1000);
  }
  assert.deepEqual(waits, [1, 3, 8, 20, 60, 60, 60]);
  map.fail('streets', [14, 9, 0]);
  page.dispatchEvent(new Event('online'));
  assert.deepEqual(map.calls.at(-1), ['плочки', 'streets', '14/9/0'], 'щом връзката се върне, не се чака');
  map.fail('streets', [14, 10, 0]);
  mock.timers.tick(3000);
  assert.deepEqual(map.calls.at(-1), ['плочки', 'streets', '14/10/0'], 'и броенето е отначало');
});

test('След връщане от друго приложение не се чака, а докато картата не е на екрана, не се пита', () => {
  const map = fakeMap();
  map.fail('streets', [14, 1, 1]);
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(map.calls.length, 0);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(map.calls.length, 1);
  page.dispatchEvent(new Event('online'));
  assert.equal(map.calls.length, 1);
});

test('При загубен графичен контекст MapLibre сама зарежда всичко', () => {
  const map = fakeMap();
  map.fail('streets');
  map.style = null;
  mock.timers.tick(1000);
  assert.deepEqual(map.calls, []);
});
