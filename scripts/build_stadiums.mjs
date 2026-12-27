// Стадионите на София като обобщени модели: терен, писта и трибуни. Записва scripts/stadiums.json.
//
//   node scripts/build_stadiums.mjs [файл]   // файл: вече свален отговор на заявката долу
//   node scripts/build_city_models.mjs       // после: слага стадионите в плочките на градския изглед
//
// Кадастърът води трибуните като обществени сгради на един етаж, а целия национален стадион като плътен
// блок. Тук теренът и пистата са от OpenStreetMap, а контурите на трибуните от кадастъра или OpenStreetMap.
// Кой стадион има козирка, писта и трибуна и от коя страна, е записано в STADIUMS след преглед на
// сателитна снимка. Височините, цветовете и малките трибуни (bench, ring) са приблизителни.
// Данните са © сътрудниците на OpenStreetMap, ODbL.
//
// stadiums.json: { source, stadiums: [{ name, at, model?, replaces, h, ring, shapes }] }; точките са в метри
// от at (изток, север), а видовете фигури са описани в web/js/city/format.js.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BAND, LAWN, LIGHT, STAND } from '../web/js/city/format.js';
import { insideRing } from '../web/js/city/inside.js';

const CITY = fileURLToPath(new URL('../web/data/city/', import.meta.url));
const OUT = fileURLToPath(new URL('./stadiums.json', import.meta.url));
const N = 2 ** 15, DEGREE = 111320;

// Цветовете са номера в TONES на web/js/city/stadium.js.
const CONCRETE = 0, TEAL = 1, RED = 2, BLUE = 3, WHITE = 4, GRASSY = 5, TARTAN = 6, DUST = 7, PALE = 8;

/**
 * at      OSM номер на контура, от който са средата и оста, ако няма pitch
 * pitch   OSM номер на терена; false: само трева; без него е с обичайния размер в средата на at
 * centre  [дължина, ширина] и oval { angle, w, h } вместо at: стадионът го няма в OpenStreetMap; angle е от изток
 * track   OSM номер на външния ръб на пистата (или на овала от трева, ако lane е 0)
 * lane    широчина на пистата в метри, tone е цветът ѝ
 * stands  [{ cad | osm, hole, h, foot, tone, straight, roof }]: трибуна върху контур; hole е вътрешният ръб,
 *         straight значи права, успоредна на терена, а foot от каква височина започва; roof: { over, side, min }
 *         е козирка, дълбока over метра от задния край, само над правата част от страната side и само
 *         където трибуната е по-дълбока от min
 * bench   { sides, width, h, length, roof }: права трибуна до терена, когато няма контур
 * ring    { width, h, tone }: стъпала около пистата, където няма друга трибуна
 * lights  мачтите с прожектори, в метри от средата на at
 * drop    още кадастрални сгради, които стадионът замества
 */
const STADIUMS = [
  { name: 'Васил Левски', at: 341968882, pitch: null, track: 1304896485, lane: 9.8, tone: TARTAN, model: 86,
    stands: [{ cad: '68134.109.13.1', hole: 27801437, h: 14, tone: TEAL, roof: { over: 15, side: 'nw' } }] },
  { name: 'Българска армия', at: 1331127486, pitch: null,
    stands: [{ cad: '68134.109.30.1', gap: 7, h: 15, tone: RED, roof: { over: 19 } }] },
  { name: 'Юнак', centre: [23.3408268, 42.6831574], oval: { angle: 45, w: 64.5, h: 33.5 }, pitch: false, stands: [
    { cad: '68134.109.39.10', h: 4, tone: CONCRETE }, { cad: '68134.109.39.9', h: 3, tone: CONCRETE }] },
  { name: 'Георги Аспарухов', at: 292953722, stands: [
    { cad: '68134.604.9128.2', h: 14, tone: BLUE, straight: true }, { cad: '68134.604.9128.3', h: 9, tone: BLUE }], lights: [[40, 111], [-119, 44], [110, -46], [-50, -114]] },
  { name: 'Локомотив', at: 292960618, drop: ['68134.1377.2076.9'], stands: [
    { osm: 292960612, h: 11, tone: CONCRETE }, { cad: '68134.1377.2076.1', h: 6, tone: RED, straight: true },
    { cad: '68134.1377.0.1', foot: 6, h: 11, tone: RED, straight: true, roof: { over: 20 } }] },
  { name: 'Славия', at: 292949229, track: 1074935910, stands: [{ osm: 1074935909, hole: 1074935910, h: 7, tone: WHITE, roof: { over: 14, side: 'w', min: 32 } }], drop: ['68134.208.54.29'] },
  { name: 'Раковски', at: 292951013, track: 292951014, lane: 6, tone: DUST, stands: [{ osm: 292951884, hole: 292951885, h: 5, tone: GRASSY }] },
  { name: 'Септември', at: 292937302, track: 292942819, lane: 6, tone: DUST, ring: { width: 9, h: 4, tone: GRASSY } },
  { name: 'Академик', at: 17933861, track: 333534460, lane: 9, tone: PALE, ring: { width: 6, h: 2.6 },
    stands: [{ cad: '68134.702.2057.1', h: 13, tone: WHITE, straight: true, roof: { over: 18 } }] },
  { name: 'Академик-Плиска', at: 336026752, track: 336026750, lane: 6, tone: DUST, bench: { sides: ['nw'] }, drop: ['68134.704.593.7'] },
  { name: 'НСА', at: 1126151265, track: 1126151265, lane: 9.8, tone: TARTAN, bench: { sides: ['w'], width: 7, h: 3.4 } },
  { name: 'Бонсист', at: 56473318, track: 614282385, lane: 5, tone: PALE, bench: { sides: ['w'] } },
  { name: 'Драгалевци', at: 207570571, bench: { sides: ['w', 'e'] } },
  { name: 'Бистрица', at: 860716322, stands: [
    { osm: 1154483439, h: 6.5, tone: WHITE, straight: true, roof: { over: 8 } }, { osm: 1154483438, h: 5, tone: WHITE, end: true, roof: { over: 7 } }] },
  { name: 'Лозен', at: 207159786, track: 207159786, lane: 4, tone: PALE, bench: { sides: ['w'], width: 9, h: 4 } },
  { name: 'Кремиковци', at: 204622701, track: 204622701, lane: 6, tone: DUST, bench: { sides: ['nw'], width: 10, h: 6, length: 60, roof: true } },
  { name: 'Требич', at: 205628577, bench: { sides: ['w'], width: 7, h: 3 } },
  { name: 'Ръгби стадион', at: 463263715, pitch: false, bench: { sides: ['sw'] } },
  { name: 'Димитър Пенев', at: 206092133, bench: { sides: ['w', 'e'] } },
  { name: 'Кумарица', at: 474020788, bench: { sides: ['ne'] } },
  { name: 'Княжево', at: 1224910697, track: 1224910697, lane: 4, tone: DUST, bench: { sides: ['w'], length: 40 } },
  { name: 'Владая', at: 507220706, track: 507220706, lane: 5, tone: DUST, bench: { sides: ['w', 'e'] } },
  { name: 'Негован', at: 662738361, bench: { sides: ['sw'] } },
  { name: 'Обрадовци', at: 205354172, track: 205354172, lane: 5, tone: PALE, bench: { sides: ['w'] } },
  { name: 'Мрамор', at: 96845951, bench: { sides: ['n'] } },
  { name: 'Панчарево', at: 217110739, bench: { sides: ['n'] } },
  { name: 'Кубратово', at: 206102597, bench: { sides: ['w'] } },
  { name: 'Железница', at: 653932186, bench: { sides: ['sw'] } },
  { name: 'Тодор Каблешков', at: 804309318, bench: { sides: ['w'] } },
  { name: 'Миньор', at: 204505789, track: 204505789, lane: 5, tone: DUST, ring: { width: 6, h: 3, tone: GRASSY } },
  { name: 'Кривина', at: 123299949, track: 123299949, lane: 4, tone: PALE, bench: { sides: ['w'] } },
];

const ways = [];
for (const s of STADIUMS) for (const id of [s.at, s.pitch, s.track, ...(s.stands ?? []).flatMap(({ osm, hole }) => [osm, hole])]) {
  if (typeof id === 'number') ways.push(id);
}
const QUERY = `[out:json][timeout:60];(way(id:${[...new Set(ways)].join(',')});way["leisure"="pitch"](42.45,23.05,42.92,23.75););out geom tags;`;

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
async function download() {
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': 'tree-map/1.0' },
  });
  if (!response.ok) throw new Error(`Стадионите от OpenStreetMap: HTTP ${response.status}`);
  return response.json();
}
const [file] = process.argv.slice(2);
const { elements } = file ? json(file) : await download();
const byId = new Map(elements.map((e) => [e.id, e]));

/** Контурът в градуси, обратно на часовника и без повторената последна точка. */
function lonLat(id) {
  const e = byId.get(id);
  const line = e?.geometry ?? e?.members?.find(({ role }) => role === 'outer')?.geometry;
  if (!line) throw new Error(`Няма контур ${id} в OpenStreetMap`);
  return line.map(({ lon, lat }) => [lon, lat]);
}

const manifest = json(join(CITY, 'procedural/manifest.json')), tiles = new Map();
function buildingsAround([lon, lat]) {
  const x = Math.floor((lon + 180) / 360 * N), y = Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N);
  const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const key = `15/${x + i}/${y + j}`, path = join(CITY, 'procedural', manifest.directory, `${key}.json`);
    if (!tiles.has(key)) tiles.set(key, existsSync(path) ? json(path).buildings : []);
    out.push(...tiles.get(key));
  }
  return out;
}

/* ---------- геометрия ---------- */
const area2 = (ring) => ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const COMPASS = { n: [0, 1], ne: [1, 1], e: [1, 0], se: [1, -1], s: [0, -1], sw: [-1, -1], w: [-1, 0], nw: [-1, 1] };

/** Точките, без които контурът се мести с под by метра, отпадат. */
function thin(ring, by = 0.35) {
  const keep = new Set([0]);
  const walk = (from, to) => {
    let worst = by, at = -1;
    const a = ring[from], b = ring[to % ring.length], length = far(a, b) || 1;
    for (let i = from + 1; i < to; i++) {
      const off = length < 0.01 ? far(a, ring[i]) : Math.abs((b[0] - a[0]) * (ring[i][1] - a[1]) - (b[1] - a[1]) * (ring[i][0] - a[0])) / length;
      if (off > worst) { worst = off; at = i; }
    }
    if (at > 0) { keep.add(at); walk(from, at); walk(at, to); }
  };
  const opposite = ring.reduce((best, p, i) => (far(p, ring[0]) > far(ring[best], ring[0]) ? i : best), 0);
  keep.add(opposite);
  walk(0, opposite);
  walk(opposite, ring.length);
  return ring.filter((_, i) => keep.has(i));
}
/** Най-малкият правоъгълник около контура: среда, посока на дългата страна, половинките на страните. */
function boxOf(ring) {
  let best = null;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], length = far(a, b);
    if (length < 1) return;
    let u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], v = [-u[1], u[0]];
    const [us, vs] = [u, v].map((axis) => ring.map((p) => dot(p, axis)));
    let [w, h] = [us, vs].map((s) => (Math.max(...s) - Math.min(...s)) / 2);
    if (best && w * h >= best.w * best.h) return;
    const [mu, mv] = [us, vs].map((s) => (Math.max(...s) + Math.min(...s)) / 2);
    const c = add([u[0] * mu, u[1] * mu], v, mv);
    if (w < h) { [w, h] = [h, w]; [u, v] = [v, [-u[0], -u[1]]]; }
    best = { c, u, w, h };
  });
  return best;
}

/**
 * Лъчите от гръбнака на терена навън: отсечка с дължина 2s по оста, а в двата ѝ края ветрило. place е от 0 до 4:
 * дясната права, дъгата напред, лявата права и дъгата назад.
 */
const ray = (s, place) => {
  const piece = Math.floor(place) % 4, t = place - Math.floor(place);
  if (piece === 0) return { from: [-s + 2 * s * t, 0], to: [0, -1] };
  if (piece === 2) return { from: [s - 2 * s * t, 0], to: [0, 1] };
  const angle = (piece === 1 ? -0.5 : 0.5) * Math.PI + Math.PI * t;
  return { from: [piece === 1 ? s : -s, 0], to: [Math.cos(angle), Math.sin(angle)] };
};
function placeOf(s, [x, y]) {
  if (Math.abs(x) <= s) return y < 0 ? (x + s) / (2 * s) : 2 + (s - x) / (2 * s);
  const angle = Math.atan2(y, x - Math.sign(x) * s) / Math.PI;
  return x > 0 ? 1.5 + angle : 3.5 + (angle > 0 ? angle - 1 : angle + 1);
}
function crossings({ from, to }, ring) {
  const hits = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], ex = b[0] - a[0], ey = b[1] - a[1], det = to[0] * ey - to[1] * ex;
    if (Math.abs(det) < 1e-9) return;
    const dx = a[0] - from[0], dy = a[1] - from[1];
    const t = (dx * ey - dy * ex) / det, k = (dx * to[1] - dy * to[0]) / det;
    if (t > 0 && k >= 0 && k < 1) hits.push(t);
  });
  return hits.sort((p, q) => p - q);
}

/** Ивиците на трибуната: редици от двойки [вътре, вън], прекъснати там, където контурът скача. */
function strips(s, rings, from, places, wanted = () => true) {
  const hit = (place) => {
    const line = ray(s, place), t = rings.flatMap((ring) => crossings(line, ring)).sort((p, q) => p - q), start = from(line);
    if (t.length % 2) t.unshift(0); // плътен контур: лъчът тръгва отвътре
    let best = null;
    for (let i = 0; i + 1 < t.length; i += 2) {
      const a = Math.max(t[i], start), b = t[i + 1];
      if (b - a > (best ? best[1] - best[0] : 2)) best = [a, b];
    }
    return best && best.map((d) => add(line.from, line.to, d));
  };
  const cuts = [...new Set([0, 1, 2, 3, 4, ...places, ...rings.flat().map((p) => placeOf(s, p))].map((p) => Math.round(p * 1e4) / 1e4))].sort((a, b) => a - b);
  const cells = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    if (cuts[i + 1] - cuts[i] < 0.002) { cuts[i + 1] = cuts[i]; continue; }
    const middle = (cuts[i] + cuts[i + 1]) / 2;
    if (!wanted(middle)) continue;
    const a = hit(cuts[i] + 2e-4), b = hit(cuts[i + 1] - 2e-4);
    if (a && b) cells.push([a, b]);
  }
  // Клинът в края на трибуната, където лъчът излиза през късата ѝ страна, отпада.
  const depth = ([p, q]) => far(p, q), usual = cells.map(([a]) => depth(a)).sort((p, q) => p - q)[cells.length >> 1];
  const out = [];
  for (const [a, b] of cells) {
    if (Math.min(depth(a), depth(b)) < 0.45 * usual) continue;
    const last = out.at(-1), end = last?.at(-1);
    if (end && far(end[0], a[0]) < 1 && far(end[1], a[1]) < 1) last.push(b);
    else out.push([a, b]);
  }
  for (let i = out.length - 1; i >= 0; i--) if (out[i].slice(1).reduce((sum, [p], k) => sum + far(p, out[i][k][0]), 0) < 5) out.splice(i, 1);
  if (out.length > 1 && far(out.at(-1).at(-1)[0], out[0][0][0]) < 1 && far(out.at(-1).at(-1)[1], out[0][0][1]) < 1) out[0].unshift(...out.pop().slice(0, -1));
  if (out.length === 1 && out[0].length > 8 && far(out[0].at(-1)[0], out[0][0][0]) < 1) out[0][out[0].length - 1] = out[0][0];
  return out;
}
const ARCS = Array.from({ length: 15 }, (_, i) => (i + 1) / 16), GRID = [...ARCS.map((t) => 1 + t), ...ARCS.map((t) => 3 + t)];
const oval = (s, r) => [0, 1, ...ARCS.map((t) => 1 + t), 2, 3, ...ARCS.map((t) => 3 + t)].map((place) => {
  const { from, to } = ray(s, place);
  return add(from, to, r);
});
const rect = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];

/* ---------- един стадион ---------- */
function stadium(spec) {
  const first = spec.at && lonLat(spec.at);
  const at = first ? [0, 1].map((k) => (Math.min(...first.map((p) => p[k])) + Math.max(...first.map((p) => p[k]))) / 2) : spec.centre;
  const kx = Math.cos(at[1] * Math.PI / 180) * DEGREE;
  const metres = ([lon, lat]) => [(lon - at[0]) * kx, (lat - at[1]) * DEGREE];
  const tidy = (points) => {
    const ring = points.map(metres).filter((p, i, all) => far(p, all[(i || all.length) - 1]) > 0.02);
    return area2(ring) < 0 ? ring.reverse() : ring;
  };
  const osm = (id) => tidy(lonLat(id));
  const around = buildingsAround(at);
  const cad = (id) => {
    const parts = around.filter((b) => b.id?.replace(/#.*$/, '') === id);
    if (!parts.length) throw new Error(`${spec.name}: няма ${id} в кадастъра`);
    const flat = parts.sort((p, q) => q.rings[0].length - p.rings[0].length)[0];
    return tidy(Array.from({ length: flat.rings[0].length / 2 }, (_, i) => [flat.at[0] + flat.rings[0][2 * i] * 1e-7, flat.at[1] + flat.rings[0][2 * i + 1] * 1e-7]));
  };

  // Теренът: даденият, най-големият картиран в контура или обичаен по средата му.
  const turn = (spec.oval?.angle ?? 0) * Math.PI / 180;
  const given = spec.oval && { c: [0, 0], u: [Math.cos(turn), Math.sin(turn)], w: spec.oval.w, h: spec.oval.h };
  const outline = given ? null : osm(spec.at);
  let pitch = null;
  if (spec.pitch === undefined) {
    for (const e of elements) {
      if (e.tags?.leisure !== 'pitch' || !e.geometry || e.id === spec.at) continue;
      const ring = tidy(lonLat(e.id)), box = boxOf(ring);
      if (box && box.w > 38 && box.h > 22 && far(box.c, [0, 0]) < 45 && insideRing(...box.c, outline) && (!pitch || box.w * box.h > pitch.w * pitch.h)) pitch = box;
    }
  }
  const whole = given ?? boxOf(spec.track ? osm(spec.track) : outline), round = given || spec.track;
  const main = pitch ?? { ...whole, w: Math.min(52.5, whole.w - (spec.track ? 18 : 2)), h: Math.min(34, whole.h - (spec.track ? (spec.lane ?? 0) + 1 : 2)) };
  const { c, u } = round ? { ...whole, u: main.u } : main, v = [-u[1], u[0]];
  const local = (ring) => ring.map((p) => { const d = add(p, c, -1); return [dot(d, u), dot(d, v)]; });
  const world = ([x, y]) => add(add(c, u, x), v, y);
  const shapes = [], covered = [];
  const put = (type, points, ...params) => shapes.push({ type, params, points: points.map(world).map((p) => p.map((n) => Math.round(n * 100) / 100)) });

  // Полето: с писта е овал, без нея е правоъгълник с 3 м около линиите.
  const middle = local([main.c])[0], half = [Math.min(main.w, 56), Math.min(main.h, 38)];
  let s, edge;
  if (round) {
    const box = given ?? boxOf(local(osm(spec.track))), r = box.h, lane = spec.lane ?? 0;
    s = Math.max(4, box.w - r);
    edge = oval(s, r);
    if (lane) {
      const inner = oval(s, r - lane);
      put(BAND, [...inner, inner[0]].flatMap((p, i) => [p, edge[i % edge.length]]), spec.tone, Math.round(lane / 1.22));
      put(LAWN, inner, 0);
      while (!insideRing(half[0], half[1], inner) && half[1] > 20) { half[1] -= 0.5; if (half[1] < 0.6 * half[0]) half[0] -= 0.5; }
    } else put(LAWN, edge, 0);
  } else {
    edge = rect(half[0] + 3, half[1] + 3).map((p) => add(p, middle));
    s = Math.max(4, half[0] - half[1]);
    put(LAWN, edge, 0);
  }
  const lawn = shapes.at(-1);
  if (spec.pitch !== false) {
    lawn.params[0] = 1;
    lawn.points.push(...rect(...half).slice(0, 3).map((p) => world(add(p, middle)).map((n) => Math.round(n * 100) / 100)));
  }

  const free = (line) => (crossings(line, edge).at(-1) ?? 0) + 0.8;
  const sideOf = (name) => Math.sign(dot(COMPASS[name], v)) || 1;
  const stand = (list, { h, foot = 0, tone = CONCRETE, over = 0, roof }) => {
    for (const strip of list) {
      put(STAND, strip.flat(), tone, Math.round(h * 5), Math.round(foot * 5), far(...strip[0]) < (roof?.min ?? 0) ? 0 : Math.round(over * 5));
      covered.push(strip);
      // Настилката между терена и първия ред.
      if (!foot) {
        const near = strip.map(([p]) => {
          const place = placeOf(s, p), line = ray(s, place), t = (crossings(line, edge).at(-1) ?? 0) + 0.02;
          return [add(line.from, line.to, t), p];
        });
        if (near.some(([p, q]) => far(p, q) > 1.2)) put(BAND, near.flat(), round && !spec.lane ? PALE : CONCRETE, 0);
      }
    }
  };
  const replaces = new Set(spec.drop ?? []);
  for (const item of spec.stands ?? []) {
    const rings = [item.cad ? cad(item.cad) : osm(item.osm)].map((ring) => local(thin(ring)));
    if (item.cad) replaces.add(item.cad);
    if (item.hole) rings.push(local(thin(osm(item.hole))));
    const start = item.gap ? (line) => free(line) + item.gap - 0.8 : free;
    const reach = item.straight ? Math.max(...rings.flat().map(([x]) => Math.abs(x))) + 1 : s;
    const flat = (place) => place < 1 || (place > 2 && place < 3);
    if (item.end) {
      // Трибуна зад вратата: правоъгълник, успореден на късата страна.
      const [ring] = rings, xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), sign = Math.sign(xs[0]);
      const near = Math.max(Math.min(...xs.map(Math.abs)), edge[1][0] + 0.8), out = Math.max(...xs.map(Math.abs));
      const ends = sign > 0 ? [Math.min(...ys), Math.max(...ys)] : [Math.max(...ys), Math.min(...ys)];
      stand([ends.map((y) => [[sign * near, y], [sign * out, y]])], { ...item, over: item.roof?.over });
      continue;
    }
    const over = item.roof?.over ?? 0, side = item.roof?.side && sideOf(item.roof.side);
    const roofed = (place) => flat(place) && (place < 1 ? -1 : 1) === side;
    const places = item.straight ? [] : GRID, only = item.straight ? flat : () => true;
    if (side) {
      stand(strips(reach, rings, start, places, (p) => !roofed(p)), item);
      stand(strips(reach, rings, start, places, roofed), { ...item, over });
    } else stand(strips(reach, rings, start, places, only), { ...item, over });
  }
  if (spec.bench) {
    const { sides, width = 5.5, h = 2.6, length = 70, roof } = spec.bench;
    for (const name of sides) {
      const sign = sideOf(name), limit = Math.max(...edge.map(([, y]) => sign * y)) + 1.5, x = Math.min(length / 2, round ? s + 4 : half[0]);
      const at0 = round ? 0 : middle[0];
      const ends = sign < 0 ? [at0 - x, at0 + x] : [at0 + x, at0 - x];
      stand([ends.map((px) => [[px, sign * limit], [px, sign * (limit + width)]])], { h, tone: spec.bench.tone ?? CONCRETE, over: roof ? width : 0 });
    }
  }
  if (spec.ring) {
    const r = Math.max(...edge.map(([, y]) => y)), others = covered.flatMap((strip) => strip.slice(1).map((pair, i) => [strip[i][0], strip[i][1], pair[1], pair[0]]));
    stand(strips(s, [oval(s, r + 0.8 + spec.ring.width), oval(s, r + 0.8)], free, GRID, (place) => {
      const { from, to } = ray(s, place);
      return !others.some((ring) => crossings({ from, to }, ring).length);
    }), spec.ring);
  }

  // Контурът на целия стадион: по него са мястото в плочката, дърветата и посочването.
  const points = [...edge, ...covered.flat(2)], ring = [];
  for (let i = 0; i < 48; i++) {
    const direction = [Math.cos(i * Math.PI / 24), Math.sin(i * Math.PI / 24)];
    const p = points.reduce((best, q) => (dot(q, direction) > dot(best, direction) + 1e-6 ? q : best));
    if (!ring.length || (far(ring.at(-1), p) > 0.5 && far(ring[0], p) > 0.5)) ring.push(p);
  }
  if (spec.lights) {
    put(LIGHT, local(spec.lights), 34);
  }
  for (const b of around) {
    // Навесите и будките, които сега са върху терена или трибуните, отпадат.
    const p = local([metres(b.at)])[0], size = Math.abs(area2(Array.from({ length: b.rings[0].length / 2 }, (_, i) => metres([at[0] + b.rings[0][2 * i] * 1e-7, at[1] + b.rings[0][2 * i + 1] * 1e-7]))) / 2);
    const inside = insideRing(...p, edge) || covered.some((strip) => strip.slice(1).some((pair, i) => insideRing(...p, [strip[i][0], strip[i][1], pair[1], pair[0]])));
    const mast = spec.lights?.some((q) => far(q, metres(b.at)) < 6);
    if (b.id && size < 400 && (inside || mast)) replaces.add(b.id.replace(/#.*$/, ''));
  }
  const top = Math.max(1, ...shapes.filter(({ type }) => type === STAND).map(({ params: [, h] }) => h / 5));
  return { name: spec.name, at: at.map((n) => Math.round(n * 1e7) / 1e7), ...(spec.model && { model: spec.model }), replaces: [...replaces].sort(), h: top, ring: ring.map(world).map((p) => p.map((n) => Math.round(n * 100) / 100)), shapes };
}

const list = STADIUMS.map(stadium);
writeFileSync(OUT, `{"source":"© сътрудниците на OpenStreetMap, ODbL","stadiums":[\n${list.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
for (const s of list) console.log(`${s.name}: ${s.shapes.filter(({ type }) => type === STAND).length} трибуни, ${s.shapes.reduce((n, { points }) => n + points.length, 0)} точки, заменя ${s.replaces.join(' ') || 'нищо'}`);
