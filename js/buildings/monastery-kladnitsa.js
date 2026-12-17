// Кладнишки манастир „Св. Николай“ — ниски каменни обеми и дървен чардак.
import { buildMonastery } from './monastery-kit.js?v=6785295';

const spec = {
  axis: 20.4,
  // Сградите са южно от точката на слоя. Планът е сверен по OpenStreetMap 507294417 и 507294416.
  at: [23.1953737, 42.5689738],
  colors: { wall: '#e6ded2', stone: '#a89a87', roof: '#9a6147', wood: '#775439', trim: '#c2b49d' },
  churches: [{
    box: [-0.5, 0, 14.8, 7.8, 3.58], roof: ['gable', 1.63],
    apses: [[6.9, 0, 1.1, 3.6, 2.76]], openings: 2, style: 'square',
  }],
  wings: [{ from: [-28.4, -3.2], to: [-12.1, -3.7], depth: 8.3, gallery: true, height: 4.7 }],
};

export const view = { bearing: 188, pitch: 59, maxZoom: 18.9 };
export const build = (footprint) => buildMonastery(footprint, spec);
