// Светлините и отраженията на 3D сцената. Отделно от temple.js, за да не зарежда страницата моделите на
// храмовете: те се строят в друга нишка (model-builder.js).
import * as THREE from '../vendor/three/three.module.js';

/** Светлините се добавят веднага, а отраженията за златото се зареждат асинхронно. */
export async function addLights(scene, renderer, onSun) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc4, 1.25));
  // Слънцето е от запад-югозапад (250°) на 40° над хоризонта: лицата на юг са осветени,
  // а сенките падат на изток, надясно при изглед на север, и се виждат.
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.8);
  sun.position.set(-0.72, -0.26, 0.64);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.6);
  fill.position.set(0.7, 0.6, 0.5);
  scene.add(fill);
  onSun?.(sun);
  await refreshEnvironment(scene, renderer);
  return sun;
}

// Отраженията са в GPU текстура, която се губи заедно с WebGL контекста.
export async function refreshEnvironment(scene, renderer) {
  try {
    const { RoomEnvironment } = await import('../vendor/three/addons/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    try {
      scene.environment?.dispose();
      scene.environment = pm.fromScene(room, 0.04).texture;
    } finally {
      room.dispose();
      pm.dispose();
    }
    scene.environmentIntensity = 0.55;
  } catch { /* без отражения, ако модулът не се зареди */ }
}
