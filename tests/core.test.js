import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpring } from '../src/spring.js';
import { buildKeys, sampleCues } from '../src/cue.js';
import { makeGovernor } from '../src/governor.js';

const run = (spring, target, fps, seconds) => {
  let x = 0;
  for (let i = 0; i < Math.round(seconds * fps); i++) x = spring(target, 1 / fps);
  return x;
};

test('sprężyna: ten sam ruch przy 30, 60 i 144 kl./s', () => {
  const a = run(makeSpring(0), 100, 30, 1);
  const b = run(makeSpring(0), 100, 60, 1);
  const c = run(makeSpring(0), 100, 144, 1);
  assert.ok(Math.abs(a - b) < 1e-3 && Math.abs(b - c) < 1e-3, `${a} ${b} ${c}`);
  assert.ok(a > 50 && a < 100);
});

test('sprężyna: nie przestrzeliwuje i przeżywa dt = 10 s (karta w tle)', () => {
  const s = makeSpring(0);
  let max = 0;
  for (let i = 0; i < 600; i++) max = Math.max(max, s(100, 1 / 60));
  assert.ok(max <= 100 + 1e-6);
  const s2 = makeSpring(0);
  const x = s2(100, 10);
  assert.ok(Number.isFinite(x) && x >= 0 && x <= 100);
});

const CUES = [
  { id: 'a', s: { camZ: 6, open: 0, fov: 35 }, phone: { camZ: 8 } },
  { id: 'b', s: { camZ: 4, open: 1 } },
  { id: 'c', s: { camZ: 1 } },
];

test('cue: kumulacja i nadpisania telefonu', () => {
  const k = buildKeys(CUES, false);
  assert.deepEqual(k[2], { camZ: 1, open: 1, fov: 35 });
  const p = buildKeys(CUES, true);
  assert.equal(p[0].camZ, 8);
  assert.equal(p[1].camZ, 4);
  assert.equal(p[2].fov, 35);
});

test('cue: interpolacja monotoniczna bez przestrzelenia i clamp poza zakresem', () => {
  const k = buildKeys(CUES, false);
  const pos = [0, 100, 300];
  for (let y = 0; y <= 300; y += 2) {
    const s = sampleCues(k, pos, y);
    assert.ok(s.camZ <= 6 + 1e-9 && s.camZ >= 1 - 1e-9, `y=${y} camZ=${s.camZ}`);
    assert.ok(s.open >= 0 && s.open <= 1);
  }
  assert.equal(sampleCues(k, pos, -50).camZ, 6);
  assert.equal(sampleCues(k, pos, 999).camZ, 1);
  assert.equal(sampleCues(k, pos, 100).camZ, 4);
  // stan to czysta funkcja pozycji
  assert.deepEqual(sampleCues(k, pos, 177), sampleCues(k, pos, 177));
});

test('regulator: szczebel dopiero po dwóch słabych sekundach, po kolei', () => {
  const calls = [];
  const g = makeGovernor([() => calls.push(0), () => calls.push(1)]);
  for (let i = 0; i < 30; i++) g.tick(1 / 30); // 1 s przy 30 kl./s
  assert.deepEqual(calls, []);
  for (let i = 0; i < 30; i++) g.tick(1 / 30);
  assert.deepEqual(calls, [0]);
  for (let i = 0; i < 120; i++) g.tick(1 / 60); // dobre sekundy
  assert.deepEqual(calls, [0]);
  for (let i = 0; i < 60; i++) g.tick(1 / 30);
  assert.deepEqual(calls, [0, 1]);
  assert.equal(g.step, 2);
});
