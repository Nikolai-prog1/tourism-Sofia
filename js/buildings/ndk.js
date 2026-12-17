// Национален дворец на културата. Северният вход гледа към площада.
// План в местни метри по КАИС (ref 92), котите са оценени по въздушните кадри
// на SpinningOnTheFly (Wikimedia Commons, 0:06, 0:16, 0:46 и 1:46).
import * as THREE from 'three';
import { Parts, bays, localPlan, outline, spread } from './kit.js?v=6785295';
import { bronzeSun } from './ndk-sun.js?v=6785295';

const AXIS = -7.4;
export const view = { bearing: 185, pitch: 59, maxZoom: 17.85 };
const PLINTH = 1.08;
const EAVES = 30.8;
const STEPS = [4.23, 8.11, 12.02, 16.19, 20.48, 24.62, 28.36];
const palette = {
  stone: '#cfcbc0', light: '#e5e0d4', trim: '#b8b2a7', base: '#9a968d',
  joint: '#969188', dirt: '#827a6e', pave: '#a19c92', planted: '#526443',
  frame: '#3e3938', seal: '#27282a', rail: { color: '#68696a', metalness: 0.47, roughness: 0.39 },
  reveal: '#5d554d',
  glass: { color: '#252a2d', metalness: 0.2, roughness: 0.24 },
  glassSky: { color: '#2c3336', metalness: 0.24, roughness: 0.25 },
  glassGray: { color: '#282b30', metalness: 0.22, roughness: 0.26 },
  glassWarm: { color: '#35312e', metalness: 0.22, roughness: 0.27 },
  copper: { color: '#647a70', metalness: 0.28, roughness: 0.57 },
  copperPale: { color: '#6e8376', metalness: 0.27, roughness: 0.61 },
  copperDark: { color: '#43564e', metalness: 0.28, roughness: 0.54 },
  roofFlat: '#777972',
  bronze: { color: '#4d4a3e', metalness: 0.54, roughness: 0.53 },
  bronzeLight: { color: '#787161', metalness: 0.54, roughness: 0.42 },
  bronzeDark: { color: '#3e3a34', metalness: 0.46, roughness: 0.57 },
};
const glazing = ['glass','glassSky','glassGray','glassWarm'];
const box = new THREE.BoxGeometry(1,1,1);
const pane = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI / 2);

// Външният контур на главното тяло запазва чупките при входа и южното крило.
const MAIN = [
  [-64.3,-21],[-50.3,-38],[-50.3,-47.2],[-44.65,-53.7],[28.7,-53.7],
  [41.39,-47.9],[41.45,-38.8],[55.8,-22],[56.49,75.4],[45.3,86.8],
  [20.6,86.7],[13.4,79.3],[8.1,84.7],[-15.2,84.9],[-20.7,79.5],
  [-27.4,87.3],[-52.4,87.6],[-63.6,76.3],[-64.3,-21],
];
const ANNEX = [
  [-44.7,-85.8],[28.7,-86.4],[28.8,-61.2],[26.8,-61.2],[26.8,-59.1],
  [29.8,-59],[29.8,-56.3],[32.7,-56.2],[32.7,-53.4],[38.5,-50.6],
  [41.4,-47.9],[41.4,-38.8],[35,-36.5],[-43.5,-36.5],[-50.3,-38],
  [-50.3,-50.5],[-44.7,-56.2],[-44.7,-85.8],
];
const TOWERS = [
  { x:-71.05, y:47.71, w:11.54, d:11.59, side:-1 },
  { x:-71.33, y:7.91, w:12, d:11.68, side:-1 },
  { x:64.24, y:46.61, w:12.08, d:11.58, side:1 },
  { x:64.18, y:6.83, w:11.8, d:11.53, side:1 },
];
const FALLBACK = [
  ...MAIN.slice(5,8),[64.2,1.1],[64.2,12.6],[56.05,12.6],[56.18,40.86],
  [64.24,40.86],[64.24,52.4],[56.31,52.4],...MAIN.slice(8,18),
  [-63.78,53.51],[-71.05,53.51],[-71.05,41.92],[-63.85,41.92],[-64.05,13.75],
  [-71.33,13.75],[-71.33,2.07],[-64.16,2.07],...MAIN.slice(18,19),
  ...ANNEX.slice(14,17),...ANNEX.slice(0,10),MAIN[5],
];
const north = [8.1,84.7], northWest = [-15.2,84.9];

function hash(i, j) {
  return ((Math.imul(i + 1, 374761393) ^ Math.imul(j + 17, 1274126177)) >>> 0) % 101 / 101;
}

// Стъклопакети в отделни полета, с опаковка пред фугите и вдлъбнати долни панели.
function curtain(f, from, to, bottom, top, {
  pitch = 2.45, floors = STEPS, depth = 0.12, warm = false, seam = 0.11, accent = 0,
} = {}) {
  const width = to - from;
  const count = Math.max(1, Math.round(width / pitch));
  const step = width / count;
  const levels = [bottom, ...floors.filter(z => z > bottom + 0.19 && z < top - 0.19), top];
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * step;
    const mullion = u - step / 2;
    f.box('frame', mullion, depth + 0.029, bottom, seam, 0.18, top - bottom);
    f.box('seal', mullion + seam * 0.57, depth + 0.094, bottom, 0.033, 0.047, top - bottom);
    for (let j = 0; j < levels.length - 1; j++) {
      const z = levels[j], h = levels[j + 1] - z;
      const tone = hash(i + accent, j);
      const mat = tone > 0.82 ? (warm ? 'glassWarm' : 'glassSky') : glazing[tone > 0.47 ? 2 : 0];
      // Непрозрачната задна обвивка остава на място. От стъклопакета
      // се вижда външното лице, а дълбочината идва от профилите пред него.
      f.shape(mat,pane,u,depth - 0.0115,z + h / 2 + 0.006,[step - seam * 0.93,1,h - 0.118]);
      if (j % 2 && h > 1.7) {
        f.shape('glass',pane,u,depth + 0.004,z + 0.275,[step - 0.13,1,0.39]);
        f.box('seal', u, depth + 0.011, z + 0.45, step - 0.14, 0.035, 0.048);
      }
    }
  }
  f.box('frame', to, depth + 0.029, bottom, seam, 0.18, top - bottom);
  for (const z of levels) f.box('frame', (from + to) / 2, depth + 0.039, z - 0.052, width, 0.18, 0.12);
}

function stoneSeams(f, from, to, z0, z1, layer, pitch, height) {
  let row = 0;
  for (let z = z0 + height; z < z1 - 0.12; z += height) {
    f.box('joint', (from + to) / 2, layer, z, to - from, 0.025, 0.027);
  }
  for (let z = z0; z < z1 - 0.003; z += height) {
    for (let u = from + pitch * (row % 2 ? 0.59 : 1); u < to - 0.1; u += pitch) {
      f.box('joint', u, layer, z, 0.029, 0.024, Math.min(height - 0.018, z1 - z));
    }
    row++;
  }
}

// Издадените каменни пана са с фуги, тесни фаски и тъмна страна към стъклото.
function fin(f, u, bottom, width, upper = EAVES, bias = 0) {
  const edge = width / 2, face = edge - 0.095;
  f.box('reveal', u, 0.35, bottom, width, 0.78, upper - bottom);
  f.box('stone', u, 0.72, bottom + 0.043, width - 0.04, 0.51, upper - bottom - 0.061);
  f.box(bias % 5 === 3 ? 'stone' : 'light', u, 1.042, bottom + 0.063, width - 0.2, 0.175, upper - bottom - 0.085);
  for (const s of [-1,1]) {
    const bevel = f.matrix(u + s * (face + 0.018),1.02,(bottom + upper) / 2);
    bevel.multiply(new THREE.Matrix4().makeRotationZ(s * 0.66)).scale(new THREE.Vector3(0.135,0.158,upper - bottom - 0.08));
    f.parts.add('trim',box,bevel);
  }
  for (const z of [8.32,12.48,16.79,21.08,25.39,29.52]) {
    if (z > bottom + 0.17 && z < upper - 0.12) f.box('joint',u,1.135,z,2 * face,0.028,0.035);
  }
  f.box('light',u,0.53,upper - 0.12,width + 0.1,1.2,0.18);
  f.box('trim',u,0.55,bottom,width,1.11,0.115);
}

function panels(f, from, to, starts, top = EAVES) {
  const step = (to - from) / starts.length;
  for (const [i,z] of starts.entries()) fin(f, from + (i + 0.5) * step, z, step * 0.84, top, i);
}

function guard(f, from, to, outward, bottom, solid = false) {
  const w = to - from, mid = (from + to) / 2;
  if (solid) f.box('stone',mid,outward,bottom,w,0.35,0.59);
  for (const z of [0.12,0.57,0.91].slice(solid ? 2 : 0)) f.box('rail',mid,outward,bottom + z,w,0.057,0.057);
  for (const u of bays(w,1.55,0.22)) {
    f.box('rail',from + u,outward,bottom + (solid ? 0.55 : 0.035),0.065,0.074,solid ? 0.387 : 0.905);
    if (!solid) f.box('trim',from + u,outward,bottom,0.17,0.19,0.055);
  }
}

function doorBank(f, center, width, base, o = 0.21, pairs = 3, h = 2.64) {
  const stride = width / pairs;
  f.box('seal',center,o,base,width,0.14,h + 0.31);
  f.box('trim',center,o + 0.22,base,width + 0.14,0.44,0.075);
  f.box('frame',center,o + 0.072,base + h - 0.04,width + 0.11,0.13,0.2);
  for (let i = 0; i < pairs; i++) {
    const u = center - width / 2 + (i + 0.5) * stride;
    f.box('frame',u + stride / 2,o + 0.081,base,0.085,0.17,h + 0.26);
    for (const s of [-1,1]) {
      const v = u + s * stride / 4;
      f.box('frame',v,o + 0.088,base + 0.07,stride / 2 - 0.028,0.107,h - 0.131);
      f.box('glassSky',v,o + 0.147,base + 0.21,stride / 2 - 0.155,0.033,h - 0.355);
      f.box('rail',v,o + 0.174,base + 1.06,stride / 2 - 0.08,0.061,0.044);
      f.box('rail',u + s * 0.11,o + 0.209,base + 0.91,0.038,0.052,0.31);
    }
    f.box('glassGray',u,o + 0.09,base + h + 0.085,stride - 0.11,0.028,0.179);
  }
}

function mainWalls(P) {
  P.prism('glass',[MAIN],PLINTH,EAVES - PLINTH);
  outline(P,MAIN,1).forEach((f,i) => {
    curtain(f,0,f.length,PLINTH,EAVES - 0.61,{ warm:i >= 8, accent:i * 3 });
    f.box('seal',f.length / 2,0.13,EAVES - 0.78,f.length,0.44,0.94);
    f.box('copperDark',f.length / 2,0.17,EAVES + 0.16,f.length + 0.11,0.59,0.16);
    f.box('base',f.length / 2,0.11,0.12,f.length,0.26,0.97);
  });
  const w = P.wall([-27.4,87.3],[-52.4,87.6]), e = P.wall([45.3,86.8],[20.6,86.7]);
  // Спускането на долния ръб към главния вход се вижда ясно в кадър 0:16.
  panels(w,0.21,w.length - 0.44,[7.1,8,8.85,9.78,10.81,11.86,12.83]);
  panels(e,0.43,e.length - 0.18,[12.83,11.86,10.81,9.78,8.85,8,7.1]);
  const cw = P.wall([-52.4,87.6],[-63.6,76.3]), ce = P.wall([56.49,75.4],[45.3,86.8]);
  panels(cw,0.3,cw.length - 0.32,[12.7,13.9,14.4,14.8]);
  panels(ce,0.33,ce.length - 0.32,[14.8,14.4,13.9,12.7]);
  const west = P.wall([-63.6,76.3],[-64.3,-21]);
  const east = P.wall([55.8,-22],[56.49,75.4]);
  for (const [f, sections] of [[west,[[1,22.35],[34.6,62.35],[74.6,96.2]]],
    [east,[[1.3,22.5],[35.5,62.4],[74.75,96.1]]]]) {
    for (const [i,[start,end]] of sections.entries()) {
      const low = i === 1 ? [9.5,9.5,9.5,9.5,9.5,9.5,9.5]
        : i === 0 ? [14.2,13.5,12.8,12.1,11.5,10.7] : [10.7,11.5,12.1,12.8,13.5,14.2];
      panels(f,start,end,low);
    }
  }
  const sw = P.wall([-64.3,-21],[-50.3,-38]), se = P.wall([41.45,-38.8],[55.8,-22]);
  panels(sw,0.6,sw.length - 0.7,[14.4,15.2,15.7,16.1,16.2]);
  panels(se,0.63,se.length - 0.62,[16.2,16.1,15.7,15.2,14.4]);
  const s = P.wall([-44.65,-53.7],[28.7,-53.7]);
  panels(s,0.42,20.54,[12.5,12.15,11.83,11.58,11.25]);
  panels(s,52.4,s.length - 0.42,[11.25,11.58,11.83,12.15,12.5]);
}

function front(P) {
  const f = P.wall(north,northWest), u = f.length / 2;
  const w = 12.15, bottom = 16.55, top = 29.01;
  // Плочата е с пречупени ръбове, които обрамчват вдлъбнатия диск.
  f.box('seal',u,0.23,bottom - 0.1,w + 0.19,0.68,top - bottom + 0.29);
  f.box('light',u,0.78,bottom,w - 1.35,0.57,top - bottom);
  for (const s of [-1,1]) {
    const cap = f.matrix(u + s * (w / 2 - 0.34),0.87,(bottom + top) / 2);
    cap.multiply(new THREE.Matrix4().makeRotationZ(s * 0.28)).scale(new THREE.Vector3(0.86,0.69,top - bottom + 0.05));
    P.add('stone',box,cap);
  }
  f.box('trim',u,0.84,top - 0.089,w - 0.29,0.698,0.083);
  bronzeSun(f,u,1.118,22.82);

  // Тесен издаден балкон под „Слънце“, с пречупени странични връзки.
  f.box('base',u,1.20,7.34,11.62,2.22,0.46);
  f.box('light',u,2.19,7.78,11.8,0.357,0.96);
  f.box('stone',u,2.21,8.72,11.91,0.408,0.103);
  for (const s of [-1,1]) {
    f.box('stone',u + s * 5.65,1.22,7.79,0.35,2.02,0.945);
    f.box('trim',u + s * 5.54,2.27,7.54,0.45,0.38,1.25);
  }
  guard(f,u - 5.59,u + 5.59,2.04,8.47,true);

  // Покритият вход при площада, редът от витрини и тънката челна обшивка.
  f.box('reveal',u,0.89,0.34,22.7,1.63,3.8);
  doorBank(f,u,19.5,0.34,1.72,5,2.87);
  f.box('seal',u,1.34,3.76,23.52,4.27,0.58);
  f.box('stone',u,3.38,3.77,23.65,0.23,0.59);
  f.box('copperDark',u,1.34,4.28,23.66,4.32,0.18);
  f.box('trim',u,3.43,4.47,23.67,0.11,0.117);
  for (const k of spread(u - 10.1,u + 10.1,11)) {
    f.box('seal',k,3.528,3.85,1.84,0.044,0.426);
    f.box('trim',k,3.553,3.922,1.71,0.02,0.041);
    f.box('rail',k,2.17,3.734,0.36,0.36,0.075);
  }
  for (const [a,b] of [[[13.4,79.3],north],[northWest,[-20.7,79.5]]]) {
    const side = P.wall(a,b), l = side.length, c = l / 2;
    side.box('seal',c,1.07,3.77,l + 0.1,2.72,0.69);
    side.box('stone',c,2.43,3.8,l + 0.24,0.19,0.58);
    side.box('copperDark',c,1.16,4.36,l + 0.14,2.73,0.114);
  }
}

function octagon(x0,x1,y0,y1,cut) {
  return [[x0 + cut,y0],[x1 - cut,y0],[x1,y0 + cut],[x1,y1 - cut],
    [x1 - cut,y1],[x0 + cut,y1],[x0,y1 - cut],[x0,y0 + cut]];
}

function closed(ring) {
  return [...ring,ring[0]];
}

function bar(P, mat, a, b, w, d = w) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),delta.clone().normalize());
  P.add(mat,box,new THREE.Matrix4().compose(start.lerp(end,0.5),q,new THREE.Vector3(w,d,delta.length())));
}

// Фалцованите листове са успоредни на наклона. При маиите последният
// ред свършва по диагонала между двата ската.
function flashing(P, low, high, z0, z1, pitch = 1.28) {
  const strips = { copper: [], copperPale: [], copperDark: [] };
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const quad = [[...low[i],z0],[...low[j],z0],[...high[j],z1],[...high[i],z1]];
    const [a,b,c,d] = quad;
    const length = Math.hypot(b[0] - a[0],b[1] - a[1]);
    if (length < 0.001) continue;
    const tangent = [(b[0] - a[0]) / length,(b[1] - a[1]) / length];
    const along = ([x,y]) => (x - a[0]) * tangent[0] + (y - a[1]) * tangent[1];
    const cut = (polygon, value, keepLarger) => {
      const result = [];
      for (let k = 0; k < polygon.length; k++) {
        const p = polygon[k], q = polygon[(k + 1) % polygon.length];
        const vp = along(p) - value, vq = along(q) - value;
        const inside = x => keepLarger ? x >= 0 : x <= 0;
        if (inside(vp)) result.push(p);
        if (inside(vp) !== inside(vq)) {
          const t = vp / (vp - vq);
          result.push(p.map((v,n) => THREE.MathUtils.lerp(v,q[n],t)));
        }
      }
      return result;
    };
    const n = Math.ceil(length / pitch);
    const step = length / n;
    for (let k = 0; k < n; k++) {
      const u = k * step, tone = hash(i,k);
      const mat = tone > 0.82 ? 'copperPale' : 'copper';
      const section = cut(cut(quad,u,true),u + step,false);
      for (let t = 2; t < section.length; t++) strips[mat].push(...section[0],...section[t - 1],...section[t]);
      if (k === 0) continue;
      const seam = [];
      for (let t = 0; t < quad.length; t++) {
        const p = quad[t], q = quad[(t + 1) % quad.length];
        const pu = along(p), qu = along(q);
        if (u >= Math.min(pu,qu) && u < Math.max(pu,qu)) {
          seam.push(p.map((v,h) => THREE.MathUtils.lerp(v,q[h],(u - pu) / (qu - pu))));
        }
      }
      if (seam.length === 2) {
        seam[0][2] += 0.032;
        seam[1][2] += 0.032;
        bar(P,'copperDark',seam[0],seam[1],0.07,0.078);
      }
    }
    bar(P,'copperDark',a,d,0.138);
    bar(P,'copperDark',a,b,0.167);
    bar(P,'copperDark',c,d,0.093);
  }
  for (const [material,vertices] of Object.entries(strips)) {
    if (!vertices.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    P.own(material,g,new THREE.Matrix4());
  }
}

// Двойка цели пилони обрамчва тясното остъклено стълбище.
// Медният скат се качва към покрива, както се вижда от североизток.
function tower(P,{x,y,w,d,side}) {
  const inside = x - side * (w + 5.2);
  const xStart = Math.min(x,inside), xEnd = Math.max(x,inside);
  const span = 2.95, shoulder = (d - span) / 2;
  const center = (xStart + xEnd) / 2;
  P.box('seal',center,y,0.88,xEnd - xStart - 0.21,d - 0.27,33.79);
  for (const s of [-1,1]) {
    const lineY = y + s * (span + shoulder) / 2;
    P.box('stone',center,lineY,PLINTH,xEnd - xStart,shoulder,33.72);
    P.box('base',center,lineY,PLINTH,xEnd - xStart + 0.21,shoulder + 0.064,0.49);
  }
  const f = P.wall([x,y - side * d / 2],[x,y + side * d / 2]);
  const m = d / 2;
  for (const [a,b] of [[0,m - span / 2],[m + span / 2,d]]) {
    stoneSeams(f,a,b,1.58,34.77,0.033,0.94,1.35);
    for (const v of bays(b - a,0.24,0.09)) {
      const u = a + v, depth = 0.03 + hash(3,Math.round(u * 99)) * 0.037;
      f.box('trim',u,depth,1.64,0.067,0.062,33.04);
    }
    f.box('light',(a + b) / 2,0.08,34.72,b - a + 0.08,0.27,0.212);
  }
  f.box('seal',m,-0.01,1.1,span,0.17,33.53);
  curtain(f,m - span / 2,m + span / 2,1.54,34.43,{
    depth:0.11,pitch:0.64,seam:0.061,floors:spread(2.42,33.75,28),warm:true,accent:7,
  });
  const seams = [y - d / 2,y + d / 2];
  for (const [i,v] of seams.entries()) {
    const sideWall = i ? P.wall([xEnd,v],[xStart,v]) : P.wall([xStart,v],[xEnd,v]);
    stoneSeams(sideWall,0,sideWall.length,PLINTH + 0.24,34.77,0.026,0.96,1.42);
    for (const u of bays(sideWall.length,0.32,0.13)) {
      sideWall.box('light',u,0.038,1.62,0.091,0.078,33.11);
    }
    const inward = sideWall.t[0] === -side;
    const shoulderProfile = [[0,34.75],[sideWall.length,34.75],[sideWall.length,inward ? 39.05 : 35.01],
      [0,inward ? 35.01 : 39.05]];
    sideWall.panel('stone',shoulderProfile,-0.2,0.26);
  }
  const v0 = y - d / 2 + 0.12, v1 = y + d / 2 - 0.12;
  const roof = [[xStart - 0.13,v0],[xEnd + 0.13,v0],[xEnd + 0.13,v1],[xStart - 0.13,v1]];
  const z = px => 34.93 + 4.12 * (x - px) / (x - inside);
  const n = Math.round(d / 0.68);
  for (let i = 0; i < n; i++) {
    const a = THREE.MathUtils.lerp(v0,v1,i / n), b = THREE.MathUtils.lerp(v0,v1,(i + 1) / n);
    const p0 = [roof[0][0],a,z(roof[0][0])], p1 = [roof[1][0],a,z(roof[1][0])];
    const p2 = [roof[2][0],b,z(roof[2][0])], p3 = [roof[3][0],b,z(roof[3][0])];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...p0,...p1,...p2,...p0,...p2,...p3],3));
    g.computeVertexNormals();
    P.own(i % 7 === 4 ? 'copperPale':'copper',g,new THREE.Matrix4());
    bar(P,'copperDark',p0,p1,0.106);
  }
  for (const dy of [v0,v1]) bar(P,'copperDark',[roof[0][0],dy,z(roof[0][0])],[roof[1][0],dy,z(roof[1][0])],0.22);
  const capX = inside + side * 0.2;
  P.box('stone',capX,y,34.77,0.48,d + 0.27,4.76);
  P.box('light',capX,y,39.46,0.59,d + 0.29,0.18);
  for (const yy of [y - d / 2 + 0.18,y + d / 2 - 0.18]) {
    bar(P,'light',[x,yy,35.04],[inside,yy,39.27],0.385,0.29);
  }
}

function terraceRoof(P) {
  P.prism('roofFlat',[MAIN],30.9,0.25);
  const deck = octagon(-55.6,48.3,-43.1,81.2,12.5);
  P.prism('pave',[deck],31.14,0.33);
  for (const f of outline(P,closed(deck))) {
    f.box('seal',f.length / 2,0.04,31.43,f.length,0.32,0.71);
    f.box('copperDark',f.length / 2,0.18,31.68,f.length + 0.1,0.25,0.23);
    for (const u of bays(f.length,0.88,0.23)) f.box('copper',u,0.314,31.53,0.056,0.086,0.49);
    guard(f,0,f.length,-0.19,31.76);
  }
  // Двете отстъпени остъклени нива имат тъмни медни чела и открита площадка.
  const skirt = octagon(-49.3,42.4,-36.5,77.55,11.1);
  P.prism('glass',[skirt],31.48,2.38);
  for (const [i,f] of outline(P,closed(skirt)).entries()) {
    curtain(f,0,f.length,31.51,33.85,{pitch:2.17,floors:[32.22],depth:0.18,warm:true,accent:i});
  }
  const eave = octagon(-50,43.04,-37.4,78.19,11.4);
  const rim = octagon(-48.4,41.45,-35.82,76.61,11.05);
  P.prism('copperDark',[eave],33.7,0.86);
  flashing(P,eave,rim,34.54,35.13,0.91);
  P.prism('roofFlat',[rim],35.06,0.1);
  for (const f of outline(P,closed(rim))) {
    guard(f,0,f.length,-0.17,35.15);
    f.box('trim',f.length / 2,-0.46,35.151,f.length,0.47,0.057);
  }

  const upper = octagon(-38.5,31.55,-26.72,68.36,9.8);
  P.prism('glass',[upper],35.13,2.69);
  for (const [i,f] of outline(P,closed(upper)).entries()) {
    curtain(f,0,f.length,35.31,37.7,{pitch:2.16,floors:[36.07],depth:0.16,warm:true,accent:3 * i});
    f.box('frame',f.length / 2,0.18,35.16,f.length,0.21,0.195);
  }
  const drip = octagon(-39.25,32.28,-27.58,69.14,10.03);
  const crown = octagon(-15.27,8.36,-5.58,44.36,4.32);
  P.prism('copperDark',[drip],37.64,0.51);
  flashing(P,drip,crown,38.145,40.18,1.12);
  P.prism('copper',[crown],40.03,0.153);
  for (const xx of spread(-14.65,7.77,19)) {
    const cut = Math.max(0,Math.abs(xx + 3.455) - 7.54);
    bar(P,'copperDark',[xx,-5.57 + cut,40.203],[xx,44.35 - cut,40.203],0.097,0.049);
  }
  const edgeRim = P.wall([31.1,58.4],[31.1,-15.53]);
  for (const u of bays(edgeRim.length,2.1,0.7)) edgeRim.box('trim',u,0.12,35.18,0.14,0.36,0.151);
  equipment(P);
}

function equipment(P) {
  for (const [x,y,z,angle] of [
    [-32.2,-28.8,35.13,0],[-26.1,-27.8,35.13,0],[25.3,-28.8,35.13,0],
    [25.2,71.8,35.13,0],[-40.2,53.8,35.13,Math.PI / 2],
    [-17.2,27.7,40.18,0],[9.1,20.15,40.18,0],
  ]) {
    P.turned('base',x,y,z,2.55,1.57,0.72,angle);
    P.turned('roofFlat',x,y,z + 0.72,2.71,1.7,0.17,angle);
    for (const dz of [0.19,0.33,0.47,0.61]) {
      P.turned('seal',x - Math.sin(angle) * 0.793,y + Math.cos(angle) * 0.793,z + dz,2.28,0.095,0.057,angle);
    }
  }
  for (const [x,y,z] of [[-36.5,-21.6,37.8],[34.6,57.5,35.13],[-42.3,67.1,35.13],
    [-58.1,47.7,39.64],[53.15,7.3,39.55]]) {
    P.box('stone',x,y,z,0.75,0.75,0.28);
    P.column('rail',x,y,z + 0.25,0.052,2.28);
    for (const a of [-0.29,0.29]) bar(P,'rail',[x - 0.75,y + a,z + 1.95],[x + 0.75,y - a,z + 1.95],0.052);
  }
}


function annex(P) {
  const rim = 9.02, base = 0.39;
  P.prism('glass',[ANNEX],base,rim - base);
  P.prism('copperDark',[ANNEX],rim,0.51);
  for (const [i,f] of outline(P,ANNEX,2).entries()) {
    curtain(f,0,f.length,0.98,rim - 0.12,{
      pitch:1.75, floors:[2.92,4.78,6.35,7.88], warm:true, accent:i * 2,
    });
    f.box('base',f.length / 2,0.15,0.3,f.length,0.37,0.78);
    f.box('trim',f.length / 2,0.24,0.91,f.length,0.45,0.15);
    f.box('seal',f.length / 2,0.16,8.65,f.length,0.35,0.42);
    f.box('copperDark',f.length / 2,0.27,rim,f.length,0.54,0.37);
    for (const u of bays(f.length,5.75,1.52)) {
      f.box('stone',u,0.22,0.61,0.436,0.47,8.03);
      f.box('light',u,0.426,0.62,0.398,0.13,8.01);
    }
  }
  const f = P.wall([-44.7,-85.8],[28.7,-86.4]), mid = f.length / 2;
  for (const u of [7.6,22.94,39.85,56.84,66.4]) doorBank(f,u,5.65,0.97,0.27,2);
  f.box('seal',mid,2.4,3.98,f.length - 1.8,4.76,0.773);
  f.box('pave',mid,2.44,4.73,f.length - 1.72,4.85,0.139);
  f.box('copperDark',mid,4.77,4.05,f.length - 1.82,0.2,0.71);
  for (const u of bays(f.length,5.8,2.0)) {
    f.box('stone',u,4.64,0.07,0.51,0.54,4.04);
    f.box('light',u,4.63,3.8,0.68,0.63,0.28);
    f.box('rail',u,3.83,3.937,0.32,0.42,0.067);
  }
  const low = octagon(-44.15,28.28,-85.54,-54.4,1.28);
  const high = octagon(-42.25,26.2,-82.89,-57.21,1.02);
  flashing(P,low,high,9.52,10.65,0.72);
  P.prism('roofFlat',[high],9.51,1.14);
  for (const z of [-75.1,-66.3,-60.6]) {
    P.box('seal',-7.9,z,10.65,28.52,1.39,0.18);
    P.hip('glassSky',-7.9,z,10.83,28.35,1.2,0.42,27.8,0.34);
    for (const x of spread(-21.7,5.9,17)) bar(P,'rail',[x,z - 0.59,10.87],[x,z + 0.55,10.87],0.089);
  }
  const east = P.wall([28.7,-86.4],[28.8,-61.2]);
  doorBank(east,15.33,4.46,0.99,0.28,2);
  const west = P.wall([-44.7,-56.2],[-44.7,-85.8]);
  doorBank(west,17.42,4.44,0.99,0.28,2);
}

// Стълбите по външните тераси следват нормалата на стената.
function stair(f,u,w,start,run,rise,count) {
  const pitch = run / count;
  for (let i = 0; i < count; i++) {
    const o = start + pitch * (i + 0.5);
    const top = rise * (count - i) / count;
    f.box('base',u,o,0.02,w,pitch + 0.007,top - 0.02);
    f.box('stone',u,o + 0.018,top - 0.065,w + 0.075,pitch + 0.052,0.071);
    for (let j = 0; j < 3; j++) f.box('joint',u,o + pitch / 2 - 0.047 - j * 0.04,top + 0.007,w - 0.16,0.012,0.009);
  }
  for (const s of [-1,1]) {
    const x = u + s * (w / 2 - 0.14);
    for (let i = 0; i <= count; i += Math.ceil(count / 4)) {
      const o = start + pitch * i, z = rise * (1 - i / count);
      f.box('rail',x,o,z,0.078,0.077,0.865);
    }
    const a = [...f.point(x,start),rise + 0.869], b = [...f.point(x,start + run),0.869];
    bar(f.parts,'rail',a,b,0.078);
  }
}

function pavedTerrace(P, ring, height) {
  P.prism('stone',[ring],0.025,height - 0.123);
  P.prism('pave',[ring],height - 0.1,0.097);
  for (const f of outline(P,closed(ring),1.2)) {
    f.box('light',f.length / 2,0.032,height - 0.12,f.length,0.24,0.18);
    f.box('trim',f.length / 2,0.09,0.07,f.length,0.2,0.12);
    stoneSeams(f,0,f.length,0.13,height - 0.13,0.036,1.45,0.456);
  }
}

function terracePlanter(P, ring, z) {
  P.prism('trim',[ring],z,0.345);
  const center = ring.reduce(([x,y],[a,b]) => [x + a / ring.length,y + b / ring.length],[0,0]);
  const inset = ring.map(([x,y]) => [THREE.MathUtils.lerp(x,center[0],0.075),THREE.MathUtils.lerp(y,center[1],0.19)]);
  P.prism('planted',[inset],z + 0.318,0.056);
}

function terraces(P) {
  const ports = [
    { outer:[[-63.5,75.6],[-51.7,87.18],[-28.68,86.2],[-20.8,79.8],[-19.45,87.8],[-31.1,96.12],[-59.21,95.54],[-70.52,84.2],[-71.15,67.1],[-64.25,63.6]],
      upper:[[-66.7,68.52],[-63.2,74],[-51.63,86.06],[-30.21,85.51],[-31.61,91.74],[-56.22,92.01],[-66.35,82.51]],
      planter:[[-50.58,89.07],[-47.6,86.33],[-43.35,86.43],[-40.88,88.38],[-41.7,90.01],[-48.89,90.12]] },
    { outer:[[13.7,79.39],[20.76,86.64],[44.99,86.8],[56.36,74.9],[56.53,64.3],[63.1,67.65],[63.2,83.8],[51.14,94.82],[24.57,95.41],[13.2,88.1]],
      upper:[[21.1,85.77],[43.86,85.52],[55.76,74.2],[58.95,69.65],[59.29,82.23],[49.1,91.25],[24.8,91.64]],
      planter:[[33.36,86.23],[38.8,86.05],[42.91,88.56],[41.8,89.69],[33.97,89.65],[31.91,88.1]] },
  ];
  for (const {outer,upper,planter} of ports) {
    pavedTerrace(P,outer,1.2);
    pavedTerrace(P,upper,2.4);
    terracePlanter(P,planter,2.42);
    for (const f of outline(P,closed(outer),5)) {
      if (f.mid[1] > 89) guard(f,0.16,f.length - 0.14,0.01,1.23,true);
    }
    for (const f of outline(P,closed(upper),5)) {
      if (f.mid[1] > 88) guard(f,0.22,f.length - 0.22,-0.23,2.42,true);
    }
  }
  const w = P.wall([-47.5,93.43],[-57.3,93.43]), e = P.wall([49.12,92.87],[37.5,92.87]);
  stair(w,w.length / 2,7.23,0.12,4.01,1.19,7);
  stair(e,e.length / 2,7.37,0.18,4.06,1.19,7);

  for (const {x,y,d,side} of TOWERS) {
    const ring = octagon(Math.min(x - side * 0.35,x + side * 2.45),
      Math.max(x - side * 0.35,x + side * 2.45),y - d / 2 - 2.1,y + d / 2 + 2.1,0.55);
    pavedTerrace(P,ring,0.53);
    const s = P.wall([x,y - side * 2],[x,y + side * 2]);
    stair(s,s.length / 2,3.05,2.35,1.49,0.51,3);
  }
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint,AXIS);
  P.prism('base',plan ?? [FALLBACK],0,PLINTH);
  mainWalls(P);
  for (const spec of TOWERS) tower(P,spec);
  front(P);
  terraceRoof(P);
  annex(P);
  terraces(P);
  const body = P.build({ indexed:true });
  body.rotation.z = THREE.MathUtils.degToRad(AXIS);
  return new THREE.Group().add(body);
}
