// Руската църква „Св. Николай Чудотворец“ (арх. М. Преображенски, 1907–1914), бул. „Цар Освободител“ 3.
// Ос 62,5° от изток (plan.mjs t:2758=62.5): +x по дългата страна, към късата издатина (апсидата);
// в другия край е тесният притвор (x −15,2…−6,7). Средокръстието е при (2,0; 1,45).
// Обемите отдолу нагоре: долно тяло по кадастъра → средокръстието (средно ниво) → горен куб с кокошници →
// централен барабан с шатра и луковица + четири ъглови луковици; камбанария над притвора.
// Височините са от снимката web/data/photos/2758.jpg (изглед към ъгъла, при 2× увеличение):
// мащаб по човека пред вратата (90 px ≈ 1,75 м) и по вратата, хоризонт ≈ 1290 px. Точност ≈ ±10 %.
// Детайлите са четени при 3–4× увеличение: високи луковици с ромбова мрежа, кръстове с полумесец,
// златни корнизи с ажурни ресни, аркатурни фризове с майолика, два реда кокошници около барабана
// (долният със зелени фронтончета), конзолен корниз и висящи арки по барабана, наличници.
import { metresFrom } from '../frame.js';
import { building, lathe, outline, spread, window } from './kit.js';
import { around, arcBand, archPoints, cross, place, ring } from './nevsky-domes.js';

const AXIS = 62.5;
const ANCHOR = [23.3289276, 42.695672]; // началото на контура в атласа (plan.mjs t:2758)
export const view = { bearing: 230, pitch: 58, maxZoom: 19.2 };

const palette = {
  wall: '#ebe5d3', ivory: '#f5f1e6', trim: '#f2ecdc', socle: '#8d8a83',
  gold: { color: '#e6c25e', metalness: 0.45, roughness: 0.32 },
  tile: { color: '#2e6b47', roughness: 0.42 },        // зелената майолика на шатрата
  tileDark: { color: '#1f4c33', roughness: 0.5 },
  frieze: { color: '#3d7c84', roughness: 0.45 },       // сини и тюркоазени плочки по фризовете
  roof: { color: '#476f57', roughness: 0.6 },
  glass: { color: '#2c3438', roughness: 0.3 },
  shade: '#3b3934', door: '#4b3627',
};

// Центърът на средокръстието и височините (метри над терена).
const CX = 2.0, CY = 1.45;
const EAVE = 8.5;          // корнизът на долното тяло (снимка: ≈ 955 px)
const MIDDLE = 10.8;       // средното ниво с фриз от плочки (≈ 870 px)
const CUBE = 14.8;         // горният куб (≈ 730 px)
const CUBE_HALF = 4.5;     // половин страна на куба, прибл.: отстъпва ≈ 1 м от средното ниво;
                           // средното ниво е цялото средокръстие (10,4 × 10,9 м)
const DRUM = [17.5, 21.75];  // централният барабан
const DRUM_R = 1.85;         // корнизът му е ≈ 1,9 пъти колкото ъгловата луковица (снимка, 3×)
const TENT = [22.4, 26.9];   // шатрата
const SPIRE = [26.9, 28.6];  // малкият барабан под луковицата
const CROSS_TOP = 33.1;

// Луковица: профил [r, z] за радиус 1. По снимката тялото е почти колкото широчината си
// (≈ 0,95 от диаметъра) и завършва с остър връх, който минава в тънък шпил.
const ONION = [[0.62, 0], [0.78, 0.08], [0.93, 0.24], [1, 0.45], [0.97, 0.66], [0.86, 0.88],
  [0.68, 1.1], [0.47, 1.32], [0.28, 1.52], [0.14, 1.7], [0.08, 1.84], [0.06, 2.05], [0, 2.08]];
const ONION_TOP = 2.05;
const onionGeometry = lathe(ONION, 28);
const knobGeometry = lathe([[0, 0], [0.6, 0.15], [1, 0.5], [0.6, 0.85], [0, 1]], 12);

/** Ромбовата мрежа по позлатата: две семейства винтови линии през профила. */
function lattice(P, x, y, z, r, n = 12) {
  const last = 9;                                   // до мястото, където луковицата става шпил
  for (const dir of [1, -1]) {
    for (let i = 0; i < n; i++) {
      for (let k = 1; k <= last; k++) {
        const pt = (j) => {
          const a = (i + dir * j / 2) * 2 * Math.PI / n, [rr, hh] = ONION[j];
          return [x + Math.cos(a) * (rr * r + 0.025), y + Math.sin(a) * (rr * r + 0.025), z + hh * r];
        };
        P.rod('gold', pt(k - 1), pt(k), 0.022);
      }
    }
  }
}

/** Луковица с пояс, мрежа, кълбо и кръст: (x, y) център, z основа, r радиус. */
function onion(P, x, y, z, r, crossSize, crescent = false) {
  ring(P, 'gold', x, y, z - 0.22, [[r * 0.64, 0], [r * 0.72, 0.04], [r * 0.72, 0.22], [r * 0.64, 0.26]]);
  place(P, 'gold', onionGeometry, x, y, z, 0, [r, r, r]);
  lattice(P, x, y, z, r);
  const top = z + ONION_TOP * r;
  place(P, 'gold', knobGeometry, x, y, top - 0.35 * r, 0, [0.13 * r, 0.13 * r, 0.26 * r]);
  cross(P, 'gold', x, y, top, crossSize, [1, 0]);
  // Полумесецът в основата на кръста (вижда се на ъгловите куполи).
  if (crescent) {
    const R = 0.42 * crossSize, zc = top + 0.62 * crossSize;
    for (let i = 0; i < 8; i++) {
      const a0 = Math.PI * (1.12 + 0.76 * i / 8), a1 = Math.PI * (1.12 + 0.76 * (i + 1) / 8);
      P.rod('gold', [x + R * Math.cos(a0), y, zc + R * Math.sin(a0)], [x + R * Math.cos(a1), y, zc + R * Math.sin(a1)], 0.04 * crossSize);
    }
  }
}

/** Златен корниз с ажурна ресна: издаден пояс и по-долу ред полукръгли зъбци. */
function eave(f, z, out = 0.5, h = 0.34, drop = 0.18) {
  const L = f.length, n = Math.max(2, Math.round((L + 2 * out) / 0.42)), w = (L + 2 * out) / n, r = w / 2;
  f.box('gold', L / 2, out / 2, z - h, L + 2 * out, out, h);
  // Скосената обшивка над пояса.
  f.panel('gold', [[-out, z], [L + out, z], [L + out * 0.4, z + 0.22], [out * 0.4 - out, z + 0.22]], out - 0.06, 0.06);
  const pts = [[-out, z - h]];
  for (let i = 0; i < n; i++) {
    const u = -out + w * (i + 0.5);
    for (let k = 0; k <= 6; k++) {
      const a = Math.PI + Math.PI * k / 6;
      pts.push([u + r * Math.cos(a), z - h - drop + 0.03 + (drop - 0.03) * (1 + Math.sin(a))]);
    }
  }
  pts.push([L + out, z - h]);
  f.panel('gold', pts, out - 0.04, 0.04);
}

/** Аркатурен фриз: майоликово поле, обрамчено от ред малки арки на колонки. */
function arcature(f, z, h, step = 0.62) {
  const L = f.length, n = Math.max(1, Math.round(L / step)), w = L / n;
  f.box('frieze', L / 2, 0.04, z, L, 0.08, h);
  const holes = Array.from({ length: n }, (_, i) => archPoints(w * (i + 0.5), z + 0.08, w - 0.16, h - 0.2));
  f.panel('ivory', [[0, z], [L, z], [L, z + h], [0, z + h]], 0.06, 0.08, 0, holes);
}

// Наличник: прозорец в рамка с „уши“, престилка под перваза и надпрозоречна арка.
function framedWindow(f, u, z, w, h) {
  window(f, u, z, w, h, { top: 'arch', frame: 'trim', sill: false });
  f.box('trim', u, 0.12, z - 0.62, w + 0.7, 0.24, 0.55);          // престилката под перваза
  f.box('trim', u, 0.2, z - 0.12, w + 0.8, 0.4, 0.14);
  for (const s of [-1, 1]) f.box('trim', u + s * (w / 2 + 0.3), 0.1, z, 0.14, 0.2, h - w / 2);
  arcBand(f, 'trim', u, z + h - w / 2, w / 2 + 0.17, w / 2 + 0.34, 0, 0.16, 0, Math.PI, 10);
  f.box('gold', u, 0.3, z + h + 0.18, 0.18, 0.12, 0.3);              // ключът на арката
}

// Двойка малки арковидни прозорчета под корниза (над наличниците на скосените стени).
function twinLights(f, u, z) {
  f.box('trim', u, 0.08, z - 0.1, 1.5, 0.16, 0.12);
  for (const s of [-1, 1]) {
    f.archFrame('trim', u + s * 0.36, z, 0.44, 0.72, 0.1, 0, 0.14);
    f.arch('glass', u + s * 0.36, z, 0.44, 0.72, 0, 0.05);
  }
}

// Долното тяло по кадастралния контур: цокъл, бели стени, наличници, пояси, златен корниз.
function body(P, ring0) {
  P.prism('wall', [ring0], 0, EAVE);
  P.prism('roof', [ring0], EAVE, 0.35);
  for (const f of outline(P, ring0, 0.6)) {
    f.box('socle', f.length / 2, 0.06, 0, f.length, 0.12, 1.15);
    f.box('trim', f.length / 2, 0.08, 2.05, f.length, 0.16, 0.08);   // тънкият пояс ≈ 2 м
    f.box('trim', f.length / 2, 0.1, 6.15, f.length, 0.2, 0.2);      // междуетажният пояс
    f.box('trim', f.length / 2, 0.12, EAVE - 0.95, f.length, 0.24, 0.3);
    eave(f, EAVE, 0.45, 0.34, 0.18);
    if (isEntrance(f)) {
      entrance(f);
    } else if (isDoorFace(f)) {
      f.box('trim', f.length / 2, 0.06, 3.8, 0.5, 0.12, 2.3);          // тесният прозорец над вратата
      f.box('glass', f.length / 2, 0.13, 3.9, 0.3, 0.02, 2.1);
    } else if (isFront(f)) {
      framedWindow(f, f.length / 2, 3.1, 1.1, 3.5);                     // големият прозорец на челото
    } else if (f.length > 2.0) {
      // Наличник; на по-дългите стени — по два, а над единичните — две прозорчета.
      const n = f.length > 6 ? 2 : 1;
      for (const u of spread(f.length / (n + 1), f.length * n / (n + 1), n)) {
        framedWindow(f, u, 3.6, 0.62, 2.3);
        if (n === 1) twinLights(f, u, 6.55);
        f.box('socle', u, 0.1, 0.2, 1.1, 0.2, 0.7);                   // прозорецът на сутерена
        f.box('shade', u, 0.21, 0.3, 0.86, 0.02, 0.5);
      }
    }
  }
}

// Средното ниво: цялото средокръстие (ъглите му са ъгли на кадастралния контур), с аркатурен
// фриз и ресна; кубът над него отстъпва с 0,7–1 м (на снимката).
function middle(P) {
  const ringM = [[-3.2, -4.0], [7.2, -4.0], [7.2, 6.9], [-3.2, 6.9], [-3.2, -4.0]];
  P.prism('wall', [ringM], EAVE, MIDDLE - EAVE);
  P.prism('roof', [ringM], MIDDLE, 0.3);
  for (const f of outline(P, ringM)) {
    arcature(f, MIDDLE - 1.2, 0.75);
    eave(f, MIDDLE, 0.5, 0.36, 0.2);
  }
}

/** Ред кокошници: бели полукръгли щитове с майоликово поле, зелени плочки помежду им. */
function kokoshniks(f, z, n, w, o = 0) {
  for (const u of spread(w / 2 + 0.05, f.length - w / 2 - 0.05, n)) {
    f.arch('ivory', u, z, w, w / 2 + 0.3, o - 0.05, 0.4);
    f.arch('frieze', u, z + 0.3, w - 0.5, (w - 0.5) / 2 + 0.05, o + 0.35, 0.05);
    arcBand(f, 'trim', u, z + 0.3, w / 2 - 0.18, w / 2 - 0.02, o + 0.35, 0.08, 0, Math.PI, 12);
  }
  for (const u of spread(0, f.length, n + 1)) f.box('tile', u, o + 0.12, z, 0.4, 0.3, 0.75);
}

// Горният куб: висок майоликов фриз в аркатура, златен корниз с ресна, ред кокошници, ниска шапка.
function cube(P) {
  const h = CUBE_HALF;
  const ringC = [[CX - h, CY - h], [CX + h, CY - h], [CX + h, CY + h], [CX - h, CY + h], [CX - h, CY - h]];
  P.prism('wall', [ringC], EAVE, CUBE - EAVE);
  for (const f of outline(P, ringC)) {
    arcature(f, CUBE - 1.45, 0.9, 0.55);
    f.box('trim', f.length / 2, 0.1, CUBE - 1.7, f.length, 0.2, 0.22);
    eave(f, CUBE, 0.55, 0.38, 0.22);
    kokoshniks(f, CUBE + 0.2, 5, 1.72);
  }
  P.prism('roof', [ringC], CUBE, 0.5);
  P.hip('roof', CX, CY, CUBE + 0.5, 2 * h, 2 * h, 1.0, 2 * DRUM_R + 1.2, 2 * DRUM_R + 1.2);
}

// Централният барабан: осмостенен цокъл с кокошници и зелени фронтончета, барабан с наличници,
// висящи арки и корниз на конзоли, втори ред кокошници, шатрата, малкият барабан и луковицата.
function tent(P) {
  const [d0, d1] = DRUM, [t0, t1] = TENT;
  const R8 = DRUM_R + 0.55, side = 2 * R8 * Math.tan(Math.PI / 8);
  // Цокълът под барабана (на снимката: кокошниците с тюркоазени полета и зелените триъгълници).
  ring(P, 'wall', CX, CY, CUBE + 1.0, [[R8, 0], [R8, d0 - CUBE - 1.0], [DRUM_R, d0 - CUBE - 0.9]]);
  for (let i = 0; i < 8; i++) {
    const f = around(P, CX, CY, R8 - 0.05, (i + 0.5) * Math.PI / 4, side);
    f.arch('ivory', f.mid, d0 - 1.55, side - 0.2, (side - 0.2) / 2 + 0.25, 0, 0.25);
    f.arch('frieze', f.mid, d0 - 1.35, side - 0.75, (side - 0.75) / 2 + 0.05, 0.22, 0.05);
    f.gable('tile', f.mid, d0 - 0.6, side * 0.85, 1.0, -0.15, 0.3);
  }
  ring(P, 'wall', CX, CY, d0, [[DRUM_R, 0], [DRUM_R, d1 - d0]]);
  for (let i = 0; i < 8; i++) {
    const f = around(P, CX, CY, DRUM_R, i * Math.PI / 4 + Math.PI / 8, 0.9);
    if (i % 2 === 0) window(f, f.mid, d0 + 0.55, 0.42, 1.5, { frame: 'trim', top: 'cornice' });
    else f.box('trim', f.mid, 0.04, d0 + 0.5, 0.62, 0.08, 1.7);      // глухи ниши между прозорците
  }
  // Висящите арки („зъбчатият“ фриз) и корнизът на конзоли.
  for (let i = 0; i < 20; i++) {
    const f = around(P, CX, CY, DRUM_R, (i + 0.5) * Math.PI / 10, 0.6);
    f.panel('ivory', [[f.mid - 0.27, d1 - 1.2], [f.mid + 0.27, d1 - 1.2], [f.mid + 0.27, d1 - 0.95], [f.mid, d1 - 0.75], [f.mid - 0.27, d1 - 0.95]], 0, 0.07);
    f.box('ivory', f.mid, 0.16, d1 - 0.62, 0.14, 0.32, 0.2);           // конзола
  }
  ring(P, 'ivory', CX, CY, d1 - 0.42, [[DRUM_R, 0], [DRUM_R + 0.25, 0.08], [DRUM_R + 0.42, 0.3], [DRUM_R + 0.45, 0.45], [DRUM_R, 0.5]]);
  // Кокошници в основата на шатрата.
  for (let i = 0; i < 10; i++) {
    const f = around(P, CX, CY, DRUM_R + 0.3, (i + 0.5) * Math.PI / 5, 1.05);
    f.arch('ivory', f.mid, d1 + 0.05, 0.95, 0.75, -0.1, 0.25);
    f.arch('frieze', f.mid, d1 + 0.22, 0.58, 0.45, 0.12, 0.04);
    f.gable('tile', f.mid, d1 + 0.5, 0.55, 0.5, -0.12, 0.2);
  }
  // Шатрата: зелен конус с люспи (пояси) и вертикални ребра.
  const r0 = DRUM_R + 0.3, r1 = 0.72, rAt = (z) => r0 + (r1 - r0) * (z - t0) / (t1 - t0);
  ring(P, 'tile', CX, CY, t0, [[r0 + 0.05, 0], [r0, 0.15], [r1, t1 - t0], [0.01, t1 - t0]]);
  for (let z = t0 + 0.35; z < t1 - 0.1; z += 0.32) {
    ring(P, 'tileDark', CX, CY, z, [[rAt(z) + 0.03, 0], [rAt(z + 0.06) + 0.03, 0.06], [rAt(z + 0.06) - 0.02, 0.06]]);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
    P.rod('tileDark', [CX + c * (r0 + 0.04), CY + s * (r0 + 0.04), t0 + 0.15], [CX + c * (r1 + 0.04), CY + s * (r1 + 0.04), t1], 0.035);
  }
  // Малкият барабан под луковицата: с пояс и тесни ниши.
  const [s0, s1] = SPIRE;
  ring(P, 'ivory', CX, CY, s0, [[0.95, 0], [0.95, 0.2], [0.85, 0.3], [0.85, s1 - s0 - 0.3], [0.98, s1 - s0 - 0.15], [0.98, s1 - s0], [0.6, s1 - s0]]);
  for (let i = 0; i < 6; i++) {
    const f = around(P, CX, CY, 0.85, i * Math.PI / 3, 0.4);
    f.box('trim', f.mid, 0.03, s0 + 0.45, 0.22, 0.06, s1 - s0 - 0.9);
  }
  const r = 1.22, crossSize = (CROSS_TOP - s1 - ONION_TOP * r) / 2.2;
  onion(P, CX, CY, s1, r, crossSize);
}

// Четирите ъглови луковици: барабани с глухи наличници и позлатен пояс, близо до ъглите на куба.
function cornerDomes(P) {
  const d = CUBE_HALF - 1.35;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = CX + sx * d, y = CY + sy * d;
    ring(P, 'ivory', x, y, CUBE + 0.4, [[1.2, 0], [1.2, 0.8], [0.92, 1.0]]);
    ring(P, 'wall', x, y, CUBE + 1.0, [[0.92, 0], [0.92, 2.1]]);
    for (let i = 0; i < 6; i++) {
      const f = around(P, x, y, 0.92, i * Math.PI / 3 + Math.PI / 6, 0.6);
      f.box('trim', f.mid, 0.02, CUBE + 1.35, 0.46, 0.06, 1.3);      // глуха ниша в рамка
      f.box('wall', f.mid, 0.06, CUBE + 1.47, 0.26, 0.02, 1.06);
      f.box('trim', f.mid, 0.06, CUBE + 2.65, 0.5, 0.12, 0.1);
    }
    ring(P, 'ivory', x, y, CUBE + 3.1, [[0.92, 0], [1.06, 0.1], [1.1, 0.28], [0.88, 0.32]]);
    onion(P, x, y, CUBE + 3.65, 1.2, 0.85, true);   // пояс ≈ 18,4 м, кръст ≈ 23 м
  }
}

// Камбанарията над притвора: стени с по две арковидни отвора на страна, дълбоки тъмни отвори,
// рамки на арките, корниз с ресна, зелена шатра и малка луковица (прибл.).
function belfry(P) {
  const x0 = -10.5, x1 = -7.0, y0 = -0.2, y1 = 3.3, z0 = EAVE, top = EAVE + 3.4;
  const ringB = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  P.prism('wall', [ringB], z0, 0.7);
  // Тъмното ядро зад отворите: отворите четат като дълбоки, а не като плочи по фасадата.
  P.box('shade', (x0 + x1) / 2, (y0 + y1) / 2, z0 + 0.7, x1 - x0 - 0.9, y1 - y0 - 0.9, top - z0 - 1.0);
  for (const f of outline(P, ringB)) {
    const L = f.length, us = spread(L * 0.29, L * 0.71, 2), w = 0.95, h = 2.0, zs = z0 + 0.75;
    f.panel('wall', [[0, z0 + 0.7], [L, z0 + 0.7], [L, top], [0, top]], -0.35, 0.35, 0,
      us.map((u) => archPoints(u, zs, w, h)));
    for (const u of us) {
      f.archFrame('trim', u, zs, w, h, 0.14, 0, 0.1);
      f.box('trim', u, 0.12, zs - 0.12, w + 0.3, 0.24, 0.12);         // перваз
    }
    f.box('trim', L / 2, 0.08, z0 + 0.55, L, 0.16, 0.16);
    eave(f, top, 0.35, 0.3, 0.15);
  }
  P.hip('tile', (x0 + x1) / 2, (y0 + y1) / 2, top, x1 - x0 + 0.5, y1 - y0 + 0.5, 3.4, 0.7, 0.7);
  ring(P, 'ivory', (x0 + x1) / 2, (y0 + y1) / 2, top + 3.2, [[0.45, 0], [0.45, 0.6], [0.3, 0.7]]);
  onion(P, (x0 + x1) / 2, (y0 + y1) / 2, top + 3.8, 0.55, 0.55);
}

// Преддверието пред главния вход (кадастърът: x −15,2…−11): бял каменен портал с голяма арка
// и две висящи арки с „гирька“, странични арки на ниски колони, стръмен двускатен покрив
// със зелени плочки и фронтон с мозайка и медальон в златна рамка (снимката на входа).
const PORCH = { x0: -15.2, x1: -11.0, y0: -1.1, y1: 4.2, z: 0.45, cap: 5.1, ridge: 4.6 };

function porch(P) {
  const { x0, x1, y0, y1, z, cap, ridge } = PORCH;
  const yc = (y0 + y1) / 2, W = y1 - y0, D = x1 - x0;
  P.box('socle', (x0 + x1) / 2, yc, 0, D + 0.3, W + 0.3, z);                   // площадката
  for (let i = 1; i <= 3; i++) P.box('socle', x0 - 0.3 * i + 0.15, yc, 0, 0.3, 2.6, z - 0.15 * i);
  // Челото: голяма арка; в горната ѝ част — две висящи арки с гирька по средата.
  const front = P.wall([x0, y1], [x0, y0]), mid = W / 2, span = 3.3, spring = z + 2.75;
  front.panel('ivory', [[0, z], [W, z], [W, cap], [0, cap]], -0.45, 0.45, 0, [archPoints(mid, z, span, spring - z + span / 2, 16)]);
  front.archFrame('trim', mid, z, span, spring - z + span / 2, 0.16, 0, 0.12);
  const small = (span - 0.3) / 2, hang = [[mid - span / 2, spring]];
  for (const s of [-1, 1]) {
    const c = mid + s * (small / 2 + 0.15);
    for (let k = 0; k <= 8; k++) {
      const t = Math.PI - Math.PI * k / 8;
      hang.push([c + (small / 2) * Math.cos(t), spring - 0.5 + (small / 2) * Math.sin(t)]);
    }
  }
  hang.push([mid + span / 2, spring], [mid + span / 2, spring + span / 2], [mid - span / 2, spring + span / 2]);
  front.panel('ivory', hang, -0.3, 0.25);
  front.box('ivory', mid, -0.18, spring - 0.95, 0.26, 0.26, 0.5);             // гирьката
  front.sphere('gold', mid, -0.18, spring - 1.05, 0.1);
  for (const u of [0.4, W - 0.4]) {                                           // ъгловите стълбове
    front.box('ivory', u, 0.08, z, 0.95, 0.16, cap - z - 0.3);
    front.box('trim', u, 0.16, z + 2.35, 1.1, 0.32, 0.35);                     // капител
    front.box('trim', u, 0.14, z, 1.1, 0.28, 0.4);                             // база
  }
  // Страничните стени: по две арки на ниска колона.
  for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y1], [x0, y1]]]) {
    const f = P.wall(a, b), L = f.length, us = [L * 0.27, L * 0.68], aw = 1.35, ah = 2.6;
    f.panel('ivory', [[0, z], [L, z], [L, cap], [0, cap]], -0.4, 0.4, 0, us.map((u) => archPoints(u, z + 0.7, aw, ah)));
    for (const u of us) f.archFrame('trim', u, z + 0.7, aw, ah, 0.12, 0, 0.1);
    const uc = (us[0] + us[1]) / 2;
    f.column('ivory', uc, -0.2, z + 0.7, 0.2, ah - aw / 2 - 0.15, 'plain');
    f.box('trim', uc, -0.2, z + ah - aw / 2 + 0.55, 0.55, 0.5, 0.3);
    f.box('ivory', L / 2, -0.2, z, L, 0.4, 0.7);                                // парапетът
    f.box('trim', L / 2, 0.05, cap - 0.55, L, 0.1, 0.12);
    eave(f, cap, 0.4, 0.3, 0.15);
  }
  // Стръмният двускатен покрив (било по оста) със зелени плочки на редове.
  const d = W + 0.9, len = D + 0.5, xr = (x0 + x1) / 2 - 0.25;
  P.gableRoof('tile', xr, yc, cap, len, d, ridge);
  for (let t = 0.14; t < 0.95; t += 0.14) {
    for (const s of [-1, 1]) {
      const yy = yc + s * ((d / 2) * (1 - t) + 0.02), zz = cap + ridge * t + 0.02;
      P.rod('tileDark', [xr - len / 2, yy, zz], [xr + len / 2, yy, zz], 0.025);
    }
  }
  P.rod('gold', [xr - len / 2, yc, cap + ridge + 0.02], [xr + len / 2, yc, cap + ridge + 0.02], 0.07);
  // Фронтонът: бяла рамка, мозаечно поле и медальон; златни дъски по скатовете.
  // Фронтонът е пред челото на покрива и малко по-тесен: остава зелен кант по скатовете.
  const xf = xr - len / 2 - 0.02, g = P.wall([xf, yc + d / 2 - 0.25], [xf, yc - d / 2 + 0.25]), G = g.length, gm = G / 2;
  const gh = ridge * G / d;
  g.gable('ivory', gm, cap, G, gh, 0, 0.04);
  g.gable('frieze', gm, cap + 0.35, G - 1.6, gh - 1.0, 0.04, 0.03);
  const disc = (r, zc) => Array.from({ length: 24 }, (_, i) => [gm + r * Math.cos(i * Math.PI / 12), zc + r * Math.sin(i * Math.PI / 12)]);
  const mc = cap + 0.35 + (gh - 1.0) * 0.36;                                  // медальонът с иконата
  g.panel('gold', disc(0.68, mc), 0.07, 0.03);
  g.panel('door', disc(0.55, mc), 0.1, 0.02);
  g.panel('gold', [[0, cap], [gm, cap + gh], [G, cap], [G - 0.3, cap], [gm, cap + gh - 0.35], [0.3, cap]], 0.04, 0.06);
}

// Страничните издатини: чело ≈ 2,7 м и по две скосени стени от всяка страна. На снимката вратата
// е на скосената стена до челото откъм апсидата (+x); отсрещната издатина е по симетрия.
function isDoorFace(f) {
  const [mx, my] = f.point(f.length / 2, 0);
  return f.length > 2.2 && f.length < 2.9 && mx - CX > 1.5 && mx - CX < 3.2 && Math.abs(my - CY) > 5;
}

// Стената на притвора зад преддверието (x ≈ −11).
function isEntrance(f) {
  const [mx] = f.point(f.length / 2, 0);
  return mx < PORCH.x1 + 0.5;
}

// Главната врата: двукрила, в портал с полукръгла арка и мозаечен тимпан.
function entrance(f) {
  const u = f.length / 2;
  f.box('door', u, 0.06, PORCH.z, 1.5, 0.12, 2.6);
  f.archFrame('trim', u, PORCH.z, 1.5, 3.35, 0.22, 0, 0.18);
  f.arch('frieze', u, PORCH.z + 2.6, 1.5, 0.75, 0.04, 0.04);
  framedWindow(f, u, 6.0, 0.7, 1.7);
}

function isFront(f) {
  const [mx, my] = f.point(f.length / 2, 0);
  return f.length > 2.2 && Math.abs(mx - CX) < 1 && Math.abs(my - CY) > 7.5;
}

// Врата с рамка и козирка на конзоли със златна обшивка (на снимката).
function doors(P, ring0) {
  for (const f of outline(P, ring0, 2.0)) {
    if (!isDoorFace(f)) continue;
    const u = f.length / 2;
    f.box('door', u, 0.06, 0.35, 1.05, 0.12, 2.15);
    for (const s of [-1, 1]) f.box('trim', u + s * 0.64, 0.1, 0.35, 0.22, 0.2, 2.3);
    for (const s of [-1, 1]) f.box('shade', u + s * 0.72, 0.35, 2.3, 0.1, 0.5, 0.35);   // конзолите
    f.box('trim', u, 0.4, 2.65, 1.8, 0.8, 0.1);
    f.panel('gold', [[u - 0.95, 2.75], [u + 0.95, 2.75], [u + 0.5, 3.1], [u - 0.5, 3.1]], 0.05, 0.75);
    f.box('gold', u, 0.82, 2.55, 1.9, 0.04, 0.2);
  }
}

function draw(P, cadastre) {
  const ring0 = cadastre?.[0] ?? [[-15.2, -1.1], [-6.7, -0.8], [-6.8, -3.9], [-3.3, -4], [0.7, -7.4],
    [3.4, -7.4], [7.3, -3.7], [10.8, -3.5], [10.8, -1.1], [12.7, -1.1], [12.7, 4.1], [10.8, 4.1],
    [10.8, 6.5], [7.3, 6.6], [3.5, 10.3], [0.8, 10.3], [-3.2, 6.9], [-6.7, 6.9], [-6.7, 3.8], [-15.2, 4.2], [-15.2, -1.1]];
  // Тялото е без преддверието: то е открито и по-ниско (вж. porch).
  const main = ring0.filter(([x]) => x > PORCH.x1 - 0.8);
  if (main[0][0] !== main.at(-1)[0] || main[0][1] !== main.at(-1)[1]) main.push(main[0]);
  body(P, main);
  doors(P, main);
  porch(P);
  middle(P);
  cube(P);
  tent(P);
  cornerDomes(P);
  belfry(P);
}

const assemble = building(AXIS, palette, draw);

/**
 * Моделът е начертан спрямо началото в атласа (ANCHOR). Слоят с храмовете го строи от центроида
 * в hramove.json (temple.js), затова тялото се измества с разликата между двете начала.
 */
export function build(footprint = { at: ANCHOR }, project = metresFrom(footprint.at)) {
  const model = assemble({ at: ANCHOR, rings: footprint.rings ?? null });
  const [ox, oy] = project(footprint.at), [ax, ay] = project(ANCHOR);
  model.children[0].position.set(ax - ox, ay - oy, 0);
  model.userData.height = CROSS_TOP;
  return model;
}
