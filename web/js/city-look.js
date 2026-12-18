// Градски изглед на кадастралните сгради: цветни стени с прозорци и покриви според вида на
// сградата. Изключен, сградите са светлосиви, както ги рисува city.js. Сменя се само боята на
// слоевете: плочките, височините, релефът, посочването и камерата остават същите.
//
//   addCityLook(map, minzoom)   // веднъж, след слоя 'context': слоят с покривите и рисуването на шарките
//   showCityLook(map, on)       // on: изборът на потребителя; покривите се виждат само с кадастъра
//   cityLookChosen() / chooseCityLook(on)   // изборът се пази в браузъра; по подразбиране е включен
//
// Видът (`kind`), тонът (`tone`, 0–4) и площта (`area`, м²) на сградата са в плочките
// (scripts/build_city_look.mjs). Сграда без вид е с гладки стени и плосък покрив: такива са
// подлезите, подземните обеми и малките парчета по ръба на плочките.
//
// Локалната поправка в maplibre-gl.js чете metadata.facadePixelsPerMetre.
// Обратният коефициент за височината превръща единиците на плочката в метри.
// Двете шарки при преход между нива имат еднакъв мащаб и нулево отместване.
// Етажите са подравнени по надморската височина, а не по основата на сградата: MapLibre прибавя
// релефа към височината, преди да сложи шарката.
export const ROOF = 'context-roof';
const PREFIX = 'city:';
const STORAGE = 'sofia-city-look';
export const TONES = 5;
export const BAY = 3.5116, STOREYS = 3.2, FLOORS = 1;
export const FACADE_SCALE = 10;
const ROOF_THICKNESS = 0.45;
// Керемиди има до 8 етажа и до 1500 м² контур; по-високите и по-големите сгради са с плосък покрив.
const PITCHED_MAX_HEIGHT = 24, PITCHED_MAX_AREA = 1500;

// Пет тона за всеки вид: топли мазилки в центъра, по-студени и сиви тонове за новото строителство,
// панелите и складовете. Стъклото е тъмно, с по-светла горна част, както отразява небето.
const KINDS = {
  urban: {
    walls: ['#f2e2c0', '#efcd92', '#ecb98f', '#e9cfc2', '#e2d8c2'],
    glass: ['#4f5a66', '#6d7884'], frame: 0.14, window: [1.2, 1.8], sill: 0.95, band: 0.08,
  },
  civic: {
    walls: ['#f0e4ca', '#e9d4a8', '#ebc9a0', '#e3dccd', '#eedcba'],
    glass: ['#4d5864', '#6b7682'], frame: 0.16, window: [1.5, 2.2], sill: 0.75, band: 0.1,
  },
  house: {
    walls: ['#f3e7cf', '#efd7a5', '#ecc6a0', '#e7dcc8', '#f1dbc1'],
    glass: ['#535e69', '#717c87'], frame: 0.12, window: [1.1, 1.3], sill: 1.0,
  },
  block: {
    walls: ['#f3efe6', '#eee2c9', '#e9e5dc', '#f3e5c4', '#ecd8bb'],
    glass: ['#4c5b6a', '#6a7988'], window: [1.7, 1.55], sill: 0.9, balcony: true,
  },
  panel: {
    walls: ['#e8e0cf', '#e2dbcc', '#ece0c3', '#dfe0d8', '#ead5bb'],
    glass: ['#4b5762', '#67737e'], window: [1.5, 1.45], sill: 0.9, joints: true, bays: [1, 1], loggia: [1, 0],
  },
  office: {
    walls: ['#e0e6e6', '#ebe3d3', '#d9e1e2', '#efe6d4', '#e3e2da'],
    glass: ['#617f98', '#8ba5b9'], ribbon: 1.9, sill: 0.8, mullions: 2,
  },
  industrial: {
    walls: ['#dddcd5', '#d4d6d3', '#e1d9c9', '#d0d3cf', '#dfe0dd'],
    glass: ['#5f6a73', '#79838b'], window: [2.4, 0.9], sill: 1.9, bays: [1, 0],
  },
  annex: {
    walls: ['#ebe4d5', '#e5ddcd', '#eee2cb', '#e1dcd2', '#e9ddcb'],
  },
};
KINDS.other = KINDS.annex;

const TILES = ['#c1623e', '#b5553a', '#cb7550', '#a9553c', '#c46c48'];
const FLAT = ['#cbc6bb', '#c1bcb2', '#d3ccbf', '#bcbcb7', '#cdc5b6'];
const METAL = ['#aeb2b3', '#a5aaad', '#bab5ab', '#a2a6a4', '#b4b7b8'];
const ANNEX = ['#bf6a49', '#b8b3a9', '#a9a59e', '#c3bdb2', '#b25e42'];

const tone = ['coalesce', ['get', 'tone'], 0];
const byTone = (colors) => ['match', tone, 0, colors[0], 1, colors[1], 2, colors[2], 3, colors[3], colors[4]];

/** Цветът на покрива според вида, височината и тона на сградата. */
export function roofColor() {
  return ['case',
    ['>', ['get', 'h'], PITCHED_MAX_HEIGHT], byTone(FLAT),
    ['>', ['coalesce', ['get', 'area'], 0], PITCHED_MAX_AREA], byTone(FLAT),
    ['match', ['coalesce', ['get', 'kind'], 'other'],
      ['urban', 'house', 'civic'], byTone(TILES),
      'annex', byTone(ANNEX),
      'industrial', byTone(METAL),
      byTone(FLAT)]];
}

export function wallPattern() {
  return ['concat', PREFIX, ['coalesce', ['get', 'kind'], 'other'], ':', ['to-string', tone]];
}

/** Осите в един квадрат на шарката: 1 за прозорец на всяка ос, 0 за плътна стена. */
export const baysOf = (kind) => (KINDS[kind] ?? KINDS.other).bays ?? [1];

export function imageSpec(id) {
  const match = /^city:([a-z]+):(\d+)$/.exec(id);
  if (!match) return null;
  const kind = Object.hasOwn(KINDS, match[1]) ? match[1] : 'other';
  const tone = Number(match[2]) % TONES;
  return { kind, tone, width: 4 * baysOf(kind).length * FACADE_SCALE, height: STOREYS * FACADE_SCALE };
}

export function roofLayer(minzoom) {
  return {
    id: ROOF, type: 'fill-extrusion', source: 'kais-buildings', 'source-layer': 'buildings', minzoom,
    layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-base': ['get', 'h'],
      'fill-extrusion-height': ['+', ['get', 'h'], ROOF_THICKNESS],
      'fill-extrusion-color': roofColor(),
      'fill-extrusion-vertical-gradient': false,
    },
  };
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift) => {
    const c = (n >> shift) & 255;
    return Math.round(amount > 0 ? c + (255 - c) * amount : c * (1 + amount));
  };
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

/**
 * Рисува квадрата на шарката в метри: BAY по брой оси на ширина и STOREYS на височина.
 * rect(x, y, ширина, височина, цвят), y е отгоре надолу. Без прозорци, ако windows е false.
 */
export function drawFacade(rect, kind, toneIndex, windows = true) {
  const style = KINDS[kind] ?? KINDS.other;
  const bays = baysOf(kind), width = BAY * bays.length, floor = STOREYS / FLOORS;
  const wall = style.walls[toneIndex % TONES];
  rect(0, 0, width, STOREYS, wall);
  if (!style.glass || !windows) return;
  const [dark, light] = style.glass;
  const pane = (x, y, w, h) => {
    rect(x, y, w, h, dark);
    rect(x, y, w, h * 0.38, light);
  };
  for (let f = 0; f < FLOORS; f++) {
    const top = f * floor;
    if (style.band) rect(0, top, width, style.band, shade(wall, -0.1));
    if (style.joints) rect(0, top, width, 0.06, shade(wall, -0.14));
    if (style.ribbon) {
      const y = top + floor - style.sill - style.ribbon;
      pane(0, y, width, style.ribbon);
      for (let m = 0; m < style.mullions; m++) rect(m * width / style.mullions, y, 0.09, style.ribbon, shade(wall, -0.25));
      continue;
    }
    const [w, h] = style.window;
    const y = top + floor - style.sill - h;
    bays.forEach((open, b) => {
      const x = b * BAY + (BAY - w) / 2;
      if (style.joints) rect(b * BAY, top, 0.06, floor, shade(wall, -0.12));
      if (style.loggia?.[b]) rect(b * BAY + 0.25, top + 0.35, BAY - 0.5, floor - 0.35, shade(wall, -0.2));
      if (!open) return;
      if (style.frame) rect(x - style.frame, y - style.frame, w + 2 * style.frame, h + 2 * style.frame, shade(wall, 0.45));
      pane(x, y, w, h);
      if (style.sill < floor / 2) rect(x - 0.12, y + h, w + 0.24, 0.1, shade(wall, 0.55));
      if (style.balcony) rect(b * BAY + 0.2, y + h, BAY - 0.4, 0.28, shade(wall, 0.6));
    });
  }
}

/** Картинката за MapLibre: { width, height, data } в RGBA. */
function drawPattern({ kind, tone: toneIndex, width: w, height: h }) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const sx = w / (BAY * baysOf(kind).length), sy = h / STOREYS;
  drawFacade((x, y, rw, rh, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * sx, y * sy, rw * sx, rh * sy);
  }, kind, toneIndex);
  return { width: w, height: h, data: new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer) };
}

export function addCityLook(map, minzoom) {
  // Картинките се рисуват, когато MapLibre ги поиска за плочка: само видовете и тоновете, които трябват.
  map.on('styleimagemissing', ({ id }) => {
    const spec = imageSpec(id);
    if (!spec || map.hasImage(id)) return;
    try {
      map.addImage(id, drawPattern(spec));
    } catch (error) {
      console.warn('Градски изглед:', error);
    }
  });
  map.addLayer(roofLayer(minzoom));
}

export function showCityLook(map, on) {
  if (!map.getLayer('context')) return;
  const patterned = map.getPaintProperty('context', 'fill-extrusion-pattern') !== undefined;
  if (on !== patterned) {
    map.setPaintProperty('context', 'fill-extrusion-pattern', on ? wallPattern() : undefined);
    // Сивите сгради са с по-тъмна долна част; цветните стени остават чисти, сянка им дава city-shade.js.
    map.setPaintProperty('context', 'fill-extrusion-vertical-gradient', !on);
  }
  const roofs = on && map.getLayoutProperty('context', 'visibility') !== 'none';
  if (map.getLayer(ROOF)) map.setLayoutProperty(ROOF, 'visibility', roofs ? 'visible' : 'none');
}

export function cityLookChosen() {
  try {
    return globalThis.localStorage?.getItem(STORAGE) !== 'off';
  } catch {
    return true;
  }
}

export function chooseCityLook(on) {
  try {
    if (on) globalThis.localStorage?.removeItem(STORAGE);
    else globalThis.localStorage?.setItem(STORAGE, 'off');
  } catch {
    // Без достъп до хранилището изборът важи до затваряне на страницата.
  }
}
