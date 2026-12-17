// Национална библиотека „Св. св. Кирил и Методий“ (арх. Иван Васильов и Димитър Цолов, 1953).
// Главната фасада гледа на запад към бул. „Васил Левски“ (−Y в собствената ос).
// Мерките на портика са от снимка 02 (object-photos): колоната е около 9 диаметъра, прозорецът
// е около 0,33 от разстоянието между колоните, а площадката на портика е на 2,2 м. Разстоянието
// между колоните (3,6 м) е прието от кадастралната фасада (около 48 м с десет колони).
// Надписът на постамента и фигурите са по снимки 02 и 03. Височината е по снимка 01: корнизът
// е на около 14,2 м, над него гладък attic от около 1,4 м. Страничните фасади са по аналогия, без снимки.
import { band, bays, building, inscription, lathe, outline, window } from './kit.js?v=6785295';
import { stroke } from '../theatre-sculpture.js?v=6785295';
import * as THREE from 'three';

const AXIS = -101.8;
export const view = { bearing: 102, pitch: 60, maxZoom: 18.7 };

const palette = {
  wall: '#ddd8cb', trim: '#ebe7dc', shade: '#c6c0b2', base: '#b9b2a4', roof: '#8d8f8c',
  glass: { color: '#43525a', roughness: 0.35 }, wood: '#7a4a2c', woodDark: '#4e2f1c', dark: '#2e2a25',
  granite: '#a19d96', bronze: { color: '#5a5f52', roughness: 0.55, metalness: 0.3 },
  leaf: { color: '#4f8a2f', roughness: 0.92 },
};

const BASE = 2.2; // площадката на портика
const CORNICE = 14.2; // горният ръб на корниза над колонадата (ENT + 2,1 м)
const TOP = 15.6; // покривната линия: attic-ът е около 1,4 м над корниза (снимка 01)
// Линията на колонадата: стълбите и паметникът пред нея са извън обема.
const FRONT = -33.2;
const S = 3.6; // разстояние между осите на колоните
const INNER = 1.6 * S; // половината от централния отвор
const COLUMNS = [0, 1, 2, 3, 4].map((k) => INNER + k * S); // по пет колони от всяка страна
const SHAFT_TOP = BASE + 8.4; // горният край на стеблото и начало на капитела
const ENT = SHAFT_TOP + 1.45; // архитравът (12,05 м) върху капителите

// Общи геометрии (единична височина за стеблото, мащабирана по z).
const shaft = lathe([[0.46, 0], [0.44, 0.5], [0.45, 0.92], [0.46, 1]], 28);
const base = lathe([[0.64, 0], [0.66, 0.08], [0.6, 0.14], [0.56, 0.22], [0.62, 0.3], [0.52, 0.36], [0.47, 0.4], [0.46, 0.45]], 24);
const bell = lathe([[0.48, 0], [0.5, 0.1], [0.56, 0.2], [0.64, 0.5], [0.7, 0.8], [0.68, 1.0], [0.6, 1.2], [0, 1.2]], 24);
const headGeometry = new THREE.SphereGeometry(1, 12, 9);
const handGeometry = new THREE.SphereGeometry(1, 8, 6);

// Акантов лист: силует с пет дяла, изваян с фаска (ExtrudeGeometry). Дълъг 1 м по +Y, в центъра по z.
const leafGeometry = (() => {
  const shape = new THREE.Shape();
  const n = 26;
  const half = (t) => 0.5 * Math.pow(Math.sin(Math.PI * t), 0.6) * (1 + 0.32 * Math.abs(Math.sin(5 * Math.PI * t)));
  shape.moveTo(0, 0);
  for (let i = 1; i <= n; i++) shape.lineTo(half(i / n), i / n);
  for (let i = n - 1; i >= 1; i--) shape.lineTo(-half(i / n), i / n);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 1,
  }).translate(0, 0, -0.06);
})();

// Акантови листа по камбаната на капитела: три реда по осем, извити навън и нагоре.
function acanthus(f, u, o, z0) {
  const rows = [[0.3, 0.6, 1.3, 0], [0.65, 0.68, 1.0, 0.5], [0.95, 0.66, 0.62, 0.25]];
  for (const [dz, r0, tilt, shift] of rows) {
    for (let i = 0; i < 8; i++) {
      const a = (i + shift) * Math.PI / 4;
      const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.sin(a) * Math.sin(tilt), Math.cos(tilt));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const pos = new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, dz);
      const local = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(0.36, 0.5, 0.6));
      f.parts.add('trim', leafGeometry, f.matrix(u, o, z0).multiply(local));
    }
  }
}

// Волута: спирала от 1,7 навивки в равнината на фасадата, от двете страни на абака.
function volute(f, u, o, z, side) {
  stroke(f, 'trim', Array.from({ length: 41 }, (_, i) => {
    const t = i / 40, a = -Math.PI / 2 + t * 1.7 * 2 * Math.PI, r = 0.24 * (1 - 0.72 * t);
    return [u + side * (0.42 + r * Math.cos(a)), o, z + r * Math.sin(a), 0.05 - 0.035 * t];
  }), 8);
}

function column(f, u) {
  f.box('trim', u, 0.75, BASE, 1.5, 1.5, 0.45);
  f.shape('trim', base, u, 0.75, BASE + 0.45);
  f.shape('trim', shaft, u, 0.75, BASE + 0.9, [1, 1, 7.5]);
  // Коринтски капител: камбана с акант, абак и волути на ъглите.
  f.shape('trim', bell, u, 0.75, SHAFT_TOP);
  acanthus(f, u, 0.75, SHAFT_TOP);
  for (const side of [-1, 1]) volute(f, u, 0.75 + 0.52, SHAFT_TOP + 1.0, side);
  f.box('trim', u, 0.75, SHAFT_TOP + 1.2, 1.4, 1.4, 0.25);
}

// Прозорец с две делби: средна и напречна.
function pane(f, u, z, h, top = null) {
  window(f, u, z, 1.2, h, { top });
  f.box('trim', u, 0.09, z, 0.06, 0.1, h);
  f.box('trim', u, 0.09, z + h * 0.6, 1.2, 0.1, 0.05);
}

// Двукрил вход: архитрав, филенки, тъмен надвратник с решетка и малък фронтон.
function door(f, u) {
  f.box('shade', u, 0.04, BASE, 2.3, 0.08, 3.5);
  for (const side of [-1, 1]) f.box('trim', u + side * 1.05, 0.2, BASE, 0.22, 0.26, 3.05);
  f.box('trim', u, 0.2, BASE + 3.05, 2.5, 0.26, 0.22);
  for (const side of [-1, 1]) {
    const x = u + side * 0.43;
    f.box('wood', x, 0.18, BASE, 0.85, 0.12, 2.9);
    for (const z of [BASE + 0.3, BASE + 1.6]) f.box('woodDark', x, 0.27, z, 0.56, 0.06, 1.1);
  }
  f.box('dark', u, 0.18, BASE + 3.1, 1.72, 0.12, 0.5);
  for (const dx of [-0.43, 0, 0.43]) f.box('trim', u + dx, 0.2, BASE + 3.1, 0.06, 0.14, 0.5);
  f.gable('trim', u, BASE + 3.65, 2.5, 0.5, 0.1, 0.3);
}

// Фигура на светите братя: расо със свободни гънки и широки рамене, глава с качулка, ръце и брада при втория.
function figure(P, x, y, z0, beard) {
  const robe = [[0, 0.78], [0.8, 0.74], [1.8, 0.64], [2.6, 0.56], [3.0, 0.5], [3.3, 0.4], [3.55, 0.3]];
  const profile = (z) => {
    const k = robe.findIndex(([h]) => h >= z);
    if (k <= 0) return robe[0][1];
    const [z1, r1] = robe[k - 1], [z2, r2] = robe[k];
    return r1 + (r2 - r1) * (z - z1) / (z2 - z1);
  };
  // Расото: 24 сечения по височината, гънки по обиколката.
  stroke(P.world, 'bronze', Array.from({ length: 25 }, (_, i) => {
    const z = 3.55 * i / 24;
    return [x, y, z0 + z, profile(z)];
  }), 16, 7);
  // Дълбоки гънки по предната страна на расото (към зрителя, −Y).
  for (const k of [-0.28, 0, 0.28]) {
    stroke(P.world, 'bronze', Array.from({ length: 16 }, (_, i) => {
      const z = 0.3 + 3.0 * i / 15;
      return [x + k + 0.04 * Math.sin(3 * z), y - profile(z) * 0.9, z0 + z, 0.05];
    }), 6);
  }
  P.at('bronze', headGeometry, x, y, z0 + 3.78, [0.22, 0.23, 0.26]);
  P.at('bronze', headGeometry, x, y + 0.04, z0 + 3.95, [0.25, 0.26, 0.24]); // качулката
  if (beard) P.at('bronze', headGeometry, x, y - 0.14, z0 + 3.6, [0.18, 0.15, 0.22]);
  for (const dx of [-0.3, 0.3]) P.at('bronze', handGeometry, x + dx, y - 0.4, z0 + 2.8, 0.11);
}

function draw(P, cadastre) {
  const plan = cadastre.map((ring) => ring.map(([x, y]) => [x, Math.max(y, FRONT)]));

  P.prism('wall', plan, 0, TOP);
  P.prism('roof', plan, TOP, 0.2);
  for (const f of outline(P, plan[0], 0.8)) {
    band(f, 'base', 0, BASE, 0.25);
    band(f, 'trim', BASE - 0.1, 0.25, 0.35);
    band(f, 'trim', 7.4, 0.3, 0.12);
    band(f, 'shade', CORNICE - 1.2, 1.2, 0.2);
    band(f, 'trim', CORNICE, 0.55, 0.6);
    band(f, 'trim', TOP - 0.45, 0.45, 0.45);
    const front = f.mid[1] < FRONT + 0.5;
    if (f.length < 4 || front) continue;
    // Странични фасади: плоски пиластри и прозорци на два етажа.
    for (const u of bays(f.length, 3.6, 2)) {
      window(f, u, 3.0, 1.5, 2.5, { top: 'cornice' });
      window(f, u, 8.4, 1.5, 2.9, { top: 'cornice' });
      window(f, u, CORNICE + 0.35, 1.1, 0.9, { sill: false });
      f.box('shade', u + 1.8, 0.1, BASE, 0.7, 0.2, CORNICE - BASE - 1.2);
    }
  }

  // Стъклените фенери над читалните са ниски, за да не стърчат над гладкия attic (снимка 01).
  for (const y of [-7, 3, 13]) P.gableRoof('glass', -4, y, TOP + 0.2, 34, 7.2, 0.7);
  for (const [x, y] of [[22, -14], [22, 20], [-28, -14], [-28, 20]]) P.box('shade', x, y, TOP, 3, 4, 0.8);

  // Главната фасада: десет колони, два реда прозорци, два входа и фриз.
  const front = P.wall([-24.6, FRONT], [23.8, FRONT]);
  const mid = front.length / 2;
  const offsets = [...COLUMNS.map((d) => -d), ...COLUMNS].sort((a, b) => a - b);
  for (const off of offsets) column(front, mid + off);

  for (const sign of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const u = mid + sign * (INNER + S / 2 + k * S);
      pane(front, u, BASE + 1.04, 2.7, 'cornice');
      pane(front, u, BASE + 6.7, 2.3);
    }
    // Крайните полета на стената, след последните колони.
    pane(front, mid + sign * 22.2, BASE + 1.04, 2.7, 'cornice');
    pane(front, mid + sign * 22.2, BASE + 6.7, 2.3);
  }
  door(front, mid - 3.42);
  door(front, mid + 3.42);

  // Архитрав, фриз с надпис, зъбчат ред и корниз.
  front.box('trim', mid, 0.85, ENT, front.length, 1.7, 0.2);
  front.box('trim', mid, 0.7, ENT + 0.2, front.length, 1.4, 0.2);
  front.box('trim', mid, 0.8, ENT + 0.4, front.length, 1.7, 1.1);
  for (let u = 0.3; u < front.length - 0.2; u += 0.5) front.box('trim', u, 1.45, ENT + 1.5, 0.26, 0.3, 0.3);
  front.box('trim', mid, 1.0, ENT + 1.8, front.length + 0.8, 2.0, 0.3);

  // Стълбище, каменни стени и зелени саксии по страните му.
  front.box('base', mid, 1.0, 0, front.length + 0.4, 2.0, BASE);
  for (let i = 0; i < 9; i++) front.box('granite', mid, 2.0 + (9 - i) * 0.22, i * 0.245, 19.5, (9 - i) * 0.44, 0.245);
  for (const u of [14, 34.4]) {
    front.box('granite', u, 3.2, 0, 1.6, 3.6, 2.4);
    front.sphere('leaf', u, 3.2, 2.9, 0.9, 0.9, 0.7);
    front.sphere('leaf', u - 0.5, 3.0, 2.7, 0.5, 0.5, 0.45);
    front.sphere('leaf', u + 0.5, 3.0, 2.7, 0.5, 0.5, 0.45);
  }

  // Постаментът: две стъпала и тяло; фигурите стоят на 2,6 м, висят около 4 м.
  const [mx, my] = front.point(mid, 10.5);
  P.box('granite', mx, my, 0, 6.4, 4.2, 0.25);
  P.box('granite', mx, my, 0.25, 5.8, 3.8, 0.25);
  P.box('granite', mx, my, 0.5, 5.0, 2.4, 1.8);
  P.box('granite', mx, my, 2.3, 5.4, 2.7, 0.3);
  figure(P, mx - 0.85, my, 2.6, false);
  figure(P, mx + 0.85, my, 2.6, true);
  P.box('bronze', mx, my - 0.55, 4.7, 0.9, 0.2, 0.7);

  return (body) => {
    inscription(body, front, 'НАРОДНА БИБЛИОТЕКА КИРИЛ И МЕТОДИЙ', mid, 1.68, 13.0, 38, 1.0, '#4b4a44',
      'bold 54px "Trebuchet MS", sans-serif');
    inscription(body, front, 'пресветите братя първоучители', mid, 11.75, 1.85, 3.6, 0.36, '#2b2a26',
      'bold 54px "Trebuchet MS", sans-serif');
    inscription(body, front, 'КИРИЛ И МЕТОДИЙ', mid, 11.75, 1.3, 3.6, 0.42, '#2b2a26');
  };
}

export const build = building(AXIS, palette, draw);
