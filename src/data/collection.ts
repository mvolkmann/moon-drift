/**
 * Puzzle collection: typed loader over the committed JSON puzzle files.
 *
 * Every puzzle is schema-validated at load time, so malformed data fails
 * loudly instead of reaching the engine.
 */

import type { Puzzle } from '../engine/types';
import tycho04 from './puzzles/tycho-04.json';
import lunar23 from './puzzles/lunar-23.json';
import { validatePuzzle } from './schema';

export const RAW_PUZZLES: readonly unknown[] = Object.freeze([tycho04, lunar23]);

/** Validate and return every puzzle in the collection. Throws on invalid data. */
export function loadCollection(): Puzzle[] {
  const puzzles: Puzzle[] = [];
  for (const [index, raw] of RAW_PUZZLES.entries()) {
    const result = validatePuzzle(raw);
    if (!result.ok) {
      throw new Error(
        `puzzle at index ${index} failed validation: ${result.errors.join('; ')}`,
      );
    }
    puzzles.push(result.value);
  }
  return puzzles;
}

/** Look up a single puzzle by id (validated). Returns undefined when absent. */
export function loadPuzzle(id: string): Puzzle | undefined {
  for (const raw of RAW_PUZZLES) {
    const result = validatePuzzle(raw);
    if (result.ok && result.value.id === id) {
      return result.value;
    }
  }
  return undefined;
}

/** Validated puzzle list, evaluated once at module load. */
export const PUZZLES: Puzzle[] = loadCollection();
