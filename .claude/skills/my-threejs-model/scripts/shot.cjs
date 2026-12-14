// Рендер на подробен модел от dev/model.html (нужен е работещ `python scripts/serve.py`).
//   NODE_PATH=$(npm root -g) node shot.cjs <запис> <изход> "az,el[,dist[,z[,fov]]]" ...
// Пише <изход>-0.png, <изход>-1.png … (1200×720) и печата реда с мешовете и грешките от конзолата.
// SITE=<адрес> сменя сървъра (по подразбиране http://127.0.0.1:8765).
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
const [key, out, ...views] = process.argv.slice(2);
if (!key || !out || !views.length) {
  console.error('node shot.cjs <запис> <изход> "az,el[,dist[,z[,fov]]]" ...');
  process.exit(1);
}
const BASE = process.env.SITE || 'http://127.0.0.1:8765';
mkdirSync(dirname(out), { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [i, v] of views.entries()) {
    const [az, el, dist, z, fov] = v.split(',');
    const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    const q = new URLSearchParams({ key, az, el });
    for (const [k, val] of [['dist', dist], ['z', z], ['fov', fov]]) if (val) q.set(k, val);
    await p.goto(`${BASE}/dev/model.html?${q}`);
    try { await p.waitForFunction(() => window.ready, null, { timeout: 90000 }); } catch { console.log('TIMEOUT'); }
    console.log(`${out}-${i}.png`, await p.innerText('#info').catch(() => ''), errs.join(' | '));
    await p.screenshot({ path: `${out}-${i}.png` });
    await p.close();
  }
  await b.close();
})();
