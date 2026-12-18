import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeLine, routeTracks, makeTrack, receive, displayed, toGeo, serverClock, DELAY } from '../web/js/vehicle-motion.js';
import { lineLabel } from '../web/js/vehicle-markers.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const line = makeTrack([[0, 0], [100, 0], [100, 100]].map(toGeo));
const tracks = id => id === 'A1' ? line : null;
const update = (state, x, y, t, trip = 'A-A1', now = t + 1) =>
  receive(state, { at: toGeo([x, y]), t, trip }, tracks, now);
const show = (state, t) => displayed(state, t + DELAY);

test('Линиите с курсове водят до декодируеми трасета от правилния вид в района на София', () => {
  const { routes, stops } = read('../web/data/transport/network.json');
  const found = new Set();
  for (const mode of ['tram', 'bus', 'trolley', 'metro']) {
    const file = read('../web/data/transport/' + mode + '.json');
    for (const group of [file.routes, file.approximate]) {
      for (const [route, paths] of Object.entries(group)) {
        assert.equal(routes[route].mode, mode);
        found.add(route);
        for (const path of paths) {
          const points = decodeLine(group === file.routes ? file.shapes[path] : path);
          assert.ok(points.length >= 2 && points.every(([x, y]) => x > 22 && x < 24 && y > 42 && y < 43), route);
        }
      }
    }
  }
  assert.deepEqual(found, new Set(stops.flatMap(stop => stop.lines)));
});

test('Запис от ЦГМ при 60 кадъра в секунда без спиране, връщане или обръщане', () => {
  const rows = read('support/vehicle-feed.json');
  const get = routeTracks([read('../web/data/transport/bus.json')]);
  let state, prior, i = 0;
  for (let frame = 0; frame < 35 * 60; frame++) {
    const now = rows[0].t + 2 + frame / 60;
    if (i < rows.length && rows[i].t + 1.5 <= now) state = receive(state, rows[i++], get, now);
    const pose = displayed(state, now);
    assert.ok(pose.track);
    if (prior) {
      assert.ok(pose.s > prior.s && pose.s - prior.s < 0.6);
      assert.ok(Math.abs((pose.bearing - prior.bearing + 540) % 360 - 180) < 90);
    }
    prior = pose;
  }
});

test('Завой по трасето, GPS шум назад и задържане след последния запис', () => {
  let state = update(null, 50, 2, 0);
  state = update(state, 100, 0, 5);
  state = update(state, 99, 50, 10);
  state = update(state, 99, 48, 15);
  assert.ok(Math.abs(show(state, 5).s - 100) < 0.01);
  assert.ok(Math.abs(show(state, 25).s - 150) < 0.01);
  assert.equal(update(state, 5, 0, 5), state);
  assert.equal(state.samples.at(-1).t, 15);
});

test('При закъснял пакет няма скок, смяната на курса изчаква показвания момент', () => {
  let state = update(null, 20, 0, 0);
  const old = show(state, 5);
  state = update(state, 70, 0, 10, 'A-A1', 5 + DELAY);
  assert.equal(show(state, 5).s, old.s);
  assert.ok(show(state, 6).s > old.s);
  state = update(state, 75, 4, 15, 'B-B1');
  assert.equal(show(state, 14).trip, 'A-A1');
  assert.ok(Math.abs(show(state, 17).at[1] - 4) < 0.01);
});

test('При голяма GPS поправка колата избледнява без движение през пресечките', () => {
  const first = update(null, 100, 90, 0);
  const next = update(first, 5, 0, 5);
  assert.ok(show(next, 5.3).s > 180);
  for (const t of [5.71, 5.75, 5.79]) assert.equal(show(next, t).opacity, 0);
  assert.ok(show(next, 6).s < 10);
  assert.ok(show(next, 7).s < 10);
});

test('Непознат курс следва GPS и пази последната посока при престой', () => {
  let state = update(null, 0, 20, 0, 'A-A2');
  state = update(state, 40, 20, 5, 'A-A2');
  const pose = show(state, 2.5);
  assert.ok(Math.abs(pose.at[0] - 20) < 0.01 && Math.abs(pose.at[1] - 20) < 0.01);
  assert.equal(pose.bearing, 90);
  assert.equal(show(state, 20).bearing, 90);
});

test('Часовникът изглажда малките промени и се сверява при голяма разлика', () => {
  const clock = serverClock();
  assert.equal(clock(1, 101), 101);
  assert.equal(clock(2, 102.5), 102.05);
  assert.equal(clock(3, 150), 150);
});

test('Еднаквите номера се различават по вида на транспорта', () => {
  assert.deepEqual(['bus', 'trolley', 'tram', 'metro'].map((m) => lineLabel(m, '1')), ['А 1', 'ТБ 1', 'ТМ 1', 'M1']);
  assert.equal(lineLabel('metro', 'М2'), 'M2');
});
