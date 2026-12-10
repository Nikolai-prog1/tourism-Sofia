// Контурът на сграда в собствена ос, в метри от footprint.at.
//
//   node scripts/dev/plan.mjs arhitektura:29 [muzei:16=-11.8 ...]
//
// Ключът е записът от тематичния слой. Без "=ъгъл" оста се изчислява от най-дългите ръбове,
// а с него е зададена в градуси от изток, същото като AXIS в модела. Мястото и контурът са
// по web/js/sites.js, а метрите и оста по web/js/frame.js, както в моделите на картата.
import { readFileSync } from 'node:fs';
import { createSites } from '../../web/js/sites.js';
import { axisOf, localPlan, metresFrom, ringsAround } from '../../web/js/frame.js';

const web = new URL('../../web/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, web), 'utf8'));
const atlas = read('data/city/manifest.json');
const sites = createSites(read('data/layers.json'));
const round = (n) => Math.round(n * 10) / 10;

if (process.argv.length < 3) {
  console.error('node scripts/dev/plan.mjs <запис>[=ос] ...');
  process.exit(1);
}
for (const arg of process.argv.slice(2)) {
  const [key, forced] = arg.split('=');
  const { ref, footprint } = sites.place(key, atlas);
  if (!footprint) { console.log(key, 'no footprint'); continue; }
  const metres = ringsAround(footprint.rings, footprint.at, metresFrom(footprint.at));
  const axis = forced ? Number(forced) : axisOf(metres[0]);
  console.log(`== ${key} ref ${ref} h ${footprint.height} at ${JSON.stringify(footprint.at)} axis(deg from east) ${axis.toFixed(1)} rings ${footprint.rings.length}`);
  for (const ring of localPlan(footprint, axis)) {
    const pts = ring.map(([x, y]) => [round(x), round(y)]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    console.log(`  bbox x ${Math.min(...xs)}..${Math.max(...xs)} y ${Math.min(...ys)}..${Math.max(...ys)} n=${pts.length}`);
    console.log('  ', JSON.stringify(pts));
  }
}
