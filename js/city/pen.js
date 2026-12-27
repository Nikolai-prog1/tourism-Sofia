// Писец на геометрия: събира триъгълници в компактни масиви (24 байта на връх), готови за GPU.
//
//   const pen = new Pen();
//   pen.building = 12;                          // номерът на сградата в плочката
//   pen.paint([240, 220, 190], KIND.classic, { seed, bay, storey, floors });
//   pen.wall(a, b, z0, z1, [u0, u1], [v0, v1]); // стена с лице надясно от посоката a → b
//   pen.face([[x, y, z], …], uv?)               // равен многоъгълник, обратно на часовника отвън
//   pen.box(…)                                  // кутия без дъно
//   pen.finish()                                // { position, normal, color, uv, extra, index, core }
//
// pen.core = false праща следващите триъгълници в края на индекса: отдалеч слоят рисува само началото.
// Какво значат KIND, uv и extra, е описано в shader.js, който ги чете.

export const STEP = 0.02; // м в единица на координатите

/** Материалът на лицето. До 7 са фасади с прозорци, които шейдърът рисува. */
export const KIND = {
  plain: 0, classic: 1, modern: 2, panel: 3, glass: 4, house: 5, shed: 6, party: 7,
  tile: 8, seam: 9, gravel: 10, trim: 11, rail: 12, awning: 13, pane: 14, solar: 15, green: 16, planks: 17, closed: 18, flue: 19, leaf: 20, mural: 21, flag: 22, pitch: 23, track: 24, seats: 25,
};
// Към вида на фасадата: магазини долу; към вътрешен двор; цветни оси, а при classic сводести прозорци (храм).
export const SHOP = 32, YARD = 64, BANDS = 128;

function grown(array, length) {
  const next = new array.constructor(length);
  next.set(array);
  return next;
}

/** Триъгълниците на прост многоъгълник [[x, y], …] обратно на часовника: отрязване на уши. */
export function triangulate(points) {
  const n = points.length;
  if (n === 3) return [0, 1, 2];
  const left = Array.from({ length: n }, (_, i) => i), out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let at = 0, tries = 0;
  while (left.length > 3 && tries < left.length) {
    const m = left.length;
    const i = left[(at + m - 1) % m], j = left[at % m], k = left[(at + 1) % m];
    const a = points[i], b = points[j], c = points[k];
    const turn = cross(a, b, c);
    let ear = turn > -1e-9;
    if (ear && turn > 1e-9) {
      for (const l of left) {
        if (l === i || l === j || l === k) continue;
        const p = points[l];
        if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue;
        if (cross(a, b, p) >= -1e-9 && cross(b, c, p) >= -1e-9 && cross(c, a, p) >= -1e-9) { ear = false; break; }
      }
    }
    if (ear) {
      if (turn > 1e-9) out.push(i, j, k);
      left.splice(at % m, 1);
      tries = 0;
    } else { at++; tries++; }
    if (at >= left.length) at = 0;
  }
  if (left.length === 3) out.push(...left);
  return out;
}

export class Pen {
  constructor(vertices = 8192) {
    this.count = 0;
    this.positions = new Int16Array(vertices * 4);
    this.normals = new Int8Array(vertices * 4);
    this.colors = new Uint8Array(vertices * 4);
    this.uvs = new Int16Array(vertices * 2);
    this.extras = new Uint8Array(vertices * 4);
    this.near = [];
    this.far = [];
    this.core = true;
    this.building = 0;
    this.paint([255, 255, 255]);
  }

  /** Цвят и материал на следващите лица. bay и storey са в метри. */
  paint(color, kind = KIND.plain, { seed = this.seed ?? 0, bay = 1, storey = 1, floors = 0 } = {}) {
    [this.r, this.g, this.b] = color;
    this.kind = kind;
    this.seed = seed;
    this.bay = Math.min(255, Math.round(bay * 10));
    this.storey = Math.min(255, Math.round(storey * 10));
    this.floors = Math.min(255, floors);
  }

  vertex(x, y, z, nx, ny, nz, u, v) {
    const i = this.count++;
    if (4 * i >= this.positions.length) {
      const size = 2 * this.positions.length;
      this.positions = grown(this.positions, size);
      this.normals = grown(this.normals, size);
      this.colors = grown(this.colors, size);
      this.uvs = grown(this.uvs, size / 2);
      this.extras = grown(this.extras, size);
    }
    const p = 4 * i;
    this.positions[p] = Math.round(x / STEP);
    this.positions[p + 1] = Math.round(y / STEP);
    this.positions[p + 2] = Math.round(z / STEP);
    this.positions[p + 3] = this.building;
    this.normals[p] = Math.round(nx * 127);
    this.normals[p + 1] = Math.round(ny * 127);
    this.normals[p + 2] = Math.round(nz * 127);
    this.colors[p] = this.r;
    this.colors[p + 1] = this.g;
    this.colors[p + 2] = this.b;
    this.colors[p + 3] = this.floors;
    this.uvs[2 * i] = Math.max(-32768, Math.min(32767, Math.round(u * 128)));
    this.uvs[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(v * 128)));
    this.extras[p] = this.kind;
    this.extras[p + 1] = this.seed;
    this.extras[p + 2] = this.bay;
    this.extras[p + 3] = this.storey;
    return i;
  }

  triangle(a, b, c) { (this.core ? this.near : this.far).push(a, b, c); }

  /** Четириъгълник a, b, c, d обратно на часовника, гледан отвън. */
  quad(a, b, c, d, ua = [0, 0], ub = [1, 0], uc = [1, 1], ud = [0, 1]) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return;
    nx /= length; ny /= length; nz /= length;
    const i = this.vertex(...a, nx, ny, nz, ...ua);
    this.vertex(...b, nx, ny, nz, ...ub);
    this.vertex(...c, nx, ny, nz, ...uc);
    this.vertex(...d, nx, ny, nz, ...ud);
    this.triangle(i, i + 1, i + 2);
    this.triangle(i, i + 2, i + 3);
  }

  /** Триъгълник a, b, c обратно на часовника, гледан отвън. */
  tri(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return;
    const i = this.vertex(...a, nx / length, ny / length, nz / length, 0, 0);
    this.vertex(...b, nx / length, ny / length, nz / length, 1, 0);
    this.vertex(...c, nx / length, ny / length, nz / length, 0.5, 1);
    this.triangle(i, i + 1, i + 2);
  }

  wall([ax, ay], [bx, by], z0, z1, [u0, u1] = [0, 1], [v0, v1] = [0, 1]) {
    this.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
  }

  /**
   * Равен многоъгълник [[x, y, z], …] с нормала normal. uv е списък или функция (x, y, z) → [u, v].
   * flat са същите точки в равнината на лицето; без тях се гледа отгоре.
   */
  face(points, normal, uv, flat = points) {
    const triangles = triangulate(flat);
    const first = this.count;
    points.forEach(([x, y, z], i) => this.vertex(x, y, z, ...normal, ...(typeof uv === 'function' ? uv(x, y, z) : uv?.[i] ?? [x, y])));
    for (let i = 0; i < triangles.length; i += 3) this.triangle(first + triangles[i], first + triangles[i + 1], first + triangles[i + 2]);
  }

  /** Хоризонтална площ на височина z, с координати в метри. */
  deck(ring, z) { this.face(ring.map(([x, y]) => [x, y, z]), [0, 0, 1]); }

  /**
   * Кутия със средна точка [x, y], обърната по [dx, dy] (единичен вектор по дължината length).
   * Без дъно; top е боята на капака, ако е различна.
   */
  box([x, y], [dx, dy], length, width, z0, z1, top) {
    const lx = dx * length / 2, ly = dy * length / 2, wx = -dy * width / 2, wy = dx * width / 2;
    const p = [[x - lx - wx, y - ly - wy], [x + lx - wx, y + ly - wy], [x + lx + wx, y + ly + wy], [x - lx + wx, y - ly + wy]];
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? width : length;
      this.wall(p[i], p[(i + 1) % 4], z0, z1, [0, side], [0, z1 - z0]);
    }
    if (top) this.paint(...top);
    this.quad([...p[0], z1], [...p[1], z1], [...p[2], z1], [...p[3], z1], [0, 0], [length, 0], [length, width], [0, width]);
    return p;
  }

  finish() {
    const n = this.count;
    return {
      position: this.positions.slice(0, 4 * n), normal: this.normals.slice(0, 4 * n), color: this.colors.slice(0, 4 * n),
      uv: this.uvs.slice(0, 2 * n), extra: this.extras.slice(0, 4 * n),
      index: Uint32Array.from(this.far.length ? this.near.concat(this.far) : this.near), core: this.near.length,
    };
  }
}
