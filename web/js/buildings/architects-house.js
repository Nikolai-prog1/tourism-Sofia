import { forms, photoModel } from './photo-model-parts.js?v=1';

// Фасада и вход по снимките Union of Architects in Bulgaria 1 и 2 на Spiritia.
export const view = { bearing: 108, pitch: 64, maxZoom: 19.1 };

const plaster = '#d7b783';
const stone = '#e4dfd1';
const base = '#847e6f';
const wood = '#53483c';
const glass = '#435759';
const roof = '#535958';

export function build(footprint, project) {
  const model = photoModel(footprint, project, 289);
  if (!model) return null;
  const { group, walls, put, face, frontAt, body, hipRoof, finish } = model;
  const eaves = 8.86;
  group.name = 'architects-house';
  body(eaves, plaster, roof);
  hipRoof(-1.04, 13.20, eaves, 20.60, 11.28, 2.25, roof);
  hipRoof(3.13, -1.06, eaves, 12.46, 16.65, 2.05, roof);
  hipRoof(0.02, -16.20, eaves, 14.0, 12.7, 1.95, roof);

  for (const wall of walls) {
    if (wall.length < 0.90) continue;
    face(wall, forms.box, base, 0, 0.47, wall.length + 0.05, 0.30, 0.94);
    face(wall, forms.box, stone, 0, 1.01, wall.length + 0.07, 0.35, 0.18);
    face(wall, forms.box, stone, 0, 4.77, wall.length + 0.04, 0.31, 0.19);
    face(wall, forms.box, stone, 0, 8.45, wall.length + 0.12, 0.41, 0.27, 0.12);
    face(wall, forms.box, '#b39b74', 0, 8.77, wall.length + 0.18, 0.54, 0.19, 0.11);

    if (wall.ny > 0.7 && wall.y >= 15) {
      const dentils = Math.round(wall.length / 0.47);
      for (let i = 0; i < dentils; i++) {
        face(wall, forms.box, stone, wall.length * ((i + 0.5) / dentils - 0.5), 8.26, 0.21, 0.33, 0.18, 0.19);
      }
    } else if (wall.length >= 3.4) {
      const bays = Math.max(1, Math.round(wall.length / 3.65));
      for (let i = 0; i < bays; i++) {
        const at = wall.length * ((i + 0.5) / bays - 0.5);
        for (const z of [2.78, 6.42]) {
          face(wall, forms.box, stone, at, z, 1.24, 0.27, 1.94, 0.10);
          face(wall, forms.box, glass, at, z, 0.98, 0.10, 1.67, 0.25);
        }
      }
    }
  }

  function windowAt(x, wallY, z, width, height, arched) {
    const form = arched ? forms.opening : forms.box;
    put(form, stone, [x, wallY + 0.10, z], [width + 0.31, 0.41, height + 0.28]);
    put(form, wood, [x, wallY + 0.34, z], [width + 0.06, 0.14, height + 0.07]);
    put(form, glass, [x, wallY + 0.43, z], [width - 0.11, 0.052, height - 0.12]);
    put(forms.box, wood, [x, wallY + 0.47, z - (arched ? 0.11 : 0)], [0.085, 0.10, height * 0.78]);
    put(forms.box, wood, [x, wallY + 0.47, z + height * 0.15], [width * 0.88, 0.09, 0.082]);
    put(forms.box, stone, [x, wallY + 0.20, z - height / 2 - 0.12], [width + 0.38, 0.48, 0.19]);
  }

  for (const [x, arched] of [[-9.55, false], [-6.25, false], [-2.7, true], [0.0, true], [2.83, true], [5.65, true], [8.14, false]]) {
    const y = frontAt(x);
    if (y === null) continue;
    windowAt(x, y, 6.39, 1.24, 2.07, false);
    if (x !== 8.14) windowAt(x, y, 2.91, 1.23, 2.39, arched);
    put(forms.box, stone, [x, y + 0.15, 7.49], [1.73, 0.38, 0.14]);
    if (!arched) {
      put(forms.box, stone, [x, y + 0.12, 5.17], [1.53, 0.29, 0.43]);
      put(forms.disc, '#c2b9a2', [x, y + 0.29, 5.18], [0.28, 0.08, 0.19]);
    }
    if (x !== 8.14) put(forms.box, wood, [x, y + 0.17, 0.59], [0.79, 0.17, 0.42]);
  }

  for (const x of [-10.91, -4.46, 1.43, 7.21, 9.18]) {
    const y = frontAt(x);
    if (y === null) continue;
    for (let course = 0; course < 13; course++) {
      const width = course % 2 ? 0.56 : 0.80;
      put(forms.box, stone, [x, y + 0.082, 1.24 + 0.54 * course], [width, 0.27, 0.48]);
    }
  }

  const entranceX = 8.14;
  const entranceY = frontAt(entranceX);
  if (entranceY !== null) {
    put(forms.box, wood, [entranceX, entranceY + 0.24, 2.60], [1.48, 0.41, 3.09]);
    put(forms.box, glass, [entranceX, entranceY + 0.48, 3.63], [1.03, 0.10, 0.83]);
    for (const side of [-1, 1]) {
      put(forms.box, stone, [entranceX + side * 0.96, entranceY + 0.27, 2.82], [0.32, 0.64, 3.48]);
      put(forms.box, stone, [entranceX + side * 0.98, entranceY + 0.88, 0.59], [0.27, 1.42, 0.31]);
    }
    for (let i = 0; i < 7; i++) {
      const depth = 1.68 - i * 0.218;
      put(forms.box, base, [entranceX, entranceY + depth / 2, 0.075 * (i + 1)], [1.93, depth, 0.15 * (i + 1)]);
    }
    put(forms.box, stone, [entranceX, entranceY + 0.54, 4.61], [2.56, 1.14, 0.30]);
    put(forms.box, stone, [entranceX, entranceY + 1.06, 5.13], [2.31, 0.19, 0.13]);
    for (let i = 0; i < 7; i++) {
      put(forms.column, stone, [entranceX + (i - 3) * 0.31, entranceY + 1.03, 4.91], [0.16, 0.16, 0.43]);
    }
  }
  return finish();
}
