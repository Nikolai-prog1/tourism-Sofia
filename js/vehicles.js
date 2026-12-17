// Малки превозни средства по потока на ЦГМ. Една обща геометрия за всеки вид.
// Локалната ос X сочи напред, Z е нагоре.
import * as THREE from 'three';

import { modes } from './vehicle-markers.js?v=6785295';

function vehicleGeometry(mode) {
  const xyz = [], colors = [];
  const cube = new THREE.BoxGeometry().toNonIndexed();
  const point = new THREE.Vector3();
  const part = (x, y, z, length, width, height, tint, tilt = 0) => {
    const color = new THREE.Color(tint);
    for (let i = 0; i < cube.attributes.position.count; i++) {
      point.fromBufferAttribute(cube.attributes.position, i);
      xyz.push(x + point.x * length, y + point.y * width, z + point.z * height + point.x * tilt);
      const shade = 0.79 + 0.19 * cube.attributes.normal.getZ(i) + 0.16 * cube.attributes.normal.getY(i);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
  };
  const tram = mode === 'tram';
  const unit = tram ? 9 : 12;
  const glass = '#1c2a39', body = modes[mode][1];
  for (const x of tram ? [-4.75, 4.75] : [0]) {
    part(x, 0, 0.55, unit - 0.7, 2.25, 0.72, '#3c3b42');
    part(x, 0, 1.15, unit, 2.46, 1.32, body);
    part(x, 0, 2.23, unit, 2.43, 1.25, glass);
    for (let u = -unit / 2 + 0.16; u <= unit / 2; u += 1.55) {
      part(x + u, 0, 2.23, 0.12, 2.45, 1.25, body);
    }
    part(x, 0, 2.92, unit, 2.48, 0.26, body);
    part(x, 0, 1.57, unit + 0.02, 2.48, 0.15, '#fff5db');
    part(x, 0, 3.1, unit - 0.28, 2.31, 0.22, body);
    part(x - 1, 0, 3.29, 2.9, 1.6, 0.2, '#d6dfe2');
    for (const side of [-1, 1]) {
      part(x + unit / 2, side * 0.8, 1, 0.08, 0.46, 0.26, '#fffbdc');
      part(x - unit / 2, side * 0.8, 1, 0.08, 0.32, 0.38, '#b42c2b');
    }
  }
  if (tram) {
    part(0, 0, 1.86, 0.6, 2.23, 2.4, glass);
    for (const y of [-0.48, 0.48]) {
      part(3, y, 3.83, 1.8, 0.17, 0.17, glass, -1.2);
      part(3, y, 5.03, 1.8, 0.17, 0.17, glass, 1.2);
    }
    part(3.9, 0, 5.63, 0.18, 2, 0.19, glass);
  } else if (mode === 'trolley') {
    for (const y of [-0.58, 0.58]) {
      part(-3.3, y, 4.55, 7.6, 0.17, 0.17, glass, -2.6);
      part(-7.1, y, 5.85, 0.56, 0.24, 0.22, '#edb939');
    }
  }
  cube.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function createVehicles(map, scene, project, terrain) {
  const meshes = new Map();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const matrix = new THREE.Matrix4();
  let current = [];

  function draw() {
    const near = map.getZoom() >= 15.5;
    const bounds = map.getBounds();
    const visible = [...meshes.values()].some((mesh) => mesh.visible);
    for (const mesh of meshes.values()) mesh.count = 0;
    for (const { properties: { mode, bearing }, geometry } of current) {
      if (!near) break;
      if (!modes[mode] || mode === 'metro' || !bounds.contains(geometry.coordinates)) continue;
      const [x, y] = project(geometry.coordinates);
      // Пробите са на мрежа през 10 м. Преминаваме плавно между тях.
      const x0 = Math.floor(x / 10) * 10, y0 = Math.floor(y / 10) * 10;
      const row = (py) => {
        const a = terrain.heightAt(x0, py), b = terrain.heightAt(x0 + 10, py);
        return a == null || b == null ? null : a + (b - a) * (x - x0) / 10;
      };
      const a = row(y0), b = row(y0 + 10);
      const z = a == null || b == null ? terrain.heightAt(x, y, true) : a + (b - a) * (y - y0) / 10;
      if (z == null) continue;
      if (!meshes.has(mode)) {
        const mesh = new THREE.InstancedMesh(vehicleGeometry(mode), material, 256);
        mesh.name = 'gtfs-' + mode;
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        meshes.set(mode, mesh);
        scene.add(mesh);
      }
      const mesh = meshes.get(mode);
      if (mesh.count === mesh.instanceMatrix.count) continue;
      matrix.makeRotationZ((90 - bearing) * Math.PI / 180).setPosition(x, y, z + 0.12);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of meshes.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    if (visible || [...meshes.values()].some((mesh) => mesh.visible)) map.triggerRepaint?.();
  }
  map.on('moveend', () => { if (current.length) draw(); });
  return (features) => { current = features; draw(); };
}
