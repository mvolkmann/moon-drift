import { describe, expect, it } from 'vitest';
import { Game } from './game';
import { encodeState } from './state';
import type { Puzzle } from './types';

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

/**
 * Four rovers; the entry port (2,2) is empty.
 *   rover 0 (flagship) at (0,0): south stops at (0,3) before rover 3,
 *     east stops at (3,0) before rover 1.
 *   rover 1 at (4,0): west stops at (1,0) before rover 0.
 *   rover 2 at (2,3): frozen — no blockers in any direction.
 *   rover 3 at (0,4): north stops at (0,1) before rover 0.
 */
function t1Puzzle(): Puzzle {
  return makePuzzle([
    { id: 0, x: 0, y: 0, flagship: true },
    { id: 1, x: 4, y: 0 },
    { id: 2, x: 2, y: 3 },
    { id: 3, x: 0, y: 4 },
  ]);
}

/** Flagship at (0,2) wins with a single east slide onto the port (2,2), blocked by rover 1 at (3,2). */
function w1Puzzle(): Puzzle {
  return makePuzzle([
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 3, y: 2 },
    { id: 2, x: 4, y: 4 },
  ]);
}

describe('Game initial state', () => {
  it('starts with an empty history and no selection', () => {
    const game = new Game(t1Puzzle());
    expect(game.moveCount).toBe(0);
    expect(game.isWon).toBe(false);
    expect(game.canUndo).toBe(false);
    expect(game.canRedo).toBe(false);
    expect(game.selectedRoverId).toBeNull();
    expect(game.moveHistory()).toEqual([]);
    expect(game.puzzle.id).toBe('test');
  });

  it('exposes a frozen board', () => {
    const game = new Game(t1Puzzle());
    expect(Object.isFrozen(game.board)).toBe(true);
  });
});

describe('Game.select', () => {
  it('selects existing rovers and deselects with null', () => {
    const game = new Game(t1Puzzle());
    expect(game.select(2)).toBe(true);
    expect(game.selectedRoverId).toBe(2);
    expect(game.select(null)).toBe(true);
    expect(game.selectedRoverId).toBeNull();
  });

  it('rejects unknown ids without changing the selection', () => {
    const game = new Game(t1Puzzle());
    game.select(2);
    expect(game.select(99)).toBe(false);
    expect(game.selectedRoverId).toBe(2);
  });
});

describe('Game.move', () => {
  it('rejects moves when no rover is selected', () => {
    const game = new Game(t1Puzzle());
    expect(game.move('north')).toEqual({ ok: false, reason: 'no-selection' });
    expect(game.moveCount).toBe(0);
  });

  it('applies a legal move and records it in history', () => {
    const game = new Game(t1Puzzle());
    game.select(0);
    const result = game.move('south');
    expect(result.ok).toBe(true);
    if (result.ok) {
      const moved = result.board.rovers.find((r) => r.id === 0);
      expect(moved).toEqual({ id: 0, x: 0, y: 3, flagship: true });
    }
    expect(game.moveCount).toBe(1);
    expect(game.canUndo).toBe(true);
    expect(game.canRedo).toBe(false);
    expect(game.moveHistory()).toEqual([{ roverId: 0, direction: 'south' }]);
  });

  it('leaves state untouched on invalid moves', () => {
    const game = new Game(t1Puzzle());
    // Rover 2 is frozen: an unblocked slide jets off the grid.
    game.select(2);
    expect(game.move('north')).toEqual({ ok: false, reason: 'blocked' });
    expect(game.moveCount).toBe(0);
    expect(game.canUndo).toBe(false);
  });
});

describe('Game undo / redo', () => {
  it('returns false when there is nothing to undo or redo', () => {
    const game = new Game(t1Puzzle());
    expect(game.undo()).toBe(false);
    expect(game.redo()).toBe(false);
  });

  it('restores previous positions and replays them', () => {
    const game = new Game(t1Puzzle());
    game.select(1);
    game.move('west'); // rover 1 → (1,0), stopped by rover 0
    game.select(0);
    game.move('south'); // rover 0 → (0,3), stopped by rover 3
    expect(game.moveCount).toBe(2);
    const stateAfterTwo = encodeState(game.board);

    game.select(0);
    game.move('east'); // rover 0 → (1,3), stopped by rover 2; clears the redo stack
    expect(game.canRedo).toBe(false);
    expect(game.moveCount).toBe(3);

    game.undo();
    expect(game.moveCount).toBe(2);
    expect(encodeState(game.board)).toBe(stateAfterTwo);

    game.redo();
    expect(game.moveCount).toBe(3);
    expect(game.canRedo).toBe(false);

    // Undo everything, then replay everything.
    game.undo();
    game.undo();
    game.undo();
    expect(game.moveCount).toBe(0);
    expect(game.canUndo).toBe(false);
    expect(game.canRedo).toBe(true);

    game.redo();
    game.redo();
    game.redo();
    expect(game.moveCount).toBe(3);

    game.undo();
    game.undo();
    expect(game.moveCount).toBe(1);
    expect(game.moveHistory()).toEqual([{ roverId: 1, direction: 'west' }]);
  });
});

describe('Game win handling', () => {
  it('wins, blocks further moves, and supports undo/redo across the win', () => {
    const game = new Game(w1Puzzle());
    game.select(0);
    const result = game.move('east');
    expect(result.ok).toBe(true);
    expect(game.isWon).toBe(true);
    expect(game.moveCount).toBe(1);

    expect(game.move('north')).toEqual({ ok: false, reason: 'game-won' });

    expect(game.undo()).toBe(true);
    expect(game.isWon).toBe(false);
    expect(game.moveCount).toBe(0);

    game.redo();
    expect(game.isWon).toBe(true);
    expect(game.moveCount).toBe(1);
  });

  it('restart resets position, history, and selection', () => {
    const game = new Game(w1Puzzle());
    const initialState = encodeState(game.board);
    game.select(0);
    game.move('east');
    game.restart();
    expect(game.isWon).toBe(false);
    expect(game.moveCount).toBe(0);
    expect(game.canUndo).toBe(false);
    expect(game.canRedo).toBe(false);
    expect(game.selectedRoverId).toBeNull();
    expect(encodeState(game.board)).toBe(initialState);
  });
});

describe('Game.legalMovesForSelected', () => {
  it('is empty without a selection and correct with one', () => {
    const game = new Game(t1Puzzle());
    expect(game.legalMovesForSelected()).toEqual([]);
    game.select(0);
    expect(game.legalMovesForSelected()).toEqual(['south', 'east']);
    // Rover 2 is frozen under blocker-only movement.
    expect(game.legalMovesFor(2)).toEqual([]);
  });
});

describe('Game.subscribe', () => {
  it('notifies on state changes and stops after unsubscribe', () => {
    const game = new Game(t1Puzzle());
    let notifications = 0;
    const unsubscribe = game.subscribe(() => {
      notifications += 1;
    });

    game.select(0); // 1
    game.move('south'); // 2
    game.undo(); // 3
    game.redo(); // 4
    game.restart(); // 5
    expect(notifications).toBe(5);

    unsubscribe();
    game.select(1);
    game.move('west');
    expect(notifications).toBe(5);
  });
});