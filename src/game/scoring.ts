export const COMBO_WINDOW_S = 0.45;
export const COMBO_MIN = 3;
export const ARROW_MULTIPLIER = 3;
export const CRITICAL_MULTIPLIER = 2;

export interface SliceInput {
  base: number;
  /** From the active phases. */
  multiplier: number;
  critical: boolean;
  /** Cut along the arrow of an arrow fruit. */
  arrow: boolean;
  /** Real time in seconds. */
  time: number;
}

export interface Combo {
  count: number;
  points: number;
}

export interface Stats {
  score: number;
  sliced: number;
  missed: number;
  bestCombo: number;
  criticals: number;
  dodged: number;
  bombs: number;
}

export class ScoreKeeper {
  readonly stats: Stats = { score: 0, sliced: 0, missed: 0, bestCombo: 0, criticals: 0, dodged: 0, bombs: 0 };
  private chain = 0;
  private chainMultiplier = 1;
  private lastSlice = -Infinity;

  slice(input: SliceInput): number {
    const points = Math.round(
      input.base *
        input.multiplier *
        (input.critical ? CRITICAL_MULTIPLIER : 1) *
        (input.arrow ? ARROW_MULTIPLIER : 1),
    );
    this.stats.sliced++;
    if (input.critical) this.stats.criticals++;
    this.stats.score += points;
    this.chain++;
    this.chainMultiplier = Math.max(this.chainMultiplier, input.multiplier);
    this.lastSlice = input.time;
    return points;
  }

  /** Points for anything that is not a sliced fruit. The score never drops below 0. */
  add(points: number): void {
    this.stats.score = Math.max(0, this.stats.score + points);
  }

  /** Returns a finished combo once no further fruit was hit within the window. */
  update(time: number): Combo | null {
    if (this.chain === 0 || time - this.lastSlice < COMBO_WINDOW_S) return null;
    const count = this.chain;
    const multiplier = this.chainMultiplier;
    this.breakCombo();
    if (count < COMBO_MIN) return null;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, count);
    const points = count * 10 * multiplier;
    this.stats.score += points;
    return { count, points };
  }

  breakCombo(): void {
    this.chain = 0;
    this.chainMultiplier = 1;
  }

  get accuracy(): number {
    const total = this.stats.sliced + this.stats.missed;
    return total === 0 ? 0 : this.stats.sliced / total;
  }
}

const RANKS: [number, string][] = [
  [4500, 'Grandmaster'],
  [3000, 'Shadow Master'],
  [1800, 'Ninja'],
  [900, 'Apprentice'],
  [0, 'Kitchen Helper'],
];

export function rank(score: number): string {
  return RANKS.find(([min]) => score >= min)![1];
}
