// Базилика „Света София“. Оста е по кадастъра, ref 35. Мерките са в метри.
// +X сочи към олтара. Измерените височини на кораба, трансепта и купола
// са по В. Динчев, „Св. София“ и Сердика, 2014, резюме в НАИМ.
// Покривните детайли и фасадите са сверени по съвременни снимки от четири посоки.
import * as THREE from 'three';
import { Parts, outline, spread } from './kit.js?v=6785295';
import { metresFrom, ringsAround } from '../frame.js?v=6785295';
import { arched, brickSurface, dress, oculus, segmentLight, wall } from './saint-sofia-masonry.js?v=6785295';
import { aisleRoof, drain, finial, ringRoof, twoSlopes } from './saint-sofia-roof.js?v=6785295';

const AXIS = -10.7;
const ANCHOR = [23.3313957,42.6965783]; // началото на плана от dev/plan.mjs
const WEST = -19.29;
const C = -5.45;
const SOUTH = -17.78, NORTH = 6.85;
const CROSS_W = 8.16, CROSS_E = 19.24;
const CROSS_S = -18.36, CROSS_N = 7.91;
const NAVE_S = -11.12, NAVE_N = 0.22;
const AISLE_EAVE = 7.04, AISLE_TOP = 8.74;
const NAVE_EAVE = 13.66, NAVE_RIDGE = 16.10;
const TRANSEPT_EAVE = 9.91, TRANSEPT_RIDGE = 12.02;
const pad = 0.13;
export const view = { bearing: 251, pitch: 51, maxZoom: 19.0 };

const palette = {
  masonry: '#a47159', archBrick: '#9e6953', archLight: '#b98365', archDark: '#8a5541',
  repaired: '#ab907b', stone: '#8e8172', sill: '#aaa496', doorStone: '#686462',
  wood: '#50372a', woodTrim: '#805e3b', brass: { color:'#9b794b', metalness:0.49, roughness:0.38 },
  sash: '#d8d6ca', glass: { color:'#2a2d2b', roughness:0.28, metalness:0.16 },
  iron: '#393d3b', copper: { color:'#66877a', metalness:0.26, roughness:0.61 },
  copperLight: { color:'#729080', metalness:0.27, roughness:0.59 },
  copperShade: { color:'#597569', metalness:0.27, roughness:0.6 },
  seam: '#4d655b', gutter: '#4f5853',
};

function rectangle(w,z,top) { return [[0,z],[w,z],[w,top],[0,top]]; }
function gable(w,z,low,top) { return [[0,z],[w,z],[w,low],[w / 2,top],[0,low]]; }

function clad(f,profile,openings = [],round = []) {
  wall(f,profile,openings,round);
  for (const o of openings) dress(f,o);
  for (const r of round) oculus(f,...r);
}

// Възстановената мазилка остава по отделни участъци от старата зидария.
function repair(f,u,z,w,h,variant) {
  const shape = [[-0.51,0.12],[-0.42,0.22],[-0.5,0.43],[-0.33,0.49],[-0.25,0.68],
    [-0.28,0.83],[-0.14,0.92],[0.06,0.83],[0.12,0.99],[0.37,0.88],[0.5,0.71],
    [0.41,0.49],[0.49,0.32],[0.26,0.27],[0.19,0.08],[-0.009,0.12],[-0.11,0],[-0.31,0.14]];
  const chips = shape.flatMap(([x,y],i) => {
    const [nx,ny]=shape[(i+1)%shape.length];
    return [[x,y],[(x+nx)/2 + 0.045*Math.sin(i*8.15),(y+ny)/2 + 0.041*Math.cos(i*5.61)]];
  });
  f.panel('repaired',chips.map(([x,y])=>[u+w*x*variant,z+h*y]),0.002,0.008);
}

function front(P) {
  // Четири ниски прозореца, три дървени портала с надсветки, три високи
  // прозореца и разделената на три части голяма арка над тях.
  const n = -17.55, s = 6.66;
  const f = P.wall([WEST,s],[WEST,n]);
  const m = s - C, r = (NAVE_N - NAVE_S) / 2;
  const westEaves = 11.08;
  const silhouette = [[0,0],[f.length,0],[f.length,westEaves],[m + r,westEaves],
    [m + r,NAVE_EAVE],[m,NAVE_RIDGE],[m - r,NAVE_EAVE],[m - r,westEaves],[0,westEaves]];
  const lower = [
    arched(m,0.46,3.31,4.96,{door:true,rise:1.55,wide:0.38}),
    arched(m-8.99,0.46,1.58,3.5,{door:true,rise:0.71,wide:0.29}),
    arched(m+8.99,0.46,1.58,3.5,{door:true,rise:0.71,wide:0.29}),
    ...[-6.12,-3.69,3.5,6.02].map(x => arched(m+x,2.50,1.36,2.93,{wide:0.265})),
  ];
  const upper = [-3.02,0,3.02].map(x => arched(m+x,6.98,1.59,4.62,{wide:0.3}));
  const arch = arched(m,12.32,6.01,2.54,{rise:1.41});
  const high = [-2.26,0,2.26].map(x => segmentLight(m+x,12.11,1.12,arch.top));
  const oc = [[m-8.89,7.83,0.403],[m+8.82,7.83,0.403]];
  clad(f,silhouette,[...lower,...upper,...high],oc);
  const a = Math.PI / 2 - arch.span, b = Math.PI / 2 + arch.span;
  // Плитката обща дъга минава зад двете тухлени полета между отворите.
  for (let i=0; i < 53; i++) {
    const k=THREE.MathUtils.lerp(a,b,i/53), q=THREE.MathUtils.lerp(a,b,(i+0.88)/53);
    const p=(r,t) => [arch.u+r*Math.cos(t),arch.cz+r*Math.sin(t)];
    f.panel(i%8===0 ? 'archLight':'archBrick',[p(arch.radius,k),p(arch.radius+0.2,k),
      p(arch.radius+0.2,q),p(arch.radius,q)],0.002,0.025);
  }
  repair(f,m+8.89,9.9,1.26,0.93,1);
  repair(f,m-6.92,10.48,1.03,0.42,-1);
  repair(f,m+2.43,4.17,0.52,0.61,-1);
  for (const u of [m - 3.02,m,m + 3.02]) {
    f.box('iron',u,0.083,6.72,0.166,0.28,0.107);
    f.sphere('gutter',u,0.214,6.786,0.077,0.106,0.057);
  }
  const frontRoof = f.wall(0,0,m-r,0);
  frontRoof.box('archBrick',frontRoof.length/2,0.032,westEaves-0.18,frontRoof.length,0.22,0.102);
  const rightRoof = f.wall(m+r,0,f.length,0);
  rightRoof.box('archBrick',rightRoof.length/2,0.032,westEaves-0.18,rightRoof.length,0.22,0.102);
  for (let i=0;i<3;i++) {
    const w=24.32+0.37*i;
    f.box('stone',m,1.324+i*0.285,0.032,w,2.64+0.58*i,0.48-i*0.145);
    f.box('sill',m,1.326+i*0.285,0.49-i*0.145,w+0.045,2.69+0.58*i,0.04);
  }
  // Ниският информационен шкаф при входа се вижда в западните снимки.
  f.box('doorStone',m + 4.77,0.124,1.18,1.73,0.153,0.962);
  f.box('sill',m + 4.77,0.219,1.25,1.61,0.089,0.838);
  f.box('glass',m + 4.77,0.272,1.294,1.514,0.019,0.748);
  for (const x of [m + 4.41,m + 4.82,m + 5.19]) f.box('sash',x,0.281,1.44,0.238,0.025,0.52);

  // Повдигнатите рамена към двата ниски параклиса имат напречни била.
  for (const sgn of [-1,1]) {
    const y0 = sgn < 0 ? SOUTH + 0.22 : NAVE_N - 0.14;
    const y1 = sgn < 0 ? NAVE_S + 0.14 : NORTH - 0.08;
    const x1 = -10.69, ridge = 12.48;
    twoSlopes(P,y0,y1,WEST,x1,westEaves,ridge,true);
    const y = sgn < 0 ? y0 : y1;
    const g = sgn < 0 ? P.wall([WEST,y],[x1,y]) : P.wall([x1,y],[WEST,y]);
    clad(g,gable(g.length,7.17,westEaves,ridge),[arched(g.length/2,8.48,1.51,2.83,{wide:0.23})]);
  }
}

function nave(P) {
  // И двата ниски кораба стигат до трансепта. Арките са в два отделни реда.
  twoSlopes(P,WEST,CROSS_W+0.16,NAVE_S,NAVE_N,NAVE_EAVE,NAVE_RIDGE);
  for (const north of [false,true]) {
    const side = north ? NORTH : SOUTH;
    const inner = north ? NAVE_N : NAVE_S;
    const a = -9.05, b = CROSS_W + 0.027;
    aisleRoof(P,a,b,side+(north ? 0.143:-0.143),inner,AISLE_EAVE,AISLE_TOP);
    const base=P.wall(north ? [b,side]:[a,side],north ? [a,side]:[b,side]);
    const axis = x => north ? b-x : x-a;
    const lowWindows = [-6.91,-3.53,-0.05,3.22,6.57].map(x => arched(axis(x),1.69,1.27,3.29,{wide:0.27}));
    clad(base,rectangle(base.length,0,AISLE_EAVE - 0.045),lowWindows);
    const upper=P.wall(north ? [CROSS_W+0.08,inner]:[WEST,inner],north ? [WEST,inner]:[CROSS_W+0.08,inner]);
    const high = x => north ? CROSS_W+0.08-x : x-WEST;
    const uppers = [-12.83,-8.84,-5.24,-1.69,1.99,5.51].map(x => arched(high(x),8.65,1.24,2.97,{wide:0.264}));
    clad(upper,rectangle(upper.length,8.53,NAVE_EAVE-0.014),uppers);
    drain(P,CROSS_W-0.17,side+(north ? 0.178:-0.178),0.38,AISLE_EAVE,0.06,north ? -0.07:0.07);
    drain(P,-8.93,side+(north ? 0.153:-0.153),0.38,AISLE_EAVE,-0.06,north ? -0.07:0.07);
  }
}

function chapel(P,y0,y1,a,b) {
  const y=(y0+y1)/2, eave=7.21, ridge=8.67;
  twoSlopes(P,y0,y1,a,b,eave,ridge,true);
  const s = y < C ? y0 : y1, n = y < C ? y1 : y0;
  const g = y < C ? P.wall([a,s],[b,s]) : P.wall([b,s],[a,s]);
  clad(g,gable(g.length,0,eave,ridge),[arched(g.length*0.53,2.42,1.37,3.37,{wide:0.264})]);
  const hidden = y < C ? P.wall([b,n],[a,n]) : P.wall([a,n],[b,n]);
  clad(hidden,gable(hidden.length,0,eave,ridge));
  for (const side of [-1,1]) {
    const x=side<0 ? a : b;
    const f=P.wall(side<0 ? [x,y1]:[x,y0],side<0 ? [x,y0]:[x,y1]);
    clad(f,rectangle(f.length,0,eave));
    // Конхата е елиптичен издатък с плоска централна отсечка за прозореца.
    const ry=Math.min(2.23,(y1-y0)/2-0.41), depth=side<0 ? 1.08 : 1.06;
    const bend = spread(-Math.PI/2,Math.PI/2,15).filter(t=>Math.abs(t)>Math.asin(0.89/ry))
      .map(t=>[x+side*depth*Math.cos(t),y+ry*Math.sin(t)]);
    const ring = side<0 ? [...bend].reverse():bend;
    const roof = [...bend,...(side<0 ? [[x+0.081,y+ry],[x+0.081,y-ry]]:[[x-0.081,y+ry],[x-0.081,y-ry]])];
    if(THREE.ShapeUtils.isClockWise(roof.map(([X,Y])=>new THREE.Vector2(X,Y)))) roof.reverse();
    const capHeight=side<0 ? 5.89:5.48;
    ringRoof(P,roof,roof.map(([X,Y])=>[THREE.MathUtils.lerp(X,x,0.58),THREE.MathUtils.lerp(Y,y,0.58)]),
      capHeight,capHeight+0.39,{pitch:0.49});
    for (let j=1;j<ring.length;j++) {
      const wallEdge=P.wall(ring[j-1],ring[j]);
      const mid=(ring[j][1]+ring[j-1][1])/2;
      const window= Math.abs(mid-y)<0.056 && wallEdge.length>1.43;
      const openings=window ? [arched(wallEdge.length/2,1.9,Math.min(1.39,wallEdge.length-0.28),3.12,{wide:0.24})]:[];
      clad(wallEdge,rectangle(wallEdge.length,0,capHeight - 0.03),openings);
    }
  }
  drain(P,a-0.12,s,0.42,eave,-0.13,0);
}

function transept(P) {
  for (const north of [false,true]) {
    const y0 = north ? NAVE_N - 0.081 : CROSS_S;
    const y1 = north ? CROSS_N : NAVE_S + 0.081;
    twoSlopes(P,y0,y1,CROSS_W,CROSS_E,TRANSEPT_EAVE,TRANSEPT_RIDGE,true);
    const y=north ? CROSS_N : CROSS_S;
    const f=north ? P.wall([CROSS_E,y],[CROSS_W,y]):P.wall([CROSS_W,y],[CROSS_E,y]);
    const m=f.length/2;
    const lower=[-2.46,0,2.46].map((x,i)=>arched(m+x,2.34,1.37,3.56+(i===1?0.12:0),{wide:0.27}));
    const upper=[
      arched(m-2.31,6.18,1.13,2.04,{wide:0.24}),arched(m,6.18,1.44,3.03,{wide:0.29}),
      arched(m+2.31,6.18,1.13,2.04,{wide:0.24}),
    ];
    // Снимките показват две тройки прозорци на юг. На север горната
    // тройка има по-плитък контур и по-тясна централна рамка.
    if(north) upper[1]=arched(m,6.23,1.28,2.76,{wide:0.27});
    clad(f,gable(f.length,0,TRANSEPT_EAVE-0.044,TRANSEPT_RIDGE),[...lower,...upper]);
    if(!north) {
      repair(f,m-2.6,9.16,2.26,0.62,1);
      repair(f,m+3.68,6.23,1.62,1.23,-1);
      repair(f,m-4.18,1.18,1.332,0.56,1);
    }
    const faceA = P.wall([CROSS_W,y1],[CROSS_W,y0]);
    const faceB = P.wall([CROSS_E,y0],[CROSS_E,y1]);
    clad(faceA,rectangle(faceA.length,AISLE_EAVE-0.2,TRANSEPT_EAVE-0.035));
    clad(faceB,rectangle(faceB.length,0,TRANSEPT_EAVE-0.035),
      [1.71,4.22].map(u=>arched(u,3.89,1.22,3.36,{wide:0.25})));
    drain(P,CROSS_W+0.21,y+(north ? 0.128:-0.128),0.45,TRANSEPT_EAVE-0.2,0.083,0);
  }
}

function crossing(P) {
  const x = (CROSS_W+CROSS_E)/2, half=5.63, z=17.33, h=19.75;
  const r=half, corner=1.28;
  // Долният обем на надкуполната надстройка е квадратен, а горният
  // преминава към осем ската. По стените няма ред от барабанни прозорци.
  const square = [[x-r,C-r],[x+r,C-r],[x+r,C+r],[x-r,C+r]];
  const oct = [[x-r+corner,C-r],[x+r-corner,C-r],[x+r,C-r+corner],[x+r,C+r-corner],
    [x+r-corner,C+r],[x-r+corner,C+r],[x-r,C+r-corner],[x-r,C-r+corner]];
  P.prism('masonry',[square],9.43,7.27);
  P.prism('masonry',[oct],16.69,z-16.69);
  const expanded=oct.map(([a,b])=>[x+(a-x)*1.025,C+(b-C)*1.025]);
  ringRoof(P,expanded,expanded.map(([a,b])=>[x+(a-x)*0.043,C+(b-C)*0.043]),z,h,{pitch:0.46});
  for (const f of outline(P,[...square,square[0]])) {
    f.box('archDark',f.length / 2,0.038,16.56,f.length+0.07,0.2,0.14);
    f.box('gutter',f.length / 2,0.06,16.67,f.length+0.11,0.215,0.11);
  }
  for (const f of [P.wall([x-r,C-r],[x+r,C-r]),P.wall([x+r,C+r],[x-r,C+r])]) {
    const centers=[f.length*.23,f.length*.38,f.length*.67];
    repair(f,centers[0],14.22,1.3,1.5,1);
    repair(f,centers[1],15.12,2.4,1.13,-1);
    repair(f,centers[2],16.08,1.45,0.63,1);
  }
  finial(P,x,C,h);
}

function altar(P) {
  const spanS=-11.18, spanN=0.36, begin=CROSS_E-0.037, end=25.87, eave=12.83, ridge=15.16;
  twoSlopes(P,begin,end,spanS,spanN,eave,ridge);
  for (const north of [false,true]) {
    const y=north ? spanN:spanS, f=north ? P.wall([end,y],[begin,y]):P.wall([begin,y],[end,y]);
    const windows=[1.29,3.407,5.48].map(u=>arched(u,5.65,1.14,3.12,{wide:0.215}));
    clad(f,rectangle(f.length,0,eave-0.024),windows);
    drain(P,end-0.19,y+(north ? 0.12:-0.12),0.38,eave-0.12,0.021,0);
  }
  const f=P.wall([end,spanS],[end,spanN]);
  clad(f,gable(f.length,9.40,eave,ridge),[arched(f.length/2,10.03,1.08,2.43,{wide:0.23})]);
  const apse=[[end,-11.09],[30.39,-8.19],[30.78,-3.04],[end,0.37]];
  const low=[...apse,[end-0.054,-11.09]];
  const eaves=9.51, peak=11.36;
  const knee = 0.15;
  for(let i=1;i<apse.length;i++) {
    const wallFace=P.wall(apse[i-1],apse[i]);
    const u=wallFace.length/2;
    clad(wallFace,rectangle(wallFace.length,0,eaves-0.033),[
      arched(u,1.98,1.35,2.72,{wide:0.26}),
      arched(u,5.43,1.36,3.092,{wide:0.275}),
    ]);
    if(i===2) repair(wallFace,u-1.42,8.52,1.49,0.78,-1);
  }
  const high = low.map(([x,y])=>[end-0.065+(x-end)*knee,C+(y-C)*0.29]);
  ringRoof(P,low,high,eaves,peak,{pitch:0.435});
  const plinth=apse.map(([x,y])=>[x+0.065,C+(y-C)*1.015]);
  P.prism('stone',[[[end,spanS],...plinth,[end,spanN]]],0.014,0.28);
}

function buildBody(P) {
  front(P);
  chapel(P,6.704,11.774,-19.52,-11.59);
  chapel(P,-21.762,-17.554,-18.96,-10.65);
  nave(P);
  transept(P);
  crossing(P);
  altar(P);
  // Късите тухлени връзки затварят чупките между притвора и корабите.
  for(const north of [false,true]) {
    const y=north ? NORTH : SOUTH;
    const a= north ? -11.60 : -10.68,b=-8.94;
    const f=north ? P.wall([b,y],[a,y]) : P.wall([a,y],[b,y]);
    clad(f,rectangle(f.length,0,AISLE_EAVE-0.18));
    aisleRoof(P,a,b,y+(north ? 0.13:-0.13),north ? NAVE_N : NAVE_S,AISLE_EAVE-0.105,AISLE_TOP-0.15);
  }
  for(const [x,y,h] of [[WEST-0.094,-17.55,11.03],[WEST-0.094,6.66,11.03],
    [CROSS_E+0.07,-18.36,9.78],[CROSS_E+0.06,7.91,9.78]]) drain(P,x,y,0.44,h,0.059,0.097);
}

export function build(footprint = { at:ANCHOR },project = metresFrom(footprint.at)) {
  const P = new Parts(palette);
  brickSurface(P.materials.masonry);
  const [ox,oy]=project(footprint.at), [ax,ay]=project(ANCHOR);
  if (footprint.rings?.length) {
    P.prism('stone',ringsAround(footprint.rings,ANCHOR,project,AXIS),0,pad);
  }
  buildBody(P);
  const body=P.build({indexed:true});
  body.rotation.z=THREE.MathUtils.degToRad(AXIS);
  body.position.set(ax-ox,ay-oy,0);
  const model=new THREE.Group().add(body);
  model.userData.height=22;
  return model;
}
