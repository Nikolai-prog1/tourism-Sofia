import * as THREE from 'three';
import { insideRing } from './geom.js?v=6785295';
import { ringsAround } from './frame.js?v=6785295';
import { buildTemple } from './temple.js?v=6785295';
import { placeOf } from './layers.js?v=6785295';
import { architecture, monuments } from './landmark-designs.js?v=6785295';
import { templeViews } from './models.js?v=6785295';
import { detailed } from './buildings/registry.js?v=6785295';

const modules = Object.fromEntries(await Promise.all(Object.entries(detailed).map(async ([key, load]) => {
  try {
    return [key, await load()];
  } catch (error) {
    console.warn(`Модел ${key}:`, error);
    return [key, null];
  }
})));

// Кой модел има записът, решава sites.js; тук само се строи.
const modelOf = (layer, feature, atlas) => placeOf(atlas, layer, feature).model;
const detailedModule = (model) => model?.kind === 'detailed' ? modules[model.key] : null;

const block = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(0.5, 12, 8);
const column = new THREE.CylinderGeometry(0.47, 0.53, 1, 16).rotateX(Math.PI / 2);
const octagon = new THREE.CylinderGeometry(0.44, 0.5, 1, 8).rotateX(Math.PI / 2);
const robe = new THREE.CylinderGeometry(0.20, 0.50, 1, 14).rotateX(Math.PI / 2);
const wreath = new THREE.TorusGeometry(0.4, 0.074, 8, 24).rotateX(-Math.PI / 2);
const dome = new THREE.LatheGeometry(
  [[0.5, 0], [0.49, 0.19], [0.45, 0.43], [0.36, 0.68], [0.24, 0.88], [0, 1]]
    .map(([r, z]) => new THREE.Vector2(r, z)), 20,
).rotateX(Math.PI / 2);
const sunburst = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 112 }, (_, i) => {
  const angle = i * Math.PI / 56;
  const radius = [0.29, 0.46, 0.50, 0.36][i % 4];
  return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
}))).rotateX(-Math.PI / 2);
const roundel = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);
const dark = '#3e4c4e';
const gold = '#c9a155';
const materials = new Map();

export function landmarkView(layer, feature, atlas) {
  let model = modelOf(layer, feature, atlas);
  const custom = detailedModule(model);
  if (custom) return custom.view ?? null;
  if (model?.kind === 'detailed') model = model.fallback;
  if (model?.kind === 'temple') return templeViews[model.key.slice(2)] ?? null;
  const spec = model && (architecture[model.key] ?? monuments[model.key]);
  if (!spec) return null;
  if (spec.form === 'ndk') return { bearing: 179, pitch: 60, maxZoom: 17.85 };
  return { bearing: (spec.face + 166) % 360, pitch: 59, maxZoom: spec.form === 'tv' ? 16.8 : 18.8 };
}

function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.84 }));
  return materials.get(color);
}

function pieces(group) {
  const batches = new Map();
  const matrix = new THREE.Matrix4();
  const lean = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  return {
    put(geometry, color, x, y, z, w, d, h, angle = 0, tilt = 0) {
      if (!batches.has(geometry)) batches.set(geometry, new Map());
      const shades = batches.get(geometry);
      if (!shades.has(color)) shades.set(color, []);
      matrix.makeRotationZ(angle);
      if (tilt) matrix.multiply(lean.makeRotationY(tilt));
      shades.get(color).push(matrix.scale(scale.set(w, d, h)).setPosition(x, y, z).clone());
    },
    finish() {
      for (const [geometry, shades] of batches) {
        for (const [color, matrices] of shades) {
          const mesh = new THREE.InstancedMesh(geometry, material(color), matrices.length);
          matrices.forEach((value, i) => mesh.setMatrixAt(i, value));
          mesh.computeBoundingSphere();
          group.add(mesh);
        }
      }
    },
  };
}

function shapeOf([outline, ...holes]) {
  const ring = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(ring(outline));
  shape.holes = holes.map((points) => new THREE.Path(ring(points)));
  return shape;
}

function section(group, rings, bottom, depth, wall, roof = wall) {
  const geometry = new THREE.ExtrudeGeometry(shapeOf(rings), { depth, bevelEnabled: false });
  const mesh = new THREE.Mesh(geometry, [material(roof), material(wall)]);
  mesh.position.z = bottom;
  group.add(mesh);
}

const localRings = (footprint, origin, project) => footprint && ringsAround(footprint.rings, origin, project);

function frame(group, rings, face) {
  const direction = -THREE.MathUtils.degToRad(face);
  let best = 0;
  let angle = direction;
  const outline = rings[0];
  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i - 1], [xx, yy] = outline[i];
    const delta = Math.atan2(yy - y, xx - x) - direction;
    const turn = delta - Math.round(delta / (Math.PI / 2)) * (Math.PI / 2);
    const score = Math.hypot(xx - x, yy - y) * (1 - 2 * Math.abs(turn));
    if (Math.abs(turn) < Math.PI / 7 && score > best) { best = score; angle = direction + turn; }
  }
  group.rotation.z = angle;
  const c = Math.cos(angle), s = Math.sin(angle);
  return rings.map((ring) => ring.map(([x, y]) => [x * c + y * s, -x * s + y * c]));
}

function rect(x, y, w, d) {
  return [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2], [x - w / 2, y - d / 2]];
}

function chamfer(x, y, w, d, cx, cy = cx) {
  const a = w / 2, b = d / 2;
  return [[-a + cx, -b], [a - cx, -b], [a, -b + cy], [a, b - cy], [a - cx, b],
    [-a + cx, b], [-a, b - cy], [-a, -b + cy], [-a + cx, -b]].map(([u, v]) => [x + u, y + v]);
}

function hip(group, color, x, y, z, w, d, rise, topW, topD, standingSeams = false) {
  const g = new THREE.BufferGeometry();
  const bottom = rect(0, 0, w, d).slice(0, 4), top = rect(0, 0, topW, topD).slice(0, 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    ...bottom.flatMap(([u, v]) => [u, v, 0]), ...top.flatMap(([u, v]) => [u, v, rise]),
  ], 3));
  g.setIndex([0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7, 4,5,6,4,6,7]);
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  const mesh = new THREE.Mesh(flat, material(color));
  mesh.position.set(x, y, z);
  group.add(mesh);
  if (!standingSeams) return;
  const seams = [];
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    const length = Math.hypot(bottom[next][0] - bottom[side][0], bottom[next][1] - bottom[side][1]);
    const panels = Math.max(2, Math.round(length / 2.3));
    const at = (ring, f, height) => [
      THREE.MathUtils.lerp(ring[side][0], ring[next][0], f),
      THREE.MathUtils.lerp(ring[side][1], ring[next][1], f), height + 0.035,
    ];
    for (let j = 1; j < panels; j++) {
      const t = j / panels, delta = 0.096 / length;
      const a = at(bottom, t - delta, 0), b = at(bottom, t + delta, 0);
      const c = at(top, t + delta, rise), e = at(top, t - delta, rise);
      seams.push(...a, ...b, ...c, ...a, ...c, ...e);
    }
  }
  const ribs = new THREE.BufferGeometry();
  ribs.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  ribs.computeVertexNormals();
  const tone = '#' + new THREE.Color(color).multiplyScalar(0.73).getHexString();
  mesh.add(new THREE.Mesh(ribs, material(tone)));
}

function barrelRoof(group, color, x, y, z, width, depth, rise) {
  const across = Math.min(width, depth), length = Math.max(width, depth);
  const shape = new THREE.Shape();
  shape.moveTo(-across / 2, 0);
  shape.lineTo(across / 2, 0);
  shape.absellipse(0, 0, across / 2, rise, 0, Math.PI);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 10 })
    .rotateX(Math.PI / 2).translate(0, length / 2, 0);
  if (width > depth) geometry.rotateZ(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(x, y, z);
  group.add(mesh);
}

// Покривите стъпват върху крилата на сградата, без да покриват дворните пространства.
function roofSpans([outline, ...holes], x, y, w, d, limit) {
  const cells = 22, dx = w / cells, dy = d / cells;
  const originX = x - w / 2, originY = y - d / 2;
  const corners = [[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92], [0.5, 0.5]];
  const inside = (u, v) => insideRing(u, v, outline) && !holes.some((ring) => insideRing(u, v, ring));
  const free = Array.from({ length: cells }, (_, row) => Array.from({ length: cells }, (_, col) =>
    corners.every(([u, v]) => inside(originX + (col + u) * dx, originY + (row + v) * dy))));
  const spans = [];
  for (let k = 0; k < limit; k++) {
    let best, area = 0;
    for (let low = 0; low < cells; low++) {
      const strip = Array(cells).fill(true);
      for (let high = low; high < cells; high++) {
        let left = 0;
        for (let right = 0; right < cells; right++) {
          strip[right] &&= free[high][right];
          if (!strip[right]) {
            left = right + 1;
            continue;
          }
          const columns = right - left + 1, rows = high - low + 1;
          if (columns * rows <= area || Math.min(columns * dx, rows * dy) < Math.min(7, 0.15 * Math.min(w, d))) continue;
          area = columns * rows;
          best = [left, low, columns, rows];
        }
      }
    }
    if (!best || area < (k ? 8 : 1)) break;
    const [left, low, columns, rows] = best;
    spans.push([originX + (left + columns / 2) * dx, originY + (low + rows / 2) * dy, columns * dx, rows * dy]);
    for (let row = low; row < low + rows; row++) free[row].fill(false, left, left + columns);
  }
  return spans;
}

const archFace = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.05);
  shape.absellipse(0, 0.05, 0.5, 0.45, 0, Math.PI);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 10 })
    .rotateX(Math.PI / 2).translate(0, 0.5, 0);
})();
const gableFace = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1),
]), { depth: 1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.5, 0);

function facadeRows(put, rings, spec, front) {
  for (const [ringIndex, ring] of rings.entries()) {
    const ccw = THREE.ShapeUtils.area(ring.map(([x, y]) => new THREE.Vector2(x, y))) > 0;
    const side = ccw === (ringIndex === 0) ? 1 : -1;
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = ring[i - 1], [u, v] = ring[i];
      const dx = u - x, dy = v - y;
      const length = Math.hypot(dx, dy);
      if (length < 1.6) continue;
      const angle = Math.atan2(dy, dx);
      const nx = side * dy / length, ny = -side * dx / length;
      const bays = Math.max(1, Math.round(length / spec.bays));
      const spacing = length / bays;
      const panel = (shape, color, along, z, width, height, offset, depth) =>
        put(shape, color, x + dx * along + nx * offset, y + dy * along + ny * offset,
          z, width, depth, height, angle);

      for (const [z, height, color] of spec.bands ?? []) {
        panel(block, color, 0.5, z, length + 0.08, height, 0.1, 0.36);
      }
      if (spec.pilasters) {
        const [bottom, top] = spec.pilasters;
        for (let bay = 0; bay <= bays; bay++) {
          panel(block, spec.trim, bay / bays, (top + bottom) / 2, 0.31, top - bottom, 0.10, 0.42);
        }
      }
      for (const row of spec.rows) {
        const { bottom, top, count, glass, cladding, frame: frameColor = spec.trim } = row;
        const story = (top - bottom) / count;
        const opening = spacing * row.width;
        const height = story * row.height;
        const shape = row.arch ? archFace : block;
        if (cladding) panel(block, cladding, 0.5, (bottom + top) / 2, length, top - bottom, 0.025, 0.09);
        for (let level = 0; level < count; level++) {
          const z = bottom + story * (level + 0.5);
          for (let bay = 0; bay < bays; bay++) {
            const at = (bay + 0.5) / bays;
            panel(shape, frameColor, at, z, opening + 0.11, height + 0.13, 0.10, 0.23);
            panel(shape, glass, at, z, opening, height, 0.23, 0.06);
            if (opening > 1.1) {
              panel(block, frameColor, at, z - height * (row.arch ? 0.09 : 0), 0.056, height * (row.arch ? 0.81 : 0.97), 0.27, 0.07);
            }
            if (row.arch) panel(block, spec.trim, at, z - height * 0.52, opening + 0.25, 0.14, 0.17, 0.42);
          }
        }
      }
    }
  }

  if (!spec.entrance) return;
  const { count, width, height, balcony, canopy } = spec.entrance;
  const span = Math.min(width, front.length * 0.92);
  const bay = span / count;
  for (let i = 0; i < count; i++) {
    const x = front.x + bay * (i - (count - 1) / 2);
    put(block, spec.trim, x, front.y + 0.20, height / 2, bay * 0.85, 0.52, height);
    put(block, dark, x, front.y + 0.48, height / 2, bay * 0.68, 0.12, height * 0.88);
    if (balcony) {
      put(block, spec.trim, x, front.y + 0.55, balcony, bay * 0.82, 1.16, 0.24);
      put(block, spec.trim, x, front.y + 1.10, balcony + 0.68, bay * 0.82, 0.20, 0.16);
      for (const offset of [-0.33, -0.17, 0, 0.17, 0.33]) {
        put(block, spec.trim, x + bay * offset, front.y + 1.0, balcony + 0.33, 0.14, 0.27, 0.65);
      }
    }
  }
  if (canopy) put(block, spec.trim, front.x, front.y + canopy / 2, height + 0.22, span, canopy, 0.3);
}

function windows(put, rings, spec) {
  const story = spec.h / spec.floors;
  const plinth = '#' + new THREE.Color(spec.stone).lerp(new THREE.Color('#8a7b6f'), 0.28).getHexString();
  const sash = '#635b50';
  for (const ring of rings) {
    const ccw = THREE.ShapeUtils.area(ring.map(([x, y]) => new THREE.Vector2(x, y))) > 0;
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = ring[i - 1], [u, v] = ring[i];
      const dx = u - x, dy = v - y;
      const length = Math.hypot(dx, dy);
      if (length < 2.8) continue;
      const angle = Math.atan2(dy, dx);
      const nx = (ccw ? 1 : -1) * dy / length, ny = (ccw ? -1 : 1) * dx / length;
      const bays = Math.min(20, Math.max(1, Math.round(length / spec.bays)));
      const opening = Math.min(2.2, length / bays * 0.49);
      const glass = spec.arches ? archFace : block;
      for (const [height, depth, width, tint] of [
        [0.58, 0.62, 1.10, plinth], [1.18, 0.68, 0.18, spec.trim],
        [spec.h - 0.63, 0.45, 0.22, spec.trim], [spec.h - 0.27, 0.87, 0.29, spec.trim],
      ]) {
        put(block, tint, x + dx / 2 + nx * 0.23, y + dy / 2 + ny * 0.23, height, length + 0.16, depth, width, angle);
      }
      if (spec.baseCourses) for (let z = 1.6; z < story * 1.22; z += 0.57) {
        put(block, plinth, x + dx / 2 + nx * 0.10, y + dy / 2 + ny * 0.10, z, length + 0.08, 0.24, 0.08, angle);
      }
      if (spec.form === 'baths') for (const z of [1.32, 2.45, 3.58, 4.71, 5.84, 6.97, 8.1, 9.23, 10.36]) {
        put(block, z > 7 ? '#864a39' : spec.trim, x + dx / 2 + nx * 0.05, y + dy / 2 + ny * 0.05,
          z, length + 0.085, 0.17, 0.14, angle);
      }
      for (let b = 0; b < bays; b++) {
        const run = (b + 0.5) / bays;
        const px = x + dx * run, py = y + dy * run;
        if (spec.pilasters || spec.bands) {
          const offset = (b + 0.09) / bays;
          put(block, spec.trim, x + dx * offset + nx * 0.13, y + dy * offset + ny * 0.13,
            spec.h * 0.51, 0.31, 0.47, spec.h - 1.1, angle);
        }
        for (let level = 0; level < spec.floors; level++) {
          const z = story * (level + 0.53), height = story * (level === 0 && spec.arches ? 0.62 : 0.48);
          const openingWidth = level === spec.floors - 1 && spec.floors > 2 ? opening * 0.88 : opening;
          put(glass, spec.trim, px + nx * 0.15, py + ny * 0.15, z, openingWidth + 0.34, 0.45, height + 0.29, angle);
          put(glass, sash, px + nx * 0.37, py + ny * 0.37, z, openingWidth + 0.04, 0.12, height + 0.03, angle);
          put(glass, dark, px + nx * 0.44, py + ny * 0.44, z, openingWidth * 0.87, 0.045, height * 0.91, angle);
          put(block, spec.trim, px + nx * 0.34, py + ny * 0.34, z - height / 2 - 0.08, opening + 0.42, 0.44, 0.16, angle);
          if (story > 2.8) {
            put(block, sash, px + nx * 0.46, py + ny * 0.46, z - height * 0.06, 0.077, 0.10, height * 0.79, angle);
            put(block, sash, px + nx * 0.46, py + ny * 0.46, z + height * 0.13, openingWidth * 0.91, 0.10, 0.08, angle);
          }
        }
      }
    }
  }
}

function person(put, color, x, y, z, h, seated = false) {
  const feet = seated ? 0.31 : 0.25;
  put(sphere, color, x, y, z + h * 0.59, h * 0.37, h * 0.28, h * 0.53);
  put(sphere, color, x, y, z + h * 0.91, h * 0.23, h * 0.23, h * 0.22);
  for (const side of [-1, 1]) {
    put(sphere, color, x + side * h * 0.115, y + (seated ? h * 0.16 : 0), z + h * feet, h * 0.14, h * (seated ? 0.46 : 0.18), h * 0.46);
    put(sphere, color, x + side * h * 0.2, y + h * 0.055, z + h * 0.59, h * 0.13, h * 0.18, h * 0.37);
  }
}

function castSpan(put, color, a, b, width) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  put(sphere, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
    width, width, Math.hypot(dx, dy, dz) + width * 0.48,
    Math.atan2(dy, dx), Math.atan2(Math.hypot(dx, dy), dz));
}

// НДК: фасадата към площада и медните покриви по въздушните снимки.
function nationalPalace(group, plan, x, y, w, d) {
  const { put, finish } = pieces(group);
  const stone = '#d7cfbf', cap = '#e6dfd0', base = '#aca498', pavement = '#bcb5a9';
  const glazing = '#353031', frames = '#5c4a43', roof = '#59766a', roofShade = '#486359';
  const slab = (ring, z, depth, wall, top = wall) => section(group, [ring], z, depth, wall, top);
  const box = (color, u, v, z, width, depth, height, angle = 0) => put(block, color, u, v, z, width, depth, height, angle);
  const perimeter = chamfer(x, y + d * 0.030, w * 0.84, d * 0.87, w * 0.26, d * 0.19);
  const frontY = y + d * 0.465;
  section(group, plan, 0, 1.05, base, pavement);
  slab(chamfer(x, y + d * 0.032, w * 0.91, d * 0.884, w * 0.268, d * 0.19), 1.02, 1.35, base, cap);
  slab(perimeter, 2.37, 31.7, glazing, '#77695c');
  slab(chamfer(x, y + d * 0.03, w * 0.85, d * 0.87, w * 0.26, d * 0.19), 33.65, 1.15, frames, '#847569');

  for (let i = 0; i < perimeter.length - 1; i++) {
    const [u, v] = perimeter[i], [uu, vv] = perimeter[i + 1];
    const dx = uu - u, dy = vv - v, length = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const nx = dy / length, ny = -dx / length;
    const place = (color, along, out, z, width, depth, height) =>
      box(color, u + along * dx + out * nx, v + along * dy + out * ny, z, width, depth, height, a);
    for (const z of [3.2, 8.3, 13.4, 18.5, 23.6, 28.7, 33.4]) place(frames, 0.5, 0.10, z, length + 0.12, 0.24, 0.17);
    const bays = Math.max(4, Math.round(length / 4.7));
    for (let j = 0; j < bays; j++) {
      const along = (j + 0.5) / bays;
      place('#463d3a', along, 0.11, 18.5, 0.19, 0.23, 30.1);
      if (i === 4) continue;
      const finHeight = i % 2 ? 23.7 : 21.3;
      place(stone, along, 0.45, 32.1 - finHeight / 2, length / bays * 0.56, 1.04, finHeight);
      place(cap, along, 0.99, 32.1 - finHeight / 2, length / bays * 0.45, 0.18, finHeight);
      place('#b3aa99', along, 0.47, 33.05, length / bays * 0.65, 1.28, 1.18);
    }
    place(cap, 0.5, 0.72, 2.76, length + 0.8, 1.27, 0.57);
  }

  // Каменното пано със седемметровото бронзово слънце над северния вход.
  box(cap, x, frontY + 0.45, 25.9, w * 0.127, 0.9, 13.3);
  box(stone, x, frontY + 0.95, 25.9, w * 0.113, 0.28, 12.52);
  put(sunburst, '#392f2d', x, frontY + 1.22, 26.65, 7, 1, 7);
  put(roundel, '#554039', x, frontY + 1.30, 26.65, 2.07, 1, 2.07);
  put(roundel, '#3c312d', x, frontY + 1.34, 26.65, 1.67, 1, 1.67);
  box(cap, x, frontY + 1.28, 9.0, w * 0.156, 3.1, 0.75);
  box('#283536', x, frontY + 0.16, 4.78, w * 0.18, 0.8, 5);
  for (let j = -4; j <= 4; j++) box(frames, x + j * 2.4, frontY + 0.67, 4.6, 0.16, 0.2, 4.5);
  for (let n = 0; n < 6; n++) box(n % 2 ? cap : pavement, x, frontY + 4.2 - n * 0.29, 1.05 + n * 0.19 / 2,
    w * 0.19, 6.6 - n * 0.53, 0.2 + n * 0.19);

  for (const side of [-1, 1]) {
    const wingX = x + w * 0.309 * side;
    slab(chamfer(wingX, y + d * 0.034, w * 0.225, d * 0.65, 5.2, 9.0), 2.35, 32.8, stone, '#9c8c78');
    hip(group, side > 0 ? roofShade : roof, wingX, y + d * 0.019, 35.05, w * 0.225, d * 0.59, 5.35, w * 0.182, d * 0.43, true);
    const towerY = y + d * 0.314;
    box(cap, x + side * w * 0.383, towerY - 5.8, 19.7, w * 0.126, 16.8, 33.1);
    box(frames, x + side * w * 0.412, towerY + 2.7, 20.25, 4.8, 0.43, 26.4);
    for (let j = 0; j < 5; j++) box(stone, x + side * w * 0.412, towerY + 3, 9.6 + j * 5.1, 4.85, 0.14, 0.20);
    for (let level = 0; level < 3; level++) {
      const tier = chamfer(x + side * (0.32 - level * 0.024) * w, frontY - 6 - level * 3.6,
        w * (0.27 - level * 0.042), 29 - level * 5.2, 6.3, 7.5 - level);
      slab(tier, 0, (level + 1) * 0.64, base, pavement);
    }
  }

  const terrace = chamfer(x, y + d * 0.093, w * 0.57, d * 0.62, w * 0.102, d * 0.081);
  slab(terrace, 34.1, 0.9, '#77685d', '#a69a89');
  slab(chamfer(x, y + d * 0.049, w * 0.59, d * 0.56, 8.8, 13.8), 34.9, 4.1, frames, roofShade);
  hip(group, roof, x, y + d * 0.04, 38.9, w * 0.59, d * 0.53, 4.6, w * 0.45, d * 0.28, true);
  hip(group, roofShade, x, y - d * 0.14, 42.8, w * 0.43, d * 0.235, 2.05, w * 0.33, d * 0.13, true);
  for (let j = -2; j <= 2; j++) put(dome, '#e1d6c3', x + j * 5.1, y + d * 0.345, 34.9, 4.85, 5.15, 2.6);
  for (let i = 1; i < terrace.length; i++) {
    const [u, v] = terrace[i - 1], [uu, vv] = terrace[i];
    const dx = uu - u, dy = vv - v, length = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    box(frames, u + dx / 2, v + dy / 2, 35.7, length + 0.08, 0.16, 0.15, a);
    const posts = Math.ceil(length / 3.5);
    for (let j = 0; j < posts; j++) box(frames, u + j * dx / posts, v + j * dy / posts, 35.35, 0.13, 0.13, 0.77);
  }
  finish();
  return group;
}

function civicBuilding(rings, spec) {
  const group = new THREE.Group();
  const plan = frame(group, rings, spec.face);
  const outline = plan[0];
  const xs = outline.map(([x]) => x), ys = outline.map(([, y]) => y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...ys) - Math.min(...ys);
  if (spec.form === 'ndk') return nationalPalace(group, plan, x, y, w, d);
  const frontSegments = outline.slice(1).map(([xx, yy], i) => {
    const [u, v] = outline[i];
    const dx = xx - u;
    return { x: (xx + u) / 2, y: (yy + v) / 2, length: Math.abs(dx), aligned: Math.abs(dx) > 2 * Math.abs(yy - v) };
  });
  let front = frontSegments.filter((e) => e.aligned && e.y > y && e.length > Math.max(1.6, w * 0.1))
    .sort((a, b) => (b.y + b.length * 0.27) - (a.y + a.length * 0.27))[0] ?? { x, y: y + d / 2, length: w };
  if (spec.entry) {
    const at = x + w * spec.entry[0];
    const cuts = [];
    for (let i = 1; i < outline.length; i++) {
      const [a, b] = outline[i - 1], [c, e] = outline[i];
      if ((a <= at && c > at) || (c <= at && a > at)) cuts.push(b + (e - b) * (at - a) / (c - a));
    }
    front = { x: at, y: cuts.length ? Math.max(...cuts) : front.y, length: w * spec.entry[1] };
  }
  const { put, finish } = pieces(group);
  const { h, stone, trim, cover } = spec;
  const add = (color, cx, cy, bottom, span, depth, height) =>
    put(block, color, cx, cy, bottom + height / 2, span, depth, height);

  if (spec.form === 'tv') {
    section(group, plan, 0, 4, stone);
    for (const [z, width, height, color] of [
      [4, 9.5, 10, trim], [14, 7.2, 9, stone], [23, 5.7, 32, stone], [55, 4.4, 13, stone],
      [68, 7.2, 5, dark], [73, 7.5, 1.5, trim], [74.5, 3.8, 8.5, stone],
      [83, 2.5, 7, cover], [90, 2, 5, trim], [95, 1.5, 5, cover], [100, 1, 6, trim],
    ]) put(octagon, color, x, y, z + height / 2, width, width, height);
    for (const a of [-1, 1]) add(dark, x + a * 2.65, y, 56, 1.05, 7.9, 0.38);
    finish();
    return group;
  }

  if (spec.form === 'arena') {
    const scaled = (k) => plan.map((ring) => ring.map(([xx, yy]) => [x + (xx - x) * k, y + (yy - y) * k]));
    section(group, plan, 0, h * 0.13, trim);
    section(group, scaled(0.93), h * 0.13, h * 0.64, dark, cover);
    section(group, scaled(0.98), h * 0.6, h * 0.16, stone, cover);
    section(group, scaled(0.86), h * 0.76, h * 0.16, trim, cover);
    section(group, scaled(0.75), h * 0.92, h * 0.08, stone, cover);
    for (const [i, [u, v]] of outline.slice(1).entries()) {
      const [xo, yo] = outline[i], length = Math.hypot(u - xo, v - yo);
      if (length < 5) continue;
      const angle = Math.atan2(v - yo, u - xo);
      const bays = Math.min(14, Math.ceil(length / 6));
      for (let k = 0; k < bays; k++) {
        const a = (k + 0.5) / bays;
        put(block, stone, x + (xo + a * (u - xo) - x) * 0.94, y + (yo + a * (v - yo) - y) * 0.94,
          h * 0.36, length / bays * 0.49, 1.5, h * 0.47, angle);
      }
    }
    finish();
    return group;
  }

  section(group, plan, 0, h, stone, cover);
  if (spec.rows) facadeRows(put, plan, spec, front);
  else windows(put, plan, spec);
  const span = Math.min(w * 0.68, front.length * 0.94);
  const rise = Math.min(4.4, Math.max(1.4, Math.min(w, d) * 0.13));
  const mansard = spec.form === 'mansard';
  const fitPitched = spec.roof !== 'flat' && spec.form !== 'market' && spec.form !== 'nine-domes';
  if (fitPitched) for (const [cx, cy, width, depth] of roofSpans(plan, x, y, w, d, spec.roofs === 'wings' || mansard ? 5 : 3)) {
    const high = width >= depth;
    const lift = Math.min(spec.form === 'baths' ? 3.2 : 5.2, Math.max(0.9, Math.min(width, depth) * (mansard ? 0.25 : 0.17)));
    const ridgeW = width * (high ? 0.71 : 0.14), ridgeD = depth * (high ? 0.14 : 0.71);
    if (mansard) {
      hip(group, cover, cx, cy, h, width, depth, lift * 0.72, width * 0.81, depth * 0.73);
      hip(group, cover, cx, cy, h + lift * 0.72, width * 0.81, depth * 0.73, lift * 0.28, ridgeW, ridgeD);
    } else if (spec.roof === 'vault') {
      barrelRoof(group, cover, cx, cy, h, width, depth, lift);
    } else {
      hip(group, cover, cx, cy, h, width, depth, lift, ridgeW, ridgeD);
    }
    if (spec.dormers && width >= 11 && depth >= 7) {
      const count = Math.min(6, Math.floor(width / 4.8));
      for (let i = 0; i < count; i++) {
        const xx = cx + width * ((i + 0.5) / count - 0.5) * 0.83;
        const yy = cy + depth * 0.38, z = h + lift * (mansard ? 0.36 : 0.40);
        add(stone, xx, yy - 0.46, z, 1.64, 1.7, 1.52);
        put(archFace, dark, xx, yy + 0.42, z + 0.85, 0.94, 0.15, 1.1);
        put(gableFace, cover, xx, yy - 0.36, z + 1.51, 1.92, 1.79, 0.77);
      }
      add(stone, cx, cy - depth * 0.19, h + lift * 0.68, 0.91, 1.02, 2.2);
      add(trim, cx, cy - depth * 0.19, h + lift * 0.68 + 2.08, 1.19, 1.25, 0.23);
    }
  }
  if (spec.form === 'nine-domes') {
    const diameter = Math.min(w, d) * 0.25;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      const u = x + i * w * 0.247, v = y + j * d * 0.247;
      put(octagon, trim, u, v, h + 0.63, diameter, diameter, 1.26);
      put(dome, cover, u, v, h + 1.2, diameter, diameter, diameter * 0.49);
    }
  } else if (spec.form === 'baths') {
    for (const direction of [-1, 1]) {
      const wx = x + direction * w * 0.35;
      const cap = Math.min(7, d * 0.19), yy = front.y - d * 0.12;
      put(octagon, stone, wx, yy, h + 1.55, cap, cap, 3.1);
      put(octagon, trim, wx, yy, h + 3.0, cap * 1.07, cap * 1.07, 0.62);
      put(dome, cover, wx, yy, h + 3.3, cap, cap, cap * 0.56);
    }
    const span = Math.min(15, w * 0.24);
    const entry = front.x;
    const gate = front.y + 1.55;
    add(stone, entry, gate - 2.9, 0, span, 6.6, 14.35);
    for (let i = 1; i < 10; i++) {
      add(i % 2 ? trim : '#a05841', entry, gate + 0.48, i * 1.34, span + 0.18, 0.23, 0.24);
    }
    put(archFace, '#984e3e', entry, gate + 0.71, 7.15, span * 0.89, 0.38, 13.1);
    put(archFace, trim, entry, gate + 0.97, 7.06, span * 0.77, 0.31, 12.35);
    put(archFace, dark, entry, gate + 1.16, 6.87, span * 0.62, 0.17, 11.7);
    put(archFace, trim, entry, gate + 1.34, 3.06, span * 0.34, 0.32, 5.18);
    put(archFace, '#5e4d45', entry, gate + 1.54, 2.82, span * 0.23, 0.14, 4.7);
    for (const j of [-2, -1, 0, 1, 2]) {
      add(stone, entry + j * span * 0.085, gate + 1.28, 5.05, 0.13, 0.18, 5.6 - Math.abs(j) * 0.52);
    }
    for (const side of [-1, 1]) {
      add(trim, entry + span * 0.48 * side, gate + 0.35, 0.6, 0.72, 0.58, 13.4);
    }
    add(trim, entry, gate - 0.1, 0, span + 1.5, 3, 0.38);
    const drum = span * 0.73;
    put(octagon, '#a47154', entry, gate - 3.72, 16.0, drum, drum, 3.3);
    for (let j = -1; j <= 1; j++) {
      put(archFace, trim, entry + j * drum * 0.23, gate - 3.72 + drum * 0.43, 16.4, drum * 0.17, 0.32, 2.3);
      put(archFace, dark, entry + j * drum * 0.23, gate - 3.72 + drum * 0.43 + 0.22, 16.31, drum * 0.11, 0.12, 1.91);
    }
    put(dome, '#5e6256', entry, gate - 3.72, 17.65, drum * 1.02, drum * 1.07, drum * 0.53);
  } else if (spec.form === 'market') {
    hip(group, cover, x, y, h, w * 0.91, d * 0.87, rise * 1.22, w * 0.76, d * 0.18);
    add('#758180', x, y, h + rise * 1.18, w * 0.73, 2.6, 0.46);
    const port = Math.min(front.length * 0.83, 13);
    for (const [color, depth, width, height] of [
      ['#b77860', 0.68, port, 9.0], [trim, 0.93, port * 0.89, 8.6], [dark, 1.16, port * 0.73, 7.7],
    ]) put(archFace, color, front.x, front.y + depth, 4.65, width, 0.42, height);
    for (const j of [-3, -2, -1, 0, 1, 2, 3]) {
      add('#9b6b52', front.x + j * port * 0.092, front.y + 1.43, 0.8, 0.10, 0.12, 5.3);
    }
  }

  const entrance = front.x;
  if (spec.central || spec.portico || spec.porch || spec.gable || spec.canopy) {
    const length = Math.max(2.6, span);
    const inset = Math.min(5.6, Math.max(1.3, d * 0.13));
    const columns = spec.portico || 0;
    const upper = h * (spec.central || spec.gable ? 0.88 : 0.77);
    if (spec.central) add(stone, entrance, front.y - 0.32, 0.39, length, 1.5, h * 0.88);
    const count = columns ? Math.min(columns, 12) : 3;
    const doorW = Math.min(2.3, length / count * 0.57);
    for (let j = 0; spec.form !== 'market' && j < (columns > 6 ? 5 : 3); j++) {
      const offset = (j - (columns > 6 ? 2 : 1)) * doorW * 1.42;
      put(archFace, trim, entrance + offset, front.y + 0.5, upper * 0.24, doorW + 0.5, 0.33, upper * 0.49);
      put(archFace, dark, entrance + offset, front.y + 0.71, upper * 0.23, doorW, 0.15, upper * 0.43);
    }
    if (columns) {
      const radius = Math.max(0.35, Math.min(1.13, length / count * 0.42));
      for (let i = 0; i < count; i++) {
        const xx = entrance + length * 0.88 * (i / (count - 1) - 0.5);
        const yy = front.y + inset * 0.68;
        put(column, trim, xx, yy, upper * 0.49, radius, radius, upper * 0.86);
        add(stone, xx, yy, upper * 0.015, radius * 1.48, radius * 1.42, upper * 0.064);
        add(trim, xx, yy, upper * 0.072, radius * 1.25, radius * 1.25, upper * 0.044);
        add(trim, xx, yy, upper * 0.9, radius * 1.39, radius * 1.36, upper * 0.07);
      }
      add(stone, entrance, front.y + inset * 0.4, upper * 0.922, length * 1.028, inset * 1.12, h * 0.042);
      add(trim, entrance, front.y + inset * 0.4, upper * 0.96, length * 1.06, inset * 1.21, h * 0.08);
    }
    if (spec.pediment || spec.gable) {
      const z = upper + h * 0.045;
      const crest = Math.min(h * 0.24, length * 0.21);
      put(gableFace, trim, entrance, front.y + inset * 0.35, z, length * 1.04, inset * 0.93, crest);
      put(gableFace, stone, entrance, front.y + inset * 0.385 + inset * 0.465, z + 0.22, length * 0.82, 0.12, crest * 0.76);
    }
    if (spec.pavilions) for (const side of [-1, 1]) {
      const xx = entrance + side * front.length * 0.37;
      const width = Math.min(7.5, front.length * 0.16);
      add(stone, xx, front.y + 0.20, 0.42, width, 1.05, h - 0.61);
      for (const k of [-0.32, 0.32]) add(trim, xx + k * width, front.y + 0.75, 0.62, 0.28, 0.54, h - 0.9);
      for (let level = 0; level < spec.floors; level++) {
        const z = h / spec.floors * (level + 0.55);
        put(archFace, trim, xx, front.y + 0.82, z, width * 0.48, 0.34, h / spec.floors * 0.62);
        put(archFace, dark, xx, front.y + 1.02, z, width * 0.34, 0.13, h / spec.floors * 0.51);
      }
      add(trim, xx, front.y + 0.6, h - 0.63, width * 1.10, 1.6, 0.37);
    }
    if (spec.stairs || columns) for (let j = 0; j < 5; j++) {
      add(trim, entrance, front.y + inset * 0.59 - j * 0.3, 0, length * 1.12, inset + 0.55, 0.17 * (j + 1));
    }
    if (spec.porch || spec.canopy) add(cover, entrance, front.y + 1.4, h * 0.3, Math.min(length, 13), 3.6, 0.38);
    if (spec.figures || spec.lions) for (const side of [-1, 1]) {
      const a = entrance + side * (length / 2 + 0.45);
      add(trim, a, front.y + inset + 0.5, 0, 2.3, 2.8, 1.45);
      if (spec.lions) {
        put(sphere, '#5b5348', a, front.y + inset + 0.65, 2.12, 1.4, 2.45, 1.07);
        put(sphere, '#5b5348', a, front.y + inset + 1.36, 2.56, 0.9, 1, 0.96);
        for (const d of [-0.42, 0.42]) {
          put(sphere, '#5b5348', a + d, front.y + inset + 1.35, 1.69, 0.49, 1.31, 0.42);
          put(sphere, '#675c4d', a + d * 0.72, front.y + inset + 1.48, 2.95, 0.22, 0.22, 0.23);
        }
      } else person(put, '#6d665c', a, front.y + inset + 0.5, 1.45, 1.8, true);
    }
  }
  if (spec.form === 'bank') {
    const width = Math.min(10, span);
    add('#999182', entrance, front.y + 0.73, 0, width + 1.4, 3.1, 0.48);
    put(archFace, '#cfc2ac', entrance, front.y + 0.74, h * 0.22, width, 0.84, h * 0.34);
    put(archFace, '#4d463c', entrance, front.y + 1.22, h * 0.20, width * 0.74, 0.23, h * 0.27);
    for (const j of [-2, -1, 0, 1, 2]) add('#88724e', entrance + j * width * 0.114, front.y + 1.37, 1.5, 0.07, 0.13, h * 0.205);
  }
  if (spec.form === 'opera') {
    add(stone, x, y - d * 0.19, h - 0.09, w * 0.56, d * 0.42, 4.0);
    hip(group, cover, x, y - d * 0.19, h + 3.88, w * 0.57, d * 0.43, 2.3, w * 0.46, d * 0.13);
  }
  if (spec.cupola || spec.clock || spec.tower) {
    const towerW = Math.min(w * 0.35, d * 0.45, spec.tower ? 20 : spec.clock ? 6.7 : 10.2);
    const towerX = entrance, towerY = front.y - towerW * (spec.cupola ? 0.68 : 0.44);
    const turretH = h * (spec.tower ? 0.5 : spec.clock ? 0.39 : 0.28);
    add(stone, towerX, towerY, h, towerW, towerW, turretH);
    add(trim, towerX, towerY, h + turretH - 0.35, towerW * 1.06, towerW * 1.06, 0.4);
    if (spec.clock) {
      const dial = h + turretH * 0.55, face = towerY + towerW / 2 + 0.16;
      put(roundel, '#895e48', towerX, face, dial, towerW * 0.48, 1, towerW * 0.48);
      put(roundel, '#efe9d9', towerX, face + 0.07, dial, towerW * 0.39, 1, towerW * 0.39);
      add(dark, towerX, face + 0.14, dial, 0.095, 0.12, towerW * 0.145);
      add(dark, towerX + towerW * 0.053, face + 0.14, dial - 0.06, towerW * 0.108, 0.12, 0.112);
    }
    if (spec.tower) {
      hip(group, cover, towerX, towerY, h + turretH, towerW * 1.1, towerW * 1.1, turretH * 0.49, towerW * 0.65, towerW * 0.65);
      const pole = h + turretH * 1.49;
      add(trim, towerX, towerY, pole, 0.17, 0.17, 7);
      ['#f3efe3', '#468255', '#ab4941'].forEach((color, i) => add(color, towerX + 1.55, towerY, pole + 6.65 - i * 0.59, 3.1, 0.09, 0.59));
    } else {
      put(dome, cover, towerX, towerY, h + turretH, towerW * 1.05, towerW * 1.05, towerW * 0.5);
    }
  }
  if (spec.flags && !spec.tower) for (const side of [-1, 1]) {
    const xx = entrance + side * Math.min(6.6, span * 0.39), yy = front.y + 1.03;
    add(trim, xx, yy, h * 0.81, 0.06, 0.06, 3.35);
    ['#f3efe3', '#468255', '#ab4941'].forEach((color, i) => add(color, xx + 0.68, yy, h * 0.81 + 3.06 - i * 0.29, 1.36, 0.08, 0.29));
  }
  if (spec.tileTrim) for (let i = 0; i < 9; i++) {
    const xx = front.x + (i - 4) * front.length * 0.093;
    add(i % 2 ? '#447d75' : '#d09c52', xx, front.y + 0.29, h * 0.69, Math.min(1.1, front.length * 0.064), 0.32, h * 0.055);
  }
  finish();
  return group;
}

function monument(spec) {
  const group = new THREE.Group();
  group.rotation.z = -THREE.MathUtils.degToRad(spec.face);
  const { put, finish } = pieces(group);
  const { width: w, base: b, height: h, form } = spec;
  const stone = spec.stone ?? '#b7ab9a', color = spec.figure ?? '#60594e';
  const base = (size, d, bottom, height, shade = stone) =>
    put(block, shade, 0, 0, bottom + height / 2, size, d, height);
  base(w, w * 0.85, 0, b * 0.16);
  base(w * 0.88, w * 0.74, b * 0.16, b * 0.12);
  base(w * (form === 'sofia' ? 0.38 : 0.72), w * 0.61, b * 0.28, b * 0.66);
  base(w * (form === 'sofia' ? 0.51 : 0.83), w * (form === 'sofia' ? 0.60 : 0.68), b * 0.94, Math.max(0.15, b * 0.06));
  if (form === 'doctor') {
    for (let i = 0; i < 10; i++) {
      const side = w * (0.73 - i * 0.055);
      const z = b + h * i / 10;
      base(side, side * 0.89, z, h * 0.092, i % 2 ? '#c1b6a3' : stone);
    }
    base(w * 0.32, w * 0.28, b + h * 0.93, h * 0.14);
  } else if (form === 'obelisk') {
    hip(group, stone, 0, 0, b, w * 0.69, w * 0.6, h, w * 0.32, w * 0.28);
    if (spec.medallion) {
      const face = w * 0.287, center = b + h * 0.22;
      put(roundel, '#ab9578', 0, face, center, w * 0.30, 1, w * 0.30);
      put(roundel, color, 0, face + 0.033, center, w * 0.238, 1, w * 0.238);
      put(sphere, '#73614b', -0.07, face + 0.10, center + 0.10, w * 0.094, 0.16, w * 0.137);
      put(block, '#b39b7b', 0, face - 0.01, center - h * 0.20, w * 0.38, 0.21, 0.45);
    }
  } else if (form === 'rider') {
    const side = w * 0.089;
    base(w * 0.75, w * 0.63, b * 0.70, b * 0.12, '#938574');
    for (const a of [-1, 1]) {
      put(block, '#6d6659', a * w * 0.366, 0, b * 0.60, w * 0.49, 0.14, b * 0.24, Math.PI / 2);
      put(block, '#6d6659', 0, a * w * 0.314, b * 0.60, w * 0.49, 0.14, b * 0.24);
    }
    put(sphere, color, 0, -w * 0.04, b + h * 0.46, w * 0.27, w * 0.65, h * 0.40);
    castSpan(put, color, [0, w * 0.18, b + h * 0.44], [0, w * 0.31, b + h * 0.77], w * 0.16);
    castSpan(put, color, [0, w * 0.31, b + h * 0.78], [0, w * 0.44, b + h * 0.70], w * 0.11);
    castSpan(put, color, [0, -w * 0.32, b + h * 0.51], [0, -w * 0.42, b + h * 0.18], w * 0.052);
    for (const a of [-1, 1]) {
      castSpan(put, color, [a * side, -w * 0.23, b + h * 0.40], [a * side, -w * 0.27, b + h * 0.07], w * 0.071);
      const raised = a === 1;
      const knee = [a * side, w * (raised ? 0.32 : 0.20), b + h * 0.22];
      castSpan(put, color, [a * side, w * 0.22, b + h * 0.40], knee, w * 0.071);
      castSpan(put, color, knee, [a * side, w * (raised ? 0.27 : 0.22), b + h * (raised ? 0.12 : 0.03)], w * 0.055);
    }
    person(put, color, 0, -w * 0.05, b + h * 0.52, h * 0.60, true);
  } else if (form === 'tomb') {
    put(sphere, color, -w * 0.35, 0.23, b + 0.46, 1.44, 3, 0.95);
    put(sphere, color, -w * 0.34, 1.35, b + 0.91, 1.12, 1.24, 1);
    put(block, '#82766a', w * 0.11, 0.17, b + 0.11, w * 0.51, 2.4, 0.36);
    put(dome, gold, w * 0.09, 0.44, b + 0.31, 0.38, 0.38, 0.53);
  } else if (form === 'flight') {
    put(octagon, color, 0, 0, b + h / 2, w * 0.3, 0.63, h);
    put(block, color, 0, 0, b + h * 0.44, w * 1.13, 0.95, 0.26, 0.28);
  } else if (form === 'sofia') {
    base(w * 0.55, w * 0.55, b - 0.38, 0.42, color);
    put(robe, color, 0, 0, b + h * 0.31, w * 0.55, w * 0.35, h * 0.62);
    put(sphere, color, 0, 0, b + h * 0.62, w * 0.36, w * 0.24, h * 0.32);
    put(sphere, gold, 0, 0.12, b + h * 0.86, w * 0.19, w * 0.18, h * 0.20);
    put(octagon, gold, 0, 0.08, b + h * 0.977, w * 0.23, w * 0.21, h * 0.072);
    for (const a of [-1, 1]) {
      const hand = [a * w * 0.57, w * 0.10, b + h * 0.64];
      const elbow = [a * w * 0.36, w * 0.04, b + h * 0.56];
      castSpan(put, color, [a * w * 0.12, 0, b + h * 0.69], elbow, w * 0.14);
      castSpan(put, color, elbow, hand, w * 0.11);
      put(sphere, gold, ...hand, 0.41, 0.38, 0.51);
    }
    put(wreath, gold, -w * 0.59, w * 0.125, b + h * 0.55, 1.24, 1, 1.34);
    put(sphere, '#84705a', w * 0.54, w * 0.105, b + h * 0.71, 0.66, 0.56, 1.05);
    put(sphere, '#84705a', w * 0.54, w * 0.145, b + h * 0.785, 0.62, 0.52, 0.52);
  } else if (form === 'bust') {
    put(robe, color, 0, 0, b + h * 0.32, h * 0.87, h * 0.57, h * 0.66);
    put(sphere, color, 0, 0.035, b + h * 0.80, h * 0.44, h * 0.37, h * 0.51);
  } else if (form !== 'plinth') {
    if (form === 'bench') put(block, '#7b6a58', 0, -0.14, b + 0.47, w, 0.76, 0.23);
    const seated = form === 'bench' || form === 'seated';
    const n = spec.figures || 1;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w * 0.44;
      person(put, color, x, 0, b + (form === 'bench' ? 0.38 : 0), h, seated);
      if (form === 'book') put(block, '#94856e', x, h * 0.17, b + h * 0.5, h * 0.34, 0.16, h * 0.23);
    }
    if (form === 'cleric') put(column, color, w * 0.33, 0.22, b + h * 0.54, 0.1, 0.1, h * 1.06);
  }
  finish();
  return group;
}

export function buildLandmark(layer, feature, atlas, project, footprint) {
  let model = modelOf(layer, feature, atlas);
  const custom = detailedModule(model);
  if (model?.kind === 'detailed') model = model.fallback;
  if (custom) {
    try {
      return custom.build(footprint ?? { at: feature.geometry.coordinates, rings: null }, project);
    } catch (error) {
      console.warn(`Модел ${layer.id}:${feature.id}:`, error);
    }
  }
  const id = model?.key ?? `${layer.id}:${feature.id}`;
  if (monuments[id]) return monument(monuments[id]);
  const origin = footprint?.at ?? feature.geometry.coordinates;
  const rings = localRings(footprint, origin, project);
  if (id.startsWith('t:') && rings) {
    const templeId = Number(id.slice(2));
    const faith = templeId === 2679 ? 'islam' : templeId === 1322 ? 'jewish' : 'orthodox';
    return buildTemple(rings[0], { id: templeId, faith });
  }
  const spec = architecture[id];
  if (!spec) return null;
  return civicBuilding(rings ?? [rect(0, 0, ...(spec.size ?? [22, 16]))], spec);
}

export function buildFacadeBuilding(building, project) {
  const model = civicBuilding(localRings(building, building.at, project), building.design);
  model.name = building.id;
  model.position.set(...project(building.at), 0);
  return model;
}
