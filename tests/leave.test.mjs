// Освобождаването на видеопаметта при напускане на страницата (web/js/leave.js).
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dropKeptMaps, releaseOnLeave } from '../web/js/leave.js';

const KINDS = ['VertexArray', 'Framebuffer', 'Buffer', 'Texture', 'Renderbuffer', 'Program'];
let page, canvas, gl, deleted, flushed, reloads;
const fire = (target, name, event = {}) => (target[name] ?? []).forEach((listener) => listener(event));
const listenTo = (target) => (name, listener) => { (target[name] ??= []).push(listener); };

beforeEach(() => {
  page = {}; canvas = {}; deleted = []; flushed = []; reloads = 0;
  gl = Object.create(Object.fromEntries(KINDS.flatMap((kind) => [
    [`create${kind}`, function () { assert.equal(this, gl); return { kind }; }],
    [`delete${kind}`, function (object) { assert.equal(this, gl); if (object) deleted.push(object); }],
  ])));
  gl.flush = () => flushed.push(deleted.length);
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
  assert.deepEqual(flushed, [KINDS.length], 'Firefox изпълнява изтриването чак при flush');
});

test('Запазената за „Назад“ страница остава цяла само в Chrome, а в Safari и Firefox при връщане се презарежда', () => {
  browser('Google Inc.');
  const texture = gl.createTexture();
  fire(page, 'pageshow', { persisted: false });
  fire(page, 'pagehide', { persisted: true });
  fire(page, 'pageshow', { persisted: true });
  assert.deepEqual([deleted, reloads], [[], 0]);
  for (const [i, vendor] of ['Apple Computer, Inc.', ''].entries()) {
    browser(vendor);
    fire(page, 'pagehide', { persisted: true });
    fire(page, 'pageshow', { persisted: true });
    assert.deepEqual([deleted, reloads], [[texture], i + 1]);
  }
});

test('Изчезналото със загубен контекст не се изтрива отново', () => {
  browser('Apple Computer, Inc.');
  gl.createTexture();
  fire(canvas, 'webglcontextlost');
  const texture = gl.createTexture();
  fire(page, 'pagehide', { persisted: false });
  assert.deepEqual(deleted, [texture]);
});

test('Новата карта праща съобщение, а самата тя слуша, за да може следващата да я изхвърли', () => {
  const channels = [], native = globalThis.BroadcastChannel;
  globalThis.BroadcastChannel = class {
    constructor(name) { this.name = name; channels.push(this); }
    postMessage(message) { this.sent = [this.onmessage instanceof Function, message]; }
  };
  try {
    dropKeptMaps();
    assert.deepEqual(channels.map(({ name, sent }) => [name, ...sent]), [['sofia-map', true, 'open']]);
    globalThis.BroadcastChannel = class { constructor() { throw new Error('SecurityError'); } };
    dropKeptMaps();
    delete globalThis.BroadcastChannel;
    dropKeptMaps();
  } finally {
    globalThis.BroadcastChannel = native;
  }
});

test('И двете карти се следят, преди да са създали нещо', () => {
  for (const name of ['main.js', 'overview.js']) {
    assert.match(readFileSync(new URL(`../web/js/${name}`, import.meta.url), 'utf8'), /new (?:window\.)?maplibregl\.Map\(\{[\s\S]*?\n\s*\}\);\s*releaseOnLeave\(/, name);
  }
});
