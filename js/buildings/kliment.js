// Паметник на св. Климент Охридски в градинката до Университета. Гледа на югозапад към бул. „Цар Освободител“.
// Фигурата е с вдигнати ръце и две пера; височината (около 7,3 м) е измерена по снимки и е приблизителна.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=fa3fde9d';
import { casting } from './casting.js?v=fa3fde9d';
import { lettering, side } from './clay/ornament.js?v=fa3fde9d';

const FACE = 225;
const TOP = 1.68;

export const view = { bearing: 30, pitch: 66, zoom: 19.7 };

const palette = {
  stone: { color: '#c9c3b4', roughness: 0.9 },
  paving: { color: '#a39d92', roughness: 0.95 },
  kerb: { color: '#8f8b85', roughness: 0.9 },
};

const cast = casting(new URL('./clay/kliment.js?v=fa3fde9d', import.meta.url));
export const { prepare } = cast;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  // Площадката с ниския гранитен борд: отворена е към булеварда.
  const edge = [[-6, 5.6], [-6, 1.6], [-3.2, -1.9], [3.2, -1.9], [6, 1.6], [6, 5.6]];
  P.prism('paving', [edge], 0, 0.05);
  for (let i = 1; i < edge.length; i++) {
    const [a, b] = [edge[i - 1], edge[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    P.turned('kerb', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, l + 0.18, 0.42, 0.38, Math.atan2(b[1] - a[1], b[0] - a[0]));
  }
  P.box('stone', 0, 0, 0.05, 1.12, 1.12, TOP - 0.05);
  body.add(P.build());
  for (const name of ['stone', 'bronze']) {
    const mesh = cast.mesh(name);
    mesh.position.z = TOP;
    body.add(mesh);
  }
  lettering(body, ['КЛИМЕНТ', 'ОХРИДСКИ'], side(0, 0.56, TOP - 0.36), 0.86, 0.36, { color: '#8d8673', font: 'bold {}px Georgia, serif', lift: 0.006 });
  return group;
}
