/* Dźwięk z kodu (Web Audio, bez plików): spokojna muzyka z pozytywką, świerszcze nocą, ptaki o świcie
   i krótkie efekty dla interakcji. Startuje dopiero po kliknięciu (wymóg przeglądarek, zwłaszcza iPhone'a). */
export function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const out = ctx.createGain();
  out.gain.value = 0;
  // łagodny kompresor: nic nie przesteruje na głośniku telefonu
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  out.connect(comp).connect(ctx.destination);

  // pogłos „na biedno”: dwa echa z filtrem, wystarczy dla przestrzeni na łące
  const space = ctx.createGain();
  space.gain.value = 0.35;
  const dl = ctx.createDelay(1);
  dl.delayTime.value = 0.37;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2200;
  space.connect(dl).connect(damp).connect(fb).connect(dl);
  damp.connect(out);

  const music = ctx.createGain();
  music.gain.value = 0.55;
  music.connect(out);
  music.connect(space);
  const nature = ctx.createGain();
  nature.connect(out);
  const crickets = ctx.createGain();
  crickets.gain.value = 0;
  crickets.connect(nature);
  const birds = ctx.createGain();
  birds.gain.value = 0;
  birds.connect(nature);
  birds.connect(space);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  // C-dur, ciepłe akordy: Cmaj9 – Am7 – Fmaj7 – G6
  const CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 64]];
  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];

  function padChord(notes, t, dur) {
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 2.5);
    g.gain.setValueAtTime(0.05, t + dur - 2);
    g.gain.linearRampToValueAtTime(0, t + dur + 1.5);
    g.connect(lp).connect(music);
    for (const n of notes) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = det < 0 ? 'sine' : 'triangle';
        o.frequency.value = hz(n);
        o.detune.value = det;
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 1.6);
      }
    }
  }

  function bell(freq, t, vol = 0.09, decay = 1.8, dest = music) {
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o2.type = 'sine';
    o2.frequency.value = freq * 2.01; // delikatny metaliczny alikwot pozytywki
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(dest);
    o.start(t); o2.start(t);
    o.stop(t + decay + 0.1); o2.stop(t + decay + 0.1);
  }

  function chirp(t, pan) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const f0 = 2600 + Math.random() * 1600;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.3 + Math.random() * 0.5), t + 0.05);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.11);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g);
    if (p) { p.pan.value = pan; g.connect(p).connect(birds); } else g.connect(birds);
    o.start(t);
    o.stop(t + 0.14);
  }

  function cricket(t) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 4700;
    bp.Q.value = 12;
    const g = ctx.createGain();
    g.gain.value = 0;
    for (let k = 0; k < 3; k++) {
      const s = t + k * 0.07;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.5, s + 0.01);
      g.gain.linearRampToValueAtTime(0, s + 0.045);
    }
    src.connect(bp).connect(g).connect(crickets);
    src.start(t, Math.random());
    src.stop(t + 0.3);
  }

  // planowanie z wyprzedzeniem: dźwięki nie rwą się nawet przy przycinającej się karcie
  let nextChord = 0, chordIx = 0, nextNote = 0, nextBird = 0, nextCricket = 0;
  let sun = 0;
  const timer = setInterval(() => {
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const ahead = now + 0.6;
    if (nextChord < now) nextChord = now + 0.1;
    while (nextChord < ahead) {
      padChord(CHORDS[chordIx % 4], nextChord, 8);
      chordIx++;
      nextChord += 8;
    }
    if (nextNote < now) nextNote = now + 0.5;
    while (nextNote < ahead) {
      const chord = CHORDS[(chordIx + 3) % 4];
      const pool = PENTA.filter((n) => chord.some((c) => (n - c) % 12 === 0) || Math.random() < 0.35);
      bell(hz(pool[Math.floor(Math.random() * pool.length)]), nextNote, 0.06 + Math.random() * 0.03);
      nextNote += 0.9 + Math.random() * 1.8;
    }
    if (nextBird < now) nextBird = now + 1;
    while (nextBird < ahead) {
      const pan = Math.random() * 1.6 - 0.8;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) chirp(nextBird + k * (0.13 + Math.random() * 0.05), pan);
      nextBird += 1.5 + Math.random() * 3.5;
    }
    if (nextCricket < now) nextCricket = now + 0.3;
    while (nextCricket < ahead) {
      cricket(nextCricket);
      nextCricket += 0.55 + Math.random() * 0.25;
    }
  }, 200);

  const ramp = (param, v, time = 0.8) => {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(v, t + time);
  };

  let on = false;
  return {
    get on() { return on; },
    get running() { return ctx.state === 'running'; },
    async toggle() {
      on = !on;
      if (on) {
        await ctx.resume();
        ramp(out.gain, 0.9, 2);
      } else {
        ramp(out.gain, 0, 0.6);
        // wyciszony = uśpiony: nie liczy dźwięków w tle i nie zużywa baterii
        setTimeout(() => { if (!on) ctx.suspend(); }, 700);
      }
      return on;
    },
    /* Pora dnia z filmu: noc = świerszcze, świt = ptaki. */
    setSun(s) {
      if (Math.abs(s - sun) < 0.02) return;
      sun = s;
      ramp(crickets.gain, 0.06 * Math.max(0, 1 - s * 1.6), 1.2);
      ramp(birds.gain, Math.max(0, (s - 0.35) / 0.65), 1.2);
    },
    hide() { if (on) ctx.suspend(); },
    show() { if (on) return ctx.resume(); },
    // efekty interakcji
    kwiat() { if (!on) return; const t = ctx.currentTime; bell(hz(84), t, 0.1, 1.4); bell(hz(91), t + 0.09, 0.08, 1.6); },
    motyl() { if (!on) return; const t = ctx.currentTime; [88, 91, 96].forEach((n, k) => bell(hz(n), t + k * 0.06, 0.06, 0.9)); },
    roza() { if (!on) return; const t = ctx.currentTime; bell(hz(76), t, 0.08, 2.4); bell(hz(83), t + 0.15, 0.06, 2.4); },
    dmuch() {
      if (!on) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(500, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 0.5);
      bp.frequency.exponentialRampToValueAtTime(900, t + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      src.connect(bp).connect(g).connect(out);
      src.start(t);
      src.stop(t + 1.6);
    },
    sekret() { if (!on) return; const t = ctx.currentTime; [72, 76, 79, 84, 88].forEach((n, k) => bell(hz(n), t + k * 0.12, 0.08, 2.2)); },
    dispose() { clearInterval(timer); ctx.close(); },
  };
}
