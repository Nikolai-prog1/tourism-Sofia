// Цветна обвивка за обикновените кадастрални сгради. Векторните плочки
// запазват оригиналните височини. Подробните модели не участват тук.
import * as THREE from 'three';
import { once, readJSON } from './data.js?v=6785295';
import { insideRing } from './geom.js?v=6785295';

const path = 'data/city/procedural/';
const manifest = once(async () => {
  const data = await readJSON(path + 'manifest.json');
  return { ...data, tiles: new Set(data.tiles) };
});
const palette = ['#e7d4b3', '#eed29b', '#ede2ca', '#e6b28e', '#e9c787', '#d2c7b9',
  '#f3e7d1', '#edccbf', '#e3d2c2', '#b6d2d4', '#e9dcbf', '#e5c688'];
const tiles = ['#c26240', '#c9704e', '#b85536', '#d27550', '#ab583d', '#b76041', '#96523c', '#777a7b'];
const flat = ['#c1b6a7', '#aaa59e', '#c4bfb4', '#b8af9e'];

function hash(id) {
  let n = 0;
  for (const c of id) n = Math.imul(31, n) + c.charCodeAt(0) | 0;
  return n >>> 0;
}

// Една повтаряща се текстура на прозорец за всички сгради.
function windows() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#a59f99';
  ctx.fillRect(20, 15, 24, 31);
  ctx.fillStyle = '#80828b';
  ctx.fillRect(20, 15, 24, 5);
  ctx.fillStyle = '#e3dfd9';
  ctx.fillRect(18, 46, 28, 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Ръбовете се разделят по билото, за да останат дворовете отворени и
// при вдлъбнати контури. Формата и цветът на покрива са стилизирани.
function ridge(a, b) {
  const t = a.d / (a.d - b.d);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), d: 0 };
}
function cut(polygon, sign) {
  const result = [];
  let a = polygon.at(-1);
  for (const b of polygon) {
    if (a.d * b.d < 0) result.push(ridge(a, b));
    if (b.d * sign >= 0) result.push(b);
    a = b;
  }
  return result;
}

function appendBuilding(out, record, project, ground, snow, exclude) {
  const rings = record.rings.map((values) => {
    const ring = [];
    for (let i = 0; i < values.length; i += 2) {
      const p = project([record.at[0] + values[i] * 1e-7, record.at[1] + values[i + 1] * 1e-7]);
      ring.push(new THREE.Vector2(...p));
    }
    return ring;
  });
  const outer = rings[0];
  if (!outer || outer.length < 3) return;
  if (exclude.length) {
    const points = outer.map(({ x, y }) => [x, y]);
    if (exclude.some(([x, y]) => insideRing(x, y, points))) return;
  }
  let longest = 0, nx = 0, ny = 0;
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i], b = outer[(i + 1) % outer.length];
    const len = a.distanceTo(b);
    if (len <= longest) continue;
    longest = len;
    nx = (a.y - b.y) / len;
    ny = (b.x - a.x) / len;
  }
  if (longest < 1) return;
  const along = outer.map((p) => p.x * nx + p.y * ny);
  const min = Math.min(...along), max = Math.max(...along);
  const half = (max - min) / 2;
  const pitched = ['urban', 'house', 'civic'].includes(record.class) && half > 1.5 && half < 26 && record.h <= 25;
  const seed = hash(record.id);
  const wall = new THREE.Color(palette[seed % palette.length]);
  const roof = new THREE.Color(snow ? '#fffdfa' : pitched ? tiles[(seed >>> 6) % tiles.length] : flat[seed % flat.length]);
  const eave = ground + record.h + 0.32;
  const lift = pitched ? Math.min(3.1, half * 0.38) : 0;
  const top = (p) => eave + lift * (1 - Math.abs(p.d));
  const vertex = (p, z, tint, u = 0, v = 0) => {
    out.xyz.push(p.x, p.y, z);
    out.colors.push(tint.r, tint.g, tint.b);
    out.uv.push(u, v);
  };
  const triangle = (a, b, c, tint) => {
    vertex(a, top(a), tint);
    vertex(b, top(b), tint);
    vertex(c, top(c), tint);
  };
  for (const [r, ring] of rings.entries()) {
    for (const p of ring) p.d = pitched ? (p.x * nx + p.y * ny - min - half) / half : 0;
    const sign = THREE.ShapeUtils.isClockWise(ring) === (r === 0) ? -1 : 1;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const length = a.distanceTo(b);
      if (length < 0.15) continue;
      const dx = sign * (b.y - a.y) / length, dy = sign * (a.x - b.x) / length;
      const tint = wall.clone().multiplyScalar(0.79 + 0.19 * (dx - dy));
      const A = { x: a.x + dx * 0.16, y: a.y + dy * 0.16, d: a.d };
      const B = { x: b.x + dx * 0.16, y: b.y + dy * 0.16, d: b.d };
      const blind = Math.min(record.h, record.blind?.[r]?.[i] ?? 0);
      const cols = length >= 2.2 && record.class !== 'annex' && record.h - blind >= 2.2 ? Math.round(length / 3.2) : 0;
      const rows = Math.max(1, Math.round((record.h - blind) / 3));
      const bottom = cols && blind ? ground + blind : ground - 0.6;
      if (cols && blind) {
        vertex(A, ground - 0.6, tint); vertex(B, ground - 0.6, tint); vertex(B, bottom, tint);
        vertex(A, ground - 0.6, tint); vertex(B, bottom, tint); vertex(A, bottom, tint);
      }
      vertex(A, bottom, tint); vertex(B, bottom, tint, cols); vertex(B, eave, tint, cols, rows);
      vertex(A, bottom, tint); vertex(B, eave, tint, cols, rows); vertex(A, eave, tint, 0, rows);
      if (!pitched) continue;
      const base = (p) => vertex(p, eave, tint);
      const points = a.d * b.d < 0 ? [A, ridge(A, B), B] : [A, B];
      for (let j = 1; j < points.length; j++) {
        const u = points[j - 1], v = points[j];
        base(u); base(v); vertex(v, top(v), tint);
        base(u); vertex(v, top(v), tint); vertex(u, top(u), tint);
      }
    }
  }
  const indices = THREE.ShapeUtils.triangulateShape(outer, rings.slice(1));
  const all = rings.flat();
  const shaded = roof.clone().multiplyScalar(0.68);
  for (const face of indices) {
    const poly = face.map((n) => all[n]);
    if (!pitched) { triangle(...poly, roof); continue; }
    for (const sign of [-1, 1]) {
      const part = cut(poly, sign);
      const tint = (nx - ny) * sign > 0 ? roof : shaded;
      for (let j = 2; j < part.length; j++) triangle(part[0], part[j - 1], part[j], tint);
    }
  }
}

function nearbyTiles(map, index, bounds) {
  const n = 2 ** index.zoom;
  const tile = (point) => {
    const pos = window.maplibregl.MercatorCoordinate.fromLngLat(point);
    return [Math.floor(pos.x * n), Math.floor(pos.y * n)];
  };
  const [x0, y0] = tile(bounds.getNorthWest()), [x1, y1] = tile(bounds.getSouthEast());
  const [cx, cy] = tile(map.getCenter());
  const keys = [];
  for (let x = Math.max(x0, cx - 2); x <= Math.min(x1, cx + 2); x++) {
    for (let y = Math.max(y0, cy - 2); y <= Math.min(y1, cy + 2); y++) {
      const key = index.zoom + '/' + x + '/' + y;
      if (index.tiles.has(key)) keys.push(key);
    }
  }
  return keys;
}

export function addCityLook(map, scene, project, terrain, cityFacades, cityDirectory) {
  const cache = new Map();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const limit = coarse ? 480 : 1250;
  const material = new THREE.MeshBasicMaterial({ map: windows(), vertexColors: true, side: THREE.DoubleSide });
  let mesh, last = '', version = 0;
  const read = async (directory, key) => {
    if (!cache.has(key)) {
      cache.set(key, readJSON(path + directory + '/' + key + '.json').catch((error) => { cache.delete(key); throw error; }));
      if (cache.size > 32) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  };

  function clear() {
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh = null;
    map.triggerRepaint();
  }
  function style() {
    if (!map.getLayer('context') || map.getLayoutProperty('context', 'visibility') === 'none'
      || map.getZoom() < 15.6) return 'plain';
    return document.querySelector('[name="city-style"]:checked').value;
  }
  async function update() {
    const request = ++version;
    const mode = style();
    if (mode === 'plain') { last = ''; clear(); return; }
    if (map.isMoving()) return;
    const index = await manifest();
    if (request !== version || index.cityDirectory !== cityDirectory()) return;
    const center = map.getCenter();
    // Включваме и сгради с център малко извън екрана, чиито стени се виждат.
    const bounds = map.getBounds();
    bounds.extend([bounds.getWest() - 0.001, bounds.getSouth() - 0.00075]);
    bounds.extend([bounds.getEast() + 0.001, bounds.getNorth() + 0.00075]);
    const keys = nearbyTiles(map, index, bounds);
    const files = await Promise.all(keys.map((key) => read(index.directory, key)));
    if (request !== version || map.isMoving()) return;
    const records = [];
    for (const file of files) for (const building of file.buildings) {
      if (building.model != null || !building.h || !bounds.contains(building.at)) continue;
      const distance = ((building.at[0] - center.lng) * 0.74) ** 2 + (building.at[1] - center.lat) ** 2;
      records.push({ building, distance });
    }
    records.sort((a, b) => a.distance - b.distance);
    const exclude = cityFacades.locations().map(project);
    const batch = records.slice(0, limit).map(({ building }) => ({
      building, ground: terrain.heightAt(...project(building.at), true),
    })).filter(({ ground }) => ground != null);
    const key = mode + JSON.stringify(exclude) + batch.map(({ building, ground }) => building.id + ':' + ground.toFixed(1)).join('|');
    if (last === key) return;
    const out = { xyz: [], colors: [], uv: [] };
    let start = performance.now();
    for (const { building, ground } of batch) {
      appendBuilding(out, building, project, ground, mode === 'snow', exclude);
      if (performance.now() - start > 5) {
        await new Promise(requestAnimationFrame);
        if (request !== version || map.isMoving()) return;
        start = performance.now();
      }
    }
    last = key;
    clear();
    if (!out.xyz.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.xyz, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
    mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'city-look';
    mesh.frustumCulled = false;
    scene.add(mesh);
    map.triggerRepaint();
  }
  // Не сглобяваме нова геометрия между две стъпки на приближаването.
  let timer;
  const refresh = () => update().catch((error) => console.warn('Цветни фасади:', error));
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(refresh, 120);
  }
  map.on('movestart', () => { version++; clearTimeout(timer); });
  map.on('idle', schedule);
  map.on('moveend', schedule);
  map.on('zoom', () => { if (mesh && map.getZoom() < 15.6) { version++; last = ''; clear(); } });
  document.querySelector('.city-look').addEventListener('change', refresh);
  document.querySelector('[data-layer="context"]').addEventListener('change', refresh);
  schedule();
}
