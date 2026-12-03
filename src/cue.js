/* Tabela cue: stan sceny jako czysta funkcja pozycji scrolla.
   Każda klatka dziedziczy poprzednią; telefon ma własne nadpisania. */

export function buildKeys(cues, isPhone) {
  let acc = {};
  return cues.map((c) => (acc = { ...acc, ...c.s, ...(isPhone && c.phone ? c.phone : null) }));
}

/* Nachylenia Fritsch–Carlson (PCHIP): krzywa nie wychodzi poza wartości sąsiednich klatek. */
function slopes(xs, ys) {
  const n = xs.length;
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1);
  const m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      const h0 = xs[i] - xs[i - 1];
      const h1 = xs[i + 1] - xs[i];
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return m;
}

const cache = new WeakMap();

function prepared(keys, xs) {
  let c = cache.get(keys);
  if (c && c.xs === xs) return c;
  const props = Object.keys(keys[keys.length - 1]).filter((p) => typeof keys[keys.length - 1][p] === 'number');
  const tangents = {};
  for (const p of props) tangents[p] = slopes(xs, keys.map((k) => k[p] ?? 0));
  c = { xs, props, tangents };
  cache.set(keys, c);
  return c;
}

export function sampleCues(keys, xs, y, out = {}) {
  const { props, tangents } = prepared(keys, xs);
  const n = xs.length;
  let i = 0;
  if (y <= xs[0]) i = -1;
  else if (y >= xs[n - 1]) i = n - 1;
  else while (i < n - 2 && y > xs[i + 1]) i++;
  for (const p of props) {
    if (i < 0) { out[p] = keys[0][p] ?? 0; continue; }
    if (i >= n - 1) { out[p] = keys[n - 1][p]; continue; }
    const h = xs[i + 1] - xs[i] || 1;
    const t = (y - xs[i]) / h;
    const y0 = keys[i][p] ?? 0;
    const y1 = keys[i + 1][p];
    const m = tangents[p];
    const t2 = t * t;
    const t3 = t2 * t;
    out[p] = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
  }
  return out;
}
