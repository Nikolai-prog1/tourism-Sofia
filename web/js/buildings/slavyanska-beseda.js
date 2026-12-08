// Хотел и театър „Славянска беседа“ (Асен Михайловски и Георги Апостолов), ул. „Славянска“ 3 /
// ул. „Г. С. Раковски“ 102, кадастрален контур 68134.100.135.1. Светложълти фасади с бял декор
// към двете улици („Раковски“ на изток, +X; „Славянска“ на юг, −Y) и ъглова кръгла кула на
// кръстовището: еркер по етажите, белведере с колони, черен купол и скулптура отгоре.
// По снимка 01 (единствената; кулата и цветът на фасадата се виждат ясно).
import * as THREE from 'three';
import { Parts, band, bays, localPlan, outline, placed, window } from './kit.js';

const AXIS = -38.1;
export const view = { bearing: 330, pitch: 55, maxZoom: 18.6 };

const palette = {
  wall: '#e8d08f', trim: '#f3eee2', shade: '#d6bd7d', base: '#cbb48b', roof: '#5f6266',
  dome: { color: '#2e3134', metalness: 0.45, roughness: 0.45 }, bronze: { color: '#4a4a46', metalness: 0.5, roughness: 0.5 },
  opening: '#2f2b27', glass: { color: '#36434a', roughness: 0.3 },
};

const H = 19.2;
const GROUND = 4.4;
const STOREY = 3.1;
const TOWER = { x: 5.2, y: -27.4, r: 4.4 }; // ъгълът „Раковски“ / „Славянска“ е (8.0, −30.3)
const round = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2);

function facade(f) {
  // партер с рустика и витрини, пояс, четири етажа с рамкирани прозорци, корниз и атика
  band(f, 'base', 0, GROUND, 0.12);
  for (let z = 0.9; z < GROUND - 0.3; z += 0.9) band(f, 'shade', z, 0.06, 0.14);
  band(f, 'trim', GROUND, 0.45, 0.35);
  band(f, 'trim', GROUND + STOREY + 0.05, 0.2, 0.2);
  band(f, 'trim', H - 1.0, 0.5, 0.6);
  band(f, 'wall', H - 0.5, 1.1, 0.1);
  band(f, 'trim', H + 0.6, 0.2, 0.2);
  for (const u of bays(f.length, 3.3, 2.0)) {
    f.box('glass', u, 0.14, 0.5, 2.1, 0.06, GROUND - 1.1);
    for (let k = 0; k < 4; k++) {
      const z = GROUND + 0.9 + k * STOREY;
      window(f, u, z, 1.35, 2.0, { top: k === 0 ? 'tri' : k === 1 ? 'seg' : 'cornice', ears: k < 2 });
    }
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  P.prism('wall', plan, 0, H + 0.6);
  P.prism('roof', plan, H + 0.6, 0.3);
  for (const f of outline(P, plan[0], 3)) facade(f);

  // ъгловата кула: кръгъл еркер по етажите, белведере с колони, купол и скулптура
  const { x, y, r } = TOWER;
  P.at('wall', round, x, y, (H + 0.6) / 2, [r, r, H + 0.6]);
  P.at('base', round, x, y, GROUND / 2, [r + 0.12, r + 0.12, GROUND]);
  for (const z of [GROUND, GROUND + STOREY, H - 1.0]) P.at('trim', round, x, y, z + 0.2, [r + 0.35, r + 0.35, 0.4]);
  const N = 7; // прозорците гледат към кръстовището (между −X и +Y няма, там е сградата)
  for (let i = 0; i < N; i++) {
    const a = -Math.PI * 0.95 + (i * Math.PI * 1.4) / (N - 1);
    for (let k = 0; k < 4; k++) {
      const z = GROUND + 0.9 + k * STOREY;
      P.turned('glass', x + (r + 0.02) * Math.cos(a), y + (r + 0.02) * Math.sin(a), z, 0.12, 1.1, 2.0, a);
      P.turned('trim', x + (r + 0.06) * Math.cos(a), y + (r + 0.06) * Math.sin(a), z - 0.2, 0.2, 1.6, 0.14, a);
    }
  }
  const B = H + 0.9; // белведере: пръстен от колони около по-тесен барабан
  P.at('trim', round, x, y, B + 0.2, [r + 0.2, r + 0.2, 0.4]);
  P.at('wall', round, x, y, B + 2.1, [r - 1.2, r - 1.2, 3.4]);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    P.column('trim', x + (r - 0.4) * Math.cos(a), y + (r - 0.4) * Math.sin(a), B + 0.4, 0.22, 3.0);
  }
  P.at('trim', round, x, y, B + 3.65, [r + 0.1, r + 0.1, 0.5]);
  P.dome('dome', x, y, B + 3.9, r - 0.3, 4.2, [[1, 0], [0.97, 0.3], [0.8, 0.62], [0.5, 0.88], [0.18, 1], [0, 1]], 24);
  // фенер и скулптура на върха
  P.at('dome', round, x, y, B + 8.4, [0.6, 0.6, 0.8]);
  P.at('bronze', round, x, y, B + 9.2, [0.35, 0.35, 0.8]);
  P.world.sphere('bronze', x, y, B + 10.3, 0.55, 0.55, 0.7);
  P.world.sphere('bronze', x, y, B + 11.2, 0.3, 0.3, 0.35);

  return placed(AXIS, P);
}
