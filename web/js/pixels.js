// Прочетеното от картина като числа: от плочка на релефа (цветът е височина) или от рисувана текстура.
//
//   const read = pixelReader((size) => платно);  await read(ImageBitmap)   // RGBA
//   hidesPixels((size) => платно)                // браузърът връща случайни числа вместо картината
//
// За да не се разпознава посетителят, Brave винаги, а Safari и Firefox в частен прозорец подменят по малко
// прочетеното от платно. На снимка не личи, но в релефа един сменен бит е игла от 256 м по Витоша. Затова четенето
// първо се проверява с позната картина; ако се върне сменена, числата се взимат през VideoFrame, който не се подменя.
// При пълната защита (Tor) няма точен начин. Тестове: tests/pixels.test.mjs.
const SIDE = 16;

/** Позната картина: съседните пиксели са с различен цвят. */
function sample() {
  const data = new Uint8ClampedArray(SIDE * SIDE * 4);
  for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (i * 37) % 251;
  return data;
}

/** Средната разлика между две картини: 0 е същата, при случайни числа е към 80. */
const difference = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

async function fromFrame(bitmap) {
  const frame = new VideoFrame(bitmap, { timestamp: 0 });
  try {
    const pixels = new Uint8ClampedArray(bitmap.width * bitmap.height * 4), order = frame.format?.slice(0, 3);
    if (order !== 'RGB' && order !== 'BGR') throw new Error(`Непознат ред на цветовете: ${frame.format}`);
    await frame.copyTo(pixels);
    for (let i = 0; i < pixels.length; i += 4) {
      if (order === 'BGR') [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
      pixels[i + 3] = 255; // картините са плътни, а при RGBX и BGRX тук няма нищо
    }
    return pixels;
  } finally {
    frame.close();
  }
}

export function pixelReader(createCanvas, size) {
  let context, chosen;
  function fromCanvas(bitmap) {
    context ??= createCanvas(size).getContext('2d', { willReadFrequently: true });
    context.clearRect(0, 0, size, size);
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  }
  async function exact(read) {
    try {
      const data = sample();
      const bitmap = await createImageBitmap(new ImageData(data, SIDE, SIDE), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const pixels = await read(bitmap);
      bitmap.close();
      return difference(data, pixels) === 0;
    } catch {
      return false;
    }
  }
  const choose = async () => (!await exact(fromCanvas) && await exact(fromFrame) ? fromFrame : fromCanvas);
  return async (bitmap) => (await (chosen ??= choose()))(bitmap);
}

/** Пълна защита от разпознаване: прочетеното няма нищо общо с нарисуваното. Без истинско платно няма и какво да се крие. */
export function hidesPixels(createCanvas) {
  try {
    const data = sample(), context = createCanvas(SIDE).getContext('2d', { willReadFrequently: true });
    context.putImageData(new ImageData(data, SIDE, SIDE), 0, 0);
    return difference(data, context.getImageData(0, 0, SIDE, SIDE).data) > 16;
  } catch {
    return false;
  }
}
