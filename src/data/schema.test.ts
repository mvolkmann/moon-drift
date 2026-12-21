import { describe, expect, it } from 'vitest';
import { validatePuzzle } from './schema';

function validPuzzle(): Record<string, unknown> {
  return {
    id: 'test-01',
    name: 'Test Puzzle',
    tier: 'beginner',
    grid: { width: 5, height: 5 },
    rovers: [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0 },
    ],
  };
}

function expectInvalid(input: unknown): string[] {
  const result = validatePuzzle(input);
  if (result.ok) {
    throw new Error('expected the puzzle to be rejected, but it validated');
  }
  expect(result.errors.length).toBeGreaterThan(0);
  return result.errors;
}

describe('validatePuzzle', () => {
  it('accepts a well-formed puzzle', () => {
    const result = validatePuzzle(validPuzzle());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe('test-01');
      expect(result.value.rovers).toHaveLength(2);
    }
  });

  it('accepts rovers without an explicit flagship flag on non-flagship rovers', () => {
    const puzzle = validPuzzle();
    puzzle.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0, flagship: false },
    ];
    expect(validatePuzzle(puzzle).ok).toBe(true);
  });

  it('rejects non-object input', () => {
    expectInvalid(null);
    expectInvalid(42);
    expectInvalid('puzzle');
    expectInvalid([]);
  });

  it('rejects a missing or empty id', () => {
    const puzzle = validPuzzle();
    delete puzzle.id;
    expectInvalid(puzzle);
    const empty = validPuzzle();
    empty.id = '';
    expectInvalid(empty);
  });

  it('rejects a missing or empty name', () => {
    const puzzle = validPuzzle();
    delete puzzle.name;
    expectInvalid(puzzle);
  });

  it('rejects an unknown tier', () => {
    const puzzle = validPuzzle();
    puzzle.tier = 'nightmare';
    expect(expectInvalid(puzzle).some((e) => e.includes('tier'))).toBe(true);
  });

  it('rejects grids other than 5x5', () => {
    const puzzle = validPuzzle();
    puzzle.grid = { width: 4, height: 5 };
    expectInvalid(puzzle);
    const missing = validPuzzle();
    delete missing.grid;
    expectInvalid(missing);
  });

  it('rejects a stale exit field — the entry port is fixed at the grid centre', () => {
    const puzzle = validPuzzle();
    puzzle.exit = { x: 4, y: 2 };
    expect(expectInvalid(puzzle).some((e) => e.includes('exit'))).toBe(true);
  });

  it('rejects an empty or oversized rover list', () => {
    const empty = validPuzzle();
    empty.rovers = [];
    expectInvalid(empty);
    const seven = validPuzzle();
    seven.rovers = [
      { id: 0, x: 0, y: 0, flagship: true },
      { id: 1, x: 1, y: 0 },
      { id: 2, x: 2, y: 0 },
      { id: 3, x: 3, y: 0 },
      { id: 4, x: 4, y: 0 },
      { id: 5, x: 0, y: 1 },
      { id: 6, x: 1, y: 1 },
    ];
    expectInvalid(seven);
  });

  it('rejects duplicate rover ids', () => {
    const puzzle = validPuzzle();
    puzzle.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 0, x: 3, y: 0 },
    ];
    expect(expectInvalid(puzzle).some((e) => e.includes('duplicate'))).toBe(true);
  });

  it('rejects overlapping rovers', () => {
    const puzzle = validPuzzle();
    puzzle.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 1, y: 1 },
    ];
    expect(expectInvalid(puzzle).some((e) => e.includes('overlap'))).toBe(true);
  });

  it('requires exactly one flagship', () => {
    const none = validPuzzle();
    none.rovers = [
      { id: 0, x: 1, y: 1 },
      { id: 1, x: 3, y: 0 },
    ];
    expect(expectInvalid(none).some((e) => e.includes('flagship'))).toBe(true);

    const two = validPuzzle();
    two.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0, flagship: true },
    ];
    expect(expectInvalid(two).some((e) => e.includes('flagship'))).toBe(true);
  });

  it('rejects a flagship starting on the entry port (grid centre)', () => {
    const puzzle = validPuzzle();
    puzzle.rovers = [
      { id: 0, x: 2, y: 2, flagship: true },
      { id: 1, x: 3, y: 0 },
    ];
    expect(expectInvalid(puzzle).some((e) => e.includes('entry port'))).toBe(true);
  });

  it('rejects a support rover starting on the entry port (grid centre)', () => {
    // The airlock starts empty: only mid-game rests on the port are legal.
    const puzzle = validPuzzle();
    puzzle.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 2, y: 2 },
    ];
    expect(expectInvalid(puzzle).some((e) => e.includes('entry port'))).toBe(
      true,
    );
  });

  it('rejects invalid rover fields', () => {
    const negativeId = validPuzzle();
    negativeId.rovers = [
      { id: -1, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 0 },
    ];
    expectInvalid(negativeId);

    const fractional = validPuzzle();
    fractional.rovers = [
      { id: 0, x: 1.5, y: 1, flagship: true },
      { id: 1, x: 3, y: 0 },
    ];
    expectInvalid(fractional);

    const outside = validPuzzle();
    outside.rovers = [
      { id: 0, x: 1, y: 1, flagship: true },
      { id: 1, x: 3, y: 5 },
    ];
    expectInvalid(outside);

    const badFlagship = validPuzzle();
    badFlagship.rovers = [
      { id: 0, x: 1, y: 1, flagship: 'yes' },
      { id: 1, x: 3, y: 0 },
    ];
    expectInvalid(badFlagship);

    const notAnObject = validPuzzle();
    notAnObject.rovers = ['nope', { id: 1, x: 3, y: 0, flagship: true }];
    expectInvalid(notAnObject);
  });

  it('collects multiple errors at once', () => {
    const puzzle = validPuzzle();
    puzzle.id = '';
    puzzle.tier = 'nightmare';
    const errors = expectInvalid(puzzle);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
