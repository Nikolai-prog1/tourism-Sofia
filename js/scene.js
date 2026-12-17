// 3D сцената върху картата: слоят models-3d (three.js), моделите на храмовете и сканиранията
// и прилагането на решението кои модели се виждат (visibility.js) върху всички групи.
//
//   const scene = createScene({ map, origin, project, terrain, places, cityFacades });
//   map.addLayer(scene.layer);
//   scene.addTemple(храм) / scene.addScan(id, модел) / scene.hasScan(id)
//   scene.temples (id → модел) / scene.scans (групата на сканиранията)
//   scene.sync({ show, context, zoom, refs, themesOn, route, selected, featured, templeOn, scans })
//   scene.pick(точка, обеми) → { keys, ref } на посочената сграда, 'blocked' зад друга сграда или null
//   scene.highlight({ key, ref }, обеми) / scene.highlight(null)
//
// Обемите са за записи, които нямат видим модел: [{ key, ref, footprint: { at, rings, height } }].
// sync получава състоянието на страницата (превключватели, избран обект, въведение) и само го прилага:
// кои модели се виждат, градските фасади и кои сгради от подложката да се скрият под моделите.
import * as THREE from 'three';
import { modeledPartPoints, omitModeledBuildings } from './city.js?v=1ca6ec56';
import { FACADES_ZOOM } from './facades.js?v=1ca6ec56';
import { ringsAround } from './frame.js?v=1ca6ec56';
import { createHighlight } from './highlight.js?v=1ca6ec56';
import { createLod } from './lod.js?v=1ca6ec56';
import { phone } from './phone.js?v=1ca6ec56';
import { nearest, screenRay, shell } from './pick.js?v=1ca6ec56';
import { addTerrainFoundation, PLACES_ZOOM } from './places.js?v=1ca6ec56';
import { createSun } from './sun.js?v=1ca6ec56';
import { addLights, buildTemple } from './temple.js?v=1ca6ec56';
import { visibleModels } from './visibility.js?v=1ca6ec56';

export function createScene({ map, origin, project, terrain, places, cityFacades, hoverColor }) {
  const mScale = origin.meterInMercatorCoordinateUnits();
  const templeGroup = new THREE.Group();
  const scanGroup = new THREE.Group();
  const temples = new Map();
  const loadedScans = new Map();
  const modelGroups = [templeGroup, places.group, scanGroup, cityFacades.group];
  let cityFilter = '';
  let targets = []; // видимите модели със записите си: { object, keys, ref }
  let occupiedRefs = new Set();
  const shells = new Map();
  const highlighter = createHighlight(hoverColor);
  const lod = phone ? createLod({ onReady: () => map.triggerRepaint(), prepare: compile }) : null;
  let ground = 0; // височината на релефа в центъра на изгледа, за равнината на сенките

  /** MapLibre custom layer със собствена three.js сцена, в метри спрямо началото на сцената. */
  const layer = {
    id: 'models-3d', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      this.camera = new THREE.Camera();
      this.scene = new THREE.Scene();
      this.renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      this.renderer.autoClear = false;
      this.scene.add(...modelGroups);
      this.lightsReady = addLights(this.scene, this.renderer, (sun) => {
        this.sun = createSun(this.scene, this.renderer, sun, { quality: phone ? 'low' : 'high' });
      });
      this.sun.mark(this.scene);
      this.lightsReady.then(() => m.triggerRepaint());
    },
    render(gl, args) {
      const raw = args && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
      const m = new THREE.Matrix4().fromArray(raw);
      const l = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z).scale(new THREE.Vector3(mScale, -mScale, mScale));
      this.camera.projectionMatrix = m.multiply(l);
      const moved = terrain.align(templeGroup, places.group, scanGroup, cityFacades.group);
      const appeared = lod?.update(this.camera.projectionMatrix, map.getCanvas().clientWidth, map.isMoving());
      if (this.sun) {
        if (moved || appeared) this.sun.refresh();
        const c = map.getCenter(), zoom = map.getZoom(), canvas = map.getCanvas();
        const [x, y] = project([c.lng, c.lat]);
        ground = terrain.heightAt(Math.round(x / 10) * 10, Math.round(y / 10) * 10, true) ?? ground;
        this.sun.update({
          center: [x, y], ground, zoom, width: canvas.clientWidth, height: canvas.clientHeight,
          metresPerPixel: 40075016.7 * Math.cos(c.lat * Math.PI / 180) / (512 * 2 ** zoom),
        });
      }
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
      highlighter.render(this.renderer, this.camera);
    },
  };

  for (const group of modelGroups) group.addEventListener('childadded', ({ child }) => {
    layer.sun?.mark(child);
    if (group === templeGroup || group === places.group) lod?.add(child);
  });

  function compile(object) {
    layer.renderer.resetState();
    return layer.renderer.compileAsync(object, layer.camera, layer.scene);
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

  /** Моделът на храм в кадастъра, веднъж. */
  function addTemple(t) {
    if (!t.building || temples.has(t.id)) return;
    const model = buildTemple(ringsAround([t.building.rings[0]], t.building.centroid, project)[0], t);
    model.position.set(...project(t.building.centroid), 0);
    addTerrainFoundation(model, { at: t.building.centroid, rings: t.building.rings }, project);
    temples.set(t.id, model);
    templeGroup.add(model);
  }

  function addScan(id, model) {
    scanGroup.add(model);
    loadedScans.set(id, model);
  }

  /**
   * show: 3D моделите са включени; context: градските сгради са включени; refs: atlas.refs;
   * themesOn, route: включените слоеве и избраният маршрут; selected, featured: ключове на записи;
   * templeOn(id): храмът е включен; scans: включените сканирания ([] при изключен слой).
   */
  function sync({ show, context, zoom, refs = {}, themesOn, route, selected = '', featured = '', templeOn, scans = [] }) {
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
    cityFacades.group.visible = show && context && zoom >= FACADES_ZOOM;
    const ids = [...occupied].sort((a, b) => a - b);
    const locations = modeledPartPoints(map, ids);
    if (cityFacades.group.visible) locations.push(...cityFacades.locations());
    const next = JSON.stringify([ids, locations]);
    if (cityFilter !== next) {
      omitModeledBuildings(map, ids, locations);
      if (map.getLayer('context')) cityFilter = next;
    }
    layer.sun?.refresh();
    map.triggerRepaint();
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
    // Обикновените сгради отблизо са в общ меш (city-look.js), а тези със снимки са в cityFacades.
    const look = layer.scene.getObjectByName('city-look');
    const front = nearest(ray, [look, cityFacades.group].filter(Boolean).map((object) => ({ object })));
    return front && (!hit || front.distance < hit.distance) ? 'blocked' : hit;
  }

  function highlight(record, records = []) {
    const all = record ? [...targets, ...shellTargets(records)] : [];
    const found = all.find(({ keys }) => keys.includes(record.key))
      ?? all.find(({ ref }) => ref != null && ref === record.ref);
    highlighter.set(found?.object ?? null);
    map.triggerRepaint();
  }

  return { layer, pick, highlight, temples, scans: scanGroup, addTemple, addScan, hasScan: (id) => loadedScans.has(id), sync, prewarm };
}
