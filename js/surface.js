// Износване на повърхностите без текстури: шейдърът добавя към MeshStandardMaterial
//   - петна и зърно от шум в 3D по мястото в модела (мазилка, камък), без UV координати;
//   - потъмняване към земята (около 2,5 м), за да „стъпва“ сградата, вместо да плува.
//
//   weather(material)            // по подразбиране: за матови материали
//   weather(material, { grain: 0, ground: 0.25 })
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

export function weather(material, { grain = 0.09, ground = 0.22, height = 2.5 } = {}) {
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
      {
        float blot = wNoise(vSurface * 0.35) * 0.65 + wNoise(vSurface * 1.7) * 0.35;
        float fine = wNoise(vSurface * 9.0);
        diffuseColor.rgb *= 1.0 - ${grain.toFixed(3)} * (blot - 0.5) * 2.0 - ${(grain * 0.35).toFixed(3)} * (fine - 0.5);
        diffuseColor.rgb *= 1.0 - ${ground.toFixed(3)} * (1.0 - smoothstep(0.0, ${height.toFixed(2)}, vSurface.z));
      }`);
  };
  material.customProgramCacheKey = () => `weather-${grain}-${ground}-${height}`;
  material.needsUpdate = true;
  return material;
}
