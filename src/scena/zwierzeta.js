import * as THREE from 'three';
import { SUN_XZ, EDGE } from './teren.js';

/* Skrzydło motyla rysowane w kodzie: dwa płaty, żyłki, ciemny brzeg; kolor nadaje instancja. */
function wingTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  const lobe = (cx, cy, rx, ry, rot) => {
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.restore();
  };
  // skrzydło: oś ciała przy lewej krawędzi (x=0)
  g.fillStyle = '#ffffff';
  lobe(58, 44, 56, 38, -0.5); g.fill();
  lobe(46, 92, 40, 30, 0.5); g.fill();
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(20,10,10,0.85)';
  g.lineWidth = 7;
  lobe(58, 44, 56, 38, -0.5); g.stroke();
  lobe(46, 92, 40, 30, 0.5); g.stroke();
  g.lineWidth = 1.6;
  for (let k = 0; k < 7; k++) {
    g.beginPath(); g.moveTo(2, 64); g.lineTo(120 * Math.cos(-1.1 + k * 0.36), 64 + 120 * Math.sin(-1.1 + k * 0.36)); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.9)';
  [[92, 30], [100, 48], [84, 18]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flapMaterial(base, uniforms, speed, amp) {
  base.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = vec3(position);
        float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        float a = (0.25 + sin(uTime * ${speed.toFixed(1)} + ph) * ${amp.toFixed(2)}) * sign(position.x);
        float r = abs(position.x);
        transformed.x = sign(position.x) * r * cos(a);
        transformed.y = position.y + r * sin(abs(a));
      `);
  };
  return base;
}

/* Motyle nad polaną i ptaki szybujące nad doliną. Ruch po krzywych, trzepot w shaderze. */
export function createAnimals(rng, { butterflies = 12, birds = 9 } = {}) {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };

  // motyl: dwa skrzydła (lewe x<0, prawe x>0) w płaszczyźnie XZ
  const wing = new THREE.PlaneGeometry(1, 1, 2, 1);
  wing.rotateX(-Math.PI / 2);
  const L = wing.clone().translate(-0.5, 0, 0);
  const R = wing.clone().scale(-1, 1, 1).translate(0.5, 0, 0);
  const wings = new THREE.BufferGeometry();
  const merge = (a, b) => {
    const pa = a.attributes.position.array, pb = b.attributes.position.array;
    const ua = a.attributes.uv.array, ub = b.attributes.uv.array;
    const pos = new Float32Array(pa.length + pb.length); pos.set(pa); pos.set(pb, pa.length);
    const uv = new Float32Array(ua.length + ub.length); uv.set(ua); uv.set(ub, ua.length);
    const ia = a.index.array, ib = b.index.array, off = pa.length / 3;
    const idx = [...ia, ...Array.from(ib, (i) => i + off)];
    wings.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    wings.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    wings.setIndex(idx);
    wings.computeVertexNormals();
  };
  merge(L, R);
  // tekstura: u=0 przy ciele dla obu skrzydeł
  const uvA = wings.attributes.uv;
  const posA = wings.attributes.position;
  for (let i = 0; i < uvA.count; i++) uvA.setX(i, Math.abs(posA.getX(i)));

  const bMat = flapMaterial(new THREE.MeshLambertMaterial({ map: wingTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), uniforms, 22, 0.75);
  const bMesh = new THREE.InstancedMesh(wings, bMat, butterflies);
  const palette = ['#ff8a1e', '#f2c230', '#7fb6ff', '#ffffff', '#ff6fa8', '#b58cff'];
  const flies = [];
  for (let i = 0; i < butterflies; i++) {
    bMesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    flies.push({ r: 1.2 + rng() * 3.6, a: rng() * 6.28, sp: 0.25 + rng() * 0.3, h: 0.5 + rng() * 0.8, ph: rng() * 6.28, s: 0.08 + rng() * 0.04, flee: -99, pos: new THREE.Vector3(), vis: 0, dir: new THREE.Vector3() });
  }
  bMesh.frustumCulled = false;
  group.add(bMesh);

  // ptak: sylwetka „V” (dwa skrzydła) szybująca nad doliną
  const bird = new THREE.BufferGeometry();
  bird.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, 0.15, -1, 0, -0.1, 0, 0, -0.15,
    0, 0, 0.15, 0, 0, -0.15, 1, 0, -0.1,
  ]), 3));
  bird.computeVertexNormals();
  const birdMat = flapMaterial(new THREE.MeshBasicMaterial({ color: '#2a1d24', side: THREE.DoubleSide }), uniforms, 5, 0.6);
  const birdMesh = new THREE.InstancedMesh(bird, birdMat, birds);
  birdMesh.frustumCulled = false;
  group.add(birdMesh);
  const flock = Array.from({ length: birds }, (_, i) => ({ dx: (rng() - 0.5) * 6, dy: (rng() - 0.5) * 2, dz: (rng() - 0.5) * 4, s: 0.35 + rng() * 0.2, ph: i }));

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const perp = new THREE.Vector2(-SUN_XZ.y, SUN_XZ.x);

  function update(time, show, sunAmt) {
    uniforms.uTime.value = time;
    flies.forEach((f, i) => {
      if (show < 0.01) { bMesh.setMatrixAt(i, zero); return; }
      const a = f.a + time * f.sp;
      const r = f.r + Math.sin(time * 0.7 + f.ph) * 0.6;
      p.set(Math.cos(a) * r, f.h + Math.sin(time * 1.9 + f.ph) * 0.18, Math.sin(a) * r);
      e.set(Math.sin(time * 2 + f.ph) * 0.2, -a, 0.15);
      // spłoszony motyl odlatuje w górę i znika, po chwili wraca na swoją trasę
      const ft = time - f.flee;
      let back = 1;
      if (ft >= 0 && ft < 6) {
        const out = Math.min(ft, 2.5);
        p.addScaledVector(f.dir, out * out * 1.6);
        p.y += out * 1.4;
        e.y += ft * 3;
        back = ft < 2.5 ? 1 - ft / 2.5 : Math.min(1, (ft - 4.5) / 1.5);
        back = Math.max(0, back);
      }
      q.setFromEuler(e);
      f.pos.copy(p);
      f.vis = show * back;
      const s = f.s * show * back;
      bMesh.setMatrixAt(i, m4.compose(p, q, sc.set(s, s, s)));
    });
    bMesh.instanceMatrix.needsUpdate = true;

    // klucz ptaków przelatuje nad doliną, w pętli co ~40 s
    const cyc = ((time * 0.025) % 1) * 2 - 1; // -1..1
    flock.forEach((b, i) => {
      if (sunAmt < 0.05) { birdMesh.setMatrixAt(i, zero); return; }
      const along = EDGE + 14 + b.dz;
      const side = cyc * 40 + b.dx;
      p.set(SUN_XZ.x * along + perp.x * side, 7 + b.dy + Math.sin(time * 0.5 + b.ph) * 0.4, SUN_XZ.y * along + perp.y * side);
      q.setFromAxisAngle(sc.set(0, 1, 0), Math.atan2(perp.x, perp.y));
      const s = b.s * Math.min(1, sunAmt * 2);
      birdMesh.setMatrixAt(i, m4.compose(p, q, sc.set(s, s, s)));
    });
    birdMesh.instanceMatrix.needsUpdate = true;
  }

  /* Najbliższy motyl pod palcem (w promieniu „radius” pikseli) albo -1. */
  const v = new THREE.Vector3();
  function pick(px, py, camera, w, h, radius) {
    let best = -1, bd = radius;
    flies.forEach((f, i) => {
      if (f.vis < 0.5) return;
      v.copy(f.pos).project(camera);
      if (v.z > 1) return;
      const d = Math.hypot((v.x * 0.5 + 0.5) * w - px, (-v.y * 0.5 + 0.5) * h - py);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  function scare(i, time, camera) {
    const f = flies[i];
    f.flee = time;
    f.dir.copy(f.pos).sub(camera.position).setY(0).normalize();
  }

  /* Do testów: pozycja na ekranie pierwszego widocznego motyla. */
  function firstOnScreen(camera, w, h) {
    for (const f of flies) {
      if (f.vis < 0.9) continue;
      v.copy(f.pos).project(camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      if (v.z < 1 && x > 60 && x < w - 60 && y > 120 && y < h - 160) return { x, y };
    }
    return null;
  }

  return { group, update, pick, scare, firstOnScreen };
}
