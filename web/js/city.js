// Околните сгради от кадастъра: стени с прозорци по етажите, фасади в няколко топли тона
// и покриви. Всичко е слято в две геометрии, за да е леко за 4000+ сгради.
import * as THREE from 'three';

const FACADES = ['#EFE6D8', '#E9DCC6', '#F1E3D3', '#E4DED6', '#EDE1C4', '#E8D5CB', '#DCD9D2'];
const ROOF_FLAT = ['#8E8A89', '#9A9590', '#85837F'];
const ROOF_TILE = ['#9E6350', '#93604F', '#A86E5A'];
const BAY = 3.4;    // ширина на едно прозоречно поле, м
const FLOOR = 3;    // височина на етаж, м

function facadeTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#e2dcd6'; g.fillRect(0, 60, 64, 4);          // междуетажен корниз
  g.fillStyle = '#5c6470'; g.fillRect(18, 14, 28, 34);        // прозорец
  g.fillStyle = '#8b96a3'; g.fillRect(20, 16, 11, 30);        // отблясък в стъклото
  g.fillStyle = '#f4f1ec'; g.fillRect(31, 14, 2, 34);         // каса
  g.fillStyle = '#d9d2ca'; g.fillRect(16, 48, 32, 3);         // подпрозоречна плоча
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * @param {{h:number,f:number,r:number[][][]}[]} context  сградите от hramove_context.json
 * @param {(lonlat:number[]) => number[]} project  lon/lat → метри в сцената
 */
export function buildCity(context, project) {
  const wall = { pos: [], uv: [], col: [], idx: [] };
  const roof = { pos: [], col: [], idx: [] };
  const c = new THREE.Color();

  for (const b of context) {
    const ring = b.r[0].map(project);
    if (ring.length > 1) {
      const [a, z] = [ring[0], ring[ring.length - 1]];
      if (a[0] === z[0] && a[1] === z[1]) ring.pop();
    }
    if (ring.length < 3) continue;
    const H = Math.max(b.h, 3);
    const floors = Math.max(1, b.f || Math.round(H / FLOOR));
    const seed = hash(b.r[0][0].join(','));
    c.set(FACADES[seed % FACADES.length]);

    // стени: u = поле от BAY м, v = етаж
    let acc = 0;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 0.05) continue;
      const k = wall.pos.length / 3;
      wall.pos.push(p[0], p[1], 0, q[0], q[1], 0, q[0], q[1], H, p[0], p[1], H);
      const u0 = acc / BAY, u1 = (acc + len) / BAY;
      wall.uv.push(u0, 0, u1, 0, u1, floors, u0, floors);
      for (let j = 0; j < 4; j++) wall.col.push(c.r, c.g, c.b);
      wall.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      acc += len;
    }

    // покрив: ниските сгради с керемиди, високите с плосък сив покрив
    c.set(floors <= 3 ? ROOF_TILE[seed % 3] : ROOF_FLAT[seed % 3]);
    const pts = ring.map(([x, y]) => new THREE.Vector2(x, y));
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    const k = roof.pos.length / 3;
    for (const [x, y] of ring) { roof.pos.push(x, y, H); roof.col.push(c.r, c.g, c.b); }
    for (const t of tris) roof.idx.push(k + t[0], k + t[1], k + t[2]);
  }

  const group = new THREE.Group();
  const gw = new THREE.BufferGeometry();
  gw.setAttribute('position', new THREE.Float32BufferAttribute(wall.pos, 3));
  gw.setAttribute('uv', new THREE.Float32BufferAttribute(wall.uv, 2));
  gw.setAttribute('color', new THREE.Float32BufferAttribute(wall.col, 3));
  gw.setIndex(wall.idx);
  gw.computeVertexNormals();
  group.add(new THREE.Mesh(gw, new THREE.MeshStandardMaterial({ vertexColors: true, map: facadeTexture(), roughness: 0.95, side: THREE.DoubleSide })));

  const gr = new THREE.BufferGeometry();
  gr.setAttribute('position', new THREE.Float32BufferAttribute(roof.pos, 3));
  gr.setAttribute('color', new THREE.Float32BufferAttribute(roof.col, 3));
  gr.setIndex(roof.idx);
  gr.computeVertexNormals();
  group.add(new THREE.Mesh(gr, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
  return group;
}
