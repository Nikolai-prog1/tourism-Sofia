// Версията на изданието: при публикуване scripts/stamp.mjs добавя ?v=<commit> към всеки импорт,
// включително към този модул. Същата версия отива и към данните, за да се сменят заедно с кода.
// Локално (scripts/serve.py, без кеш) версия няма.
const version = new URL(import.meta.url).searchParams.get('v');
export const versioned = (path) => version ? `${path}${path.includes('?') ? '&' : '?'}v=${version}` : path;

export async function readJSON(path) {
  const response = await fetch(versioned(path));
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export function once(load) {
  let pending;
  return () => (pending ??= load().catch((error) => {
    pending = undefined;
    throw error;
  }));
}
