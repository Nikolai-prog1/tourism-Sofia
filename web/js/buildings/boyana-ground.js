// Каменна основа и тясна ивица терен край зидовете на Боянската църква.
import * as THREE from '../../vendor/three/three.module.js';

const soil = new THREE.Color('#928771');
const grass = new THREE.Color('#929a7d');
const stone = ['#8c7864', '#a1927d', '#746653', '#998772', '#887762'].map((color) => new THREE.Color(color));
const falloff = [1, 0.64, 0.27, 0];
const opacity = [1, 0.91, 0.55, 0];

function outward(a, b) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
}

function profile(ring) {
  const offsets = ring.map((point, i) => {
    const [ax, ay] = outward(ring.at(i - 1), point);
    const [bx, by] = outward(point, ring[(i + 1) % ring.length]);
    const scale = 1 / (1 + ax * bx + ay * by);
    return [(ax + bx) * scale, (ay + by) * scale];
  });
  return ring.flatMap(([x, y], i) => {
    const j = (i + 1) % ring.length;
    const [dx, dy] = [ring[j][0] - x, ring[j][1] - y];
    const count = Math.ceil(Math.hypot(dx, dy) / 0.65);
    return Array.from({ length: count }, (_, k) => {
      const t = k / count;
      const nx = THREE.MathUtils.lerp(offsets[i][0], offsets[j][0], t);
      const ny = THREE.MathUtils.lerp(offsets[i][1], offsets[j][1], t);
      return [x + t * dx, y + t * dy, nx, ny];
    });
  });
}

/**
 * Мрежите са в оста на сградата. Променят се само котите, когато пристигне по-подробен DEM.
 * userData.ground е за модел, построен в отделна нишка: model-builder.js вика функцията пак на страницата.
 */
export function fitChurchTerrain(model, outline, entrance) {
  model.userData.ground = { outline, entrance };
  const body = model.children[0];
  body.updateMatrix();
  const points = profile(outline);
  const approach = new THREE.Vector3(entrance.x - 0.60, entrance.y, 0).applyMatrix4(body.matrix);
  const distances = [0, 0.85, 1.85, 3.15];
  const apron = points.map(([x, y, nx, ny]) => distances.map((d) =>
    new THREE.Vector3(x + nx * d, y + ny * d, 0).applyMatrix4(body.matrix)));
  const ground = apron.map(() => distances.map(() => 0));
  const grades = apron.map(() => distances.map(() => 0));
  let terrainMesh, baseMesh;

  function mesh(name, rows, colorAt, wall = false) {
    const positions = [], colors = [], indices = [];
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length, offset = positions.length / 3;
      for (const k of [i, j]) {
        for (let row = 0; row < rows; row++) {
          const { x, y } = apron[k][wall ? 0 : row];
          positions.push(x, y, 0);
          colors.push(...colorAt(i, row).toArray(), wall ? 1 : opacity[row]);
        }
      }
      for (let row = 0; row < rows - 1; row++) {
        const a = offset + row, b = a + rows;
        if (wall) indices.push(a, b + 1, a + 1, a, b, b + 1);
        else indices.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: !wall, depthWrite: wall });
    const result = new THREE.Mesh(geometry, material);
    result.name = name;
    result.frustumCulled = false;
    result.receiveShadow = true;
    result.castShadow = wall;
    model.add(result);
    return result;
  }

  function update(mesh, rows, heightAt) {
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < points.length; i++) {
      for (let side = 0; side < 2; side++) {
        const k = (i + side) % points.length;
        for (let row = 0; row < rows; row++) {
          const index = (i * 2 + side) * rows + row;
          position.setZ(index, heightAt(k, row));
        }
      }
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.visible = true;
  }

  model.fitTerrain = (sample, centre) => {
    if (centre === 0) {
      if (terrainMesh) terrainMesh.visible = baseMesh.visible = false;
      return centre;
    }
    // Долното стъпало пред входа да стъпва на алеята. Общата кота запазва зидовете отвесни.
    const datum = (sample(approach.x, approach.y) ?? centre) - entrance.sill + 0.32;
    for (let i = 0; i < apron.length; i++) {
      for (let row = 0; row < distances.length; row++) {
        const { x, y } = apron[i][row];
        ground[i][row] = (sample(x, y) ?? centre) - datum;
      }
      // Без насип: терена е истинският, а цокълът слиза до него на всяка точка (вж. baseMesh).
      for (const [row, weight] of falloff.entries()) {
        grades[i][row] = ground[i][row] + (weight ? 0.035 : -0.07);
      }
    }
    terrainMesh ??= mesh('Терен край зидовете', distances.length, (i, row) =>
      soil.clone().lerp(grass, row / 3).multiplyScalar(0.94 + (i % 5) * 0.026));
    baseMesh ??= mesh('Каменен цокъл по релефа', 5, (i, row) => stone[(i * 13 + row * 3) % stone.length], true);
    update(terrainMesh, distances.length, (i, row) => grades[i][row]);
    update(baseMesh, 5, (i, row) => THREE.MathUtils.lerp(Math.min(-0.02, grades[i][0] - 0.16), 0.045, row / 4));
    return datum;
  };
}
