/**
 * tools/import.ts tests: argument parsing, collection registration, and
 * report formatting. The module's main() is guarded by an import.meta.url
 * check, so importing it here must never execute the CLI.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  type ImportArgs,
  formatImportReport,
  parseImportArgs,
  registerInCollection,
  toIdentifier,
} from './import';

const ROVERS = '[{"id":0,"x":1,"y":4,"flagship":true},{"id":1,"x":1,"y":0}]';

function expectOk(argv: string[]): ImportArgs {
  const parsed = parseImportArgs(argv);
  if (!parsed.ok) {
    throw new Error(`expected ok, got: ${parsed.message}`);
  }
  return parsed.args;
}

describe('parseImportArgs', () => {
  it('parses a minimal valid invocation', () => {
    const args = expectOk([
      '--id',
      'lunar-23',
      '--name',
      'Lunar Lockout 23',
      '--tier',
      'advanced',
      '--rovers',
      ROVERS,
    ]);
    expect(args.id).toBe('lunar-23');
    expect(args.name).toBe('Lunar Lockout 23');
    expect(args.tier).toBe('advanced');
    expect(args.rovers).toEqual(JSON.parse(ROVERS));
    expect(args.minPar).toBe(2); // MIN_PAR default
    expect(args.outDir).toBeNull();
    expect(args.force).toBe(false);
  });

  it('parses all optional flags', () => {
    const args = expectOk([
      '--id',
      'a',
      '--name',
      'A',
      '--tier',
      'beginner',
      '--rovers',
      ROVERS,
      '--min-par',
      '0',
      '--out',
      'dist-puzzles',
      '--force',
    ]);
    expect(args.minPar).toBe(0);
    expect(args.outDir).toBe('dist-puzzles');
    expect(args.force).toBe(true);
  });

  it('requires --id, --name, --tier and --rovers', () => {
    const base = ['--rovers', ROVERS];
    const noId = parseImportArgs([...base, '--name', 'A', '--tier', 'beginner']);
    expect(noId.ok === false && noId.message).toContain('--id');

    const noName = parseImportArgs([...base, '--id', 'a', '--tier', 'beginner']);
    expect(noName.ok === false && noName.message).toContain('--name');

    const noTier = parseImportArgs([...base, '--id', 'a', '--name', 'A']);
    expect(noTier.ok === false && noTier.message).toContain('--tier');

    const noRovers = parseImportArgs(['--id', 'a', '--name', 'A', '--tier', 'beginner']);
    expect(noRovers.ok === false && noRovers.message).toContain('--rovers');
  });

  it('rejects unknown tiers and malformed rovers JSON', () => {
    const badTier = parseImportArgs([
      '--id',
      'a',
      '--name',
      'A',
      '--tier',
      'bogus',
      '--rovers',
      ROVERS,
    ]);
    expect(badTier.ok === false && badTier.message).toContain('unknown tier');

    const badJson = parseImportArgs([
      '--id',
      'a',
      '--name',
      'A',
      '--tier',
      'beginner',
      '--rovers',
      '{oops',
    ]);
    expect(badJson.ok === false && badJson.message).toContain('valid JSON');

    const notArray = parseImportArgs([
      '--id',
      'a',
      '--name',
      'A',
      '--tier',
      'beginner',
      '--rovers',
      '{"id":0}',
    ]);
    expect(notArray.ok === false && notArray.message).toContain('JSON array');
  });

  it('rejects a negative --min-par and stray positionals', () => {
    const negative = parseImportArgs([
      '--id',
      'a',
      '--name',
      'A',
      '--tier',
      'beginner',
      '--rovers',
      ROVERS,
      '--min-par',
      '-1',
    ]);
    expect(negative.ok === false && negative.message).toContain('--min-par');

    const positional = parseImportArgs(['oops', '--id', 'a']);
    expect(positional.ok === false && positional.message).toContain('unexpected argument');
  });

  it('treats --help as a zero-exit request', () => {
    const help = parseImportArgs(['--help']);
    expect(help.ok).toBe(false);
    expect(help.ok === false && help.help).toBe(true);
    expect(help.ok === false && help.message).toContain('Usage');
  });
});

describe('toIdentifier', () => {
  it('camel-cases dashed ids', () => {
    expect(toIdentifier('lunar-23')).toBe('lunar23');
    expect(toIdentifier('tycho-04')).toBe('tycho04');
  });

  it('prefixes ids that would start with a digit', () => {
    expect(toIdentifier('23-card')).toBe('puzzle23Card');
  });
});

describe('registerInCollection', () => {
  const source = [
    "import type { Puzzle } from '../engine/types';",
    "import tycho04 from './puzzles/tycho-04.json';",
    "import { validatePuzzle } from './schema';",
    '',
    'export const RAW_PUZZLES: readonly unknown[] = Object.freeze([tycho04]);',
    '',
  ].join('\n');

  it('adds the import line and the collection entry', () => {
    const result = registerInCollection(source, 'lunar-23');
    if (!result.ok) {
      throw new Error(result.message);
    }
    expect(result.value).toContain("import lunar23 from './puzzles/lunar-23.json';");
    expect(result.value).toContain('Object.freeze([tycho04, lunar23])');
    // The import must sit with the other puzzle imports, before the loader.
    expect(result.value.indexOf('lunar23')).toBeLessThan(
      result.value.indexOf('RAW_PUZZLES'),
    );
  });

  it('handles an empty collection list', () => {
    const empty = source.replace('[tycho04]', '[]');
    const result = registerInCollection(empty, 'lunar-23');
    if (!result.ok) {
      throw new Error(result.message);
    }
    expect(result.value).toContain('Object.freeze([lunar23])');
  });

  it('refuses a duplicate id', () => {
    const result = registerInCollection(source, 'tycho-04');
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toContain('already registered');
  });

  it('refuses when the identifier would clash', () => {
    const result = registerInCollection(source, 'tycho');
    expect(result.ok === false && result.message).toContain('already appears');
  });

  it('refuses a source without the expected shapes', () => {
    const noImports = registerInCollection('const x = 1;', 'lunar-23');
    expect(noImports.ok === false && noImports.message).toContain('manually');

    const noFreeze = registerInCollection(
      source.replace('Object.freeze([tycho04])', '[] as unknown[]'),
      'lunar-23',
    );
    expect(noFreeze.ok === false && noFreeze.message).toContain('manually');
  });

  it('the real collection.ts extends cleanly', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const real = readFileSync(resolve(here, '../src/data/collection.ts'), 'utf8');
    const result = registerInCollection(real, 'brand-new-1');
    if (!result.ok) {
      throw new Error(result.message);
    }
    expect(result.value).toContain("import brandNew1 from './puzzles/brand-new-1.json';");
  });
});

describe('formatImportReport', () => {
  it('summarises puzzle, par and solution', () => {
    const report = formatImportReport({
      puzzle: {
        id: 'lunar-23',
        name: 'Lunar Lockout 23',
        tier: 'advanced',
        grid: { width: 5, height: 5 },
        rovers: [{ id: 0, x: 1, y: 4, flagship: true }],
      },
      par: 3,
      solution: [
        { roverId: 0, direction: 'north' },
        { roverId: 1, direction: 'east' },
        { roverId: 0, direction: 'south' },
      ],
      explored: 1234,
    });
    expect(report).toContain('lunar-23');
    expect(report).toContain('tier advanced');
    expect(report).toContain('par 3');
    expect(report).toContain('r0:N r1:E r0:S');
  });
});