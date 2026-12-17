// Фотограметрични модели (GLB с POSITION + COLOR_0 + индекси), поставени по data/scans.json.
// Минимален четец на GLB, без GLTFLoader: файловете се генерират от scripts/decimate_scan.py.
import * as THREE from 'three';

const srgbToLinear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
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
    return { array: new COMP[a.componentType](buf, binStart + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n), n, normalized: !!a.normalized };
  };
  const prim = json.meshes[0].primitives[0];
  return { pos: read(prim.attributes.POSITION), col: prim.attributes.COLOR_0 != null ? read(prim.attributes.COLOR_0) : null, idx: read(prim.indices) };
}

/** Зарежда един модел и го връща като група: начало = anchor, X изток, Y север, Z нагоре, в метри. */
export async function loadScan(s) {
  const buf = await fetch(s.file).then((r) => { if (!r.ok) throw new Error(`${s.file}: ${r.status}`); return r.arrayBuffer(); });
  const { pos, col, idx } = parseGlb(buf);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.array, 3));
  if (col) {
    // цветовете от сканирането са в sRGB, а three.js очаква линейни
    const c = new Float32Array((col.array.length / col.n) * 3);
    const k = col.normalized ? 1 / 255 : 1;
    for (let i = 0, j = 0; j < c.length; i += col.n, j += 3) {
      c[j] = srgbToLinear(col.array[i] * k);
      c[j + 1] = srgbToLinear(col.array[i + 1] * k);
      c[j + 2] = srgbToLinear(col.array[i + 2] * k);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.setIndex(new THREE.BufferAttribute(idx.array, 1));
  g.computeBoundingSphere();
  // светлината и сенките вече са в цветовете на снимките, затова без осветление
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: !!col, color: col ? 0xffffff : 0xcccccc, side: THREE.DoubleSide }));
  mesh.position.set(-s.anchor[0], -s.anchor[1], 0);
  const group = new THREE.Group();
  group.add(mesh);
  group.rotation.z = THREE.MathUtils.degToRad(s.yaw || 0);
  group.scale.setScalar(s.scale || 1);
  group.userData = { id: s.id, height: Math.round(pos.array.reduce((m, v, i) => (i % 3 === 2 && v > m ? v : m), 0)) };
  return group;
}
