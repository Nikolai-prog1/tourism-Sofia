// Драгалевски манастир — двете долепени църкви и многоетажното крило с аркади.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -13.7,
  colors: { wall: '#eee8dd', stone: '#a39784', trim: '#b8a891', roof: '#a45136' },
  churches: [
    { box: [-0.5, -3.1, 13.2, 5.66, 4.35], roof: ['gable', 1.7], material: 'stone',
      openings: 2, course: 0.48, apses: [[6.7, -3.8, 0.7, 3, 3.45]] },
    { box: [-0.55, 3.2, 13.4, 6.3, 5.25], roof: ['gable', 1.88], material: 'wall',
      openings: 2, portal: true, apses: [[6.15, 1.9, 1.0, 3.0, 4.25]], ridgeCross: true },
  ],
  wings: [
    { from: [31.2, -19.2], to: [20.8, 10.1], depth: 12.2, floors: 3, gallery: true, arcade: true },
  ],
  belfries: [{ box: [11.8, -21.4, 3, 3, 0, 3.25, 2.4, 1.25] }],
};

export const view = { bearing: 218, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
