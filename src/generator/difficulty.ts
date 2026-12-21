/**
 * Difficulty estimation: turn solver output into metrics, then map them to
 * tier bands (PLAN.md §4.5).
 *
 * Score components:
 * 1. Optimal solution length (par) — the primary signal, and the only tier
 *    gate that survives calibration (see DEFAULT_THRESHOLDS).
 * 2. Branching factor — the average number of legal moves along the optimal
 *    path (how forgiving the intended route is), and the maximum number of
 *    legal moves at any reachable state (`measureStateSpace`, a curation
 *    utility). Reported, not gated: at the calibrated par bands, on-path
 *    branching does not discriminate, and the whole-state-space maximum is
 *    computationally out of reach for 5–6 rovers (the reachable space tops
 *    out near P(25,6) ≈ 127.5M states — a full enumeration overflowed a
 *    V8 Set during calibration).
 * 3. Robot engagement — how many distinct rovers the optimal solution moves,
 *    and how often an already-moved rover must be repositioned again. Used
 *    only as a secondary expert disjunct (rare but real: dense layouts
 *    occasionally demand four-rover coordination chains).
 *
 * Everything here is a pure function of (puzzle, solution) or of a puzzle's
 * state space, so it is unit-testable without generating anything.
 */

import type { Move, Puzzle, PuzzleTier } from '../engine/types';
import { allLegalMoves, applyMove, createBoard } from '../engine/rules';
import { encodeState } from '../engine/state';
import { boardFromCode } from '../solver/solver';

/** Difficulty metrics derivable from a solution sequence (cheap). */
export interface DifficultyMetrics {
  /** Length of the optimal solution, in moves (par). */
  optimalMoves: number;
  /** Number of distinct rovers the optimal solution moves. */
  roversEngaged: number;
  /** Moves in the optimal solution that reposition an already-moved rover. */
  repeatMoves: number;
  /**
   * Average number of legal moves at the states along the optimal path
   * (start state plus every intermediate state; the final won state is not
   * counted — no decision happens there).
   */
  avgBranchingOnPath: number;
}

/** Whole-state-space inspection result (see `measureStateSpace`). */
export interface StateSpaceMetrics {
  /** Number of distinct states visited (the whole reachable space unless truncated). */
  reachableStates: number;
  /** Maximum number of legal moves at any visited state. */
  maxBranching: number;
  /** False when the `maxStates` cap truncated the traversal. */
  complete: boolean;
}

/** Tunable tier-band thresholds (PLAN.md §4.5 — "initial calibration"). */
export interface DifficultyThresholds {
  /** par <= beginnerMaxPar (and engagement below) is beginner. */
  beginnerMaxPar: number;
  intermediateMinPar: number;
  intermediateMaxPar: number;
  advancedMinPar: number;
  advancedMaxPar: number;
  /** beginner additionally requires roversEngaged <= beginnerMaxEngaged. */
  beginnerMaxEngaged: number;
  /** intermediate additionally requires roversEngaged >= intermediateMinEngaged. */
  intermediateMinEngaged: number;
  /** expert disjunct: roversEngaged >= expertMinEngaged with repeatMoves >= expertMinRepeatMoves. */
  expertMinEngaged: number;
  expertMinRepeatMoves: number;
}

/**
 * Default calibration, re-derived from measurements under the corrected
 * blocker-only rules (the pre-correction bands were calibrated against the
 * old edge-stopping rules and are invalid — see PLAN.md's rules-correction
 * note). Probe: 1500 random layouts per rover count, seed 777:
 *
 * - Solvability scales with rover count: 1.1% (2 rovers) → 2.9% (3) →
 *   6.8% (4) → 17.7% (5) → 39.1% (6). Sparse layouts are mostly dead
 *   stalemates now — every legal stop must be another rover.
 * - Par spread: 3 rovers cap at par 2; 5 rovers median 3, p90 5, tail to
 *   12; 6 rovers median 4, p90 7, tail to 13.
 *
 * Bands (same shape, re-anchored to the new distributions):
 * - beginner:     par 1–2 — every 3-rover solvable lives here.
 * - intermediate: par 3–4 — tycho-04 (par 3, five rovers) lives here.
 * - advanced:     par 5–6 — the dense single-thread band (six rovers).
 * - expert:       par > 6 (measured tail at six rovers: ~4.3% of all
 *   candidates), OR the coordination disjunct: >= 4 rovers engaged with
 *   repeated repositioning.
 *
 * Engagement gates on the lower tiers default to vacuous values (par 1–2
 * cannot engage more than 2 rovers; par 3–4 routinely engages one), kept
 * as knobs for custom calibration.
 */
export const DEFAULT_THRESHOLDS: DifficultyThresholds = {
  beginnerMaxPar: 2,
  intermediateMinPar: 3,
  intermediateMaxPar: 4,
  advancedMinPar: 5,
  advancedMaxPar: 6,
  beginnerMaxEngaged: 3,
  intermediateMinEngaged: 1,
  expertMinEngaged: 4,
  expertMinRepeatMoves: 2,
};

/**
 * Derive the difficulty metrics by replaying the optimal solution:
 * counts distinct rovers moved, repeat repositionings, and the branching
 * factor at each decision point along the path.
 *
 * Throws if a solution step is illegal — solutions come from the solver, so
 * this is a defensive invariant check, not ordinary control flow.
 */
export function scoreSolution(puzzle: Puzzle, solution: Move[]): DifficultyMetrics {
  let board = createBoard(puzzle);
  const moved = new Set<number>();
  let repeatMoves = 0;
  let branchingSum = 0;
  for (const move of solution) {
    branchingSum += allLegalMoves(board).length;
    if (moved.has(move.roverId)) {
      repeatMoves += 1;
    }
    moved.add(move.roverId);
    const result = applyMove(board, move);
    if (!result.ok) {
      throw new Error(`solution step rejected by the engine: ${result.reason}`);
    }
    board = result.board;
  }
  return {
    optimalMoves: solution.length,
    roversEngaged: moved.size,
    repeatMoves,
    avgBranchingOnPath: solution.length === 0 ? 0 : branchingSum / solution.length,
  };
}

/**
 * Walk the reachable state space from the puzzle's start (breadth-first over
 * packed states) and report its size plus the maximum branching factor.
 *
 * Bounded by `maxStates` (default 500_000): complete traversals are only
 * feasible up to ~4 rovers (P(25,4) ≈ 303_600 states); denser boards
 * truncate, and the result reports `complete: false` with a lower bound on
 * the state count. The traversal deliberately ignores the win condition —
 * it measures the raw space the solver searches.
 */
export function measureStateSpace(
  puzzle: Puzzle,
  maxStates = 500_000,
): StateSpaceMetrics {
  const start = createBoard(puzzle);
  const startCode = encodeState(start);
  const visited = new Set<number>([startCode]);
  const queue: number[] = [startCode];
  let maxBranching = 0;
  let truncated = false;
  for (let head = 0; head < queue.length; head++) {
    const board = boardFromCode(start, queue[head]);
    const moves = allLegalMoves(board);
    if (moves.length > maxBranching) {
      maxBranching = moves.length;
    }
    for (const move of moves) {
      const result = applyMove(board, move);
      if (!result.ok) {
        continue;
      }
      const code = encodeState(result.board);
      if (!visited.has(code)) {
        if (visited.size >= maxStates) {
          truncated = true;
          break;
        }
        visited.add(code);
        queue.push(code);
      }
    }
    if (truncated) {
      break;
    }
  }
  return {
    reachableStates: visited.size,
    maxBranching,
    complete: !truncated,
  };
}

/**
 * Classify a difficulty metric set into a tier band, or `null` when the
 * metrics fall outside every band (the generator rejects those candidates).
 *
 * Cascade order (the expert disjunct overrides the par bands, per
 * PLAN.md §4.5):
 * 1. expert — par beyond the advanced band, OR the coordination disjunct
 *    (>= expertMinEngaged rovers engaged with repeated repositioning).
 * 2. advanced — par inside the advanced band.
 * 3. intermediate — par inside the intermediate band with enough engagement.
 * 4. beginner — par at/below the beginner cap with engagement below it.
 */
export function classifyDifficulty(
  metrics: DifficultyMetrics,
  thresholds: DifficultyThresholds = DEFAULT_THRESHOLDS,
): PuzzleTier | null {
  const t = thresholds;
  const par = metrics.optimalMoves;
  if (par < 1) {
    // Degenerate: already-won or empty solution — not a playable tier.
    return null;
  }
  if (par > t.advancedMaxPar) {
    return 'expert';
  }
  if (
    metrics.roversEngaged >= t.expertMinEngaged &&
    metrics.repeatMoves >= t.expertMinRepeatMoves
  ) {
    return 'expert';
  }
  if (par >= t.advancedMinPar && par <= t.advancedMaxPar) {
    return 'advanced';
  }
  if (
    par >= t.intermediateMinPar &&
    par <= t.intermediateMaxPar &&
    metrics.roversEngaged >= t.intermediateMinEngaged
  ) {
    return 'intermediate';
  }
  if (par <= t.beginnerMaxPar && metrics.roversEngaged <= t.beginnerMaxEngaged) {
    return 'beginner';
  }
  return null;
}
