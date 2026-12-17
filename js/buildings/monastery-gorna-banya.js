// Горнобански манастир „Св. св. Кирил и Методий“ — каменен храм и нисък входен навес.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -49,
  // Ос по групата кадастрални сгради 68134.4197.5. Височината е приблизителна.
  at: [23.185837, 42.6507079],
  colors: { wall: '#b8aa96', stone: '#9b8d7b', roof: '#747d7d', trim: '#be9e83', wood: '#674e36' },
  churches: [{
    box: [-0.65, 0, 16.4, 8.2, 4.6], roof: ['gable', 1.36], material: 'stone', course: 0.56,
    apses: [[7.55, -0.05, 1.65, 4.65, 3.63]], porch: [1.6, 2.4, 2.55],
    style: 'square', openings: 3, portal: true,
  }],
};

export const view = { bearing: 224, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
