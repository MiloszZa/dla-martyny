import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPetals, rosePetals, sepals } from './platek.js';

export const HEAD_Y = 1.0;

function leaf(rng, len) {
  const { geometry, setOpen } = createPetals([{
    a: 0, L: len, W: len * 0.5, base: 0, rc: 0, ro: 0, tc: 1.05, to: 1.05,
    cc: len * 0.5, co: len * 0.5, kc: -0.15, ko: -0.15, d: 0, span: 1,
    col: ['#0c2418', '#24583a', '#4f8f4f'].map((h) => new THREE.Color(h)), edge: 0.4, seed: rng(),
  }], 6, 8);
  setOpen(1);
  return geometry;
}

/* Róża-bohaterka: łodyga z liśćmi (jedno rysowanie), działki i płatki (po jednym rysowaniu). */
export function createRose(rng) {
  const group = new THREE.Group();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, 0),
    new THREE.Vector3(0.05, 0.35, 0.02),
    new THREE.Vector3(-0.03, 0.72, -0.01),
    new THREE.Vector3(0, HEAD_Y, 0),
  ]);
  const tube = new THREE.TubeGeometry(curve, 32, 0.02, 7, false);
  const green = new THREE.Color('#244f33');
  const tc = new Float32Array(tube.attributes.position.count * 3);
  for (let i = 0; i < tc.length; i += 3) { tc[i] = green.r; tc[i + 1] = green.g; tc[i + 2] = green.b; }
  tube.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  tube.deleteAttribute('uv');

  const parts = [tube];
  [[0.42, 0.6, 0.34], [0.66, 3.6, 0.28]].forEach(([t, ang, len]) => {
    const g = leaf(rng, len);
    g.deleteAttribute('uv');
    const p = curve.getPoint(t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(ang).setPosition(p.x, p.y, p.z));
    parts.push(g);
  });
  const stemGeo = mergeGeometries(parts.map((g) => (g.index ? g : g)), false);
  const stemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(stemGeo, stemMat));

  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  group.add(head);

  const sep = createPetals(sepals({ scale: 1 }), 4, 6);
  head.add(new THREE.Mesh(sep.geometry, stemMat));

  const pet = createPetals(rosePetals({
    rings: 6,
    scale: 1.05,
    palette: ['#3a0212', '#b80f30', '#ff6f86'],
    seed: rng,
  }), 12, 16);
  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.55,
    sheen: 0.8,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ff7a94'),
    side: THREE.DoubleSide,
    emissive: new THREE.Color('#3a0514'),
    emissiveIntensity: 0.35,
  });
  const petals = new THREE.Mesh(pet.geometry, petalMat);
  head.add(petals);

  // ciepłe światło w środku kwiatu (zapala się, gdy kamera wlatuje do wnętrza)
  const glow = new THREE.PointLight('#ffb37a', 0, 1.6, 2);
  glow.position.set(0, 0.22, 0);
  head.add(glow);

  function update(open, inside, time, sway) {
    pet.setOpen(open);
    sep.setOpen(open);
    glow.intensity = inside * 2.2;
    petalMat.emissiveIntensity = 0.35 + inside * 0.5;
    group.rotation.z = Math.sin(time * 0.6) * 0.025 * sway;
    group.rotation.x = Math.sin(time * 0.45 + 1.3) * 0.02 * sway;
    head.rotation.y = time * 0.05 * sway;
  }

  return { group, update };
}
