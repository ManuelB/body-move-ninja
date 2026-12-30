export type FruitId =
  | 'apple' | 'avocado' | 'banana' | 'kiwi' | 'lemon' | 'lime'
  | 'lychee' | 'orange' | 'pear' | 'pomegranate' | 'watermelon';

export interface FruitSpec {
  id: FruitId;
  /** Longest half axis in world units. */
  radius: number;
  /** Small, fast targets are worth more. */
  points: number;
  weight: number;
  juice: number;
  /** Base pitch of the flight sound in Hz: big fruit hums low, small fruit whistles. */
  pitch: number;
}

export const FRUITS: Record<FruitId, FruitSpec> = {
  watermelon: { id: 'watermelon', radius: 0.72, points: 10, weight: 12, juice: 0xff2f45, pitch: 110 },
  pomegranate: { id: 'pomegranate', radius: 0.5, points: 15, weight: 8, juice: 0xd1103a, pitch: 165 },
  avocado: { id: 'avocado', radius: 0.52, points: 15, weight: 8, juice: 0xb7d957, pitch: 175 },
  orange: { id: 'orange', radius: 0.46, points: 10, weight: 12, juice: 0xff9a1f, pitch: 196 },
  apple: { id: 'apple', radius: 0.44, points: 10, weight: 12, juice: 0xf3e7a8, pitch: 220 },
  pear: { id: 'pear', radius: 0.48, points: 10, weight: 9, juice: 0xe9efa2, pitch: 208 },
  banana: { id: 'banana', radius: 0.66, points: 15, weight: 10, juice: 0xffe680, pitch: 247 },
  lemon: { id: 'lemon', radius: 0.4, points: 15, weight: 10, juice: 0xfff04d, pitch: 294 },
  kiwi: { id: 'kiwi', radius: 0.38, points: 20, weight: 9, juice: 0x8edb2f, pitch: 330 },
  lime: { id: 'lime', radius: 0.35, points: 20, weight: 8, juice: 0xa6f03c, pitch: 370 },
  lychee: { id: 'lychee', radius: 0.31, points: 30, weight: 5, juice: 0xffd9df, pitch: 440 },
};

export type Rng = () => number;

export function pickFruit(rng: Rng): FruitSpec {
  const all = Object.values(FRUITS);
  let roll = rng() * all.reduce((sum, f) => sum + f.weight, 0);
  for (const fruit of all) {
    roll -= fruit.weight;
    if (roll < 0) return fruit;
  }
  return all[all.length - 1];
}

/** Small seedable generator, so tests and daily seeds are reproducible. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
