// Паметник на Джон Атанасов пред Телефонната палата (2003). Стои в предния ѝ двор, с гръб към фасадата, на
// около 4 м от нея (OSM). Кадастралният контур покрива и двора, затова мястото на картата е изнесено с 10 м
// напред, пред стената (`marker` в layers.json). Общата височина около 5 м е оценена по прозорците на сградата зад него.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=b5f5cdc6';
import { casting } from './casting.js?v=b5f5cdc6';
import { lettering } from './clay/ornament.js?v=b5f5cdc6';

const FACE = 39;
const TOP = 0.68;

export const view = { bearing: 206, pitch: 60, zoom: 19.9 };

const palette = { stone: { color: '#d3cabb', roughness: 0.75 }, joint: { color: '#a0978a', roughness: 0.9 } };

const bronze = casting(new URL('./clay/atanasov.js?v=b5f5cdc6', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  for (const [z, w, d, h] of [[0, 2.36, 1.75, 0.2], [0.2, 2.18, 1.5, 0.22], [0.42, 1.66, 1.02, 0.26]]) {
    P.box('stone', 0, 0, z, w, d, h - 0.035);
    P.box('stone', 0, 0, z + h - 0.035, w + 0.05, d + 0.05, 0.035);
    P.box('joint', 0.21, 0, z + 0.004, 0.01, d + 0.054, h - 0.002);
  }
  body.add(P.build());
  const figure = bronze.mesh('figure');
  figure.position.z = TOP;
  body.add(figure);
  // Надписът е на български на левия и на английски на десния стълб (за зрителя).
  const text = { color: '#8b8f90', font: 'bold {}px Arial, sans-serif', lift: 0.012 };
  lettering(body, [{ text: 'ДЖОН', size: 0.27, align: 'left' }, { text: 'АТАНАСОВ', size: 0.27, align: 'left' }, { text: '1903 · 1995', size: 0.25, align: 'left' }], new THREE.Matrix4().makeTranslation(0.318, 0.242, TOP + 1.84), 0.46, 0.27, text);
  lettering(body, [{ text: 'JOHN', size: 0.4, align: 'left' }, { text: 'ATANASOFF', size: 0.4, align: 'left' }], new THREE.Matrix4().makeTranslation(-0.318, 0.242, TOP + 1.88), 0.48, 0.18, text);
  return group;
}
