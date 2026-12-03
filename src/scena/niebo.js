import * as THREE from 'three';

export const MOON_DIR = new THREE.Vector3(-0.5, 0.66, -0.62).normalize();
const SUN_AZ = new THREE.Vector2(0.37, -0.93).normalize();

const C = (h) => new THREE.Color(h);
const NIGHT = { top: C('#05040f'), mid: C('#1a1040'), hor: C('#3a1740'), mount: C('#0d0818') };
const DAWN = { top: C('#1f2f66'), mid: C('#8a6fa8'), hor: C('#ffb98a'), mount: C('#4a3550') };

/* Niebo: noc → wschód słońca, trzy warstwy gór we mgle, słońce, księżyc i gwiazdy.
   Wszystko w jednym shaderze (jedno rysowanie) + gwiazdy jako punkty. */
export function createSky(rng, starCount) {
  const group = new THREE.Group();
  const sunDir = new THREE.Vector3();

  const uniforms = {
    uTop: { value: NIGHT.top.clone() },
    uMid: { value: NIGHT.mid.clone() },
    uHorizon: { value: NIGHT.hor.clone() },
    uMount: { value: NIGHT.mount.clone() },
    uFog: { value: NIGHT.hor.clone() },
    uMoon: { value: MOON_DIR },
    uSun: { value: sunDir },
    uSunAmt: { value: 0 },
    uWarm: { value: 0 },
    uCam: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uMid, uHorizon, uMount, uFog, uMoon, uSun;
      uniform float uSunAmt, uWarm, uCam;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      // grzbiet gór: szum na okręgu (bez szwu dookoła horyzontu), ostrzejsze szczyty
      float ridge(float az, float freq, float seed) {
        vec2 p = vec2(cos(az), sin(az)) * freq + seed;
        float n = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) {
          float v = 1.0 - abs(noise(p) * 2.0 - 1.0);
          n += v * v * a;
          p *= 2.03; a *= 0.5;
        }
        return n;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        float sunUp = dot(d, uSun);
        vec2 dz = normalize(d.xz + 1e-5);
        vec2 sz = normalize(uSun.xz);

        // gradient nieba, cieplejszy po stronie słońca
        float toward = pow(max(dot(dz, sz), 0.0), 2.0) * uSunAmt;
        vec3 hor = mix(uHorizon, uHorizon * vec3(1.1, 0.85, 0.75) + vec3(0.25, 0.08, 0.0), toward);
        vec3 col = mix(hor, uMid, smoothstep(-0.02, 0.32, h));
        col = mix(col, uTop, smoothstep(0.28, 0.95, h));

        // księżyc (gaśnie o świcie)
        float m = max(dot(d, uMoon), 0.0);
        float night = 1.0 - smoothstep(0.15, 0.55, uSunAmt);
        col += vec3(0.55, 0.6, 0.8) * (pow(m, 900.0) * 0.12 + pow(m, 60.0) * 0.18 + pow(m, 8.0) * 0.05) * smoothstep(0.0, 0.3, h) * night;
        col = mix(col, vec3(1.0, 0.97, 0.9), smoothstep(0.99935, 0.99955, m) * night);

        // słońce: tarcza i poświata
        float s = max(sunUp, 0.0);
        col += vec3(1.0, 0.72, 0.45) * (pow(s, 6.0) * 0.35 + pow(s, 48.0) * 0.6) * uSunAmt;
        col = mix(col, vec3(1.0, 0.95, 0.82), smoothstep(0.9988, 0.9993, sunUp) * uSunAmt);

        // trzy warstwy gór: dalsze jaśniejsze (perspektywa powietrzna), bliższe ciemniejsze;
        // każda obraca się inaczej z kamerą → paralaksa
        float az = atan(d.x, d.z);
        float glowAz = pow(max(dot(dz, sz), 0.0), 6.0) * uSunAmt;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float r = ridge(az - uCam * (0.02 + fi * 0.035), 1.1 + fi * 0.9, 7.3 * fi + 1.7);
          float top = -0.03 + (0.34 - fi * 0.09) * r - fi * 0.02;
          float inside = smoothstep(top + 0.0015, top - 0.0015, h);
          vec3 haze = mix(hor, uFog, 0.5);
          vec3 lc = mix(uMount, haze, 0.42 - fi * 0.17);
          // cieniowanie zboczy: jaśniej tuż pod grzbietem, ciemniej w dół
          lc *= mix(1.0, 0.78, smoothstep(top, top - 0.12, h));
          // granica śniegu na stałej wysokości (jak w prawdziwych górach), z nierównym brzegiem
          float snowLine = 0.215 + sin(az * 71.0) * 0.008 + sin(az * 157.0 + 1.3) * 0.005;
          float snow = (fi < 0.5 ? 1.0 : 0.0) * smoothstep(snowLine - 0.003, snowLine + 0.003, h);
          lc = mix(lc, mix(vec3(0.2, 0.18, 0.3), vec3(1.0, 0.86, 0.75), uSunAmt), snow * 0.8);
          // zbocza od słońca złocą się przy grzbiecie
          lc += vec3(1.0, 0.6, 0.3) * exp(-(top - h) * 60.0) * glowAz * (0.35 - fi * 0.08);
          // mgła w dolinach: podstawa gór przechodzi w kolor mgły
          lc = mix(lc, uFog, smoothstep(0.02, -0.09, h) * 0.75);
          col = mix(col, lc, inside);
        }
        col = mix(col, uFog, smoothstep(-0.06, -0.14, h));
        col += vec3(0.35, 0.08, 0.12) * uWarm * smoothstep(0.4, -0.1, h);

        gl_FragColor = vec4(col, 1.0);
        // bez mapowania tonów: mgła w three.js też go pomija, więc horyzont ma kolor ziemi
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);

  const pos = new Float32Array(starCount * 3);
  const rnd = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const y = 0.12 + rng() * 0.88;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 55, y * 55, Math.sin(a) * r * 55], i * 3);
    rnd[i] = rng();
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uAlpha: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aRnd;
      uniform float uTime, uPx, uAlpha;
      varying float vA;
      void main() {
        vA = uAlpha * (0.35 + 0.65 * aRnd) * (0.65 + 0.35 * sin(uTime * (0.8 + aRnd * 2.0) + aRnd * 40.0));
        gl_PointSize = (1.0 + aRnd * aRnd * 2.2) * uPx;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.9) * vA * smoothstep(0.5, 0.0, d), 1.0);
      }`,
  });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  group.add(stars);

  const fog = new THREE.Color();
  const fogDawn = C('#b59fae');
  /* sun: 0 = noc, 1 = słońce tuż nad górami. Zwraca kierunek słońca i kolor mgły dla reszty sceny. */
  function update(time, warm, px, sun, camAng) {
    const k = THREE.MathUtils.smoothstep(sun, 0, 1);
    uniforms.uTop.value.copy(NIGHT.top).lerp(DAWN.top, k);
    uniforms.uMid.value.copy(NIGHT.mid).lerp(DAWN.mid, k);
    uniforms.uHorizon.value.copy(NIGHT.hor).lerp(DAWN.hor, k);
    uniforms.uMount.value.copy(NIGHT.mount).lerp(DAWN.mount, k);
    fog.copy(NIGHT.hor).lerp(fogDawn, k);
    uniforms.uFog.value.copy(fog);
    const elev = THREE.MathUtils.lerp(-0.12, 0.13, sun);
    sunDir.set(SUN_AZ.x, elev, SUN_AZ.y).normalize();
    uniforms.uSunAmt.value = THREE.MathUtils.smoothstep(sun, 0.05, 0.6);
    uniforms.uWarm.value = warm;
    uniforms.uCam.value = camAng;
    starMat.uniforms.uTime.value = time;
    starMat.uniforms.uPx.value = px;
    starMat.uniforms.uAlpha.value = 1 - THREE.MathUtils.smoothstep(sun, 0.15, 0.55);
    return { sunDir, fog };
  }
  return { group, update };
}
