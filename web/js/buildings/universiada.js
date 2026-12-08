// Зала „Универсиада“ (1961, арх. Александър Баров, Иван Иванчев, Иван Татаров, Д. Владишки),
// бул. „Шипченски проход“ 2, кадастрален контур на запис 'arhitektura:26' (важи и за
// 'koncertni_zali:6'). Модернистичен „изчистен обем“: висока бяла кутия на залата с плосък
// покрив и името отгоре, остъклено фоайе към булеварда (+Y, на североизток) и по-ниско крило
// на запад. Снимките в архива са само отвътре; външният вид е по единствения външен кадър
// в Commons (бяла кутия с надпис „…УНИВЕ…“ над корниза) и е приблизителен.
import { Parts, band, bays, inscription, localPlan, outline, placed, window } from './kit.js';

const AXIS = -43.9;
export const view = { bearing: 225, pitch: 55, maxZoom: 18 };

const palette = {
  wall: '#dcdad2', panel: '#cac9c2', frame: '#8d9193', roof: '#b9bab5', canvas: '#2f5d8c',
  glass: { color: '#3a4950', roughness: 0.25, metalness: 0.2 }, opening: '#2b2d2f',
};

const LOW = 6.6; // фоайето и крилото
const H = 17.5; // залата
const HALL = { x0: -33.8, x1: 36.2, y0: -27.6, y1: 19.0 }; // фоайето е пред залата, до y = 27.5

/** Остъклен партер: стъклена стена с метални профили. */
function curtain(f, from = 0.6, to = f.length - 0.6) {
  f.box('glass', (from + to) / 2, 0.05, 0.3, to - from, 0.08, LOW - 1.3);
  for (let u = from; u <= to + 0.01; u += 1.5) f.box('frame', u, 0.14, 0.3, 0.12, 0.16, LOW - 1.3);
  for (const z of [0.3, 2.9, LOW - 1.1]) f.box('frame', (from + to) / 2, 0.14, z, to - from, 0.16, 0.12);
}

/** Плътна стена на залата: хоризонтални фуги на панелите и лента прозорци под корниза. */
function hall(f, windows = true) {
  for (let z = LOW + 1.5; z < H - 1; z += 1.5) band(f, 'panel', z, 0.05, 0.02);
  band(f, 'panel', H - 0.6, 0.6, 0.12);
  if (windows) for (const u of bays(f.length, 2.4, 2.0)) f.box('glass', u, 0.04, H - 4.4, 1.3, 0.08, 2.6);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);
  const { x0, x1, y0, y1 } = HALL;

  // ниската част по целия контур (фоайе, крило, стълбища)
  P.prism('wall', plan, 0, LOW);
  P.prism('roof', plan, LOW, 0.25);
  for (const f of outline(P, plan[0], 3)) {
    if (f.mid[1] > 27 && f.length > 20) continue; // фасадата към булеварда е отделно
    band(f, 'panel', LOW - 0.5, 0.5, 0.1);
    band(f, 'panel', 0, 0.4, 0.06);
    for (const u of bays(f.length, 3.0, 1.8)) {
      window(f, u, 1.2, 1.6, 1.4, { frame: 'frame', sill: false });
      window(f, u, 3.9, 1.6, 1.4, { frame: 'frame', sill: false });
    }
  }

  // залата: висока кутия с плосък покрив и парапет
  const ring = [[x1, y1], [x0, y1], [x0, y0], [x1, y0]];
  P.prism('wall', [ring], LOW, H - LOW);
  P.prism('roof', [ring], H, 0.15);
  for (let i = 0; i < 4; i++) hall(P.wall(ring[(i + 3) % 4], ring[i]), i !== 1); // отпред е името
  for (const [x, y, w, d] of [[-12, -6, 6, 4], [10, 8, 5, 5], [22, -14, 4, 3]]) P.box('panel', x, y, H, w, d, 1.4);

  // фасадата към булеварда: остъклено фоайе под козирка, входове и името на залата отгоре
  const front = P.wall([x1, y1], [x0, y1]);
  const low = P.wall([37.9, 27.5], [-33.8, 27.6]); // ръбът на контура
  const L = low.length;
  curtain(low);
  low.box('panel', L / 2, 1.6, LOW - 0.6, L - 4, 3.2, 0.4); // козирката
  for (const u of [L * 0.3, L * 0.5, L * 0.7]) low.box('opening', u, 0.2, 0.3, 3.6, 0.06, 2.5);
  low.box('panel', L / 2, 2.4, 0, L - 2, 4.8, 0.3); // площадката и стъпалата пред входа
  low.box('panel', L / 2, 4.9, 0, L - 3, 0.6, 0.15);

  return placed(AXIS, P, (group) => {
    inscription(group, front, 'ЗАЛА   УНИВЕРСИАДА', front.length / 2, 0.06, H - 2.6, 34, 2.2, '#2f5d8c',
      'bold 54px Arial, sans-serif');
  });
}
