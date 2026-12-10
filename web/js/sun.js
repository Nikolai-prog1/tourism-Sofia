// Слънцето на 3D сцената: истински сенки от моделите върху тях самите и върху земята.
//
//   const sun = createSun(scene, renderer, слънце, { quality });   // слънцето е от addLights в temple.js
//   sun.update({ center: [x, y], ground, zoom, metresPerPixel, width, height })  // преди всеки кадър
//
// Сенките следват изгледа: картата на сенките покрива видимото около центъра и се изключва
// при малък мащаб, където не се виждат. На земята ги приема прозрачна равнина на височината
// на релефа в центъра. Моделите хвърлят и приемат сенки; прозрачните (надписи, меки сенки
// на храмовете) не хвърлят. quality: 'high' (4096) или 'low' (2048, за телефони).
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
  scene.add(ground);

  /** Новите мешове хвърлят и приемат сенки. Обхождането е всеки кадър, както и самото рисуване. */
  function mark() {
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.noShadow || o.userData.shadowMarked) return;
      const materials = [o.material].flat();
      const clear = materials.some((m) => m.transparent || m.isMeshBasicMaterial || m.isShadowMaterial);
      o.castShadow = !clear;
      o.receiveShadow = !materials.some((m) => m.transparent);
      o.userData.shadowMarked = true;
    });
  }

  return {
    light,
    update({ center, ground: z, zoom, metresPerPixel, width, height }) {
      const on = zoom >= SHADOW_ZOOM;
      light.castShadow = on;
      ground.visible = on;
      renderer.shadowMap.enabled = on;
      if (!on) return;
      mark();
      // Половината на покритото: видимото при наклон стига по-далеч, затова с запас, но с таван.
      const half = Math.min(900, Math.max(120, Math.hypot(width, height) * metresPerPixel * 0.75));
      const [x, y] = center;
      light.target.position.set(x, y, z);
      light.position.set(x + DIRECTION.x * 1500, y + DIRECTION.y * 1500, z + DIRECTION.z * 1500);
      const cam = light.shadow.camera;
      // Подравнено по текселите, за да не трептят ръбовете при движение.
      const step = (2 * half) / light.shadow.mapSize.x;
      light.target.position.x = Math.round(x / step) * step;
      light.target.position.y = Math.round(y / step) * step;
      light.position.x += light.target.position.x - x;
      light.position.y += light.target.position.y - y;
      cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
      cam.near = 100; cam.far = 3000;
      cam.updateProjectionMatrix();
      light.target.updateMatrixWorld();
      ground.position.set(x, y, z + 0.08);
      ground.scale.set(half * 2.2, half * 2.2, 1);
    },
  };
}
