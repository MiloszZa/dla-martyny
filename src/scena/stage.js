import * as THREE from 'three';
import { createRose, HEAD_Y } from './roza.js';
import { createSky, MOON_DIR } from './niebo.js';
import { createGrass, MEADOW_R } from './trawa.js';
import { createMeadow } from './laka.js';
import { createFireflies } from './swietliki.js';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Scena: nie czyta DOM ani scrolla — dostaje stan od strony (main.js) i tylko rysuje. */
export async function createStage(canvas, { tier }) {
  const low = tier !== 'desktop';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor('#05040f');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#3a1740', 0.034);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.03, 200);

  const rng = mulberry32(20261203);

  scene.add(new THREE.HemisphereLight('#5a4a9a', '#1a0c1c', 0.9));
  const moon = new THREE.DirectionalLight('#d4dcff', 2.2);
  moon.position.copy(MOON_DIR).multiplyScalar(10);
  scene.add(moon);
  const rim = new THREE.DirectionalLight('#ff7aa0', 0.9);
  rim.position.set(3, 2, 6);
  scene.add(rim);

  const sky = createSky(rng, low ? 450 : 900);
  scene.add(sky.group);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(56, 48).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#0e0a18' }),
  );
  scene.add(ground);

  const rose = createRose(rng);
  scene.add(rose.group);

  const grass = createGrass(rng, low ? 2600 : 6500);
  scene.add(grass.object);

  const meadow = createMeadow(rng, low ? 170 : 260);
  scene.add(meadow.group);

  const flies = createFireflies(rng, low ? 90 : 170);
  scene.add(flies.object);

  let w = 1, h = 1, dpr = 1;
  function resize(width, height, pixelRatio) {
    w = width; h = height; dpr = pixelRatio;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let time = 0;
  let lastFov = 0;
  function update(s, dt, { sway = 1, timeScale = 1 } = {}) {
    time += dt * timeScale;
    camera.position.set(Math.sin(s.camAng) * s.camR, s.camY, Math.cos(s.camAng) * s.camR);
    camera.lookAt(0, s.lookY, 0);
    sky.group.position.copy(camera.position); // niebo zawsze wokół kamery: horyzont bez szwu
    if (Math.abs(s.fov - lastFov) > 1e-3) {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
      lastFov = s.fov;
    }
    const open = Math.min(1, Math.max(0, s.open));
    const inside = Math.min(1, Math.max(0, s.inside));
    const grow = Math.min(1, Math.max(0, s.grow));
    rose.update(open, inside, time, sway);
    sky.update(time, inside, dpr);
    grass.update(time, grow, sway);
    meadow.update(time, grow, sway);
    flies.update(time, Math.min(1, Math.max(0, s.flies)), h * dpr * 0.9);
  }

  function render() { renderer.render(scene, camera); }

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  function plantAt(x, y) {
    ndc.set(x, y);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(plane, hit)) return false;
    const d = Math.hypot(hit.x, hit.z);
    if (d < 0.6 || d > MEADOW_R - 0.3) return false;
    return meadow.plant(hit.x, hit.z, time);
  }
  function plantRandom() {
    for (let i = 0; i < 20; i++) {
      if (plantAt((Math.random() - 0.5) * 1.4, -0.15 - Math.random() * 0.7)) return true;
    }
    return false;
  }

  // drabina regulatora: od najtańszej straty
  const ladder = [
    () => grass.halve(),
    () => 'dpr',
    () => flies.halve(),
    () => 'dpr',
  ];

  // kompilacja wszystkich shaderów przed pierwszą klatką
  update({ camAng: 0, camR: 4, camY: 1.5, lookY: HEAD_Y, fov: 35, open: 0, inside: 0, grow: 1, flies: 1 }, 0);
  await renderer.compileAsync(scene, camera);

  return {
    update, render, resize, plantAt, plantRandom, ladder,
    get planted() { return meadow.planted; },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length }),
    dispose: () => renderer.dispose(),
  };
}
