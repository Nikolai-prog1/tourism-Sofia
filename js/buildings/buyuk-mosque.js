// Буюк джамия (1451–1494), днес Национален археологически институт с музей.
// Квадратна молитвена зала с девет оловни купола (3 × 3): средната редица е по-висока, а
// централният купол е най-високият. Пред залата е някогашният портик, зазидан на два етажа, с
// входен ризалит към площада (+Y в собствената ос, на север-северозапад).
//
// Планът е от кадастралния контур, местата на куполите са от ортофото. Височините, прозорците и
// арките са измерени по две снимки от Commons с обща решена камера (грешка 2,5 px при ширина
// 1000 px). Централният купол се вижда над предния само на архивна снимка; височината му е границата,
// при която остава скрит на днешната ъглова снимка. Източната и южната стена са почти закрити от съседни сгради: прозорците им са по
// образеца на западната. Зидарията, решетките, порталът и камъните са в buyuk-parts.js.
import * as THREE from '../../vendor/three/three.module.js';
import { Parts, lathe, spread } from './kit.js?v=fa3fde9d';
import { downpipe, quad, slope, sweep, tricolor } from './facade-parts.js?v=fa3fde9d';
import { cloisonne, lapidarium, latticed, ogive, pierce, portal, voussoirs } from './buyuk-parts.js?v=fa3fde9d';

const AXIS = 21.3;
export const view = { bearing: 160, pitch: 58, maxZoom: 19 };

const palette = {
  wall: { color: '#8c7560', roughness: 0.95 }, brick: { color: '#87503f', roughness: 0.92 }, mortar: { color: '#978770', roughness: 0.95 },
  stone: { color: '#ac9d80', roughness: 0.9 }, plaster: { color: '#aca596', roughness: 0.95 }, marble: { color: '#b9b6ae', roughness: 0.82 }, dark: { color: '#6e6a62', roughness: 0.95 },
  lead: { color: '#9ba4a9', roughness: 0.55, metalness: 0.2 }, seam: { color: '#7d878d', roughness: 0.6, metalness: 0.15 }, metal: { color: '#aeb7bb', roughness: 0.5, metalness: 0.2 },
  glass: { color: '#5b6463', roughness: 0.3, metalness: 0.1 }, frame: { color: '#24272a', roughness: 0.6 }, iron: { color: '#1f2224', roughness: 0.55 },
  wood: { color: '#4a3024', roughness: 0.7 }, board: { color: '#3a241c', roughness: 0.75 }, brass: { color: '#c0a256', roughness: 0.35, metalness: 0.4 },
  pipe: { color: '#4d3a33', roughness: 0.6 }, step: '#a39d92', grass: { color: '#6c7a53', roughness: 1 },
  white: { color: '#f3f2ec', side: THREE.DoubleSide }, green: { color: '#1f7d55', side: THREE.DoubleSide }, red: { color: '#c2352f', side: THREE.DoubleSide },
};

const EAVE = 9.72, HALL = 10.35;
const X = 17.75, FRONT = 23.4, BAY = 23.8, GALLERY = 15.8, BACK = -19.35;
const UP = { z: 5.36, w: 1.14, h: 2.3, rise: 0.72 }, LOW = { z: 0.86, w: 1.2, h: 2.36, rise: 0.78 };

/** Каменен корниз: вдлъбнат профил от блокове с фуги и ламаринен ръб. */
function cornice(P, path, top, { out = 0.42, closed = false, cover = 'metal' } = {}) {
  sweep(P, 'stone', path, [[0, top - 0.5], [0.06, top - 0.5], [0.08, top - 0.42], [0.14, top - 0.3], [0.24, top - 0.2], [0.36, top - 0.13], [out, top - 0.1], [out, top], [0, top]], { closed });
  sweep(P, cover, path, [[0, top], [out + 0.04, top - 0.03], [out + 0.05, top + 0.05], [0, top + 0.09]], { closed });
  for (let i = 0; i + (closed ? 0 : 1) < path.length; i++) {
    const f = P.wall(path[i], path[(i + 1) % path.length]);
    for (const u of spread(0.4, f.length - 0.4, Math.max(2, Math.round(f.length / 0.78)))) f.box('mortar', u, out / 2 + 0.03, top - 0.12, 0.016, out - 0.05, 0.13);
  }
}

/** Кръгла гърбица на корниза с тухлен медальон под нея. */
function eyebrow(f, u, zc, { r = 0.56, glass = false, base = EAVE } = {}) {
  const arc = (R, a0 = 0, a1 = Math.PI, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [u + R * Math.cos(a), zc + R * Math.sin(a)]; });
  const lift = Math.asin(Math.min(0.99, (base - 0.42 - zc) / 1.0)) || 0;
  f.panel('wall', [...arc(0.98, lift, Math.PI - lift)], -0.45, 0.46);
  f.panel('stone', [...arc(1.16, lift, Math.PI - lift), ...arc(0.78, lift, Math.PI - lift).reverse()], 0, 0.22);
  f.panel('stone', [...arc(1.2, lift, Math.PI - lift), ...arc(1.0, lift, Math.PI - lift).reverse()], 0, 0.42);
  f.panel('metal', [...arc(1.27, lift, Math.PI - lift), ...arc(1.19, lift, Math.PI - lift).reverse()], -1.5, 1.98);
  f.panel('brick', arc(r + 0.09, 0, 2 * Math.PI, 26).slice(1), 0.0, 0.03, 0, [arc(r, 0, 2 * Math.PI, 26).slice(1).reverse()]);
  if (!glass) { f.panel('dark', arc(r - 0.02, 0, 2 * Math.PI, 22).slice(1), 0, 0.012); return; }
  f.panel('marble', arc(r - 0.02, 0, 2 * Math.PI, 26).slice(1), 0, 0.06, 0, [arc(r - 0.16, 0, 2 * Math.PI, 26).slice(1).reverse()]);
  f.panel('glass', arc(r - 0.15, 0, 2 * Math.PI, 22).slice(1), 0, 0.03);
  for (const a of [0.4, 1.45, 2.5]) f.parts.rod('frame', [...f.point(u + (r - 0.16) * Math.cos(a), 0.04), zc + (r - 0.16) * Math.sin(a)], [...f.point(u - (r - 0.16) * Math.cos(a), 0.04), zc - (r - 0.16) * Math.sin(a)], 0.012);
}

/** Два реда островърхи прозорци по осите us. */
function windows(f, us, { flat = [] } = {}) {
  return us.flatMap((u, i) => {
    const up = { u, ...UP }, low = flat.includes(i) ? { u, z: LOW.z, w: 1.22, h: 1.95 } : { u, ...LOW };
    latticed(f, up, { arch: 0.27 });
    if (low.rise) latticed(f, low, { arch: 0.33, second: 0.07 });
    else {
      f.box('glass', u, -0.36, low.z, low.w, 0.05, low.h);
      for (const s of [-1, 0, 1]) f.box('frame', u + s * (low.w / 2 - 0.05), -0.31, low.z, 0.09, 0.08, low.h);
      for (const q of [0, 0.62, 0.95]) f.box('frame', u, -0.31, low.z + low.h * q, low.w, 0.08, 0.09);
      f.box('mortar', u, 0.06, low.z - 0.1, low.w + 0.36, 0.2, 0.1);
    }
    return [up, low];
  });
}

/** Каменен цокъл от едри ломени камъни. */
function footing(f, seed) {
  const L = f.length;
  let u = 0, i = 0;
  while (u < L - 0.05) {
    const h1 = Math.sin(i * 12.9 + seed) * 43758.5453, q = h1 - Math.floor(h1), w = Math.min(L - u, 0.32 + 0.42 * q);
    f.box(q > 0.55 ? 'dark' : 'mortar', u + w / 2, 0.02 + 0.03 * q, 0, w - 0.035, 0.1, 0.3 + 0.1 * q);
    f.box(q > 0.35 ? 'mortar' : 'dark', u + w / 2 + 0.1, 0.02 + 0.02 * q, 0.36 + 0.1 * q, Math.max(0.1, w - 0.1), 0.08, 0.27 - 0.05 * q);
    u += w; i++;
  }
}

/** Фасадата към площада с ризалита. */
function facade(P) {
  const left = P.wall([X, FRONT], [4.05, FRONT]), right = P.wall([-4.15, FRONT], [-X, FRONT]);
  const xl = [6.62, 9.75, 12.7, 15.6], xr = [6.42, 9.4, 12.4, 15.4];
  pierce(left, 'wall', 0, EAVE, windows(left, xl.map((x) => X - x)));
  pierce(right, 'wall', 0, EAVE, windows(right, xr.map((x) => x - 4.15), { flat: [0] }));
  footing(left, 1); footing(right, 2);
  eyebrow(left, X - 11.1, 9.2); eyebrow(right, 11.0 - 4.15, 9.2);
  const span = (a, b) => cornice(P, [[a, FRONT], [b, FRONT]], EAVE);
  span(12.25, 4.05); span(X, 9.95); span(-4.15, -9.85);
  cornice(P, [[-12.15, FRONT], [-X, FRONT], [-X, GALLERY]], EAVE);
  cornice(P, [[X, GALLERY], [X, FRONT], [X - 0.02, FRONT]], EAVE);

  // Ризалитът: голяма островърха арка в два реда тухли около средния прозорец.
  const f = P.wall([4.05, BAY], [-4.15, BAY]), c = 4.05 - 0.08, L = f.length;
  const mid = { u: c, z: 5.54, w: 1.32, h: 2.34, rise: 0.82 }, door = { u: c, z: 0, w: 2.7, h: 3.8 };
  latticed(f, mid, { arch: 0.34 });
  pierce(f, 'wall', 0, 10.06, [mid, door]);
  const big = { u: c, spring: 5.75, half: 2.25, rise: 3.08 };
  voussoirs(f, big, 0, 0.33, { step: 0.098, foot: 0.42 });
  voussoirs(f, big, 0.35, 0.68, { step: 0.105, foot: 0.42 });
  f.panel('brick', [...ogive(c, 5.75, 2.25, 3.08, 0.76), ...ogive(c, 5.75, 2.25, 3.08, 0.71).reverse()], 0, 0.035);
  portal(f, c); footing(P.wall([4.05, BAY], [1.55, BAY]), 3); footing(P.wall([-1.4, BAY], [-4.15, BAY]), 4);
  for (const [a, b] of [[[4.05, FRONT], [4.05, BAY]], [[-4.15, BAY], [-4.15, FRONT]]]) { const s = P.wall(a, b); s.box('wall', s.length / 2, -0.2, 0, s.length, 0.4, 10.06); }
  cornice(P, [[4.05, 21.4], [4.05, BAY], [1.98, BAY]], 10.1, { out: 0.34 });
  cornice(P, [[-2.06, BAY], [-4.15, BAY], [-4.15, 21.4]], 10.1, { out: 0.34 });
  for (const x of [3.05, -3.1]) quad(P, 'metal', [x - 1.3, BAY + 0.38, 10.16], [x + 1.3, BAY + 0.38, 10.16], [x + 1.3, 22.6, 10.62], [x - 1.3, 22.6, 10.62]);

  // Атиката над входа е половин осмоъгълник: чело с кръгъл прозорец и две скосени стени.
  const at = [[4.0, 20.6], [1.98, BAY], [-2.06, BAY], [-4.1, 20.6]], top = 11.42;
  for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) { const s = P.wall(at[i], at[j]); pierce(s, 'wall', 9.6, top - 0.3, [], { depth: 0.4 }); }
  for (const [a, b] of [[at[0], at[1]], [at[2], at[3]]]) cornice(P, [a, b], top, { out: 0.36 });
  const brow = P.wall(at[1], at[2]), bc = 1.98 - 0.08 + 0.02;
  eyebrow(brow, bc, 10.86, { r: 0.42, glass: true, base: top });
  cornice(P, [at[1], [0.98, BAY]], top, { out: 0.36 }); cornice(P, [[-1.14, BAY], at[2]], top, { out: 0.36 });
  const peak = [-0.04, 20.4, 12.35], rim = at.map(([x, y]) => [x * 1.06, y + 0.3, top + 0.06]);
  for (let i = 0; i < 3; i++) slope(P, 'metal', 'seam', rim[i], rim[i + 1], peak, peak, { step: 0.8 });
  quad(P, 'metal', rim[3], rim[0], peak);
  for (const [w, u] of [[left, left.length - 0.42], [right, 0.32]]) downpipe(w, u, 0.1, EAVE - 0.35, { mat: 'pipe', o: 0.16, r: 0.075 });
  downpipe(right, right.length - 0.75, 0.1, EAVE - 0.35, { mat: 'pipe', o: 0.16, r: 0.075 });
}

/** Страничните стени и гърбът. */
function sides(P) {
  const list = [[[-X, FRONT], [-X, GALLERY], [2.2, 5.6]], [[X, GALLERY], [X, FRONT], [2.0, 5.4]]];
  for (const [a, b, us] of list) { const f = P.wall(a, b); pierce(f, 'wall', 0, EAVE, windows(f, us)); footing(f, 5); downpipe(f, a[1] === FRONT ? f.length - 0.2 : 0.2, 0.1, EAVE - 0.35, { mat: 'pipe', o: 0.16, r: 0.075 }); }
  const w = P.wall([-X, GALLERY], [-X, BACK]), e = P.wall([X, BACK], [X, GALLERY]), s = P.wall([-X, BACK], [X, BACK]);
  for (const f of [w, e, s]) {
    pierce(f, 'wall', 0, HALL, windows(f, spread(3.1, f.length - 3.1, 9)));
    footing(f, f.length);
  }
  for (const f of [w, e]) for (const u of [f.length / 3, (2 * f.length) / 3]) downpipe(f, u, 0.1, HALL - 0.35, { mat: 'pipe', o: 0.16, r: 0.075 });
  cornice(P, [[-X, GALLERY], [-X, BACK], [X, BACK], [X, GALLERY]], HALL);
  for (const x of [-X, X]) P.box('stone', x - Math.sign(x) * 0.2, GALLERY + 0.02, EAVE - 0.3, 0.5, 0.12, HALL - EAVE + 0.36);
  const n = P.wall([X, GALLERY], [-X, GALLERY]);
  n.box('lead', n.length / 2, -0.25, EAVE - 0.4, n.length - 0.5, 0.5, HALL - EAVE + 0.45);
}

// ——— Куполите

const ribs = 32;
/** Оловен купол с фалцове върху осмостенен барабан със стряха и наклонена пола. */
function dome(P, x, y, z0, eave, foot, apex) {
  const oct = (k, z) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4, r = k / Math.cos(Math.PI / 8); return [x + r * Math.cos(a), y + r * Math.sin(a), z]; });
  const A = 5.6, r = 5.1, h = apex - foot, wall = oct(A, z0).map(([a, b]) => [a, b]);
  for (let i = 0; i < 8; i++) { const f = P.wall(wall[i], wall[(i + 1) % 8]); f.box('plaster', f.length / 2, -0.12, z0, f.length, 0.24, eave - z0); }
  sweep(P, 'stone', wall, [[0, eave - 0.36], [0.08, eave - 0.36], [0.12, eave - 0.22], [0.3, eave - 0.1], [0.3, eave], [0, eave]]);
  // Полата: осем оловни скосявания до кръглото стъпало на купола.
  const low = oct(A + 0.3, eave + 0.02), up = oct(r * 0.985, foot);
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; slope(P, 'lead', 'seam', low[i], low[j], up[j], up[i], { step: 1.05, r: 0.02 }); P.rod('seam', low[i], up[i], 0.04); }
  const profile = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI / 2; return [r * Math.cos(t), h * Math.sin(t)]; });
  P.own('lead', lathe([[r + 0.14, -0.12], [r + 0.14, 0.05], [r, 0.1], ...profile.slice(1)], 48), new THREE.Matrix4().makeTranslation(x, y, foot));
  for (let k = 0; k < ribs; k++) {
    const a = (k * 2 * Math.PI) / ribs, stop = k % 2 ? 9 : 12;
    for (let i = 1; i < stop; i++) {
      const [r0, h0] = profile[i], [r1, h1] = profile[i + 1];
      P.add('seam', bar, segment([x + r0 * Math.cos(a), y + r0 * Math.sin(a), foot + h0], [x + r1 * Math.cos(a), y + r1 * Math.sin(a), foot + h1]));
    }
  }
  // Два хоризонтални фалца и плоската капачка на върха.
  for (const i of [4, 8]) P.own('seam', new THREE.TorusGeometry(profile[i][0], 0.02, 4, 48), new THREE.Matrix4().makeTranslation(x, y, foot + profile[i][1]));
  P.own('seam', lathe([[0.4, -0.1], [0.42, 0.04], [0.34, 0.1], [0.001, 0.15]], 16), new THREE.Matrix4().makeTranslation(x, y, apex));
}
const bar = new THREE.CylinderGeometry(0.024, 0.024, 1, 4).rotateX(Math.PI / 2);
const segment = (a, b) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  return new THREE.Matrix4().compose(A.lerp(B, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()), new THREE.Vector3(1, 1, d.length() * 1.04));
};

function roofs(P) {
  // Галерията: ламаринен покрив с било над предната част и улей към залата.
  const e = EAVE + 0.06, r = 11.15, yr = 19.7;
  slope(P, 'metal', 'seam', [X + 0.4, FRONT + 0.4, e], [-X - 0.4, FRONT + 0.4, e], [-X + 2.2, yr, r], [X - 2.2, yr, r], { step: 0.95 });
  slope(P, 'metal', 'seam', [-X, GALLERY - 0.2, HALL + 0.1], [X, GALLERY - 0.2, HALL + 0.1], [X - 2.2, yr, r], [-X + 2.2, yr, r], { step: 0.95 });
  slope(P, 'metal', 'seam', [-X - 0.4, FRONT + 0.4, e], [-X - 0.4, GALLERY - 0.2, e + 0.1], [-X + 2.2, yr, r], [-X + 2.2, yr, r], { step: 0.95 });
  slope(P, 'metal', 'seam', [X + 0.4, GALLERY - 0.2, e + 0.1], [X + 0.4, FRONT + 0.4, e], [X - 2.2, yr, r], [X - 2.2, yr, r], { step: 0.95 });
  P.rod('seam', [X - 2.2, yr, r], [-X + 2.2, yr, r], 0.05);
  for (const x of [11.1, -11.0]) { P.box('metal', x + 0.3, 22.4, 9.9, 1.9, 1.0, 0.72); P.box('seam', x + 0.3, 22.4, 10.62, 2.0, 1.1, 0.05); }
  // Залата: плосък оловен покрив между барабаните.
  P.box('lead', 0, (GALLERY + BACK) / 2, HALL - 0.05, 2 * X + 0.5, GALLERY - BACK + 0.3, 0.16);
  for (const x of [-5.7, 6.28]) P.box('seam', x, (GALLERY + BACK) / 2, HALL + 0.1, 0.3, GALLERY - BACK, 0.06);
  for (const y of [4.4, -7.4]) P.box('seam', 0, y, HALL + 0.1, 2 * X, 0.3, 0.06);
  for (const y of [10.2, -1.5, -13.2]) for (const x of [-11.75, 0.3, 12.15]) {
    if (x !== 0.3) dome(P, x, y, HALL, 11.35, 11.75, 15.6);
    else if (y === -1.5) dome(P, x, y, HALL, 14.95, 15.35, 19.6);
    else dome(P, x, y, HALL, 13.5, 13.9, 17.95);
  }
  // Кръглият комин с груб пръстен и флагът зад ризалита.
  P.own('plaster', lathe([[0.86, -0.6], [0.8, 0.2], [0.72, 0.7], [0.69, 3.62], [0.69, 3.72], [0.8, 3.78], [0.84, 3.92], [0.79, 4.12], [0.66, 4.2], [0.55, 4.05], [0.001, 3.95]], 20), new THREE.Matrix4().makeTranslation(-11.5, 16.25, 10.85));
  tricolor(P, 0.45, 15.75, 10.4, 13.2, { size: 1.5, dir: 2.4, r: 0.045 });
}

/** Надписът над вратата следва дъгата на таблото. */
function sign(body, f, u) {
  const canvas = document.createElement('canvas');
  canvas.width = 1400; canvas.height = 420;
  const ctx = canvas.getContext('2d'), text = 'АРХЕОЛОГИЧЕСКИ  МУЗЕЙ', R = 1090, k = 1.03;
  ctx.font = '700 98px "Trebuchet MS", Arial, sans-serif'; ctx.fillStyle = '#ece0a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const widths = [...text].map((ch) => ctx.measureText(ch).width * k), total = widths.reduce((a, b) => a + b, 0);
  let s = -total / 2;
  [...text].forEach((ch, i) => {
    const a = (s + widths[i] / 2) / R;
    ctx.save(); ctx.translate(700 + R * Math.sin(a), 110 + R - R * Math.cos(a)); ctx.rotate(a); ctx.fillText(ch, 0, 0); ctx.restore();
    s += widths[i];
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.75), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(f.t[0], f.t[1], 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(f.n[0], f.n[1], 0)).setPosition(...f.point(u, 0.17), 3.3));
  body.add(mesh);
}

export function build() {
  const P = new Parts(palette);
  cloisonne(P.materials.wall);
  facade(P);
  sides(P);
  roofs(P);
  lapidarium(P, FRONT);
  const body = P.build({ indexed: true });
  if (typeof document !== 'undefined') sign(body, P.wall([4.05, BAY], [-4.15, BAY]), 4.05 - 0.08);
  body.rotation.z = AXIS * Math.PI / 180;
  const model = new THREE.Group();
  model.add(body);
  return model;
}
