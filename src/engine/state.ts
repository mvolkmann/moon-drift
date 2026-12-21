/**
 * Packed board-state encoding.
 *
 * A state is a single 32-bit integer: up to `MAX_ROVERS` rover slots, each
 * holding a 5-bit cell index (0-24 for a 5x5 board) or the `ABSENT` sentinel
 * for unused slots. This makes state hashing/comparison cheap (`number`
 * equality) and the solver's visited-set a `Set<number>` of plain integers.
 *
 * Pure functions only — no DOM, no side effects.
 */

import type { Board, Cell } from './types';
import { MAX_ROVERS } from './types';

/** Bits used per rover slot in the packed state. */
export const BITS_PER_SLOT = 5;

/** Sentinel for an unused rover slot; cannot be a valid 5x5 cell index (0-24). */
export const ABSENT = (1 << BITS_PER_SLOT) - 1; // 31

/** Convert a cell to a flat index (`y * width + x`). Throws when out of bounds. */
export function cellIndex(board: Board, cell: Cell): number {
  if (
    cell.x < 0 ||
    cell.x >= board.width ||
    cell.y < 0 ||
    cell.y >= board.height
  ) {
    throw new Error(`cell out of bounds: (${cell.x}, ${cell.y})`);
  }
  return cell.y * board.width + cell.x;
}

/** Convert a flat index back to a cell. Throws when out of bounds. */
export function cellFromIndex(board: Board, index: number): Cell {
  if (index < 0 || index >= board.width * board.height) {
    throw new Error(`index out of bounds: ${index}`);
  }
  return { x: index % board.width, y: Math.floor(index / board.width) };
}

/**
 * Pack a board into a single integer. Rovers occupy slots in `board.rovers`
 * order (ascending id); slots beyond the rover count encode as `ABSENT`.
 */
export function encodeState(board: Board): number {
  if (board.width * board.height > (1 << BITS_PER_SLOT)) {
    throw new Error('board too large for packed state encoding');
  }
  let code = 0;
  for (let slot = 0; slot < MAX_ROVERS; slot++) {
    const rover = board.rovers[slot];
    const value = rover === undefined ? ABSENT : cellIndex(board, rover);
    code |= value << (slot * BITS_PER_SLOT);
  }
  return code;
}

/**
 * Unpack a state code into per-slot cell indices (or `null` for absent
 * slots). Roster information (ids, flagship flag) lives in the puzzle, not
 * in the packed state.
 */
export function decodeState(code: number): Array<number | null> {
  const mask = (1 << BITS_PER_SLOT) - 1;
  const slots: Array<number | null> = [];
  for (let slot = 0; slot < MAX_ROVERS; slot++) {
    const value = (code >>> (slot * BITS_PER_SLOT)) & mask;
    slots.push(value === ABSENT ? null : value);
  }
  return slots;
}
