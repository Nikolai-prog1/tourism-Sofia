// Паметник „На българския летец“ в градинката до Университета (Георги Коцев, 1941), дар от студентството.
// Гледа на юг към бул. „Цар Освободител“. Размерите са приблизителни, по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=9d1bca7c';
import { casting } from './casting.js?v=9d1bca7c';
import { lettering, side } from './clay/ornament.js?v=9d1bca7c';

const FACE = 190;
const TOP = 1.62;

export const view = { bearing: 28, pitch: 66, zoom: 20.3 };

const palette = {
  granite: { color: '#5f5854', roughness: 0.9 },
  base: { color: '#8b857d', roughness: 0.95 },
  marble: { color: '#d8d5cd', roughness: 0.6 },
};

const bronze = casting(new URL('./clay/letets.js?v=9d1bca7c', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  P.box('base', 0, 0, 0, 1.36, 1.36, 0.2);
  P.box('granite', 0, 0, 0.2, 1.18, 1.18, 1.31);
  // Паметната плоча за загиналите летци до пиедестала: наклонен бял мрамор върху две трупчета.
  const plaque = new THREE.Matrix4().makeTranslation(-2.55, 0.35, 0.17).multiply(new THREE.Matrix4().makeRotationX(0.22));
  P.own('marble', new THREE.BoxGeometry(1.7, 0.13, 1.02).translate(0, 0, 0.51), plaque);
  for (const x of [-3.15, -1.95]) P.box('marble', x, 0.35, 0, 0.16, 0.42, 0.2);
  body.add(P.build());
  const figure = bronze.mesh('figure');
  figure.position.set(0.12, 0.13, TOP);
  body.add(figure);
  const dark = { color: '#1f1b1a', font: 'bold {}px "Arial Narrow", Arial, sans-serif', lift: 0.008 };
  lettering(body, [{ text: 'ВСЕ ПО-ВИСОКО', size: 0.075, y: 0.12 }, { text: 'И ПО-ВИСОКО', size: 0.075, y: 0.22 }, { text: 'НА БЪЛГАРСКИЯ', size: 0.115, y: 0.42 }, { text: 'ЛЕТЕЦЪ', size: 0.115, y: 0.56 }, { text: 'БЪЛГАРСКОТО', size: 0.075, y: 0.78 }, { text: 'СТУДЕНТСТВО', size: 0.075, y: 0.88 }],
    side(0, 0.59, 0.87), 0.98, 1.12, dark);
  lettering(body, [{ text: '1912–1945', size: 0.12, align: 'right' }, { text: 'НА ЗАГИНАЛИТЕ', size: 0.15, align: 'right' }, { text: 'ЗА РОДИНАТА', size: 0.15, align: 'right' }, { text: 'БЪЛГАРСКИ ЛЕТЦИ', size: 0.15, align: 'right' }],
    plaque.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.065, 0.56)), 1.5, 0.82, { color: '#a8946a', font: '{}px Arial, sans-serif', lift: 0.004 });
  return group;
}
