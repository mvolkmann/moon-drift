/**
 * Core domain types for Moon Drift.
 *
 * Pure domain definitions shared by the engine, solver, generator, and data
 * layers. Nothing in this file (or the rest of `src/engine/`) may import
 * anything from the UI layers.
 */

/** Board dimensions are fixed at 5x5 for the current game (state packing depends on it). */
export const BOARD_WIDTH = 5;
export const BOARD_HEIGHT = 5;

/** Maximum number of rovers the packed state representation can hold. */
export const MAX_ROVERS = 6;

export type Direction = 'north' | 'south' | 'east' | 'west';

export const DIRECTIONS: readonly Direction[] = ['north', 'south', 'east', 'west'];

export interface Cell {
  x: number;
  y: number;
}

/**
 * The entry port ("airlock") — fixed at the centre of the grid, as in the
 * Binary Arts / ThinkFun original. A plain cell for every rover: slides
 * jet over it, and the goal rover wins only by coming to rest on it
 * (another rover must block the slide just beyond it).
 */
export const ENTRY_PORT: Cell = Object.freeze({
  x: BOARD_WIDTH >> 1,
  y: BOARD_HEIGHT >> 1,
});

export interface Move {
  roverId: number;
  direction: Direction;
}

export interface Rover {
  /** Stable rover identity; unique within a puzzle. */
  id: number;
  x: number;
  y: number;
  /** Exactly one rover per puzzle is the flagship — the one that must reach the entry port. */
  flagship: boolean;
}

/**
 * Immutable board state. `rovers` is sorted by ascending `id` (slot order);
 * the board and every rover object are frozen.
 */
export interface Board {
  width: number;
  height: number;
  rovers: Rover[];
}

export type PuzzleTier = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export const PUZZLE_TIERS: readonly PuzzleTier[] = [
  'beginner',
  'intermediate',
  'advanced',
  'expert',
];

export interface PuzzleRover {
  id: number;
  x: number;
  y: number;
  flagship?: boolean;
}

/** Data-driven puzzle definition (see `src/data/schema.ts` for validation). */
export interface Puzzle {
  id: string;
  name: string;
  tier: PuzzleTier;
  grid: { width: number; height: number };
  rovers: PuzzleRover[];
}

/** Successful move outcome. */
export interface MoveSuccess {
  ok: true;
  /** New immutable board after the move. */
  board: Board;
  /** True when the move brought the flagship to rest on the entry port. */
  won: boolean;
  /** Cells the rover slid over, including the final destination. */
  path: Cell[];
}

/**
 * Reason a move was rejected:
 * - `unknown-rover`: no rover with that id on the board.
 * - `blocked`: the slide cannot come to rest on the board — either another
 *   rover sits directly adjacent (nowhere to move), or nothing blocks the
 *   slide and the rover would jet off the grid.
 * - `game-won`: the puzzle is already solved; no further moves are allowed.
 */
export type MoveError = 'unknown-rover' | 'blocked' | 'game-won';

export type MoveResult = MoveSuccess | { ok: false; reason: MoveError };

/** Extra rejection reason used only at the Game controller level. */
export type GameMoveError = MoveError | 'no-selection';

export type GameMoveResult = MoveSuccess | { ok: false; reason: GameMoveError };
