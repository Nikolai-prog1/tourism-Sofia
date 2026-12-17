// Кремиковски манастир „Св. Георги“ — старият каменен храм и новата църква с куполи.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 5.6,
  // OpenStreetMap 743092823 и 743087829: църквите са южно от входа.
  at: [23.5071296, 42.7969283],
  colors: { wall: '#e4bf79', roof: '#a65742', trim: '#d3a87c', stone: '#b29e8a' },
  churches: [
    { box: [-1, 0, 21.1, 10.5, 5.7], roof: ['gable', 2.6], portal: true,
      apses: [[9.55, 0, 2.15, 6.2, 4.75]],
      domes: [[1.25, 0, 7.1, 2.35, 2.45, 1.34, 8], [-7.4, 0, 7.86, 1.43, 1.35, 0.91, 8]],
      blindArches: true, openings: 4 },
    { box: [33.7, 11.85, 14.2, 7.1, 3.85], roof: ['gable', 1.45], material: 'stone',
      apses: [[40.8, 12, 1.36, 4.2, 3.23]], openings: 2, course: 0.54, style: 'square' },
  ],
  wings: [{ from: [22.5, -12.9], to: [40.1, -5.7], depth: 8.0, height: 5.7, gallery: true, arcade: true }],
};

export const view = { bearing: 202, pitch: 59, maxZoom: 18.35 };
export const build = (footprint) => buildMonastery(footprint, spec);
