/**
 * Game controller: wraps a puzzle with move history (undo/redo), selection
 * state, and a trivial observer mechanism for the UI.
 *
 * History semantics:
 * - `past` holds one snapshot per applied move: the board *before* that move
 *   plus the move itself. `moveCount === past.length`.
 * - A new move clears the redo stack.
 * - `undo` / `redo` move snapshots between the stacks; both are allowed
 *   after a win (undoing un-wins the position).
 * - `restart` resets everything, including selection.
 *
 * No DOM imports — the UI subscribes via `subscribe()`.
 */

import type { Board, Direction, GameMoveResult, Move, Puzzle } from './types';
import { applyMove, createBoard, isWin, legalMovesFor } from './rules';

interface Snapshot {
  /** Board state before the move was applied. */
  board: Board;
  move: Move;
}

export class Game {
  readonly puzzle: Puzzle;

  private current: Board;
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];
  private selectedId: number | null = null;
  private listeners = new Set<() => void>();

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    this.current = createBoard(puzzle);
  }

  get board(): Board {
    return this.current;
  }

  get moveCount(): number {
    return this.past.length;
  }

  get isWon(): boolean {
    return isWin(this.current);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get selectedRoverId(): number | null {
    return this.selectedId;
  }

  /** The moves that led to the current position, in order. */
  moveHistory(): Move[] {
    return this.past.map((snapshot) => snapshot.move);
  }

  /**
   * Select a rover (or deselect with `null`). Returns false — without
   * notifying — when the id does not exist on the board.
   */
  select(roverId: number | null): boolean {
    if (
      roverId !== null &&
      !this.current.rovers.some((rover) => rover.id === roverId)
    ) {
      return false;
    }
    this.selectedId = roverId;
    this.notify();
    return true;
  }

  /** Directions the given rover can move from the current position. */
  legalMovesFor(roverId: number): Direction[] {
    return legalMovesFor(this.current, roverId);
  }

  /** Directions the selected rover can move; empty when nothing is selected. */
  legalMovesForSelected(): Direction[] {
    if (this.selectedId === null) {
      return [];
    }
    return legalMovesFor(this.current, this.selectedId);
  }

  /**
   * Move the selected rover one slide in `direction`. Invalid moves return a
   * rejection reason and change nothing.
   */
  move(direction: Direction): GameMoveResult {
    if (this.isWon) {
      return { ok: false, reason: 'game-won' };
    }
    if (this.selectedId === null) {
      return { ok: false, reason: 'no-selection' };
    }
    const move: Move = { roverId: this.selectedId, direction };
    const result = applyMove(this.current, move);
    if (!result.ok) {
      return result;
    }
    this.past.push({ board: this.current, move });
    this.future = [];
    this.current = result.board;
    this.notify();
    return result;
  }

  undo(): boolean {
    const snapshot = this.past.pop();
    if (snapshot === undefined) {
      return false;
    }
    this.future.push({ board: this.current, move: snapshot.move });
    this.current = snapshot.board;
    this.notify();
    return true;
  }

  redo(): boolean {
    const snapshot = this.future.pop();
    if (snapshot === undefined) {
      return false;
    }
    this.past.push({ board: this.current, move: snapshot.move });
    this.current = snapshot.board;
    this.notify();
    return true;
  }

  restart(): void {
    this.current = createBoard(this.puzzle);
    this.past = [];
    this.future = [];
    this.selectedId = null;
    this.notify();
  }

  /** Register a change listener; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
