// Кокаленски манастир „Св. Архангел Михаил“ — църква и арковидна порта с бяла ограда.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 2.7,
  colors: { wall: '#dbceb4', roof: '#986149', trim: '#a78e74', wood: '#613e29' },
  churches: [{
    box: [-0.77, -0.17, 15.47, 7.62, 4.1], roof: ['gable', 1.72], openings: 3,
    apses: [[6.96, -0.21, 2.13, 5.12, 3.22]], porch: [0.6, 2.2, 2.4], portal: true,
  }],
  wings: [{ from: [-16.7, -2.0], to: [-32.1, -2.1], depth: 5.7, floors: 1, gallery: true }],
  fences: [{ points: [[22, -9.5], [25.0, 10.5], [17.8, 24.7]], h: 2.1,
    gate: { edge: 0, width: 4.8, height: 3.78 }, thickness: 0.39 }],
};

export const view = { bearing: 115, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
