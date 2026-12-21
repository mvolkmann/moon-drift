import { describe, expect, it } from 'vitest';
import {
  ABSENT,
  BITS_PER_SLOT,
  cellFromIndex,
  cellIndex,
  decodeState,
  encodeState,
} from './state';
import { createBoard } from './rules';
import type { Board, Puzzle } from './types';

function makeBoard(
  rovers: Array<{ id: number; x: number; y: number; flagship?: boolean }>,
): Board {
  const puzzle: Puzzle = {
    id: 'test',
    name: 'Test',
    tier: 'beginner',
    grid: { width: 5, height: 5 },
    rovers,
  };
  return createBoard(puzzle);
}

describe('cellIndex / cellFromIndex', () => {
  const board = makeBoard([{ id: 0, x: 0, y: 0, flagship: true }]);

  it('round-trips every cell of a 5x5 board', () => {
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        const index = cellIndex(board, { x, y });
        expect(index).toBe(y * 5 + x);
        expect(cellFromIndex(board, index)).toEqual({ x, y });
      }
    }
  });

  it('throws for out-of-bounds cells', () => {
    expect(() => cellIndex(board, { x: 5, y: 0 })).toThrow();
    expect(() => cellIndex(board, { x: -1, y: 2 })).toThrow();
    expect(() => cellFromIndex(board, 25)).toThrow();
    expect(() => cellFromIndex(board, -1)).toThrow();
  });
});

describe('encodeState / decodeState', () => {
  it('uses 5-bit slots with a sentinel of 31', () => {
    expect(BITS_PER_SLOT).toBe(5);
    expect(ABSENT).toBe(31);
  });

  it('packs rovers into slots in id order with ABSENT sentinels', () => {
    const board = makeBoard([
      { id: 0, x: 0, y: 0, flagship: true }, // cell 0
      { id: 1, x: 4, y: 0 }, // cell 4
      { id: 2, x: 2, y: 2 }, // cell 12
    ]);
    const expected = 0 | (4 << 5) | (12 << 10) | (31 << 15) | (31 << 20) | (31 << 25);
    expect(encodeState(board)).toBe(expected);
  });

  it('round-trips a board through encode/decode', () => {
    const board = makeBoard([
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0 },
      { id: 2, x: 0, y: 3 },
      { id: 3, x: 4, y: 4 },
      { id: 4, x: 2, y: 2 },
    ]);
    const slots = decodeState(encodeState(board));
    expect(slots).toHaveLength(6);
    board.rovers.forEach((rover, slot) => {
      const slotValue = slots[slot];
      expect(slotValue).not.toBeNull();
      expect(cellFromIndex(board, slotValue as number)).toEqual({
        x: rover.x,
        y: rover.y,
      });
    });
    expect(slots[5]).toBeNull();
  });

  it('marks unused slots as absent', () => {
    const board = makeBoard([
      { id: 0, x: 0, y: 0, flagship: true },
      { id: 1, x: 4, y: 4 }, // cell 24
    ]);
    const slots = decodeState(encodeState(board));
    expect(slots[0]).toBe(0);
    expect(slots[1]).toBe(24);
    expect(slots[2]).toBeNull();
    expect(slots[3]).toBeNull();
    expect(slots[4]).toBeNull();
    expect(slots[5]).toBeNull();
  });

  it('assigns distinct codes to distinct boards', () => {
    const a = makeBoard([
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0 },
    ]);
    const b = makeBoard([
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 1 },
    ]);
    expect(encodeState(a)).not.toBe(encodeState(b));
  });

  it('rejects boards too large for the packing', () => {
    const oversized: Board = {
      width: 8,
      height: 8,
      rovers: [{ id: 0, x: 0, y: 0, flagship: true }],
    };
    expect(() => encodeState(oversized)).toThrow();
  });
});
