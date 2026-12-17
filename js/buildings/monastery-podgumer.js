// Подгумерски манастир „Св. Димитър“ — запазеното дълго крило и условен исторически обем на храма.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -8.6,
  // Кадастралният контур е на крилото. Старата църква е под защитно покритие.
  colors: { wall: '#d4c8b3', stone: '#9c8b75', roof: '#837265', trim: '#b3a68e' },
  churches: [{
    box: [5.45, -24.7, 8.95, 5.65, 3.35], roof: ['gable', 1.38], openings: 1,
    apses: [[9.93, -24.7, 1.25, 3.55, 2.61]], material: 'stone', style: 'square',
  }],
  wings: [{ from: [-40.5, -3.5], to: [38.0, -3.5], depth: 7.3, height: 4.8, gallery: true }],
};

export const view = { bearing: 208, pitch: 59, maxZoom: 18.35 };
export const build = (footprint) => buildMonastery(footprint, spec);
