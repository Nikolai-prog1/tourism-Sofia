import { beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

mock.timers.enable({ apis: ['setTimeout'] });
const region = [[22.6, 42.02], [23.85, 42.98]];
const listeners = {};
const kept = new Map();
globalThis.sessionStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
globalThis.location = { href: 'https://sofia.test/#stage' };
globalThis.addEventListener = (type, run) => { listeners[type] = run; };
globalThis.document = { visibilityState: 'visible', addEventListener: globalThis.addEventListener };
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
const { forgetVisit, keepVisit, lastVisit, noteStop } = await import('../web/js/visit.js');

const VIEW = '#view=23.270500,42.657000,16.400,40.0,55.0';
const state = { view: VIEW, padding: { top: 85, right: 30, bottom: 30, left: 380 }, layers: ['scans-3d:::'], arrived: true };
const saved = () => JSON.parse(kept.get('sofia-visit'));
beforeEach(() => { kept.clear(); location.href = 'https://sofia.test/#stage'; });

test('Камерата, отстъпите и слоевете се връщат на същия адрес', () => {
  keepVisit(() => state)();
  listeners.pagehide();
  assert.deepEqual(lastVisit(region), { view: { center: [23.2705, 42.657], zoom: 16.4, bearing: 40, pitch: 55 },
    padding: state.padding, layers: state.layers, arrived: true, crashes: 0 });
  location.href = 'https://sofia.test/#hram-2276';
  assert.equal(lastVisit(region), null, 'друг адрес се отваря отначало');
});

test('Началната страница и смяната на езика', () => {
  const keep = keepVisit(() => state);
  keep({ url: 'https://sofia.test/en.html' + VIEW });
  listeners.pagehide();
  assert.equal(lastVisit(region), null);
  location.href = 'https://sofia.test/en.html' + VIEW;
  assert.equal(lastVisit(region).crashes, 0);
  forgetVisit();
  assert.equal(lastVisit(region), null);
});

test('Недовършен полет към обект се помни като недовършен', () => {
  keepVisit(() => state)({ arrived: false });
  assert.equal(lastVisit(region).arrived, false);
});

test('Спиране на екрана се брои, скрит раздел не; след третото поред картата е отначало', () => {
  const visit = (end) => { const found = lastVisit(region); keepVisit(() => state)(); end?.(); return found; };
  visit(() => { document.visibilityState = 'hidden'; listeners.visibilitychange(); document.visibilityState = 'visible'; });
  assert.equal(visit().crashes, 0, 'разделът е бил скрит, когато е спрян');
  assert.equal(visit().crashes, 1);
  assert.equal(visit().crashes, 2);
  assert.equal(visit(() => listeners.pagehide()), null);
  assert.equal(lastVisit(region).crashes, 0, 'редовен край започва броенето отначало');
});

test('Спирането на екрана включва пестеливия режим, а редовният край не', () => {
  keepVisit(() => state)();
  listeners.pagehide();
  noteStop();
  assert.equal(kept.has('sofia-saving'), false);
  keepVisit(() => state)();
  noteStop();
  assert.ok(Date.now() - kept.get('sofia-saving') < 1000);
  const phone = readFileSync(new URL('../web/js/phone.js', import.meta.url), 'utf8');
  assert.match(phone, /SAVING_KEY = 'sofia-saving'/, 'phone.js чете същия ключ');
});

test('След минута спокойна работа броенето започва отначало', () => {
  keepVisit(() => state)();
  lastVisit(region);
  keepVisit(() => state)();
  assert.equal(saved().crashes, 1);
  mock.timers.tick(60000);
  assert.equal(saved().crashes, 0);
});

test('Повреден запис и забранено съхранение не спират картата', () => {
  for (const record of ['{', 'null', '{"url":"https://sofia.test/#stage"}', JSON.stringify({ url: location.href, layers: [], view: '#view=1,2,3,4,5' })]) {
    kept.set('sofia-visit', record);
    assert.equal(lastVisit(region), null, record);
  }
  const store = globalThis.sessionStorage;
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    assert.equal(lastVisit(region), null);
    keepVisit(() => state)();
    forgetVisit();
  } finally {
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: store });
  }
});
