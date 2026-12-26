// Лята украса за паметниците: лаврови венци, гирлянди и релефни пана. Листата са готови малки мрежи,
// които се повтарят в отливката (Cast), а релефите се моделират в глина (Clay) с дълбочина по y.
import * as THREE from '../../../vendor/three/three.module.js';
import { Clay, ball, block, chain, chainTube, curve, ellipsoid, limb, placed, pose } from './sculpt.js?v=34edf107';

const V = (...v) => new THREE.Vector3(...v);

/** Лист от началото по +Z, дълъг length; гръбчето е към +Y. Формат като Clay.mesh. */
export function leaf(length = 0.1, width = 0.034, curl = 0.18) {
  const position = [], normal = [], light = [], tone = [], index = [], n = 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = width / 2 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.04)) ** 0.8;
    const lift = curl * length * (t * t - 0.35 * t), slope = curl * (2 * t - 0.35);
    for (const s of [-1, 0, 1]) {
      position.push(s * w, lift + (s ? -0.16 * w : 0.1 * w), t * length);
      const v = V(s * 0.55, 1, -slope).normalize();
      normal.push(v.x, v.y, v.z);
      light.push(s ? 0.62 : 0.98);
      tone.push(1);
    }
    if (i === n) continue;
    for (const k of [0, 1]) {
      const a = i * 3 + k, b = a + 1, c = a + 3, d = a + 4;
      index.push(a, c, b, b, c, d, a, b, c, b, d, c); // двустранно: листът е без дебелина
    }
  }
  return { position, normal, light, tone, index };
}

/** Малка сфера във формата на Clay.mesh: плодче, нит, глава на пирон. */
export function berry(r = 0.012, w = 8, h = 6) {
  const g = new THREE.SphereGeometry(r, w, h), n = g.attributes.position.count;
  return { position: [...g.attributes.position.array], normal: [...g.attributes.normal.array],
    light: new Array(n).fill(0.9), tone: new Array(n).fill(1.05), index: [...g.index.array] };
}

/** Готова геометрия (тръба, лента, плоча) като част от отливката. */
export function part(geometry, light = 0.75) {
  const g = geometry, n = g.attributes.position.count;
  return { position: g.attributes.position.array, normal: g.attributes.normal.array,
    light: new Array(n).fill(light), tone: new Array(n).fill(1), index: g.index ? g.index.array : Array.from({ length: n }, (_, i) => i) };
}

/**
 * Плат, лента или пергамент по точките [x, y, z, половин ширина]: тънък лист с чисти ръбове, какъвто
 * мрежата на Clay не може да даде. across е посоката на ширината, wave(u, v) го нагъва (u е −1..1 напреко).
 */
export function ribbon(points, across, { t = 0.006, n = 6, columns = 8, wave = () => 0, light = 0.85, tone = 1 } = {}) {
  const path = curve(points, n), at = path.map((p) => V(p[0], p[1], p[2])), rows = path.length;
  const mesh = { position: [], normal: [], light: [], tone: [], index: [] };
  const spot = (i, j) => {
    const T = at[Math.min(i + 1, rows - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize();
    const S = V(...across).addScaledVector(T, -T.dot(V(...across))).normalize(), N = V().crossVectors(S, T), u = j / columns * 2 - 1;
    return { p: at[i].clone().addScaledVector(S, u * path[i][3]).addScaledVector(N, wave(u, i / (rows - 1))), N, S, T };
  };
  const grid = Array.from({ length: rows }, (_, i) => Array.from({ length: columns + 1 }, (_, j) => spot(i, j)));
  const normalAt = (i, j) => {
    const a = grid[i][Math.min(j + 1, columns)].p.clone().sub(grid[i][Math.max(j - 1, 0)].p);
    return a.cross(grid[Math.min(i + 1, rows - 1)][j].p.clone().sub(grid[Math.max(i - 1, 0)][j].p)).normalize();
  };
  const put = (p, q) => {
    mesh.position.push(p.x, p.y, p.z);
    mesh.normal.push(q.x, q.y, q.z);
    mesh.light.push(light);
    mesh.tone.push(tone);
    return mesh.position.length / 3 - 1;
  };
  for (const s of [1, -1]) {
    const first = mesh.position.length / 3;
    grid.forEach((row, i) => row.forEach(({ p }, j) => {
      const q = normalAt(i, j).multiplyScalar(s);
      put(p.clone().addScaledVector(q, t), q);
    }));
    for (let i = 1; i < rows; i++) {
      for (let j = 1; j <= columns; j++) {
        const d = first + i * (columns + 1) + j, c = d - 1, b = d - columns - 1, a = b - 1;
        mesh.index.push(...(s > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
      }
    }
  }
  // Кантът около листа.
  const rim = [...grid.map((r, i) => [i, 0]), ...grid[0].map((_, j) => [rows - 1, j]), ...grid.map((r, i) => [rows - 1 - i, columns]), ...grid[0].map((_, j) => [0, columns - j])];
  for (let k = 1; k < rim.length; k++) {
    const [[i, j], [g, h]] = [rim[k - 1], rim[k]], A = grid[i][j].p, B = grid[g][h].p, q = normalAt(i, j);
    if (A.distanceTo(B) < 1e-6) continue;
    const out = B.clone().sub(A).cross(q).normalize(), w = normalAt(g, h);
    const [a, b, c, e] = [put(A.clone().addScaledVector(q, t), out), put(A.clone().addScaledVector(q, -t), out), put(B.clone().addScaledVector(w, t), out), put(B.clone().addScaledVector(w, -t), out)];
    mesh.index.push(a, b, c, b, e, c, a, c, b, b, c, e);
  }
  return mesh;
}

/**
 * Гирлянда от листа по точките [x, y, z, r]: r е дебелината ѝ. out е посоката навън от стената.
 * Листата вървят по кривата и се разтварят встрани в rows редици.
 */
export function garland(cast, points, { size = 0.1, out = [0, 1, 0], step = 0.34, rows = 5, berries = true, matrix = new THREE.Matrix4(), tone = 1 } = {}) {
  const path = curve(points, 14), o = V(...out).normalize(), leafMesh = leaf(size, size * 0.36), fruit = berry(size * 0.12);
  cast.add(chainTube(path, 0.55), matrix, tone * 0.7);
  let walked = 0;
  for (let i = 1, k = 0; i < path.length; i++) {
    const a = V(...path[i - 1].slice(0, 3)), b = V(...path[i].slice(0, 3)), l = a.distanceTo(b);
    walked += l;
    if (walked < size * step) continue;
    walked = 0;
    k++;
    const t = b.clone().sub(a).normalize(), side = V().crossVectors(o, t).normalize(), r = path[i][3];
    for (let j = 0; j < rows; j++) {
      const u = rows > 1 ? (j + (k % 2) * 0.5) / (rows - 0.5) * 2 - 1 : 0, angle = u * 1.45;
      const n = side.clone().multiplyScalar(Math.sin(angle)).addScaledVector(o, Math.cos(angle)).normalize();
      const z = t.clone().multiplyScalar(0.82).addScaledVector(side, Math.sin(angle) * 0.5).addScaledVector(o, 0.28 * Math.cos(angle)).normalize();
      const y = n.addScaledVector(z, -n.dot(z)).normalize(), x = V().crossVectors(y, z);
      const m = new THREE.Matrix4().makeBasis(x, y, z)
        .setPosition(b.clone().addScaledVector(side, Math.sin(angle) * r * 0.75).addScaledVector(o, Math.cos(angle) * r * 0.75));
      cast.add(leafMesh, matrix.clone().multiply(m), tone);
      if (berries && (k + j) % 5 === 0) {
        cast.add(fruit, matrix.clone().multiply(new THREE.Matrix4().setPosition(m.elements[12] + o.x * size * 0.12, m.elements[13] + o.y * size * 0.12, m.elements[14] + o.z * size * 0.12)), tone * 1.1);
      }
    }
  }
}

/**
 * Лавров венец в равнината XZ на матрицата, с лице към +Y: два клона от панделката долу до върха.
 * ribbon добавя възел и краища.
 */
export function wreath(cast, matrix, R = 0.4, { thick = 0.2, size = 0.24, ribbon = true, rows = 5, tone = 1 } = {}) {
  for (const s of [-1, 1]) {
    const arc = Array.from({ length: 9 }, (_, i) => {
      const a = -Math.PI / 2 + s * (0.1 + i / 8 * (Math.PI - 0.16));
      return [R * Math.cos(a), R * thick * 0.35, R * Math.sin(a), R * thick * (1 - 0.35 * (i / 8) ** 2)];
    });
    garland(cast, arc, { size: R * size * 1.35, matrix, rows, tone, step: 0.3 });
  }
  if (!ribbon) return;
  const c = new Clay(), r = R;
  c.add(ellipsoid([0, r * 0.13, -r], [r * 0.12, r * 0.11, r * 0.13]));
  for (const s of [-1, 1]) {
    c.add(chain([[0, r * 0.13, -r, r * 0.05], [s * r * 0.24, r * 0.17, -r * 0.9, r * 0.075], [s * r * 0.36, r * 0.1, -r * 1.02, r * 0.07], [s * r * 0.16, r * 0.14, -r * 1.05, r * 0.05], [0, r * 0.13, -r, r * 0.04]], 4), { k: r * 0.04 });
    c.add(placed({ f: (x, y, z) => {
      const w = r * (0.075 + 0.05 * z / (0.62 * r));
      return Math.max(Math.abs(y - r * 0.035 * Math.sin(z / r * 13)) - r * 0.018, Math.abs(x) - w, -z, z - r * 0.62 + Math.abs(x) * 0.8) * 0.8;
    }, lo: [-r * 0.14, -r * 0.06, 0], hi: [r * 0.14, r * 0.06, r * 0.62] }, pose([0, r * 0.1, -r], 0, 0, 0).multiply(pose([0, 0, 0], 0, Math.PI - s * 0.95, 0))), { k: r * 0.03 });
  }
  cast.add(c.mesh(r * 0.028), matrix, tone);
}

/**
 * Малка фигура за релеф: u е надясно за зрителя, z са стъпалата, s е ръстът в метри, а тялото изпъква до depth към +Y.
 * lean навежда тялото, arms са ъглите на двете ръце (0 надолу, 1.57 напред към dir, 3.1 нагоре),
 * step е разкрачът, kneel прегъва коленете, hat е 'cap' | 'kalpak' | 'none', tool е 'rifle' | 'flag' | 'sabre'.
 */
export function mini(c, { u: right, z, s = 0.5, y = 0, dir: to = 1, lean = 0.1, arms = [0.3, 0.6], step = 0.25, kneel = 0, hat = 'cap', tool, robe = false, k = 0.012, turn = 0 }) {
  const x = -right, dir = -to; // в рамката на стената +X е наляво за зрителя
  const u = s / 1.75, P = (a, b, d = 0) => [x + dir * a * u, y + d * u, z + b * u];
  const hipZ = 0.92 - 0.42 * kneel, sway = Math.sin(lean), up = Math.cos(lean);
  const spine = (h, d = 0) => P(sway * h, hipZ + up * h, d);
  const hip = P(0, hipZ), kk = { k: k * s * 2 };
  c.add(limb(hip, spine(0.32), 0.15 * u, 0.17 * u), kk).add(limb(spine(0.3), spine(0.5), 0.175 * u, 0.13 * u), kk);
  c.add(limb([hip[0], hip[1], hip[2]], P(-0.03, hipZ - 0.2), 0.165 * u, 0.19 * u), kk);
  for (const [i, side] of [1, -1].entries()) {
    const f = side * step, knee = kneel ? P(f * 0.9 + 0.12, i ? 0.42 : 0.1, side * 0.09) : P(f * 0.5 + 0.05, 0.48, side * 0.08);
    const heel = kneel ? P(f - (i ? 0 : 0.35), 0.06, side * 0.09) : P(f, 0.06, side * 0.08);
    if (robe) continue;
    c.add(limb(P(side * 0.05, hipZ - 0.05, side * 0.07), knee, 0.1 * u, 0.075 * u), kk).add(limb(knee, heel, 0.072 * u, 0.05 * u), kk);
    c.add(limb(heel, [heel[0] + dir * 0.16 * u, heel[1], heel[2] - 0.015 * u], 0.05 * u, 0.035 * u), kk);
  }
  if (robe) {
    c.add(limb(P(0, hipZ), P(-0.02, 0.05), 0.17 * u, 0.25 * u), kk);
    for (let i = -2; i <= 2; i++) c.add(limb(P(i * 0.05, hipZ - 0.1, 0.13), P(i * 0.1, 0.03, 0.2), 0.02 * u, 0.045 * u), { k: 0.02 * s });
  }
  if (!robe) { // полите на мундира
    c.add(limb(spine(0.1), P(0.02 * step, hipZ - 0.13, 0.02), 0.155 * u, 0.2 * u), { k: k * s });
  }
  let palm = null;
  arms.forEach((a, i) => {
    if (a === null) return;
    const side = i ? -1 : 1, S = spine(0.46, side * 0.15 + 0.04);
    const reach = (from, l, q) => [from[0] + dir * Math.sin(q) * l * u, from[1] + 0.05 * u, from[2] - Math.cos(q) * l * u];
    const E = reach(S, 0.3, a), W = reach(E, 0.28, a + (a > 2 ? 0.2 : 0.75));
    c.add(limb(S, E, 0.07 * u, 0.056 * u), kk).add(limb(E, W, 0.055 * u, 0.042 * u), kk).add(ball(W, 0.052 * u), kk);
    if (!i) palm = W;
  });
  const H = spine(0.7, 0.03 + turn);
  c.add(limb(spine(0.5), H, 0.06 * u, 0.062 * u), kk);
  c.add(ellipsoid(H, [0.088 * u, 0.1 * u, 0.12 * u]), { k: 0.01 * s });
  c.add(limb([H[0] + dir * 0.08 * u, H[1] + 0.03 * u, H[2] + 0.01 * u], [H[0] + dir * 0.1 * u, H[1] + 0.03 * u, H[2] - 0.03 * u], 0.02 * u, 0.02 * u), { k: 0.012 * s });
  if (hat === 'cap') {
    c.add(limb([H[0], H[1], H[2] + 0.09 * u], [H[0], H[1], H[2] + 0.13 * u], 0.12 * u, 0.125 * u), { k: 0.004 * s });
    c.add(limb([H[0] + dir * 0.06 * u, H[1], H[2] + 0.065 * u], [H[0] + dir * 0.18 * u, H[1] + 0.02 * u, H[2] + 0.045 * u], 0.05 * u, 0.03 * u), { k: 0.004 * s });
  } else if (hat === 'kalpak') c.add(block([H[0], H[1], H[2] + 0.13 * u], [0.1 * u, 0.1 * u, 0.07 * u], 0.03 * u), { k: 0.004 * s });
  if (tool && palm) {
    const L = { rifle: 1.5, flag: 2.5, sabre: 0.85 }[tool], q = { rifle: 0.9, flag: 0.28, sabre: 0.55 }[tool], back = { rifle: 0.5, flag: 0.5, sabre: 0 }[tool];
    const tip = [palm[0] + dir * Math.sin(q) * L * u, palm[1] + 0.03 * u, palm[2] + Math.cos(q) * L * u];
    c.add(limb([palm[0] - dir * Math.sin(q) * back * u, palm[1] + 0.03 * u, palm[2] - Math.cos(q) * back * u], tip, 0.028 * u, 0.018 * u), { k: 0.002 });
    if (tool === 'flag') {
      for (let i = 0; i < 6; i++) {
        const t = 0.45 + i * 0.1, a = [palm[0] + (tip[0] - palm[0]) * t, palm[1] - 0.01 * u, palm[2] + (tip[2] - palm[2]) * t];
        c.add(chain([[...a, 0.05 * u], [a[0] - dir * 0.3 * u, a[1] + 0.05 * u, a[2] - 0.06 * u, 0.065 * u], [a[0] - dir * 0.62 * u, a[1] - 0.02 * u, a[2] - (0.2 - 0.04 * i) * u, 0.04 * u]], 3), { k: 0.03 * s });
      }
    }
  }
}

/** Плоча за релеф: ширина w, височина h, центрирана по x от z = 0; повърхността е на y = 0. */
export function tablet(w, h, { relief, frame = 0.03 } = {}) {
  const c = new Clay();
  const f = (x, y, z) => {
    const side = Math.max(Math.abs(x) - w / 2, -z, z - h), d = Math.max(side, y - (relief ? relief(x, z) : 0), -0.05 - y);
    return d * 0.85;
  };
  c.add({ f, lo: [-w / 2, -0.05, 0], hi: [w / 2, 0.05, h] });
  if (frame) {
    for (const s of [-1, 1]) {
      c.add(block([s * (w / 2 - frame / 2), 0.004, h / 2], [frame / 2, 0.024, h / 2], 0.006), { k: 0.004 });
      c.add(block([0, 0.004, s < 0 ? frame / 2 : h - frame / 2], [w / 2, 0.024, frame / 2], 0.006), { k: 0.004 });
    }
  }
  return c;
}

/** Рамка на страна от пиедестал: 0 отпред (+Y), 1 отдясно на фигурата (+X), 2 отзад, 3 отляво. y сочи навън, x е наляво за зрителя. */
export function side(k, out, z = 0, along = 0) {
  const a = k * Math.PI / 2, n = V(Math.sin(a), Math.cos(a), 0).round();
  const x = V(n.y, -n.x, 0);
  return new THREE.Matrix4().makeBasis(x, n, V(0, 0, 1)).setPosition(n.x * out - x.x * along, n.y * out - x.y * along, z);
}

/**
 * Надпис от няколко реда върху стена с рамка matrix (като side); центърът му е в началото ѝ.
 * Всеки ред е текст или { text, size, font, align, x }; size е дял от височината h.
 */
export function lettering(group, lines, matrix, w, h, { color = '#c9a24a', font = 'bold {}px Georgia, serif', lift = 0.012, spacing = 0, back = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(Math.min(2048, Math.max(512, 2048 * Math.min(1, w / h))));
  canvas.height = Math.max(32, Math.round(canvas.width * h / w));
  const ctx = canvas.getContext('2d');
  if (back) {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  if (spacing) ctx.letterSpacing = `${Math.round(spacing * canvas.height)}px`;
  lines.forEach((line, i) => {
    const l = typeof line === 'string' ? { text: line } : line;
    const size = (l.size ?? 0.66 / lines.length) * canvas.height;
    ctx.font = (l.font ?? font).replace('{}', String(Math.round(size)));
    ctx.textAlign = l.align ?? 'center';
    const x = l.x ?? { left: 0.02, right: 0.98 }[l.align] ?? 0.5;
    ctx.fillText(l.text, x * canvas.width, (l.y ?? (i + 0.52) / lines.length) * canvas.height,
      canvas.width * (l.align === 'left' ? 0.99 - x : l.align === 'right' ? x : 0.97));
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, lift, 0),
    new THREE.MeshStandardMaterial({ map: texture, transparent: !back, depthWrite: Boolean(back), roughness: 0.6 }));
  sign.applyMatrix4(matrix);
  group.add(sign);
  return sign;
}

/** Скалиста повърхност за фон на релеф и за основи: три вълни с начупени ръбове. */
export const crags = (amp, f = 1) => (x, y, z = 0) => {
  const u = f * x, v = f * y, w = f * z;
  const a = Math.abs(Math.sin(4.1 * u + 1.7 * Math.sin(3.3 * v + 2.2 * w)) * Math.cos(3.7 * v - 1.3 * u + 2.9 * w));
  const b = Math.abs(Math.sin(9.3 * u - 6.1 * v + 7.7 * w + 1.1) * Math.cos(8.9 * w + 5.3 * v));
  return amp * (1 - a * 0.7 - 0.3 * b);
};

/** Кичур козина или грива: виси по −Z, изпъкнал е към +Y и е тъмен в корена. */
export function lock(length = 0.24, width = 0.05, sway = 0.16) {
  const L = length, mesh = ribbon([[0, -0.012, 0.12 * L, width * 0.55], [sway * L * 0.6, 0.006, -0.3 * L, width], [-sway * L * 0.5, 0.01, -0.68 * L, width * 0.72], [sway * L * 0.35, 0.008, -L, width * 0.08]], [1, 0, 0],
    { t: 0.004, n: 2, columns: 4, wave: (u) => width * (0.62 * (1 - u * u) - 0.09 * (1 + Math.cos(u * Math.PI * 3)) * (1 - u * u)) });
  for (let i = 0; i < mesh.light.length; i++) mesh.light[i] = 0.42 + 0.58 * Math.min(1, Math.max(0, -mesh.position[i * 3 + 2] / L * 1.3));
  return mesh;
}

/** Слага mesh върху повърхността на body (Clay) най-близо до точката p, с долния край към down. */
export function lay(cast, mesh, body, p, down, { matrix = new THREE.Matrix4(), lift = 0, size = 1, tone = 1 } = {}) {
  const at = V(...p), e = 0.004, n = V(), f = (x, y, z) => body.distance(x, y, z);
  for (let i = 0; i < 12; i++) {
    const { x, y, z } = at;
    n.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    at.addScaledVector(n, -f(x, y, z) * 0.85);
  }
  const Z = V(...down).negate();
  Z.addScaledVector(n, -n.dot(Z)).normalize();
  const m = new THREE.Matrix4().makeBasis(V().crossVectors(n, Z), n, Z).scale(V(size, size, size)).setPosition(at.addScaledVector(n, lift));
  cast.add(mesh, matrix.clone().multiply(m), tone);
}
