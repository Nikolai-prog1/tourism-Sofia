// Скулптура като обем. Тялото, дрехите и косата се описват с тела (сфера, заоблен конус, сечения по
// ос), които се преливат едно в друго, а повърхността се извлича накрая като една мрежа. Така гънка,
// яка или мустак излизат от формата, вместо да са отделни тръби.
//
//   const clay = new Clay();
//   clay.add(limb([0, 0, 1], [0, 0, 1.5], 0.09, 0.07), { k: 0.03 }); // k: колко меко се прелива (м)
//   clay.cut(ball([0, 0.1, 1.6], 0.02));
//   const cast = new Cast();                       // отливка: всички части от един материал
//   cast.add(clay.mesh(0.012), matrix);            // 0.012 е стъпката на мрежата в метри
//   return { figure: cast.arrays(BRONZE) };        // към casting.js
//
// Едно тяло е { f(x, y, z) → разстояние до повърхността, lo, hi } и важи само в кутията lo..hi (плюс k).
// Разстоянието е отрицателно вътре. Осите: +Y е напред, +Z нагоре, +X е дясната ръка на фигурата.
import * as THREE from '../../../vendor/three/three.module.js';

const { clamp, lerp } = THREE.MathUtils;
const grow = (lo, hi, r) => ({ lo: lo.map((v) => v - r), hi: hi.map((v) => v + r) });

export const bell = (value, centre, width) => Math.exp(-(((value - centre) / width) ** 2));
/** Плавен преход от 0 при a до 1 при b; границите може да са и обърнати. */
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---- Тела ----

export function ellipsoid([cx, cy, cz], [a, b, c]) {
  const f = (x, y, z) => {
    const u = (x - cx) / a, v = (y - cy) / b, w = (z - cz) / c;
    const k0 = Math.sqrt(u * u + v * v + w * w);
    const k1 = Math.sqrt((u / a) ** 2 + (v / b) ** 2 + (w / c) ** 2);
    return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  };
  return { f, lo: [cx - a, cy - b, cz - c], hi: [cx + a, cy + b, cz + c] };
}

export const ball = (c, r) => ellipsoid(c, [r, r, r]);

/** Заоблен конус от a до b с радиуси ra и rb. */
export function limb(a, b, ra, rb = ra) {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = Math.max(1e-10, bx * bx + by * by + bz * bz), rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  const f = (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const t = px * bx + py * by + pz * bz, s = t - l2;
    const qx = px * l2 - bx * t, qy = py * l2 - by * t, qz = pz * l2 - bz * t;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = t * t * l2, z2 = s * s * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(s) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - ra;
  };
  const r = Math.max(ra, rb);
  return { f, ...grow(a.map((v, i) => Math.min(v, b[i])), a.map((v, i) => Math.max(v, b[i])), r) };
}

/** Точките [x, y, z, r] на плавна крива през дадените, по n отрязъка между всеки две. */
export function curve(points, n = 4) {
  if (points.length < 3) return points;
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const count = (points.length - 1) * n;
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / n, j = Math.min(Math.floor(t), points.length - 2);
    const p = path.getPoint(i / count);
    return [p.x, p.y, p.z, lerp(points[j][3], points[j + 1][3], t - j)];
  });
}

/** Кичур, пръст, шнур: верига от отсечки през точките [x, y, z, r] с плавно менящ се радиус. */
export function chain(points, n = 4) {
  const path = curve(points, n), count = path.length - 1, seg = new Float64Array(count * 9);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  path.forEach((p, i) => {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[k] - p[3]);
      hi[k] = Math.max(hi[k], p[k] + p[3]);
    }
    if (i === count) return;
    const q = path[i + 1], e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    seg.set([p[0], p[1], p[2], ...e, 1 / Math.max(1e-10, e[0] ** 2 + e[1] ** 2 + e[2] ** 2), p[3], q[3] - p[3]], i * 9);
  });
  const f = (x, y, z) => {
    let d = Infinity;
    for (let o = 0; o < seg.length; o += 9) {
      const u = x - seg[o], v = y - seg[o + 1], w = z - seg[o + 2], a = seg[o + 3], b = seg[o + 4], c = seg[o + 5];
      let s = (u * a + v * b + w * c) * seg[o + 6];
      s = s < 0 ? 0 : s > 1 ? 1 : s;
      const p = u - a * s, q = v - b * s, r = w - c * s;
      const e = Math.sqrt(p * p + q * q + r * r) - seg[o + 7] - seg[o + 8] * s;
      if (e < d) d = e;
    }
    return d;
  };
  return { f, lo, hi };
}

/** Паралелепипед с център c, полуразмери h и заобляне r. */
export function block([cx, cy, cz], [a, b, c], r = 0) {
  const f = (x, y, z) => {
    const u = Math.abs(x - cx) - a + r, v = Math.abs(y - cy) - b + r, w = Math.abs(z - cz) - c + r;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r;
  };
  return { f, lo: [cx - a, cy - b, cz - c], hi: [cx + a, cy + b, cz + c] };
}

/** Пръстен с радиус R около оста z и дебелина r. */
export function torus([cx, cy, cz], R, r) {
  return { f: (x, y, z) => Math.hypot(Math.hypot(x - cx, y - cy) - R, z - cz) - r,
    lo: [cx - R - r, cy - R - r, cz - r], hi: [cx + R + r, cy + R + r, cz + r] };
}

/**
 * Тяло по хоризонтални сечения: торс, палто, раса, крачол. Редовете са
 * [z, cx, cy, rx, отпред, отзад] в нарастващ ред по z; между тях сечението се мени плавно.
 * fold(ъгъл, z) издува (+) или вдлъбва (−) повърхността: дипли по дрехата. square > 2 прави ъгловато сечение.
 */
export function loft(rows, { fold, amp = 0.03, square = 2, round = 0.01 } = {}) {
  const z0 = rows[0][0], z1 = rows.at(-1)[0], N = 96;
  const table = new Float64Array((N + 1) * 5);
  const slope = (j, k) => {
    const a = rows[Math.max(0, j - 1)], b = rows[Math.min(rows.length - 1, j + 1)];
    return (b[k] - a[k]) / (b[0] - a[0]);
  };
  for (let i = 0, j = 0; i <= N; i++) {
    const z = lerp(z0, z1, i / N);
    while (j < rows.length - 2 && z > rows[j + 1][0]) j++;
    const a = rows[j], b = rows[j + 1], h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1);
    for (let k = 1; k <= 5; k++) {
      const u = a[k] ?? a[4], v = b[k] ?? b[4];
      const m0 = a[k] === undefined ? slope(j, 4) : slope(j, k), m1 = b[k] === undefined ? slope(j + 1, 4) : slope(j + 1, k);
      const t2 = t * t, t3 = t2 * t;
      table[i * 5 + k - 1] = (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * v + (t3 - t2) * h * m1;
    }
  }
  const power = square, inverse = 1 / square;
  const f = (x, y, z) => {
    const s = clamp((z - z0) / (z1 - z0), 0, 1) * N, i = Math.min(N - 1, s | 0), t = s - i, o = i * 5;
    const u = x - lerp(table[o], table[o + 5], t), v = y - lerp(table[o + 1], table[o + 6], t);
    const a = Math.max(0.004, lerp(table[o + 2], table[o + 7], t));
    const b = Math.max(0.004, v > 0 ? lerp(table[o + 3], table[o + 8], t) : lerp(table[o + 4], table[o + 9], t));
    const p = Math.abs(u) / a, q = Math.abs(v) / b;
    let k0, k1;
    if (power === 2) {
      k0 = Math.sqrt(p * p + q * q);
      k1 = Math.sqrt((p / a) ** 2 + (q / b) ** 2);
    } else {
      k0 = (p ** power + q ** power) ** inverse;
      k1 = Math.sqrt((p / a) ** 2 + (q / b) ** 2) * (k0 / Math.max(1e-6, Math.sqrt(p * p + q * q)));
    }
    let d = k1 < 1e-9 ? -Math.min(a, b) : k0 * (k0 - 1) / k1;
    if (fold && d < amp * 3) d -= fold(Math.atan2(v, u), z, x, y);
    const e = Math.max(z0 - z, z - z1) + round;
    const w = d + round;
    return Math.min(Math.max(w, e), 0) + Math.hypot(Math.max(w, 0), Math.max(e, 0)) - round;
  };
  let lo = [Infinity, Infinity, z0], hi = [-Infinity, -Infinity, z1];
  for (let i = 0; i <= N; i++) {
    const [cx, cy, rx, front, back] = table.subarray(i * 5, i * 5 + 5);
    lo = [Math.min(lo[0], cx - rx), Math.min(lo[1], cy - back), z0];
    hi = [Math.max(hi[0], cx + rx), Math.max(hi[1], cy + front), z1];
  }
  return { f, ...grow(lo, hi, fold ? amp : 0) };
}

/** Плоска форма по контур [[x, y], ...] в равнината XY, дебела от z0 до z1. */
export function plate(points, z0, z1, round = 0) {
  const n = points.length;
  const f = (x, y, z) => {
    let d = Infinity, inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      const ex = xj - xi, ey = yj - yi, wx = x - xi, wy = y - yi;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      if ((yi > y) !== (yj > y) && x < ex * (y - yi) / ey + xi) inside = !inside;
    }
    const side = (inside ? -1 : 1) * Math.sqrt(d) + round, e = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + round;
    return Math.min(Math.max(side, e), 0) + Math.hypot(Math.max(side, 0), Math.max(e, 0)) - round;
  };
  return { f, lo: [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), z0],
    hi: [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1])), z1] };
}

// ---- Преобразувания на тела ----

/** Същото тяло, преместено и завъртяно с твърда матрица (без мащаб). */
export function placed(body, matrix) {
  const m = matrix.clone().invert().elements;
  const f = (x, y, z) => body.f(m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
  const box = new THREE.Box3(new THREE.Vector3(...body.lo), new THREE.Vector3(...body.hi)).applyMatrix4(matrix);
  return { f, lo: box.min.toArray(), hi: box.max.toArray() };
}

/** Повърхността се измества навън с height(x, y, z) ≤ amp: грапавина, къдрици, гънки. */
export function relief(body, amp, height) {
  return { f: (x, y, z) => {
    const d = body.f(x, y, z);
    return Math.abs(d) < amp * 3 ? d - height(x, y, z) : d;
  }, ...grow(body.lo, body.hi, amp) };
}

/** Черупка: само слоят с дебелина t около повърхността на тялото. */
export const shell = (body, t) => ({ f: (x, y, z) => Math.abs(body.f(x, y, z)) - t, ...grow(body.lo, body.hi, t) });

/** Лента около тяло между z0 и z1, дебела t: колан, маншет, околожка. */
export const girdle = (body, z0, z1, t) => ({ f: (x, y, z) => {
  const d = body.f(x, y, z) - t, e = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2;
  return meet(d, e, Math.min(0.008, (z1 - z0) / 3));
}, lo: [body.lo[0] - t, body.lo[1] - t, z0], hi: [body.hi[0] + t, body.hi[1] + t, z1] });

/** Общата част на две разстояния със заоблен ръб r: острият ръб излиза назъбен при едра мрежа. */
export const meet = (a, b, r) => Math.min(Math.max(a, b), -r) + Math.hypot(Math.max(a + r, 0), Math.max(b + r, 0));

/** Кръпка по лицето (или гърба) на тяло: ревер, джоб, капак. points са [x, z], t е дебелината. */
export function patch(body, points, t = 0.008, back = false) {
  const flat = plate(points, -1, 1).f, s = back ? 1 : -1;
  return { f: (x, y, z) => Math.max(meet(body.f(x, y, z) - t, flat(x, z, 0), 0.009), s * y), lo: [Math.min(...points.map((p) => p[0])), body.lo[1] - t, Math.min(...points.map((p) => p[1]))],
    hi: [Math.max(...points.map((p) => p[0])), body.hi[1] + t, Math.max(...points.map((p) => p[1]))] };
}

/** Общата част на две тела. */
export const both = (a, b) => ({ f: (x, y, z) => Math.max(a.f(x, y, z), b.f(x, y, z)),
  lo: a.lo.map((v, i) => Math.max(v, b.lo[i])), hi: a.hi.map((v, i) => Math.min(v, b.hi[i])) });

/** Полупространство: вътре е страната, накъдето сочи −n, през точката p. */
export function half(p, n) {
  const l = Math.hypot(...n), [a, b, c] = n.map((v) => v / l), w = a * p[0] + b * p[1] + c * p[2];
  return { f: (x, y, z) => a * x + b * y + c * z - w, lo: [-1e3, -1e3, -1e3], hi: [1e3, 1e3, 1e3] };
}

/** Твърда матрица: начало at и завъртане по X, после по Y и Z (радиани). */
export const pose = (at, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4()
  .makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')).setPosition(...at);

/** Матрица, чиято ос z е от a към b, а y е възможно най-близо до front. За крачоли и ръкави от loft. */
export function along(a, b, front = [0, 1, 0]) {
  const z = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const y = new THREE.Vector3(...front).addScaledVector(z, -z.dot(new THREE.Vector3(...front)));
  if (y.lengthSq() < 1e-6) y.set(0, 0, 1).addScaledVector(z, -z.z);
  y.normalize();
  return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition(...a);
}

// ---- Глина и мрежа ----

const BLOCK = 16, FINE = 4, SLACK = 1.2;

export class Clay {
  constructor() {
    this.bodies = [];
    this.wires = [];
    this.shade = 5; // на колко клетки се гледа засенчването
  }
  /** Тънък ремък, шнур или шев по точките [x, y, z, r]: чиста тръба, която не зависи от стъпката на мрежата. */
  wire(path, tone = 1) {
    this.wires.push({ path, tone });
    return this;
  }
  /** Оставя само частта в тялото: пано в рамката си. */
  clip(body, k = 0.002) {
    return this.cut({ f: (x, y, z) => -body.f(x, y, z), lo: [-1e3, -1e3, -1e3], hi: [1e3, 1e3, 1e3] }, { k });
  }
  /** Добавя тяло. k е мекото преливане, tone е яркостта на метала (1 е обичайната). */
  add(body, { k = 0.01, tone = 1 } = {}) {
    this.bodies.push({ ...body, k: Math.max(k, 1e-5), tone, cut: false });
    return this;
  }
  /** Изрязва тяло; k заобля ръба на изрязаното. */
  cut(body, { k = 0.004, tone = null } = {}) {
    this.bodies.push({ ...body, k: Math.max(k, 1e-5), tone, cut: true });
    return this;
  }

  /** Разстоянието до добавеното дотук. */
  distance(x, y, z) {
    let d = Infinity;
    for (const b of this.bodies) {
      const v = b.cut ? -b.f(x, y, z) : b.f(x, y, z), h = b.k - Math.abs(d - v);
      d = b.cut ? Math.max(d, v) : Math.min(d, v);
      if (h > 0) d += (b.cut ? 1 : -1) * h * h / (4 * b.k);
    }
    return d;
  }

  /**
   * Повърхността към този миг, за да се закачат по нея копчета, ремъци и медали.
   * skin(x, z) пуска лъч срещу фигурата и връща матрица в точката на допир: y сочи навън, z нагоре.
   * Лъчът идва отпред; за гърба и страните е skin([x, y, z], dir).
   */
  skin() {
    const now = new Clay();
    now.bodies = [...this.bodies];
    const hit = (from, dir) => {
      const l = Math.hypot(...dir), v = dir.map((c) => c / l);
      let t = 0;
      for (let i = 0; i < 90; i++) {
        const d = now.distance(from[0] + v[0] * t, from[1] + v[1] * t, from[2] + v[2] * t);
        if (d < 2e-4 || t > 3) break;
        t += Math.max(d * 0.75, 2e-4);
      }
      return v.map((c, i) => from[i] + c * t);
    };
    const start = (at, dir) => (at.length === 2 ? [at[0], 0.8, at[1]] : at.map((v, i) => v - dir[i] * 0.8));
    const seat = (...args) => {
      const [at, dir] = Array.isArray(args[0]) ? args : [args, [0, -1, 0]];
      const p = hit(start(at, dir), dir), e = 0.003;
      const n = new THREE.Vector3(...[0, 1, 2].map((i) => {
        const a = [...p], b = [...p];
        a[i] += e;
        b[i] -= e;
        return now.distance(...a) - now.distance(...b);
      })).normalize();
      const z = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
      return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(n, z), n, z).setPosition(...p);
    };
    /** Точките на шев, ремък или шнур през [x, z] (или [x, y, z] с посока dir), легнал по повърхността: за wire. path е същото като тяло. */
    seat.line = (points, r, { dir = [0, -1, 0], n = 5, lift = 0 } = {}) => {
      const flat = curve(points.map((q) => (q.length === 2 ? [q[0], 0, q[1], r] : [...q, r])), n);
      return flat.map(([x, y, z]) => {
        const p = hit(points[0].length === 2 ? [x, 0.8, z] : [x - dir[0] * 0.8, y - dir[1] * 0.8, z - dir[2] * 0.8], dir);
        return [...p.map((v, i) => v - dir[i] * lift), r];
      });
    };
    seat.path = (...args) => chain(seat.line(...args), 1);
    return seat;
  }

  /** Извлича повърхността: { position, normal, light, tone, index }. light е засенчването в гънките. */
  mesh(cell, { shade = this.shade ?? 5 } = {}) {
    const { bodies } = this;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const b of bodies) {
      if (b.cut) continue;
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], b.lo[i] - b.k / 4);
        hi[i] = Math.max(hi[i], b.hi[i] + b.k / 4);
      }
    }
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 5);
    const origin = lo.map((v) => v - 2 * cell);
    const [nx, ny, nz] = n, sy = nx, sz = nx * ny;
    const field = new Float32Array(nx * ny * nz).fill(1);
    const blocks = n.map((v) => Math.ceil(v / FINE));
    const near = new Array(blocks[0] * blocks[1] * blocks[2]);

    let list = null;
    const at = (x, y, z) => {
      let d = Infinity;
      for (let i = 0; i < list.length; i++) {
        const b = list[i], { lo, hi } = b;
        // Долна граница по кутията на тялото: далечните не се смятат.
        const box = Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]);
        if (box > (b.cut ? b.k - d : d + b.k)) continue;
        const v = b.cut ? -b.f(x, y, z) : b.f(x, y, z);
        const h = b.k - Math.abs(d - v);
        d = b.cut ? Math.max(d, v) : Math.min(d, v);
        if (h > 0) d += (b.cut ? 1 : -1) * h * h / (4 * b.k);
      }
      return d;
    };

    // Смята се само около повърхността. Първо по големи, после по малки блокове: стойността в средата
    // казва дали повърхността може да мине през блока и кои тела изобщо могат да ѝ повлияят.
    // SLACK покрива това, че разстоянието до сплеснато тяло е приблизително.
    const visit = (bodies, ox, oy, oz, side) => {
      const x = origin[0] + (ox + side / 2) * cell, y = origin[1] + (oy + side / 2) * cell, z = origin[2] + (oz + side / 2) * cell;
      const reach = (side * 0.87 + 0.7) * cell * SLACK;
      let least = Infinity;
      const values = bodies.map((b) => {
        const { lo, hi } = b;
        const box = Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]);
        if (box > (b.cut ? 2 * reach + b.k - Math.min(least, 0) : least + 2 * reach + b.k)) return Infinity;
        const v = b.f(x, y, z);
        if (!b.cut && v < least) least = v;
        return v;
      });
      const found = bodies.filter((b, i) => (b.cut ? values[i] + least < 2 * reach + b.k : values[i] - least < 2 * reach + b.k));
      list = found;
      const middle = at(x, y, z);
      const x1 = Math.min(nx, ox + side), y1 = Math.min(ny, oy + side), z1 = Math.min(nz, oz + side);
      if (Math.abs(middle) > reach) {
        for (let k = oz; k < z1; k++) for (let j = oy; j < y1; j++) field.fill(middle, ox + j * sy + k * sz, x1 + j * sy + k * sz);
      } else if (side > FINE) {
        for (let k = oz; k < z1; k += FINE) for (let j = oy; j < y1; j += FINE) for (let i = ox; i < x1; i += FINE) visit(found, i, j, k, FINE);
      } else {
        near[ox / FINE + (oy / FINE + oz / FINE * blocks[1]) * blocks[0]] = found;
        for (let k = oz; k < z1; k++) {
          for (let j = oy; j < y1; j++) {
            for (let i = ox; i < x1; i++) field[i + j * sy + k * sz] = at(origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell);
          }
        }
      }
    };
    for (let k = 0; k < nz; k += BLOCK) {
      for (let j = 0; j < ny; j += BLOCK) {
        for (let i = 0; i < nx; i += BLOCK) visit(bodies, i, j, k, BLOCK);
      }
    }

    const position = [], normal = [], light = [], tone = [], index = [];
    const vertex = new Int32Array(nx * ny * nz).fill(-1);
    const corner = [0, 1, sy, sy + 1, sz, sz + 1, sy + sz, sy + sz + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const gradient = [0, 0, 0], e = cell * 0.35;
    const slopeAt = (x, y, z) => {
      const a = at(x + e, y - e, z - e), b = at(x - e, y - e, z + e), c = at(x - e, y + e, z - e), d = at(x + e, y + e, z + e);
      gradient[0] = (a - b - c + d) / (4 * e);
      gradient[1] = (-a - b + c + d) / (4 * e);
      gradient[2] = (-a + b - c + d) / (4 * e);
      return (a + b + c + d) / 4;
    };
    // Полето между възлите, за да няма ивици в засенчването.
    const sample = (x, y, z) => {
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
      if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return 1;
      const u = x - i, v = y - j, o = i + j * sy + k * sz;
      const row = (n) => (field[n] * (1 - u) + field[n + 1] * u) * (1 - v) + (field[n + sy] * (1 - u) + field[n + sy + 1] * u) * v;
      return lerp(row(o), row(o + sz), z - k);
    };
    const toneAt = (x, y, z) => {
      let d = Infinity, t = 1;
      for (let i = 0; i < list.length; i++) {
        const b = list[i], v = b.cut ? -b.f(x, y, z) : b.f(x, y, z);
        const w = d === Infinity ? 1 : clamp(0.5 + (b.cut ? v - d : d - v) / (2 * b.k), 0, 1);
        if (b.tone !== null) t = lerp(t, b.tone, w);
        d = b.cut ? Math.max(d, v) : Math.min(d, v);
      }
      return t;
    };

    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const o = i + j * sy + k * sz;
          let mask = 0;
          for (let c = 0; c < 8; c++) if (field[o + corner[c]] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255) continue;
          let u = 0, v = 0, w = 0, count = 0;
          for (const [a, b] of edges) {
            if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const p = field[o + corner[a]], t = p / (p - field[o + corner[b]]);
            u += (a & 1) + t * ((b & 1) - (a & 1));
            v += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
            w += (a >> 2) + t * ((b >> 2) - (a >> 2));
            count++;
          }
          let x = origin[0] + (i + u / count) * cell, y = origin[1] + (j + v / count) * cell, z = origin[2] + (k + w / count) * cell;
          const home = (i / FINE | 0) + blocks[0] * ((j / FINE | 0) + blocks[1] * (k / FINE | 0));
          list = near[home] ?? near[home + 1] ?? near[home + blocks[0]] ?? near[home + blocks[0] * blocks[1]] ?? bodies;
          // Върхът се придърпва до истинската повърхност: ръбовете остават остри и при едра мрежа.
          const d = slopeAt(x, y, z);
          let l2 = Math.max(0.04, gradient[0] ** 2 + gradient[1] ** 2 + gradient[2] ** 2);
          const step = clamp(d / l2, -cell * 0.6, cell * 0.6);
          x -= gradient[0] * step; y -= gradient[1] * step; z -= gradient[2] * step;
          if (Math.abs(step) > cell * 0.08) slopeAt(x, y, z);
          l2 = Math.sqrt(gradient[0] ** 2 + gradient[1] ** 2 + gradient[2] ** 2) || 1;
          const nX = gradient[0] / l2, nY = gradient[1] / l2, nZ = gradient[2] / l2;
          vertex[o] = position.length / 3;
          position.push(x, y, z);
          normal.push(nX, nY, nZ);
          let open = 0;
          for (const [h, weight] of [[shade * 0.4, 0.6], [shade, 0.4]]) {
            const s = h * cell;
            const q = sample((x + nX * s - origin[0]) / cell, (y + nY * s - origin[1]) / cell, (z + nZ * s - origin[2]) / cell);
            open += weight * clamp(q / s, 0, 1);
          }
          light.push(open);
          tone.push(toneAt(x, y, z));
        }
      }
    }

    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      // По-късият диагонал пази формата в тънките части.
      const far = (p, q) => (position[p * 3] - position[q * 3]) ** 2 + (position[p * 3 + 1] - position[q * 3 + 1]) ** 2
        + (position[p * 3 + 2] - position[q * 3 + 2]) ** 2;
      const tris = far(a, c) < far(b, d) ? [a, b, c, a, c, d] : [a, b, d, b, c, d];
      if (flip) for (let i = 0; i < 6; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
      index.push(...tris);
    };
    for (let k = 1; k < nz - 1; k++) {
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const o = i + j * sy + k * sz, inside = field[o] < 0;
          if (inside !== field[o + 1] < 0) quad(vertex[o - sy - sz], vertex[o - sz], vertex[o], vertex[o - sy], !inside);
          if (inside !== field[o + sy] < 0) quad(vertex[o - 1 - sz], vertex[o - 1], vertex[o], vertex[o - sz], !inside);
          if (inside !== field[o + sz] < 0) quad(vertex[o - 1 - sy], vertex[o - sy], vertex[o], vertex[o - 1], !inside);
        }
      }
    }
    for (const wire of this.wires) {
      const tube = chainTube(wire.path, 1, 6), first = position.length / 3;
      position.push(...tube.position);
      normal.push(...tube.normal);
      light.push(...tube.light);
      tone.push(...tube.tone.map(() => wire.tone));
      index.push(...tube.index.map((v) => v + first));
    }
    return { position, normal, light, tone, index };
  }
}

/** Тръба по точки [x, y, z, r] като част от отливката; k умножава радиуса. */
export function chainTube(path, k = 1, sides = 7) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const position = [], normal = [], light = [], tone = [], index = [];
  const at = path.map((p) => V(p[0], p[1], p[2]));
  let u = null;
  at.forEach((p, i) => {
    const t = at[Math.min(i + 1, at.length - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize();
    u ??= Math.abs(t.z) < 0.9 ? V(0, 0, 1) : V(1, 0, 0);
    u.addScaledVector(t, -u.dot(t)).normalize();
    const v = V().crossVectors(t, u);
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      position.push(...p.clone().addScaledVector(n, path[i][3] * k).toArray());
      normal.push(n.x, n.y, n.z);
      light.push(0.75);
      tone.push(1);
      if (i && j) {
        const c = i * (sides + 1) + j;
        index.push(c, c - 1, c - sides - 2, c, c - sides - 2, c - sides - 1);
      }
    }
  });
  return { position, normal, light, tone, index };
}

/** Цветовете на повърхността: дъно на гънките, обичаен метал, протрити изпъкнали места и патина.
 * streak(x, y, z) по избор добавя патина от 0 до 1 на място. */
export const BRONZE = { deep: '#17150f', base: '#4a4436', high: '#7d7358', patina: '#5b7466', amount: 0.28, roughness: 0.5, metalness: 0.28 };

const blot = (x, y, z) => 0.5 + 0.25 * (Math.sin(1.7 * x + 2.3 * z) + Math.sin(2.9 * y - 1.3 * z + 1.1) * Math.cos(2.1 * x + 0.7));

/** Отливка: всички скулптурни части от един материал в една мрежа. */
export class Cast {
  constructor() {
    this.parts = [];
  }
  /** mesh от Clay.mesh; matrix го поставя в модела; tone умножава яркостта на цялата част. */
  add(mesh, matrix = new THREE.Matrix4(), tone = 1) {
    this.parts.push({ mesh, matrix, tone });
    return this;
  }
  /** Готовите масиви за casting.js; пресмятат се в отделната нишка. */
  arrays(look = BRONZE) {
    const vertices = this.parts.reduce((n, { mesh }) => n + mesh.position.length, 0);
    const size = this.parts.reduce((n, { mesh }) => n + mesh.index.length, 0);
    const position = new Float32Array(vertices), normal = new Float32Array(vertices), color = new Float32Array(vertices);
    const index = vertices / 3 < 65535 ? new Uint16Array(size) : new Uint32Array(size);
    const [deep, base, high, patina] = ['deep', 'base', 'high', 'patina'].map((name) => new THREE.Color(look[name]));
    const p = new THREE.Vector3(), q = new THREE.Vector3(), c = new THREE.Color(), turn = new THREE.Matrix3();
    let o = 0, first = 0;
    for (const { mesh, matrix, tone } of this.parts) {
      turn.getNormalMatrix(matrix);
      const flip = matrix.determinant() < 0;
      for (let i = 0; i < mesh.index.length; i += 3) {
        index[o++] = first + mesh.index[i];
        index[o++] = first + mesh.index[i + (flip ? 2 : 1)];
        index[o++] = first + mesh.index[i + (flip ? 1 : 2)];
      }
      for (let i = 0; i < mesh.light.length; i++) {
        const k = (first + i) * 3;
        p.fromArray(mesh.position, i * 3).applyMatrix4(matrix).toArray(position, k);
        q.fromArray(mesh.normal, i * 3).applyNormalMatrix(turn).toArray(normal, k);
        const open = mesh.light[i];
        c.copy(deep).lerp(base, smooth(0.05, 0.75, open)).lerp(high, 0.55 * smooth(0.82, 1, open));
        // Дъждът оставя патина по местата, които гледат нагоре.
        c.lerp(patina, look.amount * smooth(-0.1, 0.9, q.z) * blot(p.x, p.y, p.z) * 1.6);
        if (look.streak) c.lerp(patina, look.streak(p.x, p.y, p.z) * smooth(0.1, 0.7, open));
        c.multiplyScalar(tone * mesh.tone[i]).toArray(color, k);
      }
      first += mesh.light.length;
    }
    return { position, normal, color, index, roughness: look.roughness, metalness: look.metalness };
  }
}
