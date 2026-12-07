// Народен театър „Иван Вазов“. Мерки в метри, предната фасада гледа към +Y.
import * as THREE from 'three';

const AXIS = THREE.MathUtils.degToRad(50.5);
export const THEATRE_VIEW = { bearing: 114, pitch: 65, maxZoom: 19 };

const colors = {
  brick: '#a44a37', brickLight: '#b95d44', base: '#b4a08b', stone: '#ebdfc3',
  shade: '#c4b397', roof: '#53645c', copper: '#5e7668', seam: '#4f6458',
  dark: '#354039', gold: '#bb9652', relief: '#dec49a', bronze: '#4c4a3b',
};
const materials = Object.fromEntries(Object.entries(colors).map(([name, color]) => [
  name, new THREE.MeshStandardMaterial({ color, roughness: 0.84 }),
]));
const cube = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(1, 12, 8);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2);
const fluted = new THREE.CylinderGeometry(0.82, 1, 1, 48, 1).rotateX(Math.PI / 2);
const shaft = fluted.attributes.position;
for (let i = 0; i < shaft.count; i++) {
  const x = shaft.getX(i), y = shaft.getY(i);
  const groove = 0.962 + 0.038 * Math.cos(16 * Math.atan2(y, x));
  shaft.setXY(i, x * groove, y * groove);
}
fluted.computeVertexNormals();

function frontShape(points) {
  return new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
}

function mergePieces(group, pieces) {
  const matrix = new THREE.Matrix4();
  for (const [material, parts] of pieces) {
    const count = parts.reduce((total, { geometry }) => total + (geometry.index?.count ?? geometry.attributes.position.count), 0);
    const points = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    let offset = 0;
    for (const { geometry, at, size, rotation } of parts) {
      matrix.makeRotationZ(rotation).scale(new THREE.Vector3(...size)).setPosition(...at);
      const placed = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrix);
      points.set(placed.attributes.position.array, offset);
      normals.set(placed.attributes.normal.array, offset);
      offset += placed.attributes.position.array.length;
      placed.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    group.add(new THREE.Mesh(geometry, materials[material]));
  }
}

function inscription(group, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 55px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#795828';
  ctx.fillText('НАРОДЕН ТЕАТЪР · ИВАН ВАЗОВ', 600, 49);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(19.2, 1.54),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  sign.position.set(0, y, z);
  sign.rotation.set(Math.PI / 2, Math.PI, 0);
  group.add(sign);
}

export function buildNationalTheatre(footprint, project) {
  const [ox, oy] = project(footprint.at);
  const c = Math.cos(AXIS), s = Math.sin(AXIS);
  const plan = footprint.rings.map((ring) => ring.map((point) => {
    const [px, py] = project(point);
    const x = px - ox, y = py - oy;
    return [c * x + s * y, -s * x + c * y];
  }));
  const front = Math.max(...plan[0].map(([, y]) => y));
  const stairEdge = plan[0].filter(([, y]) => y > front - 0.85).map(([x]) => x);
  const centre = (Math.min(...stairEdge) + Math.max(...stairEdge)) / 2;
  const outline = plan.map((ring) => ring.map(([x, y]) => new THREE.Vector2(x - centre, y - front)));
  const model = new THREE.Group();
  const building = new THREE.Group();
  building.position.set(c * centre - s * front, s * centre + c * front, 0);
  building.rotation.z = AXIS;
  model.add(building);

  const pieces = new Map();
  const owned = [];
  function add(name, geometry, at, size = [1, 1, 1], rotation = 0) {
    if (!pieces.has(name)) pieces.set(name, []);
    pieces.get(name).push({ geometry, at, size, rotation });
  }
  function own(name, geometry, at = [0, 0, 0], rotation = 0) {
    owned.push(geometry);
    add(name, geometry, at, [1, 1, 1], rotation);
  }
  function block(name, x, y, bottom, w, d, h) {
    add(name, cube, [x, y, bottom + h / 2], [w, d, h]);
  }
  function raised(points, name, x, y, depth, rotation = 0) {
    const panel = new THREE.ExtrudeGeometry(frontShape(points), { depth, bevelEnabled: false });
    own(name, panel.rotateX(Math.PI / 2), [x, y, 0], rotation);
  }
  function arched(name, x, y, z, width, height, rotation = 0) {
    const radius = width / 2;
    const spring = z + height - radius;
    const top = Array.from({ length: 11 }, (_, i) => {
      const a = i * Math.PI / 10;
      return [radius * Math.cos(a), spring + radius * Math.sin(a)];
    });
    raised([[-radius, z], [radius, z], ...top], name, x, y, 0.12, rotation);
  }
  function roof(name, x, y, z, w, d, h, topW, topD) {
    const lower = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    const upper = [[-topW / 2, -topD / 2], [topW / 2, -topD / 2], [topW / 2, topD / 2], [-topW / 2, topD / 2]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      ...lower.flatMap(([u, v]) => [u, v, 0]), ...upper.flatMap(([u, v]) => [u, v, h]),
    ], 3));
    g.setIndex([0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7, 4,5,6,4,6,7]);
    const flat = g.toNonIndexed();
    g.dispose();
    flat.computeVertexNormals();
    own(name, flat, [x, y, z]);
    if (name === 'copper' && d > 18) {
      for (let i = 1; i < 13; i++) {
        const t = i / 13 - 0.5;
        for (const sign of [-1, 1]) {
          rod('seam', [x + sign * w / 2, y + t * d, z + 0.023], [x + sign * topW / 2, y + t * topD, z + h + 0.023], 0.027);
        }
      }
    }
  }
  function rod(name, start, end, radius) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const geometry = cylinder.clone().scale(radius, radius, direction.length());
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.normalize());
    own(name, geometry.applyQuaternion(rotation), a.lerp(b, 0.5).toArray());
  }

  const plinth = new THREE.Shape(outline[0]);
  plinth.holes = outline.slice(1).map((ring) => new THREE.Path(ring));
  own('base', new THREE.ExtrudeGeometry(plinth, { depth: 0.92, bevelEnabled: false }));
  block('brick', 0.2, -18.3, 0.9, 33.8, 24.7, 13.7);
  block('brick', 1.4, -39, 0.9, 42.8, 32, 13.7);
  block('brickLight', 0, -60.7, 0.9, 39.4, 12.7, 15.4);
  block('brick', -14.8, -75.9, 0.9, 11.6, 15.2, 13.8);
  block('brick', 15.4, -78, 0.9, 11.6, 16, 13.8);
  block('shade', 0, -72.4, 0.9, 19.3, 3.9, 12.8);
  block('stone', 1.4, -40, 13.85, 43.4, 30, 0.52);
  block('stone', 0, -60.2, 15.7, 39.9, 13, 0.45);
  roof('roof', 0.2, -20.6, 14.6, 34.8, 22.8, 5.2, 5, 10.1);
  roof('copper', 1.4, -43.2, 14.6, 43.4, 30.2, 6.4, 2.7, 23);
  block('brick', -0.5, -59.9, 16.3, 26.4, 16.2, 7.9);
  block('stone', -0.5, -59.9, 23.65, 27.1, 16.7, 0.58);
  roof('copper', -0.5, -59.9, 24.23, 27.1, 16.7, 3.9, 21.3, 10.1);
  roof('roof', -0.5, -59.9, 28.13, 21.3, 10.1, 0.72, 19.7, 7.9);
  for (const x of [-10.2, -6.32, -2.44, 1.44, 5.32, 9.2]) {
    arched('shade', x, -51.76, 19.52, 1.94, 3.54);
    arched('dark', x, -51.6, 19.71, 1.45, 3.1);
    block('stone', x - 1.85, -51.77, 18.54, 0.44, 0.43, 4.9);
  }
  for (const x of [-6.6, -0.5, 5.6]) {
    rod('shade', [x, -53.34, 26.28], [x, -53.14, 26.46], 0.67);
    rod('dark', [x, -53.12, 26.47], [x, -53.03, 26.5], 0.45);
  }
  for (const x of [-14.8, 15.4]) roof('roof', x, -77, 14.65, 12.2, 15.8, 2.65, 1.7, 8.7);
  for (const sign of [-1, 1]) {
    for (const y of [-27, -31.4, -35.8, -40.2, -44.6, -49, -53.4]) {
      const side = 1.4 + sign * 21.4;
      const rotation = -sign * Math.PI / 2;
      block('shade', side, y + 1.76, 1.1, 0.48, 0.51, 12.6);
      arched('stone', side + sign * 0.12, y, 6.1, 2.32, 4.7, rotation);
      arched('dark', side + sign * 0.19, y, 6.42, 1.66, 4.02, rotation);
      block('shade', side + sign * 0.23, y, 7.1, 0.13, 1.63, 0.13);
      block('dark', side + sign * 0.13, y, 2.2, 0.19, 1.65, 2.3);
      block('stone', side + sign * 0.24, y, 2.05, 0.5, 2.13, 0.22);
    }
    for (const z of [1.01, 5.65, 11.55, 13.65]) block('stone', 1.4 + sign * 21.49, -40, z, 0.45, 30, 0.24);
  }

  // Стълби, шест колони с канелюри, три прохода и релефът в тимпана.
  for (let i = 0; i < 6; i++) block('stone', 0, -3.1 - i * 0.27, i * 0.135, 20.3, 5.6, 0.94);
  block('stone', 0, -5.35, 1.62, 20.1, 4.7, 0.22);
  for (const x of [-5.91, 0, 5.91]) {
    arched('shade', x, -5.76, 1.84, 3.05, 6.75);
    arched('dark', x, -5.65, 1.84, 2.35, 6.12);
    block('gold', x, -5.54, 2.03, 0.13, 0.15, 5.7);
  }
  for (const x of [-8.65, -5.19, -1.73, 1.73, 5.19, 8.65]) {
    block('shade', x, -3.68, 1.83, 1.63, 1.6, 0.25);
    add('stone', cylinder, [x, -3.68, 2.25], [0.71, 0.71, 0.37]);
    add('stone', fluted, [x, -3.68, 6.74], [0.61, 0.61, 8.6]);
    add('relief', cylinder, [x, -3.68, 11.21], [0.68, 0.68, 0.42]);
    for (const side of [-1, 1]) add('stone', sphere, [x + side * 0.48, -3.25, 11.39], [0.29, 0.27, 0.31]);
    block('stone', x, -3.68, 11.55, 1.48, 1.46, 0.26);
  }
  for (const [z, w, d, h, color] of [
    [11.81, 19.6, 4.45, 0.26, 'shade'],
    [12.07, 20.1, 4.65, 1.15, 'stone'],
    [13.22, 21.05, 4.9, 0.35, 'stone'],
  ]) block(color, 0, -4.15, z, w, d, h);
  for (let i = -20; i <= 20; i++) block('shade', i * 0.46, -1.78, 13.17, 0.25, 0.47, 0.18);
  inscription(building, -1.807, 12.56);
  const pediment = [[-10.53, 13.57], [10.53, 13.57], [0, 17.45]];
  raised(pediment, 'stone', 0, -1.65, 5.03);
  raised([[-8.82, 13.83], [8.82, 13.83], [0, 17.03]], 'shade', 0, -1.61, 0.12);
  rod('stone', [-10.62, -1.56, 13.57], [0, -1.56, 17.49], 0.21);
  rod('stone', [0, -1.56, 17.49], [10.62, -1.56, 13.57], 0.21);
  block('stone', 0, -1.51, 13.52, 21.2, 0.46, 0.26);
  for (const [x, height, lean] of [[-5.8, 0.76, 0.5], [-3.6, 1.22, 0.5], [-1.9, 1.67, -0.36], [0, 2.63, 0],
    [1.85, 1.67, 0.36], [3.64, 1.22, -0.5], [5.78, 0.76, -0.5]]) {
    const z = 13.83;
    add('relief', sphere, [x, -1.5, z + height * 0.38], [0.66, 0.17, height * 0.41]);
    add('gold', sphere, [x + lean * 0.35, -1.44, z + height * 0.7], [0.38, 0.2, height * 0.24]);
    add('relief', sphere, [x + lean, -1.42, z + height * 0.91], [0.24, 0.17, 0.25]);
  }

  // Червените кули и бронзовите колесници над тях.
  for (const x of [-13.84, 14.06]) {
    block('brickLight', x, -8.97, 0.91, 6.4, 7.9, 16.7);
    block('stone', x, -8.97, 1.14, 6.64, 8.05, 0.75);
    for (const z of [5.43, 12.11, 14.89, 17.43]) block('stone', x, -8.97, z, 6.91, 8.37, 0.4);
    for (const a of [-2.57, 2.57]) {
      block('stone', x + a, -4.94, 1.89, 0.67, 0.49, 15.55);
      block('stone', x + a, -12.9, 1.89, 0.67, 0.38, 15.55);
    }
    for (const [z, h] of [[2.3, 2.95], [6.25, 5.27], [13.1, 1.41]]) {
      arched('shade', x, -4.96, z, 2.95, h);
      arched('dark', x, -4.83, z + 0.17, 2.21, h - 0.48);
      block('stone', x, -4.85, z - 0.09, 3.2, 0.64, 0.27);
    }
    block('shade', x, -8.97, 17.83, 6.75, 7.64, 0.31);
    const dome = new THREE.LatheGeometry(
      [[3.3, 0], [3.27, 0.54], [3.08, 1.22], [2.78, 1.79], [2.31, 2.29], [1.71, 2.74], [0, 3.15]]
        .map(([r, z]) => new THREE.Vector2(r, z)), 24,
    ).rotateX(Math.PI / 2).scale(1, 1.11, 1);
    own('copper', dome, [x, -8.97, 18.13]);
    block('stone', x, -8.97, 20.99, 3.12, 4.11, 0.4);
    block('bronze', x, -8.97, 21.38, 3.18, 3.63, 0.33);
    for (const a of [-0.98, 0, 0.98]) {
      const lx = x + a;
      const y = -8.47 + (a === 0 ? 0.28 : 0);
      add('bronze', sphere, [lx, y, 22.49], [0.37, 1.03, 0.48]);
      add('bronze', sphere, [lx, y + 0.77, 22.93], [0.39, 0.49, 0.55]);
      add('bronze', sphere, [lx, y + 1.09, 23.09], [0.25, 0.34, 0.27]);
      for (const ear of [-0.16, 0.16]) add('bronze', sphere, [lx + ear, y + 1.02, 23.31], [0.09, 0.1, 0.1]);
      for (const leg of [-0.24, 0.24]) {
        rod('bronze', [lx + leg, y - 0.72, 22.41], [lx + leg, y - 0.89, 21.67], 0.096);
        rod('bronze', [lx + leg, y + 0.6, 22.52], [lx + leg, y + 1.32, 21.88 + leg], 0.096);
      }
    }
    const wing = [[0, 22.78], [0.26, 23.66], [0.91, 24.2], [0.79, 23.51], [0.52, 22.97]];
    raised(wing, 'bronze', x, -9.84, 0.16);
    raised(wing.map(([u, z]) => [-u, z]), 'bronze', x, -9.84, 0.16);
    add('bronze', sphere, [x, -9.58, 22.97], [0.36, 0.31, 0.91]);
    add('bronze', sphere, [x, -9.58, 23.98], [0.24, 0.2, 0.27]);
    rod('bronze', [x - 0.18, -9.57, 23.29], [x - 0.69, -8.67, 23.54], 0.12);
    rod('bronze', [x + 0.18, -9.57, 23.29], [x + 0.58, -9.21, 24.46], 0.12);
    rod('bronze', [x + 0.59, -9.22, 24.41], [x + 0.67, -9.27, 24.93], 0.12);
  }

  mergePieces(building, pieces);
  owned.forEach((geometry) => geometry.dispose());
  return model;
}
