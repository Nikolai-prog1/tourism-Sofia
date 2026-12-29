// Слаба или прекъсваща връзка: един пропаднал файл не бива да остави картата без част от нея до края на посещението.
//
//   fetchAgain(url, options)   // като fetch, но с още два опита, ако връзката прекъсне за миг или сървърът е претоварен
//   askAgain(map)              // пропадналото от източниците на MapLibre се иска пак: след 1, 3, 8, 20 и на всеки
//                              // 60 s, а щом връзката се върне – веднага
//
// MapLibre пита за всеки файл веднъж. Без описанието на подложката няма улици, паркове и вода; пропадналата плочка
// остава празна, докато не излезе от екрана; без знаците картата е без икони.
const PAUSES = [700, 2500];
const WAITS = [1000, 3000, 8000, 20000, 60000];
const CALM_MS = 120000; // след толкова без грешка броенето започва отначало

export async function fetchAgain(url, options) {
  for (const pause of PAUSES) {
    try {
      const response = await fetch(url, options);
      if (response.status < 500 && response.status !== 429) return response;
    } catch (error) {
      if (options?.signal?.aborted) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
  return fetch(url, options);
}

/** Грешката за знаците няма източник: main.js я отбелязва със { sprite: true }. */
export function askAgain(map) {
  const failed = new Map(); // източник → пропадналите му плочки; null, ако е пропаднало описанието му
  let sprite = false, tries = 0, last = -Infinity, timer;

  function again() {
    clearTimeout(timer);
    timer = undefined;
    tries++;
    const lost = [...failed];
    failed.clear();
    // След загубен графичен контекст MapLibre сама иска всичко отначало.
    if (map.style) {
      if (sprite) map.setSprite(map.getSprite()[0].url);
      for (const [id, tiles] of lost) {
        const source = map.getSource(id);
        if (source && tiles) map.refreshTiles(id, tiles);
        else source?.setUrl(source.url);
      }
    }
    sprite = false;
  }
  /** Връзката се върна или картата пак е на екрана: не се чака докрай. */
  function atOnce() {
    tries = 0;
    if (timer && !document.hidden) again();
  }

  map.on('error', ({ error, source, sourceId, tile }) => {
    // Със слушател MapLibre вече не пише грешките в конзолата.
    console.error(error);
    if (error?.sprite) sprite = true;
    else if (!sourceId || source?.type === 'geojson') return;
    else if (!tile) failed.set(sourceId, null);
    else if (failed.get(sourceId) !== null) failed.set(sourceId, [...failed.get(sourceId) ?? [], tile.tileID.canonical]);
    const now = performance.now();
    if (now - last > CALM_MS) tries = 0;
    last = now;
    timer ??= setTimeout(again, WAITS[Math.min(tries, WAITS.length - 1)]);
  });
  window.addEventListener('online', atOnce);
  document.addEventListener('visibilitychange', atOnce);
}
