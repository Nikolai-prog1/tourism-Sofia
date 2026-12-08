import * as THREE from 'three';
import { Parts } from './kit.js';

function frontShape(shape, centered = true) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  geometry.rotateX(Math.PI / 2).translate(0, 0.5, centered ? -0.5 : 0);
  return geometry;
}

const opening = new THREE.Shape();
opening.moveTo(-0.5, 0);
opening.lineTo(0.5, 0);
opening.lineTo(0.5, 0.64);
opening.absellipse(0, 0.64, 0.5, 0.36, 0, Math.PI);
opening.closePath();

const archivolt = new THREE.Shape();
archivolt.absarc(0, 0, 0.5, Math.PI, 0, true);
archivolt.lineTo(0.38, 0);
archivolt.absarc(0, 0, 0.38, 0, Math.PI, false);
archivolt.closePath();

export const forms = {
  box: new THREE.BoxGeometry(1, 1, 1),
  opening: frontShape(opening),
  archivolt: frontShape(archivolt, false),
  column: new THREE.CylinderGeometry(0.44, 0.5, 1, 12).rotateX(Math.PI / 2),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  cupola: new THREE.SphereGeometry(0.5, 14, 8, 0, 2 * Math.PI, 0, Math.PI / 2)
    .rotateX(Math.PI / 2).scale(1, 1, 2),
};

const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.83 }));
  return materials.get(color);
}

export function photoModel(footprint, project, bearing) {
  if (!footprint.rings?.[0]?.length) return null;
  const [ox, oy] = project(footprint.at);
  const angle = -THREE.MathUtils.degToRad(bearing);
  const c = Math.cos(angle), s = Math.sin(angle);
  const rings = footprint.rings.map((ring) => ring.map((point) => {
    const [x, y] = project(point);
    return [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
  }));
  const parts = new Parts({});
  const walls = [];
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = ring[i - 1], [u, v] = ring[i];
      const dx = u - x, dy = v - y;
      const length = Math.hypot(dx, dy);
      if (length < 0.22) continue;
      const { t, n } = parts.wall([x, y], [u, v]);
      walls.push({ x: (x + u) / 2, y: (y + v) / 2, ux: t[0], uy: t[1],
        nx: n[0], ny: n[1], angle: Math.atan2(dy, dx), length });
    }
  }
  const group = new THREE.Group();
  group.rotation.z = angle;
  const transform = new THREE.Matrix4();
  const scale = new THREE.Vector3();

  function shade(color) {
    parts.materials[color] ??= material(color);
    return color;
  }

  function put(form, tint, [x, y, z], [width, depth, height], direction = 0) {
    transform.makeRotationZ(direction);
    transform.scale(scale.set(width, depth, height)).setPosition(x, y, z);
    parts.add(shade(tint), form, transform.clone());
  }

  return {
    group, walls, rings,
    put,
    face(wall, geometry, color, along, z, width, depth, height, proud = 0.04) {
      const x = wall.x + along * wall.ux + proud * wall.nx;
      const y = wall.y + along * wall.uy + proud * wall.ny;
      put(geometry, color, [x, y, z], [width, depth, height], wall.angle);
    },
    frontAt(x) {
      const depths = [];
      const ring = rings[0];
      for (let i = 1; i < ring.length; i++) {
        const [u, v] = ring[i - 1], [a, b] = ring[i];
        if ((u <= x && a > x) || (a <= x && u > x)) depths.push(v + (b - v) * (x - u) / (a - u));
      }
      return depths.length ? Math.max(...depths) : null;
    },
    body(height, wall, roof) {
      parts.prism(shade(wall), rings, 0, height - 0.04);
      parts.prism(shade(roof), rings, height - 0.04, 0.04);
    },
    hipRoof(x, y, z, width, depth, rise, color) {
      const ridgeWidth = width * (width >= depth ? 0.64 : 0.16);
      const ridgeDepth = depth * (width >= depth ? 0.16 : 0.64);
      parts.hip(shade(color), x, y, z, width, depth, rise, ridgeWidth, ridgeDepth);
    },
    finish() {
      group.add(parts.build());
      return group;
    },
  };
}
