// Списъците с обекти в панела: карта на обект, разгъваем списък към реда на слой и групите
// с резултати от търсенето. Какво влиза в тях, решава finder.js; тук е само DOM.
//
//   const lists = createObjLists(loadIndex);   // loadIndex() → data/search.json, когато е нужен
//   lists.button(обект) → <li> с бутон;  lists.markCurrent(key) отбелязва избрания навсякъде
//   lists.attach(ред, брой, (index) => обекти) добавя брояч, който разгъва списъка
//   lists.refresh() преначертава отворените списъци (смяна на маршрут)
//   lists.sections(кутия, групи) показва групите от finder.sections
import { tr } from './i18n.js?v=6785295';
import { legendIcon } from './icons.js?v=6785295';
import { keyEl } from './layers.js?v=6785295';
import { setPhotoSource } from './photos.js?v=6785295';

const PREVIEW = 5;

export function notice(text) {
  const li = document.createElement('li');
  li.className = 'layer-message';
  li.setAttribute('role', 'status');
  li.textContent = text;
  return li;
}

export function createObjLists(loadIndex) {
  let currentKey = '';
  const lists = [];

  function button(it) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'objcard';
    btn.dataset.key = it.key;
    btn.style.setProperty('--item-color', it.color);
    const media = document.createElement('span');
    media.className = 'objcard__media';
    media.setAttribute('aria-hidden', 'true');
    media.append(legendIcon(it.icon, it.color));
    if (it.photo) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('load', () => media.classList.add('has-photo'), { once: true });
      media.append(img);
      setPhotoSource(img, it.photo, true);
    }
    const body = document.createElement('span');
    body.className = 'objcard__body';
    const name = document.createElement('span');
    name.className = 'objcard__name';
    name.textContent = it.text;
    body.append(name);
    if (it.subtitle) {
      const sub = document.createElement('span');
      sub.className = 'objcard__sub';
      sub.textContent = it.subtitle;
      body.append(sub);
    }
    btn.append(media, body);
    btn.setAttribute('aria-current', String(it.key === currentKey));
    btn.addEventListener('click', it.pick);
    li.append(btn);
    return li;
  }

  /** Отбелязва избрания обект във всички списъци на панела. */
  function markCurrent(key = '') {
    currentKey = key;
    document.querySelectorAll('.objcard[data-key]').forEach((el) => el.setAttribute('aria-current', String(el.dataset.key === key)));
  }

  /** Брояч към реда на слоя, който разгъва списъка с обектите му (затворен по подразбиране). */
  function attach(row, count, getItems) {
    if (!count) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'lrow__more'; btn.setAttribute('aria-expanded', 'false');
    const n = document.createElement('span');
    btn.append(n);
    btn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 10l4 4 4-4" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>');
    const ol = document.createElement('ol');
    ol.className = 'objlist objlist--nested'; ol.hidden = true;
    ol.id = `layer-objects-${lists.length + 1}`;
    btn.setAttribute('aria-controls', ol.id);
    row.append(btn);
    row.after(ol);
    const name = row.querySelector('.switch span:last-child')?.textContent || '';
    let index;
    let rendered = '';
    const refresh = () => {
      const items = index ? getItems(index) : [];
      n.textContent = index ? items.length : count;
      btn.setAttribute('aria-label', `${name} · ${n.textContent} · ${ol.hidden ? tr('Покажи списъка') : tr('Скрий списъка')}`);
      btn.setAttribute('aria-expanded', String(!ol.hidden));
      if (!ol.hidden && index) {
        const keys = items.map((item) => item.key).join('|');
        if (keys !== rendered) {
          ol.replaceChildren(...(items.length ? items.map(button) : [notice(tr('Няма обекти за избрания маршрут.'))]));
          ol.scrollTop = 0;
          rendered = keys;
        }
      }
    };
    btn.addEventListener('click', async () => {
      ol.hidden = !ol.hidden;
      refresh();
      if (ol.hidden || index) return;
      ol.replaceChildren(notice(tr('Зарежда се…')));
      try {
        index = await loadIndex();
        refresh();
      } catch (error) {
        ol.replaceChildren(notice(tr('Списъкът не се зареди. Отвори го отново за нов опит.')));
      }
    });
    lists.push(refresh);
    refresh();
  }

  /** Групите от търсенето: първите PREVIEW обекта и бутон за останалите. */
  function sections(box, groups) {
    const nodes = groups.map(({ title, icon, color, layer, items }) => {
      const sec = document.createElement('section');
      sec.className = 'finder__group';
      const h = document.createElement('h4');
      h.append(layer ? keyEl(layer) : legendIcon(icon, color));
      const t = document.createElement('span'); t.textContent = title;
      const count = document.createElement('span'); count.className = 'finder__count'; count.textContent = items.length;
      h.append(t, count);
      const ol = document.createElement('ol'); ol.className = 'objlist';
      ol.append(...items.slice(0, PREVIEW).map(button));
      sec.append(h, ol);
      if (items.length > PREVIEW) {
        const more = document.createElement('button');
        more.type = 'button'; more.className = 'finder__more'; more.textContent = tr('Покажи още {n}', { n: items.length - PREVIEW });
        more.addEventListener('click', () => { ol.replaceChildren(...items.map(button)); more.remove(); });
        sec.append(more);
      }
      return sec;
    });
    if (!nodes.length) {
      const p = document.createElement('p'); p.className = 'finder__empty'; p.textContent = tr('Нищо не отговаря на търсенето.');
      nodes.push(p);
    }
    box.replaceChildren(...nodes);
  }

  return { button, markCurrent, current: () => currentKey, attach, refresh: () => lists.forEach((r) => r()), sections };
}
