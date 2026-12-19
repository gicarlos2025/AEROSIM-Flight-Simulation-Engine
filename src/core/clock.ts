import { FIXED_DT } from './contracts';

/** Bounded accumulator. Overload drops wall time, never enlarges physics dt. */
export class FixedClock {
  private accumulator = 0;
  advance(elapsed: number, paused: boolean, step: () => void): number {
    if (paused) { this.accumulator = 0; return 0; }
    if (!Number.isFinite(elapsed) || elapsed < 0) return this.accumulator / FIXED_DT;
    this.accumulator += Math.min(elapsed, 24 * FIXED_DT);
    let count = 0;
    while (this.accumulator >= FIXED_DT && count++ < 24) {
      step(); this.accumulator -= FIXED_DT;
    }
    return this.accumulator / FIXED_DT;
  }
  reset(): void { this.accumulator = 0; }
}
