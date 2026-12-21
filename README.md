# Moon Drift

A sliding-robot logic puzzle for the browser. Guide the **red goal rover**
across the lunar grid and bring it to rest on the **red airlock** at the
grid's center — using the other robots as blockers.

Every move is a *slide*: a rover rockets in one direction until another
rover stops it. Nothing stops it, it jets off the landing grid into space
and the move is illegal. The airlock stops nobody — you win only when the
red rover *comes to rest* on it. A few well-placed blockers are the whole
puzzle.

![Moon Drift — the 5×5 grid with the orange rover selected and its legal destination pad shown](docs/screenshot.png)

## Play

```sh
pnpm install
pnpm dev        # Vite dev server on http://127.0.0.1:5173
```

Or build a static bundle and serve it:

```sh
pnpm build      # outputs to dist/
pnpm preview
```

## Deploy

To deploy to GitHub pages, authenticate by entering `gh auth login`.
Then enter `npm run deploy`.

For me, the game is deployed to https://mvolkmann.github.io/moon-drift.

### Controls

| Input                                               | Action                                                  |
|-----------------------------------------------------|---------------------------------------------------------|
| Click / tap a rover                                 | Select it — legal destination pads appear               |
| Click a pad, or **drag a rover** toward a direction | Slide it (the rover follows your cursor while dragging) |
| Arrow keys                                          | Move the selected rover                                 |
| Tab / Shift-Tab                                     | Cycle rover selection                                   |
| Z / Y, Cmd/Ctrl-Z                                   | Undo · redo                                             |
| H                                                   | Hint (solver-computed next move)                        |
| R                                                   | Restart the puzzle                                      |
| Esc                                                 | Clear selection                                         |

Finish a puzzle and the victory overlay offers **Play Again** (chase a
better time on the same board) or **Next Puzzle** (advance the built-in
20-puzzle journey — five beginner puzzles, then five intermediate, five
advanced, five expert — generated one at a time, easiest to hardest).
Solve all 20 and the journey is complete: the overlay switches to a
completion note. The game opens with a **random beginner puzzle**; the
picker above the board switches to any committed puzzle from the
collection.

## Rules

- The board is a 5×5 grid; the airlock is fixed at the center cell (2,2).
- A slide travels in a straight line and stops **only** when it hits
  another rover — landing on the cell just before it.
- A slide with no blocker in its path leaves the grid: that move is
  illegal and simply doesn't happen.
- Puzzles never *start* with a rover on the airlock; rovers may come to
  rest there mid-game — that's how you win.
- You win when the red goal rover comes to rest on the airlock. Par is
  the provably optimal move count, computed by the built-in BFS solver.

## Under the hood

- **TypeScript + Vite**, no framework — UI is [wrec](https://github.com/mvolkmann/wrec)
  Web Components (`src/components/`): `rg-app` (composition root),
  `rg-board`, `rg-rover`, `rg-hud`, `rg-win`.
- **Pure engine** (`src/engine/`): immutable boards, slide physics,
  move history, selection — fully deterministic and unit-tested.
- **BFS solver** (`src/solver/`): exact optimal solutions, powers hints
  and puzzle verification.
- **Seeded generator** (`src/generator/`): mulberry32 PRNG + difficulty
  scorer + solver validation — every generated puzzle is reproducible
  and known-solvable, and none is solvable in a single move (the
  generator rejects one-slide wins). The journey (`journey.ts`) derives
  a fixed seed per slot, so the ordered progression is deterministic
  without committing 20 puzzle files.
- **Tests**: Vitest + happy-dom (205 tests), including stylesheet
  regression guards for bugs that only reproduce under real CSS.

## Tooling

| Command                                        | What it does                                          |
|------------------------------------------------|-------------------------------------------------------|
| `pnpm dev`                                     | Dev server                                            |
| `pnpm build` / `pnpm preview`                  | Production build / serve the build                    |
| `pnpm test`                                    | Run the test suite (`pnpm test:watch` for watch mode) |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` | ESLint / tsc / Prettier                               |
| `pnpm solve <puzzleId>`                        | Print the optimal solution and replay it              |
| `pnpm generate --seed N --tier T`              | Generate solver-verified puzzles to stdout or files   |

Example:

```sh
pnpm solve tycho-04
pnpm generate --seed 2026 --tier expert --count 1
```

`PLAN.md` documents the full design history, rule derivations, difficulty
calibration, and every bug found along the way.

## Acknowledgements

An original implementation, artwork, and puzzle data inspired by the
sliding-block mechanics of Binary Arts' *Lunar Lockout* (1999) and its
popular retelling as a coding challenge.
