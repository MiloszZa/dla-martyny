import * as THREE from 'three';
import { onPlateau, heightAt } from './teren.js';

export const MEADOW_R = 11;

/* Trawa: tysiące źdźbeł jako instancje; wiatr i wzrost liczone w shaderze. */
export function createGrass(rng, count) {
  const blade = new THREE.PlaneGeometry(0.045, 1, 1, 4);
  blade.translate(0, 0.5, 0);
  const p = blade.attributes.position;
  const col = new Float32Array(p.count * 3);
  const lo = new THREE.Color('#081a10');
  const hi = new THREE.Color('#5a8f45');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (1 - y * 0.92));
    c.copy(lo).lerp(hi, y);
    col.set([c.r, c.g, c.b], i * 3);
  }
  blade.setAttribute('color', new THREE.BufferAttribute(col, 3));

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uniforms = { uTime: { value: 0 }, uGrow: { value: 0 }, uWind: { value: 1 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uGrow, uWind;')
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = vec3(position);
        vec2 ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float dist = length(ip) / ${MEADOW_R.toFixed(1)};
        float g = max(1.0 - smoothstep(0.1, 0.17, dist), smoothstep(dist * 0.85, dist * 0.85 + 0.15, uGrow));
        transformed.y *= g;
        float h = position.y;
        transformed.x += sin(uTime * 1.4 + ip.x * 0.8 + ip.y * 0.6) * 0.09 * h * h * uWind * g;
        transformed.z += cos(uTime * 1.1 + ip.x * 0.5) * 0.05 * h * h * uWind * g;
      `);
  };

  const mesh = new THREE.InstancedMesh(blade, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  // odcienie trawy: świeża zieleń, oliwka, przesuszone końcówki
  const tints = ['#ffffff', '#d8f0a0', '#c8c27a', '#e8ffd0', '#b0c890'].map((h) => new THREE.Color(h));
  for (let i = 0; i < count; i++) {
    let x, z, tries = 0;
    do {
      const r = 0.25 + Math.sqrt(rng()) * MEADOW_R;
      const a = rng() * Math.PI * 2;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } while (!onPlateau(x, z, 0.1) && ++tries < 20);
    v.set(x, heightAt(x, z) - 0.02, z);
    // lekkie przechylenie źdźbła w losową stronę
    q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.35));
    const h = 0.12 + rng() * rng() * 0.38;
    s.set(0.7 + rng() * 0.7, h, 1);
    mesh.setMatrixAt(i, m.compose(v, q, s));
    mesh.setColorAt(i, tints[Math.floor(rng() * tints.length)]);
  }
  mesh.frustumCulled = false;
  return {
    object: mesh,
    update(time, grow, wind) {
      uniforms.uTime.value = time;
      uniforms.uGrow.value = grow;
      uniforms.uWind.value = wind;
    },
    halve() { mesh.count = Math.floor(count / 2); },
  };
}

/* Wzrost łąki w danym miejscu: najpierw blisko róży, falą na zewnątrz. */
export function growAt(dist, grow) {
  const d = dist / MEADOW_R;
  const t = Math.min(1, Math.max(0, (grow - d * 0.85) / 0.15));
  return t * t * (3 - 2 * t);
}
