/**
 * Puzzle solver: breadth-first search over packed board states.
 *
 * BFS over the uniform-cost state space guarantees an optimal solution
 * (fewest moves) when one exists, and a complete exhaustion proves
 * unsolvability. The search itself is the generic `breadthFirst` in
 * `./search.ts`; this file wires the engine's rules (successors, win test)
 * to the packed-state encoding.
 *
 * Slot identity is stable: rovers occupy packed slots in `board.rovers`
 * order (ascending id), and moves only change positions — so slot `i` always
 * belongs to `start.rovers[i]`, and the board can be rebuilt from a code by
 * mapping each slot index back onto the original roster.
 *
 * Search limits (both default to the practical worst case):
 * - `maxNodes` caps expansions (default 500_000). Dense boards have
 *   enormous state spaces — a 6-rover 5x5 board can reach up to
 *   P(25,6) ≈ 127.5M states — so this cap bounds goal-directed search;
 *   full enumeration is only feasible up to ~4 rovers (see the
 *   generator's `measureStateSpace`, which carries its own cap).
 * - `maxDepth` caps moves along a solution path (default 200 — generous
 *   for hand-authored puzzles, and keeps a pathological search bounded).
 * A truncated search reports `node-limit` / `depth-limit`; callers must not
 * treat that as "unsolvable".
 *
 * No DOM imports — the solver is pure domain logic.
 */

import type { Board, Move, Puzzle } from '../engine/types';
import { allLegalMoves, applyMove, createBoard, isWin } from '../engine/rules';
import { cellFromIndex, decodeState, encodeState } from '../engine/state';
import { type BreadthFirstStatus, breadthFirst, type Successor } from './search';

/** Default ceiling on expansions; comfortably above the full state space. */
export const DEFAULT_MAX_NODES = 500_000;

/** Default ceiling on solution length in moves. */
export const DEFAULT_MAX_DEPTH = 200;

export interface SolveOptions {
  maxNodes?: number;
  maxDepth?: number;
}

export type SolveStatus = BreadthFirstStatus | 'already-won';

export interface SolveResult {
  status: SolveStatus;
  /** Optimal move sequence; empty unless the status is `found`. */
  solution: Move[];
  /** Number of states expanded. */
  explored: number;
}

/**
 * Solve a puzzle from its starting board, returning an optimal move sequence
 * or a proof that none exists (when the search completes exhaustively).
 */
export function solve(puzzle: Puzzle, options: SolveOptions = {}): SolveResult {
  return solveFromBoard(createBoard(puzzle), options);
}

/**
 * Solve from an arbitrary board (used by the solver tests and, later, by the
 * generator). A board that already has the flagship on the entry port
 * reports `already-won` with an empty solution.
 */
export function solveFromBoard(start: Board, options: SolveOptions = {}): SolveResult {
  if (isWin(start)) {
    return { status: 'already-won', solution: [], explored: 0 };
  }
  const maxNodes = options.maxNodes ?? DEFAULT_MAX_NODES;
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;

  const expand = (code: number): Successor<Move>[] => {
    const board = boardFromCode(start, code);
    const successors: Successor<Move>[] = [];
    for (const move of allLegalMoves(board)) {
      const result = applyMove(board, move);
      if (!result.ok) {
        // Unreachable: `allLegalMoves` only yields movable rovers.
        continue;
      }
      successors.push({
        code: encodeState(result.board),
        item: move,
        goal: result.won,
      });
    }
    return successors;
  };

  const outcome = breadthFirst(encodeState(start), expand, { maxNodes, maxDepth });
  return {
    status: outcome.status,
    solution: outcome.items,
    explored: outcome.explored,
  };
}

/**
 * Rebuild a board from a packed code, keeping the start board's roster.
 * Exported for the generator's state-space inspection (branching
 * metrics); the solver itself uses it internally during expansion.
 */
export function boardFromCode(start: Board, code: number): Board {
  const slots = decodeState(code);
  const rovers = start.rovers.map((rover, slot) => {
    const value = slots[slot];
    if (value === null) {
      throw new Error(`packed state lost slot ${slot} of rover ${rover.id}`);
    }
    const cell = cellFromIndex(start, value);
    return { ...rover, x: cell.x, y: cell.y };
  });
  return {
    width: start.width,
    height: start.height,
    rovers,
  };
}
