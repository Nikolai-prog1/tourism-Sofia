// Плочка с обикновените сгради и дърветата: само колкото е нужно, за да се построят (build.js).
//
//   encode(buildings, trees)  → Uint8Array              (scripts/build_city_models.mjs)
//   decode(buffer, size)      → { buildings, trees }    (city-worker.js)
//   order(x, y)               по него са подредени: съседните са една до друга, а шестнайсетте
//                             квадрата на плочката (cell 0–15) са един след друг
//   UNITS                     единици в страната на плочката (около 5,5 см в София)
//
// Сградата е { ring, walls, blind, h, floors, kind, seed, model }:
//   ring    контур обратно на часовника; при encode в единици от югозападния ъгъл на плочката,
//           при decode в метри от средата ѝ (size е страната на плочката в метри)
//   walls   за стена i (от точка i до i + 1): 0 към улица, 1 свободна, 2 калкан, 3 към вътрешен двор
//   blind   за калкана: докъде стига съседът, в метри (за другите стени 0)
//   h       височина в метри, floors етажи, kind вид (KINDS), seed 0–65535 от кадастралния номер
//           за храм h е по широчината му (wallOf в temple.js): кадастърът го води като един етаж от 3 м
//   model   номерът на записа в атласа, чийто 3D модел стои на това място, или 0
//   cell    (само от decode) квадратът от 225 м, в който е сградата; cell >> 2 е четвъртта на плочката
//
// Стадионът (kind 'stadium') е и със shapes: [{ type, params, points }], с точки като тези на контура, а h е
// най-високата му трибуна. Прави ги scripts/build_stadiums.mjs, а stadium.js ги строи:
//   LAWN   тревата: контур; params [1], ако последните три точки са ъгли на терена (дългата страна е първа)
//   BAND   плоска ивица (писта, настилка) от двойки точки [вътре, вън]; params [цвят, брой коридори]
//   STAND  трибуна от двойки [при терена, отзад]; params [цвят, височина, от каква височина, козирка] в 0,2 м
//   LIGHT  мачти с прожектори; params [височина в метри]
//
// Дървото при encode е [x, y, look] с x и y от 0 до 4095; при decode е { x, y, height, kind, hue, cell }.
//
// Записът е поток от байтове: числата са varint, а координатите са разлики от предишната точка.
export const FORMAT = 3;
export const UNITS = 16384;
export const TEMPLES = ['church', 'mosque', 'synagogue'];
export const KINDS = ['panel', 'urban', 'block', 'house', 'office', 'civic', 'industrial', 'annex', 'neutral', ...TEMPLES, 'stadium'];
export const STREET = 0, OPEN = 1, PARTY = 2, COURT = 3;
export const LAWN = 0, BAND = 1, STAND = 2, LIGHT = 3;
export const ROUND = 0, OVAL = 1, CONIFER = 2, BLOSSOM = 3;

const LOWEST = 4, RISE = 0.8; // м: височината на дървото е на стъпки
/** Видът на дървото в един байт: височина, форма и един от четирите оттенъка. */
export function treeLook(height, kind, hue) {
  return Math.max(0, Math.min(15, Math.round((height - LOWEST) / RISE))) | kind << 4 | hue << 6;
}

const TOP = 13, LAST = 6; // битовете на координатата, които участват в реда
export function order(x, y) {
  let code = 0;
  for (let bit = TOP; bit >= LAST; bit--) code = code * 4 + ((y >> bit & 1) * 2 | x >> bit & 1);
  return code;
}
const cellOf = (x, y) => order(x, y) >> 2 * (TOP - LAST - 1);

const zigzag = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
const unzigzag = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);

export function encode(buildings, trees = []) {
  const out = [FORMAT];
  const varint = (n) => {
    while (n >= 0x80) { out.push((n % 0x80) | 0x80); n = Math.floor(n / 0x80); }
    out.push(n);
  };
  varint(buildings.length);
  let x = 0, y = 0;
  for (const { ring, walls, blind, h, floors, kind, seed, model, shapes } of buildings) {
    out.push(KINDS.indexOf(kind) | (model ? 0x10 : 0));
    varint(Math.round(h * 10));
    out.push(Math.min(255, floors), seed & 255, seed >> 8);
    if (model) varint(model);
    varint(ring.length);
    const [startX, startY] = ring[0];
    for (const [px, py] of ring) {
      varint(zigzag(px - x));
      varint(zigzag(py - y));
      x = px; y = py;
    }
    x = startX; y = startY;
    if (kind === 'stadium') {
      varint(shapes.length);
      for (const { type, params, points } of shapes) {
        out.push(type, ...[0, 1, 2, 3].map((i) => params[i] ?? 0));
        varint(points.length);
        for (const [px, py] of points) {
          varint(zigzag(px - x));
          varint(zigzag(py - y));
          x = px; y = py;
        }
      }
      x = startX; y = startY;
    }
    for (let i = 0; i < walls.length; i += 4) {
      out.push(walls[i] | (walls[i + 1] ?? 0) << 2 | (walls[i + 2] ?? 0) << 4 | (walls[i + 3] ?? 0) << 6);
    }
    walls.forEach((wall, i) => { if (wall === PARTY) out.push(Math.min(255, Math.round(blind[i] * 2))); });
  }
  varint(trees.length);
  x = 0; y = 0;
  for (const [px, py, look] of trees) {
    varint(zigzag(px - x));
    varint(zigzag(py - y));
    out.push(look);
    x = px; y = py;
  }
  return Uint8Array.from(out);
}

export function decode(buffer, size) {
  const data = new Uint8Array(buffer);
  if (data[0] !== FORMAT) throw new Error(`Непознат формат на плочка: ${data[0]}`);
  let at = 1;
  const varint = () => {
    let value = 0, scale = 1, byte;
    do { byte = data[at++]; value += (byte & 0x7f) * scale; scale *= 128; } while (byte & 0x80);
    return value;
  };
  const step = size / UNITS, half = size / 2;
  const buildings = new Array(varint());
  let x = 0, y = 0;
  for (let b = 0; b < buildings.length; b++) {
    const flags = data[at++], h = varint() / 10, floors = data[at++], seed = data[at++] | data[at++] << 8;
    const model = flags & 0x10 ? varint() : 0;
    const n = varint(), ring = new Array(n), walls = new Array(n), blind = new Array(n).fill(0);
    let startX, startY;
    for (let i = 0; i < n; i++) {
      x += unzigzag(varint());
      y += unzigzag(varint());
      if (!i) { startX = x; startY = y; }
      ring[i] = [x * step - half, y * step - half];
    }
    x = startX; y = startY;
    const kind = KINDS[flags & 15], shapes = kind === 'stadium' ? new Array(varint()) : undefined;
    if (shapes) {
      for (let k = 0; k < shapes.length; k++) {
        const type = data[at++], params = [...data.subarray(at, at += 4)];
        const points = Array.from({ length: varint() }, () => {
          x += unzigzag(varint());
          y += unzigzag(varint());
          return [x * step - half, y * step - half];
        });
        shapes[k] = { type, params, points };
      }
      x = startX; y = startY;
    }
    for (let i = 0; i < n; i++) walls[i] = data[at + (i >> 2)] >> 2 * (i & 3) & 3;
    at += Math.ceil(n / 4);
    for (let i = 0; i < n; i++) if (walls[i] === PARTY) blind[i] = data[at++] / 2;
    buildings[b] = { ring, walls, blind, h, floors, kind, seed, model, cell: cellOf(startX, startY), ...(shapes && { shapes }) };
  }
  const trees = new Array(varint());
  x = 0; y = 0;
  for (let i = 0; i < trees.length; i++) {
    x += unzigzag(varint());
    y += unzigzag(varint());
    const look = data[at++];
    trees[i] = {
      x: (x + 0.5) * size / 4096 - half, y: (y + 0.5) * size / 4096 - half,
      height: LOWEST + RISE * (look & 15), kind: look >> 4 & 3, hue: look >> 6, cell: cellOf(4 * x, 4 * y),
    };
  }
  return { buildings, trees };
}
