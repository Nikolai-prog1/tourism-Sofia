// Бутонът към картата работи и преди скриптът на страницата да е дошъл: при 3G дотогава минават 4–6 секунди.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const page of ['index.html', 'en.html']) {
  test(`${page}: ранното натискане показва зареждането и остава в адреса`, () => {
    const html = readFileSync(new URL('../web/' + page, import.meta.url), 'utf8');
    const [, code] = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(html.indexOf(code) < html.indexOf('rel="stylesheet"'), 'след стиловете би ги чакал');

    let click;
    const location = {}, classes = new Set(['is-intro']);
    new Function('addEventListener', 'location', 'document', code)((type, listener) => { click = listener; }, location,
      { body: { classList: { remove: (name) => classes.delete(name) } } });
    const on = (selector, defaultPrevented = false) => click({ defaultPrevented, target: { closest: (s) => s === selector || null } });

    on('.lang');
    on('.intro__open', true); // вече го е поел intro.js
    click({ target: {} });
    assert.deepEqual([location.hash, classes.size], [undefined, 1]);
    on('.intro__open');
    assert.deepEqual([location.hash, classes.size], ['stage', 0]);
  });
}
