// Централна сграда на БАН: южно крило на Херман Майер (1892) и разширение
// на Йордан Йорданов и Сава Овчаров (1929). Площадът е към +X в тази ос.
import * as THREE from '../../vendor/three/three.module.js';
import { band, bays, inscription, lathe, localPlan, outline, Parts, spread } from './kit.js?v=4b58d7f5';
import { balustrade, cartouche, cornice, facade, oculus, pilaster, wing } from './academy-facade.js?v=4b58d7f5';
import { roofs } from './academy-roofs.js?v=4b58d7f5';

const AXIS = -28.1;
const EAVE = 12.20;
const NORTH_EAVE = 11.60;
const PEDIMENT = 15.22;
const SOUTH = { x: 16.38, y: -34.34, r: 4.05, start: -102, span: 133, top: 12.55 };
const NORTH = { x: -2.05, y: 32.92, r: 4.28, start: 5, span: 133, top: 15.36 };
const rad = Math.PI / 180;
const entranceShaft = lathe([[0, 0], [0.34, 0], [0.34, 0.10], [0.287, 0.20], [0.293, 0.47],
  [0.272, 2.80], [0.251, 3.59], [0.28, 3.66], [0.32, 3.74], [0.32, 3.87], [0, 3.87]], 20);
const palette = {
  wall: '#e2ba79', ashlar: '#d5ad72', trim: '#e8d8ba', granite: '#686462',
  glass: { color: '#475563', roughness: 0.39 }, sash: '#d4d7cf', iron: '#393838', wood: '#503523',
  roof: '#9e533d', seam: '#784336', brick: '#875340',
  slate: { color: '#424742', roughness: 0.62, metalness: 0.16 }, slateJoint: '#363a38', flagGreen: '#378252',
};

export const view = { bearing: 282, pitch: 60, maxZoom: 18.85 };

function entrance(f) {
  const c = f.length / 2;
  const axes = [0.105, 0.365, 0.505, 0.645, 0.895].map((t) => t * f.length);
  const doors = axes.slice(1, 4);
  const belt = 5.32;
  facade(f, PEDIMENT, [
    ...[axes[0], axes[4]].flatMap((u) => [
      { u, z: 0.15, w: 1.22, h: 0.65, floor: 'base' },
      { u, z: 1.78, w: 1.61, h: 2.45, rise: 0.4, floor: 'low' },
    ]),
    ...doors.map((u) => ({ u, z: 0.18, w: 1.99, h: 3.16, door: true, floor: 'entry' })),
    ...axes.flatMap((u) => [
      { u, z: 6.46, w: 1.72, h: 3.37, rise: 0.86 },
      { u, z: 11.02, w: 1.35, h: 1.77, floor: 'attic' },
    ]),
  ], { belt, crown: false });

  for (const t of [0.030, 0.064, 0.178, 0.211, 0.790, 0.825, 0.938, 0.970]) {
    pilaster(f, t * f.length, 6.40, 7.24, 0.57);
  }
  for (const u of [axes[0], axes[4]]) balustrade(f, u, 1.50, 0.19, 5.72, { posts: 6 });
  band(f, 'trim', 13.66, 0.18, 0.27);
  band(f, 'ashlar', 13.84, 0.65, 0.17);
  cornice(f, PEDIMENT, 0.57);

  // Трите врати с кръгли надсветлини зад четирите колони и балкона.
  const portal = f.wall(doors[0] - 1.35, 0.03, doors[2] + 1.35, 0.03);
  const pc = portal.length / 2;
  for (let i = 0; i < 3; i++) {
    const u = doors[i] - doors[0] + 1.35;
    portal.box('ashlar', u, 0.17, 3.22, 2.14, 0.36, 1.38);
    oculus(portal, u, 0.376, 3.87, 0.52, { trim: 'ashlar', cross: false });
    for (const s of [-1, 1]) {
      portal.box('trim', u + s * 0.92, 0.29, 0.20, 0.15, 0.48, 4.62);
      portal.box('trim', u + s * 0.85, 0.39, 3.44, 0.16, 0.16, 1.18);
    }
    portal.box('trim', u, 0.35, 3.22, 2.07, 0.52, 0.12);
  }
  const columnPos = spread(0, portal.length, 4);
  for (const u of columnPos) {
    portal.box('granite', u, 0.91, 0, 0.84, 0.9, 0.48);
    portal.shape('trim', entranceShaft, u, 0.94, 0.48);
    portal.box('trim', u, 0.94, 4.34, 0.78, 0.78, 0.15);
    portal.box('trim', u, 1.30, 5.66, 0.24, 0.30, 0.72);
  }
  portal.box('granite', pc, 0.91, 0.012, portal.length + 0.93, 1.53, 0.09);
  portal.box('ashlar', pc, 0.74, 0.10, portal.length + 0.83, 1.55, 0.12);
  portal.box('trim', pc, 0.73, 4.45, portal.length + 0.89, 1.87, 0.20);
  portal.box('ashlar', pc, 0.75, 4.65, portal.length + 0.91, 1.83, 0.63);
  portal.box('trim', pc, 0.76, 5.28, portal.length + 1.06, 1.99, 0.20);
  portal.box('trim', pc, 0.78, 5.48, portal.length + 1.21, 2.12, 0.18);
  for (let i = 0; i < 3; i++) balustrade(portal, (columnPos[i] + columnPos[i + 1]) / 2,
    portal.length / 3 - 0.19, 1.35, 5.66, { posts: 8 });
  for (const sign of [-1, 1]) {
    const u = pc + sign * (pc + 0.14);
    const end = sign < 0 ? portal.wall(u, 1.50, u, 0.02) : portal.wall(u, 0.02, u, 1.50);
    balustrade(end, 0.74, 1.51, 0, 5.66, { posts: 5 });
  }

  f.gable('wall', c, PEDIMENT - 0.03, f.length + 0.05, 4.21, -0.02, 0.18);
  for (const s of [-1, 1]) {
    const a = c + s * (f.length / 2 + 0.30);
    const x = c + s * f.length / 2;
    f.panel('trim', [[a, PEDIMENT - 0.09], [c, 19.65], [c, 19.34], [x, PEDIMENT - 0.17]], 0.08, 0.53);
    f.panel('ashlar', [[x, PEDIMENT - 0.06], [c, 19.35], [c, 19.03], [x - s * 0.77, PEDIMENT]], 0.16, 0.22);
    for (const t of spread(0.11, 0.96, 17)) {
      const u = c + (a - c) * t;
      f.box('trim', u, 0.33, 19.01 + (PEDIMENT - 18.99) * t, 0.15, 0.25, 0.17);
    }
  }
  cartouche(f, c, 15.68);
  return (g) => inscription(g, portal, 'БЪЛГАРСКА АКАДЕМИЯ НА НАУКИТЕ', pc, 1.676, 4.965, portal.length + 0.36, 0.40, '#37302b');
}

function turn(tower, angle, r = tower.r) {
  return [tower.x + r * Math.cos(angle), tower.y + r * Math.sin(angle)];
}

function circular(P, material, tower, z, profile, segments = 48) {
  P.own(material, lathe(profile, segments), new THREE.Matrix4().makeTranslation(tower.x, tower.y, z));
}

function diamondJoints(P, point, count, phase, levels) {
  const positions = [];
  const step = Math.PI * 2 / (count * 8);
  const onDome = (a, z) => {
    const level = Math.floor(z);
    const p = point(a, level, 0.017);
    const q = point(a, level + 1, 0.017);
    return p.map((v, i) => v + (q[i] - v) * (z - level));
  };
  for (let j = 0.34, row = 0; j < levels - 0.7; j += 0.23, row++) {
    for (let i = 0; i < count * 8; i++) {
      const a = phase + (i + (row % 2) / 2) * step;
      const b = a + step / 2;
      for (const [from, to] of [[a, b], [a + step, b]]) {
        const p = onDome(from, j), q = onDome(to, j + 0.23);
        const r = onDome(to + 0.005, j + 0.23), s = onDome(from + 0.005, j);
        positions.push(...p, ...s, ...r, ...p, ...r, ...q);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  P.own('slateJoint', g, new THREE.Matrix4());
}

function dome(P, tower, z, tall) {
  const r = tower.r - 0.14;
  const count = tall ? 8 : 6;
  const phase = (tall ? 28 : -81) * rad;
  const height = tall ? 4.84 : 3.92;
  const rings = [[1, 0], [0.98, 0.26], [0.90, 0.52], [0.75, 0.75], [0.53, 0.91], [0.29, 0.98], [0.14, 1]];
  const swell = (a) => {
    const width = tall ? 0.217 : 0.245;
    const distance = Math.acos(Math.cos((a - phase) * count)) / count;
    const k = Math.min(1, distance / width);
    return 0.65 * Math.sqrt(1 - k * k);
  };
  const point = (a, i, offset = 0) => {
    const [shape, h] = rings[i];
    return [...turn(tower, a, r * shape + offset), z + h * height + swell(a) * (1 - h) ** 2 + offset];
  };
  const n = count * 16;
  const vertices = [], indices = [];
  for (let j = 0; j < rings.length; j++) for (let i = 0; i <= n; i++) {
    const a = phase + i * Math.PI * 2 / n;
    vertices.push(...point(a, j));
    if (j === 0 || i === n) continue;
    const k = (j - 1) * (n + 1) + i;
    indices.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  P.own('slate', g, new THREE.Matrix4());
  diamondJoints(P, point, count, phase, rings.length - 1);
  for (let i = 0; i < count * 2; i++) {
    const a = phase + (i + 0.55) * Math.PI / count;
    for (let j = 0; j < rings.length - 1; j++) P.rod('iron', point(a, j, 0.026), point(a, j + 1, 0.026), 0.029);
  }

  // Кремавите полета около кръглите прозорци следват изрязаната стряха на купола.
  const drum = tower.top + 0.13;
  const wall = [], index = [];
  for (let i = 0; i <= n; i++) {
    const a = phase + i * Math.PI * 2 / n;
    wall.push(...turn(tower, a, r - 0.025), drum, ...turn(tower, a, r - 0.025), z + swell(a) + 0.052);
    if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  }
  const drumMesh = new THREE.BufferGeometry();
  drumMesh.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3));
  drumMesh.setIndex(index);
  drumMesh.computeVertexNormals();
  P.own('trim', drumMesh, new THREE.Matrix4());
  for (let i = 0; i < count; i++) {
    const a = phase + i * 2 * Math.PI / count;
    const f = P.wall(turn(tower, a - 0.19, r + 0.12), turn(tower, a + 0.19, r + 0.12));
    oculus(f, f.length / 2, 0.05, z - 0.30, tall ? 0.55 : 0.48);
    for (const shift of [-1, 1]) f.box('ashlar', f.length / 2 + shift * 0.68, 0.018, drum + 0.15, 0.115, 0.11, z - drum - 0.31);
  }
  circular(P, 'trim', tower, drum - 0.03, [[r - 0.06, 0], [r + 0.06, 0], [r + 0.06, 0.13], [r - 0.04, 0.18]]);
  circular(P, 'slate', tower, z + height - 0.04, [[0, 0], [r * 0.23, 0], [r * 0.23, 0.17], [r * 0.19, 0.26], [0, 0.26]]);
  return z + height + 0.22;
}

function flag(P, x, y, z) {
  P.rod('iron', [x, y, z], [x, y, z + 6.05], 0.035);
  for (const [j, mat] of ['sash', 'flagGreen', 'roof'].entries()) {
    const positions = [], indices = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const a = x + 1.71 * t;
      const b = y + 0.34 * Math.sin(t * Math.PI * 2) * t;
      const c = z + 5.97 - j * 0.34 - 0.29 * t + 0.12 * Math.sin(t * Math.PI * 2);
      positions.push(a, b, c, a, b, c - 0.34);
      if (i < 8) indices.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex([...indices, ...[...indices].reverse()]);
    // Всяка страна на плата има собствена нормала.
    const flat = g.toNonIndexed();
    g.dispose();
    flat.computeVertexNormals();
    P.own(mat, flat, new THREE.Matrix4());
  }
}

function rotunda(P, tower, tall) {
  const { x, y, r, top, start, span } = tower;
  const sector = span / 3 * rad;
  const bearing = start * rad;
  const belt = tall ? 5.10 : 5.29;
  for (let i = 0; i < 3; i++) {
    const a = bearing + i * sector;
    const f = P.wall(turn(tower, a), turn(tower, a + sector));
    const u = f.length / 2;
    const door = i === 1;
    const height = tall ? top - 0.83 : top - 0.38;
    facade(f, height, [
      ...(door ? [] : [{ u, z: 0.15, w: 1.41, h: 0.56, floor: 'base' }]),
      { u, z: door ? 0.19 : 1.26, w: door ? 1.85 : 1.65, h: door ? 4.34 : 3.18, rise: 0.83, floor: 'low', door },
      { u, z: belt + 1.10, w: 1.76, h: tall ? 3.20 : 3.90, rise: 0.88 },
      ...(tall ? [{ u, z: 10.76, w: 1.44, h: 1.99, floor: 'attic' }] : []),
    ], { belt, crown: false });
    for (const t of [0.12, 0.88]) pilaster(f, t * f.length, 6.30, height - 6.50, tall ? 0.37 : 0.32);
    balustrade(f, u, f.length - 0.19, 0.41, belt + 0.4, { posts: 10 });
    cornice(f, height, 0.42);
  }
  // Гърбът на ротондите е в тялото на съседните крила.
  for (let i = 0; i < 8; i++) {
    const arc = (360 - span) / 8 * rad;
    const a = bearing + 3 * sector + i * arc;
    const f = P.wall(turn(tower, a), turn(tower, a + arc));
    facade(f, top - 0.41, [], { stone: false, crown: false });
  }
  circular(P, 'wall', tower, top - 1.05, [[r - 0.24, 0], [r + 0.012, 0], [r + 0.012, 0.96]]);
  circular(P, 'trim', tower, top - 0.46, [[r - 0.17, 0], [r + 0.09, 0], [r + 0.13, 0.10],
    [r + 0.24, 0.16], [r + 0.24, 0.28], [r + 0.44, 0.37], [r + 0.45, 0.49], [r + 0.36, 0.57], [r - 0.13, 0.57]]);
  for (let i = 0; i < 38; i++) {
    const a = i * Math.PI * 2 / 38;
    const [bx, by] = turn(tower, a, r + 0.13);
    P.turned('trim', bx, by, top - 0.37, 0.34, 0.15, 0.17, a);
  }

  const cap = dome(P, tower, top + (tall ? 2.23 : 1.34), tall);
  if (tall) {
    circular(P, 'iron', tower, cap, [[0.92, 0], [1.01, 0], [1.01, 0.09], [0.93, 0.10]]);
    circular(P, 'iron', tower, cap + 0.49, [[0.92, 0], [1.01, 0], [1.01, 0.10], [0.93, 0.10]]);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const p = turn(tower, a, 0.95), q = turn(tower, a + Math.PI / 6, 0.95);
      P.rod('iron', [...p, cap + 0.06], [...p, cap + 0.51], 0.036);
      P.rod('iron', [...p, cap + 0.09], [...q, cap + 0.48], 0.017);
      P.rod('iron', [...q, cap + 0.09], [...p, cap + 0.48], 0.017);
    }
    flag(P, x, y, cap);
  } else {
    circular(P, 'iron', tower, cap - 0.04, [[0, 0], [0.51, 0], [0.57, 0.12], [0.32, 0.28], [0.16, 0.35],
      [0.20, 0.46], [0.10, 0.64], [0.15, 0.76], [0, 0.89]], 24);
    P.rod('iron', [x, y, cap + 0.65], [x, y, cap + 2.66], 0.037);
    P.rod('iron', [x - 0.18, y, cap + 1.85], [x + 0.18, y, cap + 1.85], 0.028);
  }
  if (!tall) return null;
  const f = P.wall(turn(tower, bearing + sector), turn(tower, bearing + 2 * sector));
  return (g) => inscription(g, f, 'КНИЖАРНИЦА НА БАН', f.length / 2, 0.14, belt + 0.08, f.length - 0.24, 0.39, '#483a29');
}

function rear(P, walls, height, courtyard = false) {
  for (const f of walls) {
    const centres = bays(f.length, courtyard ? 2.35 : 3.2, 1.35);
    const windows = centres.flatMap((u) => [1.22, 4.94, 8.46].map((z, i) => ({
      u, z, w: i === 0 ? 1.08 : 1.19, h: i === 2 ? 1.55 : 1.97, floor: 'attic',
    })));
    facade(f, height, windows, { stone: false });
  }
}

function draw(P, plan) {
  const [p, court] = plan;
  const wall = (a, b) => P.wall(p[a], p[b]);
  // Редът на точките на външния кадастрален пръстен е обратно на часовника.
  const old = wall(40, 41), newWing = wall(46, 47), street = wall(0, 1);
  wing(old, EAVE, spread(2.62, old.length - 2.12, 5), { older: true, attic: [3, 4] });
  wing(newWing, NORTH_EAVE, spread(2.42, newWing.length - 3.42, 5), { belt: 5.13 });
  wing(street, NORTH_EAVE, spread(2.08, street.length - 1.77, 5), { belt: 5.13 });
  const southWing = wall(21, 22);
  wing(southWing, EAVE, [2.28, 6.14, 12.0, 16.95, 21.90], { older: true, attic: [0, 1] });
  rear(P, [wall(19, 20)], EAVE);
  rear(P, p.slice(1, 19).map((_, i) => wall(i + 1, i + 2)).filter((f) => f.length > 0.2), EAVE - 0.52);
  rear(P, outline(P, court, 0.08, true), EAVE - 0.56, true);

  const mainSign = entrance(wall(42, 45));
  const bookshop = rotunda(P, NORTH, true);
  rotunda(P, SOUTH, false);
  for (const [a, b, tower, eave] of [[22, 40, SOUTH, EAVE], [47, 0, NORTH, NORTH_EAVE]]) {
    facade(P.wall(p[a], turn(tower, tower.start * rad)), eave, []);
    facade(P.wall(turn(tower, (tower.start + tower.span) * rad), p[b]), eave, []);
  }
  for (const [a, b, eave] of [[20, 21, EAVE], [41, 42, EAVE], [45, 46, NORTH_EAVE]]) {
    facade(wall(a, b), eave, [], { crown: false });
  }
  for (const [f, eave] of [[old, EAVE], [newWing, NORTH_EAVE], [street, NORTH_EAVE], [southWing, EAVE]]) {
    P.rod('iron', [...f.point(0.25, 0.29), eave - 0.05], [...f.point(f.length - 0.25, 0.29), eave - 0.05], 0.055);
    const u = f.length - 0.28;
    P.rod('iron', [...f.point(u, 0.14), 0.68], [...f.point(u, 0.14), eave - 0.45], 0.047);
  }
  // Ниските връзки са зад ротондите и портала. Дворът остава отворен.
  const joins = [...p.slice(0, 23), ...p.slice(40, 42), [8.18, -6.9], [3.45, 8.32], ...p.slice(46, 48), p[0]];
  P.prism('roof', [joins, court], NORTH_EAVE - 0.25, 0.14);
  roofs(P, plan, EAVE, NORTH_EAVE, PEDIMENT);
  return (g) => {
    mainSign(g);
    bookshop(g);
  };
}

export function build(footprint) {
  const parts = new Parts(palette);
  const lettering = draw(parts, localPlan(footprint, AXIS));
  const facadeModel = parts.build({ indexed: true });
  facadeModel.rotation.z = AXIS * rad;
  lettering(facadeModel);
  return new THREE.Group().add(facadeModel);
}
