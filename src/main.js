/* Strona: jedyna pętla animacji. Scroll → sprężyna → tabela cue → scena. */
import { makeSpring } from './spring.js';
import { buildKeys, sampleCues } from './cue.js';
import { makeGovernor } from './governor.js';
import { CUES } from './kadry.js';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = [...document.querySelectorAll('[data-cue]')];
const bySec = Object.fromEntries(sections.map((s) => [s.dataset.cue, s]));
const bar = document.querySelector('.postep');
const canvas = document.getElementById('scena');
const pauseBtn = document.getElementById('pauza');
const plantBtn = document.getElementById('posadz');

const isPhone = () => innerWidth < 768 || (matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth);

let keys = buildKeys(CUES, isPhone());
let cuePos = [];
let secBox = [];
let maxScroll = 1;
let vh = innerHeight;

function measure() {
  vh = innerHeight;
  keys = buildKeys(CUES, isPhone());
  secBox = sections.map((s) => ({ id: s.dataset.cue, el: s, top: s.offsetTop, len: Math.max(1, s.offsetHeight - vh) }));
  const box = Object.fromEntries(secBox.map((b) => [b.id, b]));
  cuePos = CUES.map((c) => box[c.sec].top + c.f * box[c.sec].len);
  // pozycje muszą rosnąć ściśle
  for (let i = 1; i < cuePos.length; i++) if (cuePos[i] <= cuePos[i - 1]) cuePos[i] = cuePos[i - 1] + 1;
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
}

/* Teksty i klasy aktu: zależą od prawdziwej pozycji strony (nie od wygładzonej). */
const SHOW = { noc: [-1, 0.8], rozkwit: [0.12, 0.85], wnetrze: [0.28, 0.9], laka: [0.62, 1.01], final: [-0.4, 2] };
let currentAct = '';
function updateDom(y) {
  let act = secBox[0]?.id;
  for (const b of secBox) {
    const p = (y - b.top) / b.len;
    const [lo, hi] = SHOW[b.id];
    b.el.classList.toggle('widoczny', p >= lo && p <= hi);
    if (y + vh * 0.5 >= b.top) act = b.id;
  }
  if (act !== currentAct) {
    if (currentAct) root.classList.remove(`akt-${currentAct}`);
    root.classList.add(`akt-${act}`);
    currentAct = act;
  }
  bar.style.setProperty('--postep', (y / maxScroll).toFixed(4));
}

measure();
updateDom(scrollY);

let stage = null;
let paused = false;
const spring = makeSpring(scrollY, 1.6);
const state = {};
let dpr = 1;
let dprCap = 1.5;
let last = performance.now();

function setSize() {
  if (!stage) return;
  stage.resize(innerWidth, innerHeight, dpr);
}

const governor = makeGovernor([]);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const y = scrollY;
  updateDom(y);
  if (!stage || document.hidden) return;
  const ys = reduce ? y : spring(y, dt);
  sampleCues(keys, cuePos, ys, state);
  stage.update(state, dt, { sway: reduce || paused ? 0 : 1, timeScale: paused ? 0 : reduce ? 0.15 : 1 });
  stage.render();
  governor.tick(dt);
}
requestAnimationFrame(frame);

let resizeT = 0;
let lastW = innerWidth;
let ratio = scrollY / maxScroll;
addEventListener('scroll', () => { ratio = scrollY / maxScroll; }, { passive: true });
addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    measure();
    // obrót telefonu / zmiana szerokości: zostań w tym samym miejscu filmu.
    // Sama zmiana wysokości (pasek adresu Safari) niczego nie przewija.
    if (innerWidth !== lastW) {
      lastW = innerWidth;
      scrollTo(0, Math.round(ratio * maxScroll));
      spring.snap(scrollY);
    }
    updateDom(scrollY);
    setSize();
  }, 80);
});
document.addEventListener('visibilitychange', () => { last = performance.now(); governor.reset(); });

pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.setAttribute('aria-pressed', String(paused));
  pauseBtn.textContent = paused ? 'Wznów ruch' : 'Wstrzymaj ruch';
});

plantBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  stage?.plantRandom();
});

document.addEventListener('pointerdown', (e) => {
  if (!stage || currentAct !== 'final' || e.target.closest('button, a')) return;
  stage.plantAt((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});

function webgl2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

async function boot() {
  if (!webgl2()) { root.classList.add('bez-3d'); return; }
  try {
    const phone = isPhone();
    const weak = (navigator.hardwareConcurrency || 8) <= 4;
    const tier = phone || weak ? 'phone' : 'desktop';
    dprCap = tier === 'desktop' ? 1.5 : 1.25;
    dpr = Math.min(devicePixelRatio || 1, dprCap);
    const { createStage } = await import('./scena/stage.js');
    const s = await createStage(canvas, { tier });
    const lowerDpr = () => { dpr = Math.max(0.75, dpr - 0.25); setSize(); };
    governor.ladder = s.ladder.map((fn) => () => { if (fn() === 'dpr') lowerDpr(); });
    stage = s;
    setSize();
    spring.snap(scrollY);
    sampleCues(keys, cuePos, scrollY, state);
    stage.update(state, 0);
    stage.render();
    requestAnimationFrame(() => root.classList.add('scena-gotowa'));
    window.__stage = s;
    window.__state = state;
  } catch (err) {
    console.warn('Scena 3D niedostępna:', err);
    root.classList.add('bez-3d');
  }
}

const start = () => ('requestIdleCallback' in window ? requestIdleCallback(boot, { timeout: 600 }) : setTimeout(boot, 50));
if (document.readyState === 'complete') start();
else addEventListener('load', start, { once: true });
