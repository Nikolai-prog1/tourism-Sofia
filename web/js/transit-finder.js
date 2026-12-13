// Търсачката на линии в групата „Градски транспорт“.
// Без текст показва номерата на включените видове транспорт, с текст линиите от всички видове
// (по номер, крайна спирка или спирка по пътя). Избраната линия се описва над списъка.
//
//   const finder = createLineFinder({ input, list, current, lines, pick, clear });
//   finder.refresh()  след включване или изключване на вид транспорт
//   finder.show(r)    избраната линия (или null), от transport.js
import { badgeText, lineTitle, modeColor, modeName } from './transport.js';

const LIMIT = 40; // повече редове не помагат: по-добре да се уточни търсенето
const modeTitles = { bus: 'Автобуси', trolley: 'Тролеи', tram: 'Трамваи', metro: 'Метро' };

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const badge = (r) => {
  const b = el('span', badgeText(r), 'transit-badge');
  b.style.setProperty('--mode', modeColor(r.mode));
  return b;
};
const stopsLabel = (n) => (n === 1 ? '1 спирка' : `${n} спирки`);

/**
 * input: полето; list: мястото за резултатите; current: мястото за избраната линия;
 * lines(query) → линиите (transport.lines); pick(r) показва линия; clear() връща всички линии.
 */
export function createLineFinder({ input, list, current, lines, pick, clear }) {
  let request = 0;

  function chips(items) {
    const box = el('div', '', 'transit-lines__chips');
    for (const r of items) {
      const button = el('button', '', 'transit-chip');
      button.type = 'button';
      button.style.setProperty('--mode', modeColor(r.mode));
      button.textContent = badgeText(r);
      button.title = `${modeName(r.mode)} ${r.name} · ${lineTitle(r)}`;
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', () => pick(r));
      box.append(button);
    }
    return box;
  }

  function rows(items) {
    const box = el('ul', '', 'transit-lines__rows');
    for (const r of items.slice(0, LIMIT)) {
      const button = el('button', '', 'transit-row');
      button.type = 'button';
      const text = el('span', '', 'transit-row__text');
      text.append(el('strong', `${modeName(r.mode)} ${r.name}`), el('span', lineTitle(r)));
      button.append(badge(r), text);
      button.addEventListener('click', () => pick(r));
      const item = el('li');
      item.append(button);
      box.append(item);
    }
    return box;
  }

  async function refresh() {
    const query = input.value.trim();
    const mine = ++request;
    let items;
    try {
      items = await lines(query);
    } catch (error) {
      console.warn('Линии:', error);
      if (mine === request) list.replaceChildren(el('p', 'Линиите временно не са достъпни.', 'finder__empty'));
      return;
    }
    if (mine !== request) return;
    if (!query) {
      if (!items.length) {
        list.replaceChildren(el('p', 'Включи вид транспорт, за да видиш номерата, или напиши номер.', 'finder__empty'));
        return;
      }
      const groups = Object.keys(modeTitles).map((mode) => [mode, items.filter((r) => r.mode === mode)]).filter(([, g]) => g.length);
      list.replaceChildren(...groups.flatMap(([mode, g]) => [
        el('h4', `${modeTitles[mode]} · ${g.length}`, 'transit-lines__title'), chips(g),
      ]));
      return;
    }
    if (!items.length) {
      list.replaceChildren(el('p', 'Няма такава линия.', 'finder__empty'));
      return;
    }
    const more = items.length - LIMIT;
    list.replaceChildren(rows(items), ...(more > 0 ? [el('p', `и още ${more}: уточни търсенето`, 'finder__empty')] : []));
  }

  function show(r) {
    current.hidden = !r;
    if (!r) {
      current.replaceChildren();
      return;
    }
    const head = el('div', '', 'transit-line__head');
    head.append(badge(r), el('strong', `${modeName(r.mode)} ${r.name}`));
    const close = el('button', 'Всички линии', 'finder__more');
    close.type = 'button';
    close.addEventListener('click', () => { clear(); input.focus(); });
    head.append(close);
    current.replaceChildren(head, el('p', lineTitle(r)), el('p', r.path
      ? stopsLabel(r.stops) : `${stopsLabel(r.stops)} · трасето липсва в данните на ЦГМ, показани са само спирките`));
  }

  input.addEventListener('input', refresh);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') list.querySelector('button')?.click();
    if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; refresh(); }
  });
  return { refresh, show };
}
