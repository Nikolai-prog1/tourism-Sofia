import test from 'node:test';
import assert from 'node:assert/strict';
import { addCityLayer, chooseCityLook, cityLookChosen, cityMinzoom, showCityLayer } from '../web/js/city.js';

const atlas = { directory: 'tiles', version: 'abc', tiles: ['15/1/1', '15/1/2', '15/1/3'], minzoom: 14 };

/** Слоевете и източниците, които city.js добавя, с видимостта им. */
function fakeMap() {
  const layers = new Map(), sources = new Map();
  return {
    layers, sources, on() {},
    addSource: (id, source) => sources.set(id, source),
    addLayer: (layer) => layers.set(layer.id, layer),
    getLayer: (id) => layers.get(id),
    getLayoutProperty: (id, name) => layers.get(id).layout?.[name] ?? 'visible',
    setLayoutProperty(id, name, value) { (layers.get(id).layout ??= {})[name] = value; },
  };
}

test('КАИС използва отново плочка след прехвърляне към worker и повтаря неуспешна заявка', async t => {
  let load, requests = 0;
  globalThis.window = { maplibregl: { addProtocol: (_, fn) => { load = fn; } } };
  globalThis.document = { baseURI: 'http://localhost/' };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.match(String(url), /\/data\/city\/tiles\/15\/1\/\d\.pbf\?v=abc$/);
    requests++;
    if (requests === 1) return new Response(null, { status: 503 });
    if (requests > 2) return new Response(new Uint8Array(600000));
    return new Response(new Uint8Array([5, 6, 7]));
  });
  addCityLayer(fakeMap(), atlas);
  const tile = (y = 1) => load({ url: 'kais-tile://buildings/15/1/' + y }, new AbortController());
  await assert.rejects(tile(), /503/);
  const { data } = await tile();
  structuredClone(data, { transfer: [data] });
  assert.deepEqual(new Uint8Array((await tile()).data), new Uint8Array([5, 6, 7]));
  assert.equal(requests, 2);
  await tile(2);
  await tile(3);
  await tile(3);
  assert.equal(requests, 4);
  await tile(2); // двете големи плочки заедно надвишават лимита
  assert.equal(requests, 5);
});

test('във всеки вид на града се вижда източникът, а сивите сгради само в своя', (t) => {
  globalThis.window = { maplibregl: { addProtocol() {} } };
  globalThis.document = { baseURI: 'http://localhost/' };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const map = fakeMap();
  assert.equal(cityMinzoom(map), undefined, 'преди слоят да е добавен');
  addCityLayer(map, atlas);
  const visible = () => [...map.layers.values()].filter(({ id, source }) => source && map.getLayoutProperty(id, 'visibility') !== 'none');
  for (const look of ['grey', 'look']) {
    showCityLayer(map, look);
    const [layer, ...others] = visible();
    assert.equal(others.length, 0, look);
    assert.match(map.sources.get(layer.source).attribution, /КАИС/);
    assert.equal(layer.id === 'context', look === 'grey');
    assert.equal(cityMinzoom(map), 14);
  }
  showCityLayer(map, null);
  assert.deepEqual(visible(), []);
  assert.equal(cityMinzoom(map), undefined);
});

test('градският изглед е включен по начало и изборът се помни', (t) => {
  const saved = new Map(), before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const use = (value) => Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
  t.after(() => { if (before) Object.defineProperty(globalThis, 'localStorage', before); else delete globalThis.localStorage; });
  use({ getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value), removeItem: (key) => saved.delete(key) });
  assert.equal(cityLookChosen(), true);
  chooseCityLook(false);
  assert.equal(cityLookChosen(), false);
  chooseCityLook(true);
  assert.equal(cityLookChosen(), true);
  use({ getItem() { throw new Error('забранено'); }, setItem() { throw new Error('забранено'); } });
  chooseCityLook(false);
  assert.equal(cityLookChosen(), true, 'без хранилище картата пак тръгва');
});
