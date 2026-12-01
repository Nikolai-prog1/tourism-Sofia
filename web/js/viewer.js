// Малкият 3D изглед на избрания храм: стилизираният модел + околните сгради, OrbitControls.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeProjector, extrudeBuilding, cssVar } from './geom.js';
import { addLights } from './temple.js';

const NEAR_M = 70; // околни сгради в изгледа

export class Viewer {
  constructor(el) {
    this.el = el;
    this.running = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  init() {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.el.append(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 4 / 3, 0.5, 5000);
    this.camera.up.set(0, 0, 1);
    addLights(this.scene, this.renderer);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.autoRotate = !this.reduced;
    this.controls.autoRotateSpeed = 0.9;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });

    this.mats = {
      fill: new THREE.MeshStandardMaterial({ color: cssVar('--map-context'), roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false }),
      edge: new THREE.LineBasicMaterial({ color: cssVar('--map-edge'), transparent: true, opacity: 0.35 }),
    };
    this.root = new THREE.Group();
    this.scene.add(this.root);

    new ResizeObserver(() => this.resize()).observe(this.el);
    this.resize();
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  show(t, model, context) {
    this.init();
    this.root.clear();
    if (!t.building || !model) { this.hide(); return; }
    const b = t.building;
    const project = makeProjector(...b.centroid);

    // същият модел като на картата, но като отделно копие
    const main = model.clone();
    main.position.set(0, 0, 0);
    this.root.add(main);

    // околни сгради за мащаб, неутрални
    for (const c of context) {
      const p = project(c.r[0][0]);
      if (Math.hypot(p[0], p[1]) > NEAR_M) continue;
      this.root.add(extrudeBuilding(c.r, project, { height: c.h, floors: 1, floorHeight: c.h }, { fill: this.mats.fill, edge: this.mats.edge, floor: this.mats.edge }));
    }
    const ground = new THREE.Mesh(new THREE.CircleGeometry(NEAR_M + 10, 64), new THREE.MeshStandardMaterial({ color: cssVar('--map-land-2'), roughness: 1 }));
    ground.position.z = -0.05;
    this.root.add(ground);

    // кадриране по размера на модела
    const box = new THREE.Box3().setFromObject(main);
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(size.x, size.y, size.z, 12);
    const center = box.getCenter(new THREE.Vector3());
    this.controls.target.set(center.x, center.y, size.z * 0.38);
    this.camera.position.set(center.x - r * 1.25, center.y - r * 1.65, r * 1.35);
    this.controls.minDistance = r * 0.5;
    this.controls.maxDistance = r * 5;
    this.controls.autoRotate = !this.reduced;
    this.controls.update();
    this.start();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  hide() { this.running = false; }
}
