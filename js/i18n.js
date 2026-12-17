// Езикът на страницата. index.html е на български, en.html е английската ѝ версия (прави я
// scripts/build_en.mjs). Езикът се чете от <html lang>; преводите са в en.js и се зареждат само там.
//
//   tr('Спирка {n} от {m}', { n: 2, m: 9 })  превод на текст от интерфейса; без превод остава българският
//   localize(данни)                         превежда на място текстовете в прочетен JSON (вж. data.js)
//   latin('Ж.К. Младост')                   имената от ЦГМ на латиница: спирки и линии
//
// Ключът в en.js е самият български текст. tests/english.test.mjs следи да няма непреведени.
export const lang = globalThis.document?.documentElement?.lang === 'en' ? 'en' : 'bg';
export const english = lang === 'en';
export const locale = english ? 'en-GB' : 'bg-BG';

// Името на обект от OpenStreetMap: на английската страница е на английски или на латиница, ако го има.
export const MAP_NAME = english
  ? ['coalesce', ...['name:en', 'name:latin', 'name_en', 'name'].map((field) => ['get', field])] : '{name}';

const words = english ? (await import('./en.js?v=6785295')).default : {};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
export const tr = (text, values = {}) => fill(words[text] ?? text, values);

/** Сменя всеки низ, който има превод. Имената на файлове остават. */
export function localize(data, dictionary = words) {
  for (const [key, value] of Object.entries(data)) {
    if (key === 'file') continue;
    if (typeof value === 'string') data[key] = dictionary[value] ?? value;
    else if (value && typeof value === 'object') localize(value, dictionary);
  }
  return data;
}

// Обтекаемата система (Закон за транслитерацията): „ия“ в края на думата е „ia“.
const LETTERS = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht',
  ъ: 'a', ь: 'y', ю: 'yu', я: 'ya', і: 'i',
};
const TERMS = [
  [/\bMetrostantsia\b/gi, 'Metro station'], [/\bAvtostantsia\b/gi, 'Bus station'], [/\bTsentralna gara\b/gi, 'Central Railway Station'],
    [/\bZh\. ?k\./gi, 'zh.k.'], [/\b(kv|bl|ul|bul|pl)\./gi, (word) => word.toLowerCase()], [/\bSv\./gi, 'Sv.'],
  // „СВ.КЛИМЕНТ“ в данните на ЦГМ е без интервал и остава с главни букви.
  [/\.([A-Z])([A-Z]{2,})/g, (all, first, rest) => `. ${first}${rest.toLowerCase()}`],
];
export function transliterate(text) {
  const plain = text
    .replace(/ия(?![\p{L}])/gu, 'ia').replace(/ИЯ(?![\p{L}])/gu, 'IA')
    .replace(/[а-яіА-ЯІ]/g, (letter, at, all) => {
      const low = letter.toLowerCase();
      const out = LETTERS[low] ?? letter;
      if (letter === low) return out;
      // В дума само с главни букви и „Ж“ е „ZH“, иначе „Zh“.
      const next = all[at + 1] ?? '', before = all[at - 1] ?? '';
      const caps = /[А-ЯІ]/.test(next) || (!/\p{L}/u.test(next) && /[А-ЯІ]/.test(before));
      return caps ? out.toUpperCase() : out[0].toUpperCase() + out.slice(1);
    });
  return TERMS.reduce((name, [from, to]) => name.replace(from, to), plain);
}
export const latin = (text) => english && text ? transliterate(text) : text;
