/**
 * The puzzle journey — a fixed, ordered progression from least to most
 * difficult.
 *
 * The journey is `PUZZLE_TIERS.length * JOURNEY_SLOTS_PER_TIER` slots
 * (4 tiers × 5 = 20): the first five slots are beginner, the next five
 * intermediate, then advanced, then expert. Slot `i` maps to a fixed seed
 * derived from its index, so the journey is fully reproducible — the same
 * slot always regenerates the same puzzle.
 *
 * Puzzles are generated **one at a time**, lazily: `generateJourneyPuzzle`
 * produces exactly one puzzle for one slot when it is requested, never a
 * pre-generated batch. Generation is synchronous but fast (the generator's
 * worst tier measures ≈16 ms), so a request feels immediate.
 */

import { PUZZLE_TIERS, type PuzzleTier } from '../engine/types';
import { generatePuzzles, type GeneratedPuzzle } from './generate';
import { seedFromString } from './rng';

/** Puzzles generated per tier before moving on to the next tier. */
export const JOURNEY_SLOTS_PER_TIER = 5;

/** Total journey length: every tier, `JOURNEY_SLOTS_PER_TIER` times. */
export const JOURNEY_SIZE: number =
  PUZZLE_TIERS.length * JOURNEY_SLOTS_PER_TIER;

/** The tier a journey slot belongs to, or undefined outside the journey. */
export function journeyTier(slot: number): PuzzleTier | undefined {
  if (slot < 0 || slot >= JOURNEY_SIZE) {
    return undefined;
  }
  return PUZZLE_TIERS[Math.floor(slot / JOURNEY_SLOTS_PER_TIER)];
}

/**
 * The deterministic seed for a journey slot. Derived from the slot index
 * (FNV-1a over a stable string), so journey puzzles are reproducible
 * without committing 20 puzzle files.
 */
export function journeySeed(slot: number): number {
  return seedFromString('moon-drift-journey:' + slot);
}

/**
 * Generate the puzzle for one journey slot — one puzzle, on demand.
 * Returns undefined for slots outside the journey or when the generator
 * exhausts its candidate budget (astronomically unlikely; the app treats
 * it as "fall through to a random puzzle").
 */
export function generateJourneyPuzzle(
  slot: number,
): GeneratedPuzzle | undefined {
  const tier = journeyTier(slot);
  if (tier === undefined) {
    return undefined;
  }
  const result = generatePuzzles({
    seed: journeySeed(slot),
    tier,
    count: 1,
  });
  const generated = result.puzzles[0];
  if (generated === undefined) {
    return undefined;
  }
  // Restamp with a stable journey id/name — the generator's raw stamp
  // embeds the seed, which is an implementation detail of this module.
  const number = String(slot + 1).padStart(2, '0');
  return {
    ...generated,
    puzzle: {
      ...generated.puzzle,
      id: `journey-${number}`,
      name: `Journey ${number} — ${tier}`,
    },
  };
}
