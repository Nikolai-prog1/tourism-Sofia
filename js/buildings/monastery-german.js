// Германски манастир „Св. Иван Рилски“ — каменна църква, бял притвор и дървена камбанария.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -6.2,
  colors: { wall: '#f0eadd', stone: '#b39778', roof: '#a95134', trim: '#be927b' },
  churches: [
    { box: [1.01, -0.34, 11.14, 8.3, 5.25], roof: ['gable', 1.82], door: false, material: 'stone',
      course: 0.68, apses: [[6.57, -0.35, 2.19, 4.8, 4.32]], ridgeCross: true },
    { box: [-6.43, -0.24, 3.64, 8.13, 3.58], roof: ['gable', 1.25], openings: 1, style: 'square' },
  ],
  belfries: [{ box: [-14.75, 2.4, 2.18, 2.03, 0, 0.15, 2.8, 0.7], style: 'gable' }],
};

export const view = { bearing: 205, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
