// Приблизителни 3D модели на туристическите обекти. Размерите са в метри.
import * as THREE from 'three';
import { insideRing } from './geom.js';
import { ringsAround } from './frame.js';
import { isUnderground, placeOf } from './layers.js';
import { buildNationalTheatre } from './theatre.js';

export const PLACES_ZOOM = 15.5;
export const ENTRANCES_ZOOM = 16.5;

// Тези обекти са с 3D модел винаги, независимо от слоевете и мащаба.
export const ALWAYS_LAYERS = new Set(['arhitektura', 'manastiri']);
export const ALWAYS_KEYS = new Set([
  'teatri:1', // Народен театър „Иван Вазов“
  'galerii:5', 'galerii:6', // „Квадрат 500“ и „Двореца“
  'muzei:2', 'muzei:16', // Боянската църква и НИМ
  'koncertni_zali:5', // НДК
  'arheologia:7', // Ротондата „Св. Георги“
]);
// В тези слоеве останалите обекти са само точки с изскачащ прозорец.
const POINTS_ONLY = new Set(['muzei', 'galerii', 'teatri', 'koncertni_zali']);
const PHOTO_ONLY = new Set(['koncertni_zali:0', 'arheologia:1', 'arheologia:2', 'arheologia:3']);

const designs = {
  museum: { size: [10, 7, 6], wall: '#e8d6ba', roof: '#936752' },
  gallery: { size: [8, 6, 5], wall: '#eadfd1', roof: '#9a6f80' },
  theatre: { size: [12, 8, 8], wall: '#e7ccb8', roof: '#9a4f49' },
  concert: { size: [14, 10, 7], wall: '#dad5dc', roof: '#786780' },
  landmark: { size: [10, 7, 7], wall: '#e3ceb0', roof: '#876958' },
  monastery: { size: [10, 6, 5], wall: '#e6d6bb', roof: '#a3604a' },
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
    if (kind === 'monastery') {
      piece(group, post, design.wall, [width / 2 - 0.6, 0, height * 0.35], [3.8, depth * 0.7, height * 0.7]);
      piece(group, post, design.roof, [width / 2 - 0.6, 0, height * 0.72], [3.9, depth * 0.72, 0.3]);
    }
  }
  if (roofSpan < 1.5) return group;

  const capHeight = Math.min(2.4, Math.max(0.5, roofSpan * 0.17));
  const pitched = ['museum', 'theatre', 'monastery', 'landmark'].includes(kind);
  piece(group, pitched ? canopy : box, design.roof,
    [0, 0, height + capHeight / 2], footprint ? [roofSpan, roofSpan * 0.7, capHeight] : [width * 1.04, depth * 1.04, capHeight]);
  if (kind === 'monastery') {
    const top = height + capHeight;
    piece(group, box, '#d7b76c', [0, 0, top + 0.45], [0.14, 0.14, 0.9]);
    piece(group, box, '#d7b76c', [0, 0, top + 0.64], [0.65, 0.14, 0.14]);
  }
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
  const base = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#c8c0b2', roughness: 1, side: THREE.DoubleSide }));
  // Някои модели са завъртени в оста си целите (параметричните, Синодалната палата). Цокълът е в метри
  // на картата като контура, затова се завърта обратно, за да остане под стените.
  base.rotation.z = -model.rotation.z;
  base.visible = false;
  base.frustumCulled = false;
  model.add(base);
  model.terrainFoundation = { base, bottoms };
}

/** Сграда с няколко туристически записа споделя един обем. */
export function createPlaces(themes, project, customModel) {
  const group = new THREE.Group();
  const buildings = new Map();
  const records = new Set();
  const byLayer = new Map();
  const bounds = new WeakMap();

  function addRecord(layer, f, atlas) {
    if (f.geometry.type !== 'Point' || isUnderground(layer, f)) return;
    const key = `${layer.id}:${f.id}`;
    if (records.has(key)) return;
    const place = placeOf(atlas, layer, f);
    // При маршрутите решението следва мястото на спирката.
    const photoOnly = place.keys.some((k) =>
      PHOTO_ONLY.has(k) || (k.startsWith('pametnici:') && k !== 'pametnici:14'));
    const { ref, footprint } = place;
    const id = footprint ? `ref:${ref}` : place.key;
    const kind = layer.style?.icon;
    const always = ALWAYS_LAYERS.has(layer.id) || ALWAYS_KEYS.has(key);
    // Винаги видимите записи без свой модел (махнатите сгради) остават само точки: на мястото им
    // се вижда обикновената сграда от града, а не обща кутия.
    if (photoOnly || (POINTS_ONLY.has(layer.id) && !always) || (ALWAYS_LAYERS.has(layer.id) && !place.model)) {
      records.add(key);
      return;
    }
    if (!buildings.has(id)) {
      const special = place.model?.kind === 'national-theatre' && footprint
        ? buildNationalTheatre(footprint, project) : customModel(layer, f, atlas, footprint);
      const model = special ?? (footprint || designs[kind]
        ? buildingModel(kind, footprint, project) : smallModel(kind, layer.group.hex));
      model.position.set(...project(footprint?.at ?? f.geometry.coordinates), 0);
      addTerrainFoundation(model, footprint, project);
      model.visible = false;
      group.add(model);
      buildings.set(id, { model, ref, entries: [] });
    }
    const building = buildings.get(id);
    building.entries.push({ key, layer: layer.id, route: f.properties.route_name, always });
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
    /** Обемът на модела на записа в метри спрямо началото му (за невидимия слой, по който се цели). */
    boundsOf(key) {
      const model = modelOf(key);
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
    /**
     * Невидим обем върху всеки модел, който се вижда винаги: така моделът се избира с клик
     * и когато слоят му е изключен. Обемът е с височината на модела, за да се цели и в горната част.
     * Връща полигоните (GeoJSON) с properties { layer, id, h }.
     */
    hitAreas(layers, atlas) {
      const features = [];
      const seen = new Set();
      for (const l of layers) {
        for (const f of l.data.features) {
          const key = `${l.id}:${f.id}`;
          if (f.geometry.type !== 'Point' || isUnderground(l, f)) continue;
          if (!ALWAYS_LAYERS.has(l.id) && !ALWAYS_KEYS.has(key)) continue;
          const { ref } = placeOf(atlas, l, f);
          if (ref != null && seen.has(ref)) continue;
          if (ref != null) seen.add(ref);
          const footprint = ref == null ? null : atlas.footprints[ref];
          const box = this.boundsOf(key);
          const height = box && !box.isEmpty() ? box.max.z : footprint?.height || 10;
          // Контурът от кадастъра е най-точен, но моделът на комплекс (манастир) излиза извън него:
          // тогава се цели по правоъгълника на модела.
          const [lon, lat] = footprint?.at ?? f.geometry.coordinates;
          const my = 1 / 111320, mx = my / Math.cos((lat * Math.PI) / 180);
          const area = (r) => {
            const xs = r.map(([x]) => x / mx), ys = r.map(([, y]) => y / my);
            return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
          };
          let rings = footprint?.rings;
          if (box && !box.isEmpty() && (!rings || (box.max.x - box.min.x) * (box.max.y - box.min.y) > 1.5 * area(rings[0]))) {
            const [x0, y0, x1, y1] = [lon + box.min.x * mx, lat + box.min.y * my, lon + box.max.x * mx, lat + box.max.y * my];
            rings = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
          } else if (!rings) {
            const d = 12;
            rings = [[[lon - d * mx, lat - d * my], [lon + d * mx, lat - d * my], [lon + d * mx, lat + d * my], [lon - d * mx, lat + d * my], [lon - d * mx, lat - d * my]]];
          }
          features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings }, properties: { layer: l.id, id: f.id, h: height } });
        }
      }
      return features;
    },
    /** Сградите за visibleModels (visibility.js): ключ, контур и записите, които сочат към тях. */
    buildings() {
      return [...buildings].map(([key, { ref, entries }]) => ({ key, ref, entries }));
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
