// Петко и Пенчо Славейкови на пейката на пл. „Славейков“ (Георги Чапкънов, 1998). Фигурите са в естествен
// ръст; сянката им е излята от месинг и лежи в паважа. Размерите на пейката са по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=a4b34140';
import { casting } from './casting.js?v=a4b34140';

const FACE = 184; // с гръб към ул. „Солунска“ (оста на улицата е от OSM)

export const view = { bearing: 328, pitch: 52, zoom: 20.8 };

const palette = {
  wood: { color: '#1f1c1a', roughness: 0.45 },
  brass: { color: '#8d7340', roughness: 0.38, metalness: 0.45 },
  rim: { color: '#c3a565', roughness: 0.35, metalness: 0.5 },
};

const cast = casting(new URL('./clay/slaveykovi.js?v=a4b34140', import.meta.url));
export const { prepare } = cast;

// Сянката тръгва от краката на пейката и нозете и свършва с вълнист край: [x, y] в метри.
const SHADOW = [[1.24, 0.52], [1.02, 0.5], [0.98, 0.62], [0.9, 0.95], [0.62, 0.95], [0.66, 0.72], [0.5, 0.6], [0.42, 0.78], [0.36, 1.05], [0.16, 1.02], [0.2, 0.86], [-0.02, 0.78], [-0.1, 0.9], [-0.16, 1.1], [-0.36, 1.08],
  [-0.34, 0.86], [-0.5, 0.84], [-0.54, 1.08], [-0.78, 1.06], [-0.76, 0.84], [-1.02, 0.82], [-1.1, 1.1], [-1.2, 1.5], [-1.16, 1.86], [-0.98, 1.98], [-0.86, 1.9], [-0.7, 2.04], [-0.42, 2.02], [-0.28, 1.92], [-0.1, 2.06], [0.14, 2.02], [0.28, 1.84],
  [0.42, 1.72], [0.58, 1.86], [0.78, 2.02], [1.04, 2.0], [1.18, 1.86], [1.12, 1.72], [1.3, 1.6], [1.38, 1.3], [1.3, 1.0]];

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  const smooth = new THREE.CatmullRomCurve3(SHADOW.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.35).getPoints(160);
  P.prism('brass', [smooth.map(({ x, y }) => [x, y])], 0.005, 0.012);
  smooth.forEach((p, i) => i && P.rod('rim', [smooth[i - 1].x, smooth[i - 1].y, 0.017], [p.x, p.y, 0.017], 0.006));
  // Летвите на седалката и облегалката.
  for (let i = 0; i < 5; i++) P.box('wood', 0, -0.2 + i * 0.105, 0.42 + 0.004 * Math.abs(i - 2), 2.42, 0.088, 0.03);
  for (const [y, z, h, lean] of [[-0.345, 0.56, 0.1, -0.28], [-0.395, 0.75, 0.13, -0.28]]) {
    P.own('wood', new THREE.BoxGeometry(2.42, 0.03, h), new THREE.Matrix4().makeTranslation(0, y, z + h / 2).multiply(new THREE.Matrix4().makeRotationX(-lean)));
  }
  body.add(P.build());
  for (const name of ['people', 'iron']) body.add(cast.mesh(name));
  return group;
}
