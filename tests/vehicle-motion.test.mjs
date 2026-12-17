import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeTracks, updateMotion, vehiclePosition } from '../web/js/vehicle-motion.js';
import { lineLabel } from '../web/js/vehicle-markers.js';
import { metres } from '../web/js/geom.js';

const point = (x, y) => [23.32 + x / 81800, 42.69 + y / 110574];
const route = 'TM1';
const v = (x, y, time) => ({ route, at: point(x, y), time });
const line = [point(0, 0), point(50, 0), point(50, 50)];
const feature = (coordinates, approximate = false) => ({
  properties: { route, approximate }, geometry: { type: 'MultiLineString', coordinates },
});
const tracks = routeTracks([{ features: [feature([line]), feature([[point(0, 5), point(50, 5)]], true)] }]).get(route);

test('Превозното средство минава през завоя, а не през квартала', () => {
  const first = updateMotion(v(20, 5, 1), tracks, null, 0);
  assert.ok(metres(first.to.at, point(20, 0)) < 0.01);
  const next = updateMotion(v(55, 30, 6), tracks, first, 1000);
  assert.equal(next.duration, 5000);
  const turn = vehiclePosition(next, 3500);
  assert.ok(metres(turn.at, point(50, 0)) < 0.1);
  assert.ok(Math.abs(turn.bearing - 45) < 1);
  assert.equal(vehiclePosition(next, 1500).bearing, 90);
  assert.equal(vehiclePosition(next, 6000).bearing, 0);
});

test('Повтарящ се или стар пакет не прекъсва движението, а новият тръгва от текущия кадър', () => {
  const first = updateMotion(v(0, 0, 1), tracks, null, 0);
  const next = updateMotion(v(40, 0, 6), tracks, first, 1000);
  assert.equal(updateMotion(v(40, 0, 6), tracks, next, 2000), next);
  assert.equal(updateMotion(v(10, 0, 5), tracks, next, 3000), next);
  const later = updateMotion(v(50, 20, 11), tracks, next, 4000);
  assert.deepEqual(vehiclePosition(later, 4000).at, vehiclePosition(next, 4000).at);
  assert.ok(metres(vehiclePosition(later, 4000).at, point(24, 0)) < 0.1);
});

test('Избор на близката посока, без трептене при престой или привличане отдалеч', () => {
  const paths = routeTracks([{ features: [feature([line, [point(50, 4), point(0, 4)]])] }]).get(route);
  const first = updateMotion({ ...v(30, 1, 1), bearing: 270 }, paths, null, 0);
  assert.equal(first.to.bearing, 270);
  assert.ok(metres(first.to.at, point(30, 4)) < 0.01);
  const stopped = updateMotion(v(31, 1, 6), paths, first, 5000);
  assert.equal(stopped.to, first.to);
  const away = updateMotion(v(100, 50, 11), paths, stopped, 10000);
  assert.deepEqual(away.to.at, point(100, 50));
});

test('При смяна на линия, голям скок и намалено движение позицията се показва веднага', () => {
  const first = updateMotion(v(0, 0, 1), tracks, null, 0);
  assert.equal(updateMotion({ ...v(10, 0, 6), route: 'A2' }, [], first, 10).duration, 0);
  assert.equal(updateMotion(v(500, 0, 6), tracks, first, 10).duration, 0);
  assert.equal(updateMotion(v(30, 0, 6), tracks, first, 10, true).duration, 0);
});

test('Еднаквите номера се различават по вида на транспорта', () => {
  assert.deepEqual(['bus', 'trolley', 'tram', 'metro'].map((m) => lineLabel(m, '1')), ['А 1', 'ТБ 1', 'ТМ 1', 'M1']);
  assert.equal(lineLabel('metro', 'М2'), 'M2');
});
