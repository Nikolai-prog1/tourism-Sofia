// Паметник на българския опълченец (2008). Фигурата следва „Самарското знаме“ на Ярослав Вешин; общата
// височина е 7 м (регистър на паметниците на София). Останалите мерки са по снимки. +Y е напред.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=5b881977';
import { casting } from './casting.js?v=5b881977';
import { lettering, side } from './clay/ornament.js?v=5b881977';

const FACE = 22; // към улица „Г. С. Раковски“: кулата на триангулацията остава вляво за зрителя
const PLINTH = 0.56, TOP = PLINTH + 2.7;

export const view = { bearing: 222, pitch: 66, zoom: 20.2 };

const palette = {
  black: { color: '#26272a', roughness: 0.2, metalness: 0.12 },
  edge: { color: '#34363a', roughness: 0.3, metalness: 0.1 },
  granite: { color: '#b3b0aa', roughness: 0.8 },
  riser: { color: '#96938d', roughness: 0.85 },
};

const bronze = casting(new URL('./clay/opalchenets.js?v=5b881977', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);

  // Площадка с четири стъпала и двете скосени тела край тях.
  for (let i = 0; i < 4; i++) {
    const w = 4.6 + (3 - i) * 0.72, d = 4.2 + (3 - i) * 0.72;
    P.box('granite', 0, 0, i * 0.14, w, d, 0.14);
    P.box('riser', 0, 0, i * 0.14 + 0.115, w + 0.012, d + 0.012, 0.006);
  }
  for (const s of [-1, 1]) {
    P.prism('granite', [[[s * 2.35, 3.05], [s * 4.75, 2.35], [s * 4.75, 1.55], [s * 2.35, 1.15]]], 0, 0.42);
    P.prism('riser', [[[s * 2.4, 2.93], [s * 4.68, 2.26], [s * 4.68, 1.62], [s * 2.4, 1.26]]], 0.42, 0.012);
  }

  // Пиедестал от полиран черен гранит.
  let z = PLINTH;
  P.box('black', 0, 0, z, 1.76, 1.66, 0.7);
  P.box('edge', 0, 0, z + 0.7, 1.68, 1.58, 0.035);
  P.box('edge', 0, 0, z + 0.735, 1.54, 1.44, 0.03);
  z += 0.765;
  P.box('black', 0, 0, z, 1.36, 1.26, 1.57);
  for (const x of [-1, 1]) for (const y of [-1, 1]) P.box('black', x * 0.635, y * 0.585, z, 0.15, 0.15, 1.57);
  z += 1.57;
  P.box('edge', 0, 0, z, 1.46, 1.36, 0.05);
  P.box('black', 0, 0, z + 0.05, 1.6, 1.5, 0.1);
  P.box('edge', 0, 0, z + 0.15, 1.62, 1.52, 0.02);
  P.box('black', 0, 0, z + 0.17, 1.4, 1.3, 0.13);
  body.add(P.build());

  const figure = bronze.mesh('figure'), reliefs = bronze.mesh('reliefs');
  figure.position.z = TOP;
  reliefs.position.z = PLINTH;
  body.add(figure, reliefs);

  const silver = { color: '#c4c4c0', font: 'italic {}px Georgia, serif' };
  lettering(body, [
    { text: '„...И ДНЕС ЙОЩ БАЛКАНА ЩОМ БУРЯ ЗАФАЩА,', size: 0.1, align: 'left' }, { text: 'СПОМНЯ ТОЗ ДЕН БУРЕН, ШУМИ И ПРЕПРАЩА', size: 0.1, align: 'left', x: 0.07 },
    { text: 'СЛАВАТА МУ ДИВНА КАТО НЯКОЙ ЕК', size: 0.1, align: 'left', x: 0.07 }, { text: 'ОТ УРВА НА УРВА И ОТ ВЕК НА ВЕК!“', size: 0.1, align: 'left', x: 0.07 }, { text: 'ИВАН ВАЗОВ', size: 0.05, align: 'right' },
  ], side(0, 0.632, PLINTH + 1.095), 1.08, 0.56, silver);
  lettering(body, [
    { text: 'КАРТА', size: 0.14 }, { text: 'НА', size: 0.09 }, { text: 'БОЙНИЯ ПЪТ', size: 0.11 }, { text: 'НА', size: 0.09 }, { text: 'БЪЛГАРСКОТО', size: 0.11 }, { text: 'ОПЪЛЧЕНИЕ', size: 0.11 },
  ], side(2, 0.66, PLINTH + 1.865, -0.38), 0.32, 0.34, { color: '#23221a' });
  return group;
}
