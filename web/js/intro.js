// Въведението върху живата карта: заглавие, търсене, теми и акценти.
// Модулът знае само за своя DOM. Какво се търси, какво има в темите, какво става при избор
// на обект и накъде гледа камерата при акцент подава main.js; обектите рисува неговият render.
//
//   const intro = createIntro(root, { search, themes, highlights, render, showPhoto, onToggle, onFeature });
//   intro.show(); intro.hide({ explore }); intro.isOpen(); intro.reset() връща първия акцент
//
// search(q) → Promise<обект[]>; themes: [{ id, title, color, items: () => Promise<обект[]> }];
// highlights() → Promise<[{ key, title, photo, pick }]>. Търсенето и темата се пресичат в един списък.
// onFeature(акцент) насочва камерата към него; onToggle(open, { explore }) се вика при смяна.
import { placesLabel, within } from './finder.js';

const PAGE = 20;

export function createIntro(root, { search, themes, highlights, render, showPhoto, onToggle, onFeature }) {
  const input = root.querySelector('.intro__search input');
  const results = root.querySelector('.intro__results');
  const status = root.querySelector('.intro__status');
  const themeBar = root.querySelector('.intro__themes');
  let active = null;
  let request = 0;
  let shown = Promise.resolve();

  // Списъкът: темата, търсенето или пресечката им, по 20 наведнъж.
  async function update() {
    const mine = ++request;
    const q = input.value.trim();
    const searching = q.length >= 2;
    root.classList.toggle('is-listing', Boolean(active || searching));
    if (!active && !searching) {
      results.hidden = true;
      results.replaceChildren();
      status.textContent = '';
      return;
    }
    let items;
    try {
      const [group, hits] = await Promise.all([active?.items(), searching ? search(q) : null]);
      items = within(group, hits);
    } catch {
      items = null;
    }
    if (mine !== request) return;
    results.replaceChildren();
    if (!items) {
      results.hidden = true;
      status.textContent = 'Списъкът не се зареди. Опитай отново.';
      return;
    }
    status.textContent = placesLabel(items.length);
    results.hidden = !items.length;
    if (!items.length) return;
    const list = document.createElement('ol');
    list.className = 'objlist';
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'intro__more';
    const page = () => {
      const start = list.childElementCount;
      list.append(...items.slice(start, start + PAGE).map(render));
      const rest = items.length - list.childElementCount;
      more.hidden = rest <= 0;
      more.textContent = `Покажи още ${Math.min(rest, PAGE)}`;
      if (start) list.children[start].querySelector('button')?.focus();
    };
    more.addEventListener('click', page);
    results.append(list, more);
    page();
    results.scrollTop = 0;
  }
  const refresh = () => { shown = update(); };

  function choose(theme) {
    active = theme;
    themeBar.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(themes[i] === active)));
    refresh();
  }
  for (const theme of themes) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-controls', results.id);
    b.style.setProperty('--theme-color', theme.color);
    b.textContent = theme.title;
    b.addEventListener('click', () => choose(active === theme ? null : theme));
    li.append(b);
    themeBar.append(li);
  }

  input.addEventListener('input', refresh);
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown') {
      const first = results.querySelector('.objcard');
      if (first) { e.preventDefault(); first.focus(); }
    } else if (e.key === 'Enter') {
      // Резултатът е от последната заявка, а не от списъка, който още се сменя.
      e.preventDefault();
      shown.then(() => results.querySelector('.objcard')?.click());
    }
  });
  // Стрелките местят фокуса по списъка; нагоре от първия връща в полето.
  results.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const cards = [...results.querySelectorAll('.objcard')];
    const i = cards.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = i + (e.key === 'ArrowDown' ? 1 : -1);
    (next < 0 ? input : cards[Math.min(next, cards.length - 1)]).focus();
  });

  const feature = root.querySelector('.feature');
  let gallery = null;
  highlights()
    .then((items) => { gallery = items.length ? createGallery(feature, items, showPhoto, onFeature) : null; feature.hidden = !gallery; })
    .catch(() => { feature.hidden = true; });

  function hide({ explore = false } = {}) {
    if (root.hidden) return;
    const focused = root.contains(document.activeElement);
    root.hidden = true;
    document.body.classList.remove('is-intro');
    onToggle(false, { explore });
    if (focused) document.querySelector('#map canvas')?.focus({ preventScroll: true });
  }
  function show() {
    root.hidden = false;
    document.body.classList.add('is-intro');
    gallery?.reset();
    onToggle(true, {});
  }
  root.querySelector('.intro__open').addEventListener('click', () => hide({ explore: true }));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || root.hidden || e.defaultPrevented) return;
    e.preventDefault();
    if (!input.value && !active) return hide({ explore: true });
    input.value = '';
    choose(null);
    input.focus();
  });

  return { show, hide, isOpen: () => !root.hidden, reset: () => gallery?.reset() };
}

/** Акцентите: снимка, име, предишен и следващ. Смяната води камерата; името отваря обекта. */
function createGallery(root, items, showPhoto, onFeature) {
  const photo = root.querySelector('.feature__photo');
  const count = root.querySelector('.feature__count');
  const pick = root.querySelector('.feature__pick');
  const live = root.querySelector('.feature__live');
  const steps = items.map((item, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'feature__step';
    b.setAttribute('aria-label', item.title);
    b.addEventListener('click', () => go(i, true));
    li.append(b);
    root.querySelector('.feature__steps').append(li);
    return b;
  });
  let index = 0;
  function go(i, fly) {
    index = (i + items.length) % items.length;
    const item = items[index];
    showPhoto(photo, item.photo, item.title);
    count.textContent = `${index + 1} от ${items.length}`;
    pick.textContent = item.title;
    steps.forEach((b, k) => b.setAttribute('aria-current', String(k === index)));
    if (!fly) return;
    live.textContent = `${item.title}, ${index + 1} от ${items.length}`;
    onFeature(item);
  }
  pick.addEventListener('click', () => items[index].pick());
  root.querySelector('.feature__prev').addEventListener('click', () => go(index - 1, true));
  root.querySelector('.feature__next').addEventListener('click', () => go(index + 1, true));
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(index + (e.key === 'ArrowLeft' ? -1 : 1), true);
  });
  go(0, false);
  root.classList.add('is-ready');
  return { reset: () => go(0, false) };
}
