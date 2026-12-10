// Статуята на Св. София (Г. Чапкънов, 2000), пл. „Независимост“: обща височина около 24 м.
// Тъмна гранитна колона на стъпален цокъл, разширен капител, отгоре бронзовата фигура (8 м)
// с позлатени корона, лице, деколте, ръце и стъпала. В дясната ръка държи венец, на лявата
// стои бухал. Широките ръкави висят под ръцете, а наметалото се развява назад и вдясно.
// По снимките в object-photos/Паметници/Статуята на София.
//
// Собствена ос: +Y е посоката, в която гледа фигурата (на изток), +X е дясната ѝ ръка.
import * as THREE from 'three';
import { building, lathe } from './kit.js';

const FACE = 89; // посоката на погледа по компас
const AXIS = -FACE; // +Y на модела към FACE
export const view = { bearing: (FACE + 166) % 360, pitch: 62, maxZoom: 19.6 };

const palette = {
  granite: { color: '#55605c', roughness: 0.55 },
  stone: '#6f7a75',
  bronze: { color: '#3a3833', roughness: 0.5, metalness: 0.35 },
  cape: { color: '#3a3833', roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide },
  gold: { color: '#d3a447', roughness: 0.3, metalness: 0.75 },
};

const TOP = 16.25; // горната плоча на капитела, на нея стъпва фигурата

/** Ротационно тяло с гънки: радиусът се мени по ъгъла, повече долу; задната половина на полата се развява по sweep. */
function draped(profile, { folds = 14, depth = 0.06, squash = 0.78, sweep = [0, 0], height = 1 } = {}) {
  const g = lathe(profile, 64);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const low = Math.max(0, 1 - z / height);
    const k = 1 + depth * low * Math.cos(folds * Math.atan2(y, x));
    const back = Math.max(0, (sweep[0] * x - sweep[1] * y) / (Math.hypot(x, y) * Math.hypot(...sweep) || 1)); // 0 отпред, 1 отзад
    const pull = low * low * back;
    p.setXYZ(i, x * k + sweep[0] * pull, y * k * squash + sweep[1] * pull, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Развято платно: от горния ръб (a, b) надолу, отнесено с drift и вълни напреко. */
function sheet([ax, ay, az], [bx, by, bz], drop, drift, waves = 3, wave = 0.18) {
  const nu = 10, nv = 14;
  const pos = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv;
    for (let i = 0; i <= nu; i++) {
      const s = i / nu;
      const w = Math.sin(s * Math.PI * waves) * wave * (0.3 + t);
      pos.push(
        ax + (bx - ax) * s + drift[0] * t ** 1.4 + w * 0.4,
        ay + (by - ay) * s + drift[1] * t ** 1.2 + w,
        az + (bz - az) * s - drop * t + drift[2] * t * t,
      );
    }
  }
  const index = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const ball = new THREE.SphereGeometry(1, 18, 12);
const wreath = new THREE.TorusGeometry(0.36, 0.04, 6, 28);
const crown = lathe([[0.25, 0], [0.26, 0.12], [0.24, 0.13], [0.23, 0.02]], 28);
const id = new THREE.Matrix4();

/** Елипсоид с център (x, y, z) и полуоси (rx, ry, rz), завъртян около Z на angle. */
function blob(P, name, [x, y, z], [rx, ry, rz], angle = 0, tilt = 0) {
  P.add(name, ball, new THREE.Matrix4().makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationZ(angle))
    .multiply(new THREE.Matrix4().makeRotationX(tilt))
    .scale(new THREE.Vector3(rx, ry, rz)));
}

/** Крайник от a до b: цилиндър с радиус r. */
function limb(P, name, a, b, r) {
  P.rod(name, a, b, r);
  blob(P, name, b, [r, r, r]);
}

function draw(P) {
  // Цокъл, колона и капител от тъмен гранит.
  P.box('stone', 0, 0, 0, 5.7, 5.7, 0.35);
  P.box('granite', 0, 0, 0.35, 4.4, 4.4, 0.55);
  P.box('granite', 0, 0, 0.9, 2.7, 2.7, 1.7);
  P.box('stone', 0, 0, 2.6, 2.9, 2.9, 0.25);
  P.hip('granite', 0, 0, 2.85, 1.95, 1.95, 11.9, 1.7, 1.7);
  P.box('stone', 0, 0, 14.4, 1.95, 1.95, 0.3);
  P.hip('granite', 0, 0, 14.7, 1.8, 1.8, 1.15, 2.9, 2.9);
  P.box('granite', 0, 0, 15.85, 3.0, 3.0, 0.4);

  const z = TOP;
  // Фигурата: рокля до земята с гънки, полата отнесена назад и вдясно, тесен корсаж.
  P.own('bronze', draped([[0.0, 0], [0.62, 0.05], [0.7, 0.4], [0.62, 1.6], [0.5, 2.8], [0.4, 3.7], [0.38, 4.1],
    [0.46, 4.6], [0.52, 5.05], [0.5, 5.35], [0.32, 5.55], [0.0, 5.6]],
  { folds: 13, depth: 0.09, squash: 0.72, sweep: [0.55, -0.6], height: 4.2 }), new THREE.Matrix4().makeTranslation(0, 0, z));
  P.box('gold', 0, 0.06, z + 3.78, 0.86, 0.62, 0.12); // колан
  blob(P, 'gold', [0, 0.3, z + 4.98], [0.25, 0.1, 0.22]); // деколте
  for (const s of [-1, 1]) blob(P, 'gold', [s * 0.17, 0.42, z + 0.06], [0.09, 0.17, 0.07]); // стъпала

  // Наметалото: от раменете назад, развято вдясно и надолу до петите.
  P.own('cape', sheet([-0.5, -0.25, z + 5.4], [0.55, -0.3, z + 5.35], 5.0, [1.35, -1.1, 0.6], 3, 0.2), id);
  P.own('cape', sheet([0.45, -0.05, z + 5.3], [0.55, -0.45, z + 5.3], 4.2, [1.0, -0.5, 0.4], 2, 0.15), id);

  // Шия, лице и коса, корона.
  limb(P, 'gold', [0, 0.02, z + 5.45], [0, 0.04, z + 5.8], 0.13);
  blob(P, 'gold', [0, 0.06, z + 6.08], [0.2, 0.23, 0.3]);
  blob(P, 'bronze', [0, -0.08, z + 6.16], [0.24, 0.22, 0.31]); // коса
  blob(P, 'bronze', [0, -0.3, z + 6.02], [0.18, 0.16, 0.2]); // кок
  P.add('gold', crown, new THREE.Matrix4().makeTranslation(0, -0.02, z + 6.3));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i - 2) * 0.45;
    blob(P, 'gold', [0.25 * Math.cos(a), -0.02 + 0.25 * Math.sin(a), z + 6.47], [0.035, 0.035, 0.08]);
  }

  // Дясната ръка встрани с венеца; ръкавът виси под нея.
  const rs = [0.48, 0, z + 5.25], re = [1.1, 0.3, z + 5.05], rh = [1.8, 0.55, z + 5.2];
  limb(P, 'bronze', rs, re, 0.15);
  limb(P, 'gold', re, rh, 0.09);
  blob(P, 'gold', rh, [0.1, 0.08, 0.12]);
  P.own('cape', sheet([0.5, -0.02, z + 5.2], [1.15, 0.22, z + 5.0], 1.5, [-0.1, -0.25, 0.25], 2, 0.12), id);
  // Венецът е изправен, с лице напред.
  const ring = new THREE.Matrix4().makeTranslation(rh[0] + 0.3, rh[1] + 0.08, rh[2] + 0.02)
    .multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  P.add('bronze', wreath, ring);
  for (let i = 0; i < 18; i++) {
    // Листата по пръстена, наклонени по посоката му.
    const a = i * Math.PI / 9;
    P.add('bronze', ball, ring.clone().multiply(new THREE.Matrix4().makeTranslation(0.36 * Math.cos(a), 0.36 * Math.sin(a), 0))
      .multiply(new THREE.Matrix4().makeRotationZ(a + 0.5)).scale(new THREE.Vector3(0.05, 0.13, 0.05)));
  }

  // Лявата ръка напред и встрани, позлатената длан нагоре; бухалът на предмишницата.
  const ls = [-0.48, 0, z + 5.25], le = [-1.05, 0.45, z + 5.15], lh = [-1.65, 1.15, z + 5.32];
  limb(P, 'bronze', ls, le, 0.15);
  limb(P, 'gold', le, lh, 0.09);
  blob(P, 'gold', lh, [0.1, 0.13, 0.05]);
  P.own('cape', sheet([-1.08, 0.42, z + 5.08], [-0.5, -0.02, z + 5.2], 1.6, [0.1, -0.3, 0.3], 2, 0.12), id);
  const owl = [-1.12, 0.58, z + 5.55];
  blob(P, 'bronze', owl, [0.16, 0.15, 0.24]);
  blob(P, 'bronze', [owl[0], owl[1] + 0.02, owl[2] + 0.27], [0.13, 0.12, 0.12]);
  for (const s of [-1, 1]) {
    // Разперените криле, вдигнати нагоре и навън.
    P.add('bronze', ball, new THREE.Matrix4().makeTranslation(owl[0] + s * 0.3, owl[1] - 0.06, owl[2] + 0.2)
      .multiply(new THREE.Matrix4().makeRotationY(-s * 0.6))
      .scale(new THREE.Vector3(0.34, 0.05, 0.13)));
  }
}

export const build = building(AXIS, palette, draw);
