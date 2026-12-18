// Тестове на градския изглед: city-look.js и свойствата в плочките (scripts/build_city_look.mjs).
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BAY, ROOF, STOREYS, TONES, baysOf, drawFacade, imageSpec, roofLayer, showCityLook, wallPattern,
} from '../web/js/city-look.js';
import { areaOf, decodeTile, encodeTile, featureRings, lookTile, properties, toneOf } from '../scripts/build_city_look.mjs';

const city = new URL('../web/data/city/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', city), 'utf8'));
const tile = (key) => readFileSync(new URL(`${manifest.directory}/${key}.pbf`, city));
const KINDS = ['urban', 'civic', 'house', 'block', 'panel', 'office', 'industrial', 'annex'];

test('плочките имат вид и тон на сградите; иначе пусни scripts/build_city_look.mjs', () => {
  let total = 0, styled = 0;
  for (const key of manifest.tiles.filter((_, i) => i % 40 === 0)) {
    for (const layer of decodeTile(tile(key))) {
      for (const feature of layer.features) {
        const { kind, tone, area } = properties(layer, feature);
        total++;
        if (kind === undefined) continue;
        styled++;
        assert.ok(KINDS.includes(kind), kind);
        assert.ok(Number.isInteger(tone) && tone >= 0 && tone < TONES, String(tone));
        assert.ok(Number.isInteger(area) && area % 10 === 0, String(area));
      }
    }
  }
  assert.ok(total > 1000);
  assert.ok(styled / total > 0.95, `с вид са ${styled} от ${total}`);
});

test('повторното записване не сменя плочката, геометрията и височините', () => {
  const key = manifest.tiles.find((k) => k.startsWith('15/'));
  const before = tile(key);
  const find = () => ({ kind: 'house', tone: 3, area: 120 });
  const once = lookTile(before, key.split('/').map(Number), find).buffer;
  assert.ok(lookTile(once, key.split('/').map(Number), find).buffer.equals(once));
  const [a] = decodeTile(before), [b] = decodeTile(once);
  assert.equal(a.features.length, b.features.length);
  a.features.forEach((f, i) => {
    assert.deepEqual(featureRings(b.features[i].geometry), featureRings(f.geometry));
    assert.equal(properties(b, b.features[i]).h, properties(a, f).h);
    assert.equal(properties(b, b.features[i]).kind, 'house');
  });
  assert.ok(decodeTile(encodeTile(decodeTile(once)))[0].features.length === b.features.length);
});

test('площта на контура е в квадратни метри, без двора', () => {
  // Квадрат 100 × 100 м с двор 20 × 20 м край НДК.
  const [lon, lat] = [23.319, 42.685];
  const dx = 100 / (111320 * Math.cos(lat * Math.PI / 180)), dy = 100 / 110540;
  const square = (s, o = 0) => [lon + o * dx, lat + o * dy, lon + (o + s) * dx, lat + o * dy,
    lon + (o + s) * dx, lat + (o + s) * dy, lon + o * dx, lat + (o + s) * dy];
  assert.ok(Math.abs(areaOf([square(1)]) - 10000) < 1);
  assert.ok(Math.abs(areaOf([square(1), square(0.2, 0.4)]) - 9600) < 1);
});

test('частите на една сграда са в един тон', () => {
  assert.equal(toneOf('68134.100.5.1#1'), toneOf('68134.100.5.1#2'));
  assert.equal(toneOf('68134.100.5.1'), toneOf('68134.100.5.1#3'));
  const tones = new Set(Array.from({ length: 200 }, (_, i) => toneOf(`68134.100.${i}.1`)));
  assert.equal(tones.size, TONES);
});

test('прозорците са с еднакъв размер при всяко приближаване и не подскачат между нивата', () => {
  const step = wallPattern();
  assert.equal(step[0], 'step');
  const names = [step[2], ...step.slice(3).filter((_, i) => i % 2 === 1)];
  assert.equal(names.length, 9);
  const powerOfTwo = (n) => Number.isInteger(Math.log2(n));
  names.forEach((expression, i) => {
    const tz = 14 + i;
    assert.equal(Number(JSON.stringify(expression).match(/":(\d+)"/)[1]), tz);
    for (const kind of [...KINDS, 'other']) {
      const spec = imageSpec(`city:${kind}:2:${tz}`);
      // Степени на двойката: иначе MapLibre отмества шарката на всяко ниво.
      assert.ok(powerOfTwo(spec.width) && powerOfTwo(spec.height), `${kind} ${tz}: ${spec.width}×${spec.height}`);
      if (tz > 20) {
        assert.equal(spec.scale, 0, 'отблизо стената е едноцветна');
        continue;
      }
      // На ниво 16 една ос е 4 точки, а 5 етажа са 16 точки; на всяко следващо ниво е двойно.
      assert.equal(spec.width, 4 * baysOf(kind).length * 2 ** (tz - 16), `${kind} ${tz}`);
      assert.equal(spec.height, 16 * 2 ** (tz - 16), `${kind} ${tz}`);
      assert.ok(spec.width * spec.height * 4 <= 128 * 1024, 'по-голяма картинка само пълни видеопаметта');
    }
  });
  // 4 точки на ниво 16 са една ос по дължината на стената на ширината на София.
  const metresPerPixel = 40075016.7 * Math.cos(42.69 * Math.PI / 180) / (512 * 2 ** 16);
  assert.ok(Math.abs(4 * metresPerPixel - BAY) < 0.01, String(4 * metresPerPixel));
  assert.equal(imageSpec('atm'), null);
  assert.equal(imageSpec('city:unknown:7:17').kind, 'other');
  assert.equal(imageSpec('city:unknown:7:17').tone, 7 % TONES);
});

test('прозорците не пресичат ръба на квадрата, затова шарката се снажда без шев', () => {
  for (const kind of [...KINDS, 'other']) {
    const width = BAY * baysOf(kind).length;
    for (let tone = 0; tone < TONES; tone++) {
      const rects = [];
      drawFacade((x, y, w, h, color) => rects.push({ x, y, w, h, color }), kind, tone);
      assert.deepEqual(rects[0], { x: 0, y: 0, w: width, h: STOREYS, color: rects[0].color });
      for (const r of rects) {
        assert.ok(r.w > 0 && r.h > 0, kind);
        assert.ok(r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.w <= width + 1e-9 && r.y + r.h <= STOREYS + 1e-9,
          `${kind}: ${JSON.stringify(r)}`);
      }
      const blank = kind === 'annex' || kind === 'other';
      assert.equal(rects.length > 1, !blank, `${kind} ${blank ? 'е без прозорци' : 'има прозорци'}`);
      const plain = [];
      drawFacade((...args) => plain.push(args), kind, tone, false);
      assert.equal(plain.length, 1);
    }
  }
});

function mockMap() {
  const paint = {}, layout = { context: { visibility: 'visible' }, [ROOF]: { visibility: 'none' } };
  let relayouts = 0;
  return {
    paint, layout, get relayouts() { return relayouts; },
    getLayer: (id) => layout[id],
    getPaintProperty: (id, name) => paint[id]?.[name],
    setPaintProperty(id, name, value) {
      relayouts++;
      paint[id] = { ...paint[id], [name]: value };
      if (value === undefined) delete paint[id][name];
    },
    getLayoutProperty: (id, name) => layout[id][name],
    setLayoutProperty(id, name, value) { layout[id][name] = value; },
  };
}

test('изключеният градски изглед връща сивите сгради; покривите са само с кадастъра', () => {
  const map = mockMap();
  showCityLook(map, true);
  assert.deepEqual(map.paint.context['fill-extrusion-pattern'], wallPattern());
  assert.equal(map.layout[ROOF].visibility, 'visible');
  // Повторното прилагане не кара MapLibre да прекроява плочките.
  showCityLook(map, true);
  assert.equal(map.relayouts, 2);
  assert.equal(map.paint.context['fill-extrusion-vertical-gradient'], false);
  map.layout.context.visibility = 'none';
  showCityLook(map, true);
  assert.equal(map.layout[ROOF].visibility, 'none');
  map.layout.context.visibility = 'visible';
  showCityLook(map, false);
  assert.equal(map.paint.context['fill-extrusion-pattern'], undefined);
  assert.equal(map.paint.context['fill-extrusion-vertical-gradient'], true);
  assert.equal(map.layout[ROOF].visibility, 'none');
  assert.equal(roofLayer(14).layout.visibility, 'none');
});
