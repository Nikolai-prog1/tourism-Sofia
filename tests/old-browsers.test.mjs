// По-старите браузъри, с които картата трябва да работи: Safari на iPhone с iOS 15 (15.4), Firefox 115, последният
// за Windows 7 и 8, и Chrome 95–106 на Android 5 и 6. Една грешка в тях при зареждане спира цялата карта.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { plate } from '../web/js/vehicle-markers.js';

const web = new URL('../web/', import.meta.url);
const scripts = readdirSync(new URL('js/', web), { recursive: true })
  .map((name) => name.replaceAll('\\', '/')).filter((name) => name.endsWith('.js'))
  .map((name) => [name, readFileSync(new URL('js/' + name, web), 'utf8')]);

test('Модулите се внасят с адрес: import map няма в Safari преди 16.4 и във Firefox преди 108', () => {
  const bare = scripts.flatMap(([name, text]) =>
    [...text.matchAll(/^\s*(?:import|export)\b[^'"\n]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(?\s*['"]([^'"]+)['"]/gm)]
      .map((m) => m[1] ?? m[2]).filter((url) => !/^\.\.?\//.test(url)).map((url) => `${name}: ${url}`));
  assert.deepEqual(bare, []);
  const room = readFileSync(new URL('vendor/three/addons/environments/RoomEnvironment.js', web), 'utf8');
  assert.match(room, /from '\.\.\/\.\.\/three\.module\.js'/);
  for (const page of ['index.html', 'en.html']) assert.doesNotMatch(readFileSync(new URL(page, web), 'utf8'), /importmap/);
});

test('Скриптовете не търсят с :has(): във Firefox преди 121 това е грешка, а не празен резултат', () => {
  const found = scripts.filter(([, text]) => /(?:querySelector(?:All)?|closest|matches)\([^)\n]*:has\(/.test(text)).map(([name]) => name);
  assert.deepEqual(found, []);
});

test('Скриптовете не ползват методи, които ги няма в тези браузъри', () => {
  const late = /\.(?:findLast|findLastIndex|toSorted|toReversed|toSpliced|isSubsetOf|isSupersetOf)\(|\b(?:Object|Map)\.groupBy\(|\bstructuredClone\(|\bPromise\.withResolvers\(|\bAbortSignal\.(?:any|timeout)\(/;
  assert.deepEqual(scripts.filter(([, text]) => late.test(text)).map(([name]) => name), []);
});

test('Височината е в --dvh: без заместител в Chrome преди 108 картичката покрива целия екран', () => {
  const styles = readdirSync(new URL('css/', web)).map((name) => [name, readFileSync(new URL('css/' + name, web), 'utf8')]);
  assert.deepEqual(styles.filter(([, text]) => /\d[dsl]v[hw]\b/.test(text)).map(([name]) => name), ['tokens.css']);
  assert.match(styles.find(([name]) => name === 'tokens.css')[1],
    /:root \{ --dvh: 1vh; \}\s+@supports \(height: 1dvh\) \{ :root \{ --dvh: 1dvh; \} \}/);
});

test('Адрес с наша схема не се чете с new URL: преди Chrome 130 и във Firefox до 2024 г. името на сайта остава в пътя', () => {
  const found = scripts.filter(([, text]) => /addProtocol\(/.test(text) && /new URL\(url\)/.test(text)).map(([name]) => name);
  assert.deepEqual(found, []);
});

test('Табелката на превозно средство се рисува и без roundRect', () => {
  const calls = [];
  const note = (name) => (...args) => calls.push([name, ...args]);
  plate({ moveTo: note('moveTo'), arcTo: note('arcTo'), closePath: note('closePath') }, 10, 20, 40, 16, 6);
  assert.deepEqual(calls, [['moveTo', 16, 20], ['arcTo', 50, 20, 50, 36, 6], ['arcTo', 50, 36, 10, 36, 6],
    ['arcTo', 10, 36, 10, 20, 6], ['arcTo', 10, 20, 50, 20, 6], ['closePath']]);
  const native = [];
  plate({ roundRect: (...args) => native.push(args) }, 1, 2, 3, 4, 5);
  assert.deepEqual(native, [[1, 2, 3, 4, 5]]);
});
