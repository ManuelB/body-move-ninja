import { Vector3 } from 'three';
import type { Rng } from './catalog';

export const GRAVITY = 6;

/**
 * Where an object enters from. "far" comes through the torii gate straight at
 * the player, "behind" starts at the player's back and is heard before it is seen.
 */
export type Origin = 'below' | 'left' | 'right' | 'far' | 'behind';

export interface Throw {
  origin: Origin;
  position: Vector3;
  velocity: Vector3;
  /** Point in front of the player that the object passes through. */
  target: Vector3;
  /** Seconds until it gets there. */
  timeToTarget: number;
}

const between = (rng: Rng, min: number, max: number) => min + (max - min) * rng();

export function pickOrigin(rng: Rng, elapsed: number): Origin {
  const roll = rng();
  if (roll < 0.38) return 'below';
  if (roll < 0.56) return 'left';
  if (roll < 0.74) return 'right';
  // Attacks from behind are mean, so beginners get them from the front.
  if (roll < 0.9 || elapsed < 20) return 'far';
  return 'behind';
}

export function planThrow(origin: Origin, rng: Rng, target = pickTarget(rng)): Throw {
  const position = new Vector3();
  let time: number;
  switch (origin) {
    case 'below':
      position.set(target.x + between(rng, -1.6, 1.6), -3, target.z);
      time = between(rng, 0.95, 1.2);
      break;
    case 'left':
    case 'right':
      position.set((origin === 'left' ? -1 : 1) * 9, between(rng, -0.5, 2.5), target.z + between(rng, -1.5, 0.5));
      time = between(rng, 1.2, 1.6);
      break;
    case 'far':
      position.set(between(rng, -1.6, 1.6), between(rng, 0.5, 2.5), -24);
      time = between(rng, 1.7, 2.2);
      break;
    case 'behind':
      position.set(Math.sign(target.x || 1) * between(rng, 2.5, 4), 3.4, 11);
      time = between(rng, 1.5, 1.8);
      break;
  }
  return { origin, position, velocity: launchVelocity(position, target, time), target, timeToTarget: time };
}

export function pickTarget(rng: Rng): Vector3 {
  return new Vector3(between(rng, -2.8, 2.8), between(rng, 0.8, 2.9), between(rng, -0.8, 0.4));
}

/** Velocity that takes a body from `from` to `to` in `time` seconds under GRAVITY. */
export function launchVelocity(from: Vector3, to: Vector3, time: number): Vector3 {
  const v = to.clone().sub(from).divideScalar(time);
  v.y += (GRAVITY * time) / 2;
  return v;
}
