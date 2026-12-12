// Търсенето и темите споделят един списък и една поредност на заявките.
export function createIntro(root, { search, themes, highlights, render, showPhoto, onToggle }) {
  const input = root.querySelector('input');
  const results = root.querySelector('.intro__results');
  const themeBar = root.querySelector('.intro__themes');
  const map = document.getElementById('map');
  let active;
  let request = 0;

  async function update() {
    const mine = ++request;
    const q = input.value.trim();
    const searching = q.length >= 2;
    results.hidden = !active && !searching;
    results.replaceChildren();
    if (results.hidden) return;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = 'Зареждане…';
    results.append(status);
    try {
      const [group, hits] = await Promise.all([active?.items(), searching ? search(q) : null]);
      if (mine !== request) return;
      const keys = group && new Set(group.map(item => item.key));
      const items = keys && hits ? hits.filter(item => keys.has(item.key)) : hits ?? group;
      status.textContent = items.length ? 'Намерени места · ' + items.length : 'Няма намерени места.';
      if (!items.length) return;
      const list = document.createElement('ol');
      list.className = 'objlist';
      const more = document.createElement('button');
      more.className = 'btn btn--secondary';
      more.textContent = 'Покажи още';
      results.append(list, more);
      const appendPage = () => {
        const start = list.childElementCount;
        list.append(...items.slice(start, start + 20).map(render));
        more.hidden = list.childElementCount >= items.length;
        if (start) list.children[start].querySelector('button').focus();
      };
      more.addEventListener('click', appendPage);
      appendPage();
      results.scrollTop = 0;
    } catch {
      if (mine === request) status.textContent = 'Списъкът не се зареди. Опитай отново.';
    }
  }

  function choose(theme) {
    active = theme;
    themeBar.querySelectorAll('button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(themes[i] === active));
    });
    update();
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
  input.addEventListener('input', update);
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const first = results.querySelector('.objcard');
    if (e.key === 'Enter') first?.click();
    if (e.key === 'ArrowDown' && first) { e.preventDefault(); first.focus(); }
  });

  const feature = root.querySelector('.feature');
  highlights().then(items => gallery(feature, items, showPhoto))
    .catch(() => { feature.hidden = true; });

  function hide() {
    if (root.hidden) return;
    const focused = root.contains(document.activeElement);
    root.hidden = true;
    onToggle();
    map.inert = false;
    document.body.classList.remove('is-intro');
    if (focused) map.querySelector('canvas')?.focus({ preventScroll: true });
  }
  function show() {
    root.hidden = false;
    onToggle();
    map.inert = true;
    document.body.classList.add('is-intro');
  }
  root.querySelector('.intro__open').addEventListener('click', hide);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || root.hidden) return;
    e.preventDefault();
    if (!input.value && !active) return hide();
    input.value = '';
    choose(null);
    input.focus();
  });
  return { show, hide, isOpen: () => !root.hidden };
}

function gallery(root, items, showPhoto) {
  const [pick, prev, next] = root.querySelectorAll('button');
  const progress = root.querySelector('.feature__progress');
  const figure = root.querySelector('figure');
  const number = n => String(n).padStart(2, '0');
  progress.append(...items.map(() => document.createElement('span')));
  let index = 0;
  function step(delta) {
    index = (index + delta + items.length) % items.length;
    const { title, photo } = items[index];
    showPhoto(figure, photo, title);
    pick.querySelector('small').textContent = number(index + 1) + ' / ' + number(items.length);
    pick.querySelector('span').textContent = title;
    [...progress.children].forEach((el, i) => el.classList.toggle('current', i === index));
  }
  pick.addEventListener('click', () => items[index].pick());
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  step(0);
}
