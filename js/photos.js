import { tr } from './i18n.js?v=6785295';
import { readJSON } from './data.js?v=6785295';
// Снимките са подбрани по обект. Вариантите на един и същ обект споделят снимката.
export async function loadPlacePhotos(temples) {
  const entries = await readJSON('data/place_photos.json').catch(() => []);
  const photos = new Map();
  for (const { features, temple, file, hash, width, height, author, license, licenseUrl, local, note } of entries) {
    let photo = temples[temple]?.photo;
    if (file) {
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
    if (photo) for (const key of features) {
      if (!photos.has(key)) photos.set(key, []);
      photos.get(key).push(photo);
    }
  }
  return photos;
}

export function setPhotoSource(img, photo, thumbnail = false) {
  img.referrerPolicy = 'no-referrer';
  img.decoding = 'async';
  const sources = [...new Set([thumbnail && photo.thumbnail, photo.src, photo.original].filter(Boolean))];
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
  caption.append(tr('Снимка · '), creditLink(photo.page, photo.author || 'Wikimedia Commons'));
  if (photo.license) {
    const label = photo.license === 'Public domain' ? tr('Обществено достояние') : photo.license;
    caption.append(' · ', creditLink(photo.licenseUrl, label));
  }
  if (photo.note) caption.append(' · ', photo.note);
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
