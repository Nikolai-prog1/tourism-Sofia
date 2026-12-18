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
import { lang, tr } from './i18n.js?v=6a18c995';
import { FAITH } from './details.js?v=6a18c995';
import { colorOf, iconOf, isClosed, isUnderground, norm } from './layers.js?v=6a18c995';

const words = { temple: tr('храм'), scan: tr('3d сканиране') }; // думи, по които се търси освен името
const byName = (a, b) => a.name.localeCompare(b.name, lang);
const byPlace = (l, a, b) =>
  (l.id === 'pametnici' ? Number(b.id === 14) - Number(a.id === 14) : 0)
  || (l.id === 'varhove' ? b.properties.ele - a.properties.ele : 0)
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
    const place = p.address || p.district || p.kind || (p.ele && `${p.approx ? '≈ ' : ''}${tr('{n} м', { n: p.ele })}`);
    const location = isClosed(f) && p.status ? [p.status, place].filter(Boolean).join(' · ') : place;
    const route = p.route_name && `${tr('Спирка {n}', p)} · ${p.route_name}`;
    return {
      key, text: p.name || tr('Спирка {n}', p), subtitle: isUnderground(l, f) ? tr('Подземен обект') : route || location,
      icon: iconOf(l, f), color: colorOf(l, f), photo: photoOf(key), pick: () => open.poi(l, f),
    };
  }

  const temples = (index, faith) => index.temples.filter((t) => t.faith === faith).sort(byName).map(temple);
  /** Обектите на слой; при маршрутите само избраният маршрут (themes.route), по спирки. */
  function layer(index, l) {
    const route = l.geometry === 'route';
    return (index.layers[l.id] ?? [])
      .filter((f) => !route || !themes.route || f.properties.route_name === themes.route)
      .sort((a, b) => route ? a.properties.route_name.localeCompare(b.properties.route_name, lang)
        || a.properties.n - b.properties.n : byPlace(l, a, b))
      .map((f) => poi(l, f));
  }

  /** Едно правило за търсене: ползват го панелът „Слоеве“ и въведението. */
  function sections(index, needle) {
    const out = [];
    for (const faith of Object.keys(FAITH)) {
      const hits = index.temples.filter((t) => t.faith === faith
        && norm(`${t.name} ${t.address} ${words.temple} ${FAITH[faith]}`).includes(needle)).sort(byName);
      out.push({ title: faith === 'orthodox' ? tr('Православни храмове') : FAITH[faith], icon: faith, color: colors.faith[faith], items: hits.map(temple) });
    }
    out.push({ title: tr('3D сканирания'), icon: 'scan', color: colors.scan, items: index.scans
      .filter((s) => norm(`${s.name} ${s.address || ''} ${words.scan}`).includes(needle)).map(scan) });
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
