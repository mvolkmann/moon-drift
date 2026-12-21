/**
 * Seeded pseudo-random number generation for the puzzle generator.
 *
 * mulberry32: a small, fast, well-distributed 32-bit PRNG. The generator's
 * reproducibility contract rests on it — identical seeds always produce
 * identical streams, so a committed seed always regenerates its puzzle set.
 *
 * Pure functions only — no DOM, no side effects.
 */

/** A random number generator producing floats in [0, 1). */
export type Rng = () => number;

/**
 * Create a mulberry32 generator seeded with `seed` (any number; the low 32
 * bits are used). Deterministic: the same seed always yields the same stream.
 */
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

/** Uniform integer in `[0, maxExclusive)`. */
export function nextInt(rng: Rng, maxExclusive: number): number {
  return Math.floor(rng() * maxExclusive);
}

/**
 * Fisher–Yates shuffle, in place, using `rng`. Returns the same array so it
 * can be chained; deterministic for a given seed and input.
 */
export function shuffle<T>(rng: Rng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * FNV-1a 32-bit hash — derives a numeric seed from a string (e.g. a puzzle
 * name or art seed), so seeds can be curated readably instead of memorised.
 */
export function seedFromString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
