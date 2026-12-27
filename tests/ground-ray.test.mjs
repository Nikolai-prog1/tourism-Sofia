// Точката от земята под пиксел (web/js/ground-ray.js): първото място, където лъчът стига релефа.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstGround, surfaceOf } from '../web/js/ground-ray.js';
import { Matrix4, PerspectiveCamera, Vector3 } from '../web/vendor/three/three.module.js';

// Светът е 1 000 000 пиксела, по пиксел на метър. Плочките са 10 × 10 км, а сцената е около (500 000, 500 000).
const worldSize = 1e6, metre = 1, view = { worldSize, metre };
const SIZE = 0.01, screen = { width: 1200, height: 800 };
const at = [500500, 500500];

/** Камера на distance м от target, наклонена на pitch градуса от отвеса, с поглед на север (намаляващо y). */
function camera(target, pitch, distance) {
  const tilt = pitch * Math.PI / 180, eye = new Vector3(target[0], target[1] + distance * Math.sin(tilt), target[2] + distance * Math.cos(tilt));
  const lens = new PerspectiveCamera(37, screen.width / screen.height, 5, 60000);
  const look = new Matrix4().lookAt(eye, new Vector3(...target), new Vector3(0, 0, 1)).setPosition(eye);
  const pixels = new Matrix4().makeScale(screen.width / 2, -screen.height / 2, 1).setPosition(screen.width / 2, screen.height / 2, 0);
  return { eye, matrix: pixels.multiply(lens.projectionMatrix).multiply(look.invert()).elements };
}
function pixelOf(matrix, x, y, z) {
  const p = new Vector3(x, y, z).applyMatrix4(new Matrix4().fromArray(matrix));
  return { x: p.x, y: p.y };
}
/** Плочки 3 × 3 около центъра с кота height(x, y) между low и high метра. */
function land(height, low, high, skip = () => false) {
  const tiles = [];
  for (let i = 49; i <= 51; i++) for (let j = 49; j <= 51; j++) {
    if (skip(i, j)) continue;
    const x = i * SIZE, y = j * SIZE;
    const inside = (u, v) => height((x + u * SIZE) * worldSize, (y + v * SIZE) * worldSize);
    tiles.push({ x, y, size: SIZE, height: inside, low, high });
  }
  return surfaceOf(tiles);
}
const near = (found, [x, y, z], error = 0.05) => {
  assert.ok(found, 'лъчът не стигна земята');
  const [fx, fy, fz] = [found[0] * worldSize, found[1] * worldSize, found[2]];
  assert.ok(Math.hypot(fx - x, fy - y, fz - z) < error, `${[fx, fy, fz].map((n) => n.toFixed(2))} вместо ${[x, y, z]}`);
};

test('на равно лъчът намира точката, чийто пиксел е', () => {
  const surface = land(() => 550, 550, 550);
  for (const pitch of [0, 45, 60, 80]) {
    const { matrix } = camera([...at, 550], pitch, 900);
    for (const [dx, dy] of [[0, 0], [130, -90], [-200, 140]]) {
      const point = [at[0] + dx, at[1] + dy, 550];
      near(firstGround(matrix, pixelOf(matrix, ...point), surface, view), point);
    }
  }
});

test('по хълмове точката е на земята и на същия пиксел', () => {
  const hills = (x, y) => 550 + 40 * Math.sin(x / 210) + 30 * Math.cos(y / 170);
  const surface = land(hills, 480, 620), { matrix } = camera([...at, hills(...at)], 60, 1200);
  for (let x = 60; x < screen.width; x += 190) for (let y = 160; y < screen.height; y += 110) {
    const found = firstGround(matrix, { x, y }, surface, view);
    assert.ok(found, `${x},${y}`);
    const [wx, wy, z] = [found[0] * worldSize, found[1] * worldSize, found[2]];
    assert.ok(Math.abs(z - hills(wx, wy)) < 0.05, `кота ${z} вместо ${hills(wx, wy)}`);
    const back = pixelOf(matrix, wx, wy, z);
    assert.ok(Math.hypot(back.x - x, back.y - y) < 0.01);
  }
});

test('билото закрива долината зад него', () => {
  // Рид на 700 м пред центъра, висок 300 м и дебел около 60 м.
  const ridge = (x, y) => 550 + 300 * Math.exp(-(((y - at[1] - 700) / 40) ** 2));
  const surface = land(ridge, 550, 850), { matrix, eye } = camera([...at, 550], 75, 2500);
  const found = firstGround(matrix, pixelOf(matrix, ...at, 550), surface, view);
  const y = found[1] * worldSize;
  assert.ok(y > at[1] + 650 && y < eye.y, `спря на ${y - at[1]} м, а ридът е на 700`);
});

test('в небето и извън заредените плочки няма точка', () => {
  const { matrix } = camera([...at, 550], 80, 900);
  assert.equal(firstGround(matrix, { x: 600, y: 5 }, land(() => 550, 550, 550), view), null);
  assert.equal(firstGround(matrix, { x: 600, y: 400 }, surfaceOf([]), view), null);
  // Без средната плочка лъчът през центъра минава под нейното ниво и не намира нищо.
  assert.equal(firstGround(matrix, { x: 600, y: 400 }, land(() => 550, 550, 550, (i, j) => i === 50 && j === 50), view), null);
});

test('подробната плочка покрива само своя дял до по-едрите', () => {
  const tile = (x, y, size, z) => ({ x, y, size, low: z, high: z, height: () => z });
  const { heightAt, low, high } = surfaceOf([tile(0.5, 0.5, 0.25, 10), tile(0.75, 0.5, 0.125, 20), tile(0.75, 0.625, 0.125, 30)]);
  assert.deepEqual([low, high], [10, 30]);
  assert.deepEqual([[0.6, 0.6], [0.8, 0.6], [0.8, 0.7], [0.9, 0.6]].map(([x, y]) => heightAt(x, y)), [10, 20, 30, null]);
});
