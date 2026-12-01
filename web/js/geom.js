// Обща геометрия: контур (lon/lat) → THREE.Shape в метри и екструзия с линии на етажите.
import * as THREE from 'three';

const R = 6378137;
const D2R = Math.PI / 180;

/** Web Mercator в метри (точна за ъгли; мащабът се коригира с cos(lat) на началото). */
export function makeProjector(originLon, originLat) {
  const k = Math.cos(originLat * D2R); // мащаб на Меркатор в точката → реални метри
  const ox = R * originLon * D2R;
  const oy = R * Math.log(Math.tan(Math.PI / 4 + (originLat * D2R) / 2));
  return ([lon, lat]) => [
    (R * lon * D2R - ox) * k,
    (R * Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2)) - oy) * k,
  ];
}

export function ringsToShape(rings, project) {
  const toVec = (ring) => {
    const pts = ring.map((c) => new THREE.Vector2(...project(c)));
    if (pts.length > 1 && pts[0].equals(pts[pts.length - 1])) pts.pop();
    return pts;
  };
  const shape = new THREE.Shape(toVec(rings[0]));
  for (const hole of rings.slice(1)) shape.holes.push(new THREE.Path(toVec(hole)));
  return shape;
}

/** Екструзия + ръбове + хоризонтална линия на всеки етаж. Връща Group с височина 1:1 по z. */
export function extrudeBuilding(rings, project, { height, floors, floorHeight }, mats) {
  const shape = ringsToShape(rings, project);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 });
  const mesh = new THREE.Mesh(geom, mats.fill);
  const group = new THREE.Group();
  group.add(mesh);

  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), mats.edge);
  group.add(edges);

  if (floors > 1) {
    const outer = shape.getPoints();
    const pos = [];
    for (let f = 1; f < floors; f++) {
      const z = f * floorHeight;
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i], b = outer[(i + 1) % outer.length];
        pos.push(a.x, a.y, z, b.x, b.y, z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    group.add(new THREE.LineSegments(g, mats.floor));
  }
  group.userData.mesh = mesh;
  return group;
}

export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
