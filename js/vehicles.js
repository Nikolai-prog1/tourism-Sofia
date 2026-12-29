import * as THREE from '../vendor/three/three.module.js';
import { light } from './phone.js?v=5b881977';
import { groundShade } from './sun.js?v=5b881977';
import { pointAt, toGeo } from './vehicle-motion.js?v=5b881977';
import { destinationBoards, vehicleGeometry } from './vehicle-models.js?v=5b881977';

// Дължина и ширина на частите в метри и височината им, за сянката.
const BODY = { front: [7.83, 2.4], middle: [8.15, 2.4], rear: [7.83, 2.4], joint: [1.04, 2.12] }, BUS = [12, 2.55], ROOF = 3.15;
const SHADOWS = 2048, FAN = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5];
const MODELS_ZOOM = 15.5;
const LONGEST = 60; // м около колата: половин трамвай и сянката му, с запас

/** Качва само първите count записа: местата са за целия автопарк, а в изгледа са десетина коли. */
function upload(attribute, count) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

/**
 * Сенките на колите върху платното: шестоъгълникът, който хвърля всяка кутия. Не са в картата на сенките
 * (sun.js), защото заради тях тя би трябвало да се рисува с целия град във всеки кадър.
 */
function roadShadows(scene) {
  const geometry = new THREE.BufferGeometry();
  const at = new THREE.BufferAttribute(new Float32Array(SHADOWS * 18), 3).setUsage(THREE.DynamicDrawUsage);
  const strength = new THREE.BufferAttribute(new Float32Array(SHADOWS * 6), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', at);
  geometry.setAttribute('strength', strength);
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SHADOWS * 18).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setIndex(Array.from({ length: SHADOWS * 12 }, (_, i) => 6 * Math.floor(i / 12) + FAN[i % 12]));
  const mesh = new THREE.Mesh(geometry, groundShade({ cast: true }));
  Object.assign(mesh, { name: 'gtfs-shadows', count: 0, frustumCulled: false, receiveShadow: true, renderOrder: -1, visible: false });
  mesh.userData.noShadow = true;
  scene.add(mesh);
  const sun = new THREE.Vector3(-0.72, -0.26, 0.64), ray = new THREE.Vector3(), point = new THREE.Vector3(), inverse = new THREE.Matrix4();
  return {
    mesh,
    begin() {
      mesh.count = 0;
      const light = scene.children.find((o) => o.isDirectionalLight && o.castShadow);
      if (light) sun.subVectors(light.position, light.target.position);
    },
    add(kind, matrix, opacity) {
      if (mesh.count >= SHADOWS) return;
      const [l, w] = BODY[kind] ?? BUS;
      ray.copy(sun).transformDirection(inverse.copy(matrix).invert());
      const x = -ray.x / ray.z * ROOF, y = -ray.y / ray.z * ROOF; // с толкова е изместена сянката на покрива
      const a = x < 0 ? -l / 2 : l / 2, b = y < 0 ? -w / 2 : w / 2, first = 6 * mesh.count++;
      [[-a, -b], [a, -b], [a + x, y - b], [a + x, y + b], [x - a, y + b], [-a, b]].forEach(([u, v], i) => {
        point.set(u, v, 0).applyMatrix4(matrix).toArray(at.array, 3 * (first + i));
        strength.array[first + i] = opacity;
      });
    },
    end() {
      mesh.visible = mesh.count > 0;
      geometry.setDrawRange(0, 12 * mesh.count);
      if (mesh.visible) for (const attribute of [at, strength]) upload(attribute, 6 * mesh.count);
    },
  };
}

export function createVehicles(map, scene, project, terrain) {
  const meshes = new Map();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4(), board = new THREE.Matrix4();
  const shadows = roadShadows(scene);
  let boards, source, opacity;
  let drawn, drawnClose; // последните нарисувани места и дали тогава колите са били с модел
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
    mesh.receiveShadow = !light && kind !== 'boards';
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
    shadows.add(kind, matrix, opacity);
    if (!line) return;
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

  /**
   * Вижда ли се кола на това място. При наклонен изглед рамката на картата (transport.js) е няколко пъти по-голяма
   * от видимото. Извън екрана има запас от четвърт екран: до следващото пресмятане камерата се движи.
   */
  function inView(x, y, z, { elements: m }) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15], edge = 1.25 * w + LONGEST * Math.hypot(m[3], m[7], m[11]);
    return Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) <= edge && Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) <= edge;
  }

  function draw(features, view) {
    // Между две пресмятания на местата (transport.js) се движи само камерата: матриците вече са качени.
    const close = map.getZoom() >= MODELS_ZOOM;
    if (features === drawn && close === drawnClose) return;
    drawn = features;
    drawnClose = close;
    for (const mesh of meshes.values()) mesh.count = 0;
    shadows.begin();
    if (close) for (const { properties, geometry, pose } of features) {
      const { mode, bearing, line, id } = properties;
      opacity = pose?.opacity ?? 1;
      if (mode === 'metro') continue;
      const [x, y] = project(geometry.coordinates), z = height(x, y);
      if (view && z != null && !inView(x, y, z, view)) continue;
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
        upload(mesh.instanceMatrix, mesh.count);
        upload(mesh.geometry.attributes.visibilityFactor, mesh.count);
      }
    }
    if (boards?.mesh.visible) upload(boards.mesh.geometry.attributes.cell, boards.mesh.count);
    shadows.end();
  }

  // Обновяваме матриците преди избора на обекти и рисуването на сенките.
  const prior = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    prior?.apply(this, args);
    if (source) draw(source(), args[2]?.projectionMatrix);
  };
  map.on?.('moveend', () => { drawn = null; }); // камерата може да е прескочила на друго място
  /** getFrame() дава колите за кадъра, а lines са имената на всички линии за табелите. */
  function show(getFrame, lines) {
    source = getFrame;
    if (source && !boards) {
      boards = destinationBoards(lines);
      register('boards', boards.mesh);
    }
    if (!source) {
      draw([]);
      map.triggerRepaint?.();
    }
  }
  /** Има ли в последния кадър модел на екрана или близо до него. */
  show.shown = () => [...meshes.values()].some((mesh) => mesh.count > 0);
  return show;
}
