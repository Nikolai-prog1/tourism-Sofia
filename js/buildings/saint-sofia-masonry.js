// Тухлена зидария с непрекъснати фуги. Прозорците са прорязани в зида,
// а рамките, решетките и клиновидните тухли са отделна геометрия.
import * as THREE from 'three';
import { spread } from './kit.js?v=6785295';

export function brickSurface(material) {
  const prior = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-sofia-masonry';
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSofiaBrick; varying vec3 vSofiaNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSofiaBrick = position; vSofiaNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSofiaBrick;
varying vec3 vSofiaNormal;
float sofiaRand(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031,0.1099,0.1051));
  q += dot(q,q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 sofiaCourse(vec2 p, vec3 tint) {
  float row = floor(p.y / .105);
  float seed = sofiaRand(vec2(row,7.3));
  vec2 q = vec2(p.x / .306 + .5 * mod(row,2.0) + (seed - .5) * .19, p.y / .105);
  vec2 c = floor(q);
  vec2 edge = abs(fract(q) - .5);
  vec2 aa = clamp(fwidth(q),vec2(.004),vec2(.89));
  float hJoint = smoothstep(.44 - aa.y * .28,.45 + aa.y * .45,edge.y);
  float vJoint = smoothstep(.461 - aa.x * .27,.474 + aa.x * .38,edge.x);
  float joint = max(hJoint,vJoint);
  float fade = 1.0 - smoothstep(.29,.83,max(aa.x,aa.y));
  float variety = sofiaRand(c + vec2(3.2,17.1));
  float chipped = sofiaRand(c + vec2(77.9,8.2));
  vec3 clay = tint * mix(.77,1.22,variety) * mix(vec3(.94,.83,.72),vec3(1.03,1.13,1.19),chipped);
  vec3 mortar = tint * vec3(1.27,1.41,1.51);
  float under = smoothstep(.29,.44,fract(q.y)) * (1.-smoothstep(.41,.49,fract(q.y)));
  vec3 nearColor = mix(clay * (1.-.084 * under),mortar,joint * .91);
  return mix(tint * 1.025,nearColor,fade);
}
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 n = abs(normalize(vSofiaNormal));
  float w = n.y / max(.0001,n.x+n.y);
  float blotch = wNoise(vSofiaBrick*.31)*.72 + wNoise(vSofiaBrick*1.41)*.28;
  float repaired = smoothstep(.62,.741,blotch);
  vec3 tone = diffuseColor.rgb * mix(vec3(.94,.91,.89),vec3(1.14,1.22,1.26),repaired * .59);
  vec3 mx = sofiaCourse(vSofiaBrick.xz,tone);
  vec3 my = sofiaCourse(vSofiaBrick.yz,tone);
  diffuseColor.rgb = mix(tone,mix(my,mx,smoothstep(.33,.67,w)),1.0 - smoothstep(.53,1.0,n.z));
}
`);
  };
}

export function arched(u,z,width,height,options = {}) {
  const rise = options.rise ?? width / 2;
  const left = u - width / 2, right = u + width / 2;
  const spring = z + height - rise;
  const radius = (width * width / 4 + rise * rise) / (2 * rise);
  const cz = z + height - radius;
  const span = Math.asin(width / (2 * radius));
  const top = x => cz + Math.sqrt(Math.max(0,radius ** 2 - (x - u) ** 2));
  return { u,z,width,height,left,right,spring,cz,radius,span,top, door:options.door, blind:options.blind, wide:options.wide ?? 0.26 };
}

export function segmentLight(u,z,width,top) {
  return { u,z,width,left:u - width / 2,right:u + width / 2,top };
}

function openingOutline(o) {
  return [[o.left,o.z],[o.right,o.z],
    ...spread(o.right,o.left,23).map(x => [x,o.top(x)])];
}

export function circle(u,z,r) {
  return Array.from({ length:36 },(_,i) => {
    const t = i * Math.PI / 18;
    return [u + r * Math.cos(t),z + r * Math.sin(t)];
  });
}

export function wall(f, outline, openings = [], round = []) {
  const holes = [...openings.map(openingOutline),...round.map(([u,z,r]) => circle(u,z,r))];
  f.panel('masonry',outline,-0.41,0.41,0,holes);
}

function radialBricks(f, u, z, radius, from, to, width, offset = 0.031) {
  const n = Math.max(6,Math.ceil((to - from) * (radius + width / 2) / 0.104));
  const point = (r,a) => [u + r * Math.cos(a),z + r * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = THREE.MathUtils.lerp(from,to,(i + 0.06) / n), b = THREE.MathUtils.lerp(from,to,(i + 0.94) / n);
    const r = radius + width * (0.95 + 0.05 * Math.sin(i * 5.37));
    const mat = i % 9 === 3 ? 'archLight' : i % 5 === 2 ? 'archDark' : 'archBrick';
    f.panel(mat,[point(radius,a),point(r,a),point(r,b),point(radius,b)],-0.017,offset);
  }
  for (let i = 0; i < n; i++) {
    const a = THREE.MathUtils.lerp(from,to,(i + 0.07) / n), b = THREE.MathUtils.lerp(from,to,(i + 0.94) / n);
    const r = radius + width;
    f.panel('archDark',[point(r,a),point(r + 0.056,a),point(r + 0.056,b),point(r,b)],0,0.019);
  }
}

export function bar(f,mat,u0,o,z0,u1,z1,w,d) {
  const dx = u1 - u0, dz = z1 - z0, length = Math.hypot(dx,dz);
  if (length < 0.001) return;
  const m = f.matrix((u0 + u1) / 2,o,(z0 + z1) / 2);
  m.multiply(new THREE.Matrix4().makeRotationY(Math.atan2(dx,dz)));
  f.parts.add(mat,unitBox,m.scale(new THREE.Vector3(w,d,length)));
}
const unitBox = new THREE.BoxGeometry(1,1,1);

function frame(f,o,bottom,plane) {
  const width = o.width, topSamples = spread(o.left + 0.035,o.right - 0.035,23);
  const peak = topSamples.reduce((a,b) => o.top(a) >= o.top(b) ? a : b);
  const light = (a,b) => bar(f,'sash',a,plane,o.top(a) - 0.042,b,o.top(b) - 0.042,0.069,0.12);
  for (let i = 1; i < topSamples.length; i++) light(topSamples[i - 1],topSamples[i]);
  for (const x of [o.left + 0.044,o.right - 0.044]) {
    f.box('sash',x,plane,bottom,0.079,0.115,o.top(x) - bottom - 0.031);
  }
  f.box('sash',o.u,plane,bottom,width,0.124,0.077);
  // Вертикалите и хоризонталите свършват в арката, без да застъпват тухлите.
  const columns = Math.max(3,Math.round(width / 0.216));
  const rhol = (lo,hi,z) => {
    if (o.top(lo) >= z) return lo;
    for (let i = 0; i < 13; i++) {
      const m = (lo + hi) / 2;
      if (o.top(m) < z) lo = m; else hi = m;
    }
    return hi;
  };
  for (let i = 1; i < columns; i++) {
    const x = o.left + i * width / columns;
    const h = o.top(x) - bottom - 0.052;
    if (h > 0.05) f.box('sash',x,plane,bottom + 0.023,0.051,0.097,h);
  }
  const height = o.top(peak)-bottom;
  const pitch = height / Math.max(3,Math.round(height / 0.236));
  for (let z = bottom + pitch; z < o.top(peak) - 0.083; z += pitch) {
    const a = rhol(o.left + 0.025,peak,z), b = rhol(o.right - 0.025,peak,z);
    if (b - a > 0.035) f.box('sash',(a + b) / 2,plane + 0.025,z,b - a,0.074,0.041);
  }
}

function doorLeaves(f,o,threshold,out) {
  const doorW = o.width - 0.16, each = doorW / 2 - 0.027;
  const height = threshold - o.z;
  f.box('doorStone',o.u,out,threshold - 0.054,doorW + 0.385,0.49,0.185);
  f.box('sill',o.u,out + 0.07,threshold + 0.13,doorW + 0.52,0.58,0.089);
  for (const s of [-1,1]) {
    f.box('doorStone',o.u + s * (doorW / 2 + 0.069),out,o.z,0.196,0.384,height);
    f.box('sill',o.u + s * (doorW / 2 + 0.135),out + 0.11,o.z,0.071,0.255,height + 0.022);
    const u = o.u + s * (each / 2 + 0.015);
    f.box('wood',u,out - 0.024,o.z + 0.015,each,0.17,height - 0.067);
    f.box('woodTrim',u,out + 0.071,o.z + 0.066,each - 0.14,0.042,0.173);
    for (const z of spread(o.z + 0.29,threshold - 0.58,5)) {
      const w = each - 0.25, h = (height - 0.85) / 5;
      f.box('woodTrim',u,out + 0.061,z,w,0.075,h);
      f.box('wood',u,out + 0.113,z + 0.044,w - 0.098,0.047,h - 0.083);
      f.box('woodTrim',u,out + 0.133,z + h * 0.39,w * 0.39,0.046,h * 0.24);
      if (w > 0.61) {
        for (const j of [-1,1]) f.box('brass',u + j * 0.076,out + 0.161,z + h * 0.45,0.033,0.038,0.045);
      }
    }
    const handle = o.u + s * 0.097;
    f.box('brass',handle,out + 0.113,o.z + 1.05,0.088,0.06,0.226);
    f.box('brass',handle + s * 0.073,out + 0.178,o.z + 1.165,0.194,0.076,0.041);
    for (const z of [0.34,height * 0.57,height - 0.27]) f.box('iron',u + s * each * 0.47,out + 0.064,o.z + z,0.076,0.079,0.152);
  }
}

export function dress(f,o) {
  const opening = openingOutline(o);
  f.panel(o.blind ? 'archDark' : 'glass',opening,-0.39,0.026);
  if (o.radius) {
    radialBricks(f,o.u,o.cz,o.radius,Math.PI / 2 - o.span,Math.PI / 2 + o.span,o.wide);
  }
  if (o.blind) return;
  const bottom = o.door ? o.spring : o.z;
  frame(f,o,bottom,-0.285);
  if (o.door) doorLeaves(f,o,bottom,-0.11);
  else f.box('sill',o.u,-0.11,o.z - 0.072,o.width + 0.139,0.428,0.075);
}

export function oculus(f,u,z,r) {
  f.panel('glass',circle(u,z,r),-0.37,0.025);
  radialBricks(f,u,z,r,0,2 * Math.PI,0.266);
  for (let i=0; i < 30; i++) {
    const t = i * 2 * Math.PI / 30, v = (i + 1) * 2 * Math.PI / 30;
    bar(f,'sash',u + (r - 0.041) * Math.cos(t),-0.24,z + (r - 0.041) * Math.sin(t),
      u + (r - 0.041) * Math.cos(v),z + (r - 0.041) * Math.sin(v),0.065,0.1);
  }
  f.panel('sash',circle(u,z,r * 0.22),-0.25,0.1);
  for (let i=0; i < 8; i++) {
    const t = i * Math.PI / 4;
    bar(f,'sash',u,-0.225,z,u + (r - 0.032) * Math.cos(t),z + (r - 0.032) * Math.sin(t),0.065,0.096);
  }
}
