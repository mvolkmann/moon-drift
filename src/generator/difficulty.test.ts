/**
 * difficulty.ts tests. The classifier is exercised on synthetic metric sets
 * (band boundaries, disjunct precedence, custom thresholds); the metric
 * extraction and state-space walk are verified against hand-computed values
 * on tiny puzzles — no generation involved.
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THRESHOLDS,
  type DifficultyMetrics,
  classifyDifficulty,
  measureStateSpace,
  scoreSolution,
} from './difficulty';
import type { Move, Puzzle as EnginePuzzle } from '../engine/types';

function metrics(
  optimalMoves: number,
  roversEngaged: number,
  repeatMoves = 0,
  avgBranchingOnPath = 5,
): DifficultyMetrics {
  return { optimalMoves, roversEngaged, repeatMoves, avgBranchingOnPath };
}

/**
 * Flagship at (0,2), blocker at (3,2): one east slide rests the flagship on
 * the port (2,2). The start state has exactly two legal moves (flagship
 * east, blocker west) — every other slide jets off the grid.
 */
const dash: EnginePuzzle = {
  id: 'dash',
  name: 'dash',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 3, y: 2 },
  ],
};

/**
 * A real generated advanced puzzle (seed 2026): par 5, solved by two
 * rovers with three repeat repositionings — the flagship moves three times,
 * rover 4 twice. On-path branching averages 4.
 */
const repeatChain: EnginePuzzle = {
  id: 'repeat-chain',
  name: 'repeat-chain',
  tier: 'advanced',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 4, y: 4, flagship: true },
    { id: 1, x: 0, y: 2 },
    { id: 2, x: 2, y: 4 },
    { id: 3, x: 3, y: 1 },
    { id: 4, x: 2, y: 3 },
    { id: 5, x: 2, y: 1 },
  ],
};

const repeatChainSolution: Move[] = [
  { roverId: 0, direction: 'west' },
  { roverId: 0, direction: 'north' },
  { roverId: 4, direction: 'north' },
  { roverId: 4, direction: 'west' },
  { roverId: 0, direction: 'west' },
];

describe('classifyDifficulty', () => {
  it('places low-par, low-engagement puzzles in beginner', () => {
    expect(classifyDifficulty(metrics(1, 1))).toBe('beginner');
    expect(classifyDifficulty(metrics(2, 2, 1))).toBe('beginner');
  });

  it('places tycho-04-shaped puzzles (par 3, one rover engaged) in intermediate', () => {
    expect(classifyDifficulty(metrics(3, 1, 2))).toBe('intermediate');
    expect(classifyDifficulty(metrics(4, 2))).toBe('intermediate');
  });

  it('places par 5-6 in advanced', () => {
    expect(classifyDifficulty(metrics(5, 2))).toBe('advanced');
    expect(classifyDifficulty(metrics(6, 1))).toBe('advanced');
  });

  it('places par beyond the advanced band in expert', () => {
    expect(classifyDifficulty(metrics(7, 1))).toBe('expert');
    expect(classifyDifficulty(metrics(30, 1))).toBe('expert');
  });

  it('lets the coordination disjunct override the par bands', () => {
    // par 5 sits in the advanced band, but 4 engaged rovers with repeats
    // is an expert signature.
    expect(classifyDifficulty(metrics(5, 4, 2))).toBe('expert');
    expect(classifyDifficulty(metrics(6, 4, 3))).toBe('expert');
    // One repeat short of the threshold: stays advanced.
    expect(classifyDifficulty(metrics(5, 4, 1))).toBe('advanced');
  });

  it('rejects metrics that fit no band', () => {
    // par 2 but 4 rovers engaged: above the beginner engagement cap,
    // below the expert repeat threshold.
    expect(classifyDifficulty(metrics(2, 4, 0))).toBeNull();
    // Degenerate: already-won / empty solution.
    expect(classifyDifficulty(metrics(0, 0))).toBeNull();
  });

  it('honours custom thresholds', () => {
    const widened = {
      ...DEFAULT_THRESHOLDS,
      beginnerMaxPar: 5,
      intermediateMinPar: 6,
      intermediateMaxPar: 7,
      advancedMinPar: 8,
      advancedMaxPar: 9,
    };
    expect(classifyDifficulty(metrics(5, 1), widened)).toBe('beginner');
    expect(classifyDifficulty(metrics(10, 1), widened)).toBe('expert');
  });
});

describe('scoreSolution', () => {
  it('scores a one-move win', () => {
    const scored = scoreSolution(dash, [
      { roverId: 0, direction: 'east' },
    ]);
    expect(scored).toEqual({
      optimalMoves: 1,
      roversEngaged: 1,
      repeatMoves: 0,
      // Start state: flagship east (rests on the port) and blocker west
      // (rests at (1,2)) — the only two slides that can come to rest.
      avgBranchingOnPath: 2,
    });
  });

  it('counts repeat repositionings and on-path branching', () => {
    const scored = scoreSolution(repeatChain, repeatChainSolution);
    expect(scored).toEqual({
      optimalMoves: 5,
      roversEngaged: 2,
      repeatMoves: 3,
      // The flagship moves at steps 1, 2 and 5; rover 4 at steps 3 and 4 —
      // three of the five moves reposition an already-moved rover.
      avgBranchingOnPath: 4,
    });
  });

  it('scores an empty solution as degenerate', () => {
    expect(scoreSolution(dash, [])).toEqual({
      optimalMoves: 0,
      roversEngaged: 0,
      repeatMoves: 0,
      avgBranchingOnPath: 0,
    });
  });

  it('throws when a solution step is illegal', () => {
    const badMove: Move = { roverId: 99, direction: 'north' };
    expect(() => scoreSolution(dash, [badMove])).toThrowError(
      /rejected by the engine/,
    );
  });
});

describe('measureStateSpace', () => {
  it('walks the full reachable space of a tiny puzzle', () => {
    // Start state plus two dead ends: after either rover slides, every
    // remaining slide on the board jets off the grid.
    const space = measureStateSpace(dash);
    expect(space.reachableStates).toBe(3);
    // The start state offers the two resting slides.
    expect(space.maxBranching).toBe(2);
    expect(space.complete).toBe(true);
  });

  it('is deterministic', () => {
    expect(measureStateSpace(dash)).toEqual(measureStateSpace(dash));
  });

  it('reports truncation when the state cap is hit', () => {
    const space = measureStateSpace(dash, 1);
    expect(space.reachableStates).toBe(1);
    expect(space.complete).toBe(false);
    // Branching of the start state is still counted before truncation.
    expect(space.maxBranching).toBe(2);
  });
});