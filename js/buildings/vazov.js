// Паметник на Иван Вазов в градинката до черквата „Света София“. Размерите са приблизителни, по снимки:
// двустъпален гранитен постамент с позлатен подпис на площадка с нисък борд.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=fa3fde9d';
import { casting } from './casting.js?v=fa3fde9d';
import { lettering, side } from './clay/ornament.js?v=fa3fde9d';

const FACE = 275; // на запад, към улица „Г. С. Раковски“ (спътникова снимка)
const TOP = 1.98;

export const view = { bearing: 78, pitch: 66, zoom: 20 };

const palette = {
  granite: { color: '#a8a39c', roughness: 0.75 },
  joint: { color: '#7d7974', roughness: 0.9 },
  paving: { color: '#b39e88', roughness: 0.95 },
  kerb: { color: '#9d9890', roughness: 0.85 },
};

const bronze = casting(new URL('./clay/vazov.js?v=fa3fde9d', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  // Площадката е отворена отпред; бордът тръгва от двата края и минава зад постамента.
  P.box('paving', 0, 0.9, 0, 9.6, 5.8, 0.06);
  for (let x = -4; x <= 4; x++) P.box('joint', x, 0.9, 0.06, 0.012, 5.8, 0.002);
  for (let y = -1; y <= 3; y++) P.box('joint', 0, y + 0.3, 0.06, 9.6, 0.012, 0.002);
  for (const s of [-1, 1]) {
    P.box('kerb', s * 4.95, 0.7, 0, 0.32, 6.2, 0.34);
    P.box('kerb', s * 5.1, 3.95, 0, 0.72, 0.6, 0.46);
  }
  P.box('kerb', 0, -2.2, 0, 10.2, 0.32, 0.34);
  // Постаментът: плоча, цокъл, блок и плинт, всеки от няколко камъка.
  for (const [z, w, d, h, joints] of [[0.06, 3.7, 3.3, 0.3, 3], [0.36, 2.72, 2.36, 0.36, 2], [0.72, 2.14, 2.1, 1.06, 0], [1.78, 1.94, 2.02, 0.2, 0]]) {
    P.box('granite', 0, 0, z, w, d, h);
    for (let i = 1; i <= joints; i++) P.box('joint', w * (i / (joints + 1) - 0.5), 0, z + 0.01, 0.012, d + 0.006, h - 0.004);
  }
  for (const y of [-0.35, 0.35]) P.box('joint', 0, y, 0.73, 2.146, 0.012, 1.04);
  body.add(P.build());
  const figure = bronze.mesh('figure');
  figure.position.set(0.02, -0.1, TOP + 0.155);
  body.add(figure);
  lettering(body, [{ text: 'Ив. Вазов', size: 0.72 }], side(0, 1.05, 1.32), 0.78, 0.26, { color: '#d8b24c', font: 'italic {}px "Segoe Script", "Brush Script MT", cursive', lift: 0.008 });
  return group;
}
