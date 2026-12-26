import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { decodeRealtime } from '../web/js/gtfs-rt.js';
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
    return decodeRealtime(Uint8Array.from(field(2, field(4, [...field(1, field(1, [...new TextEncoder().encode('TM1-TM42-2')])), ...field(2, position)])))).vehicles[0];
  }
  assert.equal(decode(float(5, 37)).speed, 37);
  assert.equal(decode([]).trip, 'TM1-TM42-2');
  assert.deepEqual(decode([]).at, [23.25, 42.75]);
  assert.equal(decode([]).bearing, undefined);
  assert.equal(decode(float(3, 0)).bearing, 0);
  assert.equal(decode(float(3, 241.5)).bearing, 241.5);
  assert.equal(decode(float(3, -1)).bearing, undefined);
});

test('Видимите превозни средства следват мащаба и изчезват при изключен поток', () => {
  const scene = new Scene();
  let zoom = 17, calls = 0;
  scene.onBeforeRender = () => calls++;
  const draw = createVehicles({ getZoom: () => zoom }, scene, p => p, { heightAt: () => 550 });
  const vehicle = (mode, id) => ({ properties: { mode, bearing: 90, id }, geometry: { coordinates: [0, 0] } });
  draw(() => [vehicle('bus'), vehicle('tram'), vehicle('trolley'), vehicle('metro'), vehicle('bus', 'v:TB5003')]);
  scene.onBeforeRender();
  assert.equal(calls, 1);
  assert.equal(scene.children.length, 8);
  for (const kind of ['bus', 'trolley', 'electric', 'front', 'middle', 'rear', 'joint']) {
    const mesh = scene.getObjectByName('gtfs-' + kind);
    assert.equal(mesh.count, kind === 'joint' ? 2 : 1);
    assert.ok(mesh.visible && mesh.material.isMeshStandardMaterial);
    assert.equal(mesh.castShadow, false, 'иначе картата на сенките се рисува във всеки кадър');
  }
  // Сянката: кутията на автобуса и изместеният ѝ покрив, по посоката на слънцето (addLights).
  const shadows = scene.getObjectByName('gtfs-shadows');
  assert.ok(shadows.visible && shadows.count === 8);
  const at = shadows.geometry.attributes.position, bus = Array.from({ length: 6 }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)]);
  const range = (k) => Math.max(...bus.map((p) => p[k])) - Math.min(...bus.map((p) => p[k]));
  assert.ok(Math.abs(range(0) - (12 + 3.15 * 0.72 / 0.64)) < 0.01 && Math.abs(range(1) - (2.55 + 3.15 * 0.26 / 0.64)) < 0.01, `${bus}`);
  assert.ok(bus.every(([, , z]) => Math.abs(z - 550.05) < 0.01));
  zoom = 14;
  scene.onBeforeRender();
  assert.ok(scene.children.every(m => !m.visible));
  zoom = 17;
  scene.onBeforeRender();
  assert.equal(scene.getObjectByName('gtfs-front').count, 1);
  draw(null);
  assert.ok(scene.children.every(m => m.count === 0 && !m.visible));
});
