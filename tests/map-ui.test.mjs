import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { decodeRealtime } from '../web/js/gtfs-rt.js';
import { travelBearing } from '../web/js/transport.js';
import { viewHash, readView } from '../web/js/view-link.js';

register('./support/three-hooks.mjs', import.meta.url);
const { createVehicles } = await import('../web/js/vehicles.js');
const { Scene } = await import('three');

test('Връзката възстановява позицията на камерата и отхвърля невалидни координати', () => {
  const region = [[22, 42], [24, 43]];
  const hash = viewHash({ getCenter: () => ({ lng: 23.332, lat: 42.695 }),
    getZoom: () => 16.125, getPitch: () => 53, getBearing: () => -122 });
  assert.deepEqual(readView(hash, region), { center: [23.332, 42.695], zoom: 16.125, pitch: 53, bearing: -122 });
  for (const bad of ['#stage', '#view=23,42,12,0', '#view=23,42,12,,40', '#view=23,42,12,0,90',
    '#view=23,42,NaN,0,30', '#view=23,52,15,0,30']) assert.equal(readView(bad, region), undefined);
});

test('GTFS Realtime чете посоката в градуси, когато я има', () => {
  const field = (id, bytes) => [id * 8 + 2, bytes.length, ...bytes];
  const float = (id, value) => {
    const data = new DataView(new ArrayBuffer(4));
    data.setFloat32(0, value, true);
    return [id * 8 + 5, ...new Uint8Array(data.buffer)];
  };
  function decode(angle) {
    const position = [...float(1, 42.75), ...float(2, 23.25), ...angle];
    return decodeRealtime(Uint8Array.from(field(2, field(4, field(2, position))))).vehicles[0];
  }
  assert.deepEqual(decode([]).at, [23.25, 42.75]);
  assert.equal(decode([]).bearing, undefined);
  assert.equal(decode(float(3, 0)).bearing, 0);
  assert.equal(decode(float(3, 241.5)).bearing, 241.5);
  assert.equal(decode(float(3, -1)).bearing, undefined);
});

test('Без GPS азимут посоката следва движението, но не и шума при престой', () => {
  const prior = { properties: { route: '5', bearing: 41 }, geometry: { coordinates: [23.32, 42.69] } };
  const next = { route: '5', at: [23.321, 42.69] };
  assert.equal(travelBearing(next, prior), 90);
  assert.equal(travelBearing({ ...next, bearing: 75 }, prior), 75);
  assert.equal(travelBearing({ ...next, at: [23.32, 42.69001] }, prior), 41);
  assert.equal(travelBearing({ ...next, at: [23.4, 42.69] }, prior), 41);
});

test('Видимите превозни средства следват мащаба и изчезват при изключен поток', () => {
  const scene = new Scene();
  let zoom = 17, move;
  const map = { getZoom: () => zoom, getBounds: () => ({ contains: ([x]) => x > 0 }),
    on: (event, fn) => { if (event === 'moveend') move = fn; } };
  const draw = createVehicles(map, scene, (p) => p, { heightAt: () => 550 });
  const vehicle = (mode, x) => ({ properties: { mode, bearing: 90 }, geometry: { coordinates: [x, 1] } });
  draw([vehicle('bus', 2), vehicle('bus', -1), vehicle('tram', 4), vehicle('trolley', 6), vehicle('metro', 3)]);
  assert.equal(scene.children.length, 3);
  assert.ok(scene.children.every((m) => m.count === 1 && m.visible));
  zoom = 14;
  move();
  assert.ok(scene.children.every((m) => !m.visible));
  zoom = 17;
  move();
  assert.equal(scene.getObjectByName('gtfs-tram').count, 1);
  draw([]);
  assert.ok(scene.children.every((m) => m.count === 0 && !m.visible));
});
