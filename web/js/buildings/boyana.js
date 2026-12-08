// Боянска църква — западна пристройка от XIX в., двуетажна част от XIII в. и източен храм.
import { Parts, placed, window } from './kit.js';

const AXIS = -8;
const ANCHOR = [23.2662286, 42.644644];
const palette = {
  stone: '#aba492', brick: '#a86648', mortar: '#ccaa8b', roof: '#915239',
  glass: '#383c3d', trim: '#b78b66', wood: '#66503b', iron: '#534b40',
};

function bay(P, x0, x1, south, north, h, rise, wall) {
  P.box(wall, (x0 + x1) / 2, (south + north) / 2, 0, x1 - x0, north - south, h);
  for (const [x, a, b] of [[x0, north, south], [x1, south, north]]) {
    P.wall([x, a], [x, b]).gable(wall, Math.abs(b - a) / 2, h, north - south, rise, -0.02, 0.06);
  }
  P.gableRoof('roof', (x0 + x1) / 2, (south + north) / 2, h, x1 - x0 + 0.4, north - south + 0.49, rise);
}

function brickBands(f, height, pitch) {
  for (let z = pitch; z < height - 0.12; z += pitch) {
    f.box('mortar', f.length / 2, 0.012, z, f.length, 0.032, 0.034);
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  bay(P, -9.13, -1.88, -4.25, 3.68, 5.85, 1.65, 'stone');
  bay(P, -1.88, 3.38, -3.4, 2.12, 6.76, 1.33, 'brick');
  bay(P, 3.38, 9.09, -3.46, 2.15, 4.65, 1.42, 'brick');
  bay(P, -0.5, 2.37, -3.47, 2.19, 7.18, 1.08, 'brick');
  P.dome('brick', 6.0, -0.64, 5.14, 1.56, 1.48, [[1, 0], [1, 1], [0, 1]], 8, Math.PI / 8);
  P.dome('roof', 6.0, -0.64, 6.62, 1.77, 0.66, [[1, 0], [0.83, 0.32], [0.49, 0.72], [0, 1]], 8, Math.PI / 8);
  P.box('iron', 6.0, -0.64, 7.27, 0.08, 0.08, 0.45);
  P.box('iron', 6.0, -0.64, 7.56, 0.29, 0.08, 0.07);
  // Полукръглата апсида е прикрепена към източния край на наоса.
  const apse = Array.from({ length: 13 }, (_, i) => {
    const theta = Math.PI * (i / 12 - 0.5);
    return [9.07 + 1.33 * Math.cos(theta), -0.65 + 1.31 * Math.sin(theta)];
  });
  P.prism('brick', [apse], 0, 3.73);
  P.dome('roof', 9.02, -0.65, 3.74, 1.52, 0.48, [[1, 0], [0.54, 0.65], [0, 1]], 24);
  const west = P.wall([-9.13, 3.68], [-9.13, -4.25]);
  brickBands(west, 5.8, 0.47);
  west.box('wood', west.length / 2, 0.065, 0.13, 1.2, 0.13, 2.04);
  window(west, west.length / 2, 4.2, 0.63, 1.05, { top: 'arch', sill: false });
  const annex = P.wall([-9.13, -4.25], [-1.88, -4.25]);
  brickBands(annex, 5.8, 0.47);
  window(annex, 1.58, 4.05, 0.8, 1.33, { sill: false });
  for (const f of [
    P.wall([-1.88, -3.4], [3.38, -3.4]), P.wall([3.38, 2.12], [-1.88, 2.12]),
    P.wall([3.38, -3.46], [9.09, -3.46]), P.wall([9.09, 2.15], [3.38, 2.15]),
  ]) {
    brickBands(f, 4.6, 0.28);
    for (const u of [f.length * 0.29, f.length * 0.74]) {
      f.arch('trim', u, 1.28, 1.28, 2.4, 0.01, 0.08);
      f.arch('brick', u, 1.32, 1.04, 2.18, 0.093, 0.03);
      f.arch('glass', u, 2.03, 0.26, 0.81, 0.12, 0.022);
    }
  }
  const upper = P.wall([-1.88, -3.4], [3.38, -3.4]);
  upper.arch('trim', 1.42, 3.56, 1.19, 2.82, 0.04, 0.11);
  upper.box('wood', 1.42, 0.17, 3.57, 0.87, 0.12, 1.78);
  P.box('wood', -0.5, -4.1, 3.46, 1.75, 1.35, 0.21);
  for (let i = 0; i < 13; i++) {
    const x = -6.21 + i * 0.38, z = (i + 1) * 0.266;
    P.box('wood', x, -4.35, z - 0.11, 0.46, 1.08, 0.13);
    if (i % 3 === 0) P.box('iron', x, -4.89, z, 0.052, 0.052, 0.83);
  }
  P.rod('wood', [-6.37, -4.76, 0.12], [-1.38, -4.76, 3.44], 0.083);
  P.rod('wood', [-6.37, -3.94, 0.12], [-1.38, -3.94, 3.44], 0.083);
  P.rod('iron', [-6.23, -4.89, 1.1], [-1.58, -4.89, 4.28], 0.033);
  P.rod('iron', [-1.58, -4.89, 4.28], [0.34, -4.89, 4.28], 0.033);

  const model = placed(AXIS, P);
  const [lon, lat] = footprint.at;
  const metres = Math.PI / 180 * 6378137;
  model.children[0].position.set(
    (ANCHOR[0] - lon) * metres * Math.cos(lat * Math.PI / 180), (ANCHOR[1] - lat) * metres, 0,
  );
  model.userData.height = 9;
  return model;
}

export const view = { bearing: 30, pitch: 59, maxZoom: 19.0 };
