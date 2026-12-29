// Слага една версия на изданието на всички импорти на сайта, преди публикуване.
//
//   node scripts/stamp.mjs <папка> <версия>      # например _site и краткият номер на commit-а
//
// Изходният код в web/ няма ?v=. GitHub Pages казва на браузърите да пазят файловете до 10 минути;
// с една версия на всеки импорт новото издание се зарежда цялото, без смесване на стари и нови
// модули. Данните взимат същата версия през readJSON в web/js/data.js.
// Пипат се само относителни адреси към .js и .css; vendor/ и външните адреси остават.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const tag = (url, version) => `${url.replace(/\?v=[^'"`)]*$/, '')}?v=${version}`;
// В импортите на JS относителен е само адрес с ./ или ../ (иначе е голо име, а такива няма: tests/old-browsers.test.mjs).
const moduleUrl = (url) => /^\.\.?\//.test(url) && !url.includes('/vendor/');
// В src/href на HTML относителен е всеки адрес без схема и без vendor/.
const pageUrl = (url) => !/^[a-z]+:|^\/\//i.test(url) && !/(^|\/)vendor\//.test(url);

/** Връща текста на един файл с версия във всички относителни импорти. */
export function stamp(text, kind, version) {
  const put = (url, ok = moduleUrl) => ok(url) ? tag(url, version) : url;
  if (kind === '.js' || kind === '.html') {
    // import … from './x.js', import './x.js', import('./x.js')
    text = text.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+\.js(?:\?v=[^'"]*)?)\2/g,
      (m, head, q, url) => `${head}${q}${put(url)}${q}`);
    // Входният модул на нишката, подаден като new URL('./worker.js', import.meta.url).
    text = text.replace(/(\bnew URL\s*\(\s*)(['"])([^'"]+\.js(?:\?v=[^'"]*)?)\2(?=\s*,\s*import\.meta\.url\s*\))/g,
      (m, head, q, url) => `${head}${q}${put(url)}${q}`);
  }
  if (kind === '.html') {
    // <script src="js/main.js">, <link href="css/app.css">
    text = text.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=)(["'])([^"']+\.(?:js|css)(?:\?v=[^"']*)?)\2/g,
      (m, head, q, url) => `${head}${q}${put(url, pageUrl)}${q}`);
  }
  if (kind === '.css') {
    text = text.replace(/(@import\s+url\(\s*)(["']?)([^"')]+\.css(?:\?v=[^"')]*)?)\2(\s*\))/g,
      (m, head, q, url, tail) => `${head}${q}${put(url, pageUrl)}${q}${tail}`);
  }
  return text;
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { if (name !== 'vendor' && name !== 'data') yield* files(path); }
    else if (['.js', '.html', '.css'].includes(extname(name))) yield path;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, version] = process.argv.slice(2);
  if (!dir || !/^[\w-]+$/.test(version ?? '')) {
    console.error('node scripts/stamp.mjs <папка> <версия>');
    process.exit(1);
  }
  let changed = 0;
  for (const path of files(dir)) {
    const text = readFileSync(path, 'utf8');
    const out = stamp(text, extname(path), version);
    if (out !== text) { writeFileSync(path, out); changed++; }
  }
  console.log(`Версия ${version}: ${changed} файла.`);
}
