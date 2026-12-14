# Инструментариумът за модели (kit.js и помощниците)

Всички пътища са спрямо `web/js/`. Координатите: собствена ос на сградата, +x по дългата
страна, +y напреко (наляво, гледано по +x), +z нагоре, метри от `footprint.at`.
Ъглите в плана са от +x обратно на часовника.

## Съдържание
1. Договорът на модела (`registry.js`)
2. `Parts` — събиране на геометрия по материали
3. Рамката на стената (`P.wall`) и методите ѝ
4. Повтаряеми елементи в `kit.js`
5. Покриви и пластика на театъра
6. Куполи, барабани, сводове, кръстове (`nevsky-domes.js`)
7. Палитра и материали
8. Две форми на `build`

## 1. Договорът
Файлът `buildings/<име>.js` изнася:
- `build(footprint, project)` → `THREE.Group` с начало в `footprint.at`.
  `footprint = { at: [lon, lat], rings: [[[lon, lat], …]] | null, height }`.
- `view = { bearing, pitch, maxZoom }` (по избор) — камерата при избор на обекта.
- `model.userData.height` (по избор) — височина за етикети/кутии, ако кутията не стига.

Ред в `buildings/registry.js`: `'<слой>:<id>': () => import('./<име>.js'), // <Име>` — без `?v=`.

## 2. Parts
```js
const P = new Parts(palette);       // palette: { име: '#цвят' | { color, roughness, metalness, … } }
P.add(mat, geometry, matrix4);      // споделена геометрия (куб, цилиндър…), не се освобождава
P.own(mat, geometry, matrix4);      // геометрия, направена само за това място; освобождава се след build
P.build({ indexed })                // → Group с по един Mesh на материал
```
- `indexed: true` пази общите върхове — по-добре при много повтарящи се орнаменти (Невски).
- Име на материал извън палитрата хвърля „Няма материал …“.
- Готови тела в света на модела:
  `P.box(mat, x, y, z, w, d, h)` (z е долната страна), `P.turned(…, angle)`,
  `P.at(mat, geom, x, y, z, scale)`, `P.column(mat, x, y, z, r, h, 'plain'|'fluted')`,
  `P.urn`, `P.rod(mat, [x,y,z], [x,y,z], r)`, `P.prism(mat, rings, z, h)` (с отвори),
  `P.hip(mat, x, y, z, w, d, h, topW, topD, angle)` (скатен покрив; било topW×topD),
  `P.gableRoof(mat, x, y, z, w, d, h, angle)`, `P.dome(mat, x, y, z, r, h, profile, segments)`.
- `lathe(profile, segments)` от `kit.js`: профил `[[r, z], …]` → тяло на въртене около z.

## 3. Рамката на стената
```js
const f = P.wall([x0, y0], [x1, y1]);  // u: от a към b, o: навън (вдясно от a→b), z: нагоре
f.length                               // дължина на стената
```
Ако прозорците „не се виждат“, стената е обърната: размени a и b.

Методи (всички връщат `f`, освен `point`):
| Метод | Какво |
|---|---|
| `f.box(mat, u, o, z, w, d, h)` | кутия с център (u, o), долна страна z; `o = d/2` я слага върху стената |
| `f.panel(mat, [[u,z],…], o, depth, u0, holes)` | плосък релеф по контур, от o навън с дебелина depth |
| `f.arch(mat, u, z, w, h, o, depth)` | полукръгла арка (плътна) |
| `f.archFrame(mat, u, z, w, h, border, o, depth)` | рамка около арковиден отвор |
| `f.segment(mat, u, z, w, h, rise, o, depth)` | сегментна арка |
| `f.gable(mat, u, z, w, h, o, depth)` | триъгълен фронтон |
| `f.column(mat, u, o, z, r, h, kind)`, `f.sphere`, `f.urn` | |
| `f.shape(mat, geometry, u, o, z, scale)` | всяка геометрия в рамката (scale може да е [sx, sy, sz]) |
| `f.wall(u0, o0, u1, o1)` | нова стена спрямо тази рамка |
| `f.point(u, o)` | точка в плана |

Отрицателно `o` вкопава релефа в стената (ниши, сенки).

## 4. Повтаряеми елементи (`buildings/kit.js`)
- `building(AXIS, palette, draw)` → `build`. `draw(P, plan)`: `plan` е контурът в оста (масив
  от пръстени, `plan[0]` е външният) или `null`. Ако `draw` върне функция, тя довършва групата.
- `outline(P, ring, minLength, hole)` → рамки на всички стени на контур, с `f.mid` (център).
- `window(f, u, z, w, h, { top: 'arch'|'seg'|'tri'|'cornice', glass, frame, sill, o, ears })`.
- `band(f, mat, z, h, out, from, to)` — корниз по стената.
- `spread(from, to, n)` — n равномерни позиции. `bays(length, step, margin)` — оси през стъпка.
- `inscription(group, f, text, u, o, z, w, h, color, font)` — надпис (в довършващата функция).
- `placed(axis, parts, decorate)` — както `building`, ако сам строиш `P`.
- `localPlan(footprint, axis)` (от `frame.js`) — контурът в оста.

## 5. Театърът (`theatre.js`, `theatre-roofs.js`, `theatre-sculpture.js`)
Вътрешни образци за четене (не са изнесени): `archedBay` (арка с рамка, ключ, стъкло, врата),
`railing` (балюстрада с `spread`), `pilaster` (пиластър с канелюри), `entrance`, `pediment`,
`tower`. Копирай подхода им, не кода дословно.

Изнесени:
- `hip(P, x, y, z, w, d, h, topW, topD, mat)` — скатен покрив с фалцове.
- `octagon(x, y, w, d, cut)` — осмоъгълен контур; `scales(P, …)` — люспест покрив.
- `festoon(f, mat, u, o, z, width, drop, r)`, `cartouche(f, u, o, z, r, mat)`,
  `capital(f, u, o, z, w)` — пластика върху стена.
- `stroke`/`sculpt` (вътрешни) — тръба с променливо сечение за фигури; образец за скулптура.

## 6. Куполи и сводове (`buildings/nevsky-domes.js`)
| Функция | Какво |
|---|---|
| `turn(profile, from, span, segments)` | част от тяло на въртене (полукуполи, апсиди) |
| `place(P, mat, geom, x, y, z, angle, scale)` | геометрия в точка, завъртяна около z |
| `around(P, x, y, r, a, length)` | стена, допирателна към окръжност (барабани, апсиди); `f.mid` е центърът |
| `archPoints(u, z, w, h, n)` | контур на арка за `f.panel` |
| `arcBand(f, mat, u, zc, r0, r1, o, depth, from, to)` | дъга-обшивка (архиволти, кокошници, рамене) |
| `spandrel(f, mat, u, spring, w, top, o, depth)` | стена над арка с полукръгъл изрез |
| `cross(P, mat, x, y, z, s, dir)` | православен кръст с кълбо |
| `DOME` | профилът на леко сплеснат купол |
| `dome(P, mat, x, y, z, r, rise, { ribs, rib, from, span, profile, stretch })` | купол/полукупол с ребра; `stretch` го удължава по y |
| `ring(P, mat, x, y, z, profile, from, span, stretch)` | пояс/корниз по окръжност |
| `domeBack(f, u, z, r, rise)` | затваря гърба на полукупол по стената |
| `drum(P, x, y, z, r, h, n, { from, span, win, crown, wall, skirt })` | барабан с прозорци, колонки и кокошници |
| `crownDome(P, x, y, z, r, rise, crossSize, mat, ribs)` | купол с фенер и кръст |
| `along(P, mat, section, from, to)` | тяло по оста x със сечение [[y, z]] (покриви, корнизи) |
| `barrel(P, mat, from, to, half, z, rise, thick)` | сегментен свод; връща профила за `seams` |
| `seams(P, profile, from, to, step)` | фалцове напреко на покрив |
| `belfry(P, x, y, base, sill, r)` | осмостенна камбанария (образец за фенер с арки) |

Когато имаш нужда от такива форми в друга сграда, внеси ги от `nevsky-domes.js`, а не копирай.
Ако трябва промяна, добави опция с подразбиране, което пази досегашното поведение
(както `stretch = 1`), и пусни тестовете — Невски ги ползва.

## 7. Палитра
- 8–16 материала. Задължително тъмен `shade` (ниши, сенки) и `glass`.
- Метал: `{ color, metalness: 0.6–0.8, roughness: 0.3–0.4 }` (злато, мед, бронз).
- Цветовете вземай от снимките при обикновена светлина, леко приглушени: на картата
  има осветление и мъгла, ярките цветове изглеждат пластмасови.

## 8. Две форми на `build`
Обикновено:
```js
export const build = building(AXIS, palette, draw);
```
Когато началото не съвпада с `footprint.at` (Невски се строи от центроида на сградата) или
трябват `indexed` и `userData`:
```js
export function build(footprint) {
  const P = new Parts(palette);
  /* … функциите на обемите … */
  const shell = P.build({ indexed: true });
  shell.rotation.z = AXIS * Math.PI / 180;
  const model = new THREE.Group();
  model.add(shell);
  model.userData.height = 47;
  return model;
}
```
