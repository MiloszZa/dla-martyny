import * as THREE from 'three';
import { createPetals, rosePetals } from './platek.js';
import { MEADOW_R, growAt } from './trawa.js';
import { onPlateau, heightAt } from './teren.js';

const PLANT_MAX = 60;

const SPECIES = [
  { id: 'kosmos', colors: ['#f59bc8', '#fff4f8', '#d9468f', '#c9b6e8', '#ff9fc9'] },
  { id: 'tulipan', colors: ['#f04a7d', '#ffc93c', '#a25be6', '#ff5a3c', '#ff8fb0'] },
  { id: 'rozyczka', colors: ['#e0487a', '#f7b28c', '#ff8fb0', '#c4183f', '#fff0e8'] },
];

const W = ['#8c8c8c', '#e6e6e6', '#ffffff'].map((h) => new THREE.Color(h));

function bloomGeometry(id, rng) {
  let list;
  if (id === 'kosmos') {
    list = Array.from({ length: 8 }, (_, k) => ({
      a: (k / 8) * Math.PI * 2, L: 0.17, W: 0.085, base: 0, rc: 0.02, ro: 0.02,
      tc: 1.3, to: 1.3, cc: 0.2, co: 0.2, kc: 0.05, ko: 0.05, d: 0, span: 1, col: W, edge: 0.5, seed: rng(),
    }));
  } else if (id === 'tulipan') {
    list = Array.from({ length: 6 }, (_, k) => ({
      a: (k / 6) * Math.PI * 2 + (k % 2) * 0.5, L: 0.2, W: 0.13, base: 0, rc: 0.02 + (k % 2) * 0.012, ro: 0.03,
      tc: 0.08, to: 0.08, cc: 0.06, co: 0.06, kc: 0.08, ko: 0.08, d: 0, span: 1, col: W, edge: 0.4, seed: rng(),
    }));
  } else {
    list = rosePetals({ rings: 2, scale: 0.28, palette: ['#5a5a5a', '#d0d0d0', '#ffffff'], seed: rng });
  }
  const p = createPetals(list, 4, 5);
  p.setOpen(id === 'rozyczka' ? 0.8 : 1);
  return p.geometry;
}

/* Łąka: kwiaty jako instancje (łodygi + 3 gatunki + środki kosmosów), wzrost falą od róży, sadzenie. */
export function createMeadow(rng, count) {
  const group = new THREE.Group();
  const cap = count + PLANT_MAX;

  const stemGeo = new THREE.CylinderGeometry(0.007, 0.011, 1, 5, 1, true);
  stemGeo.translate(0, 0.5, 0);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshLambertMaterial({ color: '#2a5a35' }), cap);

  const bloomMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#1a0610', emissiveIntensity: 0.4 });
  const blooms = SPECIES.map((sp) => new THREE.InstancedMesh(bloomGeometry(sp.id, rng), bloomMat, cap));
  const centerGeo = new THREE.SphereGeometry(0.035, 8, 5);
  centerGeo.scale(1, 0.55, 1);
  const centers = new THREE.InstancedMesh(centerGeo, new THREE.MeshStandardMaterial({ color: '#ffc23a', roughness: 0.8, emissive: '#5a3000', emissiveIntensity: 0.5 }), cap);

  [stems, ...blooms, centers].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  });

  const flowers = [];
  const slots = [0, 0, 0];
  const color = new THREE.Color();

  /* data: zapisany wcześniej kwiat (ten sam gatunek, kolor i kształt po powrocie na stronę) */
  function add(x, z, planted, time, data) {
    const sp = data?.sp ?? Math.floor(rng() * 3);
    const f = {
      sp,
      slot: slots[sp]++,
      x, z,
      dist: Math.hypot(x, z),
      y: heightAt(x, z) - 0.02,
      h: data?.h ?? 0.28 + rng() * 0.5,
      size: data?.size ?? 0.75 + rng() * 0.7,
      yaw: data?.yaw ?? rng() * Math.PI * 2,
      tilt: data?.tilt ?? 0.15 + rng() * 0.35,
      ph: rng() * 6.28,
      born: planted ? time : -1,
      c: data?.c ?? SPECIES[sp].colors[Math.floor(rng() * SPECIES[sp].colors.length)],
      planted: !!(planted || data),
    };
    blooms[sp].setColorAt(f.slot, color.set(f.c));
    blooms[sp].instanceColor.needsUpdate = true;
    flowers.push(f);
    return f;
  }

  for (let i = 0; i < count; i++) {
    let x, z, tries = 0;
    do {
      const r = 0.7 + Math.sqrt(rng()) * (MEADOW_R - 1.2);
      const a = rng() * Math.PI * 2;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } while (!onPlateau(x, z, 0.4) && ++tries < 20);
    add(x, z, false, 0);
  }
  const baseCount = flowers.length;
  const baseSlots = [...slots];
  // wolne miejsca w puli: niewidoczne do posadzenia
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < cap; i++) {
    [stems, ...blooms, centers].forEach((m) => m.setMatrixAt(i, zero));
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qt = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const top = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  let planted = 0;

  const easeBack = (t) => { const c = 1.4, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

  function update(time, grow, sway) {
    for (let i = 0; i < flowers.length; i++) {
      const f = flowers[i];
      let g = growAt(f.dist, grow);
      if (f.born >= 0) g *= easeBack(Math.min(1, Math.max(0, (time - f.born) / 1.6)));
      if (g < 0.002) {
        stems.setMatrixAt(i, zero);
        blooms[f.sp].setMatrixAt(f.slot, zero);
        if (f.sp === 0) centers.setMatrixAt(f.slot, zero);
        continue;
      }
      e.set(Math.sin(time * 1.1 + f.ph) * 0.06 * sway, f.yaw, Math.cos(time * 0.9 + f.ph) * 0.06 * sway);
      q.setFromEuler(e);
      pos.set(f.x, f.y, f.z);
      stems.setMatrixAt(i, m4.compose(pos, q, sc.set(1, f.h * g, 1)));
      top.set(0, f.h * g, 0).applyQuaternion(q).add(pos);
      qt.setFromAxisAngle(X, f.tilt);
      qt.premultiply(q);
      const s = f.size * g;
      blooms[f.sp].setMatrixAt(f.slot, m4.compose(top, qt, sc.set(s, s, s)));
      if (f.sp === 0) centers.setMatrixAt(f.slot, m4.compose(top, qt, sc.set(s, s, s)));
    }
    stems.count = flowers.length;
    blooms.forEach((b, k) => { b.count = slots[k]; });
    centers.count = slots[0];
    stems.instanceMatrix.needsUpdate = true;
    blooms.forEach((b) => { b.instanceMatrix.needsUpdate = true; });
    centers.instanceMatrix.needsUpdate = true;
  }

  function plant(x, z, time, data) {
    if (planted >= PLANT_MAX) return false;
    planted++;
    add(x, z, !data, time, data);
    return true;
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  /* Posadzone kwiaty do zapisania w telefonie. */
  function plantedData() {
    return flowers.filter((f) => f.planted).map((f) => ({
      x: r2(f.x), z: r2(f.z), sp: f.sp, c: f.c, h: r2(f.h), size: r2(f.size), yaw: r2(f.yaw), tilt: r2(f.tilt),
    }));
  }

  /* Usuwa wszystko, co posadziła Martyna; zostaje łąka z początku. */
  function reset() {
    for (let i = baseCount; i < flowers.length; i++) {
      const f = flowers[i];
      stems.setMatrixAt(i, zero);
      blooms[f.sp].setMatrixAt(f.slot, zero);
      if (f.sp === 0) centers.setMatrixAt(f.slot, zero);
    }
    flowers.length = baseCount;
    slots.splice(0, 3, ...baseSlots);
    planted = 0;
  }

  return { group, update, plant, plantedData, reset, get planted() { return planted; }, get full() { return planted >= PLANT_MAX; } };
}
