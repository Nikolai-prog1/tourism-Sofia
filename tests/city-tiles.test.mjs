import test from 'node:test';
import assert from 'node:assert/strict';
import { addCityLayer } from '../web/js/city.js';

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
  addCityLayer({ on() {}, addLayer() {}, addSource() {} }, { directory: 'tiles', version: 'abc', tiles: ['15/1/1', '15/1/2', '15/1/3'] });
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
