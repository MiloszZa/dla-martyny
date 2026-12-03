/* Regulator jakości: mierzy klatki co sekundę przez całą wizytę.
   Dwa słabe pomiary z rzędu → kolejny szczebel drabiny (od najtańszej straty). */
export function makeGovernor(ladder, { threshold = 45, strikes = 2 } = {}) {
  return {
    ladder,
    step: 0,
    time: 0,
    frames: 0,
    bad: 0,
    fps: 60,
    tick(dt) {
      this.time += dt;
      this.frames += 1;
      if (this.time < 1 - 1e-6) return;
      this.fps = this.frames / this.time;
      this.time = 0;
      this.frames = 0;
      this.bad = this.fps < threshold ? this.bad + 1 : Math.max(0, this.bad - 1);
      if (this.bad >= strikes && this.step < this.ladder.length) {
        this.ladder[this.step++]();
        this.bad = 0;
      }
    },
    reset() { this.time = 0; this.frames = 0; },
  };
}
