import * as THREE from '../../vendor/three/three.module.js';

// Релефът и застъпването на керемидите се четат и при близък поглед отгоре.
function clayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const colors = ['#a26954', '#9c604d', '#a76e57', '#a16550', '#a9725a', '#9e6551'];
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 64 + row % 2 * 32, y = row * 32;
      const gradient = ctx.createLinearGradient(x, y, x + 64, y);
      gradient.addColorStop(0, '#845442');
      gradient.addColorStop(0.13, '#995f49');
      gradient.addColorStop(0.4, colors[(row * 7 + (col + 4) ** 2) % colors.length]);
      gradient.addColorStop(0.72, '#ac765e');
      gradient.addColorStop(1, '#945d47');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, 64, 32);
    }
    ctx.fillStyle = '#6f453566';
    ctx.fillRect(0, row * 32, 256, 2);
    ctx.fillStyle = '#db997435';
    ctx.fillRect(0, row * 32 + 2, 256, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glazing(P, x, y, zAt, horizontal, w = 0.71, d = 0.92) {
  const offsets = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const points = offsets.map(([a, b]) => {
    const u = x + (horizontal ? a : b), v = y + (horizontal ? b : a);
    return [u, v, zAt(u, v) + 0.10];
  });
  if (!horizontal) points.reverse();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  P.own('roofGlass', geometry, new THREE.Matrix4());
  for (let i = 0; i < 4; i++) P.rod('lead', points[i], points[(i + 1) % 4], 0.037);
}

function chimney(P, x, y, z, w, d, h) {
  P.box('lead', x, y, z - 0.22, w + 0.19, d + 0.18, 0.23);
  P.box('brick', x, y, z - 0.21, w, d, h + 0.21);
  P.box('stone', x, y, z + h, w + 0.10, d + 0.10, 0.095);
  P.box('shade', x, y, z + h + 0.095, w - 0.16, d - 0.15, 0.021);
}

export function roof(P, eaves, court, annexEaves, apseEaves) {
  const positions = [], uv = [], indices = [];
  const triangles = [];
  function slope(points, acrossX = true) {
    const from = positions.length / 3;
    for (const [x, y] of points) {
      uv.push((acrossX ? x : y) / 1.08, (acrossX ? y : x) / 2.12);
    }
    positions.push(...points.flat());
    const face = points.map(([x, y]) => new THREE.Vector2(x, y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(face, [])) {
      const turn = face[b].clone().sub(face[a]).cross(face[c].clone().sub(face[a]));
      indices.push(from + a, from + (turn > 0 ? b : c), from + (turn > 0 ? c : b));
      triangles.push([points[a], points[b], points[c]]);
    }
  }

  function planeAt(x, y) {
    let best = null, height = -Infinity;
    for (const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] of triangles) {
      const determinant = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(determinant) < 1e-6) continue;
      const uvAt = (u, v) => [
        ((u - ax) * (cy - ay) - (v - ay) * (cx - ax)) / determinant,
        ((bx - ax) * (v - ay) - (by - ay) * (u - ax)) / determinant,
      ];
      const [s, t] = uvAt(x, y);
      const z = az + s * (bz - az) + t * (cz - az);
      if (s < -1e-5 || t < -1e-5 || s + t > 1.00001 || z <= height) continue;
      height = z;
      best = (u, v) => {
        const [a, b] = uvAt(u, v);
        return az + a * (bz - az) + b * (cz - az);
      };
    }
    return best;
  }

  // Четири крила с общо било около открития двор. В северния скат врязваме покрива на ризалита.
  const [west, south, east, north] = court;
  const inner = [[west + 0.24, north - 0.24, eaves], [east - 0.24, north - 0.24, eaves],
    [east - 0.24, south + 0.24, eaves], [west + 0.24, south + 0.24, eaves]];
  const ridge = [[-7.9, 8.65, 18.12], [8.6, 8.65, 18.12], [8.6, -12.64, 16.22], [-7.9, -12.64, 16.22]];
  const nw = [-14.95, 18.59, eaves], ne = [15.70, 18.72, eaves];
  const se = [14.08, -17.58, eaves], sw = [-14.03, -16.78, eaves];
  const valley = [0.35, 10.60, 17.00], blade = [0.35, 15.25, 16.36];
  const westValley = [-5.45, 18.63, eaves], eastValley = [6.15, 18.67, eaves];
  // Северният скат завършва зад арката с мозайката и парапета на ризалита.
  const westNose = [-5.45, 19.08, 13.27], eastNose = [6.15, 19.10, 13.27];

  slope([nw, westValley, valley, eastValley, ne, ridge[1], ridge[0]]);
  slope([westValley, westNose, blade, valley], false);
  slope([valley, blade, eastNose, eastValley], false);
  slope([westNose, eastNose, blade]);
  slope([ne, [15.63, 12.10, eaves], [14.12, 12.10, eaves], se, ridge[2], ridge[1]], false);
  slope([se, [4.42, -17.58, eaves], [4.42, -16.78, eaves], sw, ridge[3], ridge[2]]);
  slope([sw, [-14.06, 11.74, eaves], [-14.89, 11.74, eaves], nw, ridge[0], ridge[3]], false);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    slope([ridge[i], ridge[next], inner[next], inner[i]], i % 2 === 0);
    P.rod('ridge', ridge[i], ridge[next], 0.115);
    P.rod('lead', inner[i], inner[next], 0.075);
  }
  for (const [a, b] of [[nw, ridge[0]], [ne, ridge[1]], [se, ridge[2]], [sw, ridge[3]], [blade, valley]]) {
    P.rod('ridge', a, b, 0.093);
  }
  for (const eave of [westValley, eastValley]) P.rod('lead', eave, valley, 0.05);

  const annex = [[-20.75, -22.61, annexEaves], [-10.47, -22.61, annexEaves],
    [-10.47, -9.34, annexEaves], [-20.72, -9.34, annexEaves]];
  const annexRidge = [[-15.56, -18.3, annexEaves + 2.24], [-15.56, -13.6, annexEaves + 2.24]];
  slope([annex[0], annex[1], annexRidge[0]]);
  slope([annex[1], annex[2], annexRidge[1], annexRidge[0]], false);
  slope([annex[2], annex[3], annexRidge[1]]);
  slope([annex[3], annex[0], annexRidge[0], annexRidge[1]], false);
  P.rod('ridge', ...annexRidge, 0.086);

  const apse = [[13.52, -11.42, apseEaves], [14.82, -11.42, apseEaves], [16.51, -9.70, apseEaves],
    [16.56, -6.86, apseEaves], [14.88, -4.74, apseEaves], [13.52, -4.74, apseEaves]];
  const apsePeak = [13.52, -8.13, apseEaves + 1.72];
  for (let i = 1; i < apse.length; i++) slope([apse[i - 1], apse[i], apsePeak], false);

  // Прозорците и обшивките стъпват в равнината на съответния скат.
  for (const [x, y, horizontal, w, d] of [
    ...[-12.6, -8.1, 8.3, 12.1].map((x) => [x, 16.75, true]),
    ...[-2.25, -1.32, 2.04, 2.98].map((x) => [x, 17.63, true, 0.73, 0.81]),
    ...[-8.2, -1.6, 2.3].map((x) => [x, -15.62, true]),
    ...[-3.6, 1.74, 6.1].map((y) => [-12.86, y, false, 0.74, 0.95]),
    ...[-2.28, 4.1, 8.1].map((y) => [12.9, y, false]),
  ]) {
    const zAt = planeAt(x, y);
    if (zAt) glazing(P, x, y, zAt, horizontal, w, d);
  }
  for (const [x, y, w, d, h] of [
    [-10.95, -14.2, 0.65, 0.59, 1.08], [-8.92, 0.2, 0.55, 0.64, 0.62],
    [11.52, 14.82, 0.58, 0.74, 1.01], [7.05, -11.1, 0.67, 0.53, 0.66],
    [-18.83, -18.7, 0.65, 0.60, 0.61],
  ]) {
    const zAt = planeAt(x, y);
    if (zAt) chimney(P, x, y, zAt(x, y), w, d, h);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: clayTexture(), roughness: 0.88 }));
}
