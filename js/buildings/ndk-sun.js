// „Слънце“ на Георги Чапкънов. Диаметър около 6,4 м, класове 2,60 и 1,80 м.
// Размери от ndk.bg/bg/istoria, силует и профил по въздушен кадър 0:06.
// Всички координати са в рамката на фасадата: u, отстъп, височина.
import * as THREE from '../../vendor/three/three.module.js';

const TAU = Math.PI * 2;
const LONG = 2.6;
const SHORT = 1.8;
const ROOT = 0.6; // класовете започват под диска: при 2,60 м релефът е 6,4 м, както е измерен по снимката
const pipe = new THREE.CylinderGeometry(1,1,1,4,1,true);
const seed = new THREE.SphereGeometry(1,5,3);

function stick(f, mat, a, b, r, depth = r) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());
  f.parts.add(mat,pipe,f.matrix(0,0,0).multiply(
    new THREE.Matrix4().compose(start.lerp(end,0.5),q,new THREE.Vector3(r,delta.length(),depth)),
  ));
}

// Класът има плоски осили и отделни продълговати зърна с остър връх.
function kernel(f, mat, base, tip, wide, thick) {
  const a = new THREE.Vector3(...base), b = new THREE.Vector3(...tip), d = b.clone().sub(a);
  const bend = Math.atan2(d.x,d.z);
  const c = a.lerp(b,0.49);
  const m = f.matrix(c.x,c.y,c.z);
  m.multiply(new THREE.Matrix4().makeRotationY(bend));
  f.parts.add(mat,seed,m.scale(new THREE.Vector3(wide,thick,d.length() * 0.55)));
}

function ear(f,u,o,z,angle,length,width,bend,shade,index) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (r,v,depth) => [u + r * c - v * s,o + depth,z + r * s + v * c];
  const y = t => Math.sin(t * 0.65) * bend;
  const r = t => ROOT + length * t;
  const stem = [0,0.29,0.59,0.81,1];
  for (let i = 1; i < stem.length; i++) {
    const a = stem[i - 1], b = stem[i];
    stick(f,shade,at(r(a),y(a),0.17 * a),at(r(b),y(b),0.17 * b),0.061 - 0.028 * a,0.045);
  }
  for (const sign of [-1,1]) {
    const count = Math.round(length * 4.65);
    const scale = width * (sign === -1 ? 0.84 : 1);
    for (let k = 0; k < count; k++) {
      const t = 0.21 + 0.712 * k / count + sign * 0.009;
      const taper = Math.sin((t - 0.1) / 0.93 * Math.PI) * 0.6 + 0.4;
      const v = y(t);
      const color = (k + index + sign) % 4 === 0 ? 'bronzeLight' : shade;
      const p = at(r(t),v + sign * 0.018,0.16 * t + 0.027);
      const q = at(r(t) + 0.188, v + sign * scale * 0.82 * taper, 0.202 * t + 0.057);
      kernel(f,color,p,q,0.062 * taper + 0.02,0.049);
      const end = at(r(t) + 0.275,v + sign * scale * 1.07 * taper,0.227 * t + 0.06);
      stick(f,color,q,end,0.016,0.013);
    }
    const a = at(r(0.69),y(0.69) + sign * 0.078,0.039);
    const b = at(r(0.94),y(0.94) + sign * width * 0.79,0.098);
    stick(f,'bronzeDark',a,b,0.027);
  }
}

function bowl(f,u,o,z) {
  // Дъното е отдръпнато от ръба. Видимата повърхност е непрекъсната.
  const profile = [
    [0.002,0.013],[0.12,0.015],[0.29,0.034],[0.44,0.064],[0.55,0.11],
    [0.66,0.167],[0.76,0.238],[0.835,0.308],[0.889,0.381],[0.911,0.429],[0.926,0.453],
    [0.95,0.467],[0.971,0.463],[0.988,0.438],[0.99,0.412],[0.98,0.376],[0.959,0.351],
    [0.904,0.307],[0.847,0.255],[0.799,0.159],[0.702,0.08],
  ];
  const sides = 80;
  const positions = [], indices = [];
  for (const [j,[r,depth]] of profile.entries()) {
    for (let i = 0; i < sides; i++) {
      const t = i / sides * TAU;
      const wobble = j > 1 && j < 11 ? r * r * 0.0025 * Math.sin(17 * t + r * 17) : 0;
      positions.push(r * Math.cos(t),depth + wobble,r * Math.sin(t));
      if (j) {
        const a = (j - 1) * sides + i, b = (j - 1) * sides + (i + 1) % sides;
        indices.push(a,b,a + sides,b,b + sides,a + sides);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Отделни материални ленти със същите непрекъснати нормали.
  const span = 6 * sides;
  for (const [mat,from,to] of [['bronze',0,10],['bronzeLight',10,14],['bronzeDark',14,profile.length - 1]]) {
    const part = new THREE.BufferGeometry();
    part.setAttribute('position',g.attributes.position);
    part.setAttribute('normal',g.attributes.normal);
    part.setIndex(indices.slice(from * span,to * span));
    f.parts.own(mat,part,f.matrix(u,o,z));
  }
  g.dispose();
}

export function bronzeSun(f,u,o,z) {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const t = i / n * TAU + Math.PI / 2;
    const k = i % 2 ? -1 : 1;
    ear(f,u,o + 0.12,z,t,LONG,0.193,k * 0.073,'bronze',i);
    ear(f,u,o + 0.07,z,t + Math.PI / n,SHORT,0.23,-k * 0.052,'bronzeDark',i);
    ear(f,u,o - 0.031,z,t + 0.083,SHORT * 0.92,0.13,k * 0.074,'bronze',i);
  }
  bowl(f,u,o + 0.25,z);
}
