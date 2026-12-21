/**
 * Tests for the solver CLI's pure pieces (src/dev/solver-cli.ts).
 * The `main()` entrypoint is not exercised here; it is a thin argv wrapper
 * smoke-tested manually via `pnpm solve`.
 */

import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../engine/types';
import { loadPuzzle } from '../data/collection';
import { solve } from '../solver/solver';
import { formatSolveReport, replaySolution } from './solver-cli';

/** One-move puzzle: the goal is found while expanding the root. */
const tiny: Puzzle = {
  id: 'test-tiny',
  name: 'Tiny',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 3, y: 2 },
  ],
};

/** Two-move puzzle: truncation limits are reachable (the root never wins). */
const twoMove: Puzzle = {
  id: 'test-two-move',
  name: 'Two Move',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 2, y: 0, flagship: true },
    { id: 1, x: 0, y: 3 },
    { id: 2, x: 3, y: 3 },
  ],
};

describe('solver-cli', () => {
  it('replays a found solution through Game', () => {
    const result = solve(tiny);
    expect(result.status).toBe('found');
    expect(replaySolution(tiny, result)).toBe(true);
  });

  it('does not replay non-found results', () => {
    const truncated = solve(twoMove, { maxNodes: 1 });
    expect(truncated.status).toBe('node-limit');
    expect(replaySolution(twoMove, truncated)).toBe(false);
    const found = solve(twoMove);
    expect(found.status).toBe('found');
    expect(replaySolution(twoMove, found)).toBe(true);
  });

  it('formats a found report with moves and replay status', () => {
    const result = solve(tiny);
    const report = formatSolveReport(tiny, result, replaySolution(tiny, result));
    expect(report).toContain('test-tiny — Tiny (beginner)');
    expect(report).toContain('status: found');
    expect(report).toContain('optimal solution (1 moves):');
    expect(report).toContain('1. rover 0 east');
    expect(report).toContain('replay via Game: OK (won)');
  });

  it('formats a truncated report without a solution section', () => {
    const result = solve(twoMove, { maxNodes: 1 });
    const report = formatSolveReport(twoMove, result, false);
    expect(report).toContain('status: node-limit');
    expect(report).not.toContain('optimal solution');
  });

  it('replays the committed tycho-04 solution end to end', () => {
    const tycho = loadPuzzle('tycho-04');
    expect(tycho).toBeDefined();
    if (tycho === undefined) {
      throw new Error('tycho-04 missing from the collection');
    }
    const result = solve(tycho);
    expect(result.status).toBe('found');
    expect(replaySolution(tycho, result)).toBe(true);
  });
});