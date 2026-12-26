// Нишката на casting.js. Модулите в clay/ взимат three.js с относителен адрес: import map тук няма.
self.onmessage = async ({ data: { url, detail } }) => {
  try {
    const casts = (await import(url)).sculpt(detail);
    self.postMessage({ casts }, Object.values(casts)
      .flatMap(({ position, normal, color, index }) => [position.buffer, normal.buffer, color.buffer, index.buffer]));
  } catch (error) {
    self.postMessage({ error: error.stack ?? error.message });
  }
};
