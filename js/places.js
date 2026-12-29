// Приблизителни 3D модели на туристическите обекти. Размерите са в метри.
import * as THREE from '../vendor/three/three.module.js';
import { insideRing } from './geom.js?v=5b881977';
import { ringsAround } from './frame.js?v=5b881977';
import { isUnderground, placeOf } from './layers.js?v=5b881977';
import { requestModel, takeModel, viewOf } from './model-builder.js?v=5b881977';
import { jobOf, templeJob } from './model-recipes.js?v=5b881977';

export const PLACES_ZOOM = 15.5;
export const ENTRANCES_ZOOM = 16.5;

// Тези обекти са с 3D модел винаги, независимо от слоевете и мащаба.
export const ALWAYS_LAYERS = new Set(['arhitektura']);
export const ALWAYS_KEYS = new Set([
  'teatri:1', // Народен театър „Иван Вазов“
  'galerii:5', 'galerii:6', // „Квадрат 500“ и „Двореца“
  'muzei:2', 'muzei:16', // Боянската църква и НИМ
  'arheologia:7', // Ротондата „Св. Георги“
  'pametnici:0', 'muzei:0', // Гробницата на Батенберг
  'pametnici:1', // Евлоги и Христо Георгиеви пред Университета
  'pametnici:7', // Св. св. Кирил и Методий пред Националната библиотека
]);
// В тези слоеве останалите обекти са само точки с изскачащ прозорец.
const POINTS_ONLY = new Set(['muzei', 'galerii', 'teatri', 'varhove', 'hizhi']);
const PHOTO_ONLY = new Set(['arheologia:1', 'arheologia:2', 'arheologia:3']);

const designs = {
  museum: { size: [10, 7, 6], wall: '#e8d6ba', roof: '#936752' },
  gallery: { size: [8, 6, 5], wall: '#eadfd1', roof: '#9a6f80' },
  theatre: { size: [12, 8, 8], wall: '#e7ccb8', roof: '#9a4f49' },
  concert: { size: [14, 10, 7], wall: '#dad5dc', roof: '#786780' },
  landmark: { size: [10, 7, 7], wall: '#e3ceb0', roof: '#876958' },
  info: { size: [4, 3, 2.7], wall: '#dae1db', roof: '#427a7a' },
};

const box = new THREE.BoxGeometry(1, 1, 1);
const post = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2);
const crown = new THREE.IcosahedronGeometry(0.5, 1);
const canopy = new THREE.CylinderGeometry(0.18, 0.5, 1, 4)
  .rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(Math.SQRT2, Math.SQRT2, 1);
const materials = new Map();

function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  return materials.get(color);
}

function piece(group, geometry, color, at, size) {
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(...at);
  mesh.scale.set(...size);
  group.add(mesh);
  return mesh;
}

function batch(group, geometry, color, parts) {
  if (!parts.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material(color), parts.length);
  const matrix = new THREE.Matrix4();
  parts.forEach(({ at, size }, i) => mesh.setMatrixAt(i, matrix.makeScale(...size).setPosition(...at)));
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function distanceToEdge(rings) {
  let distance = Infinity;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = ring[i - 1], dx = ring[i][0] - x, dy = ring[i][1] - y;
      const t = THREE.MathUtils.clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
      distance = Math.min(distance, Math.hypot(x + t * dx, y + t * dy));
    }
  }
  return distance;
}

function buildingModel(kind, footprint, project) {
  const group = new THREE.Group();
  const design = designs[kind] || designs.landmark;
  const [width, depth, nominalHeight] = design.size;
  let height = nominalHeight, roofSpan = Math.min(width, depth);
  if (footprint) {
    const localRings = ringsAround(footprint.rings, footprint.at, project);
    const points = (ring) => ring.map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.Shape(points(localRings[0]));
    shape.holes = localRings.slice(1).map((ring) => new THREE.Path(points(ring)));
    height = Math.max(2.5, footprint.height);
    const body = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    group.add(new THREE.Mesh(body, [material(design.roof), material(design.wall)]));
    roofSpan = Math.min(20, 1.65 * distanceToEdge(localRings));
  } else {
    piece(group, box, design.wall, [0, 0, height / 2], [width, depth, height]);
  }
  if (roofSpan < 1.5) return group;

  const capHeight = Math.min(2.4, Math.max(0.5, roofSpan * 0.17));
  const pitched = ['museum', 'theatre', 'landmark'].includes(kind);
  piece(group, pitched ? canopy : box, design.roof,
    [0, 0, height + capHeight / 2], footprint ? [roofSpan, roofSpan * 0.7, capHeight] : [width * 1.04, depth * 1.04, capHeight]);
  return group;
}

function smallModel(kind, color) {
  const group = new THREE.Group();
  if (kind === 'monument') {
    piece(group, box, '#c6b8a5', [0, 0, 0.25], [3.8, 3.2, 0.5]);
    piece(group, box, '#ded5c7', [0, 0, 1.05], [2, 1.8, 1.2]);
    piece(group, post, '#736456', [0, 0, 2.5], [1.05, 0.9, 1.7]);
    piece(group, crown, '#736456', [0, 0, 3.48], [0.75, 0.75, 0.85]);
  } else if (kind === 'ruins') {
    piece(group, box, '#c6a889', [0, 0, 0.17], [6.8, 4.7, 0.34]);
    for (const x of [-2.4, 0, 2.4]) {
      piece(group, box, '#ad9176', [x, 1.35, 0.8], [0.9, 0.95, 1.6]);
    }
    piece(group, box, '#bea386', [-2.4, -0.5, 0.45], [0.85, 2.6, 0.9]);
  } else {
    piece(group, post, '#7b7972', [0, 0, 0.9], [0.22, 0.22, 1.8]);
    piece(group, box, color, [0, 0, 1.82], [0.95, 0.5, 0.62]);
  }
  return group;
}

function buildTrees(features, project) {
  const group = new THREE.Group();
  const trunks = [], crowns = [];
  for (const feature of features) {
    const areas = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    for (const polygon of areas) {
      const [outline, ...holes] = polygon.map((ring) => ring.map(project));
      const xx = outline.map(([x]) => x), yy = outline.map(([, y]) => y);
      const x0 = Math.min(...xx), y0 = Math.min(...yy);
      const w = Math.max(...xx) - x0, h = Math.max(...yy) - y0;
      const nx = Math.min(9, Math.max(2, Math.ceil(w / 40)));
      const ny = Math.min(9, Math.max(2, Math.ceil(h / 40)));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const x = x0 + (i + 0.35 + (j % 2) * 0.3) * w / nx;
          const y = y0 + (j + 0.5) * h / ny;
          if (!insideRing(x, y, outline) || holes.some((ring) => insideRing(x, y, ring))) continue;
          const size = 3.6 + ((i + j) % 3) * 0.65;
          trunks.push({ at: [x, y, 1.05], size: [0.27, 0.27, 2.1] });
          crowns.push({ at: [x, y, 2.7 + size * 0.24], size: [size, size * 0.9, size * 1.15] });
        }
      }
    }
  }
  batch(group, post, '#8a7561', trunks);
  batch(group, crown, '#64845a', crowns);
  return group;
}

function buildGates(features, project) {
  const group = new THREE.Group();
  const supports = [], beams = [];
  for (const feature of features) {
    const [x, y] = project(feature.geometry.coordinates);
    supports.push(
      { at: [x - 0.92, y, 0.92], size: [0.22, 0.24, 1.84] },
      { at: [x + 0.92, y, 0.92], size: [0.22, 0.24, 1.84] },
    );
    beams.push({ at: [x, y, 1.86], size: [2.05, 0.28, 0.14] });
  }
  batch(group, box, '#647b66', supports);
  batch(group, box, '#426b5d', beams);
  return group;
}

const foundation = new THREE.MeshStandardMaterial({ color: '#c8c0b2', roughness: 1, side: THREE.DoubleSide });

/** Скрит под нивото на модела цокъл, който достига земята при наклонен терен. */
export function addTerrainFoundation(model, footprint, project) {
  if (!footprint?.at || !footprint.rings?.length) return;
  const vertices = [];
  const bottoms = [];
  for (const points of ringsAround(footprint.rings, footprint.at, project)) {
    if (points.length < 3) continue;
    if (points.length > 1 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1]) points.pop();
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const start = vertices.length;
      vertices.push(a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], -1,
        a[0], a[1], 0, b[0], b[1], -1, a[0], a[1], -1);
      bottoms.push(start + 8, start + 14, start + 17);
    }
  }
  if (!vertices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const base = new THREE.Mesh(geometry, foundation);
  // Някои модели са завъртени в оста си целите (параметричните, Синодалната палата). Цокълът е в метри
  // на картата като контура, затова се завърта обратно, за да остане под стените.
  base.rotation.z = -model.rotation.z;
  base.visible = false;
  base.frustumCulled = false;
  model.add(base);
  model.terrainFoundation = { base, bottoms };
}

/**
 * Сграда с няколко туристически записа споделя един обем. customModel строи модел за място без подробен;
 * templeAt(ref) е храмът, който винаги стои на контура със своя модел: втори там не се строи.
 */
export function createPlaces(themes, project, customModel, templeAt = () => null) {
  const group = new THREE.Group();
  const buildings = new Map();
  const records = new Set();
  const byLayer = new Map();
  const bounds = new WeakMap();
  const isAlways = (layer, f) => ALWAYS_LAYERS.has(layer.id) || ALWAYS_KEYS.has(`${layer.id}:${f.id}`);

  /** Мястото на записа, ако той се показва с модел, иначе null. */
  function modelledPlace(layer, f, atlas) {
    if (f.geometry.type !== 'Point' || isUnderground(layer, f)) return null;
    const place = placeOf(atlas, layer, f);
    // При маршрутите решението следва мястото на спирката.
    const photoOnly = place.keys.some((k) =>
      PHOTO_ONLY.has(k) || (k.startsWith('pametnici:') && place.model?.kind !== 'detailed'));
    // Винаги видимите записи без свой модел (махнатите сгради) остават само точки: на мястото им
    // се вижда обикновената сграда от града, а не обща кутия.
    if (photoOnly || (POINTS_ONLY.has(layer.id) && !isAlways(layer, f)) || (ALWAYS_LAYERS.has(layer.id) && !place.model)
      || templeAt(place.ref)) return null;
    return { ...place, id: place.footprint ? `ref:${place.ref}` : place.key };
  }

  function addRecord(layer, f, atlas) {
    const key = `${layer.id}:${f.id}`;
    if (records.has(key)) return;
    const place = modelledPlace(layer, f, atlas);
    if (!place) return;
    const { id, ref, footprint } = place;
    const kind = layer.style?.icon;
    if (!buildings.has(id)) {
      const job = jobOf(place, f.geometry.coordinates);
      const detailed = job ? takeModel(job) : null;
      if (detailed === false) return; // още се строи: main.js добавя записа пак, щом е готов (prepare)
      const special = detailed ?? customModel(layer, f, atlas, footprint);
      const model = special ?? (footprint || designs[kind]
        ? buildingModel(kind, footprint, project) : smallModel(kind, layer.group.hex));
      model.position.set(...project(footprint?.at ?? place.marker ?? f.geometry.coordinates), 0);
      addTerrainFoundation(model, footprint, project);
      model.visible = false;
      group.add(model);
      buildings.set(id, { model, ref, entries: [] });
    }
    const building = buildings.get(id);
    building.entries.push({ key, layer: layer.id, route: f.properties.route_name, always: isAlways(layer, f) });
    records.add(key);
    return building.model;
  }

  function modelOf(key) {
    for (const { model, entries } of buildings.values()) {
      if (entries.some((entry) => entry.key === key)) return model;
    }
    return null;
  }

  return {
    group,
    addRecord,
    modelOf,
    /** Обещание, че подробният модел на записа е построен, или null, ако няма какво да се чака. */
    prepare(layer, f, atlas, options) {
      const place = modelledPlace(layer, f, atlas);
      const job = place && !buildings.has(place.id) ? jobOf(place, f.geometry.coordinates) : null;
      return job && requestModel(job, options);
    },
    /** Обещание за погледа към подробния модел на мястото (view във файла му) или null. */
    async viewOf(layer, f, atlas) {
      const place = placeOf(atlas, layer, f), temple = templeAt(place.ref);
      const job = temple ? templeJob(temple) : jobOf(place, f.geometry.coordinates);
      return job && viewOf(job);
    },
    /** Обемът на модел в метри спрямо началото му (за височината на камерата). */
    boundsOf(model) {
      if (!model) return null;
      if (bounds.has(model)) return bounds.get(model);
      // Мери се в собствените координати на модела, без групата и мястото му на картата.
      const { parent } = model;
      const at = model.position.clone();
      parent?.remove(model);
      model.position.set(0, 0, 0);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      model.position.copy(at);
      parent?.add(model);
      bounds.set(model, box);
      return box;
    },
    addLayer(layer, atlas) {
      if (byLayer.has(layer.id)) return;
      const kind = layer.style?.icon;
      const features = layer.data.features;
      const models = kind === 'park' ? buildTrees(features, project) : kind === 'gate' ? buildGates(features, project) : null;
      if (models) {
        models.userData.terrainInstances = true;
        group.add(models);
      } else {
        features.forEach((f) => addRecord(layer, f, atlas));
      }
      byLayer.set(layer.id, { models, minZoom: kind === 'gate' ? ENTRANCES_ZOOM : PLACES_ZOOM });
    },
    /** Сградите за visibleModels (visibility.js) и за целенето (scene.js): модел, контур и записите, които сочат към тях. */
    buildings() {
      return [...buildings].map(([key, { model, ref, entries }]) => ({ key, model, ref, entries }));
    },
    /** Показва решението на visibleModels; дърветата и входовете следват своя слой и мащаб. */
    restyle(zoom, show, shown) {
      for (const [id, { models, minZoom }] of byLayer) {
        if (models) models.visible = show && zoom >= minZoom && themes.on.has(id);
      }
      for (const [key, { model }] of buildings) model.visible = shown.has(key);
    },
  };
}
