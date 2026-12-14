// Сравнение „преди / сега“ на модел: картинка от едни и същи изгледи и самостоятелен HTML
// с въртене и превключване „Преди / Сега“ (отваря се без сървър и без интернет).
//
//   NODE_PATH=$(npm root -g) node compare.cjs <запис> <изход> [--before <commit>] [изгледи…]
//   пример: node $S/compare.cjs t:2758 out/ruska --before origin/main 320,4,55,10 150,25,65
//
// „Преди“ е моделът, който картата показва в commit-а --before (по подразбиране: HEAD, ако в
// web/ има непотвърдени промени, иначе HEAD~1). Ако тогава записът няма подробен модел, това е
// резервният (храм от temple.js или параметричен от landmark-designs.js). „Сега“ е текущото копие.
// Пише <изход>.jpg (решетка: редовете са изгледите, колоните са Преди и Сега) и <изход>.html.
// Изгледът е az,el[,dist[,z[,fov]]], както при shot.cjs. Без изгледи: 4 стандартни.
// Пуска се от корена на хранилището; нужни са git, python3 и Playwright.
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = process.argv.slice(2);
const beforeAt = args.indexOf('--before');
let before = null;
if (beforeAt >= 0) before = args.splice(beforeAt, 2)[1];
const [key, out, ...viewArgs] = args;
if (!key || !out) {
  console.error('node compare.cjs <запис> <изход> [--before <commit>] [az,el[,dist[,z[,fov]]] …]');
  process.exit(1);
}
const views = (viewArgs.length ? viewArgs : ['320,8', '140,8', '60,40', '230,25']).map((v) => v.split(','));
const root = execFileSync('git', ['rev-parse', '--show-toplevel']).toString().trim();
const git = (...a) => execFileSync('git', a, { cwd: root }).toString().trim();
if (!before) before = git('status', '--porcelain', 'web/') ? 'HEAD' : 'HEAD~1';
const shortSha = git('rev-parse', '--short', before);
const beforeLabel = shortSha.startsWith(before) ? shortSha : `${before} (${shortSha})`;
const page = fs.readFileSync(path.join(__dirname, '..', 'assets', 'compare.html'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-'));
const worktree = path.join(tmp, 'before');
const PORTS = { before: 8771, now: 8772 };
const servers = [];
const placed = [];

function cleanup() {
  for (const s of servers) s.kill();
  for (const f of placed) fs.rmSync(f, { force: true });
  try { git('worktree', 'remove', '--force', worktree); } catch { /* вече е махнато */ }
  fs.rmSync(tmp, { recursive: true, force: true });
}

async function serve(dir, port) {
  const file = path.join(dir, 'web', '_compare.html');
  fs.writeFileSync(file, page);
  placed.push(file);
  servers.push(spawn('python3', [path.join(dir, 'scripts', 'serve.py'), String(port)], { stdio: 'ignore' }));
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/_compare.html`)).ok) return; } catch { /* още не е готов */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`сървърът на ${port} не тръгна`);
}

(async () => {
  try {
    git('worktree', 'add', '--quiet', '--detach', worktree, before);
    await serve(worktree, PORTS.before);
    await serve(root, PORTS.now);
    const browser = await chromium.launch({ args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const shots = { before: [], now: [] }, dumps = {};
    for (const side of ['before', 'now']) {
      for (const [i, [az, el, dist, z, fov]] of views.entries()) {
        const p = await browser.newPage({ viewport: { width: 900, height: 700 } });
        const errors = [];
        p.on('pageerror', (e) => errors.push(String(e)));
        const q = new URLSearchParams({ key, az, el });
        for (const [k, v] of [['dist', dist], ['z', z], ['fov', fov]]) if (v) q.set(k, v);
        await p.goto(`http://127.0.0.1:${PORTS[side]}/_compare.html?${q}`);
        const ok = await p.waitForFunction(() => window.ready, null, { timeout: 90000 }).then(() => true, () => false);
        const info = await p.innerText('#info').catch(() => '');
        if (!ok) console.log(side, i, 'НЕ СЕ ЗАРЕДИ', errors.join(' | '));
        else console.log(side, i, info, errors.join(' | '));
        shots[side].push((await p.screenshot({ type: 'png' })).toString('base64'));
        if (ok && !dumps[side]) dumps[side] = await p.evaluate(() => window.dump());
        await p.close();
      }
    }
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

    // Решетката: HTML с картинките, заснет като едно изображение.
    const grid = await browser.newPage({ viewport: { width: 1800, height: 700 * views.length + 70 } });
    const cell = (b64) => `<img src="data:image/png;base64,${b64}" width="900" height="700">`;
    await grid.setContent(`<body style="margin:0;font:bold 30px system-ui;background:#fff">
      <div style="display:flex;height:70px;align-items:center"><div style="width:900px;text-align:center">ПРЕДИ · ${beforeLabel}</div><div style="width:900px;text-align:center">СЕГА</div></div>
      ${views.map((_, i) => `<div style="display:flex">${cell(shots.before[i])}${cell(shots.now[i])}</div>`).join('')}</body>`);
    await grid.screenshot({ path: `${out}.jpg`, type: 'jpeg', quality: 85, fullPage: true });
    await browser.close();

    // Самостоятелният HTML: three.js е вграден, геометрията е в base64 (сантиметри, Int32).
    const pack = (d) => d && {
      kind: d.kind, meshes: d.meshes, triangles: d.triangles, size: d.size,
      parts: d.meshesData.map((m) => ({
        color: m.color, metalness: m.metalness, roughness: m.roughness,
        positions: Buffer.from(Int32Array.from(m.positions).buffer).toString('base64'),
        index: m.index && Buffer.from(Uint32Array.from(m.index).buffer).toString('base64'),
      })),
    };
    const data = { key, before: beforeLabel, models: { before: pack(dumps.before), now: pack(dumps.now) } };
    const three = fs.readFileSync(path.join(root, 'web', 'vendor', 'three', 'three.module.js')).toString('base64');
    const viewer = fs.readFileSync(path.join(__dirname, '..', 'assets', 'compare-viewer.html'), 'utf8')
      .replace('__THREE__', `data:text/javascript;base64,${three}`)
      .replace('__DATA__', () => JSON.stringify(data))
      .replaceAll('__KEY__', key);
    fs.writeFileSync(`${out}.html`, viewer);
    console.log(`${out}.jpg\n${out}.html (${(fs.statSync(`${out}.html`).size / 1e6).toFixed(1)} MB)`);
  } finally {
    cleanup();
  }
})().catch((e) => { console.error(e); cleanup(); process.exit(1); });
