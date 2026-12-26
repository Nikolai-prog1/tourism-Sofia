// Градският изглед: покривите, контурите, плочките и построената от тях геометрия (web/js/city/).
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildBase, buildDetails, plan } from '../web/js/city/build.js';
import { decode, encode, FORMAT, KINDS, OPEN, PARTY, STREET, TEMPLES, treeLook, UNITS } from '../web/js/city/format.js';
import { insideRing } from '../web/js/city/inside.js';
import { grow, outline } from '../web/js/city/outline.js';
import { KIND, STEP } from '../web/js/city/pen.js';
import { area, skeleton } from '../web/js/city/skeleton.js';
import { wallOf } from '../web/js/city/temple.js';

const data = new URL('../web/data/city/', import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
const models = json('models.json');
const keys = Object.entries(models.tiles).flatMap(([x, rows]) => rows.map((y) => `${models.zoom}/${x}/${y}`)).sort();
const bytesOf = (key) => readFileSync(new URL(`${models.directory}/${key}.bin`, data));
const read = (key, size) => { const b = bytesOf(key); return decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), size); };
const SIZE = 40075016.686 * Math.cos(42.69 * Math.PI / 180) / 2 ** models.zoom; // метри в страната на плочката
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} вместо ${b}`);

const box = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
const covered = ({ faces, tops }, speeds) => faces.reduce((sum, face, i) => sum + (speeds[i] && face.length ? area(face) : 0), 0)
  + tops.reduce((sum, top) => sum + area(top), 0);

test('скатовете покриват точно контура: четири ската, фронтони и Г-образна сграда', () => {
  const hip = skeleton(box(20, 10), [1, 1, 1, 1]);
  near(hip.height, 5);
  assert.deepEqual(hip.faces.map((face) => face.length), [4, 3, 4, 3]);
  near(covered(hip, [1, 1, 1, 1]), 200);

  const gable = skeleton(box(20, 10), [1, 0, 1, 0]);
  near(gable.height, 5);
  near(covered(gable, [1, 0, 1, 0]), 200);

  const bend = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]], all = bend.map(() => 1);
  const roof = skeleton(bend, all);
  near(roof.height, 4);
  near(covered(roof, all), area(bend), 0.01);
});

test('широкият покрив свършва с площадка на зададената височина', () => {
  const { height, tops, faces } = skeleton(box(40, 30), [1, 1, 1, 1], 6);
  near(height, 6);
  near(area(tops[0]), 28 * 18);
  near(faces.reduce((sum, face) => sum + area(face), 0) + area(tops[0]), 1200);
});

test('неверният контур не дава покрив, вместо да изстреля възел извън сградата', () => {
  assert.equal(skeleton([[0, 0], [1, 0]], [1, 1]), null);
  assert.equal(skeleton([[0, 0], [10, 0], [10, 0], [0, 10]], [1, 1, 1, 1]), null);
  assert.equal(skeleton([...box(10, 10)].reverse(), [1, 1, 1, 1]), null);
  // Почти успоредни съседни стени: общият им ъгъл е на десетки метри.
  assert.equal(grow([[0, 0], [10, 0], [20, 0.5], [20, 10], [0, 10]], [0.5, 0, 0.5, 0.5, 0.5])?.some(([x]) => x > 25) ?? false, false);
});

test('дребните чупки се изглаждат, а площта и калканът остават', () => {
  const rough = [[0, 0], [9, 0], [9, -0.4], [12, -0.4], [12, 0], [20, 0], [20, 10], [0, 10]];
  const clean = outline(rough, rough.map((_, i) => i === 5));
  assert.equal(clean.ring.length, 4);
  near(area(clean.ring), area(rough), 0.06 * area(rough));
  assert.equal(clean.party.filter(Boolean).length, 1);
  const wall = clean.ring[clean.party.indexOf(true)];
  near(wall[0], 20, 0.5);
});

test('плочката се чете, както е записана', () => {
  const ring = [[100, 200], [900, 200], [900, 800], [100, 800], [100, 500]];
  const building = { ring, walls: [STREET, OPEN, PARTY, OPEN, STREET], blind: [0, 0, 7.5, 0, 0], h: 12.4, floors: 4, kind: 'urban', seed: 54321, model: 36 };
  const trees = [[10, 4000, treeLook(8.8, 2, 3)], [4095, 0, treeLook(99, 1, 0)]];
  const { buildings: [out], trees: grown } = decode(encode([building], trees).buffer, UNITS);
  assert.deepEqual(out.ring.map(([x, y]) => [x + UNITS / 2, y + UNITS / 2]), ring);
  for (const name of ['walls', 'blind', 'h', 'floors', 'kind', 'seed', 'model']) assert.deepEqual(out[name], building[name], name);
  assert.equal(out.cell, 0);
  assert.deepEqual(grown.map(({ kind, hue, cell }) => [kind, hue, cell]), [[2, 3, 10], [1, 0, 5]]);
  near(grown[0].height, 8.8);
  near(grown[1].height, 16);
  assert.throws(() => decode(Uint8Array.of(FORMAT + 1).buffer, 1), /формат/);
});

test('плочките на диска са тези от models.json; иначе пусни node scripts/build_city_models.mjs', () => {
  const digest = createHash('sha256');
  for (const key of keys) digest.update(key).update(bytesOf(key));
  assert.equal(models.directory, `models-${digest.digest('hex').slice(0, 12)}`);
  assert.equal(models.format, FORMAT);
});

// Няколко плочки от целия град и цялата геометрия, която излиза от тях.
const sample = [...keys.filter((_, i) => i % 60 === 7), '15/18507/12084'].filter((key) => keys.includes(key)).map((key) => ({ key, ...read(key, SIZE) }));

test('геометрията стои при сградите си: без изстреляни върхове и без празни триъгълници', () => {
  let reach = -Infinity;
  for (const { key, buildings, trees } of sample) {
    const planted = trees.map((tree, i) => [buildings.length + i, tree]);
    for (const [name, make] of [['основа', buildBase], ['детайли', buildDetails]]) {
      const mesh = make(buildings, { trees: planted });
      const count = mesh.position.length / 4;
      assert.ok(mesh.core <= mesh.index.length && mesh.index.length % 3 === 0, `${key} ${name}`);
      assert.ok(mesh.index.every((i) => i < count), `${key} ${name}: индекс извън върховете`);
      for (let i = 0; i < count; i++) {
        const [x, y, z, id] = mesh.position.subarray(4 * i, 4 * i + 4);
        const b = buildings[id], tree = trees[id - buildings.length];
        assert.ok(b || tree, `${key} ${name}: няма сграда ${id}`);
        const [cx, cy] = b ? b.ring[0] : [tree.x, tree.y];
        const far = b ? Math.max(...b.ring.map(([px, py]) => Math.hypot(px - cx, py - cy))) + 4 : 0.6 * tree.height + 2;
        reach = Math.max(reach, Math.hypot(x * STEP - cx, y * STEP - cy) - far);
        const top = b ? b.h + (TEMPLES.includes(b.kind) ? 28 : 16) : 1.3 * tree.height;
        assert.ok(z * STEP > -9.1 && z * STEP < top, `${key} ${name}: ${z * STEP} м при сграда ${b?.h} м`);
      }
    }
  }
  assert.ok(reach < 0, `връх на ${reach.toFixed(1)} м извън допустимото около сградата си`);
});

test('сградите не са еднакви: покриви, цветове и етажи се различават в един квартал', () => {
  const { buildings } = sample.at(-1);
  const plans = buildings.filter((b) => b.kind !== 'annex').map((b) => plan(b, 500));
  assert.ok(new Set(plans.map(({ d }) => d.wall.join())).size > 12);
  assert.ok(new Set(plans.map(({ d }) => d.roof?.join())).size > 5);
  const pitched = plans.filter(({ roof }) => roof).length / plans.length;
  assert.ok(pitched > 0.3 && pitched < 0.95, `скатни са ${Math.round(100 * pitched)} %`);
  assert.deepEqual(plans.map(({ d }) => d.wall), buildings.filter((b) => b.kind !== 'annex').map((b) => plan(b, 500).d.wall), 'изгледът зависи само от сградата');
  for (const b of buildings) assert.ok(KINDS.includes(b.kind));
});

test('храмът е с купол над покрива, а не едноетажна кутия', () => {
  const { buildings: listed } = JSON.parse(readFileSync(new URL('../scripts/temples.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(listed).length > 150 && Object.values(listed).every((kind) => TEMPLES.includes(kind)));
  const centre = read('15/18506/12078', SIZE).buildings.filter((b) => TEMPLES.includes(b.kind));
  assert.ok(centre.length > 8 && centre.every((b) => b.floors === 1 && b.h > 3.5), 'храмовете в центъра са в плочката');

  const cross = [[0, 5], [8, 5], [8, 0], [16, 0], [16, 5], [30, 5], [30, 14], [16, 14], [16, 19], [8, 19], [8, 14], [0, 14]];
  // Един от храмовете е долепен до съсед: куполът пак е в средата, а не при калкана.
  for (const kind of TEMPLES) for (const ring of [box(3, 2.6), box(13, 8), cross, box(38, 34)]) for (const seed of [1, 700, 40000]) {
    const walls = ring.map((_, i) => (i === 1 && seed === 700 ? PARTY : OPEN));
    const b = { ring, walls, blind: walls.map((wall) => (wall === PARTY ? 9 : 0)), h: wallOf(ring), floors: 1, kind, seed, model: 0 };
    const { roof } = plan(b, 500), mesh = buildBase([b]), name = `${kind} ${Math.round(area(ring))} м²`;
    assert.ok(roof, `${name}: без покрив`);
    let top = 0;
    for (let i = 0; i < mesh.position.length; i += 4) {
      const [x, y, z] = [0, 1, 2].map((k) => mesh.position[i + k] * STEP);
      if (z > roof.top + 0.1) assert.ok(insideRing(x, y, grow(ring, ring.map(() => 1))), `${name}: купол извън сградата`);
      top = Math.max(top, z);
    }
    assert.ok(top > roof.top + 2 && top < 45, `${name}: ${top.toFixed(1)} м`);
    assert.ok(mesh.index.length / 3 < 1100, `${name}: ${mesh.index.length / 3} триъгълника`);
  }
});

/** Върховете с този материал: [x, y, z] в метри, цвят и uv. */
function painted(mesh, kind) {
  const out = [];
  for (let i = 0; i < mesh.position.length / 4; i++) {
    if (mesh.extra[4 * i] !== kind) continue;
    out.push({ x: mesh.position[4 * i] * STEP, y: mesh.position[4 * i + 1] * STEP, z: mesh.position[4 * i + 2] * STEP,
      color: [...mesh.color.subarray(4 * i, 4 * i + 3)], u: mesh.uv[2 * i] / 128, v: mesh.uv[2 * i + 1] / 128, size: [...mesh.extra.subarray(4 * i + 2, 4 * i + 4)] });
  }
  return out;
}
const tall = (seed, blind, kind = 'block') => ({ ring: box(16, 12), walls: [STREET, PARTY, OPEN, OPEN], blind: [0, blind, 0, 0], h: 24, floors: 8, kind, seed, model: 0 });

test('стенопис има само върху част от големите голи калкани и е над покрива на съседа', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => 1 + 977 * i);
  const walls = seeds.map((seed) => painted(buildBase([tall(seed, 9)]), KIND.mural));
  const share = walls.filter((wall) => wall.length).length / seeds.length;
  assert.ok(share > 0.2 && share < 0.6, `със стенопис са ${Math.round(100 * share)} %`);
  for (const wall of walls) for (const { x, z, u, v, size } of wall) {
    near(x, 16, 0.02);
    assert.ok(z > 9 && u >= 0 && u <= 1 && v >= 0 && v <= 1);
    assert.deepEqual(size, [120, Math.round(10 * (Math.max(...wall.map((p) => p.z)) - Math.min(...wall.map((p) => p.z))))]);
  }
  assert.ok(seeds.every((seed) => !painted(buildBase([tall(seed, 20)]), KIND.mural).length), 'ниският калкан остава чист');
});

test('знамето е бяло, зелено и червено, отгоре надолу, и е над покрива', () => {
  const flags = Array.from({ length: 40 }, (_, i) => tall(3 + 811 * i, 0, 'civic')).map((b) => painted(buildDetails([b]), KIND.flag)).filter((flag) => flag.length);
  assert.ok(flags.length > 3 && flags.length < 30, `${flags.length} знамена`);
  for (const flag of flags) {
    const rows = [...new Set(flag.map(({ color }) => color.join()))].map((color) => ({ color: color.split(',').map(Number), z: Math.max(...flag.filter((p) => p.color.join() === color).map((p) => p.z)) }));
    const [white, green, red] = rows.sort((a, b) => b.z - a.z).map(({ color }) => color);
    assert.ok(Math.min(...white) > 230 && green[1] > green[0] && green[1] > green[2] && red[0] > 2 * red[1]);
    assert.ok(flag.every(({ z }) => z > 24));
  }
});

test('дърветата не растат в сградите', () => {
  for (const { key, buildings, trees } of sample) {
    const boxes = buildings.map(({ ring }) => [Math.min(...ring.map(([x]) => x)), Math.max(...ring.map(([x]) => x)), Math.min(...ring.map(([, y]) => y)), Math.max(...ring.map(([, y]) => y)), ring]);
    const inside = trees.filter(({ x, y }) => boxes.some(([w, e, s, n, ring]) => x > w && x < e && y > s && y < n && insideRing(x, y, ring)));
    assert.equal(inside.length, 0, `${key}: ${inside.length} от ${trees.length}`);
  }
});

test('на мястото на подробен модел няма обикновена сграда без неговия номер', () => {
  const { footprints } = json('manifest.json');
  const n = 2 ** models.zoom, tiles = new Map(), foreign = [];
  const tile = (x, y) => {
    const key = `${models.zoom}/${x}/${y}`;
    if (!tiles.has(key)) tiles.set(key, models.tiles[x]?.includes(y) ? read(key, 1).buildings : []);
    return tiles.get(key);
  };
  for (const [id, { at, partPoints = [] }] of Object.entries(footprints)) for (const [lon, lat] of [at, ...partPoints]) {
    const tx = (lon + 180) / 360 * n, ty = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      const x = Math.floor(tx) + dx, y = Math.floor(ty) + dy;
      for (const b of tile(x, y)) if (b.model !== Number(id) && insideRing(tx - x - 0.5, y + 0.5 - ty, b.ring)) foreign.push(id);
    }
  }
  assert.deepEqual(foreign, []);
});

test('плочките на OpenFreeMap и КАИС се четат: свойства, пръстени и линии', async () => {
  const { decodeTile, featureRings, properties } = await import('../scripts/mvt.mjs');
  const atlas = json('manifest.json'), key = atlas.tiles.find((name) => name.startsWith('15/'));
  const [layer] = decodeTile(readFileSync(new URL(`${atlas.directory}/${key}.pbf`, data)));
  assert.equal(layer.name, 'buildings');
  assert.ok(layer.features.length > 0);
  for (const feature of layer.features) {
    assert.ok(properties(layer, feature).h > 0);
    for (const ring of featureRings(feature.geometry)) assert.ok(ring.length >= 3 && ring.flat().every(Number.isInteger));
  }
});
