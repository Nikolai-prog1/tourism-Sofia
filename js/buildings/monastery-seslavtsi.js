// Сеславски манастир „Св. Николай Мирликийски“ — еднокорабна църква с измазани фронтони.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -14.2,
  colors: { wall: '#e2d7c6', stone: '#a99680', roof: '#985941', trim: '#c1ab92' },
  churches: [{
    box: [-0.14, -0.14, 14.05, 6.49, 4.22], roof: ['gable', 1.73],
    apses: [[6.89, -0.36, 1.41, 4.5, 3.26]], style: 'square', openings: 2, portal: true,
    material: 'wall',
  }],
};

export const view = { bearing: 222, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
