// Паметник на патриарх Евтимий на площада с неговото име, „Попа“ (Марко Марков, 1939). Фигура 2,20 м върху
// пиедестал 1,70 м: обърната пресечена пирамида на двустъпална площадка (регистър на паметниците на София).
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=4b58d7f5';
import { casting } from './casting.js?v=4b58d7f5';
import { lettering } from './clay/ornament.js?v=4b58d7f5';

const FACE = 131; // към кръстовището; зад него са пейките и къщата на северозапад
const STEP = 0.2, H = 1.5, TOP = STEP + H;

export const view = { bearing: 330, pitch: 66, zoom: 20.3 };

const palette = {
  granite: { color: '#4b4a4b', roughness: 0.62 },
  slab: { color: '#6f6c69', roughness: 0.85 },
};

const bronze = casting(new URL('./clay/evtimiy.js?v=4b58d7f5', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  P.box('slab', 0, 0, 0, 2.1, 1.9, 0.1);
  P.box('slab', 0, 0, 0.1, 1.55, 1.35, 0.1);
  // Обърната пирамида: дъното е по-тясно от върха.
  const low = [0.4, 0.34], high = [0.48, 0.41];
  P.hip('granite', 0, 0, STEP, low[0] * 2, low[1] * 2, H, high[0] * 2, high[1] * 2);
  P.box('granite', 0, 0, STEP, low[0] * 2 + 0.05, low[1] * 2 + 0.05, 0.03);
  body.add(P.build());
  const figure = bronze.mesh('figure');
  figure.position.z = TOP + 0.1;
  body.add(figure);
  const lean = Math.atan2(high[1] - low[1], H), y = (z) => low[1] + (high[1] - low[1]) * (z - STEP) / H;
  const face = (z) => new THREE.Matrix4().makeRotationX(-lean).setPosition(0, y(z), z);
  const bronzeText = { color: '#8f8b7e', font: 'bold {}px Georgia, serif', lift: 0.006 };
  lettering(body, [{ text: 'ЕВТИМИЙ', size: 0.36, y: 0.22 }, { text: 'ПАТРИАРХЪ ТЪРНОВСКИ', size: 0.24, y: 0.56 }, { text: '———', size: 0.2, y: 0.9 }], face(STEP + 1.0), 0.8, 0.42, bronzeText);
  return group;
}
