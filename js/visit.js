// След презареждане картата продължава оттам, където е била: камерата, слоевете и отвореният обект.
// Телефонът презарежда страницата и сам, когато паметта му свърши или разделът е стоял дълго отзад.
//
//   const visit = lastVisit(REGION)      // преди картата: { view, padding, layers, arrived, crashes } или null
//   const keep = keepVisit(() => …)      // keep() записва веднага; функцията връща { view, padding, layers, arrived }
//   forgetVisit()                        // от началната страница картата се отваря отначало
//   noteStop()                           // веднъж, преди main.js: спряла ли е картата миналия път на екрана
//
// Помни се само в този раздел (sessionStorage) и само за същия адрес. Споделената връзка пази камерата, а не
// слоевете на човека, който я праща (view-link.js).
import { readView } from './view-link.js?v=5b881977';

const KEY = 'sofia-visit';
const SAVING_KEY = 'sofia-saving'; // чете го phone.js
// Ако картата спре толкова пъти поред, преди да е работила спокойно, следващото отваряне е отначало.
const GIVE_UP = 3;
const CALM_MS = 60000;

// При забранено съхранение самото обръщение към sessionStorage е грешка.
function storage(use) {
  try {
    return use(globalThis.sessionStorage);
  } catch {
    return null;
  }
}
const write = (record) => storage((store) => store.setItem(KEY, JSON.stringify(record)));

let crashes = 0;

/** Последното състояние на картата на същия адрес в този раздел или null. */
export function lastVisit(region) {
  const saved = storage((store) => JSON.parse(store.getItem(KEY)));
  if (saved?.url !== location.href || !Array.isArray(saved.layers)) return null;
  // awake остава вярно само ако страницата е спряла, докато е била на екрана.
  crashes = saved.awake ? (saved.crashes || 0) + 1 : 0;
  const view = readView(String(saved.view), region);
  if (!view || crashes >= GIVE_UP) return null;
  const { top = 0, right = 0, bottom = 0, left = 0 } = saved.padding ?? {};
  const padding = [top, right, bottom, left].every(Number.isFinite) ? { top, right, bottom, left } : undefined;
  return { view, padding, layers: saved.layers, arrived: saved.arrived === true, crashes };
}

/** describe() → { view: '#view=…', padding, layers, arrived }. Връща функцията, която записва състоянието. */
export function keepVisit(describe) {
  let last = null;
  const awake = () => document.visibilityState !== 'hidden';
  const keep = (change = {}) => {
    last = { url: location.href, ...describe(), awake: awake(), crashes, ...change };
    write(last);
  };
  // Затворен, презареден или скрит раздел не е спрял заради картата.
  const note = (value) => { if (last) write(last = { ...last, awake: value }); };
  addEventListener('pagehide', () => note(false));
  addEventListener('pageshow', () => note(awake()));
  document.addEventListener('visibilitychange', () => note(awake()));
  setTimeout(() => { crashes = 0; if (last) write(last = { ...last, crashes }); }, CALM_MS);
  return keep;
}

export const forgetVisit = () => storage((store) => store.removeItem(KEY));

/**
 * Картата е изчезнала, докато е била на екрана: на телефон така свършва паметта. Записва го за phone.js, който
 * следващия път я отваря в пестелив режим.
 */
export function noteStop() {
  if (!storage((store) => JSON.parse(store.getItem(KEY)))?.awake) return;
  try {
    globalThis.localStorage.setItem(SAVING_KEY, String(Date.now()));
  } catch { /* При забранено съхранение режимът остава обикновен. */ }
}
