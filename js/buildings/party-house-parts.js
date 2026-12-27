// Общи части за масивните представителни сгради: прозорец с кръст, гранитна зидария на редове и
// знамето на България. Прозорецът и зидарията са за Президентството (presidency.js), знамето е и за
// Партийния дом, чиито останали средства са в party-house-kit.js.
import * as THREE from '../../vendor/three/three.module.js';
import { window } from './kit.js?v=efaa036e';

/** Прозорец с кръст от разделители. */
export function pane(f, u, z, w, h, opts = {}) {
  window(f, u, z, w, h, opts);
  const o = (opts.o ?? 0) + 0.09;
  f.box('trim', u, o, z, 0.07, 0.05, opts.top === 'arch' ? h - w / 2 : h);
  f.box('trim', u, o, z + h * 0.66, w, 0.05, 0.07);
}

/**
 * Грапав рустик или гладка зидария: редове блокове от u0 до u1 без отворите [{u, w, z0, z1}].
 * Отвор с арка има и spring, r: над петата блоковете обикалят камъните на арката.
 */
export function masonry(f, u0, u1, z0, z1, holes, { course = 0.6, block = 1.4, o = 0.3, out = 0.05, mat = 'granite', joint = true } = {}) {
  const rows = Math.max(1, Math.round((z1 - z0) / course)), ch = (z1 - z0) / rows;
  if (joint) f.box('joint', (u0 + u1) / 2, o - 0.005, z0, u1 - u0 + 0.6, 0.02, z1 - z0);
  for (let r = 0; r < rows; r++) {
    const za = z0 + r * ch, zb = za + ch;
    let spans = [[u0, u1]];
    for (const h of holes) {
      if (h.z1 <= za || h.z0 >= zb) continue;
      // Над петата на арка отворът се стеснява по окръжността на камъните.
      const half = h.spring !== undefined && zb > h.spring
        ? Math.sqrt(Math.max(0, h.r * h.r - Math.max(0, za - h.spring) ** 2)) : h.w / 2;
      if (half <= 0) continue;
      const a = h.u - half, b = h.u + half;
      spans = spans.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([x, y]) => y - x > 0.12)));
    }
    for (const [s, e] of spans) {
      const n = Math.max(1, Math.round((e - s) / block)), bw = (e - s) / n;
      const cuts = [s];
      for (let x = s + (r % 2 && n > 1 ? bw / 2 : bw); x < e - 0.25; x += bw) cuts.push(x);
      cuts.push(e);
      for (let k = 0; k < cuts.length - 1; k++) {
        const a = cuts[k] + 0.025, b = cuts[k + 1] - 0.025;
        const d = out * (0.75 + 0.5 * Math.abs(Math.sin(r * 12.9898 + k * 78.233 + s)));
        f.box(mat, (a + b) / 2, o + d / 2, za + 0.025, b - a, d, ch - 0.05);
      }
    }
  }
}

/** Знаме на България: три ивици по пилона, развяни по посока на ъгъла dir. */
export function flag(P, x, y, z, w, h, dir = Math.PI / 2) {
  ['white', 'green', 'red'].forEach((mat, i) => {
    const g = new THREE.PlaneGeometry(w, h / 3, 14, 2);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = (p.getX(j) + w / 2) / w;
      p.setZ(j, 0.12 * w * t * Math.sin(t * 7 + 0.6));
    }
    g.translate(w / 2, h - h / 6 - (i * h) / 3, 0).rotateX(Math.PI / 2);
    g.computeVertexNormals();
    P.own(mat, g, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(dir)));
  });
}
