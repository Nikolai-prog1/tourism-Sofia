// Общи средства за детайлните модели на сгради.
//
// Сградата се описва в собствена ос: +X по главната фасада, +Y навътре или навън според плана,
// +Z нагоре, мерки в метри. Фасадните елементи се поставят чрез „стена“: отсечка a→b, като
// външната страна е вдясно при движение от a към b. В стената u е разстоянието по нея от a,
// o е отстъпът навън от равнината ѝ, z е височината.
import * as THREE from 'three';
import { weather } from '../surface.js?v=6785295';

const cube = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2);
const sphere = new THREE.SphereGeometry(1, 14, 10);
const fluted = (() => {
  const g = new THREE.CylinderGeometry(0.86, 1, 1, 40, 1).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const k = 0.96 + 0.04 * Math.cos(20 * Math.atan2(y, x));
    p.setXY(i, x * k, y * k);
  }
  g.computeVertexNormals();
  return g;
})();
const urnGeometry = lathe([[0, 0], [0.32, 0], [0.32, 0.1], [0.16, 0.18], [0.14, 0.32], [0.42, 0.5], [0.5, 0.72],
  [0.44, 0.9], [0.3, 0.98], [0.34, 1.04], [0, 1.08]], 18);

function archOutline(u, z, w, h) {
  const r = w / 2, spring = z + h - r;
  const top = Array.from({ length: 13 }, (_, i) => [u + r * Math.cos(i * Math.PI / 12), spring + r * Math.sin(i * Math.PI / 12)]);
  return [[u - r, z], [u + r, z], ...top];
}

export function lathe(profile, segments = 24) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0001), z)), segments)
    .rotateX(Math.PI / 2);
}

/** Контурът в собствена ос на сградата: метри от footprint.at, завъртени на -axis градуса (frame.js). */
import { localPlan } from '../frame.js?v=6785295';

export { localPlan };

class Frame {
  constructor(parts, origin, t) {
    this.parts = parts;
    this.origin = origin;
    this.t = t;
    this.n = [t[1], -t[0]];
  }
  matrix(u, o, z) {
    const [x0, y0] = this.origin, [tx, ty] = this.t, [nx, ny] = this.n;
    return new THREE.Matrix4().set(
      tx, nx, 0, x0 + tx * u + nx * o,
      ty, ny, 0, y0 + ty * u + ny * o,
      0, 0, 1, z,
      0, 0, 0, 1,
    );
  }
  /** Кутия с център (u, o) и долна страна на z. */
  box(name, u, o, z, w, d, h) {
    this.parts.add(name, cube, this.matrix(u, o, z + h / 2).scale(new THREE.Vector3(w, d, h)));
    return this;
  }
  /** Плосък релеф по контур [[u, z], ...], от o навън с дебелина depth; holes са отвори като контури. */
  panel(name, points, o, depth, u = 0, holes = []) {
    const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    shape.holes = holes.map((hole) => new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2);
    this.parts.own(name, g, this.matrix(u, o + depth, 0));
    return this;
  }
  arch(name, u, z, w, h, o, depth) {
    return this.panel(name, archOutline(u, z, w, h), o, depth);
  }
  /** Рамка на арка: пръстен с ширина border около отвор w×h. */
  archFrame(name, u, z, w, h, border, o, depth) {
    const hole = archOutline(u, z, w, h).reverse();
    return this.panel(name, archOutline(u, z - border / 2, w + 2 * border, h + border * 1.5), o, depth, 0, [hole]);
  }
  /** Сегментна арка: височина на дъгата rise над правоъгълника. */
  segment(name, u, z, w, h, rise, o, depth) {
    const r = (w * w / 4 + rise * rise) / (2 * rise), cz = z + h - r, a = Math.asin(w / 2 / r);
    const top = Array.from({ length: 11 }, (_, i) => {
      const t = Math.PI / 2 - a + (2 * a * i) / 10;
      return [u + r * Math.cos(t), cz + r * Math.sin(t)];
    });
    return this.panel(name, [[u - w / 2, z], [u + w / 2, z], ...top], o, depth);
  }
  gable(name, u, z, w, h, o, depth) {
    return this.panel(name, [[u - w / 2, z], [u + w / 2, z], [u, z + h]], o, depth);
  }
  column(name, u, o, z, r, h, kind = 'plain') {
    this.parts.add(name, kind === 'fluted' ? fluted : cylinder, this.matrix(u, o, z + h / 2).scale(new THREE.Vector3(r, r, h)));
    return this;
  }
  sphere(name, u, o, z, rx, ry = rx, rz = rx) {
    this.parts.add(name, sphere, this.matrix(u, o, z).scale(new THREE.Vector3(rx, ry, rz)));
    return this;
  }
  shape(name, geometry, u, o, z, scale = 1) {
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    this.parts.add(name, geometry, this.matrix(u, o, z).scale(new THREE.Vector3(...s)));
    return this;
  }
  urn(name, u, o, z, h) {
    return this.shape(name, urnGeometry, u, o, z, h / 1.08);
  }
  /** Нова стена от точка (u, o) в тази рамка по посока на нейното u. */
  wall(u0, o0, u1, o1) {
    const [x0, y0] = this.point(u0, o0), [x1, y1] = this.point(u1, o1);
    return this.parts.wall([x0, y0], [x1, y1]);
  }
  point(u, o) {
    const [x0, y0] = this.origin, [tx, ty] = this.t, [nx, ny] = this.n;
    return [x0 + tx * u + nx * o, y0 + ty * u + ny * o];
  }
}

export class Parts {
  constructor(palette) {
    this.materials = Object.fromEntries(Object.entries(palette).map(([name, spec]) => {
      const options = typeof spec === 'string' ? { color: spec } : spec;
      return [name, weather(new THREE.MeshStandardMaterial({ roughness: 0.82, ...options }))];
    }));
    this.pieces = new Map();
    this.owned = [];
    this.world = new Frame(this, [0, 0], [1, 0]);
    this.world.n = [0, 1];
  }
  add(name, geometry, matrix) {
    if (!this.materials[name]) throw new Error(`Няма материал ${name}`);
    if (!this.pieces.has(name)) this.pieces.set(name, []);
    this.pieces.get(name).push({ geometry, matrix });
  }
  own(name, geometry, matrix) {
    this.owned.push(geometry);
    this.add(name, geometry, matrix);
  }
  /** Стена a→b; външната страна е вдясно. */
  wall(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const f = new Frame(this, a, [dx / L, dy / L]);
    f.length = L;
    return f;
  }
  box(name, x, y, z, w, d, h) {
    return this.world.box(name, x, y, z, w, d, h);
  }
  /** Кутия, завъртяна около Z. */
  turned(name, x, y, z, w, d, h, angle) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z + h / 2)
      .multiply(new THREE.Matrix4().makeRotationZ(angle)).scale(new THREE.Vector3(w, d, h));
    this.add(name, cube, m);
  }
  at(name, geometry, x, y, z, scale = 1) {
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    this.add(name, geometry, new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(...s)));
  }
  column(name, x, y, z, r, h, kind) {
    return this.world.column(name, x, y, z, r, h, kind);
  }
  urn(name, x, y, z, h) {
    return this.world.urn(name, x, y, z, h);
  }
  rod(name, a, b, r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
    this.add(name, cylinder, new THREE.Matrix4().compose(A.lerp(B, 0.5), q, new THREE.Vector3(r, r, d.length())));
  }
  /** Призма по контур в план (x, y) от z до z + h; поддържа отвори. */
  prism(name, rings, z, h) {
    const shape = new THREE.Shape(rings[0].map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes = rings.slice(1).map((r) => new THREE.Path(r.map(([x, y]) => new THREE.Vector2(x, y))));
    this.own(name, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), new THREE.Matrix4().makeTranslation(0, 0, z));
  }
  /** Скатен покрив: основа w×d на височина z, било topW×topD на z + h. */
  hip(name, x, y, z, w, d, h, topW = 0, topD = 0, angle = 0) {
    const lo = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    const hi = [[-topW / 2, -topD / 2], [topW / 2, -topD / 2], [topW / 2, topD / 2], [-topW / 2, topD / 2]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      ...lo.flatMap(([u, v]) => [u, v, 0]), ...hi.flatMap(([u, v]) => [u, v, h]),
    ], 3));
    g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]);
    const flat = g.toNonIndexed();
    g.dispose();
    flat.computeVertexNormals();
    this.own(name, flat, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(angle)));
  }
  /** Двускатен покрив с било по X. */
  gableRoof(name, x, y, z, w, d, h, angle = 0) {
    this.hip(name, x, y, z, w, d, h, w, 0.001, angle);
  }
  dome(name, x, y, z, radius, height, profile = null, segments = 28, angle = 0) {
    const p = profile ?? Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI / 2;
      return [Math.cos(a), Math.sin(a)];
    });
    this.own(name, lathe(p.map(([r, h]) => [r * radius, h * height]), segments),
      new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(angle)));
  }
  build({ indexed = false } = {}) {
    const group = new THREE.Group();
    for (const [name, list] of this.pieces) {
      const g = indexed ? indexedGeometry(list) : flatGeometry(list);
      g.computeBoundingSphere();
      group.add(new THREE.Mesh(g, this.materials[name]));
    }
    this.owned.forEach((g) => g.dispose());
    return group;
  }
}

// При многото повтарящи се орнаменти пазим общите върхове на триъгълниците.
// Въртим нормалите с обратната транспонирана матрица. При огледална рамка
// разменяме два индекса, без да променяме споделената изходна геометрия.
function indexedGeometry(list) {
  const count = list.reduce((n, { geometry }) => n + geometry.attributes.position.count, 0);
  const size = list.reduce((n, { geometry }) => n + (geometry.index?.count ?? geometry.attributes.position.count), 0);
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const indices = count < 65535 ? new Uint16Array(size) : new Uint32Array(size);
  const v = new THREE.Vector3(), normalMatrix = new THREE.Matrix3();
  let base = 0, offset = 0;
  for (const { geometry, matrix } of list) {
    const { position, normal } = geometry.attributes;
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      positions.setXYZ(base + i, v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      normals.setXYZ(base + i, v.x, v.y, v.z);
    }
    const index = geometry.index?.array;
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < (index?.length ?? position.count); i += 3) {
      const b = i + (flip ? 2 : 1), c = i + (flip ? 1 : 2);
      indices[offset++] = base + (index ? index[i] : i);
      indices[offset++] = base + (index ? index[b] : b);
      indices[offset++] = base + (index ? index[c] : c);
    }
    base += position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', positions);
  g.setAttribute('normal', normals);
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  return g;
}

function flatGeometry(list) {
  const count = list.reduce((n, { geometry }) => n + (geometry.index?.count ?? geometry.attributes.position.count), 0);
  const points = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  let offset = 0;
  for (const { geometry, matrix } of list) {
    const placed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    placed.applyMatrix4(matrix);
    if (matrix.determinant() < 0) flipWinding(placed);
    points.set(placed.attributes.position.array, offset);
    normals.set(placed.attributes.normal.array, offset);
    offset += placed.attributes.position.array.length;
    placed.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(points, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return g;
}

function flipWinding(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) {
    for (const a of [p, n]) {
      for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
    }
  }
}

/** Надпис върху фасада, плоскост в рамката f. */
export function inscription(group, f, text, u, o, z, w, h, color = '#6f5a38', font = 'bold 54px Georgia, serif') {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = Math.round(1400 * h / w);
  const ctx = canvas.getContext('2d');
  ctx.font = font.replace(/\d+px/, `${Math.round(canvas.height * 0.62)}px`);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.54, canvas.width * 0.96);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  // Четим по посока на u, гледайки стената отвън.
  const [x, y] = f.point(u, o);
  sign.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(f.t[0], f.t[1], 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(f.n[0], f.n[1], 0),
  ).setPosition(x, y, z));
  group.add(sign);
}

/** Модел в собствена ос: група на footprint.at, завъртяна на axis градуса. */
export function placed(axis, parts, decorate) {
  const model = new THREE.Group();
  const body = parts.build();
  body.rotation.z = axis * Math.PI / 180;
  model.add(body);
  decorate?.(body);
  return model;
}

/**
 * Подробен модел по договора на registry.js: build(footprint) за сграда с ос axis.
 * draw(P, plan) рисува в оста на сградата върху P = new Parts(palette); plan е кадастралният
 * контур в тази ос (null без контур). Ако draw върне функция, тя довършва групата (надписи).
 */
export function building(axis, palette, draw) {
  return (footprint) => {
    const P = new Parts(palette);
    return placed(axis, P, draw(P, localPlan(footprint, axis)));
  };
}

// Повтаряеми фасадни елементи.

/**
 * Прозорец с рамка, перваз и по избор фронтон: 'tri', 'seg', 'cornice' или 'arch'.
 * Рамката се подава на DEPTH навън, а стъклото е при стената: прозорецът изглежда вдлъбнат
 * и хвърля малка сянка.
 */
const DEPTH = 0.24;
export function window(f, u, z, w, h, { top = null, glass = 'glass', frame = 'trim', sill = true, o = 0, ears = false } = {}) {
  if (top === 'arch') {
    f.archFrame(frame, u, z, w, h, 0.17, o, DEPTH);
    f.arch(glass, u, z, w, h, o, 0.05);
  } else {
    for (const s of [-1, 1]) f.box(frame, u + s * (w / 2 + 0.085), o + DEPTH / 2, z - 0.08, 0.17, DEPTH, h + 0.16);
    f.box(frame, u, o + DEPTH / 2, z + h, w + 0.34, DEPTH, 0.08);
    if (!sill) f.box(frame, u, o + DEPTH / 2, z - 0.08, w + 0.34, DEPTH, 0.08);
    f.box(glass, u, o + 0.03, z, w, 0.06, h);
  }
  if (sill) f.box(frame, u, o + 0.16, z - 0.2, w + 0.6, 0.32, 0.14);
  if (top === 'tri') {
    f.box(frame, u, o + 0.16, z + h + 0.12, w + 0.8, 0.32, 0.16);
    f.gable(frame, u, z + h + 0.28, w + 0.9, 0.62, o, 0.32);
  } else if (top === 'seg') {
    f.box(frame, u, o + 0.16, z + h + 0.12, w + 0.8, 0.32, 0.16);
    f.segment(frame, u, z + h + 0.28, w + 0.9, 0.12, 0.34, o, 0.3);
  } else if (top === 'cornice') {
    f.box(frame, u, o + 0.18, z + h + 0.12, w + 0.7, 0.36, 0.22);
  }
  if (ears) for (const s of [-1, 1]) f.box(frame, u + s * (w / 2 + 0.28), o + 0.14, z + h * 0.55, 0.16, 0.28, h * 0.45);
}

/** Хоризонтален корниз по цялата стена. */
export function band(f, name, z, h, out, from = 0, to = f.length) {
  f.box(name, (from + to) / 2, out / 2, z, to - from, out, h);
}

/** Равномерно разпределени позиции по дължина. */
export function spread(from, to, count) {
  if (count === 1) return [(from + to) / 2];
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

/** Стените на контур като рамки (външната страна вдясно), с център и дължина. За вътрешен двор hole = true. */
export function outline(parts, ring, minLength = 0, hole = false) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  const pts = (area < 0) !== hole ? [...ring].reverse() : ring;
  const walls = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.max(minLength, 0.05)) continue;
    const f = parts.wall(a, b);
    f.mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    walls.push(f);
  }
  return walls;
}

/** Позиции по стена през приблизително равна стъпка, с отстъп от краищата. */
export function bays(length, step, margin = step / 2) {
  const n = Math.max(0, Math.floor((length - 2 * margin) / step) + 1);
  if (!n) return [];
  const span = (n - 1) * step;
  return Array.from({ length: n }, (_, i) => (length - span) / 2 + i * step);
}
