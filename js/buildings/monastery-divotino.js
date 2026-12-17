// Дивотински манастир „Св. Троица“ — бяла църква с фенер и чардаци на каменен цокъл.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 14.2,
  // Църквата е западно от входната точка. Планът е сверен по OpenStreetMap 481638436.
  at: [23.1000245, 42.6823816],
  colors: { wall: '#efeee6', roof: '#ac644a', stone: '#9a8b78', trim: '#c49b77' },
  churches: [{
    box: [-0.65, -0.07, 15.6, 8.8, 4.65], roof: ['gable', 1.65],
    apses: [[7.12, -0.08, 1.58, 4.75, 3.8]],
    domes: [[3.25, 0, 5.82, 1.63, 2.35, 0.97, 8, 'shallow']], porch: [2.4, 2.8, 2.9],
  }],
  wings: [
    { from: [10.1, -7.0], to: [23.4, -23.9], depth: 10.2, gallery: true },
    { from: [26.0, -27.9], to: [38.2, -19.8], depth: 5.9, floors: 1, gallery: true },
  ],
};

export const view = { bearing: 230, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
