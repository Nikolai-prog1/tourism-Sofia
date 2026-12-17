// Лозенски манастир „Св. Спас“ — бяла църква с три купола, чардак и входна арка.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 3.8,
  // OpenStreetMap 453413709 потвърждава оста при липсващ запис в атласа.
  at: [23.522094, 42.5881798],
  colors: { wall: '#eee9de', roof: '#786b69', trim: '#cbad9b', stone: '#a89584' },
  churches: [{
    box: [-0.86, 0, 13.2, 8.25, 4.5], roof: ['gable', 1.56],
    apses: [[5.74, 0, 1.7, 4.2, 3.82]], portal: true,
    domes: [[-3.85, 0, 5.78, 1.16, 1.53, 0.75, 8], [0.15, 0, 5.86, 1.32, 1.79, 0.87, 8],
      [3.95, 0, 5.75, 1.12, 1.51, 0.69, 8]],
  }],
  wings: [{ from: [-23.0, 12.7], to: [-20.5, -0.3], depth: 8.6, gallery: true }],
  fences: [{ points: [[-23.5, -7.4], [-17.2, -16.9], [-6.7, -17.5]], h: 2,
    gate: { edge: 0, width: 2.75, height: 3.44 } }],
};

export const view = { bearing: 219, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
