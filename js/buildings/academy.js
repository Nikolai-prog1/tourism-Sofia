// Българска академия на науките (арх. Никола Лазаров, 1892). Главната фасада гледа към
// пл. „Народно събрание“ (−Y в собствената ос); ротондата с купола е на ъгъла с ул. „Московска“.
import * as THREE from 'three';
import { band, bays, building, outline, window } from './kit.js?v=6785295';

const AXIS = -27.5;
export const view = { bearing: 20, pitch: 62, maxZoom: 18.9 };

const palette = {
  wall: '#e5c47e', trim: '#f0e2bf', shade: '#cfae6b', base: '#c8ad7c', roof: '#a64a3b',
  slate: { color: '#3e4547', roughness: 0.55, metalness: 0.25 }, glass: { color: '#46545a', roughness: 0.35 },
  wood: '#7d5232', iron: '#2e3333',
};

const EAVE = 11.6;
const ROTUNDA = [16.4, -34.5];

function draw(P, plan) {

  P.prism('wall', plan, 0, EAVE);
  P.prism('roof', plan, EAVE, 0.35);
  plan.forEach((ring, i) => {
    for (const f of outline(P, ring, 0.8, i > 0)) {
      band(f, 'base', 0, 1.1, 0.2);
      for (const z of [1.75, 2.45, 3.15, 3.85]) band(f, 'shade', z, 0.12, 0.06);
      band(f, 'trim', 4.5, 0.4, 0.2);
      band(f, 'trim', EAVE - 0.9, 0.3, 0.25);
      band(f, 'trim', EAVE - 0.55, 0.55, 0.6);
      const front = f.mid[1] < -37 && f.mid[0] < 14;
      if (f.length < 5 || front || Math.hypot(f.mid[0] - ROTUNDA[0], f.mid[1] - ROTUNDA[1]) < 5.5) continue;
      for (const u of bays(f.length, 3.4, 1.8)) {
        window(f, u, 1.9, 1.15, 1.75, { top: 'cornice' });
        window(f, u, 5.6, 1.3, 3.1, { top: 'arch' });
      }
    }
  });

  // Главната фасада: седем арки на пиано нобиле между фронтона и ротондата.
  const front = P.wall([-19.2, -38.5], [13.6, -38.6]);
  for (const u of bays(front.length - 7.2, 3.25, 1.7).map((u) => u + 7.2)) {
    window(front, u, 1.9, 1.2, 1.8, { top: 'cornice' });
    window(front, u, 5.6, 1.35, 3.2, { top: 'arch' });
    front.box('trim', u + 1.62, 0.12, 5.2, 0.34, 0.24, 5.3);
  }
  // Портик с фронтон.
  const portico = P.wall([-19.5, -39.4], [-11.9, -39.4]);
  P.box('wall', -15.7, -38.95, 0, 7.6, 0.9, EAVE);
  band(portico, 'base', 0, 1.1, 0.2);
  for (const u of [0.5, 2.6, 5.0, 7.1]) {
    portico.box('trim', u, 0.15, 4.9, 0.55, 0.35, 0.4);
    portico.column('trim', u, 0.35, 5.3, 0.3, 5.0);
    portico.box('trim', u, 0.35, 10.3, 0.75, 0.7, 0.4);
  }
  for (const u of [1.55, 3.8, 6.05]) window(portico, u, 5.8, 1.2, 3.0, { top: u === 3.8 ? 'arch' : 'tri' });
  // Вход с балкон на колони.
  portico.box('trim', 3.8, 1.35, 4.5, 5.2, 2.7, 0.4);
  for (const u of [1.6, 2.6, 5.0, 6.0]) portico.column('trim', u, 2.3, 0.3, 0.24, 4.2);
  for (const u of [1.35, 2.3, 3.25, 4.35, 5.3, 6.25]) portico.box('trim', u, 2.55, 4.9, 0.14, 0.14, 0.8);
  portico.box('trim', 3.8, 2.55, 5.65, 5.2, 0.2, 0.12);
  portico.arch('trim', 3.8, 0.2, 2.2, 3.5, 0, 0.12);
  portico.box('wood', 3.8, 0.16, 0.2, 1.7, 0.12, 2.7);
  for (let i = 0; i < 4; i++) portico.box('base', 3.8, 3.4 - i * 0.3, i * 0.18 - 0.18, 5.6, 0.3 + i * 0.6, 0.2);
  portico.box('trim', 3.8, 0.4, EAVE - 0.6, 8.0, 0.8, 0.6);
  portico.gable('trim', 3.8, EAVE, 8.4, 3.0, -0.1, 0.9);
  portico.gable('shade', 3.8, EAVE + 0.35, 6.6, 2.25, 0.3, 0.55);
  portico.sphere('trim', 3.8, 0.9, EAVE + 1.2, 0.55, 0.15, 0.55);

  // Покриви: предно и източно крило, дълбокият вътрешен корпус.
  P.hip('roof', -3, -30.8, EAVE, 33.4, 16.4, 4.2, 18, 1);
  P.hip('roof', 14, -20, EAVE, 13.2, 26, 3.6, 1, 13);
  P.hip('roof', -18.5, 13, EAVE, 8, 38, 3.0, 1, 30);
  P.hip('roof', 3.8, 19.2, EAVE, 25, 11.5, 3.0, 14, 1, 2.07);
  P.hip('roof', 10.5, -1, EAVE, 15, 11, 3.0, 4, 1, 1.85);
  P.hip('roof', -3.5, -6, EAVE, 9, 6, 2.4, 2, 1);
  for (const [x, y] of [[-8, -30], [-1, -31], [6, -30], [14, -14], [-16, 5]]) {
    P.box('wall', x, y, EAVE + 1.5, 0.9, 0.9, 3.6);
    P.box('trim', x, y, EAVE + 5.1, 1.1, 1.1, 0.25);
  }

  // Ротонда с барабан, овални прозорци, купол и фенер.
  const [rx, ry] = ROTUNDA;
  P.at('wall', cylinder(), rx, ry, EAVE / 2 + 0.6, [4.2, 4.2, EAVE + 1.2]);
  for (const z of [0, 4.5, EAVE + 0.7]) P.at('trim', cylinder(), rx, ry, z + 0.25, [4.5, 4.5, 0.5]);
  P.at('base', cylinder(), rx, ry, 0.55, [4.35, 4.35, 1.1]);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 - 1.25 + i * (2.5 / 6) + Math.PI * 0.18;
    const ring = P.wall([rx + 4.2 * Math.cos(a - 0.2), ry + 4.2 * Math.sin(a - 0.2)], [rx + 4.2 * Math.cos(a + 0.2), ry + 4.2 * Math.sin(a + 0.2)]);
    const u = ring.length / 2;
    window(ring, u, 1.9, 1.1, 1.7, { top: 'cornice', o: 0.05 });
    window(ring, u, 5.8, 1.2, 3.3, { top: 'arch', o: 0.05 });
    ring.box('trim', u + 0.95, 0.15, 5.2, 0.3, 0.3, 6.2);
    if (i === 3) for (let k = 0; k < 6; k++) ring.box('iron', u - 1.25 + k * 0.5, 0.75, 5.0, 0.06, 0.06, 0.85);
  }
  P.at('trim', cylinder(), rx, ry, EAVE + 1.6, [4.0, 4.0, 0.9]);
  P.at('wall', cylinder(), rx, ry, EAVE + 3.9, [3.3, 3.3, 3.8]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const f = P.wall([rx + 3.32 * Math.cos(a - 0.15), ry + 3.32 * Math.sin(a - 0.15)], [rx + 3.32 * Math.cos(a + 0.15), ry + 3.32 * Math.sin(a + 0.15)]);
    f.sphere('trim', f.length / 2, 0.02, EAVE + 3.9, 0.62, 0.1, 0.8);
    f.sphere('glass', f.length / 2, 0.08, EAVE + 3.9, 0.42, 0.08, 0.58);
  }
  P.at('trim', cylinder(), rx, ry, EAVE + 5.95, [3.6, 3.6, 0.35]);
  P.dome('slate', rx, ry, EAVE + 6.1, 3.55, 3.6, [[1, 0], [0.98, 0.3], [0.9, 0.55], [0.72, 0.8], [0.45, 0.95], [0, 1]]);
  P.at('trim', cylinder(), rx, ry, EAVE + 10.2, [0.85, 0.85, 1.1]);
  P.dome('slate', rx, ry, EAVE + 10.75, 0.95, 0.8);
  P.rod('iron', [rx, ry, EAVE + 11.5], [rx, ry, EAVE + 16], 0.05);

  // Малкото куполче на западния ъгъл.
  P.at('wall', cylinder(), -19.6, -22.6, EAVE + 1.2, [1.8, 1.8, 2.4]);
  P.dome('slate', -19.6, -22.6, EAVE + 2.4, 1.9, 2.1, [[1, 0], [0.95, 0.4], [0.7, 0.8], [0.35, 0.97], [0, 1]]);
  P.rod('iron', [-19.6, -22.6, EAVE + 4.4], [-19.6, -22.6, EAVE + 5.6], 0.06);

}

export const build = building(AXIS, palette, draw);

let column;
function cylinder() {
  column ??= new THREE.CylinderGeometry(1, 1, 1, 40).rotateX(Math.PI / 2);
  return column;
}
