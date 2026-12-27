import * as THREE from '../../vendor/three/three.module.js';

const SIZE = 768;
const patches = {
  icon: [12, 12, 736, 384],
  ribbon: [12, 420, 272, 108],
  palmette: [308, 420, 128, 128],
  rosette: [460, 420, 120, 120],
  sign: [12, 574, 644, 134],
};

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

const navy = '#32384c', wine = '#7f4b51', green = '#44746b', celadon = '#8da491', ivory = '#dfc796', ochre = '#b68d5e';

function flower(ctx, x, y, r) {
  oval(ctx, x, y, r, r, navy);
  oval(ctx, x, y, r * 0.90, r * 0.90, ochre);
  oval(ctx, x, y, r * 0.79, r * 0.79, wine);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    oval(ctx, x + Math.cos(angle) * r * 0.4, y + Math.sin(angle) * r * 0.4, r * 0.25, r * 0.25, celadon);
  }
  oval(ctx, x, y, r * 0.23, r * 0.23, ivory);
}

function ribbon(ctx) {
  ctx.fillStyle = green;
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = ochre;
  ctx.fillRect(0.012, 0.075, 0.976, 0.85);
  ctx.fillStyle = navy;
  ctx.fillRect(0.027, 0.115, 0.946, 0.77);
  for (const x of [0.19, 0.81]) {
    const side = Math.sign(x - 0.5);
    for (const vertical of [-1, 1]) {
      ctx.strokeStyle = celadon;
      ctx.lineWidth = 0.027;
      ctx.beginPath();
      ctx.moveTo(0.5, 0.5);
      ctx.bezierCurveTo(0.5 + side * 0.12, 0.5 + vertical * 0.51, x + side * 0.15, 0.5 + vertical * 0.43, x, 0.5);
      ctx.stroke();
    }
    polygon(ctx, ivory, [[x, 0.25], [x + 0.1, 0.5], [x, 0.75], [x - 0.1, 0.5]]);
    polygon(ctx, wine, [[x, 0.32], [x + 0.073, 0.5], [x, 0.68], [x - 0.073, 0.5]]);
    oval(ctx, x, 0.5, 0.031, 0.076, celadon);
  }
  // При широката плочка кръгът се мащабира, за да остане кръг и върху стената.
  ctx.save();
  ctx.translate(0.5, 0.5);
  ctx.scale(0.42, 1);
  flower(ctx, 0, 0, 0.36);
  ctx.restore();
}

function palmette(ctx) {
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, 1, 1);
  oval(ctx, 0.5, 0.51, 0.43, 0.45, wine);
  oval(ctx, 0.5, 0.49, 0.36, 0.39, green);
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(0.5, 0.67);
    ctx.rotate(i * 0.55);
    oval(ctx, 0, -0.162, 0.049, 0.168, ivory);
    oval(ctx, 0, -0.203, 0.023, 0.097, ochre);
    ctx.restore();
  }
  oval(ctx, 0.5, 0.67, 0.14, 0.09, celadon);
  flower(ctx, 0.5, 0.80, 0.095);
}

// Стилизирано пано по снимката на Apostoloff. Трите фигури, храмът и свитъкът са рисувани в текстурата.
function mosaic(ctx) {
  ctx.fillStyle = '#d2aa57';
  ctx.fillRect(0, 0, 1, 1);
  const tesserae = ['#e5c773', '#ceb064', '#c4964d', '#dfb961', '#e8d088', '#b98946'];
  for (let row = 0; row < 64; row++) {
    for (let col = -1; col < 118; col++) {
      ctx.fillStyle = tesserae[(col * col + row * 17 + (col * row % 19) + 60) % tesserae.length];
      ctx.fillRect((col + row % 2 * 0.5) / 118, row / 64, 0.0081, 0.0151);
    }
  }

  function hierarch(x, y, lean, robe) {
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, lean, 1, 0, 0);
    polygon(ctx, '#303442', [[-0.09, 0.12], [0.09, 0.12], [0.115, 0.32], [0.177, 0.48],
      [0.21, 0.83], [-0.20, 0.83], [-0.17, 0.47], [-0.11, 0.3]]);
    polygon(ctx, robe, [[-0.077, 0.15], [0.075, 0.15], [0.09, 0.31], [0.119, 0.43], [0.151, 0.53],
      [0.179, 0.83], [-0.168, 0.83], [-0.146, 0.55], [-0.095, 0.35]]);
    oval(ctx, 0, 0.28, 0.059, 0.128, '#a27964');
    oval(ctx, -0.008, 0.262, 0.048, 0.1, '#c6a188');
    polygon(ctx, '#beb8ac', [[-0.055, 0.285], [-0.046, 0.356], [-0.004, 0.343], [0.034, 0.36],
      [0.056, 0.299], [0.062, 0.412], [0.026, 0.466], [-0.025, 0.454], [-0.065, 0.41]]);
    oval(ctx, -0.026, 0.26, 0.012, 0.006, '#403638');
    oval(ctx, 0.027, 0.26, 0.012, 0.006, '#403638');
    stroke(ctx, '#7f6259', 0.008, [[0.003, 0.264], [-0.006, 0.31], [0.010, 0.317]]);
    stroke(ctx, '#e0cab1', 0.009, [[-0.03, 0.361], [0.005, 0.356], [0.034, 0.369]]);
    polygon(ctx, '#3a3b4b', [[-0.078, 0.22], [-0.067, 0.108], [0.005, 0.092], [0.071, 0.114], [0.081, 0.225], [0.016, 0.193]]);
    stroke(ctx, '#656475', 0.008, [[-0.066, 0.118], [0.005, 0.102], [0.067, 0.12]]);
    stroke(ctx, '#8a8091', 0.013, [[-0.077, 0.41], [-0.051, 0.534], [0.013, 0.595], [0.078, 0.437]]);
    oval(ctx, 0.013, 0.602, 0.019, 0.037, ochre);
    oval(ctx, 0.013, 0.602, 0.012, 0.025, '#676579');
    for (const side of [-1, 1]) {
      stroke(ctx, '#666677', 0.009, [[side * 0.102, 0.479], [side * 0.116, 0.67], [side * 0.043, 0.782]]);
      stroke(ctx, '#a2a0a5', 0.006, [[side * 0.038, 0.375], [side * 0.033, 0.414], [side * 0.02, 0.445]]);
    }
    ctx.restore();
  }
  hierarch(0.50, 0.015, 0, '#464655');
  hierarch(0.25, 0.142, -0.06, '#4e4b59');
  hierarch(0.75, 0.164, 0.05, '#4b4c5d');

  polygon(ctx, '#aa9e81', [[0.345, 0.77], [0.645, 0.77], [0.685, 0.872], [0.615, 0.946], [0.354, 0.918]]);
  polygon(ctx, '#d3c3a2', [[0.382, 0.693], [0.618, 0.693], [0.617, 0.883], [0.378, 0.883]]);
  polygon(ctx, '#996152', [[0.355, 0.703], [0.424, 0.638], [0.601, 0.64], [0.641, 0.709]]);
  polygon(ctx, '#d9cdb5', [[0.467, 0.662], [0.467, 0.566], [0.529, 0.566], [0.529, 0.663]]);
  oval(ctx, 0.499, 0.566, 0.036, 0.04, '#9a5d50');
  for (const x of [0.412, 0.584]) {
    polygon(ctx, '#dbccb6', [[x - 0.021, 0.651], [x - 0.021, 0.606], [x + 0.021, 0.606], [x + 0.021, 0.651]]);
    oval(ctx, x, 0.607, 0.026, 0.024, '#a15f4e');
  }
  for (const x of [0.412, 0.499, 0.584]) {
    const y = x === 0.499 ? 0.517 : 0.577;
    stroke(ctx, '#ead4a6', 0.004, [[x, y - 0.023], [x, y + 0.010]]);
    stroke(ctx, '#ead4a6', 0.004, [[x - 0.009, y - 0.013], [x + 0.009, y - 0.013]]);
  }
  oval(ctx, 0.498, 0.811, 0.038, 0.060, '#696054');
  ctx.fillStyle = '#696054';
  ctx.fillRect(0.460, 0.811, 0.076, 0.068);
  polygon(ctx, '#e1d5b9', [[0.289, 0.835], [0.414, 0.802], [0.447, 0.865], [0.319, 0.907]]);
  for (let i = 0; i < 3; i++) {
    stroke(ctx, '#8c7d68', 0.004, [[0.322 + i * 0.004, 0.852 + i * 0.011], [0.407 + i * 0.004, 0.833 + i * 0.011]]);
  }
}

function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  for (const [name, draw] of Object.entries({ icon: mosaic, ribbon, palmette, rosette: (tile) => {
    tile.fillStyle = green;
    tile.fillRect(0, 0, 1, 1);
    flower(tile, 0.5, 0.5, 0.48);
  } })) {
    const [x, y, w, h] = patches[name];
    ctx.setTransform(w, 0, 0, h, x, y);
    draw(ctx);
  }
  const [x, y, w, h] = patches.sign;
  ctx.resetTransform();
  ctx.fillStyle = '#c9c1ae';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#8c7143';
  ctx.font = 'bold 67px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('СИНОДАЛНА ПАЛАТА', x + w / 2, y + h / 2 + 5, w * 0.94);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function ceramics() {
  const positions = [], normals = [], uv = [], indices = [];
  function tile(f, name, u, z, w, h, out, shape) {
    const left = u - w / 2;
    const points = shape ?? [[left, z], [left + w, z], [left + w, z + h], [left, z + h]];
    const [x, y, width, height] = patches[name];
    const from = positions.length / 3;
    for (const [a, b] of points) {
      positions.push(...f.point(a, out), b);
      normals.push(...f.n, 0);
      uv.push((x + 0.5 + (a - left) / w * (width - 1)) / SIZE, 1 - (y + height - 0.5 - (b - z) / h * (height - 1)) / SIZE);
    }
    const polygon = points.map(([a, b]) => new THREE.Vector2(a, b));
    for (const face of THREE.ShapeUtils.triangulateShape(polygon, [])) indices.push(...face.map((index) => from + index));
  }
  function build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.65 }));
  }
  return { tile, build };
}
