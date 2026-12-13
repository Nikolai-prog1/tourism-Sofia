// 3D сцената върху картата: слоят models-3d (three.js), моделите на храмовете и сканиранията
// и прилагането на решението кои модели се виждат (visibility.js) върху всички групи.
//
//   const scene = createScene({ map, origin, project, terrain, places, cityFacades, proceduralFacades });
//   map.addLayer(scene.layer);
//   scene.addTemple(храм) / scene.addScan(id, модел) / scene.hasScan(id)
//   scene.temples (id → модел) / scene.scans (групата на сканиранията)
//   scene.sync({ show, context, zoom, refs, themesOn, route, selected, featured, templeOn, scans })
//   scene.lifts.setData(geojson) — 3D лифтовете на Витоша (lifts.js), видими с включения им слой
//
// sync получава състоянието на страницата (превключватели, избран обект, въведение) и само го прилага:
// кои модели се виждат, градските фасади и кои сгради от подложката да се скрият под моделите.
import * as THREE from 'three';
import { omitModeledBuildings } from './city.js';
import { FACADES_ZOOM } from './facades.js';
import { createLifts, LIFTS_LAYER, LIFTS_ZOOM } from './lifts.js';
import { ringsAround } from './frame.js';
import { addTerrainFoundation, PLACES_ZOOM } from './places.js';
import { createSun } from './sun.js';
import { addLights, buildTemple } from './temple.js';
import { visibleModels } from './visibility.js';

export function createScene({ map, origin, project, terrain, places, cityFacades, proceduralFacades }) {
  const mScale = origin.meterInMercatorCoordinateUnits();
  const templeGroup = new THREE.Group();
  const scanGroup = new THREE.Group();
  const temples = new Map();
  const loadedScans = new Set();
  const lifts = createLifts({ project, terrain });
  const modelGroups = [templeGroup, places.group, scanGroup, cityFacades.group, proceduralFacades.group, lifts.group];
  let cityFilter = '';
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
        const coarse = window.matchMedia?.('(pointer: coarse)').matches;
        this.sun = createSun(this.scene, this.renderer, sun, { quality: coarse ? 'low' : 'high' });
      });
      this.sun.mark(this.scene);
      this.lightsReady.then(() => m.triggerRepaint());
    },
    render(gl, args) {
      const raw = args && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
      const m = new THREE.Matrix4().fromArray(raw);
      const l = new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z).scale(new THREE.Vector3(mScale, -mScale, mScale));
      this.camera.projectionMatrix = m.multiply(l);
      terrain.align(templeGroup, places.group, scanGroup, cityFacades.group, proceduralFacades.group);
      if (lifts.align()) map.triggerRepaint();
      if (this.sun) {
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
    },
  };

  for (const group of modelGroups) group.addEventListener('childadded', ({ child }) => layer.sun?.mark(child));

  async function prewarm(objects = [templeGroup, places.group]) {
    await layer.lightsReady;
    if (!layer.renderer || !objects) return;
    const roots = Array.isArray(objects) ? objects : [objects];
    layer.renderer.resetState();
    await Promise.all(roots.map((root) => {
      layer.sun.mark(root);
      return layer.renderer.compileAsync(root, layer.camera, layer.scene);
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
    loadedScans.add(id);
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
    lifts.group.visible = show && zoom >= LIFTS_ZOOM && themesOn.has(LIFTS_LAYER);
    places.restyle(zoom, show, shown);
    cityFacades.group.visible = show && context && zoom >= FACADES_ZOOM;
    const locations = cityFacades.group.visible ? cityFacades.locations() : [];
    const ids = [...occupied].sort((a, b) => a - b);
    proceduralFacades.group.visible = cityFacades.group.visible;
    proceduralFacades.setDetailed(ids, locations);
    const next = JSON.stringify([ids, locations]);
    if (cityFilter !== next) {
      omitModeledBuildings(map, ids, locations);
      if (map.getLayer('context')) cityFilter = next;
    }
    map.triggerRepaint();
  }

  return { layer, temples, lifts, scans: scanGroup, addTemple, addScan, hasScan: (id) => loadedScans.has(id), sync, prewarm };
}
