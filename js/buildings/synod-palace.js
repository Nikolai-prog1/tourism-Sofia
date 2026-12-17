import { forms, photoModel } from './photo-model-parts.js?v=6785295';

// Фасада по снимките на Пламен Агов, Mark Ahsmann, Pakko и Sharon Hahn Darlin.
// Главната фасада с трите арки гледа към градината с паметника на Иларион Макариополски и
// ул. „Оборище“, на север-североизток.
export const view = { bearing: 191, pitch: 66, maxZoom: 18.9 };

const plaster = '#d8c49b';
const brick = '#9b624b';
const stone = '#dedbd0';
const plinth = '#8a8b7e';
const mosaic = '#475450';
const mosaicGold = '#bd9e64';
const glass = '#485f63';
const metal = '#78978b';
const tiles = '#985b49';

export function build(footprint, project) {
  const model = photoModel(footprint, project, 11.4);
  if (!model) return null;
  const { group, walls, put, face, frontAt, body, hipRoof, finish } = model;
  const eaves = 12.35;
  group.name = 'synod-palace';
  body(eaves, plaster, tiles);
  hipRoof(0.14, 0.88, eaves, 26.78, 33.25, 3.28, tiles);
  hipRoof(-15.36, -15.96, eaves, 9.08, 11.74, 2.18, '#935646');

  const projectedFront = walls.filter((wall) => wall.ny > 0.78);
  const frontEdge = Math.max(...projectedFront.map(({ y }) => y));
  const frontage = projectedFront.filter((wall) => wall.y >= frontEdge - 3.2);
  if (!frontage.length) return finish();
  const left = Math.min(...frontage.map(({ x, ux, length }) => x - Math.abs(ux) * length / 2));
  const right = Math.max(...frontage.map(({ x, ux, length }) => x + Math.abs(ux) * length / 2));
  const entryX = (left + right) / 2;
  const facadeY = (frontAt(entryX) ?? frontEdge) + 0.04;
  const span = 10.20;
  const archStep = 3.08;

  for (const wall of walls) {
    if (wall.length < 1.1) continue;
    face(wall, forms.box, plinth, 0, 0.46, wall.length + 0.10, 0.36, 0.89);
    for (let z = 1.19; z < 11.37; z += 0.78) {
      face(wall, forms.box, brick, 0, z, wall.length + 0.03, 0.16, 0.15);
    }
    face(wall, forms.box, mosaic, 0, 5.57, wall.length + 0.04, 0.20, 0.40, 0.10);
    face(wall, forms.box, mosaic, 0, 11.62, wall.length + 0.04, 0.21, 0.59, 0.13);
    face(wall, forms.box, stone, 0, 12.23, wall.length + 0.13, 0.53, 0.28, 0.12);

    if (wall.length < (wall.ny > 0.78 ? 2.3 : 3.35)) continue;
    const bays = Math.max(1, Math.round(wall.length / 4.12));
    for (let i = 0; i < bays; i++) {
      const shift = wall.length * ((i + 0.5) / bays - 0.5);
      const x = wall.x + shift * wall.ux;
      if (wall.ny > 0.50 && wall.y >= facadeY - 3.25 && Math.abs(x - entryX) < span / 2 + 0.05) continue;
      for (const [z, w, h] of [[2.93, 1.41, 2.79], [8.52, 1.54, 2.93]]) {
        face(wall, forms.opening, stone, shift, z, w + 0.27, 0.32, h + 0.23, 0.14);
        face(wall, forms.opening, glass, shift, z, w, 0.11, h, 0.34);
        face(wall, forms.box, stone, shift, z - h / 2 - 0.10, w + 0.34, 0.39, 0.14, 0.17);
      }
    }
  }

  const center = (form, color, x, y, z, w, d, h) => put(form, color, [entryX + x, y, z], [w, d, h]);
  center(forms.box, plaster, 0, facadeY - 1.44, 6.37, span, 3.00, 12.74);
  center(forms.box, plinth, 0, facadeY + 0.02, 0.46, span + 0.22, 0.43, 0.90);
  for (let z = 1.19; z < 11.94; z += 0.78) {
    center(forms.box, brick, 0, facadeY + 0.083, z, span, 0.14, 0.16);
  }
  for (const [z, h] of [[5.63, 0.46], [11.35, 0.46], [12.16, 0.80]]) {
    center(forms.box, stone, 0, facadeY + 0.12, z, span + 0.12, 0.26, h + 0.10);
    center(forms.box, mosaic, 0, facadeY + 0.29, z, span - 0.22, 0.11, h);
    for (let i = -10; i <= 10; i++) {
      const d = h * 0.72;
      center(forms.disc, mosaicGold, 0.45 * i, facadeY + 0.37, z, d, 0.08, d);
      center(forms.disc, mosaic, 0.45 * i, facadeY + 0.43, z, d * 0.68, 0.041, d * 0.68);
    }
  }
  center(forms.box, stone, 0, facadeY + 0.11, 12.72, span + 0.28, 0.55, 0.29);

  // Трите прозоречни групи над входа имат различен ритъм в средната ос.
  for (const bay of [-1, 0, 1]) {
    const x = archStep * bay;
    const h = bay === 0 ? 4.12 : 3.92;
    center(forms.opening, stone, x, facadeY + 0.18, 8.67, 2.57, 0.42, h + 0.15);
    center(forms.opening, '#59635d', x, facadeY + 0.43, 8.59, 2.22, 0.12, h - 0.16);
    for (const pane of [-1, 0, 1]) {
      const paneHeight = pane === 0 ? h - 0.24 : h - 0.71;
      const w = pane === 0 ? (bay === 0 ? 0.74 : 0.63) : 0.45;
      center(forms.opening, glass, x + pane * 0.67, facadeY + 0.55, 6.78 + paneHeight / 2, w, 0.12, paneHeight);
    }
    center(forms.box, stone, x, facadeY + 0.24, 6.70, 2.58, 0.62, 0.20);
    center(forms.opening, stone, x, facadeY + 0.24, 2.48, 1.82, 0.36, 3.39);
    center(forms.opening, '#40463c', x, facadeY + 0.46, 2.42, 1.50, 0.15, 3.17);
    for (let i = -3; i <= 3; i++) center(forms.box, '#696456', x + i * 0.148, facadeY + 0.58, 2.40, 0.055, 0.077, 2.63);
  }

  const arcadeY = facadeY + 2.40;
  const spring = 3.35;
  center(forms.box, plinth, 0, facadeY + 1.22, 0.32, span + 0.32, 3.08, 0.64);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * archStep;
    center(forms.box, stone, x, arcadeY, 0.82, 0.79, 0.84, 0.32);
    center(forms.column, stone, x, arcadeY, 2.06, 0.59, 0.65, 2.47);
    center(forms.box, stone, x, arcadeY, 3.27, 0.82, 0.85, 0.25);
  }
  for (const bay of [-1, 0, 1]) {
    const x = archStep * bay;
    center(forms.archivolt, stone, x, arcadeY, spring, 3.44, 0.78, 3.34);
    center(forms.archivolt, '#bdb9ac', x, arcadeY + 0.44, spring, 3.24, 0.16, 3.12);
    center(forms.archivolt, stone, x, arcadeY + 0.55, spring, 3.36, 0.18, 3.23);
    center(forms.cupola, metal, x, arcadeY - 0.98, 4.96, 2.80, 2.38, 0.94);
    center(forms.disc, '#698579', x, arcadeY - 0.98, 5.86, 0.18, 0.18, 0.20);
  }
  for (let i = 0; i < 4; i++) {
    const reach = 0.98 - i * 0.20;
    center(forms.box, stone, 0, arcadeY + 0.68 + reach / 2, 0.076 * (i + 1), 4.45, reach, 0.152 * (i + 1));
  }

  // Извита рамка над корниза и стилизирани фигури на майоликовото пано.
  center(forms.opening, stone, 0, facadeY + 0.14, 13.31, 4.23, 0.70, 2.66);
  center(forms.opening, mosaic, 0, facadeY + 0.56, 13.17, 3.46, 0.20, 2.03);
  center(forms.opening, '#ba9560', 0, facadeY + 0.69, 13.10, 2.61, 0.10, 1.54);
  for (const i of [-1, 0, 1]) {
    const lift = i === 0 ? 0.14 : 0;
    center(forms.disc, stone, i * 0.64, facadeY + 0.78, 13.32 + lift, 0.33, 0.055, 0.33);
    center(forms.opening, '#404c55', i * 0.64, facadeY + 0.84, 12.92 + lift / 2, 0.41, 0.09, 0.63);
  }
  return finish();
}
