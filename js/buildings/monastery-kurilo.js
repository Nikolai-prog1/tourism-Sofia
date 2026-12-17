// Курилски манастир „Св. Иван Рилски“ — храм с полукръгла апсида и два притвора.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -14,
  // КАИС 00357.5248.3.38 при действителния манастирски двор.
  at: [23.3684909, 42.8291535],
  colors: { wall: '#d2bc9e', stone: '#ab967d', trim: '#ad735a', roof: '#9d5137' },
  churches: [
    { box: [2.4, 0, 8.7, 7.6, 4.2], roof: ['gable', 1.44], openings: 3, door: false,
      blindArches: true, course: 0.61, apses: [[6.75, 0, 1.35, 4.25, 3.42]] },
    { box: [-3.88, 0, 3.86, 7.42, 3.89], roof: ['gable', 1.28], openings: 1, door: false },
    { box: [-6.91, 0, 2.2, 7.2, 3.15], roof: ['gable', 1.18], openings: 0, portal: true },
  ],
  wings: [{ from: [3.1, -4.9], to: [7.1, -25.7], depth: 11.0, gallery: true }],
};

export const view = { bearing: 204, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
