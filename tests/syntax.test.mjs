// Всеки модул на сайта се разбира от JavaScript. Синтактична грешка (например име, обявено два пъти
// в main.js) спира цялата страница, а другите тестове не зареждат main.js.
//   node --test "tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const web = fileURLToPath(new URL('../web/', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return name === 'vendor' || name === 'data' ? [] : walk(path);
  return name.endsWith('.js') ? [path] : [];
});

test('всички модули на сайта са без синтактични грешки', async () => {
  const files = walk(web);
  const failed = [];
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map((file) => run(process.execPath, ['--check', file]).catch((error) => {
      const line = error.stderr?.split('\n').find((text) => /Error/.test(text));
      failed.push(`${file.slice(web.length)}: ${line ?? error.message}`);
    })));
  }
  assert.ok(files.length > 50, `модулите са ${files.length}`);
  assert.deepEqual(failed, []);
});
