// Фотограметрични модели (GLB с POSITION + COLOR_0 + индекси), поставени по data/scans.json.
// Минимален четец на GLB, без GLTFLoader: файловете се генерират от scripts/decimate_scan.py.
import * as THREE from '../vendor/three/three.module.js';
import { fetchAgain } from './retry.js?v=5b881977';

const srgbToLinear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
// При 8-битов цвят има само 256 различни стойности на канал.
const linearByte = Float32Array.from({ length: 256 }, (_, i) => srgbToLinear(i * (1 / 255)));
const COMP ={ 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function parseGlb(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('не е GLB');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const read = (i) => {
    const a = json.accessors[i];
    const v = json.bufferViews[a.bufferView];
    const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    return { min: a.min, max: a.max, array: new COMP[a.componentType](buf, binStart + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n), n, normalized: !!a.normalized };
  };
  const prim = json.meshes[0].primitives[0];
  return { pos: read(prim.attributes.POSITION), col: prim.attributes.COLOR_0 != null ? read(prim.attributes.COLOR_0) : null, idx: read(prim.indices) };
}

/** Зарежда един модел и го връща като група: начало = anchor, X изток, Y север, Z нагоре, в метри. */
export async function loadScan(s) {
  const buf = await fetchAgain(s.version ? `${s.file}?v=${s.version}` : s.file).then((r) => { if (!r.ok) throw new Error(`${s.file}: ${r.status}`); return r.arrayBuffer(); });
  const { pos, col, idx } = parseGlb(buf);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.array, 3));
  if (col) {
    // цветовете от сканирането са в sRGB, а three.js очаква линейни
    const c = new Float32Array((col.array.length / col.n) * 3);
    const bytes = col.normalized && col.array instanceof Uint8Array;
    const k = col.normalized ? 1 / 255 : 1;
    for (let i = 0, j = 0; j < c.length; i += col.n, j += 3) {
      for (let channel = 0; channel < 3; channel++) {
        const value = col.array[i + channel];
        c[j + channel] = bytes ? linearByte[value] : srgbToLinear(value * k);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.setIndex(new THREE.BufferAttribute(idx.array, 1));
  // GLB вече съдържа границите на POSITION. Същата сфера като в
  // computeBoundingSphere(), без второ обхождане за границите.
  if (pos.min && pos.max) {
    const center = new THREE.Vector3().fromArray(pos.min).add(new THREE.Vector3().fromArray(pos.max)).multiplyScalar(0.5);
    let radiusSq = 0;
    for (let i = 0; i < pos.array.length; i += 3) {
      const x = pos.array[i] - center.x, y = pos.array[i + 1] - center.y, z = pos.array[i + 2] - center.z;
      radiusSq = Math.max(radiusSq, x * x + y * y + z * z);
    }
    g.boundingSphere = new THREE.Sphere(center, Math.sqrt(radiusSq));
  } else g.computeBoundingSphere();
  // светлината и сенките вече са в цветовете на снимките, затова без осветление
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: !!col, color: col ? 0xffffff : 0xcccccc, side: THREE.DoubleSide }));
  mesh.position.set(-s.anchor[0], -s.anchor[1], 0);
  const group = new THREE.Group();
  group.add(mesh);
  group.rotation.z = THREE.MathUtils.degToRad(s.yaw || 0);
  group.scale.setScalar(s.scale || 1);
  let height = Math.max(0, pos.max?.[2] ?? 0);
  if (!pos.max) {
    for (let i = 2; i < pos.array.length; i += 3) height = Math.max(height, pos.array[i]);
  }
  group.userData = { id: s.id, height: Math.round(height) };
  return group;
}
