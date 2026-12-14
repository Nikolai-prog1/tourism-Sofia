// Руската църква „Св. Николай Чудотворец“ (арх. М. Преображенски, 1907–1914), бул. „Цар Освободител“ 3.
// Ос 62,5° от изток (plan.mjs t:2758=62.5): +x по дългата страна, към късата издатина (апсидата);
// в другия край е тесният притвор (x −15,2…−6,7). Средокръстието е при (2,0; 1,45).
// Обемите отдолу нагоре: долно тяло по кадастъра → средно ниво → горен куб с кокошници →
// централен барабан с шатра и луковица + четири ъглови луковици; камбанария над притвора.
// Височините са от снимката web/data/photos/2758.jpg (изглед към ъгъла, при 2× увеличение):
// мащаб по човека пред вратата (90 px ≈ 1,75 м) и по вратата, хоризонт ≈ 1290 px. Точност ≈ ±10 %.
import { building, lathe, outline, spread, window } from './kit.js';
import { around, arcBand, cross, place, ring } from './nevsky-domes.js';

const AXIS = 62.5;
export const view = { bearing: 230, pitch: 58, maxZoom: 19.2 };

const palette = {
  wall: '#ebe5d3', ivory: '#f5f1e6', trim: '#f2ecdc', socle: '#8d8a83',
  gold: { color: '#dcb456', metalness: 0.6, roughness: 0.3 },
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
const CUBE_HALF = 4.2;     // половин страна на куба, прибл. (диагоналът се вижда ≈ 12 м);
                           // страните му са наравно с рамената на средното ниво (снимката)
const KOKOSHNIK = 1.1;     // редът кокошници над куба (≈ 690 px)
const DRUM = [17.5, 21.75];  // централният барабан
const DRUM_R = 1.5;          // диаметър ≈ 118 px при 40 px/м
const TENT = [22.4, 26.9];   // шатрата
const SPIRE = [26.9, 28.6];  // малкият барабан под луковицата
const CROSS_TOP = 33.1;

// Луковица: профил [r, z] за радиус 1; последните точки са шпилът под кръста.
const ONION = [[0.55, 0], [0.72, 0.07], [0.92, 0.24], [1, 0.42], [0.96, 0.58], [0.8, 0.74],
  [0.56, 0.88], [0.3, 0.98], [0.14, 1.06], [0.09, 1.2], [0.07, 1.42], [0, 1.45]];
const onionGeometry = lathe(ONION, 24);

/** Луковица с пояс и кръст: (x, y) център, z основа, r радиус. */
function onion(P, x, y, z, r, crossSize) {
  ring(P, 'gold', x, y, z - 0.18, [[r * 0.6, 0], [r * 0.66, 0], [r * 0.66, 0.2], [r * 0.6, 0.2]]);
  place(P, 'gold', onionGeometry, x, y, z, 0, [r, r, r]);
  // Ромбовата мрежа по позлатата: меридиани.
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
    for (let k = 1; k < 8; k++) {
      const [r0, h0] = ONION[k - 1], [r1, h1] = ONION[k];
      P.rod('gold', [x + c * (r0 * r + 0.02), y + s * (r0 * r + 0.02), z + h0 * r],
        [x + c * (r1 * r + 0.02), y + s * (r1 * r + 0.02), z + h1 * r], 0.025);
    }
  }
  cross(P, 'gold', x, y, z + 1.42 * r, crossSize, [1, 0]);
}

/** Ред кокошници по стената f: полукръгли щитове с тюркоазено поле и златна обшивка. */
function kokoshniks(f, z, n, w) {
  for (const u of spread(w / 2 + 0.1, f.length - w / 2 - 0.1, n)) {
    f.arch('ivory', u, z, w, w / 2 + 0.25, -0.05, 0.35);
    f.arch('frieze', u, z + 0.35, w - 0.55, (w - 0.55) / 2 + 0.05, 0.3, 0.06);
    arcBand(f, 'gold', u, z + 0.25, w / 2 - 0.04, w / 2 + 0.1, -0.05, 0.42, 0, Math.PI, 12);
  }
  // Зелените плочки между щитовете.
  for (const u of spread(0.1, f.length - 0.1, n + 1)) f.box('tile', u, 0.1, z, 0.35, 0.3, 0.6);
}

// Долното тяло по кадастралния контур: цокъл, бели стени, прозорци, златен корниз, плосък покрив.
function body(P, ring0) {
  P.prism('wall', [ring0], 0, EAVE);
  P.prism('roof', [ring0], EAVE, 0.35);
  for (const f of outline(P, ring0, 0.6)) {
    f.box('socle', f.length / 2, 0.06, 0, f.length, 0.12, 1.05);
    f.box('trim', f.length / 2, 0.1, 5.6, f.length, 0.2, 0.18);
    f.box('gold', f.length / 2, 0.22, EAVE - 0.35, f.length, 0.44, 0.35);
    f.box('trim', f.length / 2, 0.12, EAVE - 0.7, f.length, 0.24, 0.3);
    if (f.length > 2.4) {
      // Тесен прозорец с арка и рамка; на по-дългите стени — по два.
      const n = f.length > 6 ? 2 : 1;
      for (const u of spread(f.length / (n + 1), f.length * n / (n + 1), n)) {
        window(f, u, 2.2, 0.7, 2.6, { top: 'arch', frame: 'trim' });
        f.box('socle', u, 0.1, 0.25, 1.0, 0.2, 0.55);   // прозорче на сутерена в цокъла
        f.box('shade', u, 0.21, 0.35, 0.8, 0.02, 0.35);
      }
    }
  }
}

// Средното ниво: рамената на кръста по оста x (по 1,1 м пред куба), с фриз от плочки.
function middle(P) {
  const ringM = [[-3.3, CY - CUBE_HALF], [7.3, CY - CUBE_HALF], [7.3, CY + CUBE_HALF], [-3.3, CY + CUBE_HALF], [-3.3, CY - CUBE_HALF]];
  P.prism('wall', [ringM], EAVE, MIDDLE - EAVE);
  P.prism('roof', [ringM], MIDDLE, 0.3);
  for (const f of outline(P, ringM)) {
    f.box('frieze', f.length / 2, 0.05, MIDDLE - 0.95, f.length, 0.1, 0.45);
    f.box('gold', f.length / 2, 0.25, MIDDLE - 0.4, f.length + 0.4, 0.5, 0.4);
  }
}

// Горният куб с фриз, златен корниз и ред кокошници; ниска зелена шапка.
function cube(P) {
  const h = CUBE_HALF;
  const ringC = [[CX - h, CY - h], [CX + h, CY - h], [CX + h, CY + h], [CX - h, CY + h], [CX - h, CY - h]];
  P.prism('wall', [ringC], EAVE, CUBE - EAVE);
  for (const f of outline(P, ringC)) {
    f.box('frieze', f.length / 2, 0.05, CUBE - 0.95, f.length, 0.1, 0.5);
    f.box('gold', f.length / 2, 0.3, CUBE - 0.42, f.length + 0.6, 0.6, 0.42);
    kokoshniks(f, CUBE, 5, 1.5);
  }
  P.prism('roof', [ringC], CUBE, 0.5);
  P.hip('roof', CX, CY, CUBE + 0.5, 2 * h, 2 * h, 1.0, 2 * DRUM_R + 0.6, 2 * DRUM_R + 0.6);
}

// Централният барабан, шатрата, малкият барабан и луковицата.
function tent(P) {
  const [d0, d1] = DRUM, [t0, t1] = TENT;
  // Ред кокошници в основата на барабана.
  ring(P, 'ivory', CX, CY, CUBE + 1.2, [[DRUM_R + 0.45, 0], [DRUM_R + 0.45, d0 - CUBE - 1.2], [DRUM_R, d0 - CUBE - 1.0]]);
  ring(P, 'wall', CX, CY, d0, [[DRUM_R, 0], [DRUM_R, d1 - d0]]);
  for (let i = 0; i < 4; i++) {
    const f = around(P, CX, CY, DRUM_R, i * Math.PI / 2, 1.0);
    window(f, f.mid, d0 + 0.6, 0.45, 1.45, { frame: 'trim', top: 'cornice' });
  }
  // Пояс с ромбове (зъбчатият фриз) и корнизът над барабана.
  for (let i = 0; i < 16; i++) {
    const f = around(P, CX, CY, DRUM_R, (i + 0.5) * Math.PI / 8, 0.55);
    f.panel('ivory', [[f.mid - 0.25, d1 - 1.1], [f.mid + 0.25, d1 - 1.1], [f.mid, d1 - 0.75]], 0, 0.06);
  }
  ring(P, 'ivory', CX, CY, d1 - 0.5, [[DRUM_R, 0], [DRUM_R + 0.2, 0.15], [DRUM_R + 0.35, 0.4], [DRUM_R + 0.4, 0.55], [DRUM_R, 0.6]]);
  // Кокошници в основата на шатрата.
  for (let i = 0; i < 10; i++) {
    const f = around(P, CX, CY, DRUM_R + 0.3, (i + 0.5) * Math.PI / 5, 1.0);
    f.arch('ivory', f.mid, d1 + 0.05, 0.9, 0.7, -0.1, 0.25);
    f.arch('frieze', f.mid, d1 + 0.2, 0.55, 0.45, 0.12, 0.04);
    arcBand(f, 'tile', f.mid, d1 + 0.5, 0.45, 0.55, -0.1, 0.32, 0, Math.PI, 8);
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
  // Малкият барабан под луковицата.
  const [s0, s1] = SPIRE;
  ring(P, 'ivory', CX, CY, s0, [[0.95, 0], [0.95, 0.2], [0.85, 0.3], [0.85, s1 - s0 - 0.3], [0.98, s1 - s0 - 0.15], [0.98, s1 - s0], [0.6, s1 - s0]]);
  const r = 1.08, crossSize = (CROSS_TOP - s1 - 1.45 * r) / 2.2;
  onion(P, CX, CY, s1, r, crossSize);
}

// Четирите ъглови луковици на ниски барабани с кокошници в основата.
function cornerDomes(P) {
  const d = CUBE_HALF - 1.5;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = CX + sx * d, y = CY + sy * d;
    ring(P, 'ivory', x, y, CUBE + 0.4, [[1.25, 0], [1.25, 0.9], [1.0, 1.1]]);
    ring(P, 'wall', x, y, CUBE + 1.1, [[0.95, 0], [0.95, 2.0]]);
    for (let i = 0; i < 4; i++) {
      const f = around(P, x, y, 0.95, i * Math.PI / 2 + Math.PI / 4, 0.7);
      f.box('shade', f.mid, -0.02, CUBE + 1.6, 0.32, 0.06, 1.0);
      f.box('trim', f.mid, 0.04, CUBE + 1.5, 0.5, 0.1, 0.1);
    }
    ring(P, 'ivory', x, y, CUBE + 3.0, [[0.95, 0], [1.08, 0.12], [1.12, 0.3], [0.9, 0.35]]);
    onion(P, x, y, CUBE + 3.35, 1.25, 0.95);   // пояс ≈ 18 м, кръст ≈ 23 м
  }
}

// Камбанарията над притвора: стълбове с арки, зелена шатра и малка луковица (прибл.).
function belfry(P) {
  const x0 = -12.4, x1 = -8.2, y0 = -0.9, y1 = 3.9, top = EAVE + 3.2;
  const ringB = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  P.prism('wall', [ringB], EAVE, 0.6);
  for (const f of outline(P, ringB)) {
    for (const u of spread(f.length / 4, f.length * 3 / 4, 2)) f.arch('shade', u, EAVE + 0.7, 1.1, 2.0, -0.02, 0.06);
  }
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) P.box('wall', x + (x < -10 ? 0.35 : -0.35), y + (y < 1 ? 0.35 : -0.35), EAVE, 0.7, 0.7, 3.2);
  for (const f of outline(P, ringB)) {
    f.box('wall', f.length / 2, -0.35, EAVE + 2.6, f.length, 0.7, 0.6);
    f.box('gold', f.length / 2, 0.15, top - 0.3, f.length + 0.3, 0.3, 0.3);
  }
  P.hip('tile', (x0 + x1) / 2, (y0 + y1) / 2, top, x1 - x0 + 0.5, y1 - y0 + 0.5, 3.6, 0.7, 0.7);
  ring(P, 'ivory', (x0 + x1) / 2, (y0 + y1) / 2, top + 3.4, [[0.45, 0], [0.45, 0.6], [0.3, 0.7]]);
  onion(P, (x0 + x1) / 2, (y0 + y1) / 2, top + 4.0, 0.55, 0.55);
}

// Вратите: малка врата под козирка в средата на всяка от двете странични издатини.
function doors(P, ring0) {
  for (const f of outline(P, ring0, 2.0)) {
    const [mx, my] = f.point(f.length / 2, 0);
    if (Math.abs(mx - CX) > 2 || Math.abs(my - CY) < 6) continue;
    f.box('door', f.length / 2, 0.06, 0.35, 1.05, 0.12, 2.15);
    f.box('trim', f.length / 2, 0.12, 2.5, 1.45, 0.24, 0.12);
    f.gable('gold', f.length / 2, 2.6, 1.7, 0.45, 0.05, 0.9);
  }
}

function draw(P, cadastre) {
  const ring0 = cadastre?.[0] ?? [[-15.2, -1.1], [-6.7, -0.8], [-6.8, -3.9], [-3.3, -4], [0.7, -7.4],
    [3.4, -7.4], [7.3, -3.7], [10.8, -3.5], [10.8, -1.1], [12.7, -1.1], [12.7, 4.1], [10.8, 4.1],
    [10.8, 6.5], [7.3, 6.6], [3.5, 10.3], [0.8, 10.3], [-3.2, 6.9], [-6.7, 6.9], [-6.7, 3.8], [-15.2, 4.2], [-15.2, -1.1]];
  body(P, ring0);
  doors(P, ring0);
  middle(P);
  cube(P);
  tent(P);
  cornerDomes(P);
  belfry(P);
}

export const build = building(AXIS, palette, draw);
