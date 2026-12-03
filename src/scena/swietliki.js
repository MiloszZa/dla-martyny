import * as THREE from 'three';

/* Świetliki: punkty z miękką poświatą, ruch liczony w shaderze (zero pracy procesora na klatkę). */
export function createFireflies(rng, count) {
  const pos = new Float32Array(count * 3);
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 0.5 + Math.sqrt(rng()) * 8;
    const a = rng() * Math.PI * 2;
    pos.set([Math.cos(a) * r, 0.15 + rng() * 2.2, Math.sin(a) * r], i * 3);
    rnd[i] = rng();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uDensity: { value: 0.3 }, uScale: { value: 300 } },
    vertexShader: /* glsl */`
      attribute float aRnd;
      uniform float uTime, uDensity, uScale;
      varying float vA;
      void main() {
        float s = aRnd * 6.2831;
        vec3 p = position + vec3(sin(uTime * 0.31 + s * 3.0), sin(uTime * 0.53 + s * 5.0) * 0.45, cos(uTime * 0.27 + s * 7.0)) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float on = step(aRnd, uDensity);
        vA = on * (0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.3 + aRnd) + s * 11.0), 3.0));
        gl_PointSize = on * uScale * (0.035 + aRnd * 0.025) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.35, 0.0, d);
        float halo = smoothstep(1.0, 0.0, d) * 0.35;
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.45) * (core + halo) * vA, 1.0);
      }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return {
    object: points,
    update(time, density, scale) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uDensity.value = density;
      mat.uniforms.uScale.value = scale;
    },
    halve() { g.setDrawRange(0, Math.floor(count / 2)); },
  };
}
