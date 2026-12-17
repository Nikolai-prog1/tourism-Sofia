// Горнобогровски манастир „Св. Георги Победоносец“ — параклисът при камъка и дворната порта.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 8.0,
  colors: { wall: '#e3dcce', stone: '#ae9b87', trim: '#cabaa1', roof: '#915f45' },
  churches: [
    { box: [-0.42, 0.1, 4.25, 3.78, 2.52], roof: ['gable', 0.83],
      apses: [[1.7, 0.12, 0.86, 2, 1.93]], openings: 0, style: 'square' },
    { box: [-14.2, -11.0, 11, 5.15, 3.45], roof: ['gable', 1.35], openings: 2, ridgeCross: true },
  ],
  fences: [{ points: [[-23.5, -5.0], [-4.5, -5.0]], h: 2.05,
    gate: { edge: 0, at: 0.45, width: 3.4, height: 2.95 } }],
};

export const view = { bearing: 20, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
