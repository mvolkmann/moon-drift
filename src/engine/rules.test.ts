import { describe, expect, it } from 'vitest';
import {
  allLegalMoves,
  applyMove,
  createBoard,
  isInside,
  isWin,
  legalMovesFor,
  roverAt,
  slidePath,
} from './rules';
import type { Board, MoveResult, MoveSuccess, Puzzle } from './types';
import { ENTRY_PORT } from './types';

function makePuzzle(
  rovers: Array<{ id: number; x: number; y: number; flagship?: boolean }>,
): Puzzle {
  return {
    id: 'test',
    name: 'Test',
    tier: 'beginner',
    grid: { width: 5, height: 5 },
    rovers,
  };
}

function succeed(result: MoveResult): MoveSuccess {
  if (!result.ok) {
    throw new Error(`expected a successful move, got rejection: ${result.reason}`);
  }
  return result;
}

function rover(board: Board, id: number): { id: number; x: number; y: number; flagship: boolean } {
  const found = board.rovers.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`rover ${id} not on board`);
  }
  return found;
}

/**
 * T1: four rovers, the entry port (2,2) empty.
 *   rover 0 (flagship) at (0,0), rover 1 at (4,0),
 *   rover 2 at (2,3), rover 3 at (0,4).
 *
 * Under blocker-only movement:
 *   rover 0: east stops at (3,0) before rover 1; south stops at (0,3)
 *            before rover 3; north/west jet off the grid.
 *   rover 1: west stops at (1,0) before rover 0; everything else jets.
 *   rover 2: frozen — no rover in any direction, every slide jets.
 *   rover 3: north stops at (0,1) before rover 0; everything else jets.
 */
function makeT1(): Board {
  return createBoard(
    makePuzzle([
      { id: 0, x: 0, y: 0, flagship: true },
      { id: 1, x: 4, y: 0 },
      { id: 2, x: 2, y: 3 },
      { id: 3, x: 0, y: 4 },
    ]),
  );
}

/**
 * W1: a win in one move. The flagship at (0,2) slides east and comes to
 * rest on the entry port (2,2), blocked by rover 1 parked at (3,2) just
 * beyond it.
 */
function makeW1(): Board {
  return createBoard(
    makePuzzle([
      { id: 0, x: 0, y: 2, flagship: true },
      { id: 1, x: 3, y: 2 },
      { id: 2, x: 4, y: 4 },
    ]),
  );
}

describe('createBoard', () => {
  it('sorts rovers by ascending id regardless of input order', () => {
    const board = createBoard(
      makePuzzle([
        { id: 2, x: 0, y: 0 },
        { id: 0, x: 1, y: 1, flagship: true },
        { id: 1, x: 2, y: 2 },
      ]),
    );
    expect(board.rovers.map((r) => r.id)).toEqual([0, 1, 2]);
  });

  it('defaults flagship to false and freezes the board', () => {
    const board = createBoard(makePuzzle([{ id: 0, x: 0, y: 0 }]));
    expect(board.rovers[0].flagship).toBe(false);
    expect(Object.isFrozen(board)).toBe(true);
    expect(Object.isFrozen(board.rovers)).toBe(true);
    expect(Object.isFrozen(board.rovers[0])).toBe(true);
  });

  it('does not alias the puzzle definition', () => {
    const puzzle = makePuzzle([{ id: 0, x: 0, y: 0, flagship: true }]);
    const board = createBoard(puzzle);
    expect(board.rovers[0]).not.toBe(puzzle.rovers[0]);
  });
});

describe('sliding mechanics', () => {
  const board = makeT1();

  it('slides until stopped by another rover, stopping one cell short', () => {
    expect(slidePath(board, 3, 'north')).toEqual([
      { x: 0, y: 3 },
      { x: 0, y: 2 },
      { x: 0, y: 1 },
    ]);
    expect(slidePath(board, 0, 'east')).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
  });

  it('rejects a slide that would jet off the grid unblocked', () => {
    // The board edge is not a wall: rover 2 has no blocker in any
    // direction, so every one of its slides is illegal.
    expect(slidePath(board, 2, 'north')).toBeNull();
    expect(slidePath(board, 2, 'south')).toBeNull();
    expect(slidePath(board, 2, 'east')).toBeNull();
    expect(slidePath(board, 2, 'west')).toBeNull();
    // The flagship jets off too when nothing blocks it.
    expect(slidePath(board, 0, 'north')).toBeNull();
    expect(slidePath(board, 0, 'west')).toBeNull();
  });

  it('rejects a slide with no room: another rover sits adjacent', () => {
    const adjacent = createBoard(
      makePuzzle([
        { id: 0, x: 1, y: 2, flagship: true },
        { id: 1, x: 0, y: 2 },
        { id: 2, x: 4, y: 4 },
      ]),
    );
    expect(slidePath(adjacent, 0, 'west')).toBeNull();
  });

  it('returns null for unknown rovers', () => {
    expect(slidePath(board, 99, 'north')).toBeNull();
  });

  it('lets the entry port be slid over and stopped on like any cell', () => {
    // The port (2,2) is a plain cell for every rover. With a blocker at
    // (4,2) the slide jets over the port and rests at (3,2).
    const over = createBoard(
      makePuzzle([
        { id: 0, x: 0, y: 2, flagship: true },
        { id: 1, x: 4, y: 2 },
        { id: 2, x: 0, y: 0 },
      ]),
    );
    const overResult = succeed(applyMove(over, { roverId: 0, direction: 'east' }));
    expect(overResult.won).toBe(false);
    expect(overResult.path).toEqual([
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ]);
    expect(rover(overResult.board, 0)).toEqual({ id: 0, x: 3, y: 2, flagship: true });

    // With the blocker one cell further, a slide stops ON the port —
    // still legal for any rover; only the flagship wins by resting there.
    const onPort = createBoard(
      makePuzzle([
        { id: 0, x: 0, y: 2 },
        { id: 1, x: 3, y: 2, flagship: true },
        { id: 2, x: 4, y: 4 },
      ]),
    );
    const onPortResult = succeed(applyMove(onPort, { roverId: 0, direction: 'east' }));
    expect(onPortResult.won).toBe(false);
    expect(rover(onPortResult.board, 0)).toEqual({ id: 0, x: 2, y: 2, flagship: false });
  });
});

describe('winning moves', () => {
  it('wins when the flagship comes to rest on the entry port', () => {
    const board = makeW1();
    expect(isWin(board)).toBe(false);
    const result = succeed(applyMove(board, { roverId: 0, direction: 'east' }));
    expect(result.won).toBe(true);
    expect(result.path).toEqual([
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ]);
    expect(isWin(result.board)).toBe(true);
    expect(rover(result.board, 0)).toEqual({ id: 0, x: 2, y: 2, flagship: true });
    expect(ENTRY_PORT).toEqual({ x: 2, y: 2 });
  });

  it('does not win when the flagship slides over the port', () => {
    // Blocker at (4,2): the flagship rests at (3,2), one cell past the
    // port — no win.
    const board = createBoard(
      makePuzzle([
        { id: 0, x: 0, y: 2, flagship: true },
        { id: 1, x: 4, y: 2 },
        { id: 2, x: 0, y: 0 },
      ]),
    );
    const result = succeed(applyMove(board, { roverId: 0, direction: 'east' }));
    expect(result.won).toBe(false);
    expect(isWin(result.board)).toBe(false);
  });
});

describe('move validation', () => {
  const board = makeT1();

  it('rejects unknown rovers', () => {
    expect(applyMove(board, { roverId: 99, direction: 'north' })).toEqual({
      ok: false,
      reason: 'unknown-rover',
    });
  });

  it('rejects moves that cannot come to rest on the board', () => {
    // Rover 2 is frozen: every direction jets off the grid.
    expect(applyMove(board, { roverId: 2, direction: 'north' })).toEqual({
      ok: false,
      reason: 'blocked',
    });
    // Rover 0 at the top-left corner: north and west jet off.
    expect(applyMove(board, { roverId: 0, direction: 'west' })).toEqual({
      ok: false,
      reason: 'blocked',
    });
  });

  it('rejects every move once the game is won', () => {
    const wonBoard = succeed(applyMove(makeW1(), { roverId: 0, direction: 'east' })).board;
    expect(applyMove(wonBoard, { roverId: 1, direction: 'north' })).toEqual({
      ok: false,
      reason: 'game-won',
    });
  });

  it('never mutates the input board', () => {
    const before = makeT1();
    const snapshot = encodeSnapshot(before);
    succeed(applyMove(before, { roverId: 0, direction: 'east' }));
    expect(encodeSnapshot(before)).toBe(snapshot);
    expect(rover(before, 0)).toEqual({ id: 0, x: 0, y: 0, flagship: true });
  });
});

function encodeSnapshot(board: Board): string {
  return JSON.stringify(
    board.rovers.map((r) => [r.id, r.x, r.y, r.flagship]),
  );
}

describe('legalMovesFor / allLegalMoves', () => {
  const board = makeT1();

  it('returns only directions in which the slide can come to rest', () => {
    // rover 0 at (0,0): south stops at (0,3) before rover 3; east stops
    // at (3,0) before rover 1; north/west jet off.
    expect(legalMovesFor(board, 0)).toEqual(['south', 'east']);
    // rover 1 at (4,0): west stops at (1,0) before rover 0.
    expect(legalMovesFor(board, 1)).toEqual(['west']);
    // rover 2 at (2,3): frozen — no blockers anywhere.
    expect(legalMovesFor(board, 2)).toEqual([]);
    // rover 3 at (0,4): north stops at (0,1) before rover 0.
    expect(legalMovesFor(board, 3)).toEqual(['north']);
  });

  it('returns an empty list for unknown rovers', () => {
    expect(legalMovesFor(board, 99)).toEqual([]);
  });

  it('enumerates every legal move on the board', () => {
    const moves = allLegalMoves(board);
    expect(moves).toHaveLength(4); // 2 + 1 + 0 + 1
    expect(moves).toContainEqual({ roverId: 0, direction: 'south' });
    expect(moves).toContainEqual({ roverId: 3, direction: 'north' });
    expect(moves).not.toContainEqual({ roverId: 0, direction: 'west' });
  });
});

describe('board queries', () => {
  const board = makeT1();

  it('finds rovers by cell', () => {
    expect(roverAt(board, { x: 0, y: 0 })?.id).toBe(0);
    expect(roverAt(board, { x: 3, y: 3 })).toBeUndefined();
  });

  it('reports containment', () => {
    expect(isInside(board, { x: 0, y: 0 })).toBe(true);
    expect(isInside(board, { x: 4, y: 4 })).toBe(true);
    expect(isInside(board, { x: 5, y: 0 })).toBe(false);
    expect(isInside(board, { x: 0, y: -1 })).toBe(false);
  });
});