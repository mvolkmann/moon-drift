/**
 * tools/generate.ts tests: argument parsing and report formatting. The
 * module's main() is guarded by an import.meta.url check, so importing it
 * here must never execute the CLI.
 */

import { describe, expect, it } from 'vitest';
import type { GenerateResult } from '../src/generator';
import {
  type GenerateArgs,
  formatGenerateReport,
  parseGenerateArgs,
} from './generate';

function expectOk(argv: string[]): GenerateArgs {
  const parsed = parseGenerateArgs(argv);
  if (!parsed.ok) {
    throw new Error(`expected ok, got: ${parsed.message}`);
  }
  return parsed.args;
}

describe('parseGenerateArgs', () => {
  it('parses a minimal valid invocation with tier defaults', () => {
    const args = expectOk(['--seed', '42', '--tier', 'beginner']);
    expect(args).toEqual({
      seed: 42,
      tier: 'beginner',
      count: 1,
      roverCount: 3, // TIER_ROVER_DEFAULTS.beginner
      maxCandidates: 2000,
      outDir: null,
      force: false,
    });
  });

  it('uses the dense-rover default for expert', () => {
    // Under blocker-only movement depth scales with density: expert
    // layouts carry the maximum six rovers.
    expect(expectOk(['--seed', '1', '--tier', 'expert']).roverCount).toBe(6);
  });

  it('parses all optional flags', () => {
    const args = expectOk([
      '--seed',
      '7',
      '--tier',
      'advanced',
      '--count',
      '4',
      '--rovers',
      '5',
      '--max-candidates',
      '100',
      '--out',
      'dist-puzzles',
      '--force',
    ]);
    expect(args).toEqual({
      seed: 7,
      tier: 'advanced',
      count: 4,
      roverCount: 5,
      maxCandidates: 100,
      outDir: 'dist-puzzles',
      force: true,
    });
  });

  it('requires --seed and --tier', () => {
    const noSeed = parseGenerateArgs(['--tier', 'beginner']);
    expect(noSeed.ok).toBe(false);
    expect(noSeed.ok === false && noSeed.message).toContain('--seed');

    const noTier = parseGenerateArgs(['--seed', '1']);
    expect(noTier.ok).toBe(false);
    expect(noTier.ok === false && noTier.message).toContain('--tier');
  });

  it('rejects unknown tiers, non-integer and negative values', () => {
    const badTier = parseGenerateArgs(['--seed', '1', '--tier', 'bogus']);
    expect(badTier.ok === false && badTier.message).toContain('unknown tier');

    const badSeed = parseGenerateArgs(['--seed', 'abc', '--tier', 'beginner']);
    expect(badSeed.ok === false && badSeed.message).toContain(
      '--seed must be an integer',
    );

    const negative = parseGenerateArgs(['--seed', '-1', '--tier', 'beginner']);
    expect(negative.ok === false).toBe(true);

    const zeroCount = parseGenerateArgs([
      '--seed',
      '1',
      '--tier',
      'beginner',
      '--count',
      '0',
    ]);
    expect(zeroCount.ok === false && zeroCount.message).toContain('--count');
  });

  it('rejects more rovers than the packed state can hold', () => {
    const tooMany = parseGenerateArgs([
      '--seed',
      '1',
      '--tier',
      'beginner',
      '--rovers',
      '7',
    ]);
    expect(tooMany.ok === false && tooMany.message).toContain('--rovers');
  });

  it('rejects flags without values and stray positionals', () => {
    const dangling = parseGenerateArgs(['--seed']);
    expect(dangling.ok === false && dangling.message).toContain(
      'requires a value',
    );

    const positional = parseGenerateArgs(['oops', '--seed', '1', '--tier', 'beginner']);
    expect(positional.ok === false && positional.message).toContain(
      'unexpected argument',
    );
  });

  it('treats --help as a zero-exit request', () => {
    const help = parseGenerateArgs(['--help']);
    expect(help.ok).toBe(false);
    expect(help.ok === false && help.help).toBe(true);
    expect(help.ok === false && help.message).toContain('Usage');
  });
});

describe('formatGenerateReport', () => {
  const result: GenerateResult = {
    puzzles: [
      {
        puzzle: {
          id: 'gen-expert-9-00',
          name: 'Generated expert #9.0',
          tier: 'expert',
          grid: { width: 5, height: 5 },
          rovers: [
            { id: 0, x: 0, y: 0, flagship: true },
            { id: 1, x: 4, y: 4 },
          ],
        },
        par: 3,
        solution: [
          { roverId: 0, direction: 'north' },
          { roverId: 1, direction: 'east' },
          { roverId: 0, direction: 'south' },
        ],
        metrics: {
          optimalMoves: 3,
          roversEngaged: 2,
          repeatMoves: 1,
          avgBranchingOnPath: 4.5,
        },
        attempts: 10,
      },
    ],
    complete: true,
    attempts: 12,
    rejections: {
      unsolvable: 1,
      truncated: 0,
      alreadyWon: 0,
      tooEasy: 0,
      offTier: 10,
    },
  };

  it('summarises puzzles, solutions, and rejections', () => {
    const report = formatGenerateReport(result);
    expect(report).toContain('gen-expert-9-00');
    expect(report).toContain('par 3');
    expect(report).toContain('engaged 2');
    expect(report).toContain('repeats 1');
    expect(report).toContain('avgBranch 4.5');
    expect(report).toContain('r0:N r1:E r0:S');
    expect(report).toContain('attempts: 12');
    expect(report).toContain('1 unsolvable');
    expect(report).toContain('0 too-easy');
    expect(report).toContain('10 off-tier');
    expect(report).not.toContain('WARNING');
  });

  it('warns when the run was incomplete', () => {
    const report = formatGenerateReport({ ...result, complete: false });
    expect(report).toContain('WARNING');
  });
});
