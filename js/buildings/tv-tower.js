// Телевизионната кула в Борисовата градина (арх. Любен Пондонев, 1959), бул. „Драган Цанков“ /
// бул. „Пейо Яворов“, 106 м. Широко призматично тяло с изрязани ъгли: гъсти бели вертикални ребра
// с тухленочервени ивици и тесни прозорци между тях, корниз, над него барабан с апаратура и
// параболични антени, най-отгоре решетъчна мачта с червено-бял връх. Ниска сграда в основата.
// По снимки 01–05 (01 и 04 дават пропорциите, 05 е отгоре).
import * as THREE from 'three';
import { band, building, outline } from './kit.js?v=6785295';

const AXIS = 41.4;
export const view = { bearing: 230, pitch: 45, maxZoom: 17.4 };

const palette = {
  wall: '#e9e6df', red: '#a9553f', base: '#cfcbc2', glass: { color: '#2f383d', roughness: 0.3 },
  steel: { color: '#8e9396', metalness: 0.6, roughness: 0.4 }, drum: '#b8bbbb', dish: '#f1f1ee', roof: '#9b9d9a', top: '#c8372d',
};

const BASE = 4.6; // ниската сграда в основата
const SHAFT = 69; // тялото
const DRUM = 9; // барабанът с апаратурата
const MAST = 106; // върхът на мачтата
const C = [1.9, -1.4]; // центърът на тялото в контура
const W = 14.6; // ширината на тялото
const N = 2.0; // изрязаните ъгли
const round = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2);

/** Тялото: ребра през ~1,3 м, а между тях червени ивици с по един тесен прозорец на етаж. */
function shaftWall(f) {
  f.box('red', f.length / 2, 0.02, BASE, f.length - 0.4, 0.04, SHAFT - BASE - 1.2);
  const n = Math.max(2, Math.round(f.length / 1.3));
  for (let i = 0; i <= n; i++) f.box('wall', (i * f.length) / n, 0.18, BASE, 0.85, 0.4, SHAFT - BASE - 0.6);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * f.length) / n;
    if (i % 2) continue; // прозорците са през ивица
    for (let z = BASE + 1.2; z < SHAFT - 3; z += 3.0) f.box('glass', u, 0.06, z, 0.45, 0.05, 1.4);
  }
  band(f, 'wall', SHAFT - 1.4, 1.4, 0.55);
  band(f, 'wall', BASE, 0.6, 0.3);
}

function draw(P, plan) {

  // ниската сграда по контура, с остъклен вход
  P.prism('base', plan, 0, BASE);
  P.prism('roof', plan, BASE, 0.2);
  for (const f of outline(P, plan[0], 3)) {
    band(f, 'wall', BASE - 0.5, 0.5, 0.12);
    f.box('glass', f.length / 2, 0.05, 0.4, f.length * 0.6, 0.06, 2.8);
  }

  // тялото: квадрат с изрязани ъгли
  const h = W / 2, [cx, cy] = C;
  const ring = [[h, -h + N], [h, h - N], [h - N, h - N], [h - N, h], [-h + N, h], [-h + N, h - N], [-h, h - N],
    [-h, -h + N], [-h + N, -h + N], [-h + N, -h], [h - N, -h], [h - N, -h + N]].map(([x, y]) => [cx + x, cy + y]);
  P.prism('wall', [ring], BASE, SHAFT - BASE);
  for (let i = 0; i < ring.length; i++) shaftWall(P.wall(ring[i], ring[(i + 1) % ring.length]));

  // корниз, барабан с апаратура, галерия и параболични антени
  P.at('wall', round, cx, cy, SHAFT + 0.3, [W / 2 + 0.4, W / 2 + 0.4, 0.6]);
  P.at('drum', round, cx, cy, SHAFT + 0.6 + DRUM / 2, [5.4, 5.4, DRUM]);
  for (const z of [SHAFT + 3.4, SHAFT + 6.6]) P.at('wall', round, cx, cy, z, [6.6, 6.6, 0.35]);
  P.at('wall', round, cx, cy, SHAFT + DRUM + 0.8, [4.2, 4.2, 0.8]);
  for (let i = 0; i < 14; i++) {
    const a = (i * 2 * Math.PI) / 14 + (i % 2) * 0.2, r = 6.1, z = SHAFT + 2.0 + (i % 3) * 2.4;
    const [x, y] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    if (i % 3) P.turned('dish', x, y, z - 0.8, 0.35, 1.7, 1.7, a); // плоски панелни антени
    else P.world.sphere('dish', x, y, z, 0.8, 0.8, 0.8); // параболите
  }

  // решетъчната мачта: четири стъпващи навътре пояса с диагонали
  const z0 = SHAFT + DRUM + 1.2, z1 = MAST - 6;
  const legs = (z) => {
    const r = 2.6 - (2.0 * (z - z0)) / (z1 - z0);
    return [[r, r], [-r, r], [-r, -r], [r, -r]].map(([x, y]) => [cx + x, cy + y, z]);
  };
  for (let z = z0; z < z1 - 0.1; z += 4) {
    const a = legs(z), b = legs(Math.min(z + 4, z1));
    for (let k = 0; k < 4; k++) {
      P.rod('steel', a[k], b[k], 0.16);
      P.rod('steel', a[k], b[(k + 1) % 4], 0.06);
      P.rod('steel', b[k], b[(k + 1) % 4], 0.07);
    }
  }
  // върхът: червено-бял цилиндър
  for (let i = 0; i < 6; i++) P.at(i % 2 ? 'wall' : 'top', round, cx, cy, z1 + i + 0.5, [0.45, 0.45, 1.0]);
  P.world.sphere('top', cx, cy, MAST, 0.3, 0.3, 0.3);

}

export const build = building(AXIS, palette, draw);
