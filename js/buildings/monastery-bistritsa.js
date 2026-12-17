// Бистришки манастир „Св. Петка“ — храм „Св. пророк Илия“.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 1.3,
  colors: { wall: '#eae2d4', roof: '#a7543a', trim: '#c4b397' },
  churches: [{
    box: [-0.75, 0.39, 11.8, 5.14, 3.65], roof: ['gable', 1.38],
    apses: [[5.09, 0.47, 1.78, 4.85, 2.92]], style: 'square',
    openings: 3, porch: [0.8, 1.65, 2.35],
  }],
  belfries: [{ box: [-4.6, 0.4, 1.62, 1.7, 4.42, 0.25, 1.16, 0.56], style: 'dome' }],
  wings: [{ from: [-21.9, -2.8], to: [-21.4, -13.3], depth: 9.1, floors: 1 }],
};

export const view = { bearing: 225, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
