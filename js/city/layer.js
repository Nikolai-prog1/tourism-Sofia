// Обикновените сгради в 3D сцената: кои плочки се зареждат, кога имат детайли и къде е земята им.
//
//   const city = createCity({ map, origin, terrain, light, still, compile });
//   scene.add(city.group);
//   await city.open();                 // чете data/city/models.json; грешка, ако няма как да се построят
//   city.show(true);
//   city.update({ matrix, width, metresPerPixel, shades, now })   // преди всеки кадър; връща { built, shaded }:
//                                      // сменили са се сградите; сменили са се сенките им. metresPerPixel е в
//                                      // средата на изгледа, а shades(x, y, радиус) казва докъде стигат сенките
//   city.omit([12, 30])                // на мястото на тези записи стоят подробни модели
//   city.plain()                       // [{ rings, height }] в метри на сцената, за посочването (pick.js)
//   city.reset()                       // GPU контекстът е загубен: всичко се зарежда наново
//
// Плочките идват, докато картата се движи, а не когато спре. Нищо не се сменя изведнъж: сградите
// израстват от земята, към хоризонта потъват в нея, а детайлите избледняват според разстоянието.
// Геометрията се строи в нишка (city-worker.js), после остава само в паметта на видеокартата.
import * as THREE from '../../vendor/three/three.module.js';
import { fetchAgain } from '../retry.js?v=5b881977';
import { cityMaterial, SOLID, STATE_WIDTH } from './shader.js?v=5b881977';

const GRID = 17;             // проби на релефа по страната на плочката
const GROW_MS = 1100;
const FADE_MS = 450;
const LAND_MS = 3;           // толкова от кадъра може да заеме наместването върху релефа
const PARTS = 16;            // квадрати с детайли в плочката
// reach, small и detail са в метри на пиксел: докъде се виждат сградите, дърветата с бараките и детайлите.
// LIGHT е за лекия режим (phone.js); на телефон small стига да е зелен и началният изглед. keep и parts са колко плочки (около 1,5 MB) и
// квадрати с детайли (около 0,5 MB) остават в паметта: колкото да стигнат за едно завъртане на картата,
// иначе сградите биха израствали наново. upload е колко байта се качват в един кадър.
const FULL = { reach: 3.6, small: 1.8, detail: 0.85, keep: 110, parts: 140, upload: 2.5e6 };
const LIGHT = { reach: 2.5, small: 2, detail: 0.6, keep: 40, parts: 24, upload: 1.5e6 };
const SAVING = { ...LIGHT, keep: 16, parts: 12 }; // пестеливият режим: видът е същият, запасът е по-малък
const NARROW = 393;          // CSS пиксели: на по-тесен екран градът стига толкова далеч, колкото на iPhone 15
const LOADING = 8;           // толкова плочки се теглят наведнъж
const RETRY_MS = 10000;      // след толкова паднала плочка се иска отново
const SECOND_MS = 1500;      // след толкова се пуска втора нишка, ако първата не тръгне
const DETAIL_SHADOWS = 0.55; // метри в пиксел в средата: по-отдалеч сянката на комин или балкон не личи

const drop = function () { this.array = null; };

export function createCity({ map, origin, terrain, light = false, saving = false, still = false, compile }) {
  const limits = saving ? SAVING : light ? LIGHT : FULL;
  const scale = origin.meterInMercatorCoordinateUnits();
  const group = new THREE.Group();
  group.name = 'city';
  group.visible = false;
  const shared = {
    uDepth: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() },
    uReach: { value: new THREE.Vector4(1, limits.reach, limits.detail, limits.small) },
    uSun: { value: new THREE.Vector3(-0.72, -0.26, 0.64).normalize() },
    uTime: { value: 0 },
    uHaze: { value: new THREE.Color('#e6edf1') }, uHazeAt: { value: new THREE.Vector3(1.4, 4.2, 0.55) },
  };
  const all = [];             // всички плочки: { key, url, x, y }
  const tiles = new Map();    // поисканите: ключ → плочка
  let size = 0, hidden = new Set(), warmed = null, landed = -1, unlanded = false;
  const arrivals = [];

  /* ---------- нишката ---------- */
  // Само една: строи плочка за около 20 ms, а повече нишки отнемат процесора от рисуването, докато картата се върти.
  const waiting = new Map();
  let worker = null, nextId = 0;
  function ask(message) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, ...message });
    });
  }
  async function start() {
    worker?.terminate();
    worker = new Worker(new URL('./city-worker.js?v=5b881977', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, result, error } }) => {
      const request = waiting.get(id);
      waiting.delete(id);
      if (error !== undefined) request?.reject(new Error(error));
      else request?.resolve(result);
      map.triggerRepaint();
    };
    worker.onerror = (event) => {
      event.preventDefault();
      for (const request of waiting.values()) request.reject(new Error(event.message || 'Нишката на града спря.'));
      waiting.clear();
    };
    return ask({}); // празното съобщение проверява, че нишката е тръгнала
  }

  async function open() {
    if (all.length) return;
    warmed ??= warm();
    // Без нишка картата остава със сивите сгради. Ако файл не е стигнал дотук, помага само нова: старата го помни като пропаднал.
    const ready = start().catch(() => new Promise((resolve) => { setTimeout(resolve, SECOND_MS); }).then(start));
    const [response] = await Promise.all([fetchAgain('data/city/models.json', { cache: 'no-cache' }), ready]);
    if (!response.ok) throw new Error(`Сградите: HTTP ${response.status}`);
    const manifest = await response.json();
    const n = 2 ** manifest.zoom;
    size = 1 / n / scale;
    const folder = new URL(`data/city/${manifest.directory}/${manifest.zoom}/`, document.baseURI);
    for (const [x, rows] of Object.entries(manifest.tiles)) for (const y of rows) {
      all.push({
        key: `${x}/${y}`, url: new URL(`${x}/${y}.bin`, folder).href,
        x: ((Number(x) + 0.5) / n - origin.x) / scale, y: (origin.y - (y + 0.5) / n) / scale,
      });
    }
  }

  /* ---------- мешове ---------- */
  function meshOf(data, materials) {
    const geometry = new THREE.BufferGeometry();
    const put = (name, array, items, normalized) => {
      const attribute = new THREE.BufferAttribute(array, items, normalized);
      attribute.onUpload(drop);
      geometry.setAttribute(name, attribute);
    };
    put('aPos', data.position, 4, false);
    put('normal', data.normal, 4, true);
    put('aCol', data.color, 4, true);
    put('aUv', data.uv, 2, false);
    put('aExt', data.extra, 4, false);
    const index = new THREE.BufferAttribute(data.index, 1);
    index.onUpload(drop);
    geometry.setIndex(index);
    const [x, y, z, radius] = data.sphere;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), radius + 4);
    const mesh = new THREE.Mesh(geometry, materials.material);
    mesh.customDepthMaterial = materials.depth;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.shadowMarked = true;
    return mesh;
  }

  function discard(mesh) {
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }

  function forget(tile) {
    tiles.delete(tile.key);
    tile.gone = true;
    worker.postMessage({ drop: tile.key });
    for (const cell of tile.cells ?? []) discard(cell?.mesh);
    for (const part of tile.parts ?? []) discard(part.mesh);
    tile.group?.removeFromParent();
    tile.state?.dispose();
    for (const m of [tile.base, tile.fine]) { m?.material.dispose(); m?.depth.dispose(); }
  }

  /** Височината на земята и видимостта на всяка сграда, по един пиксел. */
  function stateOf(tile) {
    const { middles, shown } = tile.data, n = shown.length;
    const rows = Math.ceil(n / STATE_WIDTH), values = new Float32Array(4 * STATE_WIDTH * rows);
    for (let i = 0; i < n; i++) { values[4 * i + 2] = middles[2 * i]; values[4 * i + 3] = middles[2 * i + 1]; }
    const texture = new THREE.DataTexture(values, STATE_WIDTH, rows, THREE.RGBAFormat, THREE.FloatType);
    return texture;
  }

  function reveal(tile) {
    const { shown, models } = tile.data, values = tile.state.image.data;
    for (let i = 0; i < shown.length; i++) values[4 * i + 1] = shown[i];
    for (const [i, model] of models) if (hidden.has(model)) values[4 * i + 1] = 0;
    tile.state.needsUpdate = true;
  }

  const heightOf = (tile, k) => terrain.heightNow(
    tile.x + (k % GRID / (GRID - 1) - 0.5) * size, tile.y + (Math.floor(k / GRID) / (GRID - 1) - 0.5) * size);

  /** Земята под плочката е същата. Пет проби стигат: плочките на релефа са по-големи от нашите. */
  function stays(tile) {
    const last = GRID * GRID - 1;
    return Boolean(tile.grid) && [0, GRID - 1, last / 2, last - GRID + 1, last].every((k) => {
      const height = heightOf(tile, k);
      return height === null || Math.abs(height - tile.grid[k]) < 0.01;
    });
  }

  /** Стъпва върху релефа: проби през около 55 м, между тях плавно. Връща false, ако релефът го няма. */
  function land(tile) {
    const grid = new Float32Array(GRID * GRID), step = size / (GRID - 1);
    for (let k = 0; k < grid.length; k++) {
      const height = heightOf(tile, k);
      if (height === null) return false;
      grid[k] = height;
    }
    tile.grid = grid;
    const { middles, shown } = tile.data, values = tile.state.image.data;
    let sum = 0;
    const under = (x, y) => {
      const u = Math.min(GRID - 1.001, Math.max(0, (x + size / 2) / step));
      const v = Math.min(GRID - 1.001, Math.max(0, (y + size / 2) / step));
      const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * GRID + i;
      return (grid[k] * (1 - fu) + grid[k + 1] * fu) * (1 - fv) + (grid[k + GRID] * (1 - fu) + grid[k + GRID + 1] * fu) * fv;
    };
    for (let b = 0; b < shown.length; b++) {
      const height = under(middles[2 * b], middles[2 * b + 1]);
      values[4 * b] = height;
      sum += height;
    }
    tile.ground = sum / shown.length;
    // Теренът на стадиона е равен: стъпва на най-високата земя под тревата, за да не я пробие тя.
    for (const [b, points] of tile.data.wide ?? []) {
      for (let k = 0; k < points.length; k += 2) values[4 * b] = Math.max(values[4 * b], under(points[k], points[k + 1]));
    }
    tile.state.needsUpdate = true;
    for (const { mesh } of [...tile.cells.filter(Boolean), ...tile.parts]) if (mesh) lift(tile, mesh);
    return true;
  }
  function lift(tile, mesh) {
    const { boundingSphere } = mesh.geometry;
    boundingSphere.center.z = tile.ground + (mesh.userData.middle ??= boundingSphere.center.z);
  }

  /* ---------- зареждане ---------- */
  async function load(tile) {
    try {
      const data = await ask({ key: tile.key, url: tile.url, size, offset: [tile.x, tile.y] });
      if (tile.gone) return;
      tile.data = data;
      tile.state = stateOf(tile);
      reveal(tile);
      const own = { uState: { value: tile.state }, uGrow: tile.grow = { value: still ? 1 : 0 } };
      tile.base = cityMaterial(shared, { ...own, uFade: { value: 1 } });
      tile.fine = cityMaterial(shared, { ...own, uFade: tile.fade = { value: 1 } }, { detail: true });
      tile.group = new THREE.Group();
      tile.group.position.set(tile.x, tile.y, 0);
      tile.cells = data.cells.map((cell) => (cell ? { data: cell, mesh: null } : null));
      data.cells = null;
      // Детайлите са по квадрати от 225 м: четвъртта е по два на страна, в същия ред като сградите.
      tile.parts = Array.from({ length: PARTS }, (_, cell) => {
        const at = (bit) => (cell >> 2 + bit & 1) * 2 + (cell >> bit & 1);
        return { cell, x: (at(0) - 1.5) * size / 4, y: (at(1) - 1.5) * size / 4, mesh: null, asked: false };
      });
      await (warmed ??= warm());
      if (!tile.gone) arrivals.push(...tile.cells.filter(Boolean).map((cell) => ({ tile, cell })));
    } catch (error) {
      tile.failed = last;
      setTimeout(() => map.triggerRepaint(), RETRY_MS); // и картата да стои, плочката се иска пак
      console.warn('Сградите:', error);
    } finally {
      map.triggerRepaint();
    }
  }

  /** Шейдърите се компилират с един празен триъгълник, докато се тегли първата плочка: иначе картата би спряла. */
  async function warm() {
    const probe = new THREE.Group(), blank = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    const own = { uState: { value: blank }, uGrow: { value: 0 }, uFade: { value: 0 } };
    const data = {
      position: new Int16Array(12), normal: new Int8Array(12), color: new Uint8Array(12), uv: new Int16Array(6), extra: new Uint8Array(12),
      index: new Uint32Array(3), sphere: [0, 0, 0, 1],
    };
    for (const detail of [false, true]) {
      const mesh = meshOf(data, cityMaterial(shared, own, { detail }));
      probe.add(mesh, new THREE.Mesh(mesh.geometry, mesh.customDepthMaterial));
    }
    try { await compile?.(probe); } catch (error) { console.warn('Подготовка на сградите:', error); }
  }

  async function detail(tile, part) {
    part.asked = true;
    try {
      const data = await ask({ key: tile.key, cell: part.cell });
      if (tile.gone || !part.asked) return;
      if (data) arrivals.push({ tile, cell: part, data });
    } catch (error) {
      console.warn('Детайлите:', error);
    }
  }

  /** Освобождава детайлите, които най-отдавна не са били в изгледа, преди да дойдат нови. */
  function makeRoom(now) {
    const loaded = [...tiles.values()].flatMap((tile) => tile.parts ?? []).filter((part) => part.mesh);
    const old = loaded.filter((part) => part.used < now - 1000).sort((a, b) => a.used - b.used);
    for (const part of old.slice(0, Math.max(0, loaded.length + 1 - limits.parts))) {
      discard(part.mesh);
      part.mesh = null;
      part.asked = false;
    }
  }

  /* ---------- преди всеки кадър ---------- */
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere(), eye = new THREE.Vector4(), inverse = new THREE.Matrix4();
  let ground = 550, last = 0;

  function update({ matrix, width, metresPerPixel = 0, shades = () => true, now = performance.now() }) {
    if (!group.visible || !all.length) return { built: false, shaded: false };
    const e = matrix.elements;
    // Вятърът върви само докато картата се рисува, без да я кара да се рисува заради него.
    if (!still) shared.uTime.value += Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    shared.uDepth.value.set(e[3], e[7], e[11], e[15]);
    const pixel = 2 / (Math.max(width, NARROW) * Math.hypot(e[0], e[4], e[8]));
    shared.uReach.value.x = pixel;
    eye.set(0, 0, 1, 0).applyMatrix4(inverse.copy(matrix).invert());
    shared.uEye.value.set(eye.x / eye.w, eye.y / eye.w, eye.z / eye.w);
    frustum.setFromProjectionMatrix(matrix);

    const slope = Math.hypot(e[3], e[7], e[11]);
    const wanted = [];
    for (const spot of all) {
      const known = tiles.get(spot.key);
      sphere.center.set(spot.x, spot.y, known?.ground ?? ground);
      sphere.radius = size * 0.72;
      const depth = e[3] * spot.x + e[7] * spot.y + e[11] * sphere.center.z + e[15];
      const near = (depth - slope * size * 0.6) * pixel;
      // Плочките встрани от изгледа остават в сцената: three.js не ги рисува, но сенките им влизат в кадъра.
      if (known) known.close = near < limits.reach;
      if (near < limits.reach && frustum.intersectsSphere(sphere)) wanted.push({ spot, near, depth });
    }
    wanted.sort((a, b) => a.depth - b.depth);
    let loading = 0, order = 0;
    for (const tile of tiles.values()) if (!tile.data && !tile.failed) loading++;
    for (const { spot, near } of wanted) {
      let tile = tiles.get(spot.key);
      if (tile?.failed < now - RETRY_MS) { forget(tile); tile = null; }
      if (!tile && loading < LOADING) {
        tile = { ...spot };
        tiles.set(spot.key, tile);
        loading++;
        load(tile);
      }
      if (!tile) continue;
      tile.used = now;
      tile.near = near;
      tile.order = ++order; // отпред назад: скритото зад близките сгради не се оцветява
    }

    let built = false, shaded = false, busy = false;
    const shade = (tile) => { shaded ||= shades(tile.x, tile.y, 0.72 * size); };
    // Релефът: всяка нова негова плочка мести земята, затова и сградите, в същия кадър.
    if (landed !== terrain.arrivals) { landed = terrain.arrivals; unlanded = true; for (const tile of tiles.values()) tile.landed = false; }
    if (unlanded) {
      const until = performance.now() + LAND_MS;
      unlanded = false;
      for (const tile of [...tiles.values()].filter((t) => t.cells && !t.landed).sort((a, b) => a.near - b.near)) {
        if (performance.now() > until) { unlanded = busy = true; break; }
        if (stays(tile)) tile.landed = true;
        else if (land(tile)) { tile.landed = built = true; ground = tile.ground; shade(tile); }
      }
    }

    for (let left = limits.upload; left > 0 && arrivals.length;) {
      const { tile, cell, data } = arrivals.shift();
      if (tile.gone) continue;
      if (!tile.landed && !(tile.landed = land(tile)) && tile.ground === undefined) { unlanded = true; arrivals.push({ tile, cell, data }); break; }
      if (data) {
        if (!cell.asked) continue;
        left -= 3 * data.position.byteLength + data.index.byteLength;
        makeRoom(now);
        cell.mesh = meshOf(data, tile.fine);
        cell.mesh.name = 'details';
        if (!tile.detailed) { tile.detailed = now; tile.fade.value = 0; }
        lift(tile, cell.mesh);
        tile.group.add(cell.mesh);
      } else {
        left -= 3 * cell.data.position.byteLength + cell.data.index.byteLength;
        cell.mesh = meshOf(cell.data, tile.base);
        cell.core = cell.data.core;
        cell.full = cell.data.index.length;
        cell.data = null;
        lift(tile, cell.mesh);
        tile.group.add(cell.mesh);
        if (!tile.group.parent) group.add(tile.group);
      }
      built = true;
      shade(tile);
    }
    if (arrivals.length) busy = true;

    for (const tile of tiles.values()) {
      if (!tile.cells) continue;
      if (tile.group.parent && tile.grow.value < 1) {
        tile.born ??= now;
        tile.grow.value = Math.min(1, (now - tile.born) / GROW_MS);
        busy = true;
        shade(tile);
      }
      if (tile.detailed && tile.fade.value < 1) {
        tile.fade.value = still ? 1 : Math.min(1, (now - tile.detailed) / FADE_MS);
        busy = true;
      }
      if (tile.group.visible !== tile.close) { tile.group.visible = tile.close; shade(tile); }
      if (tile.used !== now) continue;
      const nearest = (x, y, z, radius) => (e[3] * (x + tile.x) + e[7] * (y + tile.y) + e[11] * z + e[15] - slope * radius) * pixel;
      for (const cell of tile.cells) {
        if (!cell?.mesh) continue;
        const { center, radius } = cell.mesh.geometry.boundingSphere, near = nearest(center.x, center.y, center.z, radius);
        cell.mesh.geometry.setDrawRange(0, near > limits.small ? cell.core : cell.full);
        cell.mesh.renderOrder = tile.order;
      }
      for (const part of tile.parts) {
        const near = nearest(part.x, part.y, tile.ground, size / 8);
        if (near < limits.detail) {
          sphere.center.set(tile.x + part.x, tile.y + part.y, tile.ground);
          sphere.radius = size * 0.2;
          if (frustum.intersectsSphere(sphere)) {
            part.used = now;
            if (!part.asked && waiting.size < 6) detail(tile, part);
          }
        }
        if (part.mesh) {
          // Сенките зависят от мащаба, а не от мястото в изгледа: иначе картата им би се рисувала при всяко въртене.
          const casts = metresPerPixel < DETAIL_SHADOWS, far = near + 2 * slope * size / 8 * pixel;
          part.mesh.visible = near < limits.detail;
          // Плътните детайли минават без разреждането на пикселите: с него видеокартата не пропуска скритото зад други.
          part.mesh.material = tile.fade.value === 1 && far < SOLID * limits.detail ? tile.base.material : tile.fine.material;
          part.mesh.renderOrder = tile.order;
          if (part.mesh.castShadow !== casts) { part.mesh.castShadow = casts; shade(tile); }
        }
      }
    }

    if (tiles.size > limits.keep) {
      const old = [...tiles.values()].filter((tile) => tile.used !== now).sort((a, b) => a.used - b.used);
      for (const tile of old.slice(0, tiles.size - limits.keep)) forget(tile);
    }
    if (busy) map.triggerRepaint();
    return { built, shaded };
  }

  /** Няма какво повече да дойде за този изглед; за проверките. */
  const settled = () => !waiting.size && !arrivals.length && [...tiles.values()].every((t) => t.failed || (t.grow?.value === 1));

  return {
    group, open, update, settled,
    show(on) {
      if (group.visible === on) return;
      group.visible = on;
      map.triggerRepaint();
    },
    omit(ids) {
      hidden = new Set(ids);
      for (const tile of tiles.values()) if (tile.state) reveal(tile);
      map.triggerRepaint();
    },
    plain() {
      if (!group.visible) return [];
      const list = [];
      for (const tile of tiles.values()) {
        if (tile.used !== last || !tile.data) continue;
        const { starts, rings, heights, models } = tile.data;
        const replaced = new Set(models.filter(([, model]) => hidden.has(model)).map(([i]) => i));
        for (let i = 0; i < heights.length; i++) {
          if (replaced.has(i)) continue;
          const ring = [];
          for (let k = starts[i]; k < starts[i + 1]; k += 2) ring.push([rings[k] + tile.x, rings[k + 1] + tile.y]);
          ring.push(ring[0]);
          list.push({ rings: [ring], height: heights[i] });
        }
      }
      return list;
    },
    reset() {
      for (const tile of [...tiles.values()]) forget(tile);
      arrivals.length = 0;
      warmed = null;
    },
  };
}
