// Комплекс „България“: хотел-ресторант и концертна зала (арх. Станчо Белковски и Иван Данчов,
// 1934–1937), бул. „Цар Освободител“ 4, кадастрален контур 68134.100.123.1. Хотелът е северната
// част на контура с фасада към булеварда: гладък камък, пет етажа правилни прозорци над тъмен
// остъклен партер с изнесен бронзов витринен пояс в западния край и сенници. Залата и крилата
// са зад него, по-ниски. Моделът важи и за 'koncertni_zali:2' (зала „България“).
// По снимка 06 на хотела; 01–05 в папката не са на хотела, а снимките на залата са отвътре.
import { Parts, band, bays, localPlan, outline, placed, window } from './kit.js';

const AXIS = -33.9;
export const view = { bearing: 200, pitch: 55, maxZoom: 18.3 };

const palette = {
  wall: '#e2d9c7', trim: '#ece6d9', shade: '#cdc2ae', granite: '#4b4743', bronze: { color: '#7a5d33', metalness: 0.5, roughness: 0.45 },
  canvas: '#e9e4da', roof: '#8a8b87', opening: '#2d2925', glass: { color: '#36434a', roughness: 0.3 },
};

const GROUND = 4.6; // партерът
const STOREY = 2.85;
const H = 19.4; // хотелът
const BACK = 15.8; // залата и крилата
// хотелската част на контура (север): фасадата е ръбът от (21.6, 45.4) до (−19.8, 41.2)
const HOTEL = [[21.6, 45.4], [-19.8, 41.2], [-21.8, 23.1], [14.6, 25.0], [14.4, 26.8], [18.9, 27.4]];
const FRONT = [[21.6, 45.4], [-19.8, 41.2]];

/** Етажите над партера: прозорци с каменни рамки, пояс над партера и корниз. */
function upper(f, top, floors) {
  band(f, 'shade', GROUND, 0.45, 0.25);
  band(f, 'trim', top - 0.55, 0.55, 0.5);
  band(f, 'shade', top - 0.9, 0.35, 0.25);
  for (const u of bays(f.length, 3.2, 1.8)) {
    for (let k = 0; k < floors; k++) window(f, u, GROUND + 0.75 + k * STOREY, 1.5, 1.8, { sill: k > 0 });
  }
}

/** Обикновена стена: каменен партер с прозорци и етажите над него. */
function plain(f, top, floors) {
  band(f, 'shade', 0, GROUND, 0.08);
  for (const u of bays(f.length, 3.2, 1.8)) window(f, u, 1.0, 1.4, 2.4, { top: 'cornice', o: 0.08 });
  upper(f, top, floors);
}

export function build(footprint) {
  const P = new Parts(palette);
  const plan = localPlan(footprint, AXIS);

  // залата и крилата по целия контур, хотелът отгоре като по-висок обем
  P.prism('wall', plan, 0, BACK);
  P.prism('roof', plan, BACK, 0.3);
  P.prism('wall', [HOTEL], 0, H);
  P.prism('roof', [HOTEL], H, 0.3);
  for (const f of outline(P, plan[0], 3)) {
    if (f.mid[1] > 22) continue; // стените на хотела са отделно
    plain(f, BACK, 4);
  }
  for (const f of outline(P, [...HOTEL, HOTEL[0]], 3)) {
    band(f, 'wall', BACK - 0.05, 0.45, 0.03); // покрива ръба на покрива на залата в равнината на стената
    if (f.mid[1] > 40) continue; // фасадата към булеварда
    if (f.mid[1] < 27.5 && Math.abs(f.mid[0]) < 14) { upper(f, H, 5); continue; } // над покрива на залата
    plain(f, H, 5);
  }

  // фасадата към булеварда (на север): движим се от изток на запад
  const f = P.wall(...FRONT);
  const L = f.length;
  band(f, 'wall', BACK - 0.05, 0.45, 0.03);
  upper(f, H, 5);
  band(f, 'granite', 0, 0.6, 0.15);
  const piers = bays(L, 3.2, 0.2);
  for (const u of piers) f.box('trim', u, 0.12, 0.6, 0.6, 0.24, GROUND - 0.6);
  for (let i = 0; i < piers.length - 1; i++) {
    const u = (piers[i] + piers[i + 1]) / 2;
    f.box('glass', u, 0.06, 0.6, 2.5, 0.06, GROUND - 1.0);
    f.box('bronze', u, 0.12, GROUND - 1.25, 2.6, 0.08, 0.12);
  }
  for (const u of [L * 0.22, L * 0.5]) f.box('opening', u, 0.1, 0.6, 2.2, 0.08, 2.8);
  // изнесеният бронзов витринен пояс в западния край (книжарницата)
  const [b0, b1] = [L * 0.68, L - 0.8];
  f.box('bronze', (b0 + b1) / 2, 0.75, 1.0, b1 - b0, 1.5, 0.2);
  f.box('glass', (b0 + b1) / 2, 1.45, 1.2, b1 - b0 - 0.2, 0.08, 2.9);
  f.box('bronze', (b0 + b1) / 2, 0.75, 4.1, b1 - b0 + 0.2, 1.6, 0.35);
  for (let u = b0; u <= b1 + 0.01; u += (b1 - b0) / 4) f.box('bronze', u, 1.45, 1.2, 0.12, 0.12, 2.9);
  // сенници над витрините в останалата част
  for (let i = 0; i < piers.length - 1; i++) {
    const u = (piers[i] + piers[i + 1]) / 2;
    if (u > b0 - 1) break;
    f.box('canvas', u, 0.7, GROUND - 0.95, 2.7, 1.4, 0.18);
    f.box('canvas', u, 1.38, GROUND - 1.35, 2.7, 0.06, 0.45);
  }

  return placed(AXIS, P);
}
