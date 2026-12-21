/**
 * generate.ts tests: the reproducibility contract (same seed → same set),
 * solver-verified tier conformance for every tier, candidate-layout
 * invariants, option validation, and the candidate-budget failure path.
 */

import { describe, expect, it } from 'vitest';
import { validatePuzzle } from '../data/schema';
import { solve } from '../solver/solver';
import type { PuzzleTier } from '../engine/types';
import {
  type GenerateResult,
  MIN_PAR,
  TIER_ROVER_DEFAULTS,
  generatePuzzles,
  randomCandidate,
} from './generate';
import { journeySeed } from './journey';
import { classifyDifficulty, scoreSolution } from './difficulty';
import { mulberry32 } from './rng';

describe('generatePuzzles reproducibility', () => {
  it('produces identical puzzle sets for identical options', () => {
    const options = { seed: 2026, tier: 'intermediate' as PuzzleTier, count: 3 };
    const first = generatePuzzles(options);
    const second = generatePuzzles(options);
    expect(JSON.stringify(first)).toEqual(JSON.stringify(second));
  });

  it('produces different layouts for different seeds', () => {
    const a = generatePuzzles({ seed: 11, tier: 'beginner' });
    const b = generatePuzzles({ seed: 12, tier: 'beginner' });
    expect(a.puzzles).toHaveLength(1);
    expect(b.puzzles).toHaveLength(1);
    expect(JSON.stringify(a.puzzles[0].puzzle)).not.toEqual(
      JSON.stringify(b.puzzles[0].puzzle),
    );
  });
});

describe('generatePuzzles tier conformance', () => {
  const tiers: PuzzleTier[] = ['beginner', 'intermediate', 'advanced', 'expert'];

  for (const tier of tiers) {
    it(`generates solver-verified ${tier} puzzles`, () => {
      const result = generatePuzzles({ seed: 2026, tier, count: 1 });
      expect(result.complete).toBe(true);
      expect(result.puzzles).toHaveLength(1);

      const generated = result.puzzles[0];
      const validation = validatePuzzle(generated.puzzle);
      expect(validation.ok).toBe(true);
      if (!validation.ok) {
        throw new Error(validation.errors.join('; '));
      }

      // Fresh solver run: found, and the recorded par matches.
      const fresh = solve(generated.puzzle);
      expect(fresh.status).toBe('found');
      expect(generated.par).toBe(fresh.solution.length);
      expect(generated.metrics.optimalMoves).toBe(generated.par);

      // The recorded metrics are exactly what the scorer derives, and the
      // scorer agrees with the target tier.
      expect(generated.metrics).toEqual(
        scoreSolution(generated.puzzle, generated.solution),
      );
      expect(classifyDifficulty(generated.metrics)).toBe(tier);

      // Id/name stamping.
      expect(generated.puzzle.tier).toBe(tier);
      expect(generated.puzzle.id).toBe(`gen-${tier}-2026-00`);
      expect(generated.puzzle.name).toContain('2026');
      expect(generated.puzzle.rovers).toHaveLength(TIER_ROVER_DEFAULTS[tier]);
    });
  }

  it('stamps sequential ids across a multi-puzzle run', () => {
    const result = generatePuzzles({
      seed: 2026,
      tier: 'beginner',
      count: 3,
    });
    expect(result.puzzles.map((p) => p.puzzle.id)).toEqual([
      'gen-beginner-2026-00',
      'gen-beginner-2026-01',
      'gen-beginner-2026-02',
    ]);
  });

  it('accounts attempts cumulatively', () => {
    const result = generatePuzzles({
      seed: 2026,
      tier: 'intermediate',
      count: 2,
    });
    expect(result.puzzles).toHaveLength(2);
    expect(result.attempts).toBe(result.puzzles[1].attempts);
    expect(result.puzzles[0].attempts).toBeLessThanOrEqual(
      result.puzzles[1].attempts,
    );
    const rejectedTotal = Object.values(result.rejections).reduce(
      (sum, n) => sum + n,
      0,
    );
    expect(rejectedTotal + result.puzzles.length).toBe(result.attempts);
  });
});

describe('MIN_PAR policy', () => {
  it('never accepts a puzzle solvable in one move', () => {
    // Pinned anchor: journey slot 0's seed proposes a par-1 candidate
    // second (under the old rule it was accepted — the trivial one-move
    // puzzle this policy was introduced to remove). It is now rejected as
    // too-easy, and the run lands on a par-2 beginner puzzle instead.
    const result = generatePuzzles({
      seed: journeySeed(0),
      tier: 'beginner',
      count: 1,
    });
    expect(result.complete).toBe(true);
    expect(result.puzzles).toHaveLength(1);
    expect(result.puzzles[0].par).toBe(2);
    expect(result.rejections.tooEasy).toBeGreaterThanOrEqual(1);
  });

  it('keeps every accepted puzzle at par >= MIN_PAR across seeds', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const result = generatePuzzles({ seed, tier: 'beginner', count: 1 });
      expect(result.puzzles).toHaveLength(1);
      expect(result.puzzles[0].par).toBeGreaterThanOrEqual(MIN_PAR);
    }
  });
});

describe('randomCandidate', () => {
  it('always yields schema-legal layouts', () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 300; i++) {
      const roverCount = 2 + (i % 5); // cycles 2..6
      const layout = randomCandidate(rng, roverCount);

      expect(layout.grid).toEqual({ width: 5, height: 5 });
      expect(layout.rovers).toHaveLength(roverCount);

      // Rover ids ascend from 0; cells are distinct and inside the grid.
      const seen = new Set<string>();
      let flagships = 0;
      for (const [index, rover] of layout.rovers.entries()) {
        expect(rover.id).toBe(index);
        expect(rover.x).toBeGreaterThanOrEqual(0);
        expect(rover.x).toBeLessThan(5);
        expect(rover.y).toBeGreaterThanOrEqual(0);
        expect(rover.y).toBeLessThan(5);
        const key = `${rover.x},${rover.y}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        if (rover.flagship === true) {
          flagships += 1;
        }
      }
      expect(flagships).toBe(1);

      // The airlock starts empty: no rover — flagship or support — begins
      // on the entry port cell (2,2) (generator invariant).
      for (const rover of layout.rovers) {
        expect(
          rover.x === 2 && rover.y === 2,
          'no rover may start on the entry port',
        ).toBe(false);
      }
    }
  });
});

describe('generatePuzzles option validation', () => {
  const base = { seed: 1, tier: 'beginner' as PuzzleTier };

  it('rejects invalid options with RangeError', () => {
    expect(() => generatePuzzles({ ...base, seed: 1.5 })).toThrow(RangeError);
    expect(() =>
      generatePuzzles({ ...base, tier: 'bogus' as PuzzleTier }),
    ).toThrow(RangeError);
    expect(() => generatePuzzles({ ...base, count: 0 })).toThrow(RangeError);
    expect(() => generatePuzzles({ ...base, count: 1.5 })).toThrow(RangeError);
    expect(() => generatePuzzles({ ...base, roverCount: 0 })).toThrow(
      RangeError,
    );
    expect(() => generatePuzzles({ ...base, roverCount: 7 })).toThrow(
      RangeError,
    );
    expect(() =>
      generatePuzzles({ ...base, maxCandidates: 0 }),
    ).toThrow(RangeError);
  });

  it('honours an explicit roverCount override', () => {
    const result = generatePuzzles({
      ...base,
      roverCount: 5,
      maxCandidates: 500,
    });
    expect(result.puzzles).toHaveLength(1);
    expect(result.puzzles[0].puzzle.rovers).toHaveLength(5);
  });
});

describe('generatePuzzles failure path', () => {
  it('reports incompleteness when the candidate budget is exhausted', () => {
    // Seed 1's first expert candidate solves but classifies off-tier
    // (pinned anchor: the PRNG stream is deterministic, so this never
    // drifts — re-derive it if randomCandidate changes).
    const result: GenerateResult = generatePuzzles({
      seed: 1,
      tier: 'expert',
      count: 1,
      maxCandidates: 1,
    });
    expect(result.complete).toBe(false);
    expect(result.puzzles).toEqual([]);
    expect(result.attempts).toBe(1);
    expect(result.rejections.offTier).toBe(1);
  });
});
