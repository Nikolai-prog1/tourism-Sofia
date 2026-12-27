// Паметникът на Евлоги и Христо Георгиеви (Кирил Шиваров, 1934): двамата седят от двете страни на
// централния вход на Софийския университет. Записът е в средата между тях. Постаментите стоят на
// издатините от кадастралния контур на Ректората; височината им е по модела на сградата (university.js).
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=a8babfa5';
import { casting } from './casting.js?v=a8babfa5';
import { lettering } from './clay/ornament.js?v=a8babfa5';

const FACE = 275.7; // по оста на входа
const TOP = 2.26;
// Метри от записа: север за Евлоги, юг за Христо.
const PLACES = [
  { name: 'evlogi', at: [-2.35, 16.2], turn: 14, text: ['ЕВЛОГИ ГЕОРГИЕВ', '1819 · КАРЛОВО · 1897'] },
  { name: 'hristo', at: [-3.75, -10.9], turn: -14, text: ['ХРИСТО ГЕОРГИЕВ', '1824 · КАРЛОВО · 1872'] },
];

export const view = { bearing: 96, pitch: 60, zoom: 18.9 };

const palette = {
  granite: { color: '#a79a88', roughness: 0.85 },
  cap: { color: '#b3a694', roughness: 0.8 },
  joint: { color: '#7c7266', roughness: 0.95 },
};

const bronze = casting(new URL('./clay/evlogi.js?v=a8babfa5', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), P = new Parts(palette);
  const frames = PLACES.map(({ at, turn }) => new THREE.Matrix4().makeRotationZ(-THREE.MathUtils.degToRad(FACE + turn)).setPosition(at[0], at[1], 0));
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const box = (m, name, x, y, z, w, d, h) => P.add(name, cube, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z + h / 2)).scale(new THREE.Vector3(w, d, h)));
  for (const m of frames) {
    box(m, 'granite', 0, -0.1, 0, 2.16, 2.5, 0.5);
    box(m, 'granite', 0, -0.1, 0.5, 2.08, 2.42, TOP - 0.5 - 0.34);
    for (const z of [0.5, 1.2]) box(m, 'joint', 0, -0.1, z, 2.086, 2.426, 0.014);
    for (const [x, z, h] of [[-0.35, 0.51, 0.69], [0.38, 1.21, 0.7], [-0.62, 1.21, 0.7], [0, 0, 0.5]]) box(m, 'joint', x, -0.1, z, 0.014, 2.426, h);
    // Горната плоча: корниз, над него скос и плинт.
    const [x, y] = [m.elements[12] + 0.1 * -m.elements[4], m.elements[13] + 0.1 * -m.elements[5]], angle = Math.atan2(m.elements[1], m.elements[0]);
    P.hip('cap', x, y, TOP - 0.34, 2.08, 2.42, 0.05, 2.2, 2.54, angle);
    P.hip('cap', x, y, TOP - 0.29, 2.2, 2.54, 0.07, 2.18, 2.52, angle);
    P.hip('cap', x, y, TOP - 0.22, 2.16, 2.5, 0.11, 2.0, 2.34, angle);
    P.hip('cap', x, y, TOP - 0.11, 2.0, 2.34, 0.11, 1.96, 2.3, angle);
  }
  group.add(P.build());
  cube.dispose();
  PLACES.forEach(({ name, text }, i) => {
    const holder = new THREE.Group();
    holder.applyMatrix4(frames[i]);
    const figure = bronze.mesh(name);
    figure.position.set(0, -0.12, TOP + 0.09);
    holder.add(figure);
    lettering(holder, [{ text: text[0], size: 0.4, y: 0.3 }, { text: text[1], size: 0.24, y: 0.74 }], new THREE.Matrix4().makeTranslation(0, 1.115, 1.5), 1.7, 0.4, { color: '#3c342b', font: 'bold {}px Georgia, serif', lift: 0.008 });
    group.add(holder);
  });
  return group;
}
