// Медни скатове с отделни листове, капаци на билата и улуци.
import * as THREE from 'three';
import { spread } from './kit.js?v=6785295';

const ribBox = new THREE.BoxGeometry(1,1,1);
const cap = new THREE.SphereGeometry(1,12,8);
const up = new THREE.Vector3(0,0,1);

function line(P,mat,a,b,width,height = width) {
  const v = new THREE.Vector3(...a), w = new THREE.Vector3(...b), d = w.clone().sub(v);
  if (d.lengthSq() < 1e-8) return;
  const q = new THREE.Quaternion().setFromUnitVectors(up,d.clone().normalize());
  P.add(mat,ribBox,new THREE.Matrix4().compose(v.lerp(w,0.5),q,new THREE.Vector3(width,height,d.length())));
}

function mix(a,b,t) {
  return a.map((v,i) => THREE.MathUtils.lerp(v,b[i],t));
}

// Скатът се дели на ленти по посоката на оттичане. При малкото било
// ширините намаляват към върха, както при обшивките на апсидата и купола.
function sheets(P,a,b,c,d,pitch,seed) {
  const width = Math.hypot(b[0] - a[0],b[1] - a[1]);
  const count = Math.max(1,Math.ceil(width / pitch));
  const palettes = { copper:[], copperLight:[], copperShade:[] };
  for (let i=0; i < count; i++) {
    const t=i / count, v=(i + 1) / count;
    const points = [mix(a,b,t),mix(a,b,v),mix(d,c,v),mix(d,c,t)];
    const shade = Math.sin(i * 123.237 + seed * 91.73);
    const material = shade > 0.78 ? 'copperLight' : shade < -0.91 ? 'copperShade':'copper';
    for (const j of [0,1,2,0,2,3]) palettes[material].push(...points[j]);
    if (i) {
      const [p,q] = [points[0],points[3]].map(([x,y,z]) => [x,y,z + 0.038]);
      line(P,'seam',p,q,0.053,0.056);
    }
  }
  for (const [material,points] of Object.entries(palettes)) {
    if (!points.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.computeVertexNormals();
    P.own(material,g,new THREE.Matrix4());
  }
}

function trim(P,a,b,dentils) {
  line(P,'gutter',[a[0],a[1],a[2] - 0.063],[b[0],b[1],b[2] - 0.063],0.198,0.151);
  line(P,'copperShade',a,b,0.095,0.108);
  if (!dentils) return;
  const dx=b[0]-a[0],dy=b[1]-a[1],w=Math.hypot(dx,dy);
  const inward = [-dy / w,dx / w];
  for (const t of spread(0.013,0.987,Math.max(3,Math.floor(w / 0.224)))) {
    const [x,y,z] = mix(a,b,t);
    P.turned('archDark',x+inward[0]*0.128,y+inward[1]*0.128,z - 0.268,0.121,0.245,0.122,Math.atan2(dy,dx)+0.29);
  }
  line(P,'archBrick',[a[0]+inward[0]*0.11,a[1]+inward[1]*0.11,a[2]-0.306],
    [b[0]+inward[0]*0.11,b[1]+inward[1]*0.11,b[2]-0.306],0.08,0.085);
}

export function ringRoof(P,low,high,z0,z1,{ pitch = 0.5, dentils = true, hips = true } = {}) {
  for (let i=0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const a = [...low[i],z0],b=[...low[j],z0],c=[...high[j],z1],d=[...high[i],z1];
    sheets(P,a,b,c,d,pitch,i);
    trim(P,a,b,dentils);
    if (hips) line(P,'seam',[a[0],a[1],z0+0.035],[d[0],d[1],z1+0.035],0.125,0.132);
  }
  P.prism('copper',[high],z1 - 0.049,0.048);
}

// Двата фронтона са на x=a и x=b. За трансепта разменяме осите,
// като запазваме реда на върховете на ската.
export function twoSlopes(P,a,b,left,right,eave,ridge,alongY = false) {
  const lo = a - 0.115, hi = b + 0.115, l=left-0.18, r=right+0.18, m=(left+right)/2;
  const point = alongY ? (x,y,z) => [y,x,z] : (x,y,z) => [x,y,z];
  const A=point(lo,l,eave), B=point(hi,l,eave), C=point(hi,r,eave), D=point(lo,r,eave);
  const rb=point(hi,m,ridge), ra=point(lo,m,ridge);
  const sides=[[A,B,rb,ra],[C,D,ra,rb]];
  for (const [i,[p,q,u,v]] of sides.entries()) {
    if (alongY) sheets(P,q,p,v,u,0.482,i + 4);
    else sheets(P,p,q,u,v,0.482,i);
    trim(P,alongY ? q : p,alongY ? p : q,true);
  }
  for (const [p,q] of (alongY ? [[A,ra],[ra,D],[C,rb],[rb,B]] : [[D,ra],[ra,A],[B,rb],[rb,C]])) trim(P,p,q,true);
  line(P,'gutter',[ra[0],ra[1],ra[2]+0.051],[rb[0],rb[1],rb[2]+0.051],0.16,0.14);
}

export function aisleRoof(P,x0,x1,outside,inside,eave,upper) {
  const a=[x0-0.126,outside,eave],b=[x1+0.08,outside,eave];
  const c=[x1+0.08,inside,upper],d=[x0-0.126,inside,upper];
  const reverse=inside<outside;
  if (reverse) sheets(P,b,a,d,c,0.465,12); else sheets(P,a,b,c,d,0.465,11);
  trim(P,reverse ? b : a,reverse ? a : b,true);
  line(P,'gutter',a,d,0.135,0.096);
  line(P,'gutter',b,c,0.135,0.096);
  line(P,'seam',d,c,0.108,0.121);
}

export function drain(P,x,y,bottom,top,dx=0,dy=0) {
  for (let z=bottom; z < top - 0.3; z+=2.05) {
    P.column('gutter',x,y,z,0.065,Math.min(2.06,top - z));
    P.column('seam',x,y,z + 0.58,0.078,0.059);
  }
  line(P,'gutter',[x,y,top-0.34],[x+dx,y+dy,top],0.105);
  line(P,'gutter',[x,y,bottom+0.06],[x+dx*0.52,y+dy*0.52,bottom-0.04],0.12);
}

// Кухият метален кръст е с ажурни рамена върху къс шпил.
export function finial(P,x,y,z) {
  P.at('gutter',cap,x,y,z+0.1,[0.144,0.144,0.207]);
  P.column('iron',x,y,z+0.14,0.043,0.44);
  line(P,'iron',[x,y,z+0.24],[x,y,z+1.79],0.077);
  line(P,'iron',[x,y-0.54,z+1.15],[x,y+0.54,z+1.15],0.067);
  line(P,'iron',[x,y-0.3,z+0.72],[x,y+0.31,z+0.86],0.059);
  for (const s of [-1,1]) {
    const ring = [[0,0.34],[0.31,0],[0,-0.27],[-0.31,0],[0,0.34]];
    for (let i=1;i<ring.length;i++) {
      const [a,b]=ring[i-1],[c,d]=ring[i];
      line(P,'iron',[x,y+s*(0.43+a*.54),z+1.15+b*.56],[x,y+s*(0.43+c*.54),z+1.15+d*.56],0.04);
    }
  }
  P.at('iron',cap,x,y,z+1.78,[0.083,0.084,0.089]);
}
