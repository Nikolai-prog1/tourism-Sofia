// Подготвя проверено издание на сайта от точен commit, без да го качва.
//
//   node scripts/release.mjs <нова папка> [commit]      # по подразбиране HEAD
//
// Взима файловете от Git, а не от работната папка, затова незавършена работа не влиза. Пуска
// тестовете върху същия commit, маха dev/, слага версията (stamp.mjs) и проверява готовата папка
// (check_site.mjs). Папката остава само ако всичко е минало; тогава тя е пълното дърво за gh-pages.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [target, ref = 'HEAD'] = process.argv.slice(2);
if (!target || existsSync(target)) {
  console.error(target ? `${target} вече съществува` : 'node scripts/release.mjs <нова папка> [commit]');
  process.exit(1);
}
const out = resolve(target);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const sha = git('rev-parse', '--verify', `${ref}^{commit}`);
const version = sha.slice(0, 8);
const source = mkdtempSync(join(tmpdir(), 'sofia-release-'));
const run = (...args) => execFileSync(process.execPath, args, { cwd: source, stdio: 'inherit' });
let ready = false;
try {
  // autocrlf=false: файловете са байт по байт като в Git и на Windows
  git('-c', 'core.autocrlf=false', 'archive', '--format=tar', '-o', join(source, 'source.tar'), sha, 'web', 'tests', 'scripts', '.github');
  execFileSync('tar', ['-xf', 'source.tar'], { cwd: source });
  run('--test', ...readdirSync(join(source, 'tests')).filter((name) => name.endsWith('.test.mjs')).map((name) => `tests/${name}`));
  // Преместване, а копие само ако временната папка е на друг диск.
  try { renameSync(join(source, 'web'), out); } catch { cpSync(join(source, 'web'), out, { recursive: true }); }
  rmSync(join(out, 'dev'), { recursive: true, force: true });
  writeFileSync(join(out, '.nojekyll'), '');
  run('scripts/stamp.mjs', out, version);
  run('scripts/check_site.mjs', out, version);
  ready = true;
  console.log(`Готово издание ${version} в ${out}`);
} catch (error) {
  console.error(`Изданието е спряно: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (!ready) rmSync(out, { recursive: true, force: true });
  rmSync(source, { recursive: true, force: true });
}
