import * as THREE from 'three';

export const MOON_DIR = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();

/* Niebo: gradient, księżyc z poświatą w jednym shaderze + gwiazdy jako punkty. */
export function createSky(rng, starCount) {
  const group = new THREE.Group();

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#05040f') },
      uMid: { value: new THREE.Color('#1a1040') },
      uHorizon: { value: new THREE.Color('#3a1740') },
      uMoon: { value: MOON_DIR },
      uWarm: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uMid, uHorizon, uMoon;
      uniform float uWarm;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.28, h));
        col = mix(col, uTop, smoothstep(0.25, 0.9, h));
        col = mix(col, uHorizon, smoothstep(0.03, -0.02, h));
        col += vec3(0.35, 0.08, 0.12) * uWarm * smoothstep(0.4, -0.1, h);
        float m = max(dot(d, uMoon), 0.0);
        col += vec3(0.55, 0.6, 0.8) * (pow(m, 900.0) * 0.12 + pow(m, 60.0) * 0.18 + pow(m, 8.0) * 0.05) * smoothstep(0.0, 0.3, h);
        float disc = smoothstep(0.99935, 0.99955, m);
        col = mix(col, vec3(1.0, 0.97, 0.9), disc);
        gl_FragColor = vec4(col, 1.0);
        // bez mapowania tonów: mgła w three.js też go pomija, więc horyzont ma identyczny kolor jak ziemia
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);

  const pos = new Float32Array(starCount * 3);
  const rnd = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const y = 0.08 + rng() * 0.92;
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
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aRnd;
      uniform float uTime, uPx;
      varying float vA;
      void main() {
        vA = (0.35 + 0.65 * aRnd) * (0.65 + 0.35 * sin(uTime * (0.8 + aRnd * 2.0) + aRnd * 40.0));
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

  function update(time, warm, px) {
    starMat.uniforms.uTime.value = time;
    starMat.uniforms.uPx.value = px;
    skyMat.uniforms.uWarm.value = warm;
  }
  return { group, update };
}
