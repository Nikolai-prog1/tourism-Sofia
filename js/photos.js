import { tr } from './i18n.js?v=6f12f868';
import { readJSON } from './data.js?v=6f12f868';
// Снимките са подбрани по обект. Вариантите на един и същ обект споделят снимката.
export async function loadPlacePhotos(temples) {
  const entries = await readJSON('data/place_photos.json').catch(() => []);
  const photos = new Map();
  for (const { features, temple, file, hash, width, height, author, license, licenseUrl, local, note, focus } of entries) {
    let photo = temples[temple]?.photo;
    if (local && !file) {
      // Своя снимка без източник в Commons: само файлът, без кредит.
      photo = { width, height, author, license, licenseUrl, note, src: local, thumbnail: local, original: local };
    } else if (file) {
      const name = encodeURIComponent(file.replaceAll(' ', '_'));
      const path = `${hash[0]}/${hash}/${name}`;
      const original = `https://upload.wikimedia.org/wikipedia/commons/${path}`;
      const sized = (px) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${px}px-${name}`;
      photo = {
        width, height, author, license, licenseUrl, note,
        page: `https://commons.wikimedia.org/wiki/File:${name}`,
        src: local ?? (width && width <= 960 ? original : sized(960)),
        thumbnail: local ?? (width && width <= 330 ? null : sized(330)),
        original,
      };
    }
    // Коя част от кадъра остава при изрязване (object-position), напр. „50% 15%“ за главата на статуя.
    if (photo && focus) photo = { ...photo, focus };
    if (photo) for (const key of features) {
      if (!photos.has(key)) photos.set(key, []);
      photos.get(key).push(photo);
    }
  }
  return photos;
}

export function setPhotoSource(img, photo, thumbnail = false) {
  img.referrerPolicy = 'no-referrer';
  img.style.objectPosition = photo.focus ?? '';
  img.decoding = 'async';
  const small = thumbnail && photo.src?.startsWith('data/photos/')
    ? photo.src.replace('data/photos/', 'images/thumbs/').replace(/\.jpg$/, '.webp')
    : thumbnail && photo.thumbnail;
  const sources = [...new Set([small, photo.src, photo.original].filter(Boolean))];
  const loadNext = () => {
    if (!sources.length) return;
    img.addEventListener('error', loadNext, { once: true });
    img.src = sources.shift();
  };
  loadNext();
}

function creditLink(url, text) {
  if (!url) return document.createTextNode(text);
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = text;
  return link;
}

export function showPhoto(figure, photo, name) {
  figure.hidden = true;
  figure.querySelector('img')?.remove();
  const caption = figure.querySelector('figcaption');
  caption.replaceChildren();
  if (!photo?.src) return;
  const img = document.createElement('img');
  img.alt = name;
  if (photo.width && photo.height) {
    img.width = photo.width;
    img.height = photo.height;
  }
  img.addEventListener('load', () => { if (img.parentNode === figure) figure.hidden = false; }, { once: true });
  figure.prepend(img);
  const parts = [];
  if (photo.page || photo.author) parts.push(creditLink(photo.page, photo.author || 'Wikimedia Commons'));
  if (photo.license) {
    const label = photo.license === 'Public domain' ? tr('Обществено достояние') : photo.license;
    parts.push(creditLink(photo.licenseUrl, label));
  }
  if (photo.note) parts.push(photo.note);
  if (parts.length) caption.append(tr('Снимка · '), ...parts.flatMap((part, i) => (i ? [' · ', part] : [part])));
  setPhotoSource(img, photo);
}

export function photoGallery(photos, name) {
  const gallery = document.createElement('div');
  gallery.className = 'park-gallery';
  const figure = document.createElement('figure');
  figure.className = 'photo';
  figure.append(document.createElement('figcaption'));
  gallery.append(figure);
  let index = 0;
  showPhoto(figure, photos[index], name);
  if (photos.length < 2) return gallery;
  const nav = document.createElement('div');
  nav.className = 'park-gallery__nav';
  const count = document.createElement('span');
  count.setAttribute('aria-live', 'polite');
  count.textContent = `1 / ${photos.length}`;
  const button = (direction, label, icon) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'iconbtn'; b.textContent = icon;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => {
      index = (index + direction + photos.length) % photos.length;
      count.textContent = `${index + 1} / ${photos.length}`;
      showPhoto(figure, photos[index], name);
    });
    return b;
  };
  nav.append(button(-1, tr('Предишна снимка'), '‹'), count, button(1, tr('Следваща снимка'), '›'));
  gallery.append(nav);
  return gallery;
}
