// Node не чете importmap-а на страницата: 'three' и 'three/addons/' сочат към web/vendor/three.
const vendor = new URL('../../web/vendor/three/', import.meta.url);

export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('three.module.js', vendor).href, shortCircuit: true };
  if (specifier.startsWith('three/addons/')) {
    return { url: new URL(`addons/${specifier.slice(13)}`, vendor).href, shortCircuit: true };
  }
  return next(specifier, context);
}
