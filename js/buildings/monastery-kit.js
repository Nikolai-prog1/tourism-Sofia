// Части на манастирски комплекси. Размерите са в метри, по местните оси на модела.
import * as THREE from 'three';
import { Parts, bays, outline, placed } from './kit.js?v=6785295';
import { metresFrom } from '../frame.js?v=6785295';

const colors = {
  wall: '#eee4d0', stone: '#ad9e89', trim: '#d3bca3', roof: '#a65338',
  wood: '#613e2c', glass: '#34373a', metal: '#756450',
};

const pointed = [[1, 0], [0.83, 0.24], [0.62, 0.47], [0.36, 0.73], [0, 1]];
const shallow = [[1, 0], [0.97, 0.16], [0.83, 0.42], [0.6, 0.7], [0.32, 0.91], [0, 1]];

function rectangle(x, y, length, width) {
  const a = x - length / 2, b = x + length / 2;
  const c = y - width / 2, d = y + width / 2;
  return [[a, c], [b, c], [b, d], [a, d], [a, c]];
}

function roof(P, shape, x, y, z, length, width, height, angle = 0) {
  if (shape === 'gable') P.gableRoof('roof', x, y, z, length, width, height, angle);
  else P.hip('roof', x, y, z, length, width, height, Math.max(0, length - width), 0, angle);
}

function cross(P, x, y, z, height) {
  const bar = height * 0.1;
  P.box('metal', x, y, z, bar, bar, height);
  P.box('metal', x, y, z + height * 0.61, height * 0.6, bar, bar);
}

function opening(f, u, z, w, h, style = 'arch', material = 'glass') {
  if (style === 'square') {
    f.box('trim', u, 0.025, z - 0.04, w + 0.13, 0.1, h + 0.12);
    f.box(material, u, 0.075, z, w, 0.045, h);
  } else {
    f.arch('trim', u, z - 0.045, w + 0.15, h + 0.13, 0.015, 0.085);
    f.arch(material, u, z, w, h, 0.1, 0.027);
  }
}

function masonry(f, height, course) {
  for (let z = course; z < height - 0.2; z += course) {
    f.box('trim', f.length / 2, 0.007, z, f.length, 0.02, 0.037);
  }
}

function apse(P, [x, y, depth, width, h, cap = 0.65]) {
  const curve = Array.from({ length: 15 }, (_, i) => {
    const theta = Math.PI * (i / 14 - 0.5);
    return [x + depth * Math.cos(theta), y + width / 2 * Math.sin(theta)];
  });
  const ring = [...curve, curve[0]];
  P.prism('wall', [ring], 0.28, h - 0.28);
  P.prism('stone', [ring], 0, 0.28);
  const eaves = curve.map(([a, b]) => [a + 0.12, y + (b - y) * (1 + 0.22 / width), h]);
  const fan = eaves.slice(1).flatMap((b, i) => [...eaves[i], ...b, x - 0.16, y, h + cap]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3));
  geometry.computeVertexNormals();
  P.own('roof', geometry, new THREE.Matrix4());
  const middle = P.wall([x + depth, y - 0.23], [x + depth, y + 0.23]);
  if (width > 1.8 && h > 2.4) opening(middle, 0.23, h * 0.38, 0.26, h * 0.29);
}

function cupola(P, [x, y, z, r, drumH, capH, sides = 8, profile = 'round']) {
  const plan = Array.from({ length: sides }, (_, i) => {
    const t = (i + 0.5) * 2 * Math.PI / sides;
    return [x + r * Math.cos(t), y + r * Math.sin(t)];
  });
  plan.push(plan[0]);
  if (drumH > 0) {
    P.prism('wall', [plan], z, drumH);
    for (const f of outline(P, plan, 0.3)) {
      opening(f, f.length / 2, z + drumH * 0.24, Math.min(0.48, f.length * 0.45), drumH * 0.53);
    }
  }
  const capProfile = profile === 'pointed' ? pointed : profile === 'shallow' ? shallow : null;
  P.dome('roof', x, y, z + drumH, r + 0.12, capH, capProfile, sides, Math.PI / sides);
  cross(P, x, y, z + drumH + capH, Math.min(0.9, r * 0.56));
}

function church(P, spec) {
  const {
    box: [x, y, length, width, h], roof: [shape, rise], apses = [], domes = [],
    openings = 3, style = 'arch', course, door = true, material = 'wall',
    portal, ridgeCross = false, porch, blindArches = false,
  } = spec;
  const rect = rectangle(x, y, length, width);
  const plinth = Math.min(0.33, h * 0.11);
  P.prism(material, [rect], plinth, h - plinth);
  P.prism('stone', [rect], 0, plinth);
  if (shape === 'gable') {
    for (const i of [1, 3]) {
      const f = P.wall(rect[i], rect[i + 1]);
      f.gable(material, width / 2, h, width, rise, -0.02, 0.05);
    }
  }
  roof(P, shape, x, y, h, length + 0.36, width + 0.36, rise);
  for (const i of [0, 2]) {
    const f = P.wall(rect[i], rect[i + 1]);
    if (course) masonry(f, h, course);
    for (const u of openings ? bays(f.length, f.length / openings) : []) {
      if (blindArches) f.arch('trim', u, h * 0.14, f.length / openings * 0.72, h * 0.74, 0.01, 0.085);
      opening(f, u, h * 0.36, Math.min(0.9, width * 0.16), h * 0.35, style);
    }
  }
  const front = P.wall(rect[3], rect[4]);
  if (door) opening(front, width / 2, 0.13, Math.min(1.37, width * 0.34), Math.min(2.42, h * 0.75), style, 'wood');
  if (portal) opening(front, width / 2, h * 0.77, Math.min(width * 0.38, 1.65), h * 0.2);
  if (porch) {
    const [depth, span, top] = porch;
    const frontX = x - length / 2 - depth;
    for (const offset of [-span / 2, span / 2]) P.box('wood', frontX, y + offset, 0, 0.16, 0.16, top);
    P.gableRoof('roof', frontX + depth / 2, y, top, depth + 0.35, span + 0.38, span * 0.16);
  }
  for (const a of apses) apse(P, a);
  for (const dome of domes) cupola(P, dome);
  if (ridgeCross) cross(P, x - length / 2 + 0.3, y, h + rise, 0.55);
}

function wing(P, { from, to, depth, floors = 2, gallery = false, arcade = false, height, material = 'wall' }) {
  // Посоката от начало до край определя към коя страна гледа чардакът.
  const f = P.wall(from, to), L = f.length;
  const h = height ?? floors * 2.65;
  const floorH = h / floors;
  const galleryDepth = gallery ? Math.min(1.55, depth * 0.28) : 0;
  f.box(material, L / 2, -(depth + galleryDepth) / 2, 0.36, L, depth - galleryDepth, h - 0.36);
  f.box('stone', L / 2, -depth / 2, 0, L, depth, 0.36);
  const [x, y] = f.point(L / 2, -depth / 2);
  roof(P, 'hip', x, y, h, L + 0.46, depth + 0.5, Math.min(2.2, depth * 0.26), Math.atan2(f.t[1], f.t[0]));
  const line = bays(L, 2.5);
  const back = P.wall(f.point(L, -depth), f.point(0, -depth));
  const room = P.wall(f.point(0, -galleryDepth), f.point(L, -galleryDepth));
  for (let floor = 0; floor < floors; floor++) {
    const z = floorH * floor;
    for (const u of line) {
      opening(room, u, z + 0.82, 0.8, 1.07, 'square');
      opening(back, u, z + 0.85, 0.74, 1.0, 'square');
    }
    if (!gallery) continue;
    const frame = arcade ? 'wall' : 'wood';
    const n = Math.max(1, Math.round(L / 2.65)), step = L / n;
    f.box(frame, L / 2, -galleryDepth / 2, z, L, galleryDepth, 0.19);
    for (let i = 0; i <= n; i++) f.box(frame, i * step, -0.1, z, 0.21, 0.23, floorH);
    for (let i = 0; arcade && i < n; i++) {
      // Зид над всяка арка с празен отвор под него.
      const u = (i + 0.5) * step, r = (step - 0.23) / 2;
      const spring = z + floorH - r - 0.21;
      const arc = Array.from({ length: 13 }, (_, j) => {
        const t = j * Math.PI / 12;
        return [u + r * Math.cos(t), spring + r * Math.sin(t)];
      });
      f.panel(frame, [...arc, [u - r, z + floorH], [u + r, z + floorH]], -0.22, 0.22);
    }
    if (floor === 0) continue;
    f.box('wood', L / 2, -0.1, z + 0.92, L, 0.12, 0.11);
    for (const u of bays(L, 0.45)) f.box('wood', u, -0.1, z + 0.19, 0.065, 0.065, 0.77);
  }
}

function fence(P, { points, h = 1.8, gate, material = 'wall', thickness = 0.31 }) {
  points.slice(1).forEach((end, i) => {
    const f = P.wall(points[i], end);
    const g = gate?.edge === i ? gate : null;
    const mid = f.length * (g?.at ?? 0.5), w = g?.width ?? 0;
    const spans = g ? [[0, mid - w / 2], [mid + w / 2, f.length]] : [[0, f.length]];
    for (const [a, b] of spans) {
      f.box(material, (a + b) / 2, 0, 0, b - a, thickness, h);
      f.box('roof', (a + b) / 2, 0, h, b - a, thickness + 0.16, 0.14);
    }
    if (!g) return;
    const top = g.height ?? h + 0.64;
    for (const sign of [-1, 1]) f.box('stone', mid + sign * (w / 2 + 0.11), 0, 0, 0.31, thickness + 0.38, top - 0.3);
    f.arch(material, mid, 0.1, w + 0.44, top, -0.19, thickness + 0.31);
    f.arch('wood', mid, 0.13, w - 0.08, top - 0.52, thickness / 2 + 0.15, 0.08);
    f.box('metal', mid, thickness / 2 + 0.26, 0.19, 0.045, 0.035, top - 0.91);
  });
}

function belfry(P, { box: [x, y, w, d, z, base, openings, cap], style = 'hip' }) {
  const bottom = z + base, top = bottom + openings;
  if (base > 0) P.box('wall', x, y, z, w, d, base);
  const post = Math.min(w, d) * 0.15;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    P.box('stone', x + a * (w - post) / 2, y + b * (d - post) / 2, bottom, post, post, openings);
  }
  P.box('trim', x, y, top - 0.17, w + 0.16, d + 0.16, 0.2);
  const r = Math.min(w, d) * 0.2;
  P.dome('metal', x, y, bottom + openings * 0.27, r, openings * 0.51, pointed, 12);
  if (style === 'dome') P.dome('roof', x, y, top, w * 0.72, cap, shallow, 8);
  else roof(P, style, x, y, top, w + 0.35, d + 0.35, cap);
  cross(P, x, y, top + cap, 0.53);
}

export function buildMonastery(footprint, spec) {
  const P = new Parts({ ...colors, ...spec.colors });
  for (const item of spec.churches) church(P, item);
  for (const item of spec.wings ?? []) wing(P, item);
  for (const item of spec.fences ?? []) fence(P, item);
  for (const item of spec.belfries ?? []) belfry(P, item);
  const model = placed(spec.axis, P);
  if (spec.at) {
    const [east, north] = metresFrom(footprint.at)(spec.at);
    // createPlaces запазва външната група за географската котва.
    model.children[0].position.set(east, north, 0);
  }
  return model;
}
