import * as THREE from 'three';
import { phone } from './phone.js?v=4eeb4dbc';
import { pointAt, toGeo } from './vehicle-motion.js?v=4eeb4dbc';
import { destinationBoards, vehicleGeometry } from './vehicle-models.js?v=4eeb4dbc';

export function createVehicles(map, scene, project, terrain) {
  const meshes = new Map();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4(), board = new THREE.Matrix4();
  let boards, source, opacity;
  // Преливане чрез разреждане на пикселите. Останалите коли остават плътни
  // и не зависят от реда на рисуване на прозрачните обекти в сцената.
  function fade(material) {
    const compile = material.onBeforeCompile;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.vertexShader = 'attribute float visibilityFactor; varying float visibilityV;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n visibilityV = visibilityFactor;');
      shader.fragmentShader = 'varying float visibilityV;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (visibilityV < 1.0 && visibilityV <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))))) discard;`);
    };
  }
  fade(material);

  function register(kind, mesh) {
    if (kind === 'boards') fade(mesh.material);
    mesh.geometry.setAttribute('visibilityFactor', new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count), 1));
    mesh.name = 'gtfs-' + kind;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = !phone && kind !== 'boards';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    meshes.set(kind, mesh);
    scene.add(mesh);
    return mesh;
  }

  function height(x, y) {
    const x0 = Math.floor(x / 10) * 10, y0 = Math.floor(y / 10) * 10;
    const row = py => {
      const a = terrain.heightAt(x0, py), b = terrain.heightAt(x0 + 10, py);
      return a == null || b == null ? null : a + (b - a) * (x - x0) / 10;
    };
    const a = row(y0), b = row(y0 + 10);
    return a == null || b == null ? terrain.heightAt(x, y, true) : a + (b - a) * (y - y0) / 10;
  }

  function section(kind, a, b, line) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (!length || a[2] == null || b[2] == null) return;
    const angle = Math.atan2(dy, dx), slope = Math.atan2(b[2] - a[2], length);
    matrix.makeRotationZ(angle).multiply(local.makeRotationY(-slope))
      .setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.05);
    if (!['front', 'middle', 'rear', 'joint'].includes(kind)) matrix.multiply(local.makeTranslation(-0.35, 0, 0));
    const mesh = meshes.get(kind) ?? register(kind,
      new THREE.InstancedMesh(vehicleGeometry(kind), material, kind === 'joint' ? 2048 : 1024));
    if (mesh.count >= mesh.instanceMatrix.count) return;
    mesh.geometry.attributes.visibilityFactor.setX(mesh.count, opacity);
    mesh.setMatrixAt(mesh.count++, matrix);
    if (!line) return;
    if (!boards) {
      boards = destinationBoards();
      register('boards', boards.mesh);
    }
    const tram = kind === 'front';
    // Нормалата на таблото сочи навън, горният ръб е по +Z.
    for (const side of [-1, 0, 1]) {
      local.makeRotationZ((side + 1) * Math.PI / 2).multiply(board.makeRotationX(Math.PI / 2));
      local.setPosition(side ? (tram ? 2.58 : 3.28) : (tram ? 4 : 6.08),
        side * (tram ? 1.22 : 1.3), 2.65);
      boards.mesh.geometry.attributes.visibilityFactor.setX(boards.mesh.count, opacity);
      boards.add(board.multiplyMatrices(matrix, local), line);
    }
  }

  function draw(features) {
    for (const mesh of meshes.values()) mesh.count = 0;
    if (map.getZoom() >= 15.5) for (const { properties, geometry, pose } of features) {
      const { mode, bearing, line, id } = properties;
      opacity = pose?.opacity ?? 1;
      if (mode === 'metro') continue;
      const [x, y] = project(geometry.coordinates);
      const angle = bearing * Math.PI / 180;
      function axis(d) {
        const s = pose?.s + d;
        const [px, py] = pose?.track && s >= 0 && s <= pose.track.length
          ? project(toGeo(pointAt(pose.track, s))) : [x + d * Math.sin(angle), y + d * Math.cos(angle)];
        return [px, py, height(px, py)];
      }
      if (mode === 'tram') {
        const [a, b, c, d] = [-12.45, -4.35, 4.35, 12.45].map(axis);
        section('rear', a, b);
        section('middle', b, c);
        section('front', c, d, line);
        for (const u of [-4.35, 4.35]) section('joint', axis(u - 0.55), axis(u + 0.55));
      } else {
        section(/^v:TB50\d\d$/.test(id) ? 'electric' : mode, axis(-2.6), axis(3.3), line);
      }
    }
    for (const mesh of meshes.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.geometry.attributes.visibilityFactor.needsUpdate = true;
      }
    }
    if (boards) boards.mesh.geometry.attributes.cell.needsUpdate = true;
  }

  // Обновяваме матриците преди избора на обекти и рисуването на сенките.
  const prior = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    prior?.apply(this, args);
    if (source) draw(source());
  };
  return getFrame => {
    source = getFrame;
    if (!source) {
      draw([]);
      map.triggerRepaint?.();
    }
  };
}
