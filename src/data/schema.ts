/**
 * Puzzle definition schema and validation.
 *
 * Every puzzle JSON file must pass `validatePuzzle` before the engine will
 * consume it; the collection tests run this over all committed puzzles so
 * malformed data fails `pnpm test`.
 */

import type { Puzzle, PuzzleTier } from '../engine/types';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ENTRY_PORT,
  MAX_ROVERS,
  PUZZLE_TIERS,
} from '../engine/types';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntIn(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

/** Validate an unknown value as a puzzle, collecting every error found. */
export function validatePuzzle(input: unknown): ValidationResult<Puzzle> {
  const errors: string[] = [];

  if (!isPlainObject(input)) {
    return { ok: false, errors: ['puzzle must be an object'] };
  }

  const { id, name, tier, grid, rovers } = input;

  if (typeof id !== 'string' || id.length === 0) {
    errors.push('id must be a non-empty string');
  }
  if (typeof name !== 'string' || name.length === 0) {
    errors.push('name must be a non-empty string');
  }
  if (
    typeof tier !== 'string' ||
    !PUZZLE_TIERS.includes(tier as PuzzleTier)
  ) {
    errors.push(`tier must be one of: ${PUZZLE_TIERS.join(', ')}`);
  }

  const gridObject = isPlainObject(grid) ? grid : undefined;
  if (gridObject === undefined) {
    errors.push('grid must be an object');
  } else if (
    gridObject.width !== BOARD_WIDTH ||
    gridObject.height !== BOARD_HEIGHT
  ) {
    errors.push(`grid must be ${BOARD_WIDTH}x${BOARD_HEIGHT}`);
  }

  // The entry port is fixed at the grid centre; puzzle data no longer
  // carries an exit cell. Flag stale files instead of silently ignoring
  // them.
  if ('exit' in input) {
    errors.push(
      'exit is not part of the puzzle schema — the entry port is fixed at the grid centre',
    );
  }

  if (!Array.isArray(rovers) || rovers.length < 1 || rovers.length > MAX_ROVERS) {
    errors.push(`rovers must be an array of 1..${MAX_ROVERS} rovers`);
  } else {
    const seenIds = new Set<number>();
    const seenCells = new Set<number>();
    let flagships = 0;
    for (const [index, candidate] of rovers.entries()) {
      if (!isPlainObject(candidate)) {
        errors.push(`rovers[${index}] must be an object`);
        continue;
      }
      const { id: roverId, x, y, flagship } = candidate;

      if (
        typeof roverId !== 'number' ||
        !Number.isInteger(roverId) ||
        roverId < 0
      ) {
        errors.push(`rovers[${index}].id must be a non-negative integer`);
      } else if (seenIds.has(roverId)) {
        errors.push(`duplicate rover id ${roverId}`);
      } else {
        seenIds.add(roverId);
      }

      if (!isIntIn(x, 0, BOARD_WIDTH - 1) || !isIntIn(y, 0, BOARD_HEIGHT - 1)) {
        errors.push(
          `rovers[${index}] position must be an integer cell inside the grid`,
        );
        continue;
      }

      if (flagship !== undefined && typeof flagship !== 'boolean') {
        errors.push(`rovers[${index}].flagship must be a boolean`);
      }

      if (flagship === true) {
        flagships += 1;
      }

      // The airlock starts empty: no rover — flagship or support — may
      // begin on the entry port. Rovers may *come to rest* on it mid-game
      // (that is how the game is won); only the start position is banned.
      if (x === ENTRY_PORT.x && y === ENTRY_PORT.y) {
        errors.push(
          `rovers[${index}] cannot start on the entry port (grid centre)`,
        );
      }

      const cellKey = y * BOARD_WIDTH + x;
      if (seenCells.has(cellKey)) {
        errors.push(`rovers[${index}] overlaps another rover`);
      } else {
        seenCells.add(cellKey);
      }
    }

    if (flagships === 0) {
      errors.push('puzzle must have exactly one flagship rover');
    } else if (flagships > 1) {
      errors.push('puzzle must have exactly one flagship rover');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: input as unknown as Puzzle };
}
