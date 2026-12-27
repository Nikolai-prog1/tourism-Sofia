// Рецептата на една сграда: цвят, прозорци и покрив според вида, етажите и кадастралния номер.
//
//   design(building, centre)  → описание, по което build.js и details.js строят
//
// Кадастърът не знае как изглежда сградата. Знае какво е тя, колко етажа има и кои стени са към
// улицата. Останалото се тегли от номера ѝ: винаги едно и също за нея, но различно за съседите.
// centre е разстоянието до пл. „Св. Неделя“ в метри: старите къщи и фасади са в центъра.
import { TEMPLES } from './format.js?v=fc7b3e0c';
import { KIND } from './pen.js?v=fc7b3e0c';
import { area } from './skeleton.js?v=fc7b3e0c';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const list = (text) => text.trim().split(/\s+/).map(rgb);

// Мазилките на софийския център: топли, с по някоя мента или гълъбово синьо между тях.
const STUCCO = list(`#f1d796 #ecc878 #f3e2b8 #eebb8c #e59f80 #efc6b4 #f7ecd4 #cdd9b4 #b6d6c2 #b3cddd
  #e8d3ad #f5dca4 #e3a772 #d98a6c #f4e8d0 #edcd9c #f0b99a #e2c48e`);
const PLASTER = list('#f7ead0 #f6deaa #f3cfa0 #f7e6c0 #f0d9bc #f5c396 #d6e6cb #c6dfeb #f7cfb8 #f3dd92 #f0b896 #e9e0c4');
const HOUSES = list('#f9f0de #f5e1b8 #f2cf93 #efbf93 #f7e8c6 #efdfc8 #eaae8c #d8e2c2 #c5dce3 #f5d6bf #f5e6a8 #efc4b0');
const PANELS = list('#e8dfcc #e4d8c2 #efe0c0 #e2ddd0 #eed8b6 #ead3c0');
const FRESH = list('#f9ecd0 #f6dda8 #f4c79c #dbe6c8 #c9e0ea #f5d2c2'); // санираните блокове
const ACCENT = list('#e8984a #dd6f50 #6fb092 #5f9cc2 #ecbc48 #c9809a #8fb25c');
const STONE = list('#f2e4c4 #ecdab4 #f5ead0 #ead7b4 #f3d9a6 #e8dfcc');
const MODERN = list('#f8f2e6 #f3ead8 #efe4d2 #e9e7e0 #f6ecd9 #e6dccd');
const GLASS = list('#a9c4cc #b4cbc4 #9dbac8 #bccbd0 #a8c4b8 #b2bfcc');
const SHEDS = list('#e3e2da #eadfc9 #d2dce0 #dbe0cf #ece6d6 #dfd0b8');
const TEMPLE = list('#f7eedb #f3e0b9 #f9f4ea #efd8b2 #f1e4cc #ecd0a6');
const YARDS = list('#ecdfc8 #dfd2bc #ead6b2 #dcd7ca #ebcba8 #d6cbb8');

const TILES = list('#c96947 #bf5e3f #d27b52 #b75f45 #cd7348 #c47355 #ab5b47 #d68d63 #bb7054 #c66441 #cd8a69');
const SLATE = list('#5b6672 #67717c #525d6a #75797f');
const COPPER = list('#76a78f #689c87 #82b199');
const DOMES = list('#6d9f8a #7daf98 #5f938b #8b98a0 #7f8d98 #ddb45e');
const DECKS = list('#ddd1bb #d5ccba #e6dcc6 #d2cfc6 #e2c6aa #d3d8d6 #dfbf9f #d8d9c4 #e8d3b4 #d99f7c');
const LAWNS = list('#b5c283 #a9bb7c #c0c98d'); // озеленени покриви
const METAL = list('#b9c1c5 #a8b4bb #c8c4b9 #9fada8 #b98268 #aebbc4');
const FELT = list('#b3aea5 #c0b7a7 #a6a39d #b0654a #a4553b #bd7550 #9c4f3a');

/** 0–1 от номера на сградата и номера на въпроса; еднакво при всяко построяване. */
export function draw(seed, question) {
  let h = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(question + 7, 0x85ebca6b);
  h = Math.imul(h ^ h >>> 15, 0xc2b2ae35);
  h = Math.imul(h ^ h >>> 13, 0x27d4eb2f);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const WHITE = [255, 252, 245];
const DARK = [66, 60, 62];

/**
 * Какво е построено тук. Предназначението не казва възрастта: министерство в центъра е в стара
 * сграда, а същото предназначение край Околовръстното е стъклен блок.
 *   town   стара градска къща до 4 етажа       flats  кооперация с еркери и керемиди
 *   fresh  нова сграда с тераси                tower  стъклена фасада
 *   public училище, болница, министерство      villa, panel, hall, shed, temple
 */
function typeOf({ kind, floors }, old, chance) {
  const one = (...shares) => {
    let left = chance;
    for (let i = 0; i < shares.length; i += 2) { if (left < shares[i + 1]) return shares[i]; left -= shares[i + 1]; }
    return shares[0];
  };
  if (TEMPLES.includes(kind)) return 'temple';
  if (kind === 'panel') return 'panel';
  if (kind === 'house') return 'villa';
  if (kind === 'industrial') return 'hall';
  if (kind === 'annex') return 'shed';
  if (kind === 'civic') return old && floors <= 4 ? one('public', 0.65, 'town', 0.35) : one('public', 0.85, 'fresh', 0.15);
  if (kind === 'block') return floors <= 5 ? one('flats', 0.8, 'fresh', 0.2) : old && floors <= 7 ? one('flats', 0.7, 'fresh', 0.3) : 'fresh';
  if (kind === 'office') {
    if (old) {
      if (floors <= 4) return one('town', 0.68, 'public', 0.24, 'tower', 0.08);
      return floors <= 7 ? one('flats', 0.62, 'public', 0.22, 'tower', 0.08, 'fresh', 0.08) : one('fresh', 0.5, 'public', 0.25, 'tower', 0.25);
    }
    return floors <= 3 ? one('fresh', 0.45, 'town', 0.3, 'public', 0.25) : one('fresh', 0.4, 'tower', 0.4, 'public', 0.2);
  }
  if (floors <= 4) return one('town', 0.9, 'fresh', 0.1);
  if (floors <= 7) return old ? one('flats', 0.86, 'fresh', 0.14) : one('flats', 0.55, 'fresh', 0.45);
  return 'fresh';
}

export function design(building, centre = 0) {
  const { ring, h, floors, seed } = building;
  const r = (question) => draw(seed, question);
  const pick = (colors, question) => colors[Math.floor(r(question) * colors.length)];
  const tint = (color, question) => mix(color, r(question) > 0.5 ? WHITE : DARK, 0.08 * r(question + 50));
  const old = centre < 1300 + 1500 * r(1); // старият град постепенно преминава в новия
  const type = typeOf(building, old, r(0));
  const size = area(ring);
  const tiles = tint(pick(TILES, 6), 7);

  const d = {
    type, size, seed: seed >> 8 ^ seed & 255, storey: floors ? h / floors : 3,
    wall: null, trim: null, stone: null, roof: tiles, roofKind: KIND.tile, deck: tint(pick(DECKS, 2), 3), accent: pick(ACCENT, 5),
    style: KIND.modern, bay: 3.2, shop: false,
    // Покрив: наклон, колко най-много се издига, стреха, фронтони на късите страни; wide: скатен е и много широкият.
    pitched: false, tan: 0.6, rise: 4.6, eave: 0.45, gable: false, mansard: false, wide: false,
    parapet: 0.7, setback: 0,
    // Вероятности или бройки за details.js.
    balconies: 0, bays: 0, turret: false, dormers: 0, chimneys: 0, awnings: 0, plant: 0, terrace: 0, flag: false,
  };

  if (type === 'town') {
    d.wall = tint(pick(STUCCO, 8), 9);
    d.style = r(12) < (old ? 0.8 : 0.5) ? KIND.classic : KIND.modern;
    d.bay = 2.7 + 0.6 * r(13);
    d.shop = r(10) < (centre < 2200 ? 0.8 : 0.4);
    d.awnings = 0.55;
    d.pitched = r(14) < 0.95;
    d.tan = 0.58 + 0.22 * r(4);
    d.rise = 4.4;
    d.gable = r(18) < 0.35;
    d.mansard = floors >= 3 && d.style === KIND.classic && r(15) < 0.26;
    d.dormers = floors >= 3 ? 0.75 : 0.35;
    d.chimneys = 2;
    d.balconies = floors >= 3 ? 0.35 : 0;
    d.bays = floors >= 3 ? 0.3 : 0;
    d.turret = r(11) < 0.42;
  } else if (type === 'flats') {
    d.wall = tint(pick(r(8) < 0.75 ? STUCCO : PLASTER, 9), 21);
    d.style = r(12) < (old ? 0.4 : 0.1) ? KIND.classic : KIND.modern;
    d.bay = 2.9 + 0.7 * r(13);
    d.shop = building.kind !== 'block' && r(10) < 0.75;
    d.awnings = 0.5;
    d.pitched = r(14) < (floors <= 5 ? 0.9 : 0.78);
    d.tan = 0.46 + 0.16 * r(4);
    d.rise = 4;
    d.gable = r(18) < 0.25;
    d.dormers = 0.5;
    d.chimneys = 2;
    d.balconies = 0.8;
    d.bays = building.kind === 'block' ? 0.1 : 0.5;
    d.turret = r(11) < 0.36;
    d.setback = r(16) < 0.6 ? 2 + r(17) : 0;
    d.plant = 0.6;
    d.terrace = 0.5;
  } else if (type === 'fresh') {
    d.wall = tint(pick(r(8) < 0.3 ? MODERN : PLASTER, 9), 21);
    d.bay = 3 + 0.7 * r(13);
    d.shop = building.kind !== 'block' && r(10) < 0.5;
    d.awnings = 0.3;
    d.balconies = building.kind === 'office' ? 0.15 : 0.95;
    d.setback = floors >= 4 && r(16) < 0.6 ? 2 + 1.2 * r(17) : 0;
    d.plant = 0.6;
    d.terrace = 0.7;
    d.bands = r(23) < 0.4; // цветни оси, както при новите жилищни сгради
  } else if (type === 'tower') {
    d.wall = tint(pick(GLASS, 8), 9);
    d.style = KIND.glass;
    d.bay = 2.8;
    d.setback = floors >= 5 && r(16) < 0.35 ? 2.5 : 0;
    d.plant = 1.1;
    d.parapet = 0.9;
  } else if (type === 'public') {
    d.wall = tint(pick(STONE, 8), 9);
    d.style = floors <= 5 && r(12) < 0.65 ? KIND.classic : KIND.modern;
    d.bay = 3.1 + 0.6 * r(13);
    // Станция, зала или комплекс с начупен план не е с керемиди.
    d.pitched = r(14) < (old ? 0.85 : floors <= 3 ? 0.65 : 0.3) && (old || ring.length <= 14);
    d.tan = 0.4 + 0.12 * r(4);
    d.rise = 4.6;
    d.gable = r(18) < 0.2;
    d.chimneys = 1;
    d.dormers = old ? 0.35 : 0;
    d.plant = 0.6;
    d.terrace = 0.25;
    d.flag = floors >= 2 && r(27) < (building.kind === 'civic' ? 0.4 : 0.15);
    if (old && r(19) < 0.3) { d.roof = tint(pick(r(20) < 0.55 ? COPPER : SLATE, 22), 7); d.roofKind = KIND.seam; }
  } else if (type === 'villa') {
    d.wall = tint(pick(HOUSES, 8), 9);
    d.style = KIND.house;
    d.bay = 3 + 0.8 * r(13);
    d.pitched = r(14) < 0.95;
    d.tan = 0.55 + 0.2 * r(4);
    d.rise = 4;
    d.gable = r(18) < 0.55;
    d.chimneys = 1;
    d.dormers = floors >= 2 ? 0.22 : 0.08;
    d.balconies = floors >= 2 ? 0.3 : 0;
    d.parapet = 0.4;
    d.terrace = 0.6;
    if (r(19) < 0.06) d.roof = tint(pick(SLATE, 20), 7);
  } else if (type === 'panel') {
    d.fresh = r(22) < 0.55;
    d.wall = tint(pick(d.fresh ? FRESH : PANELS, 8), 9);
    d.style = KIND.panel;
    d.balconies = 0.9;
    d.plant = 1;
    d.parapet = 0.8;
  } else if (type === 'temple') {
    d.wall = tint(pick(TEMPLE, 8), 9);
    d.style = KIND.classic;
    d.bands = true; // сводести прозорци
    d.bay = 3 + 0.6 * r(13);
    d.pitched = d.wide = true;
    d.tan = 0.42 + 0.14 * r(4);
    d.rise = 5;
    d.eave = 0.4;
    d.gable = r(18) < 0.4;
    d.dome = tint(pick(DOMES, 20), 21);
    d.spire = r(22) < 0.3;
    if (r(19) < 0.4) { d.roof = d.dome; d.roofKind = KIND.seam; }
  } else if (type === 'hall') {
    d.wall = tint(pick(SHEDS, 8), 9);
    d.style = KIND.shed;
    d.bay = 4.5;
    d.pitched = r(14) < 0.6;
    d.wide = true;
    d.tan = 0.14 + 0.1 * r(4);
    d.rise = 3.4;
    d.eave = 0.2;
    d.gable = true;
    d.roof = tint(pick(METAL, 6), 7);
    d.roofKind = KIND.seam;
    d.plant = 0.5;
    d.parapet = 0.5;
  } else {
    d.wall = tint(pick(YARDS, 8), 9);
    d.style = KIND.plain;
    d.pitched = r(14) < 0.6 && size < 160;
    d.tan = 0.25 + 0.2 * r(4);
    d.rise = 2;
    d.eave = 0.25;
    d.gable = r(18) < 0.7;
    d.parapet = 0;
    d.roof = tint(pick(r(19) < 0.75 ? TILES : METAL, 6), 7);
    d.deck = tint(pick(FELT, 2), 3);
  }
  if (d.mansard) {
    d.roof = tint(pick(r(20) < 0.5 ? SLATE : TILES, 23), 7);
    if (r(24) < 0.16) { d.roof = tint(pick(COPPER, 20), 7); d.roofKind = KIND.seam; }
  }
  if (size > 700) d.deck = mix(d.deck, [226, 218, 202], 0.7); // голямата площ в ярък цвят би надвикала града
  if (['flats', 'fresh', 'tower', 'public'].includes(type) && r(25) < (size > 400 ? 0.2 : 0.1)) { d.lawn = true; d.deck = tint(pick(LAWNS, 26), 3); }
  d.trim = mix(d.wall, WHITE, 0.62);
  d.stone = mix(d.trim, DARK, 0.14);
  return d;
}
