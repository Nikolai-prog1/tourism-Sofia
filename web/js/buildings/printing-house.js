// Бившата Държавна печатница (арх. Фридрих Грюнангер, 1888–1891), днес Национална галерия
// „Квадрат 500“. Дългото тяло е по Y в собствената ос; средният павилион с трите куполчета и
// двата крайни павилиона с бомбирани покриви излизат пред фасадите.
import * as THREE from 'three';
import { Parts, band, bays, localPlan, outline, placed, window } from './kit.js';

const AXIS = -10.0;
// Двете дълги фасади са еднакви; камерата гледа към ул. „19-ти февруари“.
export const view = { bearing: 100, pitch: 60, maxZoom: 18.6 };

const palette = {
  wall: '#ede5d2', trim: '#f7f2e6', shade: '#d8cdb5', base: '#c5bca9', slate: { color: '#3c4846', roughness: 0.55 },
  glass: { color: '#3f4c52', roughness: 0.35 }, wood: '#76502f', metal: { color: '#3a403e', metalness: 0.4, roughness: 0.45 },
  figure: '#e9e1cf',
};

const EAVE = 15.4;
const PAVILION = 17.6;
const CENTRE = 18.4;

function facade(f, { pavilion = false } = {}) {
  band(f, 'base', 0, 1.6, 0.25);
  band(f, 'trim', 1.6, 0.25, 0.3);
  band(f, 'shade', 6.4, 0.45, 0.2);
  band(f, 'trim', 12.0, 0.35, 0.25);
  for (const u of bays(f.length, 3.55, 2)) {
    window(f, u, 2.4, 1.3, 2.6, { top: 'cornice' });
    window(f, u, 7.3, 1.45, 3.5, { top: pavilion ? 'tri' : 'seg', ears: true });
    window(f, u, 12.9, 1.05, 1.4, { sill: false });
    f.box('trim', u + 1.78, 0.12, 6.85, 0.5, 0.24, 5.1);
  }
}

function imperialRoof(P, x, y, z, w, d) {
  P.hip('slate', x, y, z, w + 0.6, d + 0.6, 1.6, w - 0.4, d - 0.4);
  P.hip('slate', x, y, z + 1.6, w - 0.4, d - 0.4, 2.4, w - 3.6, d - 3.6);
  P.hip('slate', x, y, z + 4.0, w - 3.6, d - 3.6, 0.9, w - 6, d - 6);
  P.box('metal', x, y, z + 4.9, w - 6, d - 6, 0.25);
  P.rod('metal', [x, y, z + 5.1], [x, y, z + 8], 0.08);
}

function cupola(P, x, y, z, r, spire) {
  P.at('trim', drum, x, y, z + 0.8, [r * 0.9, r * 0.9, 1.6]);
  P.dome('slate', x, y, z + 1.6, r, r * 1.25, [[1, 0], [0.97, 0.35], [0.82, 0.68], [0.55, 0.9], [0.2, 1], [0, 1]]);
  P.at('trim', drum, x, y, z + 1.6 + r * 1.25 + 0.4, [r * 0.28, r * 0.28, 0.8]);
  P.dome('slate', x, y, z + 2.4 + r * 1.25, r * 0.32, r * 0.4);
  P.rod('metal', [x, y, z + 2.4 + r * 1.65], [x, y, z + 2.4 + r * 1.65 + spire], 0.09);
  P.world.sphere('metal', x, y, z + 2.4 + r * 1.65 + spire * 0.35, 0.22);
}

const drum = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2);

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  P.prism('wall', plan, 0, EAVE);
  for (const f of outline(P, plan[0], 1)) {
    const end = Math.abs(f.mid[1]) > 33;
    const centre = Math.abs(f.mid[1]) < 11.5 && Math.abs(f.mid[0]) > 9.5;
    if (centre || f.length < 3) {
      band(f, 'base', 0, 1.6, 0.25);
      continue;
    }
    facade(f, { pavilion: end });
    band(f, 'trim', EAVE - 0.6, 0.6, 0.6);
  }
  // Мансардата на дългите крила.
  for (const y of [-22.5, 22.5]) P.hip('slate', -1.6, y, EAVE, 15.4, 23.6, 3.0, 11, 20);

  // Крайните павилиони.
  for (const y of [41.2, -41.4]) {
    P.box('wall', -1.65, y, 0, 15.0, 14.2, PAVILION);
    P.box('trim', -1.65, y, PAVILION - 0.6, 15.8, 15.0, 0.6);
    imperialRoof(P, -1.65, y, PAVILION, 15.0, 14.2);
    for (const [a, b] of [[[-9.15, y + 7.1], [-9.15, y - 7.1]], [[5.85, y - 7.1], [5.85, y + 7.1]], y > 0 ? [[5.85, y + 7.1], [-9.15, y + 7.1]] : [[-9.15, y - 7.1], [5.85, y - 7.1]]]) {
      const f = P.wall(a, b);
      facade(f, { pavilion: true });
      band(f, 'trim', EAVE, 0.4, 0.3);
      for (const u of bays(f.length, 3.55, 2)) f.box('glass', u, 0.06, EAVE + 0.6, 0.9, 0.1, 1.2);
      // Ниши със статуи до средния прозорец.
      for (const u of [f.length / 2 - 1.78, f.length / 2 + 1.78]) {
        f.arch('shade', u, 7.3, 0.9, 3.2, 0.05, 0.1);
        f.sphere('figure', u, 0.3, 8.5, 0.26, 0.22, 0.8);
        f.sphere('figure', u, 0.3, 9.5, 0.17);
      }
      for (const u of [0.5, f.length - 0.5]) f.box('trim', u, 0.15, 1.6, 0.9, 0.3, PAVILION - 2.2);
      f.sphere('slate', f.length / 2, -0.8, PAVILION + 2.3, 0.7, 0.4, 0.55);
    }
  }

  // Средният павилион с входа, фронтона и трите куполчета.
  P.box('wall', -0.25, -0.45, 0, 21.3, 20.9, CENTRE);
  P.box('trim', -0.25, -0.45, CENTRE - 0.6, 22, 21.6, 0.6);
  P.hip('slate', -0.25, -0.45, CENTRE, 21.3, 20.9, 3.4, 13, 12);
  P.box('slate', -0.25, -0.45, CENTRE + 3.4, 13, 12, 0.3);
  for (const side of [-1, 1]) {
    const x = side < 0 ? -10.9 : 10.4;
    const f = side < 0 ? P.wall([x, 10], [x, -10.9]) : P.wall([x, -10.9], [x, 10]);
    facade(f, { pavilion: true });
    for (const u of [0.6, 6.5, 14.4, 20.3]) f.box('trim', u, 0.25, 6.6, 0.8, 0.5, CENTRE - 7.2);
    // Сегментен фронтон с картуш и вход с три арки.
    f.box('wall', f.length / 2, 0.3, CENTRE - 0.6, 8.6, 0.6, 2.6);
    f.segment('trim', f.length / 2, CENTRE + 2.0, 9.4, 0.1, 2.3, 0.2, 0.9);
    f.segment('wall', f.length / 2, CENTRE + 2.0, 8.2, 0.05, 1.9, 0.3, 0.6);
    f.sphere('trim', f.length / 2, 0.95, CENTRE + 2.6, 1.0, 0.25, 1.2);
    for (const u of [f.length / 2 - 2.6, f.length / 2, f.length / 2 + 2.6]) {
      f.arch('trim', u, 1.6, 2.2, 3.9, 0.1, 0.15);
      f.arch('wood', u, 1.6, 1.7, 3.5, 0.2, 0.1);
    }
    f.box('trim', f.length / 2, 1.2, 6.2, 8.4, 2.2, 0.3);
    for (let k = 0; k < 15; k++) f.box('trim', f.length / 2 - 4 + k * 0.57, 2.2, 6.5, 0.14, 0.14, 0.85);
    for (let i = 0; i < 5; i++) f.box('base', f.length / 2, 1.2 + (5 - i) * 0.3, i * 0.32, 9.5, (5 - i) * 0.6, 0.32);
    for (const y of [-9.2, 8.3]) cupola(P, x - side * 1.4, y, CENTRE, 1.7, 3.6);
  }
  cupola(P, -0.25, -0.45, CENTRE + 3.7, 2.4, 5.0);

  return placed(AXIS, P);
}
