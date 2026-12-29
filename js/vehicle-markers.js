// Един и същ знак в легендата, при спирките и върху движещата се кола.
import { latin, tr } from './i18n.js?v=5b881977';
import { SAMPLE_ZOOM } from './terrain.js?v=5b881977';

export const modes = {
  bus: [tr('Автобус'), '#1d6e65', tr('А')], trolley: [tr('Тролей'), '#784e9c', tr('ТБ')],
  tram: [tr('Трамвай'), '#a75328', tr('ТМ')], metro: [tr('Метро'), '#325fa8', tr('М')],
};

export function lineLabel(mode, name) {
  return mode === 'metro' ? name.replace(/^М/, 'M').replace(/^(?=\d)/, 'M') : modes[mode][2] + ' ' + latin(name);
}

// Движението на знаците и моделите използва един кадър. Така MapLibre
// не обработва отново GeoJSON с целия автопарк при всяко преместване.
/** Табелка със заоблени ъгли. roundRect липсва в Safari до 16 и във Firefox до 112. */
export function plate(ctx, x, y, width, height, radius) {
  if (ctx.roundRect) {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }
  const right = x + width, bottom = y + height;
  ctx.moveTo(x + radius, y);
  ctx.arcTo(right, y, right, bottom, radius);
  ctx.arcTo(right, bottom, x, bottom, radius);
  ctx.arcTo(x, bottom, x, y, radius);
  ctx.arcTo(x, y, right, y, radius);
  ctx.closePath();
}

export function vehicleMarkers(map) {
  const canvas = document.createElement('canvas');
  canvas.className = 'transit-vehicles';
  canvas.setAttribute('aria-hidden', 'true');
  map.getCanvasContainer().append(canvas);
  const ctx = canvas.getContext('2d');
  const hits = [];
  // Като map.project, който обаче за височината на всяка точка обхожда наново всички видими плочки на релефа:
  // 0,2 ms за кола във всеки кадър. Тук тя се чете направо от най-подробната заредена плочка (terrain.js).
  const relief = { getElevationForLngLat: (at) => map.terrain.getElevationForLngLatZoom(at, SAMPLE_ZOOM) };
  const project = ([lng, lat]) => (map.terrain
    ? map.transform.locationToScreenPoint(new window.maplibregl.LngLat(lng, lat), relief) : map.project([lng, lat]));

  // Ширината на надписа в пиксели: мери се веднъж за линия, а не за всяка кола във всеки кадър.
  const widths = new Map();
  const widthOf = (text) => {
    if (!widths.has(text)) widths.set(text, Math.ceil(ctx.measureText(text).width / 2) + 6);
    return widths.get(text);
  };
  document.fonts?.addEventListener('loadingdone', () => widths.clear());

  let retained = new Set();
  function draw(features, selected) {
    hits.length = 0;
    canvas.hidden = !features.length;
    if (canvas.hidden) return;
    const { clientWidth: width, clientHeight: height } = map.getCanvas();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '800 12px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    const zoom = map.getZoom();
    const labels = [];
    const priority = id => id === selected ? 0 : retained.has(id) ? 1 : 2;
    const ordered = [...features].sort(({ properties: a }, { properties: b }) =>
      priority(a.id) - priority(b.id) || (a.id < b.id ? -1 : 1));
    for (const f of ordered) {
      const gap = retained.has(f.properties.id) ? 1 : 5;
      const { mode, label } = f.properties;
      const { x, y } = project(f.geometry.coordinates);
      if (x < -32 || x > width + 32 || y < -12 || y > height + 80) continue;
      ctx.globalAlpha = f.pose?.opacity ?? 1;
      const color = modes[mode][1];
      const model = zoom >= 15.5 && mode !== 'metro';
      const r = zoom < 12 ? 4 : zoom < 13.5 ? 8 : 10;
      const text = zoom >= 13.5 ? label : zoom >= 12 ? modes[mode][2] : '';
      const half = text ? Math.max(r, widthOf(text)) : r;
      const cy = model ? y - Math.min(78, 24 + 5 * 2 ** (zoom - 16)) : y;
      hits.push({ x, y, half: 9, r: 9, f });
      if (text && !labels.some((b) => Math.abs(x - b.x) < half + b.half + gap && Math.abs(cy - b.y) < r * 2 + gap)) {
        labels.push({ x, y: cy, half, r, f, text, color, mode });
        if (model) {
          ctx.beginPath();
          ctx.moveTo(x, cy + r);
          ctx.lineTo(x, y - 4);
          ctx.stroke();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
        }
      } else if (!model) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.stroke();
      }
    }
    // Надписите са над всички точки, включително в зоните с много линии.
    for (const { x, y, r, half, color, text, mode, f } of labels) {
      ctx.globalAlpha = f.pose?.opacity ?? 1;
      ctx.beginPath();
      plate(ctx, x - half, y - r, 2 * half, 2 * r, mode === 'bus' ? r : mode === 'tram' ? 2 : 6);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(text, x, y + 0.5);
    }
    retained = new Set(labels.map(({ f }) => f.properties.id));
    hits.push(...labels);
  }
  function hitAt({ x, y }) {
    return hits.filter((h) => Math.abs(h.x - x) <= h.half + 2 && Math.abs(h.y - y) <= h.r + 2).pop()?.f;
  }
  return { draw, hitAt };
}
