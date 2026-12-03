import * as THREE from 'three';

/* Płatki z kodu: każdy płatek to siatka wygięta funkcją (miseczka, podwinięty brzeg, odchylenie),
   wszystkie płatki kwiatu w jednej geometrii = jedno rysowanie.
   Pola płatka:
     a      kąt wokół osi kwiatu            L, W   długość i szerokość
     base   wysokość nasady                 rc, ro promień okółka: zamknięty / otwarty
     tc, to odchylenie od pionu: zamknięty / otwarty (radiany, + na zewnątrz)
     cc, co promień wygięcia w poprzek: zamknięty / otwarty
     kc, ko podwinięcie czubka: zamknięty / otwarty
     d, span  kiedy płatek się otwiera (ułamek globalnego „open”)
     col    [nasada, środek, brzeg] (THREE.Color), edge = ile brzegu */

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export function createPetals(petals, segU = 10, segV = 14) {
  const nu = segU + 1;
  const nv = segV + 1;
  const per = nu * nv;
  const pos = new Float32Array(petals.length * per * 3);
  const col = new Float32Array(petals.length * per * 3);
  const uvs = new Float32Array(petals.length * per * 2);
  // więcej rzędów przy czubku: gładki, okrągły brzeg zamiast kanciastego
  const vAt = (j) => 1 - Math.pow(1 - j / segV, 1.35);
  const idx = [];
  const c = new THREE.Color();

  petals.forEach((p, k) => {
    const o = k * per;
    for (let j = 0; j < nv; j++) {
      const v = vAt(j);
      for (let i = 0; i < nu; i++) {
        const u = i / segU - 0.5;
        const n = o + j * nu + i;
        uvs[n * 2] = u + 0.5;
        uvs[n * 2 + 1] = v;
        // kolor: ciemna nasada → środek → jasny brzeg (mocniej przy krawędzi bocznej i czubku)
        c.copy(p.col[0]).lerp(p.col[1], smooth(0, 0.55, v));
        const rim = Math.max(smooth(0.62, 1, v), smooth(0.3, 0.5, Math.abs(u)) * smooth(0.2, 0.8, v) * 0.6);
        c.lerp(p.col[2], rim * (p.edge ?? 0.5));
        const jitter = 1 + ((p.seed ?? 0) - 0.5) * 0.12;
        col[n * 3] = c.r * jitter;
        col[n * 3 + 1] = c.g * jitter;
        col[n * 3 + 2] = c.b * jitter;
        if (i < segU && j < segV) {
          idx.push(n, n + 1, n + nu, n + 1, n + nu + 1, n + nu);
        }
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(idx);

  let last = -1;
  function setOpen(open) {
    if (Math.abs(open - last) < 1e-4) return false;
    last = open;
    petals.forEach((p, k) => {
      const o = smooth(p.d ?? 0, (p.d ?? 0) + (p.span ?? 0.55), open);
      const t = mix(p.tc, p.to, o);
      const r = mix(p.rc, p.ro, o);
      const cup = mix(p.cc, p.co, o);
      const curl = mix(p.kc, p.ko, o);
      const bow = mix(p.bc ?? 0, p.bo ?? 0, o);
      const ct = Math.cos(t), st = Math.sin(t);
      const ca = Math.cos(p.a), sa = Math.sin(p.a);
      const base = k * per;
      for (let j = 0; j < nv; j++) {
        const v = vAt(j);
        // obrys płatka róży: wąska nasada, najszerszy w 3/4 długości, szeroki zaokrąglony szczyt
        // (superelipsa, nie szpic)
        const cap = 0.74;
        const half = p.W * 0.5 * (v < cap
          ? 0.22 + 0.78 * Math.sin((Math.PI / 2) * (v / cap))
          : Math.pow(Math.max(0, 1 - ((v - cap) / (1 - cap)) ** 3), 1 / 3) * 0.9 + 0.1 * (1 - v) / (1 - cap));
        for (let i = 0; i < nu; i++) {
          const u = (i / segU - 0.5) * 2; // -1..1
          // płatek owinięty po łuku okręgu o promieniu „cup” (nie przecina się sam ze sobą)
          const phi = Math.min(2.4, (u * half) / cup);
          const x = Math.sin(phi) * cup;
          let y = v * p.L;
          let z = -(1 - Math.cos(phi)) * cup;
          // czubek i boki czubka wywijają się na zewnątrz
          const roll = curl * p.L * (Math.pow(v, 4) * 0.6 + Math.pow(v, 3) * u * u * 0.12);
          // delikatne falowanie brzegu, jak w prawdziwym płatku
          const ruffle = 0.02 * p.L * Math.sin(u * 5 + (p.seed ?? 0) * 40) * Math.pow(v, 3) * (0.4 + o);
          z += roll + ruffle + bow * p.L * Math.sin(Math.PI * v * 0.85);
          y -= roll * 0.35 * v;
          // odchylenie od pionu wokół nasady
          const y2 = y * ct - z * st;
          const z2 = y * st + z * ct + r;
          const n = (base + j * nu + i) * 3;
          pos[n] = x * ca + z2 * sa;
          pos[n + 1] = y2 + p.base;
          pos[n + 2] = -x * sa + z2 * ca;
        }
      }
    });
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return true;
  }

  return { geometry, setOpen };
}

const GOLD = Math.PI * (3 - Math.sqrt(5));

/* Róża: okółki od środka (0) do zewnątrz; otwiera się od zewnątrz. */
export function rosePetals({ rings = 5, scale = 1, palette, seed = Math.random }) {
  const list = [];
  const [deep, mid, edge] = palette.map((h) => new THREE.Color(h));
  const inner = deep.clone().multiplyScalar(0.7);
  let a0 = 0;
  // serce róży: ciasno zwinięte płatki, które nigdy się nie otwierają
  for (let k = 0; k < 4; k++) {
    list.push({
      a: (k / 4) * Math.PI * 2, L: 0.2 * scale, W: 0.17 * scale, base: 0.05 * scale,
      rc: 0.008 * scale, ro: 0.02 * scale, tc: -0.28, to: -0.05, cc: 0.025 * scale, co: 0.04 * scale,
      kc: 0.02, ko: 0.25, bc: 0.12, bo: 0.1, d: 0.75, span: 0.25,
      col: [inner, deep.clone().lerp(mid, 0.4), edge], edge: 0.25, seed: seed(),
    });
  }
  for (let i = 0; i < rings; i++) {
    const f = rings === 1 ? 1 : i / (rings - 1);
    const count = 5 + Math.round(f * 3);
    a0 += GOLD * 2.3;
    for (let k = 0; k < count; k++) {
      const s = seed();
      list.push({
        a: a0 + (k / count) * Math.PI * 2 + (s - 0.5) * 0.25,
        L: (0.36 + f * 0.24) * scale * (0.94 + s * 0.12),
        W: (0.4 + f * 0.32) * scale,
        base: (1 - f) * 0.07 * scale,
        rc: (0.02 + f * 0.035) * scale,
        ro: (0.04 + f * 0.12) * scale,
        tc: -0.34 + f * 0.1,
        to: 0.05 + Math.pow(f, 2.2) * 1.1 + (s - 0.5) * 0.08,
        cc: (0.07 + f * 0.09) * scale,
        co: (0.08 + f * f * 0.45) * scale,
        kc: 0.03 + f * 0.06,
        ko: 0.22 + f * 0.32,
        bc: 0.16 + f * 0.12,
        bo: 0.03,
        d: (1 - f) * 0.42,
        span: 0.58,
        col: [inner.clone().lerp(deep, f), mid.clone().lerp(deep, (1 - f) * 0.35), edge],
        edge: 0.3 + f * 0.55,
        seed: s,
      });
    }
  }
  return list;
}

export function sepals({ scale = 1, color = ['#0f2b1c', '#2c6a3e', '#5a9a52'] }) {
  const col = color.map((h) => new THREE.Color(h));
  const list = [];
  for (let k = 0; k < 5; k++) {
    list.push({
      a: (k / 5) * Math.PI * 2 + 0.3,
      L: 0.36 * scale, W: 0.12 * scale, base: -0.03 * scale,
      rc: 0.03 * scale, ro: 0.05 * scale,
      tc: 0.25, to: 2.1,
      cc: 0.06 * scale, co: 0.12 * scale,
      kc: 0.0, ko: 0.4,
      d: 0.0, span: 0.45,
      col, edge: 0.6, seed: 0.5,
    });
  }
  return list;
}
