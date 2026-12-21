/**
 * solver-cli: `pnpm solve <puzzleId>` — a debugging helper that runs the
 * solver against a committed puzzle, prints the optimal solution, and
 * replays it through `Game` as an end-to-end sanity check.
 *
 * Not part of the shipped app; the pure pieces (`formatSolveReport`,
 * `replaySolution`) are exported so they can be unit-tested.
 */

import type { Puzzle } from '../engine/types';
import { Game } from '../engine/game';
import { loadCollection, loadPuzzle } from '../data/collection';
import { type SolveResult, solve } from '../solver/solver';

/** Replay a solution through the Game controller; true when it ends in a win. */
export function replaySolution(puzzle: Puzzle, result: SolveResult): boolean {
  if (result.status !== 'found') {
    return false;
  }
  const game = new Game(puzzle);
  for (const move of result.solution) {
    if (!game.select(move.roverId)) {
      return false;
    }
    const outcome = game.move(move.direction);
    if (!outcome.ok) {
      return false;
    }
  }
  return game.isWon;
}

/** Human-readable report of a solver run. */
export function formatSolveReport(
  puzzle: Puzzle,
  result: SolveResult,
  replayOk: boolean,
): string {
  const lines: string[] = [];
  lines.push(puzzle.id + ' — ' + puzzle.name + ' (' + puzzle.tier + ')');
  lines.push('status: ' + result.status);
  if (result.status === 'found') {
    lines.push('optimal solution (' + result.solution.length + ' moves):');
    result.solution.forEach((move, index) => {
      lines.push('  ' + (index + 1) + '. rover ' + move.roverId + ' ' + move.direction);
    });
    lines.push('replay via Game: ' + (replayOk ? 'OK (won)' : 'FAILED'));
  }
  lines.push('states expanded: ' + result.explored);
  return lines.join('\n');
}

function main(): number {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log('usage: pnpm solve <puzzleId>');
    console.log('available puzzles:');
    for (const puzzle of loadCollection()) {
      console.log('  ' + puzzle.id + ' — ' + puzzle.name + ' (' + puzzle.tier + ')');
    }
    return 0;
  }
  const puzzle = loadPuzzle(args[0]);
  if (puzzle === undefined) {
    console.error('unknown puzzle id: ' + args[0]);
    return 1;
  }
  const result = solve(puzzle);
  console.log(formatSolveReport(puzzle, result, replaySolution(puzzle, result)));
  switch (result.status) {
    case 'node-limit':
    case 'depth-limit':
      return 2;
    case 'exhausted':
      return 3;
    default:
      return 0;
  }
}

// Only run when invoked directly (tsx), not when imported by tests.
if (process.argv[1]?.endsWith('solver-cli.ts')) {
  process.exitCode = main();
}
