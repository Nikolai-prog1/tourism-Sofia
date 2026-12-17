// Българска народна банка (арх. Иван Васильов и Димитър Цолов, 1939). Главната фасада с
// колонадата гледа към пл. „Княз Александър I“ (+Y в собствената ос); часовниковата кула е на
// северозападния ъгъл.
import * as THREE from 'three';
import { band, bays, building, inscription, outline, spread, window } from './kit.js?v=6785295';

const AXIS = -38.4;
export const view = { bearing: 218, pitch: 60, maxZoom: 18.7 };

const palette = {
  wall: '#e7dcc3', trim: '#efe7d4', shade: '#cfc3a8', base: '#b8ad98', roof: '#8a8a86',
  glass: { color: '#3f4c52', roughness: 0.35 }, granite: '#a39d93', bronze: { color: '#5b513a', metalness: 0.4, roughness: 0.5 },
};

const MAIN = 21;
const TOWER = 31.5;
const ROWS = [7.6, 11.2, 15.0];

function clockFace(group, f, u, o, z, r) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe7d4';
  ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3b3a35'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath(); ctx.moveTo(128 + 92 * Math.sin(a), 128 - 92 * Math.cos(a)); ctx.lineTo(128 + 108 * Math.sin(a), 128 - 108 * Math.cos(a)); ctx.stroke();
  }
  ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 50, 128 - 30); ctx.stroke();
  ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 10, 128 - 85); ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  const [x, y] = f.point(u, o);
  mesh.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(f.t[0], f.t[1], 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(f.n[0], f.n[1], 0)).setPosition(x, y, z));
  group.add(mesh);
}

function facade(f, top, { ground = true } = {}) {
  band(f, 'base', 0, 1.2, 0.2);
  band(f, 'shade', 6.0, 0.35, 0.15);
  band(f, 'trim', top - 0.35, 0.35, 0.9);
  for (const u of bays(f.length, 2.95, 2)) {
    if (ground) window(f, u, 2.4, 1.3, 2.4, { top: 'cornice' });
    for (const z of ROWS) if (z + 2.1 < top - 3) window(f, u, z, 1.25, 2.05);
  }
  // Лоджията под корниза: гъст ритъм от тесни отвори.
  for (const u of bays(f.length, 1.45, 1.2)) f.box('glass', u, 0.05, top - 3.0, 0.75, 0.1, 2.0);
  band(f, 'shade', top - 3.25, 0.2, 0.15);
}

function draw(P, plan) {

  P.prism('wall', plan, 0, MAIN - 2.5);
  P.prism('roof', plan, MAIN - 2.5, 0.15);
  const inside = ([x, y], [x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1;
  for (const f of outline(P, plan[0], 1)) {
    if (inside(f.mid, [-18.3, -28.5, 18.3, 43]) || inside(f.mid, [-34.8, 18.3, -16.8, 37])) continue;
    facade(f, MAIN - 2.5);
  }
  // Основният корпус към площада е по-висок от задния.
  P.box('wall', 0, 5.8, 0, 35.4, 67.6, MAIN);
  P.box('wall', -2.2, 40.95, 6.2, 27.4, 2.7, MAIN - 6.2);
  for (const [x, w] of [[14.6, 6.2], [-16.8, 1.8]]) P.box('wall', x, 40.95, 0, w, 2.7, MAIN);
  P.box('roof', 0, 7, MAIN, 34.6, 69.2, 0.2);
  const body = [P.wall([17.7, -28], [17.7, 42.3]), P.wall([-17.7, 42.3], [-17.7, -28])];
  body.forEach((f) => facade(f, MAIN));

  // Главна фасада: колонада на партера, стълбище, надпис и герб.
  const front = P.wall([17.8, 42.3], [-17.7, 42.3]);
  facade(front, MAIN, { ground: false });
  const porch = P.wall([11.5, 39.6], [-15.9, 39.6]);
  porch.box('shade', porch.length / 2, 0.1, 0, porch.length, 0.2, 6.2);
  for (const u of bays(porch.length, 3.3, 2.4)) {
    porch.box('trim', u, 0.05, 1.2, 2.2, 0.15, 4.4);
    porch.box('glass', u, 0.12, 1.4, 1.7, 0.1, 3.6);
  }
  front.box('trim', front.length / 2 - 0.7, 0.2, 6.0, 27.8, 0.6, 0.55);
  for (const u of spread(6.5, 33.2, 10)) {
    front.box('trim', u, -1.3, 1.2, 0.8, 0.8, 4.8);
    front.box('trim', u, -1.3, 5.75, 1.0, 1.0, 0.3);
  }
  for (const u of [3.2, 36.8]) window(front, u, 2.4, 1.3, 2.4, { top: 'cornice' });
  for (let i = 0; i < 6; i++) front.box('granite', front.length / 2 - 0.7, 0.4 + (6 - i) * 0.3, i * 0.2, 30 - i * 0.2, (6 - i) * 0.6, 0.2);

  // Кулата с часовника.
  P.box('wall', -25.8, 27.6, 0, 16.9, 17.6, TOWER);
  P.box('trim', -25.8, 27.6, TOWER - 0.4, 17.5, 18.2, 0.5);
  P.box('roof', -25.8, 27.6, TOWER + 0.1, 16.5, 17.2, 0.3);
  const tower = [P.wall([-17.3, 36.4], [-34.3, 36.4]), P.wall([-34.3, 36.4], [-34.3, 18.8]), P.wall([-17.3, 18.8], [-17.3, 36.4])];
  tower.forEach((f, side) => {
    band(f, 'base', 0, 1.2, 0.2);
    for (const u of bays(f.length, 3.2, 2.4)) {
      window(f, u, 2.4, 1.3, 2.4, { top: 'cornice' });
      for (const z of [...ROWS, 18.6]) window(f, u, z, 1.25, 2.05);
      if (side !== 0 || Math.abs(u - f.length / 2) > 3) for (const z of [22.4]) window(f, u, z, 1.2, 1.9);
    }
    for (const u of bays(f.length, 1.6, 2.2)) f.box('glass', u, 0.05, 28.2, 0.7, 0.1, 1.4);
  });
  P.rod('trim', [-28.5, 34, TOWER + 0.4], [-28.5, 34, TOWER + 6.5], 0.07);
  P.box('bronze', -27.9, 34, TOWER + 5.3, 1.2, 0.04, 0.8);

  return (group) => {
    inscription(group, front, 'БЪЛГАРСКА НАРОДНА БАНКА', front.length / 2 - 0.7, 0.06, 14.0, 11, 0.7, '#5b513a', 'bold 54px Georgia, serif');
    clockFace(group, tower[0], tower[0].length / 2, 0.08, 25.0, 1.35);
    clockFace(group, tower[1], tower[1].length / 2, 0.08, 25.0, 1.35);
  };
}

export const build = building(AXIS, palette, draw);
