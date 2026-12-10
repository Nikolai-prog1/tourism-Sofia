// Въведението върху картата: заглавие, търсене, теми и акценти със снимки.
// Модулът знае само за своя DOM. Какво се търси, какво има в темите и какво става
// при избор на обект подава main.js; обектите се рисуват с неговия render (objButton).
//
//   const intro = createIntro(root, { search, themes, highlights, render, onClose });
//   intro.show(); intro.hide(); intro.isOpen();
//
// search(q) → Promise<item[]>; themes: [{ id, title, color, items: () => Promise<item[]> }];
// highlights() → Promise<{ title, photo, pick }[]>. Изборът на обект извиква item.pick.

export function createIntro(root, { search, themes, highlights, render, onClose, setPhoto }) {
  const input = root.querySelector('.intro__search input');
  const results = root.querySelector('.intro__results');
  const themeBar = root.querySelector('.intro__themes');
  const themeList = root.querySelector('.intro__list');
  const strip = root.querySelector('.intro__strip');

  const list = (items) => {
    const ol = document.createElement('ol');
    ol.className = 'objlist';
    ol.append(...items.map(render));
    return ol;
  };
  const message = (box, text) => {
    const p = document.createElement('p');
    p.className = 'intro__empty';
    p.textContent = text;
    box.replaceChildren(p);
  };

  let request = 0;
  input.addEventListener('input', async () => {
    const q = input.value.trim();
    const mine = ++request;
    results.hidden = q.length < 2;
    if (results.hidden) { results.replaceChildren(); return; }
    let items;
    try { items = await search(q); } catch { if (mine === request) message(results, 'Търсенето не се зареди. Опитай отново.'); return; }
    if (mine !== request) return;
    if (items.length) results.replaceChildren(list(items)); else message(results, 'Нищо не отговаря на търсенето.');
  });

  for (const t of themes) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.style.setProperty('--theme-color', t.color);
    b.textContent = t.title;
    b.addEventListener('click', async () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      themeBar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', String(on));
      themeList.hidden = !on;
      if (!on) return;
      message(themeList, 'Зареждане…');
      try { themeList.replaceChildren(list(await t.items())); } catch { message(themeList, 'Темата не се зареди. Опитай отново.'); }
    });
    li.append(b);
    themeBar.append(li);
  }

  highlights().then((items) => {
    strip.replaceChildren(...items.map((h) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'intro__card';
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      if (h.photo) setPhoto(img, h.photo, true);
      const name = document.createElement('span');
      name.textContent = h.title;
      b.append(img, name);
      b.addEventListener('click', h.pick);
      return b;
    }));
  }).catch(() => { strip.hidden = true; });

  const hide = () => {
    if (root.hidden) return;
    root.hidden = true;
    document.body.classList.remove('is-intro');
    onClose?.();
  };
  const show = () => {
    root.hidden = false;
    document.body.classList.add('is-intro');
  };
  root.querySelector('.intro__open').addEventListener('click', hide);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || root.hidden) return;
    if (input.value) { input.value = ''; results.hidden = true; return; }
    hide();
  });

  return { show, hide, isOpen: () => !root.hidden };
}
