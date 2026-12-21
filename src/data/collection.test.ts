import { describe, expect, it } from 'vitest';
import { PUZZLES, RAW_PUZZLES, loadPuzzle } from './collection';
import { validatePuzzle } from './schema';
import { createBoard } from '../engine/rules';

describe('puzzle collection', () => {
  it('contains the curated puzzles', () => {
    expect(PUZZLES.length).toBeGreaterThanOrEqual(1);
    expect(PUZZLES.some((puzzle) => puzzle.id === 'tycho-04')).toBe(true);
  });

  it('has every raw puzzle schema-valid', () => {
    for (const raw of RAW_PUZZLES) {
      expect(validatePuzzle(raw).ok).toBe(true);
    }
  });

  it('builds a board for every puzzle', () => {
    for (const puzzle of PUZZLES) {
      const board = createBoard(puzzle);
      expect(board.rovers).toHaveLength(puzzle.rovers.length);
      expect(board.width).toBe(puzzle.grid.width);
      expect(board.height).toBe(puzzle.grid.height);
    }
  });

  it('loads puzzles by id', () => {
    expect(loadPuzzle('tycho-04')?.id).toBe('tycho-04');
    expect(loadPuzzle('nope')).toBeUndefined();
  });
});
