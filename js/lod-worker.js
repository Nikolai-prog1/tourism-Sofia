import { makeVariant } from './lod-index.js?v=1ca6ec56';

self.onmessage = ({ data: { id, job } }) => {
  try {
    const result = makeVariant(job);
    const buffers = [...result.single, ...result.joined].filter(Boolean)
      .flatMap(({ attributes, index }) => [index.buffer, ...Object.values(attributes).map((a) => a.buffer)]);
    self.postMessage({ id, result }, buffers);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
