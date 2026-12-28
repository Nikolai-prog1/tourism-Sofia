// Паметник на Незнайния воин до южната стена на „Света София“ (Никола Николов и Любомир Димитров, 1981) с
// лъва на Андрей Николов. Посоката и мястото на лъва са по спътникова снимка, размерите са по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, lathe } from './kit.js?v=a4b34140';
import { casting } from './casting.js?v=a4b34140';
import { lettering } from './clay/ornament.js?v=a4b34140';

const FACE = 188;
// Метри в рамката на паметника: лъвът е югозападно от плочата, до пътеката.
const LION = [9.7, 21.7];

export const view = { bearing: 18, pitch: 62, zoom: 19 };

const palette = {
  granite: { color: '#8e8c88', roughness: 0.75 },
  slab: { color: '#a59b8e', roughness: 0.8 },
  paving: { color: '#aba196', roughness: 0.92 },
  joint: { color: '#6f6c67', roughness: 0.95 },
  dark: { color: '#1d2022', roughness: 0.6 },
  fire: { color: '#ffb347', roughness: 1, emissive: '#ff7a1a', emissiveIntensity: 0.9 },
};

const cast = casting(new URL('./clay/soldier.js?v=a4b34140', import.meta.url));
export const { prepare } = cast;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  // Площадката до стената и пътеката към площада.
  P.box('paving', 0, 5.6, 0, 8.7, 13.2, 0.06);
  for (let y = -0.4; y < 12; y += 1.55) P.box('joint', 0, y, 0.06, 8.7, 0.014, 0.002);
  for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) P.box('joint', x, 5.6, 0.06, 0.014, 13.2, 0.002);

  // Стената с надписа: три реда гранитни блокове.
  const WALL = -0.72, H = 2.36;
  P.box('granite', 0, WALL - 0.25, 0, 8.3, 0.66, 0.24);
  P.box('granite', 0, WALL - 0.25, 0.24, 8.1, 0.5, H - 0.24);
  for (const z of [0.68, 1.12, 1.58]) P.box('joint', 0, WALL - 0.25, z, 8.106, 0.506, 0.01);
  for (const [z, h, xs] of [[0.24, 0.44, [-3.0, -1.5, 0, 1.5, 3.0]], [0.69, 0.43, [-2.4, -0.8, 0.8, 2.4]], [1.13, 0.45, [-3.1, -1.1, 0.9, 2.7]], [1.59, 0.76, [-2.25, 2.25]]]) {
    for (const x of xs) P.box('joint', x, WALL - 0.25, z, 0.012, 0.506, h);
  }
  // Ниските зидове отстрани.
  for (const s of [-1, 1]) {
    P.box('granite', s * 4.9, WALL + 0.05, 0, 1.6, 0.5, 0.95);
    P.box('granite', s * 5.45, 2.6, 0, 0.5, 6.2, 0.95);
    P.box('slab', s * 5.45, 2.6, 0.95, 0.56, 6.26, 0.06);
    P.box('slab', s * 4.98, 6.6, 0, 1.45, 1.7, 0.5);
    P.box('slab', s * 2.33, WALL + 0.3, 0, 1.3, 0.62, 0.2);
  }
  // Олтарната плоча с четирите блока в ъглите.
  P.box('slab', 0, 2.3, 0.06, 4.2, 2.1, 0.46);
  P.box('joint', 0, 2.3, 0.52, 4.0, 1.9, 0.004);
  P.box('slab', 0, 2.3, 0.522, 3.98, 1.88, 0.006);
  for (const x of [-1, 1]) for (const y of [-1, 1]) P.box('slab', x * 1.86, 2.3 + y * 0.86, 0.06, 1.12, 0.62, 0.28);
  // Основата на огъня е върху две крачета.
  P.box('granite', 0, 0.35, 0.2, 1.68, 1.68, 0.14);
  for (const s of [-1, 1]) P.box('granite', s * 0.62, 0.35, 0.06, 0.44, 1.68, 0.14);
  P.box('dark', 0, 0.35, 0.06, 0.8, 1.6, 0.14);
  for (const [x, y, r, h] of [[0, 0, 0.055, 0.34], [0.045, 0.02, 0.035, 0.22], [-0.04, -0.025, 0.032, 0.25]]) {
    const tongue = lathe([[r * 0.35, 0], [r * 0.9, h * 0.14], [r, h * 0.28], [r * 0.72, h * 0.52], [r * 0.32, h * 0.78], [0.001, h]], 12), at = tongue.attributes.position;
    for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + 0.22 * r * Math.sin(at.getZ(i) / h * 5 + x * 60));
    P.own('fire', tongue, new THREE.Matrix4().makeTranslation(x, 0.35 + y, 0.72));
  }
  // Плинтът на лъва.
  P.box('granite', LION[0], LION[1], -0.5, 1.95, 4.1, 0.74);
  P.box('slab', LION[0], LION[1], 0.24, 1.8, 3.95, 0.12);
  body.add(P.build());

  const flame = cast.mesh('flame'), wreaths = cast.mesh('wreaths'), lion = cast.mesh('lion');
  flame.position.set(0, 0.35, 0.34);
  wreaths.position.set(0, WALL + 0.04, 0.2);
  lion.position.set(LION[0], LION[1] + 0.02, 0.36);
  body.add(flame, wreaths, lion);
  lettering(body, ['БЪЛГАРИЙО, ЗА ТЕБЕ ТЕ УМРЯХА,', 'ЕДНА БЕ ТИ ДОСТОЙНА ЗАРАД ТЯХ', 'И ТЕ ЗА ТЕБ ДОСТОЙНИ, МАЙКО, БЯХА!'].map((text) => ({ text, size: 0.27 })),
    new THREE.Matrix4().makeTranslation(0, WALL, 1.87), 4.1, 0.66, { color: '#33322f', font: '{}px Georgia, "Times New Roman", serif', lift: 0.008 });
  return group;
}
