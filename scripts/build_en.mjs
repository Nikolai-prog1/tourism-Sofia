// Прави web/en.html от web/index.html с преводите в web/js/en.js.
//
//   node scripts/build_en.mjs
//
// Пусни го след всяка промяна в index.html или в en.js. Не редактирай en.html на ръка:
// tests/english.test.mjs проверява, че файлът съвпада с това, което прави скриптът.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CYRILLIC = /[А-Яа-я]/;
const ATTRIBUTES = /(\s(?:content|title|aria-label|placeholder|alt)=")([^"]*)(")/g;
const SWITCH = /<a class="lang"[^>]*>[^<]*<\/a>/;
const TO_BULGARIAN = '<a class="lang" href="./" lang="bg" hreflang="bg" aria-label="Българска версия" title="Българска версия">БГ</a>';

/** Връща английската страница и списъка с текстовете без превод. */
export function english(html, words) {
  const missing = new Set();
  function translate(text) {
    if (!CYRILLIC.test(text)) return text;
    const [, before, core, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (Object.hasOwn(words, core)) return before + words[core] + after;
    // „Име на храм: “ пред автора на снимката.
    const name = core.replace(/:$/, '');
    if (Object.hasOwn(words, name)) return `${before}${words[name]}:${after}`;
    missing.add(core);
    return text;
  }
  const page = html.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map((part) => {
    if (part.startsWith('<!--')) return part.startsWith('<!--gen:') || part.startsWith('<!--/gen:') ? part : '';
    if (part.startsWith('<')) return part.replace(ATTRIBUTES, (all, head, value, tail) => head + translate(value) + tail);
    return translate(part);
  }).join('')
    .replace('<html lang="bg">', '<html lang="en">')
    .replace(/((?:rel="canonical" href|property="og:url" content)="[^"]+\/)"/g, '$1en.html"')
    .replace(SWITCH, TO_BULGARIAN);
  return { page, missing: [...missing] };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const web = new URL('../web/', import.meta.url);
  const { default: words } = await import(new URL('js/en.js', web));
  const { page, missing } = english(readFileSync(new URL('index.html', web), 'utf8'), words);
  if (missing.length) {
    console.error('Без превод в web/js/en.js:\n' + missing.map((text) => '  ' + text).join('\n'));
    process.exit(1);
  }
  writeFileSync(new URL('en.html', web), page);
  console.log('web/en.html е обновен.');
}
