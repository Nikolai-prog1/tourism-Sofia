// Буховски манастир „Св. Мария Магдалина“ — ниска измазана църква и навес до разкопките.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: -13,
  // КАИС 07140.8111.224.1 е северно от точката на входа.
  at: [23.5557684, 42.7711905],
  colors: { wall: '#eee8db', roof: '#9e5337', trim: '#b8a790', stone: '#b09e8a', wood: '#3e3930' },
  churches: [{ box: [-0.45, 0, 11.0, 5.55, 3.35], roof: ['hip', 1.45], style: 'square', openings: 2 }],
  wings: [{ from: [-29.5, -29.2], to: [-27.7, -15.2], depth: 7.5, floors: 1, gallery: true }],
};

export const view = { bearing: 215, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
