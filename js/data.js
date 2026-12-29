// Версията на изданието: при публикуване scripts/stamp.mjs добавя ?v=<commit> към всеки импорт,
// включително към този модул. Същата версия отива и към данните, за да се сменят заедно с кода.
// Локално (scripts/serve.py, без кеш) версия няма.
import { localize } from './i18n.js?v=5b881977';
import { fetchAgain } from './retry.js?v=5b881977';

const version = new URL(import.meta.url).searchParams.get('v');
export const versioned = (path) => version ? `${path}${path.includes('?') ? '&' : '?'}v=${version}` : path;

// Каталогът и описанията се превеждат при четене; кадастърът, снимките на фасадите и мрежата на ЦГМ не.
const TRANSLATED = /^data\/(?!city\/|transport\/)/;

export async function readJSON(path) {
  const response = await fetchAgain(versioned(path));
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const data = await response.json();
  return TRANSLATED.test(path) ? localize(data) : data;
}

export function once(load) {
  let pending;
  return () => (pending ??= load().catch((error) => {
    pending = undefined;
    throw error;
  }));
}
