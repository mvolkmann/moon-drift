/**
 * Candidate generation + solver validation loop (PLAN.md §4.6).
 *
 * Pipeline per puzzle:
 * 1. The seeded RNG proposes a random starting layout — shuffled distinct
 *    cells for the rovers, the first of which is the flagship. The entry
 *    port is fixed at the grid centre and always starts empty: the port
 *    cell is excluded from the candidate pool entirely (schema rule).
 * 2. The solver computes the optimal length; unsolvable candidates
 *    (`exhausted`) and truncated searches (`node-limit`/`depth-limit`) are
 *    discarded, as are candidates solvable in fewer than `MIN_PAR` moves
 *    (generation policy: no one-move puzzles).
 * 3. The difficulty scorer classifies the result; only candidates whose
 *    classification equals the target tier are accepted.
 *
 * Determinism: a single mulberry32 stream is shared across the whole run,
 * so the same `{ seed, tier, count, roverCount, maxCandidates }` always
 * yields the same puzzle set in the same order.
 *
 * Pure module — no DOM, no filesystem access (the CLI in `tools/` handles
 * I/O).
 */

import type { Move, Puzzle, PuzzleRover, PuzzleTier } from '../engine/types';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ENTRY_PORT,
  MAX_ROVERS,
  PUZZLE_TIERS,
} from '../engine/types';
import { solve } from '../solver/solver';
import {
  DEFAULT_THRESHOLDS,
  type DifficultyMetrics,
  classifyDifficulty,
  scoreSolution,
} from './difficulty';
import { type Rng, mulberry32, shuffle } from './rng';

/**
 * Default rover count (flagship + blockers) per tier.
 *
 * Re-measured under the corrected blocker-only rules (the pre-correction
 * defaults — expert at 2 rovers, advanced at 3 — were calibrated against
 * the old edge-stopping rules and inverted the real structure). Under
 * blocker-only movement every legal stop must be another rover, so depth
 * and solvability scale with density: sparse layouts are mostly unsolvable
 * stalemates (1.1% solvable at 2 rovers), while dense layouts both solve
 * more often (39.1% at 6) and run deeper (p90 par 7, tail to 13).
 * Calibration data lives in PLAN.md's rules-correction note.
 */
export const TIER_ROVER_DEFAULTS: Record<PuzzleTier, number> = {
  beginner: 3,
  intermediate: 5,
  advanced: 6,
  expert: 6,
};

/** Default candidate budget per puzzle before the run gives up. */
export const DEFAULT_MAX_CANDIDATES = 2000;

/**
 * Generation policy: no puzzle may be solvable in fewer than this many
 * moves. A one-slide win is trivia, not a puzzle — candidates whose
 * optimal solution is shorter are rejected (counted as `tooEasy`).
 */
export const MIN_PAR = 2;

export interface GeneratorOptions {
  /** PRNG seed; the same seed always regenerates the same set. */
  seed: number;
  /** Tier to generate for; candidates are accepted only when they classify here. */
  tier: PuzzleTier;
  /** How many puzzles to produce (default 1). */
  count?: number;
  /** Rovers per candidate (default: `TIER_ROVER_DEFAULTS[tier]`). */
  roverCount?: number;
  /** Candidates tried per puzzle before declaring failure (default 2000). */
  maxCandidates?: number;
}

/** Why candidates were discarded, by category. */
export interface RejectionStats {
  /** Solver proved them unsolvable (BFS exhaustion). */
  unsolvable: number;
  /** Search hit a node/depth limit — solvability unverifiable. */
  truncated: number;
  /** Flagship started on the entry port (impossible by construction; defensive). */
  alreadyWon: number;
  /** Solvable and on-tier, but optimal in fewer than MIN_PAR moves. */
  tooEasy: number;
  /** Solvable, but the difficulty scorer placed them in another tier (or none). */
  offTier: number;
}

/** An accepted, solver-verified puzzle plus everything a curator needs. */
export interface GeneratedPuzzle {
  /** Schema-valid puzzle definition, ready to serialise. */
  puzzle: Puzzle;
  /** Optimal solution length (par). */
  par: number;
  /** The optimal move sequence the solver found. */
  solution: Move[];
  /** Difficulty metrics for the accepted solution. */
  metrics: DifficultyMetrics;
  /** Total candidates consumed up to and including this acceptance. */
  attempts: number;
}

export interface GenerateResult {
  /** Accepted puzzles, in generation order. */
  puzzles: GeneratedPuzzle[];
  /** False when a puzzle exhausted its candidate budget and was not produced. */
  complete: boolean;
  /** Total candidates consumed across the run. */
  attempts: number;
  rejections: RejectionStats;
}

/** A random layout, before id/name/tier are stamped on. */
export interface CandidateLayout {
  grid: { width: number; height: number };
  rovers: PuzzleRover[];
}

/**
 * Propose one random candidate layout: `roverCount` distinct cells,
 * shuffled, the first of which is the flagship. The entry port is fixed at
 * the grid centre and always starts empty — the port cell is excluded from
 * the pool, so no rover (flagship or support) can begin on it and the
 * layout can never violate the schema's entry-port rule.
 */
export function randomCandidate(rng: Rng, roverCount: number): CandidateLayout {
  const portCode = ENTRY_PORT.y * BOARD_WIDTH + ENTRY_PORT.x;
  const cells: number[] = [];
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const code = y * BOARD_WIDTH + x;
      if (code !== portCode) {
        cells.push(code);
      }
    }
  }
  shuffle(rng, cells);

  const rovers: PuzzleRover[] = cells
    .slice(0, roverCount)
    .map((code, index) => ({
      id: index,
      x: code % BOARD_WIDTH,
      y: Math.floor(code / BOARD_WIDTH),
      ...(index === 0 ? { flagship: true } : {}),
    }));

  return {
    grid: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
    rovers,
  };
}

function emptyRejections(): RejectionStats {
  return { unsolvable: 0, truncated: 0, alreadyWon: 0, tooEasy: 0, offTier: 0 };
}

/**
 * Generate `count` solver-verified puzzles for `tier` from a seeded stream.
 *
 * Stops early (with `complete: false`) when any puzzle exhausts its
 * `maxCandidates` budget; `puzzles` then holds however many were accepted.
 * Throws `RangeError` on invalid options — callers (CLI, tests) get loud
 * failures instead of silent empty runs.
 */
export function generatePuzzles(options: GeneratorOptions): GenerateResult {
  const { seed, tier } = options;
  if (!Number.isInteger(seed)) {
    throw new RangeError('seed must be an integer');
  }
  if (!PUZZLE_TIERS.includes(tier)) {
    throw new RangeError(`unknown tier: ${String(tier)}`);
  }
  const count = options.count ?? 1;
  const roverCount = options.roverCount ?? TIER_ROVER_DEFAULTS[tier];
  const maxCandidates = options.maxCandidates ?? DEFAULT_MAX_CANDIDATES;
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('count must be a positive integer');
  }
  if (!Number.isInteger(roverCount) || roverCount < 1 || roverCount > MAX_ROVERS) {
    throw new RangeError(
      `roverCount must be an integer in 1..${MAX_ROVERS}`,
    );
  }
  if (!Number.isInteger(maxCandidates) || maxCandidates < 1) {
    throw new RangeError('maxCandidates must be a positive integer');
  }

  const rng = mulberry32(seed);
  const puzzles: GeneratedPuzzle[] = [];
  const rejections = emptyRejections();
  let attempts = 0;
  let complete = true;

  for (let index = 0; index < count; index++) {
    let accepted: GeneratedPuzzle | null = null;
    for (
      let candidateIndex = 0;
      candidateIndex < maxCandidates && accepted === null;
      candidateIndex++
    ) {
      attempts += 1;
      const layout = randomCandidate(rng, roverCount);
      const candidate: Puzzle = {
        id: `gen-${tier}-${seed}-${String(index).padStart(2, '0')}`,
        name: `Generated ${tier} #${seed}.${index}`,
        tier,
        ...layout,
      };

      const result = solve(candidate);
      if (result.status === 'exhausted') {
        rejections.unsolvable += 1;
        continue;
      }
      if (result.status === 'already-won') {
        rejections.alreadyWon += 1;
        continue;
      }
      if (result.status !== 'found') {
        // node-limit / depth-limit: cannot verify solvability or par.
        rejections.truncated += 1;
        continue;
      }

      const metrics = scoreSolution(candidate, result.solution);
      if (classifyDifficulty(metrics, DEFAULT_THRESHOLDS) !== tier) {
        rejections.offTier += 1;
        continue;
      }
      // Generation policy: one-move wins are never generated. (Checked
      // after classification so a par-1 candidate on a higher-tier run
      // counts as off-tier, not too-easy — par 1 always classifies as
      // beginner.)
      if (result.solution.length < MIN_PAR) {
        rejections.tooEasy += 1;
        continue;
      }

      accepted = {
        puzzle: candidate,
        par: result.solution.length,
        solution: result.solution,
        metrics,
        attempts,
      };
    }
    if (accepted === null) {
      complete = false;
      break;
    }
    puzzles.push(accepted);
  }

  return { puzzles, complete, attempts, rejections };
}
