// Земенски манастир „Св. Йоан Богослов“ — кубичният храм с три плитки арки и нисък купол.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -19.5,
  // Планът извън столичния кадастрален атлас е сверен по OpenStreetMap 206265402.
  at: [22.7384963, 42.4674376],
  colors: { wall: '#bdab95', stone: '#a49783', roof: '#8f755b', trim: '#a79580', wood: '#6b5140' },
  churches: [{
    box: [0, 0, 9.5, 9.45, 6.8], roof: ['hip', 0.91],
    domes: [[0, 0, 7.0, 2.06, 2.72, 0.6, 12, 'shallow']],
    blindArches: true, openings: 3, course: 0.77, portal: true,
  }],
  wings: [{ from: [-33.1, 19.8], to: [19.1, 36.0], depth: 10, gallery: true, height: 4.9 }],
};

export const view = { bearing: 220, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
