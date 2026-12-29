// Материалът на обикновените сгради: една програма за всички, без текстури. Прозорците,
// витрините и керемидите се смятат за всеки пиксел от мястото му върху стената, затова са с
// правилен размер, не се режат в ъглите и отдалеч плавно преливат в общия цвят.
//
//   const { material, depth, uniforms } = cityMaterial(shared, own, { detail })
//
// Върховете са от pen.js: aPos (x, y, z по 2 см, номер на сградата), aNor, aCol (цвят, етажи), aUv (за
// фасада: номер на оста и етаж; иначе метри), aExt (KIND + знаци, случайно число, ширина на оста и
// височина на етажа в дециметри). uState е по един пиксел на сграда: височина на земята, видима ли е, и
// средата ѝ.
//
// Нито един varying не е flat, макар повечето да са еднакви за цялото лице: в Chrome на Windows flat минава
// през емулиран геометричен шейдър и сградите струват три пъти повече. Целите числа се закръглят.
import * as THREE from '../../vendor/three/three.module.js';
import { BANDS, KIND, SHOP, STEP, YARD } from './pen.js?v=5b881977';

export const STATE_WIDTH = 64;
export const SOLID = 0.72; // детайлите са плътни до тази част от разстоянието, на което изчезват

/** Цвят от CSS като линеен vec3 за GLSL. */
const c = (hex) => {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(', ')})`;
};

const VERTEX_PARS = /* glsl */`
attribute vec4 aPos;
uniform highp sampler2D uState;
uniform float uGrow;
uniform float uTime;
uniform vec4 uDepth;   // разстоянието до камерата по оста на погледа: dot(uDepth.xyz, p) + uDepth.w
uniform vec4 uReach;   // метри в пиксел на единица разстояние; докъде се виждат сградите, детайлите и дърветата

// Мястото на върха. Сградата израства от земята при зареждане, а към хоризонта се слива с нея.
vec3 cityPosition(out float mpp) {
  int id = int(aPos.w + 0.5);
  vec4 state = texelFetch(uState, ivec2(id % ${STATE_WIDTH}, id / ${STATE_WIDTH}), 0);
  vec3 p = aPos.xyz * ${STEP.toFixed(3)};
  vec3 middle = (modelMatrix * vec4(state.zw, state.x, 1.0)).xyz;
  mpp = (dot(uDepth.xyz, middle) + uDepth.w) * uReach.x;
  float late = fract(float(id) * 0.618);
  float t = clamp(uGrow * 1.7 - late * 0.7, 0.0, 1.0) - 1.0;
  float grown = 1.0 + 2.1 * t * t * t + 1.1 * t * t;
  // Отрицателно: барака (-1) или дърво (-2), които се сливат със земята по-рано.
  float reach = state.y < 0.0 ? uReach.w : uReach.y;
  float height = min(abs(state.y), 1.0) * grown * (1.0 - smoothstep(0.78, 1.0, mpp / reach));
  if (height < 0.004) return vec3(0.0, 0.0, -5000.0);
  if (state.y < -1.5) {
    // Дървото расте от мястото си и се люлее: колкото по-високо, толкова повече.
    vec2 wind = vec2(sin(uTime * 1.3 + state.z * 0.06), cos(uTime * 1.05 + state.w * 0.07)) + 0.35 * sin(uTime * 3.1 + p.x * 1.3 + p.z);
    p.xy = state.zw + (p.xy - state.zw) * height + 0.0022 * p.z * p.z * wind;
  }
  if (p.z > 0.0) p.z *= height;
  p.z += state.x;
  return p;
}
`;

const VERTEX = /* glsl */`
attribute vec4 aCol;
attribute vec2 aUv;
attribute vec4 aExt;
varying vec4 vTone;   // цвят и етажи
varying vec4 vPlace;  // място в сцената и метри в пиксел
varying vec4 vExt;
varying vec2 cUv;
${VERTEX_PARS}`;

const FRAGMENT_PARS = /* glsl */`
varying vec4 vTone;
varying vec4 vPlace;
varying vec4 vExt;
varying vec2 cUv;
#define cTone vTone.rgb
#define cWorld vPlace.xyz
#define cMpp vPlace.w
vec4 cExt;
float cFloors;
uniform vec3 uEye;
uniform vec3 uSun;
uniform vec3 uHaze;
uniform vec3 uHazeAt;  // откъде до къде се слива с въздуха (метри в пиксел) и колко най-много
uniform float uFade;
uniform vec4 uReach;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
// Каква част от пиксел с широчина w около x е в ивицата [a, b], повторена през 1 (pulse) или само веднъж (band).
float pulse(float x, float a, float b, float w) {
  float lo = x - 0.5 * w, hi = x + 0.5 * w, d = b - a;
  return ((floor(hi) - floor(lo)) * d + clamp(hi - floor(hi) - a, 0.0, d) - clamp(lo - floor(lo) - a, 0.0, d)) / w;
}
float band(float x, float a, float b, float w) {
  return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0);
}

const vec4 OPENING[7] = vec4[7](vec4(0.0), vec4(0.32, 0.68, 0.27, 0.86), vec4(0.21, 0.79, 0.31, 0.85),
  vec4(0.2, 0.8, 0.33, 0.85), vec4(0.0, 1.0, 0.3, 1.0), vec4(0.32, 0.68, 0.32, 0.8), vec4(0.1, 0.9, 0.62, 0.84));
const vec3 PATCHES[6] = vec3[6](${['#f1d79f', '#f0c09c', '#cfe0c8', '#bfd7e6', '#e9c4ba', '#f6efdf'].map(c).join(', ')});
const vec3 SIGNS[6] = vec3[6](${['#c4574a', '#4f7f6a', '#d9a04c', '#496f92', '#7b5668', '#5c5a58'].map(c).join(', ')});
const vec3 FIELDS[6] = vec3[6](${['#e0925a', '#d98268', '#8fb79f', '#86aecb', '#e6bd62', '#b98a78'].map(c).join(', ')});
const vec3 GLASS_DARK = ${c('#5c7286')}, GLASS_LIGHT = ${c('#97b0c0')}, CURTAIN = ${c('#e9dcc3')}, IRON = ${c('#4c5058')}, BRICK = ${c('#b8694c')};

// Стенопис върху голям калкан: Витоша по залез, плочки от четвърт кръгове, шевица или дъги. uv е 0–1 по
// стената, а размерът ѝ е на мястото на оста и етажа. Отдалеч рисунката прелива в средния си цвят.
const vec3 PAINTS[15] = vec3[15](${['#f7ebd2', '#3f8f8a', '#e2725b', '#e9b44c', '#37507a', '#f5e4d0', '#d96c4f', '#7fb2a0', '#f2c76e', '#3d5a80',
    '#ecefe2', '#2f7478', '#ef9d6b', '#f4d58d', '#96505f'].map(c).join(', ')});
vec3 paint(float set, float i) { return PAINTS[int(set * 5.0 + mod(i, 5.0) + 0.5)]; }
vec3 mural(vec2 uv) {
  float seed = cExt.y, set = mod(seed, 3.0), what = mod(floor(seed / 3.0), 4.0);
  vec2 size = cExt.zw * 0.1, p = uv * size;
  float px = max(max(fwidth(p.x), fwidth(p.y)), 0.01), a = fract(seed * 0.137), b = fract(seed * 0.291);
  vec3 color = paint(set, 0.0), mean = (paint(set, 1.0) + paint(set, 2.0) + paint(set, 3.0) + paint(set, 0.0)) * 0.25;
  float blur = 0.0; // ширината на пиксела спрямо едно парче от рисунката
  if (what < 1.0) {
    color = mix(color, paint(set, 3.0), 0.55 * uv.y);
    float r = 0.16 * min(size.x, size.y) + 0.8;
    color = mix(color, paint(set, 2.0), 1.0 - smoothstep(r - px, r + px, length(p - size * vec2(0.3 + 0.4 * a, 0.66))));
    for (float i = 0.0; i < 3.0; i++) {
      float ridge = size.y * (0.56 - 0.17 * i) + 0.09 * size.y * sin(p.x * (0.32 + 0.1 * i) + 9.0 * b + 2.0 * i) + 0.04 * size.y * sin(p.x * (0.85 + 0.2 * i) + 5.0 * a);
      color = mix(color, i < 1.0 ? mix(paint(set, 1.0), paint(set, 0.0), 0.35) : i < 2.0 ? paint(set, 1.0) : paint(set, 4.0), 1.0 - smoothstep(-px, px, p.y - ridge));
    }
  } else if (what < 2.0) {
    float step_ = size.x / max(2.0, floor(size.x / 2.3 + 0.5));
    vec2 cell = floor(p / step_), f = fract(p / step_);
    float turn = hash(cell + seed);
    f = vec2(turn < 0.5 ? f.x : 1.0 - f.x, fract(turn * 2.0) < 0.5 ? f.y : 1.0 - f.y);
    float i = floor(hash(cell + 3.0 + seed) * 5.0), e = px / step_, d = length(f);
    color = mix(paint(set, i + 1.0 + floor(hash(cell + 7.0) * 3.0)), paint(set, i), smoothstep(0.92 - e, 0.92 + e, d));
    color = mix(paint(set, i + 2.0), color, smoothstep(0.46 - e, 0.46 + e, d));
    blur = e;
  } else if (what < 3.0) {
    // Шевица: бодове по 34 см, ромбове през 16 бода.
    vec2 cell = floor(p / 0.34), m = abs(mod(cell - floor(size * 0.5 / 0.34), 16.0) - 8.0);
    float ring = m.x + m.y, stitch = ring < 1.5 ? 2.0 : ring < 3.5 ? 0.0 : ring < 5.5 ? 4.0 : ring < 6.5 ? 0.0 : ring < 8.5 ? 2.0
      : abs(m.x - m.y) < 0.5 || ring > 14.5 ? 2.0 : 0.0;
    color = paint(set, stitch);
    mean = mix(paint(set, 0.0), paint(set, 2.0), 0.42);
    blur = px / 0.34;
  } else {
    float wide = 0.9 + 0.7 * b, d = length(p - vec2(a < 0.5 ? 0.0 : size.x, 0.0)) / wide, k = floor(d);
    blur = clamp(px / wide, 0.001, 1.0);
    color = mix(paint(set, k), paint(set, k + 1.0), smoothstep(1.0 - blur, 1.0, fract(d)));
  }
  return mix(color, mean, smoothstep(0.35, 1.1, blur));
}

// Окачена фасада: стъкло на цялата стена, тънки профили и по-плътна ивица при плочата.
vec4 curtain(vec3 wall, vec2 uv) {
  float seed = cExt.y;
  vec2 w = max(fwidth(uv), vec2(1e-4)), cell = floor(uv);
  float close = 1.0 - smoothstep(0.3, 1.0, max(w.x, w.y));
  float dice = close > 0.0 ? hash(cell + seed * 3.7) : 0.5;
  float bars = max(pulse(uv.x * 2.0, 0.0, 0.05, w.x * 2.0), pulse(uv.y, 0.0, 0.06, w.y));
  float sill = pulse(uv.y, 0.06, 0.26, w.y), body = band(uv.y, 0.0, cFloors, w.y);
  vec3 trim = mix(wall, vec3(1.0), 0.5);
  vec3 color = mix(trim, wall * mix(1.0, 0.72 + 0.5 * dice, 0.55 * close), body);
  color = mix(color, wall * 0.78, sill * body * (fract(seed * 0.137) > 0.5 ? 1.0 : 0.3));
  color = mix(color, trim, bars * body * 0.85);
  return vec4(color * (0.86 + 0.14 * smoothstep(0.0, 3.0, uv.y)), body * (1.0 - bars) * (1.0 - 0.7 * sill) * 0.9);
}

// Стена с прозорци. uv е в оси и етажи; връща цвета и колко от пиксела е стъкло.
vec4 facade(vec3 wall, int code, vec2 uv) {
  int kind = code & 31;
  bool shop = (code & ${SHOP}) != 0, arched = kind == ${KIND.classic} && (code & ${BANDS}) != 0;
  float seed = cExt.y, bay = cExt.z * 0.1, storey = cExt.w * 0.1, glass = 0.0;
  vec2 w = max(fwidth(uv), vec2(1e-4)), cell = floor(uv), m = vec2(1.0 / bay, 1.0 / storey);
  float close = 1.0 - smoothstep(0.3, 1.0, max(w.x, w.y)); // отделните прозорци се различават
  float a = fract(seed * 0.137), b = fract(seed * 0.291), k = fract(seed * 0.713);
  float dice = 0.5, dice2 = 0.5;
  if (close > 0.0) { dice = hash(cell + seed * 3.7); dice2 = hash(cell.yx + seed * 1.9 + 17.0); }
  vec3 trim = mix(wall, vec3(1.0), 0.5), color = wall;
  vec4 o = OPENING[kind];

  if (kind == ${KIND.panel}) {
    // Панел: фуги между плочите и санирани апартаменти в различни цветове.
    vec2 flat_ = vec2(floor(uv.x / 2.0 + 0.5 * step(0.5, a)), cell.y);
    float own = hash(flat_ * 1.7 + seed), which = hash(flat_ + seed * 2.3);
    float share = b < 0.45 ? 0.42 : 0.0;
    vec3 patch_ = mix(color, PATCHES[int(which * 5.99)], 0.8);
    color = mix(color, patch_, own < share ? 1.0 : 0.0);
    float joint = max(pulse(uv.x, 0.0, 0.025, w.x), pulse(uv.y, 0.0, 0.03, w.y));
    color *= 1.0 - 0.2 * joint * (share > 0.0 ? 1.0 : 0.5);
  } else if (kind == ${KIND.classic}) {
    // Цокъл, пояс над партера и корниз под стрехата.
    float line = band(uv.y, 1.0 - 0.13 * m.y, 1.0 + 0.13 * m.y, w.y) + band(uv.y, cFloors - 0.55 * m.y, cFloors, w.y);
    color = mix(color, trim, clamp(line, 0.0, 1.0));
    color *= 1.0 - 0.16 * band(uv.y, cFloors - 0.8 * m.y, cFloors - 0.55 * m.y, w.y);
    // Храм: при част от тях с тухлени пояси. Другите стари фасади са с фуги по партера.
    if (arched) color = mix(color, BRICK, k > 0.55 ? 0.42 * pulse(uv.y * storey / 1.15, 0.0, 0.32, w.y * storey / 1.15) : 0.0);
    else if (k > 0.5) color *= 1.0 - 0.1 * band(uv.y, 0.0, 1.0, w.y) * pulse(uv.y * storey / 0.55, 0.0, 0.14, w.y * storey / 0.55);
  } else if ((code & ${BANDS}) != 0) {
    // Част от осите са в друг цвят по цялата височина.
    float own = step(hash(vec2(cell.x, seed)), 0.3);
    vec3 field = mix(wall, FIELDS[int(k * 5.99)], 0.62);
    color = mix(wall, field, mix(0.3, own, 1.0 - smoothstep(0.5, 1.2, w.x)) * band(uv.y, 0.95, cFloors, w.y));
  } else if (kind == ${KIND.modern} && k > 0.62) {
    // Междуетажни пояси.
    color = mix(color, trim, 0.7 * pulse(uv.y, 0.0, 0.2 * m.y + 0.03, w.y) * band(uv.y, 0.8, cFloors + 0.1, w.y));
  }

  float half_ = 0.5 * (o.y - o.x) * mix(0.84, 1.16, a);
  o.x = 0.5 - half_; o.y = 0.5 + half_;
  o.z += 0.05 * (b - 0.5);
  float entrance = floor(b * 3.0) + 1.0; // вратата е на една от осите, различна за всяка сграда
  if (arched) {
    // Над вратата прозорецът е къс. Дъгата му: колкото по-далеч от средата, толкова по-ниско.
    if (cell.x == entrance && cell.y == 0.0) o.z = max(o.z, 3.1 * m.y);
    float q = min(abs(uv.x - cell.x - 0.5) / half_, 1.0);
    o.w -= half_ * bay / storey * (1.0 - sqrt(1.0 - q * q));
  }
  float ground = band(uv.y, 0.0, 1.0, w.y) * (shop ? 1.0 : 0.0);
  float body = band(uv.y, 0.0, cFloors, w.y) * (1.0 - ground);
  float open = pulse(uv.x, o.x, o.y, w.x) * pulse(uv.y, o.z, o.w, w.y) * body;
  vec2 e = 0.13 * m;
  float around = pulse(uv.x, max(o.x - e.x, 0.0), min(o.y + e.x, 1.0), w.x) * pulse(uv.y, o.z - e.y, min(o.w + 1.4 * e.y, 1.0), w.y) * body;
  float framed = kind == ${KIND.classic} ? 0.85 : kind == ${KIND.house} ? 0.6 : kind == ${KIND.shed} ? 0.2 : 0.35;
  color = mix(color, trim, around * framed);
  color *= 1.0 - 0.2 * pulse(uv.x, o.x, o.y, w.x) * pulse(uv.y, max(o.z - 2.4 * e.y, 0.0), o.z - e.y, w.y) * body; // сянка под перваза

  // Стъклото: горе отразява небето, под щурца е сенчесто, тук-там има перде или щора.
  vec2 f = uv - cell;
  float up = clamp((f.y - o.z) / (o.w - o.z), 0.0, 1.0);
  vec3 pane = mix(GLASS_DARK, GLASS_LIGHT, mix(0.4, 0.75 * dice2 + 0.25 * up, close));
  float drape = step(dice, 0.3) * step(1.0 - dice2 * 0.9, up) + 0.4 * step(0.84, dice);
  pane = mix(pane, CURTAIN, 0.7 * min(drape, 1.0) * close);
  pane = mix(pane, wall * 0.52, mix(0.66, 0.3, close)); // отдалеч прозорецът е по-тъмен тон на стената
  pane *= 1.0 - 0.35 * close * smoothstep(1.0 - 0.3 * m.y / (o.w - o.z), 1.0, up);
  float bars = kind == ${KIND.shed} ? pulse(uv.x * 4.0, 0.0, 0.12, w.x * 4.0)
    : max(pulse(uv.x, 0.5 - 0.035 * m.x, 0.5 + 0.035 * m.x, w.x), kind == ${KIND.classic} ? pulse(uv.y, 0.7, 0.7 + 0.07 * m.y, w.y) : 0.0);
  color = mix(color, pane, open);
  color = mix(color, trim, bars * open * 0.8);
  glass = open * (1.0 - bars) * (1.0 - 0.7 * min(drape, 1.0) * close);

  if (shop) {
    // Партер с витрини, табели и вход.
    vec2 pair = vec2(floor(uv.x / 2.0), seed);
    float sign_ = hash(pair + 5.0);
    float window = pulse(uv.x, 0.07, 0.93, w.x) * band(uv.y, 0.1, 0.72, w.y);
    float board = pulse(uv.x * 0.5, 0.04, 0.96, w.x * 0.5) * band(uv.y, 0.77, 0.93, w.y) * step(sign_, 0.72);
    vec3 inside_ = mix(GLASS_DARK * 0.9, ${c('#e8c890')}, 0.45 * hash(pair + 9.0) * (1.0 - up * 0.5));
    color = mix(color, mix(wall, ${c('#b9ada0')}, 0.45), ground * 0.7);
    color = mix(color, inside_, window);
    color = mix(color, trim, window * pulse(uv.x * 2.0, 0.0, 0.05, w.x * 2.0));
    color = mix(color, mix(SIGNS[int(sign_ / 0.72 * 5.99)], wall, 0.25), board);
    glass = max(glass, window * 0.7);
  } else if (kind != ${KIND.shed}) {
    float door = band(uv.x, entrance + 0.5 - 0.6 * m.x, entrance + 0.5 + 0.6 * m.x, w.x) * band(uv.y, 0.0, 2.3 * m.y, w.y);
    color = mix(color, mix(SIGNS[int(k * 5.99)], ${c('#6d4d3a')}, 0.6), door);
    glass *= 1.0 - door;
  }
  return vec4(color * (1.0 - 0.14 * band(uv.y, -30.0, 0.55 * m.y, w.y)), glass); // цокъл
}

// Всяко друго лице: цвят и стъкло; uv е в метри.
vec4 surface(vec3 tone, int kind, vec2 uv) {
  vec2 w = max(fwidth(uv), vec2(1e-4));
  float glass = 0.0;
  if (kind == ${KIND.tile}) {
    // Керемиди: редове по 34 см, леко различни една от друга, и петна от времето.
    float row = uv.y / 0.34, line = pulse(row, 0.0, 0.24, w.y / 0.34);
    float close = 1.0 - smoothstep(0.12, 0.5, max(w.x, w.y));
    tone *= 1.0 + 0.16 * (noise(uv * 0.32 + cExt.y) - 0.5);
    if (close > 0.0) tone *= 1.0 + 0.2 * close * (hash(floor(vec2(uv.x / 0.24 + 0.5 * mod(floor(row), 2.0), row))) - 0.5);
    tone *= 1.04 - 0.2 * line;
  } else if (kind == ${KIND.seam}) {
    tone *= 1.0 + 0.1 * (noise(uv * 0.2 + cExt.y) - 0.5);
    tone *= 1.03 - 0.22 * pulse(uv.x / 0.62, 0.0, 0.1, w.x / 0.62);
  } else if (kind == ${KIND.gravel}) {
    float close = 1.0 - smoothstep(0.1, 0.5, max(w.x, w.y));
    tone *= 1.0 + 0.08 * (noise(cWorld.xy * 0.22) - 0.5);
    if (close > 0.0) tone *= 1.0 + 0.1 * close * (hash(floor(cWorld.xy * 4.0)) - 0.5);
    tone *= 1.0 - 0.07 * pulse(cWorld.x / 5.0, 0.0, 0.03, w.x / 5.0);
  } else if (kind == ${KIND.rail}) {
    float bars = max(pulse(uv.x / 0.17, 0.0, 0.3, w.x / 0.17), band(uv.y, 0.9, 1.0, w.y));
    tone = mix(mix(tone * 0.72, IRON, 0.75 * bars), tone, band(uv.y, 0.0, 0.16, w.y));
  } else if (kind == ${KIND.planks}) {
    float edge = max(band(uv.y, 0.0, 0.13, w.y), band(uv.y, 0.92, 1.0, w.y));
    tone = mix(tone, mix(tone, vec3(1.0), 0.5), edge) * (1.0 - 0.12 * band(uv.y, 0.13, 0.2, w.y));
  } else if (kind == ${KIND.closed}) {
    glass = band(uv.y, 0.4, 0.9, w.y) * pulse(uv.x / 0.95, 0.06, 0.94, w.x / 0.95);
    tone = mix(tone, mix(GLASS_DARK, GLASS_LIGHT, 0.5), glass);
  } else if (kind == ${KIND.pane}) {
    glass = band(uv.x, 0.2, 0.8, w.x) * band(uv.y, 0.2, 0.86, w.y) * (1.0 - band(uv.x, 0.47, 0.53, w.x));
    tone = mix(tone, mix(GLASS_DARK, GLASS_LIGHT, 0.4), glass);
  } else if (kind == ${KIND.flue}) {
    tone = mix(tone, ${c('#efe4d2')}, band(uv.y, 2.2, 9.0, w.y)); // светла шапка на комина
  } else if (kind == ${KIND.awning}) {
    tone = mix(tone, ${c('#fbf3e4')}, pulse(uv.x / 0.62, 0.5, 1.0, w.x / 0.62));
  } else if (kind == ${KIND.solar}) {
    float grid = max(pulse(uv.x, 0.0, 0.05, w.x), pulse(uv.y, 0.0, 0.05, w.y));
    glass = 1.0 - grid;
    tone = mix(tone, vec3(0.7), 0.5 * grid);
  } else if (kind == ${KIND.green}) {
    float close = 1.0 - smoothstep(0.15, 0.6, max(fwidth(cWorld.x), fwidth(cWorld.y)));
    tone *= 1.0 + 0.3 * (noise(cWorld.xy * 0.35) - 0.5) + 0.5 * close * (noise(cWorld.xy * 2.2 + cWorld.z * 2.0) - 0.5);
  } else if (kind == ${KIND.leaf}) {
    // Короната: отдолу по-тъмна, по нея леки петна светлина.
    float close = 1.0 - smoothstep(0.2, 1.0, max(fwidth(cWorld.x), fwidth(cWorld.y)));
    tone *= mix(0.72, 1.1, uv.y) * (1.0 + 0.34 * close * (noise(cWorld.xy * 1.6 + cWorld.z * 1.1) - 0.5));
  } else if (kind == ${KIND.pitch}) {
    // Футболен терен: uv е в метри от средата му, преоразмерен на 105 на 68; извън линиите е само трева.
    vec2 p = abs(uv);
    float e = max(w.x, w.y), in_ = band(p.x, -1.0, 52.5, w.x) * band(p.y, -1.0, 34.0, w.y);
    tone *= mix(0.93, mix(0.94, 1.1, pulse(uv.x / 21.0, 0.25, 0.75, w.x / 21.0)), in_) * (1.0 + 0.1 * (noise(cWorld.xy * 0.4) - 0.5));
    float box = max(band(p.x, 35.85, 36.15, w.x) * band(p.y, -1.0, 20.3, w.y), band(p.y, 20.0, 20.3, w.y) * band(p.x, 36.0, 52.5, w.x));
    box = max(box, max(band(p.x, 46.85, 47.15, w.x) * band(p.y, -1.0, 9.3, w.y), band(p.y, 9.0, 9.3, w.y) * band(p.x, 47.0, 52.5, w.x)));
    float lines = max(band(p.x, 52.35, 52.65, w.x) * band(p.y, -1.0, 34.15, w.y), band(p.y, 33.85, 34.15, w.y) * band(p.x, -1.0, 52.65, w.x));
    lines = max(max(lines, box), band(uv.x, -0.15, 0.15, w.x) * band(p.y, -1.0, 34.0, w.y));
    lines = max(lines, max(band(length(uv), 9.0, 9.3, e), band(length(uv), -0.4, 0.4, e)));
    lines = max(lines, max(band(length(p - vec2(41.5, 0.0)), 9.0, 9.3, e) * band(p.x, 0.0, 36.0, w.x), band(length(p - vec2(41.5, 0.0)), -0.3, 0.3, e)));
    tone = mix(tone, vec3(0.93), 0.9 * lines);
  } else if (kind == ${KIND.track}) {
    tone *= 1.0 + 0.1 * (noise(cWorld.xy * 0.5) - 0.5);
    tone = mix(tone, vec3(0.92), 0.7 * pulse(uv.y, 0.0, 0.07, w.y) * step(0.5, cFloors)); // линиите между коридорите
  } else if (kind == ${KIND.seats}) {
    // Трибуна: uv.y е в метри нагоре по нея. Редове седалки през 85 см, стълби през 14 м и пътека по средата.
    float deep = cExt.z * 0.2, stairs = pulse(uv.x / 14.0, 0.0, 0.1, w.x / 14.0), walk = band(uv.y, 0.5 * deep - 0.7, 0.5 * deep + 0.7, w.y) * step(14.0, deep);
    tone *= 1.05 - 0.34 * pulse(uv.y / 0.85, 0.0, 0.32, w.y / 0.85);
    float close = 1.0 - smoothstep(0.15, 0.6, max(w.x, w.y));
    if (close > 0.0) tone *= 1.0 + 0.16 * close * (hash(floor(vec2(uv.x / 0.5, uv.y / 0.85))) - 0.5);
    vec3 step_ = mix(${c('#d8d3c6')}, ${c('#e8c14e')}, step(0.5, cExt.y));
    tone = mix(tone, step_ * (1.0 - 0.15 * pulse(uv.y / 0.42, 0.0, 0.3, w.y / 0.42)), max(stairs, walk * 0.9));
    // Изходите към трибуната.
    float gate = pulse(uv.x / 28.0, 0.475, 0.6, w.x / 28.0) * band(uv.y, 0.5 * deep + 0.7, 0.5 * deep + 3.0, w.y) * step(14.0, deep);
    tone = mix(tone, vec3(0.05, 0.05, 0.06), 0.85 * gate);
  } else if (kind == ${KIND.party}) {
    tone *= 1.0 + 0.12 * (noise(uv * vec2(0.5, 0.22) + cExt.y) - 0.5);
  } else if (kind == ${KIND.mural}) {
    tone = mix(tone, mural(uv), 0.9) * (1.0 + 0.1 * (noise(uv * cExt.zw * 0.07) - 0.5));
  }
  return vec4(tone, glass);
}
`;

const TONE = /* glsl */`
  cExt = floor(vExt + 0.5);
  cFloors = floor(vTone.a + 0.5);
#ifdef CITY_DETAIL
  {
    // Детайлите се появяват точка по точка, а не изведнъж.
    float seen = uFade * (1.0 - smoothstep(${SOLID.toFixed(2)}, 1.0, cMpp / uReach.z));
    if (seen < 0.999 && fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00583)))) > seen) discard;
  }
#endif
  int code = int(cExt.x + 0.5), kind = code & 31;
  float shade = 1.0;
  vec4 look;
  if (kind == ${KIND.glass}) look = curtain(cTone, cUv);
  else if (kind > 0 && kind < 7) look = facade(cTone, code, cUv);
  else look = surface(cTone, kind, cUv);
  diffuseColor.rgb = look.rgb;
  float glass = look.a;
  if (kind < 8) {
    // Долу между сградите е по-тъмно, а във вътрешните дворове още повече.
    float up = kind > 0 && kind < 7 ? cUv.y * cExt.w * 0.1 : cUv.y * (kind == 0 ? max(cExt.w * 0.1, 1.0) : 1.0);
    shade = mix((code & ${YARD}) != 0 ? 0.62 : 0.76, 1.0, smoothstep(-1.0, 8.0, up));
  }
`;

const LIGHT = /* glsl */`
  // Светлината от небето и от отсрещните стени. Второто отражение прави сенките цветни, а не сиви.
  vec3 pure = diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.02));
  reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(${c('#d2bba6')}, ${c('#aab6c4')}, clamp(normal.z, 0.0, 1.0)) * 0.46;
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), pure, normal.z > 0.3 ? 0.12 : 0.34) * shade;
  reflectedLight.directDiffuse *= mix(1.0, shade, 0.35);
`;

const FINISH = /* glsl */`
  if (glass > 0.01) {
    // Небето в прозорците: сменя се, докато картата се върти, и при едно завъртане проблясват.
    vec3 view = normalize(uEye - cWorld);
    vec2 cell = floor(cUv);
    vec3 n = normalize(normal + 0.09 * (vec3(hash(cell + cExt.y), hash(cell.yx + 3.0), hash(cell + 11.0)) - 0.5));
    vec3 r = reflect(-view, n);
    float up = abs(r.z);
    vec3 sky = mix(${c('#f1e7d6')}, ${c('#a4c6dc')}, smoothstep(0.0, 0.75, up));
    float glint = pow(max(dot(vec3(r.xy, up), uSun), 0.0), 40.0);
    float mirror = 0.14 + 0.45 * pow(1.0 - abs(dot(view, normal)), 3.0);
    outgoingLight = mix(outgoingLight, sky, glass * mirror) + glass * glint * ${c('#ffe6b8')} * 0.55;
  }
  outgoingLight = mix(outgoingLight, uHaze, uHazeAt.z * smoothstep(uHazeAt.x, uHazeAt.y, cMpp));
#include <opaque_fragment>`;

/**
 * shared са общите за града униформи, own са на плочката (uState, uGrow, uFade). Програмата е една:
 * three.js я разпознава по customProgramCacheKey.
 */
export function cityMaterial(shared, own, { detail = false } = {}) {
  const uniforms = { ...shared, ...own };
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  if (detail) material.defines = { CITY_DETAIL: 1 };
  material.shadowSide = THREE.FrontSide;
  material.customProgramCacheKey = () => (detail ? 'city-detail' : 'city');
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = cityPosition(vPlace.w);
        if (aExt.x == ${KIND.flag}.0) {
          // Знамето: вълна от пръта към свободния край. uv.x е отрицателно на гърба, където и нормалата е обратна.
          float along = abs(aUv.x) / 128.0;
          transformed += normal * sign(aUv.x + 0.5) * along * 0.42 * sin(uTime * 4.6 - along * 5.5 + aPos.w * 1.7);
          transformed.z -= 0.22 * along * along;
        }
        vPlace.xyz = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTone = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a * 255.0);
        vExt = aExt;
        cUv = aUv / 128.0;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', TONE)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`)
      .replace('#include <opaque_fragment>', FINISH);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => 'city-depth';
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <begin_vertex>', 'float mpp; vec3 transformed = cityPosition(mpp);');
  };
  return { material, depth };
}
