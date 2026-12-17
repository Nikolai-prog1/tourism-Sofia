// Слънцето на 3D сцената: истински сенки от моделите върху тях самите и върху земята.
//
//   const sun = createSun(scene, renderer, слънце, { quality });   // слънцето е от addLights в temple.js
//   sun.update({ center: [x, y], ground, zoom, metresPerPixel, width, height })  // преди всеки кадър
//
// Сенките следват изгледа. При малък мащаб се ползва празна карта на сенките със същия шейдър.
// На земята ги приема прозрачна равнина на височината
// на релефа в центъра. Моделите хвърлят и приемат сенки; прозрачните (надписи, меки сенки
// на храмовете) не хвърлят. quality: 'high' (4096) или 'low' (2048, за телефони).
// При 'low' картата на сенките не се рисува във всеки кадър: обхваща малко повече от изгледа и се
// обновява, когато изгледът излезе от нея или сцената се промени:
//   sun.refresh()               // нов, скрит или преместен модел
import * as THREE from 'three';

export const SHADOW_ZOOM = 15.5;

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

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShadowMaterial({ color: 0x29303a, opacity: 0.3, depthWrite: false }),
  );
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
  let visible;
  const still = quality !== 'high';
  let drawn = null; // { x, y, half } на нарисуваната карта на сенките (само при still)
  if (still) renderer.shadowMap.autoUpdate = false;

  /** Нарисуваната карта покрива изгледа, без да е прекалено груба за него. */
  const covers = (x, y, half) => drawn && drawn.half < half * 2
    && Math.max(Math.abs(x - drawn.x), Math.abs(y - drawn.y)) + half <= drawn.half;

  return {
    light,
    mark,
    refresh() { drawn = null; },
    update({ center, ground: z, zoom, metresPerPixel, width, height }) {
      const on = zoom >= SHADOW_ZOOM;
      if (visible !== on) {
        visible = on;
        ground.visible = on;
        renderer.shadowMap.autoUpdate = on && !still;
        drawn = null;
        if (!on) {
          aim(1000000, 1000000, z, 120);
          renderer.shadowMap.needsUpdate = true;
        }
      }
      if (!on) return;
      // Половината на покритото: видимото при наклон стига по-далеч, затова с запас, но с таван.
      const half = Math.min(900, Math.max(120, Math.hypot(width, height) * metresPerPixel * 0.75));
      const [x, y] = center;
      if (!still) aim(x, y, z, half);
      else if (!covers(x, y, half)) {
        drawn = { x, y, half: half * 1.3 };
        aim(x, y, z, drawn.half);
        renderer.shadowMap.needsUpdate = true;
      }
      ground.position.set(x, y, z + 0.08);
      ground.scale.set(half * 2.2, half * 2.2, 1);
    },
  };
}
