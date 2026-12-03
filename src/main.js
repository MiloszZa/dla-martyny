/* Strona: jedyna pętla animacji. Scroll → sprężyna → tabela cue → scena. */
import { makeSpring } from './spring.js';
import { buildKeys, sampleCues } from './cue.js';
import { makeGovernor } from './governor.js';
import { CUES } from './kadry.js';
import { WSPOMNIENIA, SEKRET_PROG } from 'virtual:teksty';
import { createSound } from './dzwiek.js';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = [...document.querySelectorAll('[data-cue]')];
const bySec = Object.fromEntries(sections.map((s) => [s.dataset.cue, s]));
const bar = document.querySelector('.postep');
const canvas = document.getElementById('scena');
const pauseBtn = document.getElementById('pauza');
const plantBtn = document.getElementById('posadz');
const soundBtn = document.getElementById('dzwiek');
const bubbles = document.querySelector('.dymki');
const announcer = document.getElementById('ogloszenie');
const secretDlg = document.getElementById('sekret');
const resetBtn = document.getElementById('od-nowa');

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
  sound?.setSun(state.sun ?? 0);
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
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  governor.reset();
  if (document.hidden) sound?.hide(); else sound?.show();
});

pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.setAttribute('aria-pressed', String(paused));
  pauseBtn.textContent = paused ? 'Wznów ruch' : 'Wstrzymaj ruch';
});

/* ---------- zapis ogrodu w telefonie (zostaje na następną wizytę) ---------- */
const STORE = 'ogrod-martyny-v1';
function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; }
}
let saved = load();
function save() {
  if (!stage) return;
  saved = { ...saved, kwiaty: stage.plantedData() };
  try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* tryb prywatny: ogród po prostu nie zostanie */ }
}
function afterPlant() {
  save();
  resetBtn.hidden = !stage.planted;
  sound?.kwiat();
  if (!saved.sekret && stage.planted >= SEKRET_PROG) {
    saved.sekret = true;
    save();
    setTimeout(openSecret, 900);
  }
}

/* ---------- ukryta wiadomość ---------- */
function openSecret() {
  if (secretDlg.open) return;
  secretDlg.showModal();
  sound?.sekret();
}
// Safari nie zna jeszcze closedby="any": zamykanie dotknięciem poza okienkiem
if (!('closedBy' in HTMLDialogElement.prototype)) {
  secretDlg.addEventListener('click', (e) => {
    if (e.target !== secretDlg) return;
    const r = secretDlg.getBoundingClientRect();
    const inside = r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right;
    if (!inside) secretDlg.close();
  });
}

/* ---------- dymki ze wspomnieniami ---------- */
let memoryIx = 0;
function showMemory(x, y) {
  const text = WSPOMNIENIA[memoryIx++ % WSPOMNIENIA.length];
  const b = document.createElement('div');
  b.className = 'dymek';
  b.textContent = text;
  bubbles.append(b);
  // dymek stoi nad miejscem złapania, ale zawsze cały na ekranie (także przy krawędzi telefonu)
  const M = 12;
  const w = b.offsetWidth, h = b.offsetHeight;
  b.style.left = `${Math.min(innerWidth - M - w / 2, Math.max(M + w / 2, x))}px`;
  b.style.top = `${Math.min(innerHeight - M, Math.max(M + h + 24, y - 16))}px`;
  b.addEventListener('animationend', () => b.remove(), { once: true });
  announcer.textContent = text;
}

plantBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (stage?.plantRandom()) afterPlant();
});

/* ---------- dotyk: krótkie dotknięcie = akcja, przytrzymanie w ogrodzie = dmuchawiec.
   Przesunięcie palca to przewijanie, więc wtedy nic się nie dzieje. ---------- */
const HOLD_MS = 450;
let press = null;
function blowNow() {
  if (!stage) return;
  const n = stage.blow();
  sound?.dmuch();
  if (n > 0) setTimeout(afterPlant, 1800);
}
document.addEventListener('pointerdown', (e) => {
  if (!stage || !e.isPrimary || e.target.closest('button, a, dialog')) return;
  const p = { x: e.clientX, y: e.clientY, held: false, timer: 0 };
  if (currentAct === 'final' || currentAct === 'laka') {
    p.timer = setTimeout(() => { p.held = true; blowNow(); }, HOLD_MS);
  }
  press = p;
});
document.addEventListener('pointermove', (e) => {
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) { clearTimeout(press.timer); press = null; }
});
document.addEventListener('pointercancel', () => { if (press) clearTimeout(press.timer); press = null; });
document.addEventListener('pointerup', (e) => {
  const p = press;
  press = null;
  if (!p || !stage) return;
  clearTimeout(p.timer);
  if (p.held) return;
  const what = stage.tap(p.x, p.y, currentAct);
  if (what === 'kwiat') afterPlant();
  else if (what === 'motyl') { showMemory(p.x, p.y); sound?.motyl(); }
  else if (what === 'roza') sound?.roza();
});
document.addEventListener('contextmenu', (e) => { if (currentAct === 'final' || currentAct === 'laka') e.preventDefault(); });

/* ---------- dźwięk: gra od pierwszego dotknięcia strony.
   Przeglądarki (zwłaszcza Safari na iPhonie) nie pozwalają zagrać, zanim osoba czegoś dotknie,
   więc dźwięk startuje przy pierwszym dotknięciu/kliknięciu/klawiszu. Wyciszenie jest zapamiętane. ---------- */
const MUTE = 'ogrod-martyny-cisza';
let sound = null;
let muted = false;
try { muted = localStorage.getItem(MUTE) === '1'; } catch { /* brak zapisu */ }
const hasAudio = !!(window.AudioContext || window.webkitAudioContext);
function showSoundState() {
  const on = !!sound?.on;
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.textContent = on ? 'Wycisz dźwięk' : 'Włącz dźwięk';
}
function ensureSound() {
  if (!sound) { try { sound = createSound(); } catch { soundBtn.hidden = true; return null; } }
  return sound;
}
if (!hasAudio) soundBtn.hidden = true;
showSoundState();
const UNLOCK = ['pointerup', 'touchend', 'click', 'keydown'];
const stopUnlock = () => UNLOCK.forEach((t) => document.removeEventListener(t, unlock, true));
function unlock(e) {
  if (e.target === soundBtn) return; // przycisk obsługuje się sam
  if (muted) { stopUnlock(); return; }
  const s = ensureSound();
  if (!s) { stopUnlock(); return; }
  // przesunięcie palca (przewijanie) Safari nie liczy jako zgody na dźwięk — wtedy próbujemy przy następnym dotknięciu
  if (s.on && s.running) { stopUnlock(); return; }
  (s.on ? s.show() : s.toggle())?.then(() => { if (s.running) stopUnlock(); showSoundState(); }).catch(() => {});
  showSoundState();
}
if (hasAudio) UNLOCK.forEach((t) => document.addEventListener(t, unlock, true));
soundBtn.addEventListener('click', () => {
  stopUnlock();
  const s = ensureSound();
  if (!s) return;
  const p = s.toggle();
  muted = !s.on;
  try { localStorage.setItem(MUTE, muted ? '1' : '0'); } catch { /* brak zapisu */ }
  showSoundState();
  p.then(showSoundState);
});

/* ---------- ogród od nowa: dwa dotknięcia, żeby nie skasować przez przypadek ---------- */
const resetLabel = resetBtn.textContent;
let resetTimer = 0;
resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!stage) return;
  if (!resetBtn.dataset.pyta) {
    resetBtn.dataset.pyta = '1';
    resetBtn.textContent = resetBtn.dataset.pytanie;
    resetTimer = setTimeout(() => { delete resetBtn.dataset.pyta; resetBtn.textContent = resetLabel; }, 6000);
    return;
  }
  clearTimeout(resetTimer);
  delete resetBtn.dataset.pyta;
  resetBtn.textContent = resetLabel;
  stage.reset();
  saved = {};
  try { localStorage.removeItem(STORE); } catch { /* brak zapisu */ }
  resetBtn.hidden = true;
  announcer.textContent = 'Ogród zaczyna się od nowa.';
  sound?.roza();
  plantBtn.focus();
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
    if (Array.isArray(saved.kwiaty)) s.restore(saved.kwiaty);
    resetBtn.hidden = !s.planted;
    setSize();
    spring.snap(scrollY);
    sampleCues(keys, cuePos, scrollY, state);
    stage.update(state, 0);
    stage.render();
    requestAnimationFrame(() => root.classList.add('scena-gotowa'));
    window.__stage = s;
    window.__state = state;
    window.__dymek = showMemory;
  } catch (err) {
    console.warn('Scena 3D niedostępna:', err);
    root.classList.add('bez-3d');
  }
}

const start = () => ('requestIdleCallback' in window ? requestIdleCallback(boot, { timeout: 600 }) : setTimeout(boot, 50));
if (document.readyState === 'complete') start();
else addEventListener('load', start, { once: true });
