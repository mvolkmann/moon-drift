/**
 * Journey tests: slot→tier mapping, deterministic per-slot seeds, and
 * one-at-a-time generation. Generation runs through the real generator
 * (fast: the worst tier measures ≈16 ms per puzzle).
 */

import { describe, expect, it } from 'vitest';
import { PUZZLE_TIERS } from '../engine/types';
import {
  JOURNEY_SIZE,
  JOURNEY_SLOTS_PER_TIER,
  generateJourneyPuzzle,
  journeySeed,
  journeyTier,
} from './journey';

describe('journey', () => {
  it('maps slots to tiers five per tier, easiest tier first', () => {
    expect(JOURNEY_SLOTS_PER_TIER).toBe(5);
    expect(JOURNEY_SIZE).toBe(PUZZLE_TIERS.length * JOURNEY_SLOTS_PER_TIER);
    expect(JOURNEY_SIZE).toBe(20);
    PUZZLE_TIERS.forEach((tier, tierIndex) => {
      for (let offset = 0; offset < JOURNEY_SLOTS_PER_TIER; offset++) {
        const slot = tierIndex * JOURNEY_SLOTS_PER_TIER + offset;
        expect(journeyTier(slot)).toBe(tier);
      }
    });
    expect(journeyTier(-1)).toBeUndefined();
    expect(journeyTier(JOURNEY_SIZE)).toBeUndefined();
  });

  it('derives distinct deterministic seeds per slot', () => {
    const seeds = new Set<number>();
    for (let slot = 0; slot < JOURNEY_SIZE; slot++) {
      const seed = journeySeed(slot);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
      seeds.add(seed);
    }
    // Distinct slots must not collide onto the same puzzle.
    expect(seeds.size).toBe(JOURNEY_SIZE);
    expect(journeySeed(3)).toBe(journeySeed(3));
  });

  it('generates one deterministic beginner puzzle for slot 0', () => {
    const first = generateJourneyPuzzle(0);
    const again = generateJourneyPuzzle(0);
    expect(first).toBeDefined();
    expect(again).toBeDefined();
    expect(first!.puzzle.tier).toBe('beginner');
    // MIN_PAR policy: the generator rejects the one-move end of the
    // beginner band, so beginner puzzles are par 2.
    expect(first!.par).toBe(2);
    expect(first!.puzzle.id).toBe('journey-01');
    expect(first!.puzzle.name).toContain('Journey 01');
    expect(first!.puzzle.rovers).toEqual(again!.puzzle.rovers);
  });

  it('generates an intermediate puzzle for slot 5', () => {
    const sixth = generateJourneyPuzzle(5);
    expect(sixth).toBeDefined();
    expect(sixth!.puzzle.tier).toBe('intermediate');
    // Intermediate band: par 3–4 (DEFAULT_THRESHOLDS).
    expect(sixth!.par).toBeGreaterThanOrEqual(3);
    expect(sixth!.par).toBeLessThanOrEqual(4);
    expect(sixth!.puzzle.id).toBe('journey-06');
  });

  it('returns undefined outside the journey', () => {
    expect(generateJourneyPuzzle(-1)).toBeUndefined();
    expect(generateJourneyPuzzle(JOURNEY_SIZE)).toBeUndefined();
  });
});