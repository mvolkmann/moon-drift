/**
 * generate CLI — `pnpm generate --seed <n> --tier <tier> [...]`
 *
 * Generates solver-verified puzzles for a tier (PLAN.md §4.6). The heavy
 * lifting lives in `src/generator/`; this file only parses flags, runs the
 * generator, and handles I/O. The pure pieces (`parseGenerateArgs`,
 * `formatGenerateReport`) are exported so they can be unit-tested.
 *
 * Output modes:
 * - default: puzzle JSON (one pretty-printed block per puzzle) on stdout,
 *   human report on stderr — pipeable into files.
 * - `--out <dir>`: writes `<id>.json` per puzzle and prints the report on
 *   stdout. Refuses to overwrite existing files unless `--force`.
 *
 * Exit codes: 0 success (or `--help`); 1 invalid usage, candidate-budget
 * failure, or overwrite refusal.
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MAX_ROVERS, PUZZLE_TIERS, type PuzzleTier } from '../src/engine/types';
import {
  DEFAULT_MAX_CANDIDATES,
  type GenerateResult,
  TIER_ROVER_DEFAULTS,
  generatePuzzles,
} from '../src/generator';

export interface GenerateArgs {
  seed: number;
  tier: PuzzleTier;
  count: number;
  roverCount: number;
  maxCandidates: number;
  outDir: string | null;
  force: boolean;
}

export type ParsedArgs =
  | { ok: true; args: GenerateArgs }
  | { ok: false; message: string; help?: boolean };

const USAGE = `Usage: pnpm generate --seed <n> --tier <tier> [options]

Options:
  --seed <n>             PRNG seed, integer >= 0 (required; same seed regenerates)
  --tier <tier>          ${PUZZLE_TIERS.join(' | ')} (required)
  --count <k>            puzzles to produce (default 1)
  --rovers <n>           rovers per candidate (default: tier default)
  --max-candidates <n>   candidate budget per puzzle (default ${DEFAULT_MAX_CANDIDATES})
  --out <dir>            write <id>.json files into <dir> (instead of stdout)
  --force                overwrite existing files when using --out
  --help                 show this help`;

function parseIntegerFlag(
  value: string | undefined,
  name: string,
  min: number,
): number | string {
  if (value === undefined) {
    return `${name} requires a value`;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) {
    return `${name} must be an integer >= ${min}`;
  }
  return parsed;
}

function fail(message: string, help = false): ParsedArgs {
  return { ok: false, message: help ? message : `${message}\n\n${USAGE}`, help };
}

/** Parse CLI argv (without the node/tsx prefix). Pure — testable. */
export function parseGenerateArgs(argv: string[]): ParsedArgs {
  const values = new Map<string, string>();
  let help = false;
  let force = false;
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      help = true;
    } else if (token === '--force') {
      force = true;
    } else if (token.startsWith('--')) {
      const name = token.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        return fail(`${token} requires a value`);
      }
      values.set(name, value);
      i += 1;
    } else {
      return fail(`unexpected argument: ${token}`);
    }
  }
  if (help) {
    return { ok: false, message: USAGE, help: true };
  }

  const seedRaw = values.get('seed');
  if (seedRaw === undefined) {
    return fail('--seed is required');
  }
  const seed = parseIntegerFlag(seedRaw, '--seed', 0);
  if (typeof seed === 'string') {
    return fail(seed);
  }

  const tierRaw = values.get('tier');
  if (tierRaw === undefined) {
    return fail('--tier is required');
  }
  if (!PUZZLE_TIERS.includes(tierRaw as PuzzleTier)) {
    return fail(
      `unknown tier: ${tierRaw} (expected ${PUZZLE_TIERS.join(', ')})`,
    );
  }
  const tier = tierRaw as PuzzleTier;

  const countRaw = values.get('count');
  const count =
    countRaw === undefined ? 1 : parseIntegerFlag(countRaw, '--count', 1);
  if (typeof count === 'string') {
    return fail(count);
  }

  const roversRaw = values.get('rovers');
  const roverCount =
    roversRaw === undefined
      ? TIER_ROVER_DEFAULTS[tier]
      : parseIntegerFlag(roversRaw, '--rovers', 1);
  if (typeof roverCount === 'string') {
    return fail(roverCount);
  }
  if (roverCount > MAX_ROVERS) {
    return fail(`--rovers must be at most ${MAX_ROVERS}`);
  }

  const maxRaw = values.get('max-candidates');
  const maxCandidates =
    maxRaw === undefined
      ? DEFAULT_MAX_CANDIDATES
      : parseIntegerFlag(maxRaw, '--max-candidates', 1);
  if (typeof maxCandidates === 'string') {
    return fail(maxCandidates);
  }

  const outDir = values.get('out') ?? null;

  return {
    ok: true,
    args: { seed, tier, count, roverCount, maxCandidates, outDir, force },
  };
}

/** Human-readable summary of a generation run. Pure — testable. */
export function formatGenerateReport(result: GenerateResult): string {
  const lines: string[] = [];
  for (const generated of result.puzzles) {
    const { puzzle, par, metrics, attempts } = generated;
    lines.push(
      `${puzzle.id}  "${puzzle.name}"  par ${par}  engaged ${metrics.roversEngaged}  ` +
        `repeats ${metrics.repeatMoves}  avgBranch ${metrics.avgBranchingOnPath.toFixed(1)}  ` +
        `(${attempts} attempts)`,
    );
    const moves = generated.solution
      .map((move) => `r${move.roverId}:${move.direction[0].toUpperCase()}`)
      .join(' ');
    lines.push(`  solution: ${moves}`);
  }
  const { unsolvable, truncated, alreadyWon, tooEasy, offTier } =
    result.rejections;
  lines.push(
    `attempts: ${result.attempts} | rejected: ${unsolvable} unsolvable, ` +
      `${truncated} truncated, ${alreadyWon} already-won, ` +
      `${tooEasy} too-easy, ${offTier} off-tier`,
  );
  if (!result.complete) {
    lines.push(
      `WARNING: candidate budget exhausted — produced ${result.puzzles.length} puzzle(s), not all requested`,
    );
  }
  return lines.join('\n');
}

function run(argv: string[]): number {
  const parsed = parseGenerateArgs(argv);
  if (!parsed.ok) {
    process.stderr.write(parsed.message + '\n');
    return parsed.help ? 0 : 1;
  }

  const { args } = parsed;
  let result: GenerateResult;
  try {
    result = generatePuzzles({
      seed: args.seed,
      tier: args.tier,
      count: args.count,
      roverCount: args.roverCount,
      maxCandidates: args.maxCandidates,
    });
  } catch (error) {
    process.stderr.write(`generation failed: ${String(error)}\n`);
    return 1;
  }

  if (args.outDir !== null) {
    const dir = resolve(args.outDir);
    const targets = result.puzzles.map(
      (generated) => `${dir}/${generated.puzzle.id}.json`,
    );
    if (!args.force) {
      const existing = targets.filter((target) => existsSync(target));
      if (existing.length > 0) {
        process.stderr.write(
          `refusing to overwrite existing files (use --force):\n  ${existing.join('\n  ')}\n`,
        );
        return 1;
      }
    }
    mkdirSync(dir, { recursive: true });
    for (const generated of result.puzzles) {
      const file = `${dir}/${generated.puzzle.id}.json`;
      writeFileSync(file, JSON.stringify(generated.puzzle, null, 2) + '\n');
    }
    process.stdout.write(
      formatGenerateReport(result) +
        `\nwrote ${result.puzzles.length} file(s) to ${dir}\n`,
    );
  } else {
    for (const generated of result.puzzles) {
      process.stdout.write(JSON.stringify(generated.puzzle, null, 2) + '\n');
    }
    process.stderr.write(formatGenerateReport(result) + '\n');
  }

  return result.complete ? 0 : 1;
}

// Only run when executed directly (tsx/pnpm), not when imported by tests.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  process.exitCode = run(process.argv.slice(2));
}
