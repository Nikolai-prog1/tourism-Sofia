// Дърво като геометрия: короната е няколко меки топки, иглолистното е конус.
//
//   addTree(pen, tree)      короната; само тя се вижда отдалеч
//   addLeaves(pen, tree)    стъбло и по-обли клони около нея, за изглед отблизо
//
// tree е от format.decode: { x, y, height, kind, hue }. Дървото расте, люлее се от вятъра и се слива със
// земята отдалеч в шейдъра (shader.js); z = 0 е земята при него.
import { mix } from './design.js?v=5ae1bfb5';
import { BLOSSOM, CONIFER, OVAL } from './format.js?v=5ae1bfb5';
import { KIND } from './pen.js?v=5ae1bfb5';

const GREENS = [[134, 176, 88], [112, 160, 82], [158, 188, 100], [98, 146, 84]];
const NEEDLES = [[88, 138, 100], [78, 126, 92], [104, 150, 106], [92, 134, 108]];
const FLOWERS = [[243, 190, 200], [248, 214, 214], [236, 196, 96], [244, 176, 190]];
const BARK = [142, 112, 86], LIGHT = [214, 218, 130];

/** 0–1 от мястото на дървото и номер на въпроса. */
function chance({ x, y }, question) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + question * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

function toneOf(tree) {
  const colors = tree.kind === CONIFER ? NEEDLES : tree.kind === BLOSSOM ? FLOWERS : GREENS;
  return mix(colors[tree.hue], LIGHT, 0.25 * chance(tree, 1));
}

/** Топка със средна точка [x, y, z]: пръстени от sides върха и два полюса. uv.v е височината в короната. */
function blob(pen, [x, y, z], radius, tall, sides, rings, turn, low, high) {
  const at = (px, py, pz, nx, ny, nz) => pen.vertex(px, py, pz, nx, ny, nz, 0, Math.max(0, Math.min(1, (pz - low) / (high - low))));
  const bottom = at(x, y, z - tall, 0, 0, -1), first = pen.count;
  rings.forEach((angle, r) => {
    const out = Math.cos(angle), up = Math.sin(angle);
    for (let i = 0; i < sides; i++) {
      const a = turn + (i + 0.5 * (r % 2)) / sides * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      const wide = radius * (0.95 + 0.1 * Math.sin(3 * a + turn * 5));
      at(x + wide * out * c, y + wide * out * s, z + tall * up, out * c, out * s, up);
    }
  });
  const top = at(x, y, z + tall, 0, 0, 1);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    pen.triangle(bottom, first + j, first + i);
    for (let r = 0; r + 1 < rings.length; r++) {
      const a = first + r * sides, b = a + sides;
      if (r % 2) { pen.triangle(a + i, a + j, b + j); pen.triangle(a + i, b + j, b + i); } else { pen.triangle(a + i, a + j, b + i); pen.triangle(a + j, b + j, b + i); }
    }
    pen.triangle(first + (rings.length - 1) * sides + i, first + (rings.length - 1) * sides + j, top);
  }
}

/** Конус с основа на височина z0. */
function cone(pen, x, y, radius, z0, z1, sides, turn, high) {
  const k = 1 / Math.hypot(radius, z1 - z0), out = (z1 - z0) * k, up = radius * k, first = pen.count;
  for (let i = 0; i < sides; i++) {
    const a = turn + i / sides * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    pen.vertex(x + radius * c, y + radius * s, z0, out * c, out * s, up, 0, z0 / high);
  }
  const top = pen.vertex(x, y, z1, 0, 0, 1, 0, z1 / high);
  for (let i = 0; i < sides; i++) pen.triangle(first + i, first + (i + 1) % sides, top);
}

/** Размерите на короната: радиус, половин височина и средна точка. */
function crownOf(tree) {
  const slim = tree.kind === OVAL, h = tree.height;
  const radius = h * (slim ? 0.21 : 0.34) * (0.9 + 0.25 * chance(tree, 2)), low = h * (slim ? 0.14 : 0.22);
  return { radius, low, tall: (h - low) / 2, middle: (h + low) / 2, turn: 6.28 * chance(tree, 3) };
}

export function addTree(pen, tree) {
  const { x, y, height } = tree;
  pen.paint(toneOf(tree), KIND.leaf, { seed: Math.floor(255 * chance(tree, 4)) });
  if (tree.kind === CONIFER) {
    cone(pen, x, y, height * 0.24, height * 0.1, height, 7, 6.28 * chance(tree, 3), height);
    return;
  }
  const { radius, low, tall, middle, turn } = crownOf(tree);
  blob(pen, [x, y, middle], radius, tall, 6, [-0.45, 0.45], turn, low, height);
}

export function addLeaves(pen, tree) {
  const { x, y, height } = tree, tone = toneOf(tree), seed = Math.floor(255 * chance(tree, 4));
  const { radius, low, tall, middle, turn } = crownOf(tree);
  pen.paint(BARK, KIND.trim);
  const r = 0.022 * height + 0.05, up = tree.kind === CONIFER ? height * 0.12 : low + tall * 0.5;
  for (let i = 0; i < 4; i++) {
    const a = [x + r * Math.cos(i * 1.571), y + r * Math.sin(i * 1.571)], b = [x + r * Math.cos((i + 1) * 1.571), y + r * Math.sin((i + 1) * 1.571)];
    pen.wall(a, b, -1, up);
  }
  if (tree.kind === CONIFER) {
    pen.paint(mix(tone, LIGHT, 0.12), KIND.leaf, { seed });
    cone(pen, x, y, height * 0.29, height * 0.08, height * 0.5, 7, turn + 0.4, height);
    cone(pen, x, y, height * 0.21, height * 0.42, height * 0.82, 7, turn + 0.9, height);
    return;
  }
  pen.paint(tone, KIND.leaf, { seed });
  blob(pen, [x, y, middle], radius * 1.03, tall * 1.01, 9, [-0.85, -0.25, 0.3, 0.9], turn, low, height);
  const count = tree.kind === OVAL ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const a = turn + i / count * 6.28 + chance(tree, 5 + i), off = radius * (tree.kind === OVAL ? 0.35 : 0.56);
    const z = middle + tall * (0.75 * chance(tree, 8 + i) - 0.42), size = radius * (0.58 + 0.16 * chance(tree, 11 + i));
    pen.paint(mix(tone, i % 2 ? LIGHT : [70, 112, 66], 0.14), KIND.leaf, { seed: seed + 40 * i & 255 });
    blob(pen, [x + off * Math.cos(a), y + off * Math.sin(a), z], size, size * (tree.kind === OVAL ? 1.5 : 0.95), 7, [-0.7, 0, 0.7], a, low, height);
  }
}
