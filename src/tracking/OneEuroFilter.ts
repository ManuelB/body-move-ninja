/**
 * One Euro filter (Casiez et al., CHI 2012): smooths hard while the signal is
 * slow and barely at all while it is fast, so a resting hand does not jitter
 * and a slash does not lag. Also exposes the smoothed velocity.
 */
export class OneEuroFilter {
  value = 0;
  velocity = 0;
  private lastTime: number | null = null;

  constructor(
    private readonly minCutoff = 1.5,
    private readonly beta = 0.6,
    private readonly velocityCutoff = 4,
  ) {}

  /** @param time seconds */
  push(sample: number, time: number): number {
    if (this.lastTime === null || time - this.lastTime > 0.5) {
      this.value = sample;
      this.velocity = 0;
      this.lastTime = time;
      return sample;
    }
    const dt = time - this.lastTime;
    if (dt <= 0) return this.value;
    this.lastTime = time;
    const rawVelocity = (sample - this.value) / dt;
    this.velocity += (rawVelocity - this.velocity) * smoothing(this.velocityCutoff, dt);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.velocity);
    this.value += (sample - this.value) * smoothing(cutoff, dt);
    return this.value;
  }

  reset(): void {
    this.lastTime = null;
    this.velocity = 0;
  }
}

function smoothing(cutoff: number, dt: number): number {
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
}
