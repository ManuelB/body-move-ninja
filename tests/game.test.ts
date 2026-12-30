import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { cutNormal, sweepBlade } from '../src/game/bladeHit';
import { mulberry32, pickFruit } from '../src/game/catalog';
import { ARCADE_SECONDS, PhaseDirector, type PhaseId } from '../src/game/phases';
import { COMBO_WINDOW_S, ScoreKeeper } from '../src/game/scoring';
import { GRAVITY, planThrow, type Origin } from '../src/game/trajectories';

describe('trajectories', () => {
  it.each<Origin>(['below', 'left', 'right', 'far', 'behind'])('%s: passes through its target', (origin) => {
    const rng = mulberry32(7);
    for (let i = 0; i < 50; i++) {
      const t = planThrow(origin, rng);
      const at = t.position
        .clone()
        .addScaledVector(t.velocity, t.timeToTarget)
        .add(new Vector3(0, (-GRAVITY * t.timeToTarget ** 2) / 2, 0));
      expect(at.distanceTo(t.target)).toBeLessThan(1e-6);
    }
  });
});

describe('sweepBlade', () => {
  const eye = new Vector3(0, 1.6, 6.2);
  const at = (x: number) => ({ base: new Vector3(x, 0.4, 3.3), tip: new Vector3(x, 2.8, 3.3) });
  const fruit = new Vector3(0, 1.6, 0);

  it('catches a fruit that the blade jumped over between two frames', () => {
    const hit = sweepBlade(at(-1.5), at(1.5), 1 / 60, eye, fruit, 0.4)!;
    expect(hit).not.toBeNull();
    expect(hit.swing.x).toBeCloseTo(1);
    expect(hit.speed).toBeGreaterThan(100);
  });
  it('ignores a blade that does not cross the fruit on screen', () => {
    expect(sweepBlade(at(1), at(1.5), 1 / 60, eye, fruit, 0.4)).toBeNull();
  });
  it('ignores objects behind the camera', () => {
    expect(sweepBlade(at(-1), at(1), 1 / 60, eye, new Vector3(0, 1.6, 8), 0.4)).toBeNull();
  });
  it('cuts along the swing', () => {
    const n = cutNormal(new Vector2(0, -1), at(0), eye, fruit);
    expect(Math.abs(n.x)).toBeCloseTo(1);
  });
});

describe('ScoreKeeper', () => {
  const plain = { base: 10, multiplier: 1, critical: false, arrow: false };

  it('stacks phase, critical and arrow multipliers', () => {
    expect(new ScoreKeeper().slice({ base: 10, multiplier: 3, critical: true, arrow: true, time: 0 })).toBe(180);
  });
  it('awards a combo only after the window has closed', () => {
    const s = new ScoreKeeper();
    for (const time of [0, 0.1, 0.2]) s.slice({ ...plain, time });
    expect(s.update(0.3)).toBeNull();
    expect(s.update(0.2 + COMBO_WINDOW_S)).toEqual({ count: 3, points: 30 });
    expect(s.update(5)).toBeNull();
    expect(s.stats.score).toBe(60);
  });
  it('does not award two fruits', () => {
    const s = new ScoreKeeper();
    s.slice({ ...plain, time: 0 });
    s.slice({ ...plain, time: 0.1 });
    expect(s.update(1)).toBeNull();
  });
  it('never goes negative', () => {
    const s = new ScoreKeeper();
    s.add(-50);
    expect(s.stats.score).toBe(0);
  });
});

describe('PhaseDirector', () => {
  const play = (seed: number) => {
    const director = new PhaseDirector('arcade', mulberry32(seed));
    const started: PhaseId[] = [];
    while (director.timeLeft > 0) {
      for (const e of director.update(1 / 30)) if (e.type === 'start') started.push(e.phase);
    }
    return started;
  };

  it('shows every phase once per arcade round and ends with the boss', () => {
    for (let seed = 0; seed < 20; seed++) {
      const started = play(seed);
      expect(started.at(-1)).toBe('boss');
      expect(new Set(started).size).toBe(7);
      expect(started).toHaveLength(7);
    }
    expect(ARCADE_SECONDS).toBe(120);
  });
  it('lets a pickup run on top of a scheduled phase', () => {
    const director = new PhaseDirector('survival', mulberry32(1));
    director.start('power');
    director.start('blackout');
    expect(director.modifiers.scoreMultiplier).toBe(6);
    const events = director.update(9.5);
    expect(events).toContainEqual({ type: 'end', phase: 'power' });
    expect(director.has('blackout')).toBe(true);
  });
});

it('pickFruit reaches the whole catalogue', () => {
  const rng = mulberry32(3);
  const seen = new Set(Array.from({ length: 500 }, () => pickFruit(rng).id));
  expect(seen.size).toBe(11);
});
