// Тестове на scripts/stamp.mjs: версията на изданието отива на всички относителни импорти.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stamp } from '../scripts/stamp.mjs';

test('импортите в JS получават версия', () => {
  const js = [
    "import * as THREE from 'three';",
    "import { a } from './a.js';",
    "import { b } from '../b.js?v=old';",
    "import './side.js';",
    "const m = () => import('./buildings/ndk.js');",
    "const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });",
    "const r = await import('three/addons/environments/RoomEnvironment.js');",
  ].join('\n');
  assert.equal(stamp(js, '.js', 'abc123'), [
    "import * as THREE from 'three';",
    "import { a } from './a.js?v=abc123';",
    "import { b } from '../b.js?v=abc123';",
    "import './side.js?v=abc123';",
    "const m = () => import('./buildings/ndk.js?v=abc123');",
    "const w = new Worker(new URL('./terrain-worker.js?v=abc123', import.meta.url), { type: 'module' });",
    "const r = await import('three/addons/environments/RoomEnvironment.js');",
  ].join('\n'));
});

test('HTML: страницата и модулите в нея, без vendor/', () => {
  const html = [
    '<link href="vendor/maplibre/maplibre-gl.css" rel="stylesheet">',
    '<link href="css/app.css" rel="stylesheet">',
    '<script src="vendor/maplibre/maplibre-gl.js"></script>',
    '<script type="module" src="js/main.js"></script>',
    "<script type=\"module\">import { x } from '../js/x.js';</script>",
    '<script src="https://cdn.example.com/lib.js"></script>',
  ].join('\n');
  assert.equal(stamp(html, '.html', 'v1'), [
    '<link href="vendor/maplibre/maplibre-gl.css" rel="stylesheet">',
    '<link href="css/app.css?v=v1" rel="stylesheet">',
    '<script src="vendor/maplibre/maplibre-gl.js"></script>',
    '<script type="module" src="js/main.js?v=v1"></script>',
    "<script type=\"module\">import { x } from '../js/x.js?v=v1';</script>",
    '<script src="https://cdn.example.com/lib.js"></script>',
  ].join('\n'));
});

test('CSS: @import', () => {
  assert.equal(stamp('@import url("./tokens.css");', '.css', 'v1'), '@import url("./tokens.css?v=v1");');
});

test('в изходния код на web/ няма ръчни версии ?v=', () => {
  const web = fileURLToPath(new URL('../web/', import.meta.url));
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'vendor' || name === 'data' ? [] : walk(path);
    return /\.(js|html|css)$/.test(name) ? [path] : [];
  });
  for (const path of walk(web)) {
    assert.doesNotMatch(readFileSync(path, 'utf8'), /\?v=\w/, `${path}: версията се слага при публикуване (scripts/stamp.mjs)`);
  }
});
