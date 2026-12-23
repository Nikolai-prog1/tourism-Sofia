import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pollRealtime } from '../web/js/transport.js';

// Време 1000 в заглавката на GTFS-RT без достъпен HTTP Date.
const packet = () => new Response(Uint8Array.of(10, 3, 24, 232, 7));
const flush = () => new Promise(resolve => setImmediate(resolve));

test('живите позиции се опресняват през 4 секунди и спират при застинал пакет или скрит раздел', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let elapsed = 0;
  t.mock.method(performance, 'now', () => elapsed);
  t.mock.method(Date, 'now', () => 1000000 + elapsed);
  const fetch = t.mock.method(globalThis, 'fetch', async () => packet());
  globalThis.document = new EventTarget();
  const results = [];
  const stop = pollRealtime('vehicle-positions', data => results.push(data?.time ?? null));
  t.after(() => { stop(); delete globalThis.document; });
  async function advance(ms) {
    elapsed += ms;
    t.mock.timers.tick(ms);
    await flush();
  }
  await advance(0);
  assert.deepEqual(results, [1000]);
  await advance(3999);
  assert.equal(fetch.mock.callCount(), 1);
  await advance(1);
  assert.equal(fetch.mock.callCount(), 2);
  await advance(86000);
  assert.equal(results.at(-1), null);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await advance(220000);
  assert.equal(fetch.mock.callCount(), 3);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await flush();
  assert.equal(fetch.mock.callCount(), 4);
  assert.equal(results.at(-1), null);
});
