// Обрадовски манастир „Св. Мина“ — наос, съседен параклис и камбанария с ниско кубе.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -16.5,
  colors: { wall: '#eee2ce', stone: '#b1a294', roof: '#ad674c', trim: '#c59483' },
  churches: [
    { box: [-2.46, 4.05, 13.58, 6.06, 4.45], roof: ['gable', 1.55], portal: true,
      apses: [[4.33, 4.14, 1.6, 4.3, 3.6], [4.1, -0.78, 1.46, 2.93, 2.73]] },
    { box: [0.61, -5.92, 9.13, 7.79, 3.37], roof: ['hip', 1.36], openings: 2,
      apses: [[5.07, -7.16, 3.27, 5.2, 3.09]], door: false },
  ],
  belfries: [{ box: [-5.98, 4.92, 3.08, 3.01, 4.63, 0.87, 2.27, 1.23], style: 'dome' }],
  wings: [{ from: [4.0, -28.8], to: [-26.7, -26.9], depth: 6.5, gallery: true }],
  fences: [{ points: [[-15, -12], [-15, 8]], h: 1.9, gate: { edge: 0, width: 4.4, height: 3.3 } }],
};

export const view = { bearing: 235, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
