import { collector, makeVariant } from './lod-index.js?v=62aba3a5';

const collect = collector();
self.onmessage = ({ data: { id, ...message } }) => {
  try {
    const job = collect(message);
    if (!job) return;
    const result = makeVariant(job);
    const buffers = [...result.single, ...result.joined].filter(Boolean)
      .flatMap(({ attributes, index }) => [index.buffer, ...Object.values(attributes).map((a) => a.buffer)]);
    self.postMessage({ id, result }, buffers);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
