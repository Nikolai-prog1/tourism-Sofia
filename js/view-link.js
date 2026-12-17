// Връзката пази камерата. Не променя личния избор на слоеве или живия транспорт.
import { tr } from './i18n.js?v=6785295';

export function viewHash(map) {
  const { lng, lat } = map.getCenter();
  return '#view=' + [lng.toFixed(6), lat.toFixed(6), map.getZoom().toFixed(3),
    map.getBearing().toFixed(1), map.getPitch().toFixed(1)].join(',');
}

export function readView(hash, [[west, south], [east, north]]) {
  if (!hash.startsWith('#view=')) return;
  const values = hash.slice(6).split(',');
  if (values.length !== 5 || !values.every((v) => /^-?\d+(?:\.\d+)?$/.test(v))) return;
  const [lon, lat, zoom, bearing, pitch] = values.map(Number);
  if (lon < west || lon > east || lat < south || lat > north || zoom < 8 || zoom > 22
    || Math.abs(bearing) > 180 || pitch < 0 || pitch > 85) return;
  return { center: [lon, lat], zoom, bearing, pitch };
}

export function bindViewLink(map) {
  const button = document.querySelector('#copy-view');
  const label = button.querySelector('span');
  const original = label.textContent;
  const fallback = document.querySelector('#view-url');
  let reset;
  button.addEventListener('click', async () => {
    const url = new URL(location.href);
    url.hash = viewHash(map);
    clearTimeout(reset);
    fallback.hidden = true;
    try {
      await navigator.clipboard.writeText(url.href);
      label.textContent = tr('Връзката е копирана');
    } catch {
      fallback.value = url.href;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      label.textContent = tr('Копирай адреса по-долу');
    }
    reset = setTimeout(() => { label.textContent = original; }, 3200);
  });
  map.on('movestart', () => { fallback.hidden = true; });
}
