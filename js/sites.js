// Места: кой контур и кой модел има един запис.
//
// Запис е ключ като 'muzei:24' (слой:id от data/layers.json), 't:1311' (храм) или 's:grucka'
// (сканиране). Място е една физическа сграда или обект; към него могат да сочат няколко записа.
// Записите на едно място са изброени в `sites` на data/layers.json; първият е главният.
// Всички части на сайта (карта, 3D модели, страницата за преглед, тестовете) питат тук.
//
//   const sites = createSites(catalog);
//   sites.site(key)          → записът от `sites` или undefined
//   sites.place(key, atlas)  → { key, keys, ref, footprint, marker, underground, model }
//
// atlas е кадастралният атлас ({ refs, footprints }) от data/start.json или data/city/manifest.json.
// model е { kind, key } или null; kind е 'national-theatre', 'detailed' (web/js/buildings),
// 'monument', 'temple' или 'design' (параметричен от landmark-designs.js). Редът е и предимството.
// Подробният има и fallback: параметричният модел, ако файлът на сградата не се зареди.
// Модулът не зависи от three и от DOM: тестовете са в tests/sites.test.mjs.
import { architecture, monuments } from './landmark-designs.js?v=6785295';
import { detailed } from './buildings/registry.js?v=6785295';

export function createSites(catalog, models = {}) {
  const detailedKeys = Object.keys(models.detailed ?? detailed);
  const designs = models.architecture ?? architecture;
  const monumentSpecs = models.monuments ?? monuments;
  const byKey = new Map();
  for (const site of catalog.sites ?? []) for (const key of site.features) byKey.set(key, site);

  const site = (key) => byKey.get(key);

  function modelOf(key, ref, site, refs) {
    if (site?.model === 'national-theatre') return { kind: 'national-theatre', key };
    const sameRef = (k) => ref != null && refs?.[k] === ref;
    const det = detailedKeys.includes(key) ? key : detailedKeys.find(sameRef);
    const parametric = parametricOf(key, sameRef, refs);
    return det ? { kind: 'detailed', key: det, fallback: parametric } : parametric;
  }

  // Параметричен модел: паметник, храм или сграда от landmark-designs.js.
  function parametricOf(key, sameRef, refs) {
    let id = key;
    if (!designs[key] && !monumentSpecs[key] && !key.startsWith('t:')) {
      // друг запис в същия контур с параметричен модел или храм (последният печели, както досега)
      const candidates = [...Object.keys(designs), ...Object.keys(refs ?? {}).filter((k) => k.startsWith('t:'))];
      id = candidates.filter(sameRef).at(-1) ?? key;
    }
    if (monumentSpecs[id]) return { kind: 'monument', key: id };
    if (id.startsWith('t:')) return { kind: 'temple', key: id };
    if (designs[id]) return { kind: 'design', key: id };
    return null;
  }

  function place(key, atlas) {
    const s = site(key);
    const main = s?.features[0] ?? key;
    const underground = s?.underground === true;
    const refs = atlas?.refs;
    const ref = underground || !refs ? undefined : refs[s?.footprint ?? main] ?? refs[key];
    const footprint = ref == null ? undefined : atlas.footprints[ref];
    return {
      key: main,
      keys: s?.features ?? [key],
      ref,
      footprint,
      marker: s?.marker ?? footprint?.at,
      underground,
      model: modelOf(main, ref ?? refs?.[main], s, refs),
    };
  }

  return { site, place };
}
