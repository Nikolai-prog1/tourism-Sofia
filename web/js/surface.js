// Износване на повърхностите без текстури: шейдърът добавя към MeshStandardMaterial
//   - петна и зърно от шум в 3D по мястото в модела (мазилка, камък), без UV координати;
//   - потъмняване към земята (около 2,5 м), за да „стъпва“ сградата, вместо да плува.
//
//   weather(material)            // по подразбиране: за матови материали
//   weather(material, { grain: 0, ground: 0.25 })
//   painted(material)            // същото за слети части: цветът и блясъкът са във върховете
//
// Височината е z в собствените координати на модела: нулата е земята, както в kit.js и temple.js.
// Металите и стъклото (metalness > 0.3 или roughness < 0.45) не се пипат.

const NOISE = /* glsl */`
float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wHash(i), wHash(i + vec3(1, 0, 0)), f.x), mix(wHash(i + vec3(0, 1, 0)), wHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(wHash(i + vec3(0, 0, 1)), wHash(i + vec3(1, 0, 1)), f.x), mix(wHash(i + vec3(0, 1, 1)), wHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

/** Износването върху diffuseColor; amount е множител пред него: '' за цялата повърхност или стойност от върховете. */
const wear = ({ grain, ground, height }, amount = '') => `{
        float blot = wNoise(vSurface * 0.35) * 0.65 + wNoise(vSurface * 1.7) * 0.35;
        float fine = wNoise(vSurface * 9.0);
        diffuseColor.rgb *= 1.0 - ${amount}${grain.toFixed(3)} * (blot - 0.5) * 2.0 - ${amount}${(grain * 0.35).toFixed(3)} * (fine - 0.5);
        diffuseColor.rgb *= 1.0 - ${amount}${ground.toFixed(3)} * (1.0 - smoothstep(0.0, ${height.toFixed(2)}, vSurface.z));
      }`;

const USUAL = { grain: 0.09, ground: 0.22, height: 2.5 };
const keyOf = ({ grain, ground, height }) => `weather-${grain}-${ground}-${height}`;

export function weather(material, options) {
  const { grain, ground, height } = { ...USUAL, ...options };
  if (!material?.isMeshStandardMaterial || material.userData.weathered) return material;
  if (material.metalness > 0.3 || material.roughness < 0.45 || material.transparent) return material;
  material.userData.weathered = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurface;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = position;\n#ifdef USE_INSTANCING\nvSurface = (instanceMatrix * vec4(position, 1.0)).xyz;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSurface;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${wear({ grain, ground, height })}`);
  };
  material.customProgramCacheKey = () => keyOf({ grain, ground, height });
  material.needsUpdate = true;
  return material;
}

/** Обикновена ли е повърхността: без свой шейдър или само с износването по подразбиране. */
export const isUsual = (material) => !Object.hasOwn(material, 'onBeforeCompile')
  || (material.userData.weathered === true && material.customProgramCacheKey() === keyOf(USUAL));

/**
 * Обща повърхност за слети части с различни цветове (model-pack.js). Вместо от материала цветът, грапавостта,
 * металността и износването идват от върховете; шейдърът иначе е същият, затова видът не се сменя.
 *   paint  цветът в sRGB и код: процентите металност, плюс WORN за износена повърхност
 *   rough  грапавостта
 */
export const WORN = 128;
export function painted(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
      attribute vec4 paint;
      attribute float rough;
      varying vec3 vSurface, vPaint, vFinish;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSurface = position;
      vPaint = mix(pow(paint.rgb * 0.9478672986 + 0.0521327014, vec3(2.4)), paint.rgb * 0.0773993808,
        vec3(lessThanEqual(paint.rgb, vec3(0.04045))));
      float code = floor(paint.a * 255.0 + 0.5), worn = step(${WORN.toFixed(1)}, code);
      vFinish = vec3(rough, (code - ${WORN.toFixed(1)} * worn) / 100.0, worn);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSurface, vPaint, vFinish;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= vPaint;
      ${wear(USUAL, 'vFinish.z * ')}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.y;');
  };
  material.customProgramCacheKey = () => `painted-${keyOf(USUAL)}`;
  return material;
}
