// 3D сцената върху картата: слоят models-3d (three.js), моделите на храмовете и сканиранията
// и прилагането на решението кои модели се виждат (visibility.js) върху всички групи.
//
//   const scene = createScene({ map, origin, project, terrain, places });
//   map.addLayer(scene.layer);
//   scene.prepareTemple(храм, { order, urgent }) → обещание, че моделът му е построен (model-builder.js)
//   scene.addTemple(храм) → построеният модел, влязъл в сцената / scene.addScan(id, модел) / scene.hasScan(id)
//   scene.temples (id → модел) / scene.scans (групата на сканиранията)
//   scene.sync({ show, zoom, refs, themesOn, route, selected, featured, templeOn, scans })
//   scene.pick(точка, обеми) → { keys, ref } на посочената сграда, 'blocked' зад друга сграда или null
//   scene.highlight({ key, ref }, обеми) / scene.highlight(null)
//   scene.city                 // обикновените сгради в градския изглед (city/layer.js)
//
// Обемите са за записи, които нямат видим модел: [{ key, ref, footprint: { at, rings, height } }].
// sync получава състоянието на страницата (превключватели, избран обект, въведение) и само го прилага:
// кои модели се виждат и кои сгради от подложката да се скрият под моделите.
import * as THREE from 'three';
import { createCity } from './city/layer.js?v=a4b34140';
import { modeledPartPoints, omitModeledBuildings, plainBuildings } from './city.js?v=a4b34140';
import { createHighlight } from './highlight.js?v=a4b34140';
import { addLights, refreshEnvironment } from './lights.js?v=a4b34140';
import { createLod } from './lod.js?v=a4b34140';
import { requestModel, takeModel } from './model-builder.js?v=a4b34140';
import { templeJob } from './model-recipes.js?v=a4b34140';
import { phone } from './phone.js?v=a4b34140';
import { nearest, obstacles, screenRay, shell } from './pick.js?v=a4b34140';
import { addTerrainFoundation, PLACES_ZOOM } from './places.js?v=a4b34140';
import { createSun } from './sun.js?v=a4b34140';
import { visibleModels } from './visibility.js?v=a4b34140';

/**
 * Моделът стои на място: частите му се пресмятат наново само ако релефът го е преместил или е дошла нова част
 * (lod.js). three.js иначе умножава матриците на всички във всеки кадър, на телефон около 800.
 */
export function restWhileStill(model) {
  if (Object.hasOwn(model, 'updateMatrixWorld')) return;
  const { updateMatrixWorld } = model, last = new THREE.Vector3(NaN);
  model.addEventListener('childadded', () => { last.x = NaN; });
  model.updateMatrixWorld = function (force) {
    if (!force && last.equals(this.position)) return;
    last.copy(this.position);
    updateMatrixWorld.call(this, force);
  };
}

export function createScene({ map, origin, project, terrain, places, hoverColor }) {
  const mScale = origin.meterInMercatorCoordinateUnits();
  const templeGroup = new THREE.Group();
  const scanGroup = new THREE.Group();
  const temples = new Map();
  const loadedScans = new Map();
  const modelGroups = [templeGroup, places.group, scanGroup];
  let cityFilter = '';
  let targets = []; // видимите модели със записите си: { object, keys, ref }
  let occupiedRefs = new Set();
  const shells = new Map();
  let plain = null; // обикновените сгради в изгледа; събират се при първото посочване
  const highlighter = createHighlight(hoverColor);
  const city = createCity({
    map, origin, terrain, phone,
    compile: async (object) => { await layer.lightsReady; return compile(object); },
    still: Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  });
  const lod = phone ? createLod({ onReady: () => map.triggerRepaint(), prepare: compile }) : null;
  let ground = 0; // височината на релефа в центъра на изгледа, за равнината на сенките

  /** MapLibre custom layer със собствена three.js сцена, в метри спрямо началото на сцената. */
  const layer = {
    id: 'models-3d', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      // three.js възстановява сам renderer-а. Запазваме сцената, колите и моделите.
      if (this.renderer) {
        this.sun.refresh();
        this.lightsReady = refreshEnvironment(this.scene, this.renderer);
        this.lightsReady.then(() => m.triggerRepaint());
        return;
      }
      this.camera = new THREE.Camera();
      this.scene = new THREE.Scene();
      // Ако се пресмятат и те, three.js пресмята и всичко в тях, макар да не е мръднало (restWhileStill).
      for (const still of [this.scene, ...modelGroups]) still.matrixAutoUpdate = false;
      this.renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      this.renderer.autoClear = false;
      this.scene.add(...modelGroups, city.group);
      this.lightsReady = addLights(this.scene, this.renderer, (sun) => {
        this.sun = createSun(this.scene, this.renderer, sun, { quality: phone ? 'low' : 'high' });
      });
      this.sun.mark(this.scene);
      this.lightsReady.then(() => m.triggerRepaint());
    },
    render(gl, args) {
      if (restoring || gl.isContextLost()) return;
      const raw = args && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
      const m = new THREE.Matrix4().fromArray(raw);
      const l = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z).scale(new THREE.Vector3(mScale, -mScale, mScale));
      this.camera.projectionMatrix = m.multiply(l);
      const moved = terrain.align(templeGroup, places.group, scanGroup);
      const appeared = lod?.update(this.camera.projectionMatrix, map.getCanvas().clientWidth, map.isMoving());
      const c = map.getCenter(), zoom = map.getZoom(), canvas = map.getCanvas();
      const metresPerPixel = 40075016.7 * Math.cos(c.lat * Math.PI / 180) / (512 * 2 ** zoom);
      const { built, shaded } = city.update({
        matrix: this.camera.projectionMatrix, width: canvas.clientWidth, metresPerPixel, shades: this.sun?.reaches,
      });
      if (built) plain = null;
      if (this.sun) {
        if (moved || appeared || shaded) this.sun.refresh();
        const [x, y] = project([c.lng, c.lat]);
        ground = terrain.heightAt(Math.round(x / 10) * 10, Math.round(y / 10) * 10, true) ?? ground;
        const waits = this.sun.update({
          center: [x, y], ground, heightAt: terrain.heightNow, stamp: terrain.arrivals, zoom, width: canvas.clientWidth, height: canvas.clientHeight,
          metresPerPixel,
        });
        if (waits) map.triggerRepaint();
      }
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
      highlighter.render(this.renderer, this.camera);
    },
  };

  for (const group of modelGroups) group.addEventListener('childadded', ({ child }) => {
    layer.sun?.mark(child);
    restWhileStill(child);
    if (group === templeGroup || group === places.group) lod?.add(child);
  });

  // MapLibre 5 изключва custom слоевете от запазения стил. Вземаме реда
  // в capture фазата, преди обработчикът на MapLibre да унищожи стила.
  let restoring = false;
  const compiling = new Set(); // чакащите шейдърите си: при загубен контекст three.js спира да ги следи
  map.getCanvas().addEventListener('webglcontextlost', () => {
    if (restoring || !layer.renderer) return;
    restoring = true;
    for (const done of compiling) done();
    city.reset();
    // Откачаме старите GPU буфери преди three.js да получи нов контекст.
    // Данните остават на CPU и се качват отново при първото рисуване.
    layer.scene.traverse(object => {
      object.geometry?.dispose();
      if (object.isInstancedMesh) object.dispose();
      if (Array.isArray(object.material)) object.material.forEach(m => m.dispose());
      else object.material?.dispose();
    });
    layer.scene.environment?.dispose();
    layer.scene.environment = null;
    // При възстановяване MapLibre създава нов painter със стандартните
    // размери. Запазваме настройките от tuneMap без нови слушатели.
    const tileSize = map.painter?.renderToTexture?.pool?._tileSize;
    const meshSize = map.terrain?.meshSize;
    const order = map.getLayersOrder();
    const custom = order.map(id => map.getLayer(id)).filter(l => l.type === 'custom');
    map.once('style.load', () => {
      for (const { id, implementation } of custom.reverse()) {
        const before = order.slice(order.indexOf(id) + 1).find(key => map.getLayer(key));
        if (!map.getLayer(id)) map.addLayer(implementation, before);
      }
      restoring = false;
      if (meshSize && map.terrain) map.terrain.meshSize = meshSize;
      if (phone) {
        const pool = map.painter?.renderToTexture?.pool;
        if (tileSize && pool && !pool._objects.length) pool._tileSize = tileSize;
      }
      cityFilter = '';
      updateFilter();
    });
  }, true);

  map.on('moveend', () => { plain = null; });
  map.on('sourcedata', ({ sourceId, tile }) => { if (tile && sourceId === 'kais-buildings') plain = null; });

  function compile(object) {
    if (restoring || layer.renderer.getContext().isContextLost()) return;
    layer.renderer.resetState();
    return new Promise((resolve) => {
      const done = () => { compiling.delete(done); resolve(); };
      compiling.add(done);
      layer.renderer.compileAsync(object, layer.camera, layer.scene).then(() => {
        // three.js чете променливите на шейдъра чак при първото рисуване и чака видеокартата насред движението.
        for (const program of layer.renderer.info.programs) if (program.isReady()) program.getUniforms();
        done();
      });
    });
  }

  async function prewarm(objects = [templeGroup, places.group]) {
    await layer.lightsReady;
    if (!layer.renderer || !objects) return;
    const roots = Array.isArray(objects) ? objects : [objects];
    await Promise.all(roots.map((root) => {
      layer.sun.mark(root);
      return compile(root);
    }));
    map.triggerRepaint();
    await new Promise(requestAnimationFrame);
  }

  /** null, ако няма какво да се чака: храмът е без контур или моделът му вече е в сцената. */
  const prepareTemple = (t, options) => (t.building && !temples.has(t.id) ? requestModel(templeJob(t), options) : null);

  /** Моделът на храм в кадастъра, веднъж и когато вече е построен. Влиза скрит, показва го sync. */
  function addTemple(t) {
    const model = t.building && !temples.has(t.id) && takeModel(templeJob(t));
    if (!model) return null;
    model.position.set(...project(t.building.centroid), 0);
    addTerrainFoundation(model, { at: t.building.centroid, rings: t.building.rings }, project);
    model.visible = false;
    temples.set(t.id, model);
    templeGroup.add(model);
    return model;
  }

  function addScan(id, model) {
    scanGroup.add(model);
    loadedScans.set(id, model);
  }

  /**
   * show: 3D моделите са включени; refs: atlas.refs;
   * themesOn, route: включените слоеве и избраният маршрут; selected, featured: ключове на записи;
   * templeOn(id): храмът е включен; scans: включените сканирания ([] при изключен слой).
   */
  function sync({ show, zoom, refs = {}, themesOn, route, selected = '', featured = '', templeOn, scans = [] }) {
    const { shown, occupied } = visibleModels({
      show, zoom, minZoom: PLACES_ZOOM, themesOn, route, selected, featured,
      temples: [...temples.keys()].map((id) => ({ key: `temple:${id}`, ref: refs[`t:${id}`], on: templeOn(id) })),
      scans: scans.filter((s) => loadedScans.has(s.id)).map((s) => ({ ref: refs[`s:${s.id}`] })),
      buildings: places.buildings(),
    });
    for (const [id, model] of temples) model.visible = shown.has(`temple:${id}`);
    places.restyle(zoom, show, shown);
    occupiedRefs = occupied;
    targets = [
      ...[...temples].map(([id, object]) => ({ object, keys: [`t:${id}`], ref: refs[`t:${id}`] })),
      ...places.buildings().map(({ model, ref, entries }) => ({ object: model, keys: entries.map((e) => e.key), ref })),
      ...scans.filter((s) => loadedScans.has(s.id)).map((s) => ({ object: loadedScans.get(s.id), keys: [`s:${s.id}`], ref: refs[`s:${s.id}`] })),
    ].filter(({ object }) => object.visible);
    if (!restoring) updateFilter();
    plain = null;
    layer.sun?.refresh();
    map.triggerRepaint();
  }

  function updateFilter() {
    const ids = [...occupiedRefs].sort((a, b) => a - b);
    const locations = modeledPartPoints(map, ids);
    const next = JSON.stringify([ids, locations]);
    if (cityFilter !== next) {
      omitModeledBuildings(map, ids, locations);
      city.omit(ids);
      if (map.getLayer('context')) cityFilter = next;
    }
  }

  /** Обемите на записите без видим модел, стъпили на земята. */
  function shellTargets(records) {
    return records.filter(({ ref }) => ref == null || !occupiedRefs.has(ref)).map(({ key, ref, footprint }) => {
      const id = `${key}:${footprint.height}`;
      if (!shells.has(id)) shells.set(id, shell(footprint, project));
      const object = shells.get(id);
      object.position.z = terrain.heightAt(object.position.x, object.position.y) ?? 0;
      object.updateMatrixWorld();
      return { object, keys: [key], ref };
    });
  }

  function pick(point, records = []) {
    const { clientWidth: width, clientHeight: height } = map.getCanvas();
    const ray = screenRay(layer.camera.projectionMatrix, point, { width, height });
    const hit = nearest(ray, [...targets, ...shellTargets(records)]);
    const heightAt = (x, y) => terrain.heightAt(x, y, true);
    plain ??= city.group.visible ? obstacles(city.plain(), (at) => at, heightAt) : obstacles(plainBuildings(map), project, heightAt);
    const front = nearest(ray, plain(ray));
    return front && (!hit || front.distance < hit.distance) ? 'blocked' : hit;
  }

  function highlight(record, records = []) {
    const all = record ? [...targets, ...shellTargets(records)] : [];
    const found = all.find(({ keys }) => keys.includes(record.key))
      ?? all.find(({ ref }) => ref != null && ref === record.ref);
    highlighter.set(found?.object ?? null);
    map.triggerRepaint();
  }

  return { layer, city, pick, highlight, temples, scans: scanGroup, prepareTemple, addTemple, addScan, hasScan: (id) => loadedScans.has(id), sync, prewarm };
}
