// Тестове на търсенето на линии (transport.js): номера на латиница и кирилица, ред и спирки.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { lineKey, lineTitle, matchLines } = await import('../web/js/transport.js');
const { routes, stops } = JSON.parse(readFileSync(new URL('../web/data/transport/network.json', import.meta.url), 'utf8'));

test('номерата на латиница и кирилица са едно и също', () => {
  assert.equal(lineKey('12TM'), lineKey('12ТМ'));
  assert.equal(lineKey('m2'), lineKey('М2'));
  assert.equal(lineKey(' 9 a '), lineKey('9А'));
});

test('без заявка: всички линии на включените видове, по номер', () => {
  const trams = matchLines(routes, '', ['tram']);
  assert.equal(trams.length, Object.values(routes).filter((r) => r.mode === 'tram').length);
  assert.ok(trams.every((r) => r.mode === 'tram'));
  assert.deepEqual(trams.slice(0, 3).map((r) => r.name), ['1', '3', '3A']);
  assert.deepEqual(matchLines(routes, '', []), []);
});

test('със заявка: от всички видове, точният номер е пръв', () => {
  const hits = matchLines(routes, '1', []);
  const exact = hits.filter((r) => r.rank === 0);
  assert.ok(new Set(exact.map((r) => r.mode)).size >= 2, 'линия 1 има и трамвай, и тролей');
  assert.ok(exact.every((r) => r.name === '1' || r.name === 'M1'));
  assert.ok(hits.indexOf(exact.at(-1)) < hits.findIndex((r) => r.rank === 1));
});

test('метрото се намира и само с цифрата', () => {
  assert.deepEqual(matchLines(routes, '2', []).filter((r) => r.mode === 'metro').map((r) => r.name), ['M2']);
  assert.equal(matchLines(routes, 'м4', [])[0].name, 'M4');
});

test('по спирка: линиите с такава крайна спирка, после минаващите оттам', () => {
  const hits = matchLines(routes, 'летище', [], stops);
  assert.ok(hits.some((r) => r.name === '84' && r.rank === 2));
  assert.ok(hits.some((r) => r.mode === 'metro'), 'M4 минава през спирка „Летище София“');
  assert.deepEqual(hits.map((r) => r.rank), [...hits.map((r) => r.rank)].sort());
});

test('заглавието на линия: крайните спирки без повторение', () => {
  const r = Object.values(routes).find((x) => x.longName === 'ЦЕНТРАЛНА ГАРА - ГАРА СОФИЯ СЕВЕР - ЦЕНТРАЛНА ГАРА');
  assert.equal(lineTitle(r), 'Централна Гара – Гара София Север');
});
