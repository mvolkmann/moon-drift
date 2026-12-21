/**
 * rng.ts tests: determinism (the reproducibility contract), bounds,
 * shuffle correctness, and seed derivation.
 */

import { describe, expect, it } from 'vitest';
import { mulberry32, nextInt, seedFromString, shuffle } from './rng';

describe('mulberry32', () => {
  it('produces identical streams for identical seeds', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const streamA = Array.from({ length: 10 }, a);
    const streamB = Array.from({ length: 10 }, b);
    expect(streamA).toEqual(streamB);
  });

  it('produces different streams for different seeds', () => {
    const a = mulberry32(42);
    const b = mulberry32(43);
    const streamA = Array.from({ length: 10 }, a);
    const streamB = Array.from({ length: 10 }, b);
    expect(streamA).not.toEqual(streamB);
  });

  it('stays within [0, 1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('handles negative and fractional seeds without crashing', () => {
    expect(mulberry32(-5)()).toBeGreaterThanOrEqual(0);
    expect(mulberry32(3.7)()).toBeGreaterThanOrEqual(0);
  });
});

describe('nextInt', () => {
  it('stays within [0, maxExclusive)', () => {
    const rng = mulberry32(11);
    for (let i = 0; i < 500; i++) {
      const value = nextInt(rng, 25);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(25);
    }
  });

  it('is deterministic for a seeded generator', () => {
    const draw = (seed: number) => {
      const rng = mulberry32(seed);
      return Array.from({ length: 20 }, () => nextInt(rng, 5));
    };
    expect(draw(3)).toEqual(draw(3));
  });
});

describe('shuffle', () => {
  it('is deterministic for a seeded generator', () => {
    const run = (seed: number) => shuffle(mulberry32(seed), [1, 2, 3, 4, 5, 6]);
    expect(run(9)).toEqual(run(9));
  });

  it('preserves the element multiset', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffle(mulberry32(4), [...items]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  });

  it('handles empty and single-element arrays', () => {
    const rng = mulberry32(1);
    expect(shuffle(rng, [])).toEqual([]);
    expect(shuffle(rng, ['only'])).toEqual(['only']);
  });

  it('returns the same array instance (in place)', () => {
    const items = [1, 2, 3];
    expect(shuffle(mulberry32(2), items)).toBe(items);
  });
});

describe('seedFromString', () => {
  it('is deterministic', () => {
    expect(seedFromString('tycho-04')).toBe(seedFromString('tycho-04'));
  });

  it('maps different strings to different seeds', () => {
    const seeds = new Set([
      seedFromString('alpha'),
      seedFromString('beta'),
      seedFromString('gamma'),
      seedFromString(''),
    ]);
    expect(seeds.size).toBe(4);
  });

  it('returns an unsigned 32-bit integer', () => {
    const seed = seedFromString('moon-drift');
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });

  it('derives usable generator seeds', () => {
    const rng = mulberry32(seedFromString('art-seed'));
    expect(rng()).toBeGreaterThanOrEqual(0);
  });
});
