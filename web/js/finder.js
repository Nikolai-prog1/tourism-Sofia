// Обектите в списъците на панела „Слоеве“, в търсачката и във въведението: кои са, с какъв
// надпис, икона и снимка и в какъв ред. Без DOM: objlist.js ги рисува, тестове в tests/finder.test.mjs.
//
//   const finder = createFinder({ themes, colors, photoOf, open });
//   finder.temples(index, faith) / finder.scans(index) / finder.layer(index, l) → [обект]
//   finder.poi(l, f) → обект от слой
//   finder.sections(index, needle) → [{ title, icon, color | layer, items }] само с намереното
//
// Обект = { key, text, subtitle, icon, color, photo, pick }. index е data/search.json,
// needle е заявката, вече минала през norm.
//
//   within(тема, намерени) → намерените, които са и в темата (въведението);  placesLabel(n) → „12 места“
import { FAITH } from './details.js';
import { iconOf, isUnderground, norm } from './layers.js';

const byName = (a, b) => a.name.localeCompare(b.name, 'bg');
const byPlace = (l, a, b) =>
  (l.id === 'pametnici' ? Number(b.id === 14) - Number(a.id === 14) : 0)
  || byName(a.properties, b.properties);

/**
 * themes: тематичните слоеве (loadThemes) с избрания маршрут themes.route;
 * colors: { faith: { orthodox, … }, scan }; photoOf(key) → снимка или нищо;
 * open: { temple(id), scan(id), poi(l, f) } отваря обекта.
 */
export function createFinder({ themes, colors, photoOf, open }) {
  const temple = (t) => ({
    key: `t:${t.id}`, text: t.name, subtitle: t.address, icon: t.faith, color: colors.faith[t.faith],
    photo: photoOf(`t:${t.id}`), pick: () => open.temple(t.id),
  });
  const scan = (s) => ({
    key: `s:${s.id}`, text: s.name, subtitle: s.address, icon: 'scan', color: colors.scan,
    photo: photoOf(`s:${s.id}`), pick: () => open.scan(s.id),
  });
  function poi(l, f) {
    const p = f.properties;
    const key = `${l.id}:${f.id}`;
    const location = p.address || p.district || p.kind;
    const route = p.route_name && `Спирка ${p.n} · ${p.route_name}`;
    return {
      key, text: p.name || `Спирка ${p.n}`, subtitle: isUnderground(l, f) ? 'Подземен обект' : route || location,
      icon: iconOf(l, f), color: l.group.hex, photo: photoOf(key), pick: () => open.poi(l, f),
    };
  }

  const temples = (index, faith) => index.temples.filter((t) => t.faith === faith).sort(byName).map(temple);
  /** Обектите на слой; при маршрутите само избраният маршрут (themes.route), по спирки. */
  function layer(index, l) {
    const route = l.geometry === 'route';
    return (index.layers[l.id] ?? [])
      .filter((f) => !route || !themes.route || f.properties.route_name === themes.route)
      .sort((a, b) => route ? a.properties.route_name.localeCompare(b.properties.route_name, 'bg')
        || a.properties.n - b.properties.n : byPlace(l, a, b))
      .map((f) => poi(l, f));
  }

  /** Едно правило за търсене: ползват го панелът „Слоеве“ и въведението. */
  function sections(index, needle) {
    const out = [];
    for (const faith of Object.keys(FAITH)) {
      const hits = index.temples.filter((t) => t.faith === faith
        && norm(`${t.name} ${t.address} храм ${FAITH[faith]}`).includes(needle)).sort(byName);
      out.push({ title: faith === 'orthodox' ? 'Православни храмове' : FAITH[faith], icon: faith, color: colors.faith[faith], items: hits.map(temple) });
    }
    out.push({ title: '3D сканирания', icon: 'scan', color: colors.scan, items: index.scans
      .filter((s) => norm(`${s.name} ${s.address || ''} 3d сканиране`).includes(needle)).map(scan) });
    for (const l of themes.layers) {
      const hits = (index.layers[l.id] ?? []).filter(({ properties: p }) =>
        norm(`${p.name} ${p.address || ''} ${l.title} ${p.route_name || ''}`).includes(needle))
        .sort((a, b) => byPlace(l, a, b));
      out.push({ title: l.title, layer: l, items: hits.map((f) => poi(l, f)) });
    }
    return out.filter((s) => s.items.length);
  }

  return { temples, scans: (index) => index.scans.map(scan), layer, poi, sections };
}

/** Намерените обекти, които са и в избраната тема. Без тема са всички намерени, без търсене цялата тема. */
export function within(group, hits) {
  if (!group) return hits ?? [];
  if (!hits) return group;
  const keys = new Set(group.map((it) => it.key));
  return hits.filter((it) => keys.has(it.key));
}

/** Колко места има в списъка, за съобщението над него. */
export const placesLabel = (n) => (!n ? 'Няма такива места.' : n === 1 ? '1 място' : `${n} места`);
