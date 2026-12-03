import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRose, HEAD_Y } from './roza.js';
import { createSky, MOON_DIR } from './niebo.js';
import { createGrass, MEADOW_R } from './trawa.js';
import { createMeadow } from './laka.js';
import { createFireflies } from './swietliki.js';
import { createTerrain, onPlateau } from './teren.js';
import { createAnimals } from './zwierzeta.js';
import { createDandelion } from './dmuchawiec.js';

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
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor('#05040f');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#3a1740', 0.011);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.03, 200);

  const rng = mulberry32(20261203);

  // odbicia z „pokoju” wygenerowanego w kodzie (bez pliku HDR) — krople rosy łapią w nich blask
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight('#5a4a9a', '#1a0c1c', 0.9);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight('#d4dcff', 2.2);
  moon.position.copy(MOON_DIR).multiplyScalar(10);
  scene.add(moon);
  const sunLight = new THREE.DirectionalLight('#ffb070', 0);
  scene.add(sunLight);
  const rim = new THREE.DirectionalLight('#ff7aa0', 0.9);
  rim.position.set(3, 2, 6);
  scene.add(rim);
  const C = (x) => new THREE.Color(x);
  const HEMI = { skyN: C('#5a4a9a'), skyD: C('#ffd2b0'), gndN: C('#1a0c1c'), gndD: C('#4a3020') };
  const SUNC = { low: C('#ff8a4a'), high: C('#ffd9a8') };

  const sky = createSky(rng, low ? 450 : 900);
  scene.add(sky.group);

  const terrain = createTerrain(rng, low ? { near: 64, trees: 260, stones: 24 } : { near: 100, trees: 700, stones: 40 });
  scene.add(terrain);
  const animals = createAnimals(rng, { butterflies: low ? 8 : 14, birds: 9 });
  scene.add(animals.group);

  const rose = createRose(rng, { drops: low ? 50 : 90 });
  scene.add(rose.group);

  const grass = createGrass(rng, low ? 2000 : 7500);
  scene.add(grass.object);

  const meadow = createMeadow(rng, low ? 120 : 240);
  scene.add(meadow.group);

  const flies = createFireflies(rng, low ? 90 : 170);
  scene.add(flies.object);

  const dandelion = createDandelion(rng, { seeds: low ? 80 : 120 });
  scene.add(dandelion.group);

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
    const sun = Math.min(1, Math.max(0, s.sun ?? 0));
    const { sunDir, fog } = sky.update(time, inside, dpr, sun, s.camAng);
    scene.fog.color.copy(fog);
    const k = THREE.MathUtils.smoothstep(sun, 0.05, 0.8);
    sunLight.position.copy(sunDir).multiplyScalar(10);
    sunLight.intensity = k * 2.3;
    sunLight.color.copy(SUNC.low).lerp(SUNC.high, sun * sun);
    moon.intensity = 1.3 * (1 - k);
    rim.intensity = 0.9 * (1 - k * 0.7);
    hemi.color.copy(HEMI.skyN).lerp(HEMI.skyD, k);
    hemi.groundColor.copy(HEMI.gndN).lerp(HEMI.gndD, k);
    hemi.intensity = 0.5 + k * 0.7;
    terrain.userData.setDay(k);
    grass.object.material.color.setScalar(0.45 + 0.55 * k);
    rose.update(open, inside, time, sway, sunDir, k, camera);
    animals.update(time, THREE.MathUtils.smoothstep(grow, 0.5, 0.95), k);
    grass.update(time, grow, sway);
    meadow.update(time, grow, sway);
    flies.update(time, Math.min(1, Math.max(0, s.flies)), h * dpr * 0.9);
    dandelion.update(time, THREE.MathUtils.smoothstep(grow, 0.7, 1), h * dpr / Math.tan((camera.fov * Math.PI) / 360) * 0.5, k);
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
    let d = Math.hypot(hit.x, hit.z);
    // dotknięcie tuż przy róży: kwiat wyrasta obok, a nie w jej łodydze
    if (d < 0.6) {
      const k = 0.6 / Math.max(d, 1e-3);
      hit.x = d < 1e-3 ? 0.6 : hit.x * k; hit.z *= k; d = 0.6;
    }
    if (d > MEADOW_R - 0.3 || !onPlateau(hit.x, hit.z, 0.3)) return false;
    return meadow.plant(hit.x, hit.z, time);
  }
  /* Dotknięcie w kadrze: px, py w pikselach CSS. Zwraca, co się stało: 'motyl', 'roza', 'kwiat' albo ''. */
  function tap(px, py, act) {
    if (act === 'noc' || act === 'rozkwit') { rose.nudge(time); return 'roza'; }
    if (act === 'laka' || act === 'final') {
      const i = animals.pick(px, py, camera, w, h, 40);
      if (i >= 0) { animals.scare(i, time, camera); return 'motyl'; }
    }
    if (act === 'final' && plantAt((px / w) * 2 - 1, -(py / h) * 2 + 1)) return 'kwiat';
    return '';
  }
  /* Zdmuchnięcie dmuchawca: nasiona lecą w głąb kadru, w miejscach lądowania wyrastają kwiaty. */
  const away = new THREE.Vector3();
  function blow() {
    away.set(0, 0, 0).sub(camera.position);
    const spots = dandelion.blow(time, away);
    let n = 0;
    for (const sp of spots) if (meadow.plant(sp.x, sp.z, time + sp.delay)) n++;
    return n;
  }
  function restore(list) {
    for (const d of list) {
      if (typeof d?.x !== 'number' || typeof d?.z !== 'number' || ![0, 1, 2].includes(d.sp)) continue;
      if (!onPlateau(d.x, d.z, 0.3)) continue;
      meadow.plant(d.x, d.z, 0, d);
    }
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
    () => { flies.halve(); rose.halveDrops(); },
    () => 'dpr',
  ];

  // kompilacja wszystkich shaderów przed pierwszą klatką
  update({ camAng: 0, camR: 4, camY: 1.5, lookY: HEAD_Y, fov: 35, open: 0, inside: 0, grow: 1, flies: 1 }, 0);
  await renderer.compileAsync(scene, camera);

  return {
    update, render, resize, plantAt, plantRandom, tap, blow, restore, ladder,
    plantedData: () => meadow.plantedData(),
    reset: () => meadow.reset(),
    motylNaEkranie: () => animals.firstOnScreen(camera, w, h),
    get planted() { return meadow.planted; },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length }),
    dispose: () => renderer.dispose(),
  };
}
