/* Sprężyna krytycznie tłumiona liczona stałym krokiem 240 Hz:
   ruch jest identyczny przy 30, 60 i 144 kl./s, a skok kółka myszy staje się jednym płynnym ruchem. */
export function makeSpring(start, hz = 2.2) {
  const w = 2 * Math.PI * hz;
  const h = 1 / 240;
  let x = start;
  let v = 0;
  let bank = 0;
  const fn = (target, dt) => {
    bank += Math.min(dt, 0.1);
    for (; bank >= h; bank -= h) {
      v += (-2 * w * v - w * w * (x - target)) * h;
      x += v * h;
    }
    return x;
  };
  fn.snap = (value) => { x = value; v = 0; bank = 0; };
  return fn;
}
