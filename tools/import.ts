/**
 * import CLI — `pnpm puzzle:import --id <id> --name <name> --tier <tier> --rovers <json>`
 *
 * Imports a hand-authored layout (e.g. transcribed from a physical Lunar
 * Lockout card) into the committed collection: validates against the
 * schema, proves solvability with the BFS solver, records the optimal par,
 * writes `src/data/puzzles/<id>.json`, and registers the file in
 * `src/data/collection.ts`. The pure pieces (`parseImportArgs`,
 * `registerInCollection`, `formatImportReport`) are exported so they can be
 * unit-tested.
 *
 * Par policy: like the generator, an imported puzzle must not be trivial —
 * the optimal solution must be at least `--min-par` moves (default
 * `MIN_PAR`); use `--min-par 0` to accept a one-move layout.
 *
 * Exit codes: 0 success (or `--help`); 1 invalid usage, schema rejection,
 * unsolvable layout, par below the minimum, overwrite refusal, or a
 * collection file that does not match the expected shape.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validatePuzzle } from '../src/data/schema';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  PUZZLE_TIERS,
  type Puzzle,
  type PuzzleTier,
} from '../src/engine/types';
import { MIN_PAR } from '../src/generator/generate';
import { solve } from '../src/solver/solver';

export interface ImportArgs {
  id: string;
  name: string;
  tier: PuzzleTier;
  /** Raw `--rovers` value, already JSON-parsed; element checks live in the schema. */
  rovers: unknown;
  minPar: number;
  outDir: string | null;
  force: boolean;
}

export type ParsedArgs =
  | { ok: true; args: ImportArgs }
  | { ok: false; message: string; help?: boolean };

const USAGE = `Usage: pnpm puzzle:import --id <id> --name <name> --tier <tier> --rovers <json> [options]

Options:
  --id <id>          puzzle id, e.g. lunar-23 (required)
  --name <name>      display name (required)
  --tier <tier>      ${PUZZLE_TIERS.join(' | ')} (required)
  --rovers <json>    JSON array of {id,x,y,flagship?} (required)
  --min-par <n>      reject layouts optimal in fewer than n moves (default ${MIN_PAR})
  --out <dir>        write <id>.json elsewhere (default src/data/puzzles)
  --force            overwrite an existing <id>.json
  --help             show this help`;

function fail(message: string, help = false): ParsedArgs {
  return { ok: false, message: help ? message : `${message}\n\n${USAGE}`, help };
}

/** Parse CLI argv (without the node/tsx prefix). Pure — testable. */
export function parseImportArgs(argv: string[]): ParsedArgs {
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

  const id = values.get('id');
  if (id === undefined || id.length === 0) {
    return fail('--id is required');
  }
  const name = values.get('name');
  if (name === undefined || name.length === 0) {
    return fail('--name is required');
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

  const roversRaw = values.get('rovers');
  if (roversRaw === undefined) {
    return fail('--rovers is required');
  }
  let rovers: unknown;
  try {
    rovers = JSON.parse(roversRaw);
  } catch {
    return fail('--rovers must be valid JSON');
  }
  if (!Array.isArray(rovers)) {
    return fail('--rovers must be a JSON array');
  }

  const minParRaw = values.get('min-par');
  let minPar = MIN_PAR;
  if (minParRaw !== undefined) {
    const parsed = Number(minParRaw);
    if (!Number.isInteger(parsed) || parsed < 0) {
      return fail('--min-par must be an integer >= 0');
    }
    minPar = parsed;
  }

  const outDir = values.get('out') ?? null;

  return { ok: true, args: { id, name, tier, rovers, minPar, outDir, force } };
}

/**
 * JS identifier for a puzzle id (`lunar-23` → `lunar23`), used as the
 * import binding in collection.ts. Falls back to a `puzzle` prefix when the
 * id starts with a digit.
 */
export function toIdentifier(id: string): string {
  const parts = id.split(/[^a-zA-Z0-9]+/).filter((part) => part.length > 0);
  if (parts.length === 0) {
    return 'puzzle';
  }
  const identifier = parts
    .map((part, index) =>
      index === 0 ? part : part[0].toUpperCase() + part.slice(1),
    )
    .join('');
  return /^\d/.test(identifier) ? `puzzle${identifier}` : identifier;
}

export type RegisterResult =
  | { ok: true; value: string }
  | { ok: false; message: string };

/**
 * Add the import binding and the RAW_PUZZLES entry for `id` to the source of
 * collection.ts. Pure — the CLI applies the returned text; tests exercise
 * the transformation directly.
 */
export function registerInCollection(source: string, id: string): RegisterResult {
  if (source.includes(`from './puzzles/${id}.json'`)) {
    return { ok: false, message: `${id} is already registered in the collection` };
  }
  const identifier = toIdentifier(id);
  if (new RegExp(`\\b${identifier}\\b`).test(source)) {
    return {
      ok: false,
      message: `identifier "${identifier}" (from id "${id}") already appears in collection.ts`,
    };
  }

  const importLine = `import ${identifier} from './puzzles/${id}.json';`;
  const importRe = /^import\s+\w+\s+from\s+'\.\/puzzles\/[^']+\.json';$/gm;
  const imports = [...source.matchAll(importRe)];
  if (imports.length === 0) {
    return {
      ok: false,
      message: `collection.ts has no puzzle imports to anchor on; add manually:\n  ${importLine}`,
    };
  }
  const lastImport = imports[imports.length - 1];
  const anchor = (lastImport.index ?? 0) + lastImport[0].length;
  let updated =
    source.slice(0, anchor) + '\n' + importLine + source.slice(anchor);

  const freezeRe = /Object\.freeze\(\[([^\]]*)\]\)/;
  const freeze = updated.match(freezeRe);
  if (freeze === null) {
    return {
      ok: false,
      message:
        'collection.ts has no RAW_PUZZLES Object.freeze([...]) to extend; add the identifier manually',
    };
  }
  const existing = freeze[1].trim();
  updated = updated.replace(
    freezeRe,
    `Object.freeze([${existing.length > 0 ? `${existing}, ` : ''}${identifier}])`,
  );

  return { ok: true, value: updated };
}

export interface ImportReport {
  puzzle: Puzzle;
  par: number;
  solution: { roverId: number; direction: string }[];
  explored: number;
}

/** Human-readable summary of an import run. Pure — testable. */
export function formatImportReport(report: ImportReport): string {
  const { puzzle, par, solution, explored } = report;
  const lines = [
    `${puzzle.id}  "${puzzle.name}"  tier ${puzzle.tier}  par ${par}  explored ${explored}`,
  ];
  const moves = solution
    .map((move) => `r${move.roverId}:${move.direction[0].toUpperCase()}`)
    .join(' ');
  lines.push(`  solution: ${moves}`);
  return lines.join('\n');
}

function run(argv: string[]): number {
  const parsed = parseImportArgs(argv);
  if (!parsed.ok) {
    process.stderr.write(parsed.message + '\n');
    return parsed.help ? 0 : 1;
  }

  const { args } = parsed;
  const puzzle: Puzzle = {
    id: args.id,
    name: args.name,
    tier: args.tier,
    grid: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
    rovers: args.rovers as Puzzle['rovers'],
  };

  const validated = validatePuzzle(puzzle);
  if (!validated.ok) {
    process.stderr.write(
      `puzzle failed validation:\n  ${validated.errors.join('\n  ')}\n`,
    );
    return 1;
  }

  // Clean, committed shape: rovers sorted by id, `flagship` only when true.
  const rovers = [...validated.value.rovers]
    .sort((a, b) => a.id - b.id)
    .map(({ id, x, y, flagship }) =>
      flagship === true ? { id, x, y, flagship: true } : { id, x, y },
    );
  const committed: Puzzle = {
    id: validated.value.id,
    name: validated.value.name,
    tier: validated.value.tier,
    grid: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
    rovers,
  };

  const result = solve(committed);
  if (result.status !== 'found') {
    process.stderr.write(
      `layout is not solvable as specified (solver status: ${result.status})\n`,
    );
    return 1;
  }
  const par = result.solution.length;
  if (par < args.minPar) {
    process.stderr.write(
      `par ${par} is below the minimum of ${args.minPar} — puzzles must not ` +
        `be trivial (use --min-par 0 to accept anyway)\n`,
    );
    return 1;
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = args.outDir !== null ? resolve(args.outDir) : resolve(here, '..', 'src', 'data', 'puzzles');
  const collectionFile = resolve(here, '..', 'src', 'data', 'collection.ts');

  // Prove the collection edit is possible before touching the filesystem.
  const collectionSource = readFileSync(collectionFile, 'utf8');
  const registered = registerInCollection(collectionSource, args.id);
  if (!registered.ok) {
    process.stderr.write(`${registered.message}\n`);
    return 1;
  }

  const target = `${outDir}/${args.id}.json`;
  if (!args.force && existsSync(target)) {
    process.stderr.write(`refusing to overwrite existing file (use --force): ${target}\n`);
    return 1;
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(target, JSON.stringify(committed, null, 2) + '\n');
  writeFileSync(collectionFile, registered.value);

  // The written file must re-validate — cheap insurance against a bad write.
  const recheck = validatePuzzle(JSON.parse(readFileSync(target, 'utf8')));
  if (!recheck.ok) {
    process.stderr.write(
      `written file failed validation:\n  ${recheck.errors.join('\n  ')}\n`,
    );
    return 1;
  }

  process.stdout.write(
    formatImportReport({
      puzzle: committed,
      par,
      solution: result.solution,
      explored: result.explored,
    }) + `\nwrote ${target}\nregistered in src/data/collection.ts\n`,
  );
  return 0;
}

// Only run when executed directly (tsx/pnpm), not when imported by tests.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  process.exitCode = run(process.argv.slice(2));
}