/* Ogród dla Martyny — kwiaty rysowane i animowane na płótnie (canvas), bez żadnych bibliotek. */
(() => {
  'use strict';

  const canvas = document.getElementById('ogrod');
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SWAY = reduce ? 0 : 1;
  const TAU = Math.PI * 2;

  let W = 0, H = 0, U = 1, DPR = 1;

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeBack = t => { const c = 1.3, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Gatunki: r = promień kwiatu, pals = odmiany barwne [nasada, środek, brzeg płatka] */
  const KINDS = {
    peonia:  { r: 62, top: true,  pals: [['#7d1f4d', '#ea6c9d', '#ffd6e4'], ['#a8456c', '#f8adc4', '#fff1f4'], ['#a33a3a', '#ff8f7e', '#ffe0cf']] },
    roza:    { r: 52, top: true,  pals: [['#4f0819', '#c4183f', '#f4607a'], ['#a85a3c', '#f7b28c', '#ffe9d4'], ['#7a1650', '#e0489a', '#ffb3d9']] },
    dalia:   { r: 60, top: true,  pals: [['#6b1238', '#e53d6f', '#ffb84d'], ['#3b1568', '#9c4fe3', '#f1bbff'], ['#8f3200', '#ff7a2e', '#ffe08a']] },
    kosmos:  { r: 44, top: true,  pals: [['#b23f80', '#f59bc8', '#ffeaf4'], ['#c9b6e8', '#f4eeff', '#ffffff'], ['#8c1f5c', '#d9468f', '#ff9fc9']] },
    mak:     { r: 50, top: true,  pals: [['#7d0f0f', '#ee3b2b', '#ff8d57'], ['#9c2a4a', '#ff6f8d', '#ffc2bd']] },
    lilia:   { r: 60, top: true,  pals: [['#d85f8e', '#ffd9e4', '#ffffff'], ['#e08a1e', '#ffd36b', '#fff6cf'], ['#b23a6e', '#f78fb6', '#ffe3ee']] },
    tulipan: { r: 34, top: false, pals: [['#8a1640', '#f04a7d', '#ffb1c4'], ['#b86a00', '#ffc93c', '#fff1a8'], ['#4a1a7a', '#a25be6', '#e3c2ff'], ['#a8221c', '#ff5a3c', '#ffb07a']] },
    lawenda: { r: 15, top: false, pals: [['#4b2fa8', '#8a6bf0', '#cdbcff'], ['#2f55b8', '#6c9cf5', '#c7ddff']] },
  };
  const LEAF = [['#17402f', '#2f7a4c', '#63b06a'], ['#1b4a3a', '#35805a', '#74bd7c']];
  const STEM = ['#2c5f52', '#39794f', '#4a9659'];

  const flowers = [];
  const petals = [];
  const stars = [];
  const flies = [];
  const blades = [];
  let extras = 0;
  let plantIdx = 0;
  let clock = 0;

  /* ---------- kształty ---------- */

  function petal(len, w, shape) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    if (shape === 'point') {
      ctx.bezierCurveTo(-w, -len * 0.35, -w * 0.55, -len * 0.8, 0, -len);
      ctx.bezierCurveTo(w * 0.55, -len * 0.8, w, -len * 0.35, 0, 0);
    } else if (shape === 'notch') {
      ctx.bezierCurveTo(-w * 0.9, -len * 0.2, -w * 1.3, -len * 1.02, -w * 0.28, -len * 0.98);
      ctx.quadraticCurveTo(0, -len * 0.88, w * 0.28, -len * 0.98);
      ctx.bezierCurveTo(w * 1.3, -len * 1.02, w * 0.9, -len * 0.2, 0, 0);
    } else {
      ctx.bezierCurveTo(-w, -len * 0.25, -w * 1.05, -len * 0.95, 0, -len);
      ctx.bezierCurveTo(w * 1.05, -len * 0.95, w, -len * 0.25, 0, 0);
    }
    ctx.closePath();
  }

  function grad(f, key, len, pal) {
    let g = f.gc[key];
    if (!g) {
      g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, pal[0]);
      g.addColorStop(0.55, pal[1]);
      g.addColorStop(1, pal[2]);
      f.gc[key] = g;
    }
    return g;
  }

  /* Pierścień płatków; p = stopień rozchylenia 0..1 */
  function ring(f, key, n, len, w, shape, p, rot) {
    if (p <= 0.001) return;
    ctx.fillStyle = grad(f, key, len, f.pal);
    const sx = 0.4 + 0.6 * p, sy = 0.2 + 0.8 * p;
    for (let k = 0; k < n; k++) {
      ctx.save();
      ctx.rotate(rot + (k * TAU) / n);
      ctx.scale(sx, sy);
      petal(len, w, shape);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  /* Kolejne warstwy rozchylają się jedna po drugiej, od zewnętrznej */
  const layer = (o, i, n) => easeOut(clamp((o - (i / n) * 0.5) / 0.5));

  function dots(n, r, size, color, rot = 0) {
    ctx.fillStyle = color;
    for (let k = 0; k < n; k++) {
      const a = rot + (k * TAU) / n;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, size, 0, TAU);
      ctx.fill();
    }
  }

  function disc(r, inner, outer) {
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.05, 0, 0, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  }

  const BLOOM = {
    peonia(f, o) {
      const spec = [[9, 1, 0.42], [8, 0.86, 0.4], [7, 0.7, 0.36], [6, 0.52, 0.3], [5, 0.34, 0.22]];
      spec.forEach((s, i) => ring(f, 'p' + i, s[0], s[1], s[2], 'round', layer(o, i, 5), i * 0.55));
      if (o > 0.75) { ctx.globalAlpha *= clamp((o - 0.75) * 4); dots(7, 0.07, 0.032, '#ffd66b'); dots(1, 0, 0.04, '#ffe9a6'); }
    },
    roza(f, o) {
      const spec = [[6, 1, 0.6], [5, 0.82, 0.56], [5, 0.64, 0.47], [4, 0.47, 0.37], [3, 0.31, 0.27], [3, 0.18, 0.17]];
      spec.forEach((s, i) => ring(f, 'r' + i, s[0], s[1], s[2], 'round', layer(o, i, 6), i * 0.9));
      ctx.fillStyle = f.pal[0];
      ctx.beginPath(); ctx.arc(0, 0, 0.045, 0, TAU); ctx.fill();
    },
    dalia(f, o) {
      const spec = [[14, 1, 0.15], [14, 0.86, 0.15], [12, 0.7, 0.14], [10, 0.54, 0.13], [8, 0.38, 0.12], [6, 0.22, 0.1]];
      spec.forEach((s, i) => ring(f, 'd' + i, s[0], s[1], s[2], 'point', layer(o, i, 6), i * (TAU / 28)));
      dots(1, 0, 0.06, f.pal[2]);
    },
    kosmos(f, o) {
      ring(f, 'k0', 8, 1, 0.3, 'notch', easeOut(o), 0);
      const c = clamp(o * 1.5);
      ctx.save(); ctx.scale(c, c);
      disc(0.2, '#ffe07a', '#c9790f');
      dots(9, 0.13, 0.022, '#a85d08', 0.3); dots(5, 0.06, 0.022, '#a85d08');
      ctx.restore();
    },
    mak(f, o) {
      ring(f, 'm0', 4, 1, 0.72, 'notch', layer(o, 0, 2), 0);
      ring(f, 'm1', 4, 0.9, 0.66, 'notch', layer(o, 1, 2), Math.PI / 4);
      const c = clamp(o * 1.4);
      ctx.save(); ctx.scale(c, c);
      dots(18, 0.25, 0.028, '#2a1030');
      disc(0.2, '#4a2350', '#1f0b26');
      disc(0.085, '#a9c46a', '#5f7f2e');
      ctx.restore();
    },
    lilia(f, o) {
      ring(f, 'l0', 3, 1, 0.25, 'point', layer(o, 0, 2), 0);
      ring(f, 'l1', 3, 0.96, 0.31, 'point', layer(o, 1, 2), Math.PI / 3);
      const c = clamp((o - 0.45) * 2.2);
      if (c <= 0) return;
      ctx.globalAlpha *= c;
      ctx.strokeStyle = f.pal[0]; ctx.lineWidth = 0.012; ctx.globalAlpha *= 0.55;
      for (let k = 0; k < 6; k++) {            // nerwy płatków
        const a = (k * TAU) / 6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * 0.8, -Math.cos(a) * 0.8); ctx.stroke();
      }
      ctx.globalAlpha /= 0.55;
      for (let k = 0; k < 6; k++) {            // piegi
        const a = (k * TAU) / 6;
        for (let j = 0; j < 4; j++) {
          const r = 0.18 + j * 0.085, off = (j % 2 ? 0.07 : -0.07);
          ctx.fillStyle = f.pal[0];
          ctx.beginPath(); ctx.arc(Math.sin(a + off) * r, -Math.cos(a + off) * r, 0.016, 0, TAU); ctx.fill();
        }
      }
      ctx.strokeStyle = '#d7e6a0'; ctx.lineWidth = 0.02; ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {            // pręciki
        const a = (k * TAU) / 6 + TAU / 12, x = Math.sin(a) * 0.4 * c, y = -Math.cos(a) * 0.4 * c;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = '#b5521a';
        ctx.beginPath(); ctx.ellipse(0, 0, 0.07, 0.028, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    },
    tulipan(f, o) {
      const p = easeOut(o), spread = 0.1 + 0.3 * p, s = 0.5 + 0.5 * p;
      ctx.scale(s, s);
      const one = (rot, len, w, key) => {
        ctx.save(); ctx.rotate(rot);
        ctx.fillStyle = grad(f, key, len, f.pal);
        petal(len, w, 'point'); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      one(-spread * 1.5, 1.5, 0.36, 't0'); one(spread * 1.5, 1.5, 0.36, 't0');
      one(-spread * 0.75, 1.55, 0.42, 't1'); one(spread * 0.75, 1.55, 0.42, 't1');
      one(0, 1.5, 0.5, 't2');
    },
    lawenda(f, o) {
      const rows = 11, gap = 0.56;
      ctx.strokeStyle = f.stem; ctx.lineWidth = 0.16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -rows * gap * clamp(o * 1.3)); ctx.stroke();
      for (let i = 0; i < rows; i++) {
        const p = easeOut(clamp(o * (rows + 3) - i));
        if (p <= 0) break;
        const s = (1 - i * 0.055) * p, y = -(i + 0.6) * gap;
        const cols = [f.pal[i % 3], f.pal[(i + 1) % 3], f.pal[(i + 2) % 3]];
        [[-0.5, 0.5], [0.5, -0.5], [0, 0]].forEach((d, j) => {
          ctx.save(); ctx.translate(d[0] * s, y + (j < 2 ? 0.12 : 0)); ctx.rotate(d[1]);
          ctx.fillStyle = cols[j];
          ctx.beginPath(); ctx.ellipse(0, 0, 0.3 * s, 0.4 * s, 0, 0, TAU); ctx.fill();
          ctx.restore();
        });
      }
    },
  };

  /* ---------- kwiat: łodyga, liście, kwiatostan ---------- */

  function makeFlower(kind, xf, yf, depth, scale, t0, rnd) {
    const K = KINDS[kind];
    const nLeaves = kind === 'lawenda' ? 4 : 2 + ((rnd() * 2) | 0);
    const leaves = [];
    for (let i = 0; i < nLeaves; i++) {
      leaves.push({
        t: 0.16 + (i / nLeaves) * 0.5 + rnd() * 0.08,
        side: i % 2 ? 1 : -1,
        len: (kind === 'lawenda' ? 30 : kind === 'tulipan' ? 78 : 46) + rnd() * 22,
        ang: (kind === 'tulipan' ? 0.4 : 0.85) + rnd() * 0.3,
      });
    }
    return {
      kind, xf, yf, depth, scale, t0,
      pal: K.pals[(rnd() * K.pals.length) | 0],
      leafPal: LEAF[(rnd() * LEAF.length) | 0],
      stem: STEM[depth],
      phase: rnd() * TAU,
      bend: (rnd() - 0.5) * 2,
      tilt: (rnd() - 0.5) * 0.5,
      face: rnd() * TAU,
      squish: K.top ? 0.8 + rnd() * 0.2 : 1,
      spin: rnd() * TAU,
      stemDur: 1.5 + (1 - yf) * 1.8 + rnd() * 0.4,
      bloomDur: 2.1 + rnd() * 0.7,
      leaves, gc: {}, alpha: 1, extra: false, dieAt: 0,
    };
  }

  function bakeBloom(f, R) {
    const size = Math.ceil(R * 2.3 * DPR);
    const off = document.createElement('canvas');
    off.width = off.height = size;
    const gc = f.gc;
    f.gc = {};
    ctx = off.getContext('2d');
    ctx.translate(size / 2, size / 2);
    ctx.scale(R * DPR, R * DPR);
    ctx.strokeStyle = 'rgba(40,0,30,.2)';
    ctx.lineWidth = 0.014;
    BLOOM[f.kind](f, 1);
    ctx = mainCtx;
    f.gc = gc;
    return off;
  }

  function cubic(p0, p1, p2, p3, t, out) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.x = a * p0.x + b * p1.x + c * p2.x + d * p3.x;
    out.y = a * p0.y + b * p1.y + c * p2.y + d * p3.y;
    const dx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
    const dy = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
    out.a = Math.atan2(dy, dx);
    return out;
  }

  const P0 = {}, P1 = {}, P2 = {}, P3 = {}, pt = {};

  function drawFlower(f, time) {
    const age = time - f.t0;
    if (age <= 0) return;
    const K = KINDS[f.kind];
    const R = K.r * U * f.scale;
    const bx = f.xf * W, ty = f.yf * H, h = H - ty;
    const g = easeInOut(clamp(age / f.stemDur));
    const o = clamp((age - f.stemDur * 0.72) / f.bloomDur);
    const sway = SWAY * (Math.sin(time * 0.7 + f.phase) * 7 + Math.sin(time * 1.7 + f.phase * 2.3) * 2) * U * (0.5 + 0.5 * f.scale) * g;

    P0.x = bx + f.bend * 26 * U; P0.y = H + 8;
    P1.x = P0.x - f.bend * 10 * U; P1.y = H - h * 0.45;
    P2.x = bx - f.bend * h * 0.16 + sway * 0.5; P2.y = ty + h * 0.32;
    P3.x = bx + sway; P3.y = ty;

    ctx.save();
    ctx.globalAlpha = f.alpha;

    // łodyga
    ctx.strokeStyle = f.stem;
    ctx.lineWidth = (2 + 1.8 * f.scale) * U;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const N = 26;
    for (let i = 0; i <= N; i++) {
      cubic(P0, P1, P2, P3, (g * i) / N, pt);
      if (i) ctx.lineTo(pt.x, pt.y); else ctx.moveTo(pt.x, pt.y);
    }
    ctx.stroke();

    // liście
    for (const lf of f.leaves) {
      if (g <= lf.t) continue;
      const lp = easeOut(clamp((g - lf.t) / 0.3));
      cubic(P0, P1, P2, P3, lf.t, pt);
      const L = lf.len * U * f.scale * lp;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.a + Math.PI / 2 + lf.side * (lf.ang + SWAY * Math.sin(time * 0.9 + f.phase + lf.t * 6) * 0.06));
      ctx.scale(L, L);
      ctx.fillStyle = grad(f, 'leaf', 1, f.leafPal);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-0.3, -0.3, -0.2, -0.8, 0, -1);
      ctx.bezierCurveTo(0.26, -0.7, 0.24, -0.2, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,255,220,.22)';
      ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.moveTo(0, -0.05); ctx.quadraticCurveTo(-0.03, -0.5, 0, -0.92); ctx.stroke();
      ctx.restore();
    }

    // kwiat na czubku
    cubic(P0, P1, P2, P3, g, pt);
    ctx.translate(pt.x, pt.y);
    ctx.rotate((pt.a + Math.PI / 2) * 0.8 + f.tilt * g);
    if (K.top) { ctx.rotate(f.face); ctx.scale(1, f.squish); ctx.rotate(-f.face + f.spin); }
    if (K.top && o >= 1) {                       // w pełni rozwinięty kwiat rysujemy z gotowego obrazka — dużo szybciej
      const key = R * DPR;
      if (f.spriteKey !== key) { f.sprite = bakeBloom(f, R); f.spriteKey = key; }
      const half = R * 1.15;
      ctx.drawImage(f.sprite, -half, -half, half * 2, half * 2);
      ctx.restore();
      return;
    }
    const s = R * (0.3 + 0.7 * easeBack(clamp(o * 1.15)));
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(40,0,30,.2)';
    ctx.lineWidth = 0.014;
    if (o < 0.35 && f.kind !== 'lawenda') {     // pąk, zanim się rozchyli
      ctx.save();
      ctx.globalAlpha *= 1 - o / 0.35;
      ctx.fillStyle = f.pal[0];
      ctx.beginPath(); ctx.ellipse(0, K.top ? 0 : -0.5, 0.42, 0.6, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (o > 0) BLOOM[f.kind](f, o, time);
    ctx.restore();
  }

  /* ---------- układ ogrodu ---------- */

  function layout() {
    flowers.length = 0;
    const narrow = W < 600;
    const n = narrow ? 11 : W < 1100 ? 15 : 21;
    const rnd = mulberry32(20261203);
    const bag = ['peonia', 'lawenda', 'roza', 'kosmos', 'dalia', 'tulipan', 'lilia', 'mak', 'tulipan', 'peonia', 'lawenda', 'kosmos', 'roza', 'dalia', 'lilia'];
    const depths = [1, 0, 2, 0, 1, 2, 0, 2, 1, 0, 2];
    // Kwiaty pod napisem zostają niżej, a po bokach rosną wyżej i obejmują tekst jak rama
    const textEdge = clamp(400 / (W / 2));
    const low = H < 520;
    for (let i = 0; i < n; i++) {
      const xf = (i + 0.5) / n + (rnd() - 0.5) * (0.5 / n);
      const edge = Math.abs(xf - 0.5) * 2;
      const depth = depths[i % depths.length];
      const lift = narrow ? 0 : clamp((edge - textEdge) / 0.3);
      const base = narrow ? [0.47, 0.6, 0.73][depth] : low ? [0.62, 0.7, 0.78][depth] : [0.57, 0.65, 0.75][depth];
      const yf = base + rnd() * 0.08 - lift * (low ? 0.42 : 0.3) - (narrow ? edge * edge * 0.05 : 0);
      const kind = bag[(i * 4 + 1) % bag.length];
      const scale = [0.68, 0.85, 1][depth] * (narrow ? 1.12 : 1);
      const t0 = reduce ? 0 : 0.2 + rnd() * 2.4 + (2 - depth) * 0.25;
      flowers.push(makeFlower(kind, xf, yf, depth, scale, t0, rnd));
    }

    stars.length = 0;
    for (let i = 0; i < 70; i++) stars.push({ x: rnd(), y: rnd() * 0.55, r: 0.4 + rnd() * 1.1, ph: rnd() * TAU, sp: 0.5 + rnd() * 1.5 });
    flies.length = 0;
    for (let i = 0; i < (narrow ? 10 : 18); i++) flies.push({ x: rnd(), y: 0.35 + rnd() * 0.6, ph: rnd() * TAU, a: 0.2 + rnd() * 0.4, b: 0.2 + rnd() * 0.5, r: 1.2 + rnd() * 1.4 });
    blades.length = 0;
    for (let i = 0; i < (narrow ? 60 : 130); i++) blades.push({ x: rnd(), h: 14 + rnd() * 34, lean: (rnd() - 0.5) * 16, ph: rnd() * TAU, c: i % 2 });
  }

  const ORDER = ['roza', 'tulipan', 'peonia', 'kosmos', 'dalia', 'mak', 'lilia', 'lawenda'];
  const rndLive = mulberry32((Date.now() & 0xffff) + 7);

  function plant(x, y) {
    const kind = ORDER[plantIdx++ % ORDER.length];
    const f = makeFlower(kind, clamp(x / W, 0.03, 0.97), clamp(y / H, 0.12, 0.86), 2, 0.95 + rndLive() * 0.2, reduce ? 0 : clock, rndLive);
    f.extra = true;
    f.stemDur = 0.9 + (1 - f.yf) * 1.3;
    flowers.push(f);
    extras++;
    if (extras > 14) {                           // najstarszy dosadzony kwiat ustępuje miejsca
      const old = flowers.find(q => q.extra && !q.dieAt);
      if (old) { old.dieAt = reduce ? -1 : clock; extras--; }
    }
    if (reduce) draw(1e6);
  }

  /* ---------- tło, trawa, drobiny ---------- */

  function drawStars(time) {
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.sp * SWAY + s.ph));
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGround(time) {
    const g = ctx.createLinearGradient(0, H - H * 0.13, 0, H);
    g.addColorStop(0, 'rgba(18,10,34,0)');
    g.addColorStop(1, 'rgba(18,10,34,.92)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - H * 0.13, W, H * 0.13);
    ctx.lineCap = 'round';
    for (let c = 0; c < 2; c++) {
      ctx.strokeStyle = c ? '#234a3a' : '#16302f';
      ctx.lineWidth = (c ? 2 : 2.6) * U;
      ctx.beginPath();
      for (const b of blades) {
        if (b.c !== c) continue;
        const x = b.x * W, hh = b.h * U, sw = SWAY * Math.sin(time * 1.1 + b.ph) * 4 * U;
        ctx.moveTo(x, H + 2);
        ctx.quadraticCurveTo(x + b.lean * 0.2, H - hh * 0.6, x + b.lean * U + sw, H - hh);
      }
      ctx.stroke();
    }
  }

  function drawFlies(time) {
    for (const p of flies) {
      const x = p.x * W + Math.sin(time * p.a + p.ph) * 60 * U;
      const y = p.y * H + Math.cos(time * p.b + p.ph * 1.7) * 40 * U;
      const al = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.3 + p.ph * 3), 2);
      ctx.fillStyle = '#ffd27a';
      ctx.globalAlpha = al * 0.16;
      ctx.beginPath(); ctx.arc(x, y, p.r * 5 * U, 0, TAU); ctx.fill();
      ctx.globalAlpha = al;
      ctx.beginPath(); ctx.arc(x, y, p.r * U, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const PETAL_COLS = ['#ffd6e4', '#f8adc4', '#ff9fc9', '#ffe9d4', '#f1bbff'];
  function spawnPetal(anywhere) {
    petals.push({
      x: rndLive() * W * 1.1 - W * 0.05,
      y: anywhere ? rndLive() * H : -20,
      vx: (rndLive() - 0.3) * 18, vy: 22 + rndLive() * 26,
      rot: rndLive() * TAU, vr: (rndLive() - 0.5) * 1.6,
      ph: rndLive() * TAU, size: (7 + rndLive() * 7),
      col: PETAL_COLS[(rndLive() * PETAL_COLS.length) | 0],
    });
  }

  function drawPetals(time, dt) {
    const want = W < 600 ? 12 : 24;
    if (time > 5 && petals.length < want && rndLive() < 0.04) spawnPetal(false);
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.x += (p.vx + Math.sin(time * 0.8 + p.ph) * 22) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > H + 30 || p.x < -60 || p.x > W + 60) { petals.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.sin(time * 1.4 + p.ph));   // obrót płatka w locie
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = p.col;
      petal(p.size * U, p.size * 0.42 * U, 'round');
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- pętla ---------- */

  let last = 0;
  function draw(time, dt = 0) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawStars(time);

    for (let d = 0; d < 3; d++) {
      for (let i = flowers.length - 1; i >= 0; i--) {
        const f = flowers[i];
        if (f.depth !== d) continue;
        if (f.dieAt) {
          f.alpha = reduce ? 0 : 1 - (time - f.dieAt) / 1.2;
          if (f.alpha <= 0) { flowers.splice(i, 1); continue; }
        }
      }
      for (const f of flowers) if (f.depth === d) drawFlower(f, time);
      if (d < 2) {                               // mgiełka: dalsze rzędy toną w półmroku
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = d === 0 ? 'rgba(40,18,68,.3)' : 'rgba(40,18,68,.2)';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    drawGround(time);
    if (!reduce) drawPetals(time, dt);
    drawFlies(time);
  }

  function frame(ms) {
    const time = ms / 1000;
    const dt = Math.min(0.05, time - last);
    last = time;
    clock += dt;                                 // zegar stoi, gdy karta jest w tle
    draw(clock, dt);
    requestAnimationFrame(frame);
  }

  function resize() {
    const first = W === 0;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    U = clamp(Math.min(W, H) / 800, 0.62, 1.5);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    if (first) layout();
    if (reduce) draw(1e6);
  }

  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', e => {
    if (e.button > 0 || (e.target instanceof Element && e.target.closest('button'))) return;
    plant(e.clientX, e.clientY);
  });
  document.getElementById('posadz').addEventListener('click', () => {
    plant(W * (0.08 + rndLive() * 0.84), H * (0.42 + rndLive() * 0.3));
  });

  if (reduce) {
    draw(1e6);
  } else {
    requestAnimationFrame(ms => { last = ms / 1000; requestAnimationFrame(frame); });
  }

  // do sprawdzania działania (liczba kwiatów i czas animacji)
  window.__ogrod = { get kwiaty() { return flowers.length; }, get czas() { return clock; } };
})();
