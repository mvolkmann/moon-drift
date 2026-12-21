/**
 * Tests for the engine-wired solver (src/solver/solver.ts).
 *
 * Hand-authored micro-puzzles have hand-verified optimal solutions (including
 * the exact BFS tie-break, which follows the engine's move ordering), so the
 * tests pin exact move sequences — not just lengths — as regression anchors.
 *
 * Note on unsolvable detection: under the corrected blocker-only rules most
 * sparse layouts are dead stalemates (a rover with no blocker in a direction
 * jets off the grid), so the `exhausted` status is common in generated
 * candidates — but the hand-authored fixtures here are all solvable. The
 * status mechanics are covered at the generic-BFS level (search.test.ts).
 */

import { describe, expect, it } from 'vitest';
import type { Board, Move, Puzzle } from '../engine/types';
import { allLegalMoves, applyMove, createBoard, isWin } from '../engine/rules';
import { Game } from '../engine/game';
import { encodeState } from '../engine/state';
import { loadPuzzle } from '../data/collection';
import { solve, solveFromBoard } from './solver';

/** Flagship one slide from the port: east rests on it, blocked at (3,2). */
const dash: Puzzle = {
  id: 'test-dash',
  name: 'Dash',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 3, y: 2 },
  ],
};

/**
 * The blocker must step aside first: rover 1 slides east to (2,3) (stopped
 * by rover 2), then the flagship slides south down column 2 and comes to
 * rest on the port (2,2), blocked by rover 1. Two moves.
 */
const blocker: Puzzle = {
  id: 'test-blocker',
  name: 'Blocker',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 2, y: 0, flagship: true },
    { id: 1, x: 0, y: 3 },
    { id: 2, x: 3, y: 3 },
  ],
};

/** Replay a move sequence from the puzzle's start board. */
function replay(puzzle: Puzzle, solution: Move[]): Board {
  let board = createBoard(puzzle);
  for (const [index, move] of solution.entries()) {
    const result = applyMove(board, move);
    expect(result.ok, 'move ' + index + ' must be legal: ' + JSON.stringify(move)).toBe(true);
    if (!result.ok) {
      throw new Error('unreachable: illegal solution move');
    }
    board = result.board;
  }
  return board;
}

/**
 * Independent level-order BFS that computes the minimum number of moves to a
 * win (-1 if none). Cross-checks the solver's optimality claim; it shares the
 * engine's rules but not its search code.
 */
function minMovesBruteForce(puzzle: Puzzle): number {
  const start = createBoard(puzzle);
  const visited = new Set<number>([encodeState(start)]);
  let frontier: Board[] = [start];
  let depth = 0;
  while (frontier.length > 0) {
    const next: Board[] = [];
    for (const board of frontier) {
      for (const move of allLegalMoves(board)) {
        const result = applyMove(board, move);
        if (!result.ok) {
          continue;
        }
        if (result.won) {
          return depth + 1;
        }
        const code = encodeState(result.board);
        if (!visited.has(code)) {
          visited.add(code);
          next.push(result.board);
        }
      }
    }
    frontier = next;
    depth += 1;
  }
  return -1;
}

describe('solve', () => {
  it('solves the one-move dash puzzle with the exact optimal move', () => {
    const result = solve(dash);
    expect(result.status).toBe('found');
    expect(result.solution).toEqual([{ roverId: 0, direction: 'east' }]);
    expect(result.explored).toBeGreaterThan(0);
    expect(isWin(replay(dash, result.solution))).toBe(true);
    expect(minMovesBruteForce(dash)).toBe(1);
  });

  it('solves the blocker puzzle in the hand-verified two-move optimum', () => {
    const result = solve(blocker);
    expect(result.status).toBe('found');
    // Rover 1 slides east out of the way, stopping at (2,3) against rover
    // 2; the flagship then slides south down the cleared column and comes
    // to rest on the port, blocked by rover 1.
    expect(result.solution).toEqual([
      { roverId: 1, direction: 'east' },
      { roverId: 0, direction: 'south' },
    ]);
    expect(isWin(replay(blocker, result.solution))).toBe(true);
    expect(minMovesBruteForce(blocker)).toBe(2);
  });

  it('solves the committed tycho-04 puzzle and replays through Game', () => {
    const tycho = loadPuzzle('tycho-04');
    expect(tycho).toBeDefined();
    if (tycho === undefined) {
      throw new Error('tycho-04 missing from the collection');
    }
    const result = solve(tycho);
    expect(result.status).toBe('found');
    // A three-move chain in which each rover moved becomes the next
    // rover's blocker: orange (rover 1) slides north from (3,2) and
    // rests at (3,1) against yellow; green (rover 2) slides east from
    // (0,1) and rests at (2,1) against orange; the red flagship then
    // slides north from (2,3), jets over the port, and comes to rest on
    // it at (2,2), blocked by green. The first optimal path the BFS
    // finds.
    expect(result.solution).toEqual([
      { roverId: 1, direction: 'north' },
      { roverId: 2, direction: 'east' },
      { roverId: 0, direction: 'north' },
    ]);
    expect(result.solution.length).toBe(minMovesBruteForce(tycho));

    // Replay the same solution through the Game controller.
    const game = new Game(tycho);
    for (const [index, move] of result.solution.entries()) {
      expect(game.select(move.roverId), 'rover ' + move.roverId + ' must exist').toBe(true);
      const outcome = game.move(move.direction);
      expect(outcome.ok, 'move ' + index + ' must be legal').toBe(true);
    }
    expect(game.isWon).toBe(true);
    expect(game.moveCount).toBe(result.solution.length);
  });

  it('reports already-won for a board with the flagship on the entry port', () => {
    const wonBoard: Board = {
      width: 5,
      height: 5,
      rovers: [
        { id: 0, x: 2, y: 2, flagship: true },
        { id: 1, x: 3, y: 2, flagship: false },
      ],
    };
    const result = solveFromBoard(wonBoard);
    expect(result.status).toBe('already-won');
    expect(result.solution).toEqual([]);
    expect(result.explored).toBe(0);
  });

  it('reports node-limit when the expansion cap truncates the search', () => {
    const result = solve(blocker, { maxNodes: 1 });
    expect(result.status).toBe('node-limit');
    expect(result.solution).toEqual([]);
    expect(result.explored).toBe(1);
  });

  it('reports depth-limit when the move cap truncates the search', () => {
    // The blocker puzzle needs 2 moves; allowing only 1 must truncate.
    const result = solve(blocker, { maxDepth: 1 });
    expect(result.status).toBe('depth-limit');
    expect(result.solution).toEqual([]);
  });

  it('finds the solution when the caps exactly fit it', () => {
    const result = solve(blocker, { maxNodes: 1_000, maxDepth: 2 });
    expect(result.status).toBe('found');
    expect(result.solution.length).toBe(2);
  });
});