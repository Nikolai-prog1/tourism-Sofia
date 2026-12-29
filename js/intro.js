import { tr } from './i18n.js?v=5b881977';
import { once, readJSON } from './data.js?v=5b881977';
import { photoGallery } from './photos.js?v=5b881977';
import { getThemes, getPhotos, loadIndex, photoOf } from './catalog.js?v=5b881977';
import { createFinder } from './finder.js?v=5b881977';
import { createObjLists } from './objlist.js?v=5b881977';
import { norm } from './layers.js?v=5b881977';
import { FAITH } from './details.js?v=5b881977';
import { cssVar } from './geom.js?v=5b881977';
import { forgetVisit, noteStop } from './visit.js?v=5b881977';

const $ = (selector) => document.querySelector(selector);
const root = $('#intro');
const stage = $('#stage');
const input = $('.intro__search input');
const results = $('#intro-results');
const themes = $('.intro__themes');
const list = $('.intro__list');
const strip = $('.intro__strip');
const isOpen = () => document.body.classList.contains('is-intro');
const lists = createObjLists(loadIndex);
const catalog = once(async () => {
  const themes = await getThemes();
  const colors = {
    faith: Object.fromEntries(Object.keys(FAITH).map((id) => [id, cssVar('--faith-' + id)])),
    scan: cssVar('--map-temple-selected'),
  };
  const finder = createFinder({ themes, colors, photoOf, open: {
    temple: (id) => enter('#hram-' + id),
    scan: (id) => enter('#sken-' + id),
    poi: (layer, item) => enter('#obekt-' + layer.id + '-' + item.id),
  } });
  return { themes, finder };
});

async function byTopic(id) {
  const [{ themes, finder }, index] = await Promise.all([catalog(), loadIndex()]);
  const groups = themes.groups.filter((g) => id === 'temples' ? g.host : g.id === id);
  const items = groups.flatMap((g) => g.layers.filter((l) => l.search !== false).flatMap((l) => finder.layer(index, l)));
  return id === 'temples' ? [...Object.keys(FAITH).flatMap((f) => finder.temples(index, f)), ...items] : items;
}

const topics = [
  ['star', tr('Акценти')], ['culture', tr('Култура')], ['heritage', tr('История')],
  ['nature', tr('Паркове')], ['temples', tr('Храмове')],
];
const picks = [
  ['#obekt-teatri-1', tr('Народен театър „Иван Вазов“'), 'images/theatre.webp'],
  ['#obekt-parkove-101', tr('Борисова градина'), 'images/park.webp'],
  ['#obekt-arhitektura-6', tr('Централна минерална баня'), 'images/bath.webp'],
  ['#hram-2276', tr('Александър Невски'), 'data/photos/2276.jpg'],
];

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon', name);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

let request = 0;
function clearSearch() {
  request++;
  results.hidden = true;
  results.replaceChildren();
}

function screen(home) {
  // Натиснат преди този скрипт, бутонът вече е сменил изгледа (index.html), но останалото е за тук.
  if (home === isOpen() && root.hidden === !home) return;
  document.body.classList.toggle('is-intro', home);
  root.hidden = !home;
  stage.inert = home;
  // При бавна връзка недотеглените снимки на началната страница бавят картата; при връщане идват отново.
  for (const img of strip.querySelectorAll('img')) {
    if (home && !img.hasAttribute('src')) img.src = img.dataset.src;
    else if (!home && !img.complete) img.removeAttribute('src');
  }
  clearSearch();
  input.value = '';
  window.scrollTo(0, 0);
  $('.start-error').hidden = true;
  requestAnimationFrame(() => {
    if (home === isOpen() && (document.activeElement === document.body || document.activeElement.closest('[hidden], [inert]')))
      (home ? $('.wordmark') : stage).focus({ preventScroll: true });
  });
}

function message(box, text) {
  const p = document.createElement('p');
  p.className = 'intro__empty';
  p.textContent = text;
  box.replaceChildren(p);
}

function showList(box, items) {
  if (!items.length) return message(box, tr('Няма намерени места.'));
  const ol = document.createElement('ol');
  ol.className = 'objlist';
  ol.append(...items.map(lists.button));
  box.replaceChildren(ol);
  box.scrollTop = 0;
}

// MapLibre и three.js са нужни едва при отваряне на картата.
let mapPage;
const loadMap = once(async () => {
  // Теглят се заедно с MapLibre, а не едно след друго: при бавна връзка картата идва по-рано.
  for (const href of [new URL('./main.js?v=5b881977', import.meta.url), 'vendor/three/three.module.js']) {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.href = href;
    document.head.append(link);
  }
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'vendor/maplibre/maplibre-gl.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  mapPage = await import('./main.js?v=5b881977');
  setupPanel();
  for (const id of ['map-home', 'map-search', 'show-layers']) $('#' + id).disabled = false;
  return mapPage;
});

async function enter(hash, push = true) {
  if (push) history.pushState(null, '', hash);
  const returning = isOpen() && Boolean(mapPage);
  screen(false);
  try {
    const page = await loadMap();
    if (!isOpen() && hash === location.hash) {
      await page.openMap(hash, returning);
    }
  } catch (error) {
    console.error(error);
    if (isOpen() || hash !== location.hash) return;
    $('.start-error').hidden = false;
    $('.start-error button').focus();
    showDescription(hash).catch(console.warn);
  }
}

// Описанията от каталога са достъпни и при отказ на WebGL.
async function showDescription(hash) {
  const box = $('#offline-card');
  box.replaceChildren();
  const temple = hash.match(/^#hram-(\d+)$/);
  const poi = hash.match(/^#obekt-([a-z_]+)-(\d+)$/);
  let item;
  if (temple) {
    const id = Number(temple[1]);
    const match = (await loadIndex()).temples.find(t => t.id === id);
    if (match) item = (await readJSON(`data/temples/${match.faith}.json`)).find(t => t.id === id);
  } else if (poi) {
    const layer = (await getThemes()).byId[poi[1]];
    if (layer) item = (await layer.load()).features.find(f => f.id === Number(poi[2]))?.properties;
  }
  if (!item || hash !== location.hash) return;
  box.replaceChildren();
  for (const value of [item.name, item.address, item.description, item.history]) {
    if (!value) continue;
    const line = document.createElement(box.childElementCount ? 'p' : 'h2');
    line.textContent = value;
    box.append(line);
  }
  for (const href of [item.url, item.website]) {
    if (!/^https?:\/\//i.test(href)) continue;
    const link = document.createElement('a');
    link.href = link.textContent = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    box.append(link);
  }
  await getPhotos();
  const photo = photoOf(temple ? 't:' + temple[1] : poi[1] + ':' + poi[2]);
  if (photo && hash === location.hash) box.append(photoGallery([photo], item.name));
}

function home() {
  mapPage?.leaveMap();
  history.replaceState(null, '', location.pathname + location.search);
  forgetVisit();
  screen(true);
}

// Смъкването пази превъртането, търсенето и отворените групи. Само „×“
// затваря панела от заглавния ред.
function setupLayerSheet(layers, open, close) {
  const mobile = matchMedia('(max-width: 1020px)');
  const fold = document.createElement('button');
  fold.type = 'button';
  fold.className = 'iconbtn sheet-toggle';
  fold.append(icon('arrow'));
  close.before(fold);

  const lowered = () => layers.classList.contains('is-lowered');
  let savedScroll = 0;
  function setLowered(value) {
    // При завъртане браузърът може да превърти скрития списък до дръжката.
    const wasLowered = lowered();
    if (value && !wasLowered) savedScroll = layers.scrollTop;
    // При плъзгане от търсачката прибираме и екранната клавиатура.
    if (value && layers.contains(document.activeElement)) fold.focus({ preventScroll: true });
    layers.classList.toggle('is-lowered', value);
    if (!value && wasLowered && !layers.hidden) layers.scrollTop = savedScroll;
    fold.setAttribute('aria-expanded', String(!value));
    fold.setAttribute('aria-label', value ? tr('Разгъни слоевете') : tr('Смъкни слоевете'));
    if (!layers.hidden) open.setAttribute('aria-expanded', String(!value));
  }
  setLowered(false);
  new MutationObserver(() => setLowered(false)).observe(layers, { attributes: true, attributeFilter: ['hidden'] });

  // При вече отворен панел горният бутон само променя височината.
  open.addEventListener('click', (event) => {
    if (!mobile.matches || layers.hidden) return;
    event.stopImmediatePropagation();
    setLowered(!lowered());
  }, true);

  let drag;
  let moved = false;
  fold.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    drag = { id: event.pointerId, y: event.clientY };
    fold.setPointerCapture(event.pointerId);
  });
  fold.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dy = event.clientY - drag.y;
    if (!moved && Math.abs(dy) < 6) return;
    moved = true;
    layers.style.setProperty('--drag-y', dy + 'px');
    layers.classList.add('is-dragging');
  });
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    const dy = event.clientY - drag.y;
    drag = null;
    layers.classList.remove('is-dragging');
    layers.style.removeProperty('--drag-y');
    if (event.type === 'pointerup' && moved && Math.abs(dy) >= 36) setLowered(dy > 0);
  }
  fold.addEventListener('pointerup', finish);
  fold.addEventListener('pointercancel', finish);
  fold.addEventListener('lostpointercapture', finish);
  fold.addEventListener('click', (event) => {
    if (!moved || event.detail === 0) setLowered(!lowered());
  });
  return {
    expand: () => setLowered(false),
    focus: () => (mobile.matches ? fold : close).focus({ preventScroll: true }),
  };
}

function setupPanel() {
  const layers = $('#layers');
  const q = $('#q');
  const open = $('#show-layers');
  const close = $('#exit-explore');
  const sheet = setupLayerSheet(layers, open, close);
  for (const group of layers.querySelectorAll('details.group')) {
    const name = group.dataset.topic;
    const summary = group.querySelector('summary');
    const badge = document.createElement('span');
    badge.className = 'group__icon';
    badge.append(icon(name));
    summary.prepend(badge);
    group.addEventListener('toggle', () => {
      if (group.open && summary.getBoundingClientRect().bottom + 96 > layers.getBoundingClientRect().bottom) {
        layers.scrollTop += summary.getBoundingClientRect().top - layers.getBoundingClientRect().top - layers.querySelector('.panel__head').offsetHeight;
      }
    });
  }
  $('#map-search').addEventListener('click', () => {
    if (layers.hidden) open.click();
    sheet.expand();
    layers.scrollTop = 0;
    q.focus({ preventScroll: true });
    q.select();
  });
  open.addEventListener('click', () => {
    if (!layers.hidden) {
      if (q.value) {
        q.value = '';
        q.dispatchEvent(new Event('input'));
      }
      layers.scrollTop = 0;
      sheet.focus();
    }
  });
  q.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) $('#finder-list .objcard')?.click();
  });
  for (const panel of document.querySelectorAll('.panel--detail')) {
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = 'expand';
    expand.append(icon('arrow'));
    const update = (full) => {
      panel.classList.toggle('is-full', full);
      expand.setAttribute('aria-expanded', String(full));
      expand.setAttribute('aria-label', full ? tr('Свий описанието') : tr('Разгъни описанието'));
      panel.scrollTop = 0;
    };
    update(false);
    expand.addEventListener('click', () => update(!panel.classList.contains('is-full')));
    panel.querySelector('.panel__head .iconbtn').before(expand);
    new MutationObserver(() => update(false)).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
}

function startHome() {
  const credits = $('#sources');
  document.querySelectorAll('.panel__credits').forEach((button) => button.addEventListener('click', () => credits.showModal()));
  credits.addEventListener('keydown', (e) => e.stopPropagation());
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented
      || event.target.isContentEditable || event.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (isOpen()) input.focus();
    else $('#map-search').click();
  });
  credits.addEventListener('click', (e) => {
    if (e.target !== credits) return;
    const rect = credits.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) credits.close();
  });
  $('.wordmark').addEventListener('click', (event) => {
    event.preventDefault();
    if (!isOpen()) home();
    window.scrollTo(0, 0);
  });
  document.querySelectorAll('.intro__open, .skip').forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault();
    enter('#stage');
  }));
  // Другият език отваря същото място: избраният обект или изглед е в адреса.
  $('.lang').addEventListener('click', (event) => {
    const link = event.currentTarget;
    link.hash = location.hash;
    if (!isOpen()) mapPage?.switchLanguage(link);
  });
  function navigate() {
    if (location.hash) enter(location.hash, false);
    else if (!isOpen()) home();
    else forgetVisit();
  }
  window.addEventListener('popstate', navigate);
  noteStop();
  navigate();

  for (const [id, label] of topics) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(id === 'star'));
    b.style.setProperty('--theme-color', id === 'temples' ? 'var(--map-temple)' : 'var(--layer-' + id + ')');
    b.append(icon(id), label);
    b.addEventListener('click', async () => {
      for (const button of themes.querySelectorAll('button')) button.setAttribute('aria-pressed', String(b === button));
      strip.hidden = id !== 'star';
      list.hidden = !strip.hidden;
      if (list.hidden) return;
      message(list, tr('Зареждане…'));
      try {
        const items = await byTopic(id);
        if (b.matches('[aria-pressed=true]')) showList(list, items);
      } catch {
        if (b.matches('[aria-pressed=true]')) message(list, tr('Темата не се зареди. Опитай отново.'));
      }
    });
    li.append(b);
    themes.append(li);
  }
  for (const [hash, title, photo] of picks) {
    const card = document.createElement('button');
    card.className = 'intro__card';
    card.type = 'button';
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.src = img.dataset.src = photo;
    img.alt = '';
    const name = document.createElement('span');
    name.textContent = title;
    card.append(img, name, icon('out'));
    card.addEventListener('click', () => enter(hash));
    strip.append(card);
  }

  async function search() {
    const q = input.value.trim();
    clearSearch();
    if (q.length < 2) return;
    const mine = request;
    results.hidden = false;
    message(results, tr('Търсене…'));
    try {
      const [{ finder }, index] = await Promise.all([catalog(), loadIndex()]);
      const items = finder.sections(index, norm(q)).flatMap((group) => group.items).slice(0, 40);
      if (mine === request) showList(results, items);
    } catch {
      if (mine === request) message(results, tr('Търсенето не се зареди. Опитай отново.'));
    }
  }
  input.addEventListener('input', search);
  input.addEventListener('focus', () => {
    if (matchMedia('(pointer: coarse)').matches) input.parentElement.scrollIntoView({ block: 'start' });
    search();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) results.querySelector('button')?.click();
    if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('button')?.focus(); }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen() || results.hidden) return;
    input.focus();
    clearSearch();
  });
  const outside = (e) => { if (!e.target.closest('.intro__search') && !results.hidden) clearSearch(); };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  // Написаното, преди скриптът да дойде.
  if (document.activeElement === input) search();
}

startHome();
