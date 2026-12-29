// X сочи напред, Z нагоре. Частите се обединяват по вид, цветовете са по върховете.
import * as THREE from '../vendor/three/three.module.js';

const glass = '#213447', black = '#141d27', blue = '#1261b3', white = '#f6f7ef';
const yellow = '#ffbd18', silver = '#bec8cf', sky = '#55b6df';

export function vehicleGeometry(kind) {
  const xyz = [], colors = [], v = new THREE.Vector3();
  const cube = new THREE.BoxGeometry().toNonIndexed();
  const wheel = new THREE.CylinderGeometry(1, 1, 1, 16).toNonIndexed();
  function part(x, y, z, l, w, h, color, rise = 0, shape = cube) {
    const c = new THREE.Color(color);
    const pos = shape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      xyz.push(x + v.x * l, y + v.y * w, z + v.z * h + v.x * rise);
      colors.push(c.r, c.g, c.b);
    }
  }
  const tram = ['front', 'middle', 'rear'].includes(kind);
  const middle = kind === 'middle', bus = kind === 'bus';
  const l = tram ? (middle ? 8.15 : 7.83) : 12, w = tram ? 2.4 : 2.55;
  const roof = tram ? sky : bus ? white : blue;
  const base = bus ? white : yellow;
  if (kind === 'joint') {
    part(0, 0, 1.66, 1.04, 2.12, 2.66, '#4c535d');
    for (let i = -4; i <= 4; i++) part(i * 0.11, 0, 1.66, 0.054, 2.2, 2.72, '#868990');
  } else {
    part(0, 0, 0.36, l - 0.18, w - 0.16, 0.34, black);
    part(0, 0, 0.95, l, w, 1.14, base);
    part(0, 0, 2.13, l - 0.04, w - 0.04, 1.24, black);
    part(0, 0, 2.91, l - 0.07, w - 0.05, 0.34, roof);
    part(0, 0, 3.09, l - 0.28, w - 0.23, 0.09, tram ? silver : roof);
    part(-0.9, 0, 3.23, 3.2, 1.55, 0.23, silver);
    for (let i = 0; i < 7; i++) part(-2.2 + i * 0.26, 0, 3.35, 0.12, 1.15, 0.02, '#667583');
    const n = tram ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * l / n - l / 2;
      part(x, 0, 2.11, l / n - 0.1, w - 0.016, 1.07, glass);
      part(x, 0, 2.42, l / n - 0.1, w - 0.01, 0.035, black);
      if (tram) part(x - l / n / 2 + 0.04, 0, 2.13, 0.08, w, 1.22, sky);
    }
    part(0, 0, tram ? 0.64 : 0.53, l + 0.01, w + 0.01, tram ? 0.55 : 0.32, tram ? silver : blue);
    if (bus) {
      for (let i = 0; i < 12; i++) {
        const wave = j => 0.89 + 0.19 * Math.cos(j * 0.69);
        const mid = (wave(i) + wave(i + 1)) / 2, slope = wave(i + 1) - wave(i);
        part(i - 5.5, 0, mid - 0.19, 1, w + 0.02, 0.4, blue, slope);
        part(i - 5.5, 0, mid + 0.06, 1, w + 0.022, 0.11, yellow, slope);
      }
    }
    for (const x of tram ? [0.55] : [-4.7, 0.28, 4.93]) {
      part(x, -w / 2 - 0.02, 1.54, 1.26, 0.04, 2.39, black);
      for (const side of [-1, 1]) {
        part(x + side * 0.3, -w / 2 - 0.045, 1.64, 0.51, 0.02, 1.97, glass);
        part(x + side * 0.3, -w / 2 - 0.06, 0.53, 0.51, 0.015, 0.16, base);
      }
    }
    if (!tram) for (const x of [-2.6, 3.3]) for (const side of [-1, 1]) {
      const tyre = (r, dy, color) => part(x, side * (1.24 + dy), 0.515, r, 0.18, r, color, 0, wheel);
      tyre(0.515, 0, '#111317');
      tyre(0.32, 0.014, silver);
      tyre(0.235, 0.023, '#424954');
      tyre(0.15, 0.035, silver);
    }
    if (!middle) for (const end of [-1, 1]) {
      if (tram && (kind === 'front') !== (end > 0)) continue;
      const x = end * l / 2;
      part(x, 0, 2.05, 0.09, w - 0.14, 1.53, black);
      part(x + end * 0.05, 0, 1.94, 0.03, w - 0.29, 1.12, glass);
      part(x + end * 0.02, 0, 1.22, 0.06, w - 0.08, 0.16, yellow);
      for (const side of [-1, 1]) {
        part(x + end * 0.04, side * 0.88, 0.85, 0.09, 0.41, 0.21, black);
        part(x + end * 0.09, side * 0.88, 0.85, 0.03, 0.32, 0.115, end > 0 ? '#fffde3' : '#f13c32');
      }
    }
    if (kind === 'trolley') for (const y of [-0.52, 0.52]) {
      part(-3.3, y, 4.53, 7.6, 0.088, 0.1, black, -2.54);
      part(-7.1, y, 5.8, 0.48, 0.15, 0.14, yellow);
    }
    if (middle) {
      for (const y of [-0.44, 0.44]) {
        part(0, y, 3.94, 1.7, 0.09, 0.1, black, -1.2);
        part(0, y, 5.14, 1.7, 0.09, 0.1, black, 1.2);
      }
      part(0.85, 0, 5.74, 0.14, 1.92, 0.1, black);
    }
  }
  cube.dispose();
  wheel.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Един атлас за целия парк. Всяко табло избира клетката си чрез атрибут на копието. Линиите се рисуват
 * предварително и наведнъж: всяка нова би качила наново целия атлас и видеокартата би спряла за 40–60 мс.
 */
export function destinationBoards(lines) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); // в паметта: оттам качването е по-бързо
  ctx.fillStyle = '#090e12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 50px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffad21';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float cell;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = (vMapUv + vec2(mod(cell,16.), 15.-floor(cell/16.))) / 16.;');
  };
  const labels = new Map(lines.slice(0, 256).map((line, i) => [line, i]));
  for (const [line, i] of labels) ctx.fillText(line, i % 16 * 128 + 64, Math.floor(i / 16) * 64 + 34, 116);
  const geometry = new THREE.PlaneGeometry(1.05, 0.42);
  const cells = new THREE.InstancedBufferAttribute(new Float32Array(3072), 1);
  geometry.setAttribute('cell', cells);
  const mesh = new THREE.InstancedMesh(geometry, material, cells.count);
  function add(matrix, line) {
    if (!labels.has(line)) return;
    cells.setX(mesh.count, labels.get(line));
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  return { mesh, add };
}
