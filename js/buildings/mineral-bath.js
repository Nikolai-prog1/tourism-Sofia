// Централна минерална баня, днес Регионален исторически музей – София.
// Кадастрален контур 68134.402.52.1. Котите и обемите са по разрез А–А,
// разпределенията и въздушната снимка от заданието на Софияплан, с фасади по снимки.
import * as THREE from '../../vendor/three/three.module.js';
import { localPlan, outline, Parts } from './kit.js?v=1337b760';
import { clad, entrance, pavilionFace, smallerSide, stripedPlaster, wings } from './mineral-bath-facades.js?v=1337b760';
import { barrel, chimney, cupola, roof, skylight, turret, vent } from './mineral-bath-roofs.js?v=1337b760';

const AXIS = -12.2;
const EAVE = 10.04;
const CENTRE = 7.85;
const PAVILIONS = [39.28, -23.46];
export const view = { bearing: 96, pitch: 61, maxZoom: 18.3 };

// Дребните ламаринени фалцове и керамичните вложки стоят близо до основата.
// Отместването по дълбочина пази линиите при перспективата на MapLibre.
const depthOffset = { polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -3 };

const palette = {
  plaster: '#e5ddd0', striped: '#e5ddd0', cream: '#eee4cf', stone: '#b2a898',
  stoneDark: { color: '#817e71', ...depthOffset },
  brick: { color: '#915046', ...depthOffset }, gold: '#c99335', goldShade: '#98703e', mosaic: '#745046',
  teal: '#4d8c86', olive: '#718264', blue: '#254d69',
  shadow: '#24272c', glass: { color: '#283b44', roughness: 0.58 },
  slateGlass: { color: '#3e596b', roughness: 0.55 },
  roofGlass: { color: '#a2b8ad', roughness: 0.40 },
  wood: '#613e30', copper: { color: '#674043', roughness: 0.56, metalness: 0.28 },
  copperEdge: { color: '#543337', ...depthOffset }, tile: '#aa5941',
  tileDark: { color: '#8b4536', ...depthOffset }, sheet: '#847f75', chimneyBrick: '#8e785b',
};

function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const [a, b] = [points[0], points.at(-1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
  let split = 0, farthest = tolerance;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const distance = length ? Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / length : Math.hypot(x - a[0], y - a[1]);
    if (distance > farthest) [split, farthest] = [i, distance];
  }
  if (!split) return [a, b];
  return [...simplify(points.slice(0, split + 1), tolerance).slice(0, -1), ...simplify(points.slice(split), tolerance)];
}

function wallPlan(ring) {
  return simplify(ring.map(([x, y]) => {
    // Западното стълбище е в кадастралния пръстен, пред лицето на портала.
    if (y > 3.14 && y < 12.69 && x < -17.16) x = -17.24;
    // Подравняваме плитките пиластри по двете страни на куполните павилиони.
    if (x > -12.8 && x < -0.42 && y > 44.16 && y < 45.85) y = 45.35;
    if (x > -12.82 && x < -0.74 && y > -29.90 && y < -28.82) y = -29.32;
    return [x, y];
  }), 0.145);
}

function facades(P, ring) {
  for (const f of outline(P, ring, 0.018)) {
    const [x, y] = f.mid;
    const west = f.n[0] < -0.97;
    const outerSide = x < -2.7 && x > -11.2 && (y > 44.6 || y < -28.85) && Math.abs(f.t[0]) > 0.98;
    if (west && x < -15.7 && Math.abs(y - CENTRE) < 0.5 && f.length > 8) {
      const crest = { u: f.length / 2, w: 8.72, rise: 3.75 };
      entrance(f, 9.12, crest);
      barrel(P, f, 9.12, crest, 5.26);
    } else if ((west && x < -17 && f.length > 6.35) || (outerSide && f.length > 8.9)) {
      const crest = { u: f.length / 2, w: Math.min(f.length - 0.38, 6.95), rise: 2.92 };
      pavilionFace(f, 8.67, crest, { side: outerSide });
      barrel(P, f, 8.67, crest, outerSide ? 3.05 : 4.72);
    } else if (west && x > -13.1 && x < -12.5 && f.length > 17) {
      wings(f, EAVE);
    } else if (x < -12.53) {
      clad(f, 8.72, [], { ceramic: true });
    } else {
      const court = x > 10 && x < 29.6 && y > -2.2 && y < 18.25;
      const sideEntry = x > 14 && x < 27 && (y > 48 || y < -33.7);
      smallerSide(f, EAVE, { door: sideEntry, plain: court, ceramic: sideEntry || x < 12 && f.length > 8 });
    }
  }
}

function roofs(P, ring) {
  // Ниският покрив около сводовете минава зад извитите фасади. Отделните
  // скатове над него оставят открити двете вдлъбнатини на източния контур.
  P.prism('copper', [ring], 8.58, 0.095);
  const ceiling = simplify(ring.map(([x, y]) => [Math.max(-12.42, x), y]), 0.04);
  P.prism('tileDark', [ceiling], EAVE - 0.12, 0.12);
  for (const [y0, y1] of [[14.70, 34.11], [-18.21, 1.00]]) {
    roof(P, [-13.03, -1.02, y0, y1], EAVE, 2.72, { along: 'y', hip: 0.42 });
    const mid = (y0 + y1) / 2;
    for (const [dx, dy, h] of [[0, -5.9, 0.50], [-0.7, -2.3, 0.39], [0.24, 4.1, 0.71]]) {
      vent(P, -8.97 + dx, mid + dy, 11.91 + dx * 0.46, h);
    }
    const south = mid < 0;
    P.box('stone', 2.41, mid - 0.25, EAVE - 0.025, 6.78, 13.02, 0.19);
    skylight(P, [0.11, 5.12, mid - 5.25, mid + 4.66], EAVE + 0.39, 0.72, 'y');
    P.box('cream', 3.9, mid + (south ? -6.55 : 6.22), EAVE - 0.10, 2.14, 1.22, 1.12);
  }

  roof(P, [-12.73, 7.20, 1.12, 14.56], EAVE, 3.30, { hip: 0.68, material: 'tileDark' });
  roof(P, [5.82, 29.82, 17.93, 35.67], EAVE, 4.03, { hip: 3.23 });
  roof(P, [6.01, 29.02, -19.08, -2.27], EAVE, 3.93, { hip: 3.32, material: 'tileDark' });
  for (const y of [26.62, -10.86]) {
    const north = y > 0;
    skylight(P, [north ? 17.35 : 17.94, north ? 27.01 : 26.49, y - 2.30, y + 2.30], 13.18, 1.18);
    roof(P, [28.58, 33.37, y - 4.06, y + 4.19], EAVE, 2.72, { along: 'y', hip: 0.62, material: north ? 'sheet' : 'tileDark' });
  }

  roof(P, [4.67, 25.07, 3.57, 12.72], EAVE, 2.73, { hip: 2.65, material: 'sheet' });
  roof(P, [22.45, 29.45, -2.06, 18.13], EAVE, 1.87, { along: 'y', hip: 1.14, material: 'sheet' });

  roof(P, [-13.08, 28.88, 34.82, 44.83], EAVE, 2.94, { hip: 1.45, material: 'sheet' });
  roof(P, [13.96, 29.95, 43.76, 49.98], EAVE, 2.15, { hip: 2.48, material: 'sheet' });
  roof(P, [27.67, 37.56, 37.65, 48.04], EAVE, 2.43, { hip: 1.72, material: 'tileDark' });
  roof(P, [35.34, 42.11, 36.87, 50.07], EAVE, 2.40, { along: 'y', hip: 1.19, material: 'sheet', angle: 0.37 });

  roof(P, [-13.01, 27.19, -29.12, -18.03], EAVE, 3.71, { hip: 1.48 });
  roof(P, [12.98, 27.19, -34.42, -26.32], EAVE, 2.89, { along: 'y', hip: 1.31 });
  roof(P, [26.64, 46.14, -32.55, -21.54], EAVE, 3.13, { hip: 0.79 });
  roof(P, [44.95, 55.68, -33.92, -20.48], EAVE, 2.78, { along: 'y', hip: 2.02 });
  for (const [x, y, z] of [[8.9, -23.8, 13.21], [15.8, -24.9, 13.19], [31.4, -26.8, 12.99],
    [40.0, -27.8, 12.82], [47.9, -27.33, 12.16], [18.1, 45.3, 11.04], [11.4, 25.5, 13.56]]) {
    vent(P, x, y, z, 0.59);
  }

  for (const y of PAVILIONS) {
    cupola(P, -7.09, y, { base: 9.58, lower: 13.31, top: 15.59, radius: 5.44, rise: 3.22, gold: true });
    for (const s of [-1, 1]) turret(P, -15.36, y + s * 4.24, 8.79, 1.48);
  }
  cupola(P, -9.83, CENTRE, { base: 10.92, lower: 14.83, top: 17.12, radius: 4.30, rise: 4.12 });
  for (const s of [-1, 1]) turret(P, -15.63, CENTRE + s * 5.07, 8.88, 1.53);
}

export function build(footprint) {
  const model = new THREE.Group();
  const plan = localPlan(footprint, AXIS);
  if (!plan) return model;
  const P = new Parts(palette);
  stripedPlaster(P.materials.striped, P.materials.brick.color);
  const ring = wallPlan(plan[0]);
  roofs(P, ring);
  facades(P, ring);
  // Самостоятелният тухлен комин е в двора на изток (№19 в плана).
  chimney(P, 39.05, -13.48, 42.6);
  const body = P.build({ indexed: true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  model.add(body);
  return model;
}
