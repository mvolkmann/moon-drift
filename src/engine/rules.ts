/**
 * Movement rules and move application.
 *
 * Rules (the Binary Arts / ThinkFun original — Lunar Lockout, Pete's Pike,
 * Lunar Landing):
 * - A move is `(roverId, direction)`. The rover slides in a straight line
 *   and may only move when another rover blocks the slide: it comes to
 *   rest on the cell just before the blocker. One slide counts as one move.
 * - Nothing else stops a rover. An unblocked slide jets off the grid and
 *   the move is illegal — the board edge is not a wall.
 * - The entry port (airlock, fixed at the grid centre) is a plain cell for
 *   every rover: slides jet over it. The goal rover wins only by coming to
 *   rest on it, which requires another rover immediately beyond it.
 *
 * Pure functions only — no DOM, no side effects. Boards are immutable;
 * `applyMove` returns a new frozen board.
 */

import type { Board, Cell, Direction, Move, MoveResult, Rover, Puzzle } from './types';
import { DIRECTIONS, ENTRY_PORT } from './types';

const DIRECTION_DELTAS: Record<Direction, Cell> = {
  north: { x: 0, y: -1 },
  south: { x: 0, y: 1 },
  east: { x: 1, y: 0 },
  west: { x: -1, y: 0 },
};

function freezeBoard(board: Board): Board {
  for (const rover of board.rovers) {
    Object.freeze(rover);
  }
  Object.freeze(board.rovers);
  return Object.freeze(board);
}

/** Build an immutable board from a puzzle definition. Rovers are sorted by ascending id. */
export function createBoard(puzzle: Puzzle): Board {
  const rovers: Rover[] = puzzle.rovers
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((rover) => ({
      id: rover.id,
      x: rover.x,
      y: rover.y,
      flagship: rover.flagship ?? false,
    }));
  return freezeBoard({
    width: puzzle.grid.width,
    height: puzzle.grid.height,
    rovers,
  });
}

/** True when the flagship rover has come to rest on the entry port. */
export function isWin(board: Board): boolean {
  const flagship = board.rovers.find((rover) => rover.flagship);
  return (
    flagship !== undefined &&
    flagship.x === ENTRY_PORT.x &&
    flagship.y === ENTRY_PORT.y
  );
}

export function isInside(board: Board, cell: Cell): boolean {
  return cell.x >= 0 && cell.x < board.width && cell.y >= 0 && cell.y < board.height;
}

export function roverAt(board: Board, cell: Cell): Rover | undefined {
  return board.rovers.find(
    (rover) => rover.x === cell.x && rover.y === cell.y,
  );
}

/**
 * The cells a rover would slide over, including its final resting place —
 * the cell just before the rover that blocks it — or `null` when the move
 * is illegal: the rover is unknown, another rover sits directly adjacent
 * (nowhere to move), or nothing blocks the slide and the rover would jet
 * off the grid. The entry port never stops a slide; it is a plain cell.
 */
export function slidePath(
  board: Board,
  roverId: number,
  direction: Direction,
): Cell[] | null {
  const mover = board.rovers.find((rover) => rover.id === roverId);
  if (mover === undefined) {
    return null;
  }
  const delta = DIRECTION_DELTAS[direction];
  let x = mover.x;
  let y = mover.y;
  const path: Cell[] = [];
  for (;;) {
    const next = { x: x + delta.x, y: y + delta.y };
    if (!isInside(board, next)) {
      // Unblocked at the edge: the rover jets off the grid. Illegal move.
      return null;
    }
    if (roverAt(board, next) !== undefined) {
      // Blocked by another rover: the slide ends just before it.
      break;
    }
    path.push(next);
    x = next.x;
    y = next.y;
  }
  return path.length === 0 ? null : path;
}

/** All directions in which the given rover can move. Empty for unknown rovers. */
export function legalMovesFor(board: Board, roverId: number): Direction[] {
  const exists = board.rovers.some((rover) => rover.id === roverId);
  if (!exists) {
    return [];
  }
  return DIRECTIONS.filter(
    (direction) => slidePath(board, roverId, direction) !== null,
  );
}

/** Every legal move on the board, ordered by rover id then direction order. */
export function allLegalMoves(board: Board): Move[] {
  const moves: Move[] = [];
  for (const rover of board.rovers) {
    for (const direction of legalMovesFor(board, rover.id)) {
      moves.push({ roverId: rover.id, direction });
    }
  }
  return moves;
}

/**
 * Apply a move, returning a new frozen board (and win flag) on success, or
 * a rejection reason on failure. The input board is never modified.
 */
export function applyMove(board: Board, move: Move): MoveResult {
  if (isWin(board)) {
    return { ok: false, reason: 'game-won' };
  }
  const mover = board.rovers.find((rover) => rover.id === move.roverId);
  if (mover === undefined) {
    return { ok: false, reason: 'unknown-rover' };
  }
  const path = slidePath(board, move.roverId, move.direction);
  if (path === null) {
    return { ok: false, reason: 'blocked' };
  }
  const destination = path[path.length - 1];
  const rovers = board.rovers.map((rover) =>
    rover.id === move.roverId
      ? { ...rover, x: destination.x, y: destination.y }
      : rover,
  );
  const next = freezeBoard({ ...board, rovers });
  return { ok: true, board: next, won: isWin(next), path };
}
