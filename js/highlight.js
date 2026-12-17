// Посочената сграда: тънък контур около силуета ѝ на екрана и лек цвят върху нея.
//
//   const highlight = createHighlight('#9c1c2e');
//   highlight.set(object | null)          // модел от сцената или обем от pick.js
//   highlight.render(renderer, camera)    // след сцената, във всеки кадър
//
// Моделът се рисува още веднъж, само в бяло, в отделна текстура (маската). После маската се слага
// върху кадъра: вътре с лек цвят, а по ръба ѝ с плътна линия. Така контурът следва куполите и
// покривите и се вижда цял и когато друга сграда закрива част от обекта.
import * as THREE from 'three';
import { solidsOf } from './pick.js?v=6785295';

const LINE = 2.25; // дебелина на контура в CSS пиксели
const TINT = 0.24;

export function createHighlight(color) {
  let target;
  const mask = new THREE.Scene();
  mask.matrixWorldAutoUpdate = false; // частите остават в своите модели и ползват техните матрици
  mask.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  const material = new THREE.ShaderMaterial({
    uniforms: {
      mask: { value: null },
      pixel: { value: new THREE.Vector2() },
      color: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) },
    },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D mask;
      uniform vec2 pixel;
      uniform vec3 color;
      varying vec2 at;
      void main() {
        float inside = texture2D(mask, at).r;
        float near = 0.0;
        for (int i = 0; i < 16; i++) {
          float angle = float(i) * 0.3926991;
          vec2 step = vec2(cos(angle), sin(angle)) * pixel;
          near = max(near, max(texture2D(mask, at + step).r, texture2D(mask, at + step * 0.5).r));
        }
        float alpha = max(near - inside, inside * ${TINT});
        gl_FragColor = vec4(color * alpha, alpha);
      }`,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  screen.frustumCulled = false;

  return {
    set(object) { mask.children = object ? solidsOf(object) : []; },
    render(renderer, camera) {
      if (!mask.children.length) return;
      const { width, height, clientWidth } = renderer.domElement;
      target ??= new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, samples: 4 });
      target.setSize(width, height);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(mask, camera);
      renderer.setRenderTarget(null);
      const line = LINE * width / clientWidth;
      material.uniforms.mask.value = target.texture;
      material.uniforms.pixel.value.set(line / width, line / height);
      renderer.render(screen, camera);
    },
  };
}
