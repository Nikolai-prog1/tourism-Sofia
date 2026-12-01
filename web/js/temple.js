// Стилизиран 3D модел на храм: стените следват контура от кадастъра, а куполите,
// барабаните, камбанариите и минаретата идват от описанието в models.js.
// Единици: метри, z нагоре, (0,0) = центроидът на сградата.
import * as THREE from 'three';
import { specFor } from './models.js';

export const COLORS = {
  cream: '#EEE4D0', white: '#F6F3EE', ochre: '#E6C99A', brick: '#BC6A4E', stonebrick: '#CFA586',
  stone: '#D6CEC0', stripes: '#D8A27F', tile: '#B65A3D', lead: '#8E989F', green: '#5FA08B', gold: '#DDB04A',
};

/* ---------- материали (споделени) ---------- */
let wallTex;
function windowTexture() {
  if (wallTex) return wallTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#e4ddd6'; g.fillRect(0, 238, 128, 18);             // цокъл
  g.fillStyle = '#efe9e3'; g.fillRect(0, 0, 128, 16);               // корниз
  g.fillStyle = '#d2c9c0'; g.fillRect(0, 16, 128, 3);
  g.fillStyle = '#4a4352';                                           // арковиден прозорец
  g.beginPath();
  g.moveTo(46, 190); g.lineTo(46, 92); g.arc(64, 92, 18, Math.PI, 0); g.lineTo(82, 190); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(44, 190, 40, 5);               // подпрозоречна плоча
  wallTex = new THREE.CanvasTexture(c);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.anisotropy = 4;
  return wallTex;
}

const cache = new Map();
function mat(color, kind = 'plain') {
  const key = color + kind;
  if (cache.has(key)) return cache.get(key);
  const hex = COLORS[color] || color;
  let m;
  if (kind === 'wall') m = new THREE.MeshStandardMaterial({ color: hex, map: windowTexture(), roughness: 0.92, side: THREE.DoubleSide });
  else if (color === 'gold') m = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide });
  else if (color === 'green' || color === 'lead') m = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide });
  else m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, side: THREE.DoubleSide });
  cache.set(key, m);
  return m;
}
const edgeMat = new THREE.LineBasicMaterial({ color: '#5b5060', transparent: true, opacity: 0.35 });

/* ---------- примитиви ---------- */
/** Стени по затворен контур [[x,y],...]: UV в „полета“ по ~4 м, така прозорците не се разтягат. */
function walls(ring, z0, z1, material, bay = 4.2) {
  const H = z1 - z0;
  const tiers = Math.max(1, Math.round(H / 7));
  const pos = [], uv = [], idx = [];
  let acc = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-3) continue;
    const k = pos.length / 3;
    pos.push(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, a[0], a[1], z1);
    const u0 = acc / bay, u1 = (acc + len) / bay;
    uv.push(u0, 0, u1, 0, u1, tiers, u0, tiers);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    acc += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

function cap(ring, z, material) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))));
  g.translate(0, 0, z);
  return new THREE.Mesh(g, material);
}

const ngon = (r, n, rot = 0) => Array.from({ length: n }, (_, i) => {
  const a = rot + (i / n) * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const rect = (l, w) => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]];

/** Покрив над правоъгълник l×w: 'gable' (на два ската) или 'hip' (на четири). Билото е по x. */
function roof(l, w, h, type, material) {
  const o = 0.35; // стряха
  const L = l / 2 + o, W = w / 2 + o;
  const r = type === 'hip' ? Math.max(0, L - W) : L;
  const v = [
    [-L, -W, 0], [L, -W, 0], [L, W, 0], [-L, W, 0], [-r, 0, h], [r, 0, h],
  ];
  const f = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4]];
  const pos = [];
  f.forEach((t) => t.forEach((k) => pos.push(...v[k])));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/** Профил на купола за LatheGeometry (x = радиус, y = височина). */
function domeProfile(r, shape) {
  const pts = [];
  const N = 18;
  if (shape === 'onion') {
    const P = [[1.0, 0], [1.16, 0.22], [1.2, 0.45], [1.08, 0.72], [0.78, 0.98], [0.42, 1.2], [0.16, 1.42], [0.05, 1.58], [0, 1.66]];
    const curve = new THREE.SplineCurve(P.map(([x, y]) => new THREE.Vector2(x * r, y * r)));
    return curve.getPoints(28);
  }
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI / 2;
    let x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (shape === 'helmet') y *= 0.62;
    if (shape === 'ottoman') y = y * 0.98 + 0.18 * r * Math.pow(i / N, 6);
    pts.push(new THREE.Vector2(Math.max(x, 0), y));
  }
  return pts;
}
const domeHeight = (r, shape) => (shape === 'onion' ? 1.66 * r : shape === 'helmet' ? 0.62 * r : shape === 'ottoman' ? 1.16 * r : r);

function finial(kind, s) {
  const g = new THREE.Group();
  const gold = mat('gold');
  if (kind === 'cross') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 12, 8), gold); ball.position.z = 0.2 * s; g.add(ball);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.12 * s, 1.5 * s), gold); v.position.z = 1.1 * s; g.add(v);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.1 * s, 0.1 * s), gold); h.position.z = 1.4 * s; g.add(h);
    g.userData.h = 1.85 * s;
  } else if (kind === 'crescent') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 1.2 * s, 6), gold);
    rod.rotation.x = Math.PI / 2; rod.position.z = 0.6 * s; g.add(rod);
    [0.25, 0.55].forEach((z, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry((0.2 - i * 0.05) * s, 12, 8), gold); b.position.z = z * s; g.add(b); });
    const cr = new THREE.Mesh(new THREE.TorusGeometry(0.38 * s, 0.07 * s, 6, 18, Math.PI * 1.45), gold);
    cr.rotation.x = Math.PI / 2; cr.rotation.y = Math.PI * 0.27; cr.position.z = 1.25 * s; g.add(cr);
    g.userData.h = 1.65 * s;
  } else g.userData.h = 0;
  return g;
}

/** Барабан + купол + кръст. Основата е в z = 0 на групата. */
function cupola({ r, drum = 0, shape = 'hemi', color = 'lead', finial: fin = 'cross', sides = 16, wall = 'cream' }) {
  const g = new THREE.Group();
  if (drum > 0) {
    const ring = ngon(r * 1.02, sides);
    g.add(walls(ring, 0, drum, mat(wall, 'wall'), (2 * Math.PI * r) / Math.max(4, Math.round(sides / 2))));
    const corn = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.35, sides), mat(color === 'gold' ? 'lead' : color));
    corn.rotation.x = Math.PI / 2; corn.position.z = drum; g.add(corn);
  }
  const lathe = new THREE.LatheGeometry(domeProfile(r, shape), 32);
  lathe.rotateX(Math.PI / 2);
  const dome = new THREE.Mesh(lathe, mat(color));
  dome.position.z = drum + 0.17;
  g.add(dome);
  const top = drum + 0.17 + domeHeight(r, shape);
  const f = finial(fin, THREE.MathUtils.clamp(r * 0.32, 0.55, 2.2));
  f.position.z = top - 0.05;
  g.add(f);
  g.userData.h = top + f.userData.h;
  return g;
}

function tower({ w, h, wall, top = {} }) {
  const g = new THREE.Group();
  g.add(walls(rect(w, w), 0, h, mat(wall, 'wall'), w / 2));
  g.add(cap(rect(w, w), h, mat(top.color || 'lead')));
  const corn = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, w + 0.5, 0.4), mat(wall));
  corn.position.z = h - 0.2; g.add(corn);
  const color = top.color || 'lead';
  const fin = top.finial ?? 'cross';
  let z = h;
  if (top.shape === 'pyramid' || top.shape === 'tent') {
    const th = top.h || w * 1.1;
    const cone = new THREE.ConeGeometry(top.shape === 'tent' ? w * 0.62 : w * 0.74, th, top.shape === 'tent' ? 8 : 4);
    cone.rotateX(Math.PI / 2);
    if (top.shape === 'pyramid') cone.rotateZ(Math.PI / 4);
    const m = new THREE.Mesh(cone, mat(color)); m.position.z = h + th / 2; g.add(m);
    z = h + th;
    if (top.cap) {
      const c = cupola({ r: top.cap.r || w * 0.16, shape: top.cap.shape || 'onion', color: top.cap.color || 'gold', finial: fin });
      c.position.z = z - 0.1; g.add(c); z += c.userData.h;
    } else {
      const f = finial(fin, THREE.MathUtils.clamp(w * 0.22, 0.5, 2)); f.position.z = z - 0.05; g.add(f); z += f.userData.h;
    }
  } else {
    const c = cupola({ r: top.r || w * 0.4, drum: top.drum ?? w * 0.35, shape: top.shape || 'hemi', color, finial: fin, wall, sides: 8 });
    c.position.z = h; g.add(c); z = h + c.userData.h;
  }
  g.userData.h = z;
  return g;
}

function minaret({ r, h, wall = 'stone' }) {
  const g = new THREE.Group();
  const shaft = 0.8 * h;
  g.add(walls(rect(2.4 * r, 2.4 * r), 0, 0.14 * h, mat(wall, 'wall'), 2.4 * r));
  g.add(walls(ngon(r, 12), 0.14 * h, shaft, mat(wall), 1));
  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.1, 0.8, 16), mat(wall));
  balcony.rotation.x = Math.PI / 2; balcony.position.z = shaft; g.add(balcony);
  g.add(walls(ngon(r * 0.8, 12), shaft, h * 0.9, mat(wall), 1));
  const spire = new THREE.ConeGeometry(r * 0.95, h * 0.18, 12);
  spire.rotateX(Math.PI / 2);
  const s = new THREE.Mesh(spire, mat('lead')); s.position.z = h * 0.9 + h * 0.09; g.add(s);
  const f = finial('crescent', r * 0.9); f.position.z = h * 1.08; g.add(f);
  g.userData.h = h * 1.08 + f.userData.h;
  return g;
}

/* ---------- ориентиран правоъгълник на контура ---------- */
function obb(ring) {
  let best = null;
  for (let d = 0; d < 180; d += 1) {
    const a = (d * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of ring) {
      const u = x * c + y * s, v = -x * s + y * c;
      if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
    }
    const area = (x1 - x0) * (y1 - y0);
    if (!best || area < best.area - 1e-6) best = { area, a, L: x1 - x0, W: y1 - y0, cu: (x0 + x1) / 2, cv: (y0 + y1) / 2 };
  }
  let { a, L, W, cu, cv } = best;
  const cx = cu * Math.cos(a) - cv * Math.sin(a), cy = cu * Math.sin(a) + cv * Math.cos(a);
  if (W > L) { [L, W] = [W, L]; a += Math.PI / 2; }
  if (Math.cos(a) < 0) a += Math.PI; // u сочи към изток (олтарът)
  return { cx, cy, a, L, W };
}

/* ---------- сглобяване ---------- */
/**
 * @param {number[][]} ring  външният контур в локални метри спрямо центроида
 * @param {object} t  обектът от hramove.json
 * @returns THREE.Group с userData.height (най-високата точка, м)
 */
export function buildTemple(ring, t) {
  const F = obb(ring);
  const spec = specFor(t, F);
  const root = new THREE.Group();
  const at = (p) => {
    if (p.atLocal) return p.atLocal;
    const [fu, fv] = p.at || [0, 0];
    const u = fu * F.L, v = fv * F.W;
    return [F.cx + u * Math.cos(F.a) - v * Math.sin(F.a), F.cy + u * Math.sin(F.a) + v * Math.cos(F.a)];
  };
  const placed = (obj, p, rotate = true) => {
    const [x, y] = at(p);
    obj.position.set(x, y, p.z || 0);
    if (rotate) obj.rotation.z = F.a + (p.rot || 0);
    root.add(obj);
    return obj;
  };
  let top = spec.wallH;

  // основният обем: стените следват кадастралния контур
  const wm = walls(ring, 0, spec.wallH, mat(spec.wall, 'wall'));
  root.add(wm);
  root.add(new THREE.LineSegments(new THREE.EdgesGeometry(wm.geometry, 30), edgeMat));
  root.add(cap(ring, spec.wallH, mat(spec.capColor || spec.roof?.color || 'lead')));
  if (spec.roof && spec.roof.type !== 'flat') {
    const k = spec.roof.inset ?? 0.9;
    const r = roof(F.L * k, F.W * k, spec.roof.h, spec.roof.type, mat(spec.roof.color));
    placed(r, { at: [0, 0], z: spec.wallH });
    top = Math.max(top, spec.wallH + spec.roof.h);
  }

  for (const b of spec.blocks || []) {
    const l = b.size[0] * F.L, w = b.size[1] * F.W;
    const g = new THREE.Group();
    g.add(walls(rect(l, w), 0, b.h, mat(b.wall || spec.wall, 'wall')));
    g.add(cap(rect(l, w), b.h, mat(b.roof?.color || 'lead')));
    if (b.roof && b.roof.type !== 'flat') {
      const alongV = b.roof.ridge === 'v';
      const r = roof(alongV ? w : l, alongV ? l : w, b.roof.h, b.roof.type, mat(b.roof.color));
      r.position.z = b.h;
      if (alongV) r.rotation.z = Math.PI / 2;
      g.add(r);
    }
    placed(g, b);
    top = Math.max(top, b.h + (b.roof?.h || 0));
  }
  for (const d of spec.domes || []) {
    const c = cupola({ ...d, wall: d.wall || spec.wall, finial: d.finial ?? spec.finial ?? 'cross' });
    placed(c, d);
    top = Math.max(top, (d.z || 0) + c.userData.h);
  }
  for (const tw of spec.towers || []) {
    const g = tower({ ...tw, wall: tw.wall || spec.wall, top: { finial: spec.finial ?? 'cross', ...tw.top } });
    placed(g, tw);
    top = Math.max(top, g.userData.h);
  }
  for (const m of spec.minarets || []) {
    const g = minaret({ ...m, wall: m.wall || spec.wall });
    placed(g, m, false);
    top = Math.max(top, g.userData.h);
  }
  root.userData.height = Math.round(top);
  root.userData.spec = spec;
  return root;
}

/** Светлини и отражения за златото: общи за картата и малкия изглед. */
export async function addLights(scene, renderer) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc4, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e2, 2.4);
  sun.position.set(-0.5, -0.9, 1.3);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.6);
  fill.position.set(0.7, 0.6, 0.5);
  scene.add(fill);
  try {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pm.dispose();
  } catch { /* без отражения, ако модулът не се зареди */ }
}
