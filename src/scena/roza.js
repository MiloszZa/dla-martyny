import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPetals, rosePetals, sepals } from './platek.js';

export const HEAD_Y = 1.0;

/* Tekstura żyłek płatka rysowana w kodzie (Canvas 2D) — zero plików. */
function veinTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    const t = k / 25 - 0.5;
    g.strokeStyle = `rgba(90,0,30,${0.05 + Math.random() * 0.06})`;
    g.lineWidth = 0.8 + Math.random() * 1.4;
    g.beginPath();
    g.moveTo(S / 2 + t * 18, S);
    g.bezierCurveTo(S / 2 + t * 90, S * 0.6, S / 2 + t * 220, S * 0.3, S / 2 + t * 250 + (Math.random() - 0.5) * 20, -5);
    g.stroke();
  }
  // ciemniejsza nasada
  const rg = g.createLinearGradient(0, S, 0, 0);
  rg.addColorStop(0, 'rgba(60,0,20,0.35)');
  rg.addColorStop(0.35, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function leaf(rng, len) {
  const { geometry, setOpen } = createPetals([{
    a: 0, L: len, W: len * 0.5, base: 0, rc: 0, ro: 0, tc: 1.05, to: 1.05,
    cc: len * 0.5, co: len * 0.5, kc: -0.15, ko: -0.15, d: 0, span: 1,
    col: ['#0c2418', '#2a6640', '#5aa05a'].map((h) => new THREE.Color(h)), edge: 0.4, seed: rng(),
  }], 6, 8);
  setOpen(1);
  return geometry;
}

/* Prześwitywanie płatków pod słońce (tani „subsurface”): dodatkowe światło, gdy patrzymy w stronę słońca przez płatek. */
function addTranslucency(mat, u) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunView;\nuniform vec3 uSunCol;\nuniform float uSss;')
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vdir = normalize(-vViewPosition);
        float through = pow(max(dot(vdir, uSunView), 0.0), 3.0);
        float wrap = max(dot(-normal, uSunView), 0.0);
        outgoingLight += diffuseColor.rgb * uSunCol * uSss * (through * 0.55 + wrap * 0.25);
        #include <opaque_fragment>`);
  };
}

/* Róża-bohaterka: łodyga z liśćmi, działki, płatki i krople rosy. */
export function createRose(rng, { drops = 80 } = {}) {
  const group = new THREE.Group();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, 0),
    new THREE.Vector3(0.05, 0.35, 0.02),
    new THREE.Vector3(-0.03, 0.72, -0.01),
    new THREE.Vector3(0, HEAD_Y, 0),
  ]);
  const tube = new THREE.TubeGeometry(curve, 32, 0.02, 8, false);
  const green = new THREE.Color('#2a5a38');
  const tc = new Float32Array(tube.attributes.position.count * 3);
  for (let i = 0; i < tc.length; i += 3) { tc[i] = green.r; tc[i + 1] = green.g; tc[i + 2] = green.b; }
  tube.setAttribute('color', new THREE.BufferAttribute(tc, 3));

  const parts = [tube];
  [[0.42, 0.6, 0.34], [0.66, 3.6, 0.28]].forEach(([t, ang, len]) => {
    const g = leaf(rng, len);
    const p = curve.getPoint(t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(ang).setPosition(p.x, p.y, p.z));
    parts.push(g);
  });
  const stemGeo = mergeGeometries(parts, false);
  const stemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  group.add(new THREE.Mesh(stemGeo, stemMat));

  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  group.add(head);

  const sep = createPetals(sepals({ scale: 1 }), 4, 6);
  head.add(new THREE.Mesh(sep.geometry, stemMat));

  const SU = 14, SV = 18;
  const list = rosePetals({ rings: 6, scale: 1.05, palette: ['#240006', '#8e0820', '#c81a38'], seed: rng });
  const pet = createPetals(list, SU, SV);
  const sss = { uSunView: { value: new THREE.Vector3(0, 0, 1) }, uSunCol: { value: new THREE.Color('#ff9a70') }, uSss: { value: 0 } };
  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: veinTexture(),
    roughness: 0.5,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#d0283f'),
    side: THREE.DoubleSide,
    emissive: new THREE.Color('#3a0514'),
    emissiveIntensity: 0.12,
    envMapIntensity: 0.06,
  });
  addTranslucency(petalMat, sss);
  head.add(new THREE.Mesh(pet.geometry, petalMat));

  // krople rosy: przyklejone do wierzchołków płatków, wędrują z nimi przy rozkwitaniu
  const nu = SU + 1, per = nu * (SV + 1);
  const spots = [];
  for (let i = 0; i < drops; i++) {
    const k = Math.floor(rng() * list.length);
    const iu = 3 + Math.floor(rng() * (SU - 5));
    const jv = 7 + Math.floor(rng() * (SV - 9));
    spots.push({ vi: k * per + jv * nu + iu, r: 0.005 + rng() * rng() * 0.013 });
  }
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.02,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0,
    envMapIntensity: 5,
  });
  const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), dropMat, drops);
  dropMesh.frustumCulled = false;
  head.add(dropMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), nv = new THREE.Vector3(), sc = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  function placeDrops() {
    const P = pet.geometry.attributes.position;
    const N = pet.geometry.attributes.normal;
    spots.forEach((d, i) => {
      pv.fromBufferAttribute(P, d.vi);
      nv.fromBufferAttribute(N, d.vi);
      if (nv.y < 0) nv.negate();
      q.setFromUnitVectors(UP, nv);
      pv.addScaledVector(nv, d.r * 0.55);
      dropMesh.setMatrixAt(i, m4.compose(pv, q, sc.set(d.r, d.r * 0.62, d.r)));
    });
    dropMesh.instanceMatrix.needsUpdate = true;
  }

  // ciepłe światło w środku kwiatu (zapala się, gdy kamera wlatuje do wnętrza)
  const glow = new THREE.PointLight('#ffb37a', 0, 1.6, 2);
  glow.position.set(0, 0.22, 0);
  head.add(glow);

  const tmp = new THREE.Vector3();
  let nudgeAt = -99;
  function update(open, inside, time, sway, sunDir, sunAmt, camera) {
    // dotknięcie pąka: drgnięcie, rozchylenie i błysk, które same zanikają
    const since = time - nudgeAt;
    const n = since < 3 ? Math.sin(Math.min(1, since * 4) * Math.PI / 2) * Math.exp(-since * 1.3) : 0;
    if (pet.setOpen(Math.min(1, open + n * 0.22))) placeDrops();
    sep.setOpen(Math.min(1, open + n * 0.22));
    head.rotation.z = Math.sin(since * 18) * 0.05 * n;
    glow.intensity = inside * 2.2 + n * 1.6;
    petalMat.emissiveIntensity = 0.12 + inside * 0.5;
    sss.uSunView.value.copy(tmp.copy(sunDir).transformDirection(camera.matrixWorldInverse));
    sss.uSss.value = sunAmt;
    group.rotation.z = Math.sin(time * 0.6) * 0.025 * sway;
    group.rotation.x = Math.sin(time * 0.45 + 1.3) * 0.02 * sway;
    head.rotation.y = time * 0.05 * sway;
  }

  return { group, update, nudge: (t) => { nudgeAt = t; }, halveDrops: () => { dropMesh.count = Math.floor(drops / 2); } };
}
