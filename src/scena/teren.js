import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* Skarpa: płaskowyż z różą, skalna krawędź w stronę wschodu słońca, pod nią dolina z lasem i mgłą.
   „W stronę słońca” = kierunek SUN_XZ; odległość krawędzi od róży = EDGE (+ nieregularność). */
export const SUN_XZ = new THREE.Vector2(0.37, -0.93).normalize();
export const EDGE = 5.4;
const DROP = 11;
const NEAR = 20; // pół boku dokładnej siatki wokół róży

const h2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x, y, oct = 4) {
  let n = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { n += noise(x * f, y * f) * a; f *= 2.03; a *= 0.5; }
  return n;
}

const alongOf = (x, z) => x * SUN_XZ.x + z * SUN_XZ.y;
const perpOf = (x, z) => -x * SUN_XZ.y + z * SUN_XZ.x;

/* Gdzie jest krawędź dla danego punktu (zależy od położenia wzdłuż krawędzi). */
export function edgeAt(x, z) {
  return EDGE + (fbm(perpOf(x, z) * 0.35 + 10, 3.1, 3) - 0.5) * 1.6;
}
export function onPlateau(x, z, margin = 0) {
  return alongOf(x, z) < edgeAt(x, z) - margin;
}

export function heightAt(x, z) {
  const along = alongOf(x, z);
  const t = along - edgeAt(x, z);
  // płaskowyż: lekkie falowanie, minimalnie opada ku krawędzi
  let y = (fbm(x * 0.18, z * 0.18) - 0.5) * 0.35 - Math.max(0, along + 2) * 0.015;
  if (t > 0) {
    // urwisko: stromy spadek z poszarpaną skałą
    const drop = 1 - Math.exp(-t * 0.7);
    y -= drop * DROP + (fbm(x * 0.9, z * 0.9, 4) - 0.5) * 1.8 * Math.min(1, t * 0.8);
    // dno doliny: łagodne wzgórza, dalej podnoszące się ku podnóżom gór
    const far = THREE.MathUtils.smoothstep(t, 6, 30);
    y += far * ((fbm(x * 0.03 + 5, z * 0.03, 4) - 0.45) * 9 + Math.max(0, t - 60) * 0.12);
  }
  return y;
}

function colorAt(x, z, c) {
  const t = alongOf(x, z) - edgeAt(x, z);
  const n = fbm(x * 0.6, z * 0.6, 3);
  if (t < 0) {
    c.setRGB(0.14, 0.21, 0.1).lerp(TMP.setRGB(0.23, 0.29, 0.13), n);
    c.lerp(TMP.setRGB(0.17, 0.25, 0.12), fbm(x * 2.1, z * 2.1, 2) * 0.6);
  } else {
    c.setRGB(0.29, 0.25, 0.22).lerp(TMP.setRGB(0.42, 0.36, 0.31), n);
    c.lerp(TMP.setRGB(0.22, 0.2, 0.19), fbm(x * 3, z * 3, 2) * 0.7);
    // dno doliny: łąki i ciemniejsze plamy lasu
    const v = THREE.MathUtils.smoothstep(t, 3, 9);
    const forest = THREE.MathUtils.smoothstep(fbm(x * 0.08, z * 0.08, 3), 0.45, 0.6);
    TMP.setRGB(0.2, 0.27, 0.13).lerp(TMP2.setRGB(0.08, 0.14, 0.09), forest);
    c.lerp(TMP, v);
  }
  return c.convertSRGBToLinear();
}
const TMP = new THREE.Color(), TMP2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

function grid(size, segs, hideInsideNear) {
  const g = new THREE.PlaneGeometry(size, size, segs, segs);
  g.rotateX(-Math.PI / 2);
  const P = g.attributes.position;
  const col = new Float32Array(P.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i);
    let y = heightAt(x, z);
    // rzadka siatka chowa się pod dokładną (granice trafiają w linie siatki, więc bez szczelin)
    if (hideInsideNear && Math.abs(x) < NEAR - 1e-3 && Math.abs(z) < NEAR - 1e-3) y -= 40;
    P.setY(i, y);
    colorAt(x, z, c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/* Las w dolinie (proste stożki świerków) i głazy na krawędzi skarpy. */
function spruceGeometry() {
  // trzy piętra gałęzi, każde ciemniejsze u dołu (cień pod gałęziami) i jaśniejsze na czubku
  const parts = [[0.5, 0.42, 0.18], [0.38, 0.36, 0.44], [0.26, 0.32, 0.68]];
  const pos = [], col = [], idx = [];
  for (const [r, h, y0] of parts) {
    const cone = new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y0 + h / 2, 0);
    const P = cone.attributes.position;
    const base = pos.length / 3;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      const k = THREE.MathUtils.clamp((P.getY(i) - y0) / h, 0, 1);
      const v = 0.45 + k * 0.55;
      col.push(v, v, v);
    }
    for (const i of cone.index.array) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function forest(rng, count, mat) {
  const mesh = new THREE.InstancedMesh(spruceGeometry(), mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const c = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < count && tries < count * 30; tries++) {
    const x = (rng() - 0.5) * 300, z = (rng() - 0.5) * 300;
    const t = alongOf(x, z) - edgeAt(x, z);
    if (t < 10) continue;
    if (fbm(x * 0.08, z * 0.08, 3) < 0.47 + rng() * 0.06) continue;
    const h = 3 + rng() * 4;
    p.set(x, heightAt(x, z) - 0.2, z);
    q.setFromAxisAngle(UP, rng() * 6.28);
    const w = 0.55 + rng() * 0.25;
    s.set(h * w, h, h * w);
    mesh.setMatrixAt(n, m.compose(p, q, s));
    mesh.setColorAt(n, c.setRGB(0.09 + rng() * 0.05, 0.2 + rng() * 0.07, 0.13 + rng() * 0.04, THREE.SRGBColorSpace));
    n++;
  }
  mesh.count = n;
  return mesh;
}

function rocks(rng, count, mat) {
  // gładkie głazy: wspólne wierzchołki → miękkie cieniowanie zamiast ścianek
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv'));
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const k = 0.75 + fbm(P.getX(i) * 2 + 3, P.getZ(i) * 2 + P.getY(i), 2) * 0.5;
    P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * 0.6, P.getZ(i) * k);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(P.count * 3).fill(1), 3));
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const side = (rng() - 0.5) * 34;
    const x0 = -SUN_XZ.y * side, z0 = SUN_XZ.x * side;
    const along = edgeAt(x0, z0) - 0.3 + (rng() - 0.3) * 1.4;
    const x = x0 + SUN_XZ.x * along, z = z0 + SUN_XZ.y * along;
    const r = 0.12 + rng() * rng() * 0.42;
    p.set(x, heightAt(x, z) - r * 0.15, z);
    q.setFromEuler(e.set(rng() * 0.4, rng() * 6.28, rng() * 0.4));
    s.set(r * (0.8 + rng() * 0.6), r, r * (0.8 + rng() * 0.6));
    mesh.setMatrixAt(i, m.compose(p, q, s));
    mesh.setColorAt(i, c.setRGB(0.36, 0.33, 0.3, THREE.SRGBColorSpace).multiplyScalar(0.6 + rng() * 0.5));
  }
  return mesh;
}

export function createTerrain(rng, { near = 100, trees = 500, stones = 40 } = {}) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  group.add(new THREE.Mesh(grid(NEAR * 2, near, false), mat));
  group.add(new THREE.Mesh(grid(320, 64, true), mat));
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  group.add(forest(rng, trees, solid));
  group.add(rocks(rng, stones, solid));
  // noc przygasza ziemię i las, świt przywraca pełne barwy
  group.userData.setDay = (k) => { mat.color.setScalar(0.4 + 0.6 * k); solid.color.setScalar(0.45 + 0.55 * k); };
  return group;
}
