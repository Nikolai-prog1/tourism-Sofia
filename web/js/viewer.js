// Малкият 3D изглед на избрания храм: екструзия на контура + околните сгради, OrbitControls.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeProjector, extrudeBuilding } from './geom.js';

const NEAR_M = 70; // околни сгради в изгледа

export class Viewer {
  constructor(el, C) {
    this.el = el;
    this.C = C;
    this.running = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  init() {
    if (this.renderer) return;
    const C = this.C;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.el.append(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 4 / 3, 0.5, 5000);
    this.camera.up.set(0, 0, 1);
    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(C.land2), 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-60, -90, 120);
    this.scene.add(sun);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.autoRotate = !this.reduced;
    this.controls.autoRotateSpeed = 0.9;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });

    this.mats = {
      fill: new THREE.MeshLambertMaterial({ color: C.temple, side: THREE.DoubleSide }),
      ctx: new THREE.MeshLambertMaterial({ color: C.context, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
      edge: new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.7 }),
      floor: new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.5 }),
      ctxEdge: new THREE.LineBasicMaterial({ color: C.contextTop, transparent: true, opacity: 0.8 }),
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

  show(t, context, exag) {
    this.init();
    this.root.clear();
    if (!t.building) { this.hide(); return; }
    const b = t.building;
    const project = makeProjector(...b.centroid);

    const main = extrudeBuilding(b.rings, project, b, { fill: this.mats.fill, edge: this.mats.edge, floor: this.mats.floor });
    this.root.add(main);

    // околни сгради за мащаб
    const [cx, cy] = [0, 0];
    for (const c of context) {
      const p = project(c.r[0][0]);
      if (Math.hypot(p[0] - cx, p[1] - cy) > NEAR_M) continue;
      const g = extrudeBuilding(c.r, project, { height: c.h, floors: 1, floorHeight: c.h }, { fill: this.mats.ctx, edge: this.mats.ctxEdge, floor: this.mats.floor });
      this.root.add(g);
    }
    // земя
    const ground = new THREE.Mesh(new THREE.CircleGeometry(NEAR_M + 10, 64), new THREE.MeshLambertMaterial({ color: this.C.land }));
    ground.position.z = -0.05;
    this.root.add(ground);
    const pts = Array.from({ length: 96 }, (_, k) => {
      const a = (k / 96) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * (NEAR_M + 10), Math.sin(a) * (NEAR_M + 10), 0);
    });
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: this.C.temple, transparent: true, opacity: 0.5 }));
    this.root.add(ring);

    this.setExaggeration(exag);

    // кадриране по размера на сградата
    const box = new THREE.Box3().setFromObject(main);
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(size.x, size.y, b.height * exag, 12);
    const center = box.getCenter(new THREE.Vector3());
    this.controls.target.set(center.x, center.y, (b.height * exag) / 3);
    this.camera.position.set(center.x - r * 1.2, center.y - r * 1.6, r * 1.1);
    this.controls.minDistance = r * 0.6;
    this.controls.maxDistance = r * 6;
    this.controls.autoRotate = !this.reduced;
    this.controls.update();
    this.start();
  }

  setExaggeration(exag) {
    if (!this.root) return;
    this.root.children.forEach((c) => { if (c.isGroup) c.scale.z = exag; });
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
