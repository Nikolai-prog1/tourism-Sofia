// Един и същ знак за картата, легендата и търсачката. Координатите са в поле 24 × 24.
const shapes = {
  museum: 'M5.5 10 12 6l6.5 4H5.5ZM6 18h12M7.5 11.5v4.8m4.5-4.8v4.8m4.5-4.8v4.8',
  gallery: 'M5.5 7h13v10h-13ZM6.5 15l3.5-3 2.5 2 2.5-2.5 2.5 2.5M14.7 9.5h.2',
  theatre: 'M5 8c2.4 1 4.7 1 7 0v5c0 3-2 4.5-3.5 4.5S5 16 5 13Zm2 3.8h.3m2.5 0h.3M7 14.3q1.5 1.3 3 0M14 7l4.8-1v5c0 2.3-1.6 4.3-3.8 4.8m.6-6h.3',
  concert: 'M10 15.4V8l7-1.5V14m-7 1.4c0 1-1 1.6-2 1.6s-1.6-.4-1.6-1.1 1-1.5 2.2-1.5c.6 0 1.1.2 1.4.4m7-.8c0 1-1 1.6-2 1.6s-1.6-.4-1.6-1.1 1-1.5 2.2-1.5c.6 0 1.1.2 1.4.4',
  landmark: 'M5.5 18V11h4V8h5v4h4v6ZM10 18v-3h4v3M12 8V5.8m-4.5 7.5h.2m8.6 1.2h.2',
  monument: 'M9 15h6l-1-8-2-2-2 2ZM7 18h10v-3H7Z',
  ruins: 'M5 18h14M6.5 17v-6h3v6m4.9 0v-6h3v6M6 9h4l-.5-2h1m3 0H18l-.5 2H14m-4.5 4 2.5-1.5 2.5 1.5',
  underground: 'M5.5 8h13M12 10.5v7m-3-3 3 3 3-3',
  monastery: 'M5.4 18v-5l4-3v3h5v-3l4 3v5Zm5 0v-3h3.2v3M12 10V5.8m-1.7 1.3h3.4',
  walk: 'M6.5 17.5c5.8 0 2.2-6 7.5-6 2 0 3-1.3 3-3m-9.2 9a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0ZM18.3 7a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0Z',
  pilgrim: 'M7 17.5c2.5 0 4-2.2 4-4.3 0-2 1-3.2 3-3.2m-5.8 7.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0ZM16 5.5V12m-2.2-4.2h4.4',
  park: 'M12 18v-3H6.5l4-4.5H8L12 6l4 4.5h-2.5l4 4.5H12',
  gate: 'M6 18v-7a6 6 0 0 1 12 0v7m-12-5h12m-9-3v8m6-8v8',
  peak: 'M4.8 17.5 10 8l3.2 5.4 1.7-2.5 4.3 6.6ZM8.2 11.4l1.8 1.3 1.7-1.5',
  hut: 'M5 12.6 12 6.8l7 5.8M7.4 10.8V18h9.2v-7.2M10.6 18v-3.8h2.8V18M15.4 9.4V6.8',
  lift: 'M5 8.6 19 5.8M12 7.2v2.6M8.6 9.8h6.8a1 1 0 0 1 1 1v5.6a1.6 1.6 0 0 1-1.6 1.6H9.2a1.6 1.6 0 0 1-1.6-1.6v-5.6a1 1 0 0 1 1-1ZM7.6 14h8.8M12 9.8V14',
  info: 'M12 10.5v6.8m0-10.6v.2',
  orthodox: 'M12 5.7v8m-2-6.2h4m-5 2.6h6m-4 2 3 1M5.5 18v-1c0-2 3.2-4 6.5-4 3.3 0 6.5 2 6.5 4v1Z',
  catholic: 'M6 18v-5h3V9l3-3 3 3v4h3v5ZM12 6V4.8m-1.6.7h3.2m-3 12.5v-3h2.8v3',
  islam: 'M14.2 6.3a5.6 5.6 0 1 0 3.5 8.5 5.6 5.6 0 0 1-3.5-8.5ZM17.7 7.5h2.2m-1.1-1.1v2.2',
  jewish: 'M12 5.5 17.8 15H6.2Zm0 13 5.8-9.5H6.2Z',
  scan: 'M5.5 9V5.5H9m6 0h3.5V9m0 6v3.5H15m-6 0H5.5V15M12 8l3.5 2v4l-3.5 2-3.5-2v-4Zm-3.5 2 3.5 2 3.5-2M12 12v4',
};

const paths = new Map();
const SIZE = 48;

export function paintIcon(canvas, icon, color) {
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.beginPath();
  ctx.arc(12, 12, 10.1, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const kind = shapes[icon] ? icon : 'info';
  if (!paths.has(kind)) paths.set(kind, new Path2D(shapes[kind]));
  ctx.stroke(paths.get(kind));
  return ctx;
}

export function legendIcon(icon, color) {
  const canvas = document.createElement('canvas');
  canvas.className = 'map-key';
  canvas.setAttribute('aria-hidden', 'true');
  paintIcon(canvas, icon, color);
  return canvas;
}

export function registerIcon(map, id, icon, color) {
  if (map.hasImage(id)) return;
  const ctx = paintIcon(document.createElement('canvas'), icon, color);
  map.addImage(id, ctx.getImageData(0, 0, SIZE, SIZE), { pixelRatio: 2 });
}
