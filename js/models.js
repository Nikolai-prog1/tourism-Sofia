// Архитектурно описание на всеки храм за стилизирания модел (temple.js).
import { view as boyanaView } from './buildings/boyana.js?v=6785295';
import { view as rotundaView } from './buildings/rotunda.js?v=6785295';
import { view as sedmochislenitsiView } from './buildings/sedmochislenitsi.js?v=6785295';

// По-висок изглед към Ротондата, за да се вижда през двора на Президентството.
export const templeViews = {
  1311: boyanaView,
  2757: sedmochislenitsiView,
  2759: rotundaView,
};
// Контурът винаги е от кадастъра. Тук са само белезите, които го правят разпознаваем:
// куполи, барабани, камбанарии, минарета, материали. Мерките са приблизителни (м).
//
// at: [u, v] — дял от дължината (u, +0.5 = изток/олтар) и ширината (v) на контура.
// z: височина на основата. r: радиус на купола. drum: височина на барабана. rot: завъртане (рад).
// apses: полукръгли апсиди с полукупол. porticos: портици с колони (лицето гледа навън по -u, ако rot = 0).
// shape: hemi | onion | helmet | ottoman.  color: gold | green | lead | tile.

const cross = (h, color = 'lead', ridge) => ({ type: 'gable', h, color, ...(ridge && { ridge }) });

const MODELS = {
  // Храм-паметник „Св. Александър Невски“: златен централен купол (~45 м), камбанария ~53 м
  2276: {
    wall: 'cream', wallH: 14, capColor: 'green',
    blocks: [
      { at: [0.03, 0], size: [0.7, 0.34], h: 22, roof: cross(4, 'green') },
      { at: [0.06, 0], size: [0.34, 0.76], h: 22, roof: cross(4, 'green', 'v') },
    ],
    domes: [
      { at: [0.06, 0], z: 24, r: 9.5, drum: 8, shape: 'hemi', color: 'gold', sides: 16 },
      { at: [0.21, 0.18], z: 22, r: 3, drum: 3.5, color: 'green' },
      { at: [0.21, -0.18], z: 22, r: 3, drum: 3.5, color: 'green' },
      { at: [-0.1, 0.18], z: 22, r: 3, drum: 3.5, color: 'green' },
      { at: [-0.1, -0.18], z: 22, r: 3, drum: 3.5, color: 'green' },
      { at: [0.4, 0], z: 14, r: 5, shape: 'helmet', color: 'green', finial: 'none' },
    ],
    towers: [{ at: [-0.36, 0], w: 9, h: 42, top: { shape: 'hemi', color: 'gold', r: 3.6, drum: 3.5 } }],
    apses: [
      { at: [0.43, 0], r: 8, h: 15, color: 'green' },
      { at: [0.06, 0.43], rot: Math.PI / 2, r: 6.5, h: 14, color: 'green' },
      { at: [0.06, -0.43], rot: -Math.PI / 2, r: 6.5, h: 14, color: 'green' },
    ],
    porticos: [
      { at: [-0.46, 0], depth: 5, width: 24, h: 9, cols: 6, color: 'green' },
      { at: [0.06, 0.46], rot: -Math.PI / 2, depth: 4, width: 12, h: 8, cols: 4, color: 'green' },
      { at: [0.06, -0.46], rot: Math.PI / 2, depth: 4, width: 12, h: 8, cols: 4, color: 'green' },
    ],
  },
  // Катедрален храм „Св. Неделя“: кръстокуполен, купол ~31 м, камбанария на запад
  2678: {
    wall: 'cream', wallH: 13, capColor: 'lead',
    blocks: [
      { at: [0.05, 0], size: [0.75, 0.38], h: 17, roof: cross(3) },
      { at: [0.05, 0], size: [0.34, 0.95], h: 17, roof: cross(3, 'lead', 'v') },
    ],
    domes: [{ at: [0.05, 0], z: 18.5, r: 6.5, drum: 4.5, color: 'green' }],
    towers: [{ at: [-0.41, 0], w: 7, h: 23, top: { shape: 'hemi', color: 'green', r: 2.8, drum: 2.4 } }],
    apses: [{ at: [0.44, 0], r: 6, h: 12, color: 'lead' }],
    porticos: [{ at: [0.05, 0.47], rot: -Math.PI / 2, depth: 3, width: 9, h: 8, cols: 4 }, { at: [0.05, -0.47], rot: Math.PI / 2, depth: 3, width: 9, h: 8, cols: 4 }],
  },
  // Руската църква „Св. Николай Чудотворец“: пет златни луковици, зелени покриви
  2758: {
    wall: 'white', wallH: 8, capColor: 'green',
    blocks: [{ at: [0.1, 0], size: [0.45, 0.66], h: 11, roof: { type: 'hip', h: 1.5, color: 'green' } }],
    domes: [
      { at: [0.1, 0], z: 12, r: 2.4, drum: 4.5, shape: 'onion', color: 'gold', sides: 12, wall: 'white' },
      { at: [0.23, 0.22], z: 11.5, r: 1.3, drum: 2.6, shape: 'onion', color: 'gold', sides: 8 },
      { at: [0.23, -0.22], z: 11.5, r: 1.3, drum: 2.6, shape: 'onion', color: 'gold', sides: 8 },
      { at: [-0.03, 0.22], z: 11.5, r: 1.3, drum: 2.6, shape: 'onion', color: 'gold', sides: 8 },
      { at: [-0.03, -0.22], z: 11.5, r: 1.3, drum: 2.6, shape: 'onion', color: 'gold', sides: 8 },
    ],
    towers: [{ at: [-0.38, 0], w: 4.5, h: 13, top: { shape: 'tent', color: 'green', h: 6.5, cap: { r: 0.9, shape: 'onion', color: 'gold' } } }],
    apses: [{ at: [0.42, 0], r: 3, h: 7, color: 'green' }],
  },
  // Базилика „Св. София“: червена тухла, кръстовиден план, нисък купол над средокръстието
  1323: {
    wall: 'brick', wallH: 9, capColor: 'tile',
    blocks: [
      { at: [-0.04, 0], size: [0.98, 0.36], h: 13, roof: cross(4, 'tile') },
      { at: [0.24, 0], size: [0.2, 0.98], h: 13, roof: cross(4, 'tile', 'v') },
    ],
    domes: [{ at: [0.24, 0], z: 15, r: 4.6, drum: 4, shape: 'helmet', color: 'tile', sides: 8, wall: 'brick' }],
    apses: [{ at: [0.45, 0], r: 5.5, h: 10, color: 'tile' }],
  },
  // Ротондата „Св. Георги“: цилиндър от тухла с купол сред руините
  2759: {
    wall: 'brick', wallH: 2.5, capColor: 'brick', finial: 'none',
    domes: [{ atLocal: [2, -0.9], z: 0, r: 7.2, drum: 10.5, shape: 'helmet', color: 'tile', sides: 28, wall: 'brick' }],
  },
  // Джамия „Баня Баши“: голям оловен купол, минаре, портик с малки куполи
  2679: {
    wall: 'stonebrick', wallH: 9, capColor: 'lead', finial: 'crescent',
    domes: [
      { at: [0.05, 0], z: 9, r: 7, drum: 2.4, shape: 'ottoman', color: 'lead', sides: 8 },
      { at: [-0.43, -0.28], z: 6.5, r: 1.8, drum: 0.6, shape: 'hemi', color: 'lead', finial: 'none' },
      { at: [-0.43, 0], z: 6.5, r: 1.8, drum: 0.6, shape: 'hemi', color: 'lead', finial: 'none' },
      { at: [-0.43, 0.28], z: 6.5, r: 1.8, drum: 0.6, shape: 'hemi', color: 'lead', finial: 'none' },
    ],
    minarets: [{ at: [-0.47, 0.47], r: 1.3, h: 27 }],
    porticos: [{ at: [-0.44, 0], depth: 3.6, width: 15, h: 6.3, cols: 5, pediment: false, color: 'lead' }],
  },
  // Софийската синагога: мавритански стил, централен купол ~31 м, кулички по ъглите
  1322: {
    wall: 'ochre', wallH: 15, capColor: 'lead', finial: 'none',
    domes: [{ at: [0.04, 0], z: 15, r: 10, drum: 6, shape: 'hemi', color: 'green', sides: 8 }],
    towers: [
      { at: [-0.45, 0.43], w: 3.2, h: 19, top: { shape: 'hemi', color: 'green', r: 1.4, drum: 1.2 } },
      { at: [-0.45, -0.43], w: 3.2, h: 19, top: { shape: 'hemi', color: 'green', r: 1.4, drum: 1.2 } },
      { at: [0.45, 0.43], w: 3.2, h: 17, top: { shape: 'hemi', color: 'green', r: 1.4, drum: 1.2 } },
      { at: [0.45, -0.43], w: 3.2, h: 17, top: { shape: 'hemi', color: 'green', r: 1.4, drum: 1.2 } },
    ],
    porticos: [{ at: [-0.48, 0], depth: 3, width: 10, h: 9, cols: 4, color: 'green' }],
  },
  // Католическата катедрала „Св. Йосиф“: светъл кораб на два ската и висока камбанария
  1315: {
    wall: 'white', wallH: 12, roof: { type: 'gable', h: 6, color: 'lead', inset: 0.88 },
    towers: [{ at: [-0.42, 0.36], w: 5, h: 27, top: { shape: 'pyramid', color: 'lead', h: 6 } }],
    porticos: [{ at: [-0.48, -0.08], depth: 3.5, width: 9, h: 8, cols: 4 }],
  },
  // „Св. Параскева“: голям кръстокуполен храм, централен и четири малки купола
  2321: {
    wall: 'ochre', wallH: 11, capColor: 'lead',
    blocks: [
      { at: [0, 0], size: [0.95, 0.38], h: 16, roof: cross(3) },
      { at: [0, 0], size: [0.38, 0.95], h: 16, roof: cross(3, 'lead', 'v') },
    ],
    domes: [
      { at: [0.02, 0], z: 17.5, r: 6, drum: 6, color: 'green' },
      { at: [0.25, 0.26], z: 11, r: 2.4, drum: 3, color: 'green' },
      { at: [0.25, -0.26], z: 11, r: 2.4, drum: 3, color: 'green' },
      { at: [-0.25, 0.26], z: 11, r: 2.4, drum: 3, color: 'green' },
      { at: [-0.25, -0.26], z: 11, r: 2.4, drum: 3, color: 'green' },
    ],
    apses: [
      { at: [0.44, 0], r: 5.5, h: 13, color: 'green' },
      { at: [0, 0.44], rot: Math.PI / 2, r: 5, h: 13, color: 'green' },
      { at: [0, -0.44], rot: -Math.PI / 2, r: 5, h: 13, color: 'green' },
    ],
  },
  // „Св. Седмочисленици“: бивша Черна джамия, голям купол и камбанария, добавена по-късно
  2757: {
    wall: 'stone', wallH: 11, capColor: 'lead',
    domes: [{ at: [0.1, 0], z: 11, r: 8.5, drum: 2.5, shape: 'ottoman', color: 'lead', sides: 8 }],
    towers: [{ at: [-0.41, 0], w: 5, h: 21, top: { shape: 'hemi', color: 'lead', r: 2, drum: 2 } }],
    porticos: [{ at: [-0.47, 0.15], depth: 3, width: 8, h: 6, cols: 4, pediment: false }],
  },
  // „Св. Николай Софийски“: неовизантийски, купол и камбанария
  3128: {
    wall: 'stripes', wallH: 10, capColor: 'tile',
    blocks: [
      { at: [0.05, 0], size: [0.8, 0.36], h: 13, roof: cross(3, 'tile') },
      { at: [0.08, 0], size: [0.34, 0.9], h: 13, roof: cross(3, 'tile', 'v') },
    ],
    domes: [{ at: [0.08, 0], z: 14.5, r: 5, drum: 5, color: 'green' }],
    towers: [{ at: [-0.4, 0], w: 6, h: 22, top: { shape: 'hemi', color: 'green', r: 2.3, drum: 2 } }],
    apses: [{ at: [0.44, 0], r: 4.5, h: 9, color: 'tile' }],
  },
  // „Св. св. Кирил и Методий“
  2761: {
    wall: 'cream', wallH: 9, capColor: 'lead',
    blocks: [
      { at: [0.05, 0], size: [0.8, 0.38], h: 12, roof: cross(2.5) },
      { at: [0.08, 0], size: [0.34, 0.9], h: 12, roof: cross(2.5, 'lead', 'v') },
    ],
    domes: [{ at: [0.08, 0], z: 13.5, r: 4.3, drum: 4.5, color: 'green' }],
    towers: [{ at: [-0.4, 0], w: 5, h: 18, top: { shape: 'hemi', color: 'green', r: 1.9, drum: 1.8 } }],
    apses: [{ at: [0.44, 0], r: 4.2, h: 8, color: 'lead' }],
  },
  // Румънската църква „Св. Троица“
  1310: {
    wall: 'white', wallH: 8, roof: { type: 'gable', h: 3.5, color: 'lead', inset: 0.86 },
    domes: [{ at: [0.15, 0], z: 9, r: 2.6, drum: 3.5, color: 'lead' }],
    towers: [{ at: [-0.4, 0], w: 4, h: 16, top: { shape: 'tent', color: 'lead', h: 4.5 } }],
    apses: [{ at: [0.45, 0], r: 3.2, h: 7, color: 'lead' }],
  },
  // Храм „Св. вмчк. Георги Победоносец“
  1321: {
    wall: 'cream', wallH: 6.5, roof: { type: 'gable', h: 3, color: 'tile', inset: 0.9 },
    domes: [{ at: [0.15, 0], z: 7.5, r: 2, drum: 2.5, color: 'lead' }],
    towers: [{ at: [-0.42, 0], w: 3, h: 10, top: { shape: 'pyramid', color: 'tile', h: 2.2 } }],
    apses: [{ at: [0.45, 0], r: 2.4, h: 5.5, color: 'tile' }],
  },
  // „Св. Андрей Първозвани“
  2756: {
    wall: 'white', wallH: 7, roof: { type: 'gable', h: 3, color: 'tile', inset: 0.88 },
    domes: [{ at: [0.12, 0], z: 8.5, r: 2.6, drum: 3, color: 'green' }],
    towers: [{ at: [-0.42, 0], w: 3.6, h: 14, top: { shape: 'hemi', color: 'green', r: 1.5, drum: 1.4 } }],
    apses: [{ at: [0.45, 0], r: 3, h: 6, color: 'tile' }],
  },
  // Храм „Преображение Господне“, Лозенец
  1324: {
    wall: 'cream', wallH: 8, roof: { type: 'gable', h: 3.5, color: 'lead', inset: 0.86 },
    domes: [{ at: [0.2, 0], z: 9.5, r: 3.2, drum: 4, color: 'gold' }],
    towers: [{ at: [-0.43, 0], w: 4.2, h: 20, top: { shape: 'hemi', color: 'gold', r: 1.7, drum: 1.6 } }],
    apses: [{ at: [0.45, 0], r: 3.2, h: 7, color: 'lead' }],
  },
  // Боянската църква: малка средновековна, тухла и камък, два обема
  1311: {
    wall: 'brick', wallH: 5.5, roof: { type: 'gable', h: 2.2, color: 'tile', inset: 0.92 },
    blocks: [{ at: [-0.25, 0], size: [0.48, 0.95], h: 7.5, wall: 'stonebrick', roof: cross(2.4, 'tile') }],
    domes: [{ at: [0.22, 0], z: 6.5, r: 1.7, drum: 2.8, shape: 'helmet', color: 'tile', sides: 8, wall: 'brick' }],
    apses: [{ at: [0.46, 0], r: 1.8, h: 4.5, color: 'tile' }],
  },
  // „Св. Петка Самарджийска“: малка, полувкопана в подлеза
  2760: {
    wall: 'stonebrick', wallH: 3, roof: { type: 'gable', h: 1.5, color: 'tile', inset: 0.95 },
    domes: [{ at: [0.15, 0], z: 3.6, r: 1.5, drum: 1.2, shape: 'helmet', color: 'tile', sides: 8, wall: 'brick' }],
  },
};

/** Описание за храм без собствено: по вероизповеданието и размера на контура. */
function generic(t, F) {
  const big = F.L > 30;
  if (t.faith === 'islam') {
    return { wall: 'stone', wallH: 8, capColor: 'lead', finial: 'crescent',
      domes: [{ at: [0, 0], z: 8, r: Math.min(F.W * 0.35, 8), drum: 2, shape: 'ottoman', color: 'lead', sides: 8 }],
      minarets: [{ at: [-0.46, 0.46], r: 1.2, h: 22 }] };
  }
  return {
    wall: 'cream', wallH: big ? 10 : 7, roof: { type: 'gable', h: 3, color: 'tile', inset: 0.88 },
    domes: [{ at: [0.15, 0], z: big ? 11.5 : 8.5, r: Math.min(F.W * 0.18, 5), drum: 3, color: 'green' }],
    towers: F.L > 16 ? [{ at: [-0.42, 0], w: Math.min(F.W * 0.3, 5), h: big ? 20 : 13, top: { shape: 'hemi', color: 'green' } }] : [],
    apses: [{ at: [0.45, 0], r: Math.min(F.W * 0.2, 4), h: big ? 8 : 5.5, color: 'tile' }],
  };
}

export function specFor(t, F) {
  return MODELS[t.id] || generic(t, F);
}
