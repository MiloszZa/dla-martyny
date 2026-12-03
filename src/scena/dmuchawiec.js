import * as THREE from 'three';
import { heightAt, onPlateau } from './teren.js';

/* Dmuchawiec na łące: kula puchu z nasion. blow() rozwiewa nasiona z wiatrem i zwraca miejsca,
   w których wyrosną nowe kwiaty. Po kilku sekundach puch odrasta. */
export function createDandelion(rng, { x = -1.5, z = 2.9, seeds = 110 } = {}) {
  const group = new THREE.Group();
  const baseY = heightAt(x, z);
  group.position.set(x, baseY, z);
  group.scale.setScalar(1.9);
  const H = 0.62;

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.009, H, 5, 1, true).translate(0, H / 2, 0),
    new THREE.MeshLambertMaterial({ color: '#4f7a3c' }),
  );
  group.add(stem);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshLambertMaterial({ color: '#9a8a6a' }));
  core.position.y = H;
  group.add(core);

  // nasiona: równomiernie na kuli (spirala Fibonacciego)
  const home = new Float32Array(seeds * 3);
  const vel = [];
  const pos = new Float32Array(seeds * 3);
  const life = new Float32Array(seeds); // 0 = na główce, >0 = w locie (czas startu + 1)
  const rnd = new Float32Array(seeds);
  for (let i = 0; i < seeds; i++) {
    const y = 1 - (i + 0.5) / seeds * 1.6;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996;
    home.set([Math.cos(a) * r * 0.075, H + y * 0.075, Math.sin(a) * r * 0.075], i * 3);
    rnd[i] = rng();
    vel.push(new THREE.Vector3());
  }
  pos.set(home);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const alpha = new Float32Array(seeds).fill(1);
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uPx: { value: 1 }, uShow: { value: 0 }, uDay: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aRnd, aAlpha;
      uniform float uPx, uShow;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.04 + aRnd * 0.02) * uPx / -mv.z;
        vA = aAlpha * uShow;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      uniform float uDay;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        // puszek: miękki środek i promieniste włoski
        float ang = atan(c.y, c.x);
        float rays = pow(abs(cos(ang * 6.0)), 18.0) * smoothstep(0.5, 0.05, d);
        float a = smoothstep(0.22, 0.0, d) * 0.8 + rays * 0.7;
        if (a * vA < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.55, 0.55, 0.7), vec3(1.0, 0.98, 0.94), uDay), a * vA);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  let blownAt = -99;
  const wind = new THREE.Vector3();

  /* dir: kierunek „od kamery” w płaszczyźnie ziemi — nasiona lecą w głąb kadru */
  function blow(time, dir) {
    if (time - blownAt < 4) return [];
    blownAt = time;
    wind.copy(dir).setY(0).normalize();
    for (let i = 0; i < seeds; i++) {
      life[i] = time + 1 + rnd[i] * 0.5;
      vel[i].set(
        wind.x * (0.5 + rnd[i] * 0.9) + (rng() - 0.5) * 0.5,
        0.25 + rng() * 0.45,
        wind.z * (0.5 + rnd[i] * 0.9) + (rng() - 0.5) * 0.5,
      );
    }
    // miejsca dla nowych kwiatów: tam, gdzie opadną pierwsze nasiona
    const spots = [];
    for (let k = 0; k < 14 && spots.length < 5; k++) {
      const dist = 1.2 + rng() * 3.5;
      const side = (rng() - 0.5) * 2.4;
      const px = x + wind.x * dist - wind.z * side;
      const pz = z + wind.z * dist + wind.x * side;
      if (onPlateau(px, pz, 0.4) && Math.hypot(px, pz) > 0.7) spots.push({ x: px, z: pz, delay: 1.2 + spots.length * 0.45 });
    }
    return spots;
  }

  function update(time, show, px, day) {
    mat.uniforms.uShow.value = show;
    mat.uniforms.uPx.value = px;
    mat.uniforms.uDay.value = day;
    group.visible = show > 0.01;
    if (!group.visible) return;
    const since = time - blownAt;
    for (let i = 0; i < seeds; i++) {
      const o = i * 3;
      if (life[i] > 0) {
        const t = time - (life[i] - 1);
        if (t < 0) continue;
        const v = vel[i];
        // wiatr słabnie, nasiono opada powoli i kołysze się
        pos[o] = home[o] + v.x * t * 0.8 + Math.sin(t * 2.2 + rnd[i] * 9) * 0.12 * t;
        pos[o + 1] = home[o + 1] + v.y * t * 0.75 - 0.02 * t * t + Math.sin(t * 3 + rnd[i] * 5) * 0.05;
        pos[o + 2] = home[o + 2] + v.z * t * 0.8 + Math.cos(t * 1.7 + rnd[i] * 7) * 0.12 * t;
        alpha[i] = Math.max(0, 1 - t / 7);
        if (t > 7) life[i] = 0;
      } else if (since < 10) {
        // puch odrasta po rozwianiu
        const g = THREE.MathUtils.smoothstep(since, 7.5, 10);
        pos[o] = home[o] * g; pos[o + 1] = H + (home[o + 1] - H) * g; pos[o + 2] = home[o + 2] * g;
        alpha[i] = g;
      } else {
        pos[o] = home[o]; pos[o + 1] = home[o + 1]; pos[o + 2] = home[o + 2];
        alpha[i] = 1;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    group.rotation.z = Math.sin(time * 0.9) * 0.04;
  }

  return { group, blow, update };
}
