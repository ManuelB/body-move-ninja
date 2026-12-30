import type { Rng } from './catalog';

export type PhaseId = 'power' | 'slow' | 'frenzy' | 'shuriken' | 'blackout' | 'dragon' | 'boss';
export type Mode = 'arcade' | 'survival';

export interface PhaseSpec {
  title: string;
  hint: string;
  duration: number;
  color: string;
}

export const PHASES: Record<PhaseId, PhaseSpec> = {
  power: { title: 'Power Phase', hint: 'Triple points', duration: 9, color: '#ffc233' },
  slow: { title: 'Slow Phase', hint: 'Time bends for you', duration: 7, color: '#7fe3ff' },
  frenzy: { title: 'Fruit Frenzy', hint: 'Cut everything, no bombs', duration: 8, color: '#ff7a4d' },
  shuriken: { title: 'Shuriken Storm', hint: 'Lean away or parry', duration: 10, color: '#d8dde8' },
  blackout: { title: 'Blackout', hint: 'Trust your ears, double points', duration: 11, color: '#a58bff' },
  dragon: { title: 'Dragon Blade', hint: 'Longer sword, wider cuts', duration: 10, color: '#5dff9b' },
  boss: { title: 'Giant Pomegranate', hint: 'Keep slashing until it bursts', duration: 9, color: '#ff4d6d' },
};

export const ARCADE_SECONDS = 120;
const FIRST_PHASE_AT = 12;
const BREAK_SECONDS = 7;
const FINALE_SECONDS = 13;

export interface Modifiers {
  scoreMultiplier: number;
  timeScale: number;
  spawnRate: number;
  bombs: boolean;
  /** 1 is a normal dojo at dusk, 0 is pitch black. */
  light: number;
  bladeScale: number;
}

export type PhaseEvent = { type: 'start' | 'end'; phase: PhaseId };

/**
 * Decides which phases run when. A shuffled bag makes sure every phase shows up
 * before one repeats. Pickups can start a phase on top of the scheduled one.
 */
export class PhaseDirector {
  readonly active = new Map<PhaseId, number>();
  elapsed = 0;
  private bag: PhaseId[] = [];
  private nextAt = FIRST_PHASE_AT;
  private finaleDone = false;
  private events: PhaseEvent[] = [];

  constructor(
    private readonly mode: Mode,
    private readonly rng: Rng,
  ) {}

  /** Remaining seconds in arcade mode, Infinity in survival mode. */
  get timeLeft(): number {
    return this.mode === 'arcade' ? Math.max(0, ARCADE_SECONDS - this.elapsed) : Infinity;
  }

  /** @param dt real seconds; phases are not stretched by slow motion */
  update(dt: number): PhaseEvent[] {
    this.elapsed += dt;
    for (const [phase, left] of this.active) {
      if (left - dt > 0) this.active.set(phase, left - dt);
      else this.stop(phase);
    }

    if (!this.finaleDone && this.timeLeft <= FINALE_SECONDS) {
      this.finaleDone = true;
      this.nextAt = Infinity;
      for (const phase of [...this.active.keys()]) this.stop(phase);
      this.start('boss');
    } else if (this.elapsed >= this.nextAt && this.active.size === 0) {
      const phase = this.draw();
      this.start(phase);
      this.nextAt = this.elapsed + PHASES[phase].duration + BREAK_SECONDS;
    }
    return this.events.splice(0);
  }

  start(phase: PhaseId): void {
    const running = this.active.has(phase);
    this.active.set(phase, PHASES[phase].duration);
    if (!running) this.events.push({ type: 'start', phase });
  }

  stop(phase: PhaseId): void {
    if (this.active.delete(phase)) this.events.push({ type: 'end', phase });
  }

  has(phase: PhaseId): boolean {
    return this.active.has(phase);
  }

  get modifiers(): Modifiers {
    const on = (phase: PhaseId) => this.active.has(phase);
    let spawnRate = 1;
    if (on('frenzy')) spawnRate = 3.2;
    else if (on('shuriken')) spawnRate = 0.45;
    else if (on('blackout')) spawnRate = 0.75;
    else if (on('boss')) spawnRate = 0;
    return {
      scoreMultiplier: (on('power') ? 3 : 1) * (on('blackout') ? 2 : 1),
      timeScale: on('slow') ? 0.38 : 1,
      spawnRate,
      bombs: !on('frenzy') && !on('power') && !on('blackout'),
      light: on('blackout') ? 0.04 : 1,
      bladeScale: on('dragon') ? 1.5 : 1,
    };
  }

  private draw(): PhaseId {
    if (this.bag.length === 0) {
      this.bag = ['power', 'slow', 'frenzy', 'shuriken', 'blackout', 'dragon'];
      if (this.mode === 'survival') this.bag.push('boss');
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }
}
