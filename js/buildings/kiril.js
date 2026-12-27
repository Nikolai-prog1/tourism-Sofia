// Паметник на св. св. Кирил и Методий пред Народната библиотека (Владимир Гиновски, 1975). Гледа към
// бул. „Васил Левски“, по оста на входа на библиотеката. Височините са приблизителни, по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts } from './kit.js?v=87f05883';
import { casting } from './casting.js?v=87f05883';
import { lettering, side } from './clay/ornament.js?v=87f05883';

const FACE = 281;
const BASE = 0.3, TOP = BASE + 1.12;

export const view = { bearing: 108, pitch: 66, zoom: 20 };

const palette = {
  granite: { color: '#a49d92', roughness: 0.75 },
  slab: { color: '#8f8a83', roughness: 0.85 },
  joint: { color: '#6f6b66', roughness: 0.9 },
  bronze: { color: '#35352c', roughness: 0.6, metalness: 0.28 },
};

const bronze = casting(new URL('./clay/kiril.js?v=87f05883', import.meta.url));
export const { prepare } = bronze;

export function build() {
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.z = -THREE.MathUtils.degToRad(FACE);
  group.add(body);
  const P = new Parts(palette);
  P.box('slab', 0, 0, 0, 4.3, 3.1, BASE - 0.02);
  P.box('slab', 0, 0, BASE - 0.02, 4.24, 3.04, 0.02);
  for (const x of [-0.72, 0.72]) P.box('joint', x, 0, BASE, 0.012, 3.04, 0.002);
  // Подсечен долу монолит.
  P.box('joint', 0, 0, BASE, 2.02, 1.12, 0.05);
  P.box('granite', 0, 0, BASE + 0.05, 2.14, 1.24, 1.02);
  P.box('bronze', 0.02, 0.03, BASE + 1.07, 2.12, 1.14, 0.05);
  body.add(P.build());
  const figure = bronze.mesh('figure');
  figure.position.z = TOP + 0.09;
  body.add(figure);
  const dark = { color: '#2e2b26', font: 'bold {}px Georgia, serif' };
  lettering(body, [{ text: 'ПРЕСВЕТИТЕ БРАТЯ ПЪРВОУЧИТЕЛИ', size: 0.17, y: 0.25 }, { text: 'КИРИЛ И МЕТОДИЙ', size: 0.36, y: 0.68 }],
    side(0, 0.62, BASE + 0.62), 1.75, 0.46, dark);
  // По страните и отзад горе върви врязан ред глаголица, а долу кирилица.
  const old = 'ⰀⰁⰂⰃⰄⰅⰆⰇⰈⰊⰋⰍⰎⰏⰐⰑⰒⰓⰔⰕ', later = 'АБВГДЕЖЗИКЛМНОПРСТѸФХѠЩЪЬЫѢЮѨѤѦѪѬѮѰѲ';
  for (const [k, out, w] of [[1, 1.07, 1.12], [2, 0.62, 2.0], [3, 1.07, 1.12]]) {
    for (const [text, z] of [[k === 2 ? old : old.slice(k * 3, k * 3 + 11), 0.93], [k === 2 ? later.slice(0, 22) : later.slice(k * 7, k * 7 + 12), 0.15]]) {
      lettering(body, [{ text, size: 0.8 }], side(k, out, BASE + z), w, 0.12, { color: '#6d6659', font: '{}px "Segoe UI Historic", "Noto Sans Glagolitic", "Times New Roman", serif', lift: 0.004 });
    }
  }
  return group;
}
