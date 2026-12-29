// Слънцето на 3D сцената: истински сенки от моделите върху тях самите и върху земята.
//
//   const sun = createSun(scene, renderer, слънце, { quality });   // слънцето е от lights.js
//   sun.update({ center: [x, y], ground, heightAt, zoom, metresPerPixel, width, height })  // преди всеки кадър;
//                               // връща true, ако картата на сенките още чака прерисуване
//   sun.refresh()               // нов, скрит или преместен модел
//   sun.reaches(x, y, радиус)   // влиза ли в нарисуваната карта на сенките
//   groundShade({ cast: true }) // материал за сянка, която не е в картата (vehicles.js)
//
// Сенките следват изгледа. При малък мащаб се ползва празна карта на сенките със същия шейдър.
// На земята ги приема прозрачна мрежа, която следва релефа: по склоновете на Лозенец и Витоша
// хоризонтална равнина би потънала в земята. Моделите хвърлят и приемат сенки; прозрачните (надписи, меки сенки
// на храмовете) не хвърлят. quality: 'high' (4096) или 'low' (2048, за телефони).
// Картата на сенките не се рисува във всеки кадър, защото това са милиони триъгълници: обхваща малко
// повече от изгледа и се обновява, когато изгледът излезе от нея или сцената се промени.
import * as THREE from '../vendor/three/three.module.js';

export const SHADOW_ZOOM = 15.5;
const CELLS = 48;  // клетки по страната на мрежата за сенките
const LIFT = 2.5;  // м
const REDRAW_MS = 120; // при поредица от промени, докато сградите растат, сенките се рисуват толкова често

/**
 * Сянка върху земята. Без cast тъмно е там, където според картата на сенките слънцето не стига. С cast
 * тъмно е цялото лице, с плътност от атрибута strength, освен където вече има сянка от картата.
 */
export function groundShade({ cast = false } = {}) {
  const material = new THREE.ShadowMaterial({ color: 0x2b3a5e, opacity: 0.3, depthWrite: false });
  Object.assign(material, { transparent: false, blending: THREE.CustomBlending,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  // Различният defines дава отделна програма: three.js ги различава по него, а не по cast.
  if (cast) Object.assign(material, { side: THREE.DoubleSide, defines: { CAST: '' } });
  material.onBeforeCompile = (shader) => {
    // Дълбочината е с малко по-близо от мястото: релефът на MapLibre е по-подробен от мрежата.
    shader.vertexShader = (cast ? 'attribute float strength;\nvarying float vStrength;\n' : '') + shader.vertexShader
      .replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 lifted = projectionMatrix * modelViewMatrix * vec4(transformed + vec3(0.0, 0.0, ${LIFT.toFixed(1)}), 1.0);
      gl_Position.z = lifted.z / lifted.w * gl_Position.w;${cast ? '\n      vStrength = strength;' : ''}`);
    if (cast) shader.fragmentShader = 'varying float vStrength;\n' + shader.fragmentShader
      .replace('( 1.0 - getShadowMask() )', 'getShadowMask() * vStrength');
  };
  return material;
}

export function createSun(scene, renderer, light, { quality = 'high' } = {}) {
  const DIRECTION = light.position.clone().normalize(); // откъдето грее
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  light.castShadow = true;
  light.shadow.mapSize.setScalar(quality === 'high' ? 4096 : 2048);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.4;
  light.shadow.radius = 2;
  scene.add(light.target);

  // Мрежата се рисува преди сградите, макар да е прозрачна: иначе би засенчила и долната част на стените им.
  // Възлите ѝ стъпват на цели стъпки, затова при движение се търси само котата на новите редове.
  const plane = new THREE.PlaneGeometry(1, 1, CELLS, CELLS);
  plane.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  const ground = new THREE.Mesh(plane, groundShade());
  ground.receiveShadow = true;
  ground.renderOrder = -1;
  ground.userData.noShadow = true;
  ground.visible = false;
  scene.add(ground);

  /** Маркира мешовете при добавяне на модел. */
  function mark(object) {
    object.traverse((o) => {
      if (!o.isMesh || o.userData.noShadow || o.userData.shadowMarked) return;
      const materials = [o.material].flat();
      const clear = materials.some((m) => m.transparent || m.isMeshBasicMaterial || m.isShadowMaterial);
      o.castShadow = !clear;
      o.receiveShadow = !materials.some((m) => m.transparent);
      o.userData.shadowMarked = true;
    });
  }

  const cam = light.shadow.camera;
  cam.near = 100;
  cam.far = 3000;
  function aim(x, y, z, half) {
    // Подравняваме по текселите, за да не трептят ръбовете при движение.
    const step = (2 * half) / light.shadow.mapSize.x;
    x = Math.round(x / step) * step;
    y = Math.round(y / step) * step;
    light.target.position.set(x, y, z);
    light.position.set(x + DIRECTION.x * 1500, y + DIRECTION.y * 1500, z + DIRECTION.z * 1500);
    cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
    cam.updateProjectionMatrix();
    light.target.updateMatrixWorld();
  }
  let laid = '', known = new Map(), knownAt; // котите на възлите, докато релефът е същият
  /** Нарежда мрежата върху релефа около (x, y). */
  function lay(x, y, z, half, heightAt, stamp) {
    const step = Math.max(10, Math.ceil(half * 2.2 / CELLS / 10) * 10);
    const cx = Math.round(x / step) * step, cy = Math.round(y / step) * step;
    const key = `${cx},${cy},${step},${stamp}`;
    if (laid === key) return;
    laid = key;
    if (knownAt !== stamp || known.size > 40000) { known = new Map(); knownAt = stamp; }
    const heightOf = (px, py) => {
      const id = px * 1e6 + py;
      if (!known.has(id)) known.set(id, heightAt?.(px, py) ?? z);
      return known.get(id);
    };
    const points = plane.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const px = cx + (i % (CELLS + 1) - CELLS / 2) * step, py = cy + (CELLS / 2 - Math.floor(i / (CELLS + 1))) * step;
      points.setXYZ(i, px, py, heightOf(px, py) + 0.08);
    }
    points.needsUpdate = true;
  }
  let visible;
  // Колко повече от изгледа се рисува и колко по-груба от нужното може да стане картата при приближаване.
  const { margin, coarse } = quality === 'high' ? { margin: 1.2, coarse: 1.6 } : { margin: 1.3, coarse: 2 };
  let drawn = null; // { x, y, half, at } на нарисуваната карта на сенките
  let stale = false;
  renderer.shadowMap.autoUpdate = false;

  /** Нарисуваната карта покрива изгледа, без да е прекалено груба за него. */
  const covers = (x, y, half) => drawn && drawn.half < half * coarse
    && Math.max(Math.abs(x - drawn.x), Math.abs(y - drawn.y)) + half <= drawn.half;

  return {
    light,
    mark,
    refresh() { stale = true; },
    reaches: (x, y, radius) => !drawn || Math.hypot(x - drawn.x, y - drawn.y) < drawn.half * Math.SQRT2 + radius,
    update({ center, ground: z, heightAt, stamp = 0, zoom, metresPerPixel, width, height, now = performance.now() }) {
      const on = zoom >= SHADOW_ZOOM;
      if (visible !== on) {
        visible = on;
        ground.visible = on;
        drawn = null;
        if (!on) {
          aim(1000000, 1000000, z, 120);
          renderer.shadowMap.needsUpdate = true;
        }
      }
      if (!on) return false;
      // Половината на покритото: видимото при наклон стига по-далеч, затова с запас, но с таван.
      const half = Math.min(900, Math.max(120, Math.hypot(width, height) * metresPerPixel * 0.75));
      const [x, y] = center;
      if (!covers(x, y, half) || (stale && now - drawn.at > REDRAW_MS)) {
        drawn = { x, y, half: half * margin, at: now };
        stale = false;
        aim(x, y, z, drawn.half);
        renderer.shadowMap.needsUpdate = true;
      }
      lay(x, y, z, half, heightAt, stamp);
      return stale;
    },
  };
}
