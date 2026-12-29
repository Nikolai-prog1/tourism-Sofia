// Освобождаването на видеопаметта при напускане на страницата (web/js/leave.js).
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { releaseOnLeave } from '../web/js/leave.js';

const KINDS = ['VertexArray', 'Framebuffer', 'Buffer', 'Texture', 'Renderbuffer', 'Program'];
let page, canvas, gl, deleted, reloads;
const fire = (target, name, event = {}) => (target[name] ?? []).forEach((listener) => listener(event));
const listenTo = (target) => (name, listener) => { (target[name] ??= []).push(listener); };

beforeEach(() => {
  page = {}; canvas = {}; deleted = []; reloads = 0;
  gl = Object.create(Object.fromEntries(KINDS.flatMap((kind) => [
    [`create${kind}`, function () { assert.equal(this, gl); return { kind }; }],
    [`delete${kind}`, function (object) { assert.equal(this, gl); if (object) deleted.push(object); }],
  ])));
  globalThis.addEventListener = listenTo(page);
  globalThis.location = { reload: () => { reloads++; } };
  releaseOnLeave({ getCanvas: () => ({ getContext: () => gl, addEventListener: listenTo(canvas) }) });
});
const browser = (vendor) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vendor } });

test('При напускане се изтрива всичко, което още не е изтрито', () => {
  browser('Google Inc.');
  const made = KINDS.map((kind) => gl[`create${kind}`]()), buffer = made[2];
  gl.deleteBuffer(buffer);
  gl.deleteBuffer(null);
  assert.deepEqual(deleted, [buffer]);
  fire(page, 'pagehide', { persisted: false });
  assert.deepEqual(deleted, [buffer, ...made.filter((object) => object !== buffer)]);
});

test('Запазената за „Назад“ страница се освобождава само в Safari и при връщане се презарежда', () => {
  browser('Google Inc.');
  const texture = gl.createTexture();
  fire(page, 'pageshow', { persisted: false });
  fire(page, 'pagehide', { persisted: true });
  fire(page, 'pageshow', { persisted: true });
  assert.deepEqual([deleted, reloads], [[], 0]);
  browser('Apple Computer, Inc.');
  fire(page, 'pagehide', { persisted: true });
  fire(page, 'pageshow', { persisted: true });
  assert.deepEqual([deleted, reloads], [[texture], 1]);
});

test('Изчезналото със загубен контекст не се изтрива отново', () => {
  browser('Apple Computer, Inc.');
  gl.createTexture();
  fire(canvas, 'webglcontextlost');
  const texture = gl.createTexture();
  fire(page, 'pagehide', { persisted: false });
  assert.deepEqual(deleted, [texture]);
});

test('И двете карти се следят, преди да са създали нещо', () => {
  for (const name of ['main.js', 'overview.js']) {
    assert.match(readFileSync(new URL(`../web/js/${name}`, import.meta.url), 'utf8'), /new (?:window\.)?maplibregl\.Map\(\{[\s\S]*?\n\s*\}\);\s*releaseOnLeave\(/, name);
  }
});
