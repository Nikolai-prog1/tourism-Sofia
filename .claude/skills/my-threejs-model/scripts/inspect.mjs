// Строи модела на запис така, както тестовете, и печата мешове, триъгълници, време за строене,
// кутията в света и центъра на кутията в собствената ос (за align.py --centre).
//   node .claude/skills/my-threejs-model/scripts/inspect.mjs <запис> [--axis <градуси>]
// Пуска се от корена на хранилището. AXIS се чете от файла на модела; --axis го сменя.
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = pathToFileURL(process.cwd() + '/');
register(new URL('tests/support/three-hooks.mjs', root).href, new URL('tests/', root).href);
const web = new URL('web/', root);
const [key, ...rest] = process.argv.slice(2);
if (!key) { console.error('node inspect.mjs <запис> [--axis градуси]'); process.exit(1); }
const THREE = await import('three');
const { createSites } = await import(new URL('js/sites.js', web).href);
const { metresFrom } = await import(new URL('js/frame.js', web).href);
const { detailed } = await import(new URL('js/buildings/registry.js', web).href);
const read = (p) => JSON.parse(readFileSync(new URL(p, web), 'utf8'));
if (!detailed[key]) { console.error(`Няма ред за ${key} в registry.js`); process.exit(1); }
const place = createSites(read('data/layers.json')).place(key, read('data/city/manifest.json'));
const mod = await detailed[key]();
const t0 = performance.now();
const model = mod.build(place.footprint, metresFrom(place.footprint.at));
const ms = performance.now() - t0;
model.updateMatrixWorld(true);
let meshes = 0, tris = 0;
const materials = [];
model.traverse((o) => {
  if (!o.isMesh) return;
  meshes++;
  const g = o.geometry;
  const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
  tris += n;
  materials.push(`${o.material.name || o.material.color?.getHexString?.()}:${Math.round(n)}`);
});
const box = new THREE.Box3().setFromObject(model);
const c = box.getCenter(new THREE.Vector3());
// Центърът в собствената ос: обратно през матрицата на тялото (първото дете с rotation.z).
const shell = model.children.find((o) => o.rotation.z !== 0) ?? model.children[0];
const local = c.clone().applyMatrix4(shell.matrixWorld.clone().invert());
const r = (v) => Math.round(v * 100) / 100;
const axisArg = rest.indexOf('--axis');
console.log(JSON.stringify({
  key, meshes, triangles: Math.round(tris), ms: Math.round(ms),
  min: [r(box.min.x), r(box.min.y), r(box.min.z)], max: [r(box.max.x), r(box.max.y), r(box.max.z)],
  axis: axisArg >= 0 ? +rest[axisArg + 1] : r(shell.rotation.z * 180 / Math.PI),
  centre: [r(local.x), r(local.y), r(c.z)],
  height: model.userData.height ?? r(box.max.z),
}, null, 1));
if (meshes > 24) console.log('ВНИМАНИЕ: повече от 24 меша — събирай геометрията по материали.');
