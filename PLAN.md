# Moon Drift — Implementation Plan

A browser-based sliding-robot logic puzzle inspired by Lunar Lockout,
built as an original game with original artwork and puzzle layouts.

> **Title:** *Moon Drift* — chosen from the original shortlist; the earlier
> working title *REGOLITH* is retired (other alternatives: *Mare Runners*,
> *Crater Roll*). Rename freely before launch; nothing in the code depends
> on the title.

> **Rules correction (Dec 2026):** the original movement rules below the
> line were wrong — they let board edges stop slides and gave each puzzle a
> data-driven exit. The real game (Binary Arts / ThinkFun *Lunar Lockout*,
> per the CodinGame statement) works differently: **a rover only moves when
> another rover blocks its slide** (it rests one cell short of the blocker);
> an unblocked slide **jets off the grid** and the move is illegal — the
> board edge is not a wall. The **airlock (entry port) is fixed at the grid
> center (2,2)** and is a plain cell that stops nobody; the goal rover wins
> only by coming to rest on it. Engine, schema, solver, generator, tests,
> and the tycho-04 anchor were all re-derived under the corrected rules;
> the pre-correction M5 calibration data is invalid (see the M5 rules-
> correction note).

---

## 1. Game concept

- A 5×5 grid ("the yard") sits on a stylized lunar surface.
- 1–6 robots ("rovers") start on the grid. The cast has fixed, colored
  identities: the **red goal rover** (the flagship — hexagonal sprite,
  always present) plus up to five support robots — **orange, green,
  purple, yellow, and blue**, keyed by rover id (1–5). Not every robot
  appears in every puzzle; some puzzles field the full six.
- **Core rule:** a rover *slides* in a straight line and may only move
  when **another rover blocks it** — it comes to rest one cell short of the
  blocker. Nothing else stops a rover: an unblocked slide jets off the grid
  and the move is illegal (the board edge is not a wall). The puzzle is
  about arranging those stops.
- **Objective:** bring the red goal rover to rest on the **airlock pad**
  (the entry port), fixed at the grid center (2,2) as in the physical game.
  The airlock always **starts empty** — no rover begins on the pad — and the
  pad is a plain cell for every rover (slides jet over it), so winning
  requires another rover parked immediately beyond it.
- No timers, no fail state — pure deterministic logic puzzle.
- Original art direction: retro-futurist "salvage yard on the Moon" —
  chunky pixel-influenced rover sprites, regolith texture, neon UI accents
  on deep indigo. All artwork generated in-code as SVG/CSS (no external
  assets), so it is original and lightweight.

## 2. Constraints from AGENTS.md

- **pnpm** for all dependency management and scripts.
- Reusable UI components live in `src/components/`.
- `pnpm test` after modifying application code; `pnpm lint` before
  reporting a task complete.

## 3. Tech stack

| Concern            | Choice                                        |
|--------------------|-----------------------------------------------|
| Language           | TypeScript (strict mode)                      |
| Build / dev server | Vite                                          |
| UI                 | Native Web Components via the **wrec** npm library |
| Tests              | Vitest (colocated `*.test.ts` files)          |
| Lint / format      | ESLint (typescript-eslint) + Prettier         |
| Package manager    | pnpm                                          |

Notes:
- wrec is a thin helper for defining Web Components with reactive props
  and shadow DOM. **Its exact API will be verified against the installed
  package during M1** (registry access was unavailable when this plan was
  written); the component architecture below is agnostic to the details.
- The engine, solver, generator, and data layers import nothing from the
  UI — they are pure TypeScript usable in Node (CLI scripts, tests, CI).
- The UI layer is a plain Vite app; no SPA router needed (single screen
  with a puzzle-selection dialog).

## 4. Architecture

```
lunar-lockout/
├── AGENTS.md
├── PLAN.md                  ← this file (persistent project state)
├── prompts.md
├── package.json
├── tsconfig.json
├── vite.config.ts           ← Vitest config lives here too
├── eslint.config.js
├── index.html               ← Vite entry
├── src/
│   ├── engine/              ← pure, deterministic game logic (no DOM)
│   │   ├── types.ts         ← Board, RoverId, Direction, Move, GameState
│   │   ├── state.ts         ← state encode/decode (bit-packed), hashing
│   │   ├── rules.ts         ← legal-move generation, move application
│   │   ├── game.ts          ← Game class: play/undo/redo/restart/win
│   │   └── index.ts
│   ├── solver/              ← pure, UI-free
│   │   ├── search.ts        ← BFS over state space with visited set
│   │   ├── solver.ts        ← solve(), SolveResult, search limits
│   │   └── index.ts
│   ├── generator/           ← pure, UI-free
│   │   ├── rng.ts           ← seeded PRNG (mulberry32) + seed derivation
│   │   ├── difficulty.ts    ← difficulty scoring & tier classification
│   │   ├── generate.ts      ← candidate generation + solver validation
│   │   └── index.ts
│   ├── data/
│   │   ├── puzzles/         ← one JSON file per puzzle (data-driven defs)
│   │   ├── collection.ts    ← typed loader/index for the puzzle set
│   │   └── schema.ts        ← puzzle JSON schema + validation
│   ├── components/          ← reusable Web Components (wrec), per AGENTS.md
│   │   ├── rg-board.ts      ← board grid, rover rendering, move indicators
│   │   ├── rg-rover.ts      ← rover sprite (inline SVG), selection state
│   │   ├── rg-hud.ts        ← move counter, undo/redo/restart, puzzle picker
│   │   ├── rg-win.ts        ← victory overlay
│   │   └── rg-app.ts        ← composition root wiring engine ↔ DOM
│   ├── styles/              ← shared CSS custom properties / theme
│   ├── main.ts              ← Vite entry: mounts <rg-app>
│   └── dev/
│       └── solver-cli.ts    ← `pnpm solve <puzzleId>` for debugging
├── tools/
│   └── generate.ts          ← `pnpm generate` puzzle-generation CLI
└── tests/                   ← integration tests spanning layers (optional;
                              unit tests are colocated with sources)
```

### 4.1 Core data model

- **State representation:** the board is 25 cells. Each cell is either
  empty, a wall-like blocker, or one of up to 6 robots. Robots are
  distinguished by identity (needed for the flagship), so a state is
  encoded as a 32-bit integer: 6 slots × 5 bits (cell index 0–24, or 31
  for "absent"). This makes state hashing/comparison cheap (`number`
  equality) and the visited-set for the solver a `Set<number>` of plain
  integers — fast and allocation-light.
- **Determinism:** every function in engine/solver/generator is pure
  given its inputs. The only randomness is the seeded PRNG in the
  generator; identical seeds produce identical puzzles (reproducibility
  requirement).
- **Puzzle definition (data-driven):**

  ```json
  {
    "id": "tycho-04",
    "name": "Tycho Crossing",
    "tier": "intermediate",
    "grid": { "width": 5, "height": 5 },
    "rovers": [
      { "id": 0, "x": 2, "y": 3, "flagship": true },
      { "id": 1, "x": 3, "y": 2 },
      { "id": 2, "x": 0, "y": 1 },
      { "id": 3, "x": 4, "y": 3 },
      { "id": 4, "x": 3, "y": 0 }
    ]
  }
  ```

  There is no `exit` field: the entry port is fixed at the grid center
  (the schema rejects stale files that still carry one). **No rover may
  start on the port** — the airlock always begins empty; rovers may come
  to rest on it mid-game (that is how the game is won). A schema validator
  runs over every puzzle file in tests, so malformed data fails the build.
  The engine consumes puzzles only through this schema.

### 4.2 Move rules & validation (`engine/rules.ts`)

- A move = `(roverId, direction)` with direction ∈ {N,S,E,W}.
- The rover slides cell-by-cell and may only move when **another rover
  blocks the slide**: it rests on the cell just before the blocker. Every
  intermediate cell passed over is recorded so the UI can animate the
  slide. An unblocked slide jets off the grid — the move is illegal
  (`blocked`), and a rover with another rover directly adjacent has nowhere
  to move. The entry port (2,2) is a plain cell: it never stops a slide.
- `legalMoves(state)` returns all valid moves; `applyMove(state, move)`
  is total for legal moves and returns a discriminated result
  (`{ ok, state, won, path }` / `{ ok: false, reason }`) for invalid
  ones — no exceptions thrown for ordinary illegal input. A move wins when
  it brings the flagship to rest on the entry port.

### 4.3 Game controller & history (`engine/game.ts`)

- `Game` wraps a puzzle + state and keeps two stacks: past states and
  future (redo) states. Any new move clears the redo stack.
- Public API: `select(roverId)`, `move(direction)`, `undo()`, `redo()`,
  `restart()`, `legalMovesFor(roverId)`, `isWon`, `moveCount`, and
  a subscribe/notify mechanism the UI uses (kept trivial — an observer
  callback — so the engine stays framework-free).
- Move counting: one slide = one move, regardless of distance (matches
  Lunar Lockout convention and keeps the solver's optimality meaningful).

### 4.4 Solver (`solver/`)

- Breadth-first search over the packed-integer state space.
- Visited detection via `Set<number>`; queue holds `{state, parentId,
  move}` so an optimal move sequence is reconstructed on success.
- Success test: a move brings the flagship to rest on the entry port
  (grid center), which requires another rover parked immediately beyond it.
- **Search limits:** configurable max explored nodes and max depth; on
  exhaustion the solver returns `{ status: 'limit-reached' }` — used by
  the generator to reject puzzles that are too hard to validate.
- **Unsolvable detection:** BFS completion without success proves the
  puzzle is unsolvable (the reachable state space is finite).
- Optional optimization (only if profiling demands): bidirectional BFS
  or symmetry reduction. Not required for 5×5 / 6-rover boards; noted as
  a stretch goal.

### 4.5 Difficulty estimation (`generator/difficulty.ts`)

Score components (all derived from the solver + state space inspection):

1. **Optimal solution length** (primary signal).
2. **Branching factor** — average number of legal moves along the optimal
   path, and maximum legal moves at any reachable state (measures how
   "forgiving" wrong choices are).
3. **Robot engagement** — number of distinct rovers the optimal solution
   moves, and how often rovers must be repositioned as stopping points.

Tier bands (initial calibration, tunable):
- *beginner*: optimal ≤ 6 moves, ≤ 3 rovers engaged
- *intermediate*: optimal 7–12, ≥ 3 rovers engaged
- *advanced*: optimal 13–20, high branching
- *expert*: optimal > 20 or requires ≥ 4 rovers engaged repeatedly

**Calibration note (M5, pre-correction):** these initial numbers turned out
to be unreachable for randomly generated layouts under the old (incorrect)
edge-stopping rules; the bands were then recalibrated to par 1–2 / 3–4 /
5–6 / >6. **Both calibrations are superseded:** under the corrected
blocker-only rules the whole distribution was re-measured (1500 random
layouts per rover count, seed 777) — solvability scales with density
(1.1% at 2 rovers → 39.1% at 6), pars top out around 13, and the tier
defaults inverted (beginner 3 rovers, intermediate 5, advanced/expert 6).
See the M5 rules-correction note for the full numbers. The scoring
machinery (pure function of solver output, tunable thresholds) is as
specified below.

Difficulty scoring is a pure function of solver output, so it is
unit-testable without generating anything.

### 4.6 Generator (`generator/`)

- Seed-driven pipeline: seeded RNG proposes random legal starting states
  (shuffled distinct rover cells; the center entry-port cell is excluded
  from the pool entirely, so no rover — flagship or support — starts on
  the airlock), the solver computes the optimal length, the difficulty
  scorer classifies it; candidates are kept or rejected to fill the target
  tier distribution. Under the corrected rules most sparse candidates are
  unsolvable stalemates, so the rejection loop does most of the work.
- Every emitted puzzle is **solver-verified** (solvable, length recorded,
  unsolvable candidates discarded).
- Reproducible: `generate --seed N --count k --tier T` writes puzzle JSON
  files; the same seed always yields the same set. A `pnpm generate`
  script wraps the CLI; generated files are committed and validated by
  the schema test.

### 4.7 UI (`src/components/`, wrec Web Components)

Composition: `<rg-app>` (reads/writes `Game`) → `<rg-hud>` +
`<rg-board>` (→ `<rg-rover>` instances) + `<rg-win>` + puzzle picker
dialog. Components communicate through engine state and DOM events
(custom events like `rover-select`, `move-request`); no shared mutable
globals. Rover colours are cast *identity*, not theme: `<rg-rover>`
exports `ROVER_CAST` (red goal rover + orange/green/purple/yellow/blue by
id) and derives each sprite's colours from `(roverId, flagship)`.

Interaction:
- **Mouse/touch:** tap/click a rover to select (highlight ring), then
  tap/click a highlighted destination, or drag in a direction; valid
  destinations are shown as markers computed by `legalMovesFor`.
- **Keyboard:** arrows move the selected rover, Tab cycles rovers,
  `Z`/`Y` (and Cmd/Ctrl+Z / Shift+Cmd+Z) undo/redo, `R` restart,
  `H` hint.
- **Feedback:** slide animations (CSS transitions along the recorded
  move path), selection glow, win overlay with move count and par
  (optimal length known from the solver run at generation time).
- **Hints:** run the solver from the current state; the first move of
  the optimal continuation is highlighted. Runs in the main thread —
  state spaces are small enough, but the node limit keeps it snappy.
- **Responsive:** board scales via `clamp()`-based sizing; layout
  switches to stacked portrait arrangement under a media query; touch
  targets ≥ 44px.

## 5. Testing strategy

- **Vitest**, colocated `*.test.ts` next to each module.
- Engine: table-driven tests for slide mechanics (edge walls, rover
  chains, simultaneous stop conditions), invalid-move reasons, win
  detection, undo/redo stack semantics, restart, move counting.
- Solver: known-optimal puzzles assert exact optimal length;
  hand-built unsolvable puzzle asserted unsolvable; limit-exhaustion
  behavior; solution sequences replayed through the engine must win.
- Property tests (with `fast-check`): for random seeds, generated
  puzzles are always solvable, schema-valid, and their recorded optimal
  length matches a fresh solver run; `applyMove ∘ undo` is the identity.
- Data: every committed puzzle passes schema validation **and** a CI
  solver check (solvable, stored optimal length is correct).
- UI: components are tested via happy-dom/jsdom (wrec components render
  real DOM); engine-driven interaction tests simulate events on the
  component tree. End-to-end play-through is verified manually in the
  browser (and via DevTools automation where available) in the QA
  milestone.
- Commands: `pnpm test` (watch/CI), `pnpm lint`, `pnpm build`,
  `pnpm generate`, `pnpm solve <id>`.

## 6. Milestones (dependency-ordered)

Dependency graph:

```
M1 scaffold ──► M2 engine ──► M3 solver ──► M5 difficulty+generator ──► M6 collection
                    │              │                                        │
                    └──► M4 UI ◄───┘ (hints) ────────────────────────────────┘
                                                    └──► M7 QA/polish
```

### M0 — Plan (this document)
**Deliverable:** PLAN.md. **No dependencies.** ✅

### M1 — Project scaffold ✅
Vite + TypeScript + pnpm + Vitest + ESLint/Prettier; directory layout
from §4; entry-point stub renders a placeholder (wrec deferred — see
deviations).
**Test:** scaffold builds (`pnpm build`), lints, one trivial component
test passes. **Depends on:** nothing.

### M2 — Deterministic game engine ✅
`engine/` types, packed state encoding, rules (legal moves, apply),
`Game` with undo/redo/restart/history, win condition. Includes the
puzzle schema + one hand-authored sample puzzle.
**Test:** full unit suite described in §5 for engine/rules/game; no DOM
code involved. **Depends on:** M1.

### M3 — Automated solver ✅
BFS solver with state hashing, optimal solution reconstruction,
unsolvable detection, search limits; `solver-cli` for manual runs.
**Test:** optimality on known puzzles, unsolvable detection, solution
replay through the engine, limit behavior. **Depends on:** M2 (engine
defines state encoding and the win predicate; CLI replays via `Game`).
Delivered as `solver/search.ts` (generic BFS) + `solver/solver.ts`
(engine-wired `solve`/`solveFromBoard`) + `dev/solver-cli.ts`
(`pnpm solve <puzzleId>`); see the M3 execution note below.

### M4 — Playable interface ✅
All components from §4.7: board, rovers (original inline-SVG art),
selection + move indicators, animations, HUD (move counter, undo/redo/
restart), puzzle picker, victory overlay, mouse/touch/keyboard
controls, responsive layout. Hints wired after M3.
**Test:** component-level tests (rendering, event handling, engine
integration); manual browser play-through. **Depends on:** M2 for
core play; M3 for hints (hints can be stubbed until M3 lands).

### M5 — Difficulty estimation & generator ✅
Seeded PRNG, candidate generation, solver validation loop, difficulty
scorer with tier bands, `tools/generate.ts` CLI (`pnpm generate`),
reproducibility tests.
**Test:** seeded reproducibility, property tests (solvable + schema
valid + optimal length verified), difficulty scorer unit tests on
synthetic solver outputs. **Depends on:** M3 (and M2 for the puzzle
schema). Delivered as `generator/rng.ts` + `generator/difficulty.ts` +
`generator/generate.ts` + `tools/generate.ts` (`pnpm generate`); §4.5
tier bands recalibrated from measured par distributions — see the M5
execution note.

### M6 — Curated puzzle collection
Generate ~40 puzzles spanning the four tiers, hand-curate names/art
seeds, commit JSON files; store each puzzle's optimal length ("par")
alongside its definition; loader used by the picker with tier grouping.
**Test:** every committed puzzle passes schema + solver verification in
CI; collection index test asserts tier distribution. **Depends on:** M5.

### M7 — QA & polish
Autonomous QA pass: play through puzzles in the browser, verify
accessibility (focus management, ARIA on interactive cells, contrast),
responsive layouts, edge cases (undo at start, redo cleared by new
move, rapid input during animation), animations. Fix defects; run
`pnpm test`, `pnpm lint`, `pnpm build`.
**Test:** regression tests for every fixed defect; final full-suite
run. **Depends on:** M2–M6.

### Stretch goals (post-M7)
- Bidirectional BFS / symmetry reduction if profiling shows need.
- Move-limit ("par+0") challenge mode.
- Level editor + shareable state-permalink encoding.
- Sound effects (Web Audio, generated tones — no assets).

## 7. Status log

| Date       | Milestone | Status |
|------------|-----------|--------|
| 2026-12-20 | M0        | Complete — plan authored |
| 2026-12-20 | M1        | Complete — scaffold verified (`pnpm install`, `typecheck`, `lint`, `build` all green; wrec integration deferred to M4) |
| 2026-12-20 | M2        | **Complete** — engine + data schema implemented; `pnpm test` 59/59 passing, `pnpm lint` clean, `pnpm build` succeeds |
| 2026-12-20 | M3        | **Complete** — BFS solver + solver CLI; `pnpm test` 83/83 passing, `typecheck`/`lint`/`build` clean; key finding: no unsolvable puzzles exist under these rules (see M3 note — **corrected in M5**: unsolvable puzzles do exist) |
| 2026-12-20 | M4        | **Complete** — playable interface on wrec Web Components (board/rovers/HUD/win/app, mouse+touch+keyboard, hints via solver, responsive layout); `pnpm test` 121/121 passing, `typecheck`/`lint`/`build` clean (see M4 note) |
| 2026-12-20 | Design    | **tycho-04 redesigned** — airlock moved from (4,2) to the center of row 3 (2,2); rover 4 relocated to (2,3); par 2 → 3, optimal `[north, east, south]` (see design change note) |
| 2026-12-20 | M5        | **Complete** — seeded generator + difficulty scorer + `pnpm generate` CLI; §4.5 tier bands recalibrated from measured par distributions; M3's "no unsolvable puzzles" finding corrected (see M5 note) |
| 2026-12-20 | Design    | **Rover cast model clarified** — red goal rover (flagship) + orange/green/purple/yellow/blue support robots keyed by rover id; puzzles field any subset; fixed latent wrec reflection bug (flagship hex art never rendered in the real app) (see design change note) |
| 2026-12-20 | Design    | **Movement rules corrected** — the real Lunar Lockout rules: slides only stop when blocked by another rover; unblocked slides jet off the grid; airlock fixed at center (2,2), red; engine/schema/solver/generator/UI/tests re-derived; tycho-04 redesigned; M5 calibration re-measured (see rules-correction note) |
| 2026-12-20 | Design    | **Renamed to Moon Drift** — working title REGOLITH retired; title applied across index.html, wordmark, package metadata, docs |
| 2026-12-20 | Design    | **Airlock starts empty** — no rover may begin on the entry port; schema rejects any rover on the port, generator excludes the port cell; tycho-04 redesigned (par 3, `[r1:N, r2:E, r0:N]`) (see airlock-starts-empty note) |
| 2026-12-20 | Bugfix    | **Rovers not hit-testable** — `pointer-events: none` on the rover layer was never opted back in, so real taps fell through rovers onto the grid; fixed with a layer opt-in (+ `touch-action: none` for mobile drags) and a stylesheet regression guard (see airlock-starts-empty note) |
| 2026-12-20 | Bugfix    | **Selection ring rendered one cell below the rover** — the ring SVG stacked in normal flow beneath the full-size art, so selecting a rover highlighted the empty square *below* it like an illegal-move pad; fixed with absolute positioning inside `.art` + a stylesheet regression guard (see ring-offset note) |
| 2026-12-20 | Feature   | **New puzzle from the win overlay** — a "New puzzle" button generates a fresh random puzzle at runtime (uniform-random tier + seed via the existing generator, with retries and a default-puzzle fallback); the app's game init was split into a shared `startGame(puzzle, par)` (see new-puzzle note) |
| 2026-12-20 | Bugfix    | **Drags felt broken** — releases outside the board silently lost the gesture, illegal-direction drags were rejected with zero feedback (then left a confusing selection behind), and right-button drags fired moves; drag finalisation moved to `document`-level listeners, rovers now select on press, and non-primary buttons are ignored (see drag-feel note) |
| 2026-12-20 | Feature   | **Dragged rovers follow the cursor** — the sprite tracks the pointer during the drag via a `--rg-drag-x/--rg-drag-y` offset composed into its positioning transform (an inline-transform first attempt clobbered the cell position and flung the rover around — corrected same day), with the slide transition off mid-gesture and a smooth slide to the resting cell on release (see cursor-follow note) |
| 2026-12-21 | Feature   | **Ordered puzzle journey** — the win overlay's new "Next Puzzle" button deals a fixed 20-puzzle progression (5 per tier, beginner → expert) one puzzle at a time from deterministic per-slot seeds, falling back to random generation when the journey is exhausted or a slot's budget runs out (see journey note) |
| 2026-12-21 | Feature   | **"New puzzle" removed; journey completion state** — the random free-play button and its generation code are gone; after the 20th puzzle the win overlay hides "Next Puzzle" and shows a completion note, and a failed slot is skipped rather than falling back to random (see completion note) |
| 2026-12-21 | Feature   | **No one-move puzzles** — the generator rejects any candidate solvable in fewer than `MIN_PAR` (2) moves as `tooEasy`; beginner puzzles are now par 2, and journey slot 0's former par-1 triviality is gone (see completion note) |
| 2026-12-21 | Feature   | **Random beginner opening** — the app opens with a generated random beginner puzzle instead of tycho-04; tycho-04 stays committed and picker-selectable for the planned predefined-puzzle selector (see random-opening note) |
| 2026-12-21 | Feature   | **Puzzle import CLI** — `pnpm puzzle:import` validates a hand-authored layout, proves solvability with the BFS solver, enforces the par policy, writes `src/data/puzzles/<id>.json`, and registers it in the collection; first import is the physical "Lunar Lockout #23" card, read from the photo (see import note) |
| 2026-12-21 | Feature   | **Puzzle picker dropdown** — the button-per-puzzle picker became a single `<select>` (disabled placeholder for generated boards + one option per committed puzzle) so the collection scales past a handful of puzzles; game shortcuts stand down while the dropdown has focus (see dropdown note) |
| 2026-12-21 | Feature   | **In-game photo import** — an "Import Photo…" button transcribes a board photo through the local oMLX vision server (Vite dev-server proxy injects the API key server-side), validates + solves the transcription, and plays it; the vision pass also corrected the committed `lunar-23` layout — yellow at (4,3), par 6 (see photo-import note) |
| 2026-12-21 | Bugfix    | **Photo import 400 on HEIC uploads** — the vision server answered 400 "Could not process image" for raw uploads it cannot decode (iPhone HEIC); photos are now re-encoded client-side (browser decode → canvas JPEG, longest side capped at 2048) before upload (see photo-import note) |
| 2026-12-21 | Bugfix    | **Photo import "no transcription" on reasoning-heavy photos** — the reasoning model can spend the whole 1024-token cap thinking (finish_reason=length, empty content); the cap rose to 8192 and token exhaustion now reports as its own message (see photo-import note) |
| 2026-12-21 | Bugfix    | **Rover sprites not vertically centered in their cells** — the support art's geometry bbox sat at 2..56 of the 64-unit viewBox (center 29 vs 32) while the flagship's was centered; shifted the support art down 3 units, verified in-browser (see centering note) |
| 2026-12-21 | Feature   | **GitHub Pages deploy script** — `pnpm deploy` typechecks, builds with the project-page base path, and force-pushes an orphan `gh-pages` branch holding `dist/` + `.nojekyll` from a temp clone; `DRY_RUN=1` stages without pushing (see deploy note) |
| 2026-12-21 | Feature   | **Win dialog default action on Return** — opening the overlay focuses "Next Puzzle" ("Play Again" once the journey is complete), so the Return key activates it natively; verified in-browser (see win-dialog note) |
| 2026-12-21 | Feature   | **Airlock redrawn as the physical board's stamped tile** — red square with X diagonals to the corners, comb ridges in each triangular quadrant, pale center socket with dark hole, modeled on the user's photo of a Lunar Lockout board (see airlock note) |
| 2026-12-21 | Feature   | **Light & dark themes** — the UI follows the device's `prefers-color-scheme` (no manual toggle): dark stays the base theme, a light palette swaps in via the same media query on `rg-app :host`; the last hardcoded colors became tokens and `theme-color` split per scheme (see themes note) |

### Execution note (resolved 2026-12-20)

An initial tool-policy block prevented running anything; after the project
`opencode.json` was updated (config hot-reloaded, no restart needed), the
full verification gate ran successfully:

- `pnpm install` — clean (esbuild postinstall approved via `allowBuilds`
  in `pnpm-workspace.yaml`; pnpm 12 removed `onlyBuiltDependencies`).
- `pnpm typecheck` (`tsc --noEmit`) — clean.
- `pnpm test` — **59/59 tests passing** across 5 suites.
- `pnpm lint` (`eslint .`) — clean.
- `pnpm build` (`tsc --noEmit && vite build`) — succeeds.

Bugs caught and fixed during this milestone (validation of the
"test-first" workflow):

1. `schema.ts` — TS narrowing error (`boolean` doesn't narrow `exitCell`);
   restructured with explicit `exitX`/`exitY` locals.
2. `rules.ts` — `ReadonlyArray` assignability error in `freezeBoard`;
   now freezes in place.
3. `schema.test.ts` — fragile `it.each` typing; replaced with plain
   assertions.
4. `state.ts` — **real engine bug** found by the test suite: `cellIndex`
   bounds-checked the flat index, so an out-of-board cell like `(5, 0)`
   silently mapped to a valid index; now validates per axis.
5. `game.test.ts` — test arithmetic error in the undo/redo replay
   sequence (expected 0 moves after two undos from a count of 3).
6. `game.ts` — **real bug** caught by the compiler: the private field and
   the public getter were both named `selectedRoverId`, so the class
   field shadowed the getter; private field renamed to `selectedId`.

### M3 execution note (resolved 2026-12-20)

Delivered:

- `solver/search.ts` — generic breadth-first search over integer-encoded
  states: visited-set dedup, parent-pointer path reconstruction,
  `maxNodes`/`maxDepth` caps with distinct `node-limit`/`depth-limit`
  statuses, and a `limits >= 1` guard.
- `solver/solver.ts` — engine-wired `solve(puzzle)` / `solveFromBoard`:
  successors and the win test come straight from `rules.ts`
  (`allLegalMoves` + `applyMove().won`); boards are rebuilt from packed
  codes via the stable slot↔roster mapping (slot `i` always belongs to
  `start.rovers[i]`, since moves only change positions). Defaults:
  `DEFAULT_MAX_NODES = 500_000`, `DEFAULT_MAX_DEPTH = 200`. A board that
  already starts won reports `already-won`.
- `dev/solver-cli.ts` — `pnpm solve <puzzleId>` prints the optimal
  solution and replays it through `Game`; no-args lists the collection.
  (`tsx` + `@types/node` added as dev dependencies.)

**Key finding (corrected 2026-12-20) — unsolvable puzzles do exist.** The
original note claimed a brute-force sweep of 361,794 configurations (all
1–3-rover layouts plus dense 4–6-rover samples) found **zero** unsolvable
puzzles. The M5 calibration probes disproved this: a lone flagship in a
corner with the exit off its row/column is provably unsolvable (a lone
rover's slides can only reach the corners), and an exhaustive 1-rover
sweep found **144 of 625** configurations unsolvable. Dense clustered
layouts also produce unsolvable candidates (~3.4–3.8% of samples — the
flagship can be walled in, or the exit walled off). The original sweep
script must have been faulty; its conclusion is retracted.

Consequences (updated):

- Unsolvable detection stays implemented (BFS exhaustion is exact) and the
  generator's "discard unsolvable candidates" branch is **live code**, not
  dead code — it fires for dense placements (measured during M5).
- The `exhausted` status is covered at the generic-BFS level
  (`search.test.ts`) and through the generator's rejection stats.

**Deviation from §4.4:** the plan specified a single `{ status: 'limit-reached' }`
for truncated searches. Implemented as two precise statuses (`node-limit`,
`depth-limit`) plus `found` / `exhausted` / `already-won`, so the generator can
distinguish truncation from a genuine unsolvability proof.

**Test anchors** (exact move sequences pinned, cross-checked against an
independent brute-force BFS and replayed via both `applyMove` and `Game`):
`dash` = 1 move `[east]`; `corner` = 2 `[south, east]`; `blocker` = 2
`[rover1 east, flagship south]` (the blocker must step out of the column
first); `tycho-04` = 2 `[east, south]`.

Lessons (test-authoring errors, not engine bugs — the M2 engine passed
untouched):

1. The `blocker` puzzle's optimum was first hand-computed as 3 moves,
   forgetting the blocker can move out of the flagship's column first;
   the pinned-sequence test caught it (BFS found 2).
2. Two synthetic graphs in `search.test.ts` were mis-designed while
   drafting (the "slow" branch was actually shorter; the node-limit
   graph exposed its goal at the first leaf) — fixed before the suite
   went green.

### M4 execution note (resolved 2026-12-20)

Delivered:

- **Components** (`src/components/`, wrec 1.0.3 Web Components):
  - `rg-rover` — original inline-SVG sprite art (flagship coral / rover
    teal), selection glow + hint pulse states, `rover-pick` event out.
  - `rg-board` — SVG grid overlay + absolutely positioned rover/marker
    layers; tap-to-select with destination markers computed by
    `legalMovesFor`, drag-to-move via `directionFromDelta` (exported pure
    helper); reuses `<rg-rover>` instances across moves.
  - `rg-hud` — move counter, par, undo/redo/hint/restart buttons,
    `hud-action` events out.
  - `rg-win` — victory overlay: move count vs par with a right-on-par
    verdict, restart/next-puzzle actions.
  - `rg-app` — composition root: owns the `Game`, puzzle picker (imperative
    DOM over the collection with tier grouping), keyboard controls (arrows,
    Tab cycle, Z/Y + Cmd/Ctrl undo/redo, R restart, H hint), hints via
    `solveFromBoard`, slide feedback, responsive layout.
- Real `src/main.ts` mounting `<rg-app>`; `src/styles.css` global dark
  theme (design tokens as CSS custom properties on `rg-app :host`).
- Hand-written wrec typings in `src/types/wrec.d.ts` (the published
  package ships an empty `wrec.d.ts`), mapped via tsconfig `paths`.
- Vitest environment switched to `happy-dom` (wrec renders real shadow
  DOM); wrec + happy-dom added as dev dependencies.
- Tests: 6 component suites (38 tests) + smoke suite; full gate
  **121/121**, typecheck/lint/build clean.

**wrec behavior mapped from the minified dist source** (authoritative —
the package ships no usable typings and a thin README):

- `html` tag wraps leading `this.x` element text in `<!-- -->` markers;
  the element matcher requires text-only content and a closing tag with
  no whitespace before `>`; hyphenated tag names are skipped by the
  matcher — dynamic content (grid cells, rovers, picker) is built with
  imperative DOM instead (`createElementNS` for SVG; wrec sanitizes
  dynamic `innerHTML` and strips SVG).
- Attribute values are all compiled as reactive expressions; exact
  `this.prop` values create **two-way** parent↔child property bindings;
  boolean results toggle attribute and property together.
- `on<name>` attributes → listeners on the tagged element (`onhud-action`
  → `hud-action`); camelCase properties ↔ kebab-case attributes.
- Lifecycle: `attachShadow` is synchronous (constructor); `connectedCallback`
  is async — validate, render, set refs, then `this.ready()` exactly once;
  `propertyChangedCallback(name, old, new)`; `batchSet`; `define()` is a
  synchronous `customElements.define`; base-class `dispatch()` emits
  `{ bubbles: true, composed: true }` CustomEvents.

**Bugs found and fixed during M4** (all at the wrec boundary; engine
untouched):

1. **Reactive Proxy vs frozen engine state.** wrec wraps Object-typed
   property values in a recursive reactive Proxy; the engine freezes boards
   for purity, and a Proxy over a frozen target violates its invariants on
   the first read of a read-only property — the throw silently killed the
   component pipeline (happy-dom swallows async `connectedCallback`
   rejections). Fix: `snapshotBoard()` in `rg-board.ts` hands wrec an
   unfrozen deep copy at the UI boundary; the engine keeps immutable
   boards.
2. **Two-way binding infinite loop on Object properties.** Each hop of a
   `prop="this.prop"` binding re-wraps the value in a fresh Proxy, so the
   sync equality guard never fires → stack overflow (swallowed the same
   way). Fix: `rg-app` pushes `board` to `rg-board` as a **one-way**
   imperative property set; primitive properties stay declaratively bound.
3. **Properties arriving before render.** A parent's `ready()` can run
   before a child's queued `connectedCallback` (happy-dom queues custom
   element reactions), so `rg-board.sync()` guards on the rendered grid
   and re-syncs from `ready()`; the `gridKey` cache is only marked built
   once the grid actually exists.
4. **Template handlers invisible to the type checker.** `on*` attribute
   values are string expressions, so handlers referenced only there trip
   `noUnusedLocals`. Fix: explicit `addEventListener` wiring in
   `ready()`/`disconnectedCallback()`.

Test-authoring lessons:

1. esbuild strips imports whose bindings are only used in type positions
   → the component module never evaluates → `customElements.define` never
   runs. Component tests must side-effect import (`import './rg-x'`) plus
   `import type { Rx }`.
2. Non-composed synthetic events don't cross shadow boundaries; tests
   dispatch with `composed: true` (real pointer events are composed).
3. happy-dom captures `prototype.connectedCallback` **by reference at
   define() time**, so prototype wrappers installed afterwards never
   intercept — debug by wrapping `Wrec.prototype` before importing the
   component module.

**Browser smoke test (2026-12-20, DevTools automation on the Vite dev
server):** full play-through verified in real Chromium — initial render
(25 cells, 5 rovers, HUD "moves 0 · par 2", picker active), pointer path
(tap flagship → 4 markers → east → south → win at 2 moves, overlay
"right on par"), keyboard path (R restart, H hint → 1 hint marker for
rover 0/east, Tab select, arrows solve, Z undo hides the overlay, Y
redo restores it), arrows-without-selection correctly inert, win overlay
toggles with undo/redo. One defect found and fixed: missing favicon
(404 console noise) — replaced with an inline SVG data-URI icon in the
game palette; post-fix reload shows zero failed requests. No JS console
errors.

**Minor deviations:** theme CSS lives in `src/styles.css` (plan §4
sketched a `src/styles/` directory); the picker is rendered inside
`<rg-app>` rather than a separate dialog component (single-screen app,
no router per §3).

### Design change note (2026-12-20): tycho-04 airlock repositioned

Playtest feedback: the airlock belongs at the center of row 3, not the last
column. The exit position is fully data-driven — the renderer draws
`board.exit` verbatim (verified at runtime), so this was not a rendering bug;
the change lands in the puzzle data:

- `tycho-04.json`: exit (4,2) → **(2,2)**; rover 4 relocated (2,2) → **(2,3)**
  — the center cell was occupied, and the schema only forbids the *flagship*
  from starting on the exit (non-flagship rovers may, per the M2 rule).
- Solver-verified: par 2 → **3**, optimal `[north, east, south]` — flagship
  (1,1) → north (1,0) → east (2,0) (stops against the rover at (3,0)) → south
  into the exit; the flagship's slide stops at the exit and wins.
- **Supersedes the M3 test anchor** "tycho-04 = 2 [east, south]": the pinned
  solution in `solver.test.ts` and the `rg-app` play-through / hint
  expectations were updated to match; suite stays at 121/121.
- The §4.1 sample puzzle JSON was updated to match the shipped data.

### M5 execution note (resolved 2026-12-20)

Delivered:

- `generator/rng.ts` — mulberry32 seeded PRNG (the reproducibility
  contract), `nextInt`, Fisher–Yates `shuffle`, FNV-1a `seedFromString`
  for name-derived seeds.
- `generator/difficulty.ts` — `scoreSolution` (par, rovers engaged,
  repeat repositionings, on-path branching), `measureStateSpace`
  (bounded reachable-space walk with a `complete` flag),
  `classifyDifficulty` with tunable `DifficultyThresholds`.
- `generator/generate.ts` — `randomCandidate` (shuffled distinct cells,
  flagship first, exit placed off the flagship cell by construction so
  candidates can never violate the schema) and `generatePuzzles`: seeded
  candidate loop with solver validation, rejection stats (unsolvable /
  truncated / already-won / off-tier), cumulative attempt accounting,
  `RangeError` on invalid options.
- `tools/generate.ts` — `pnpm generate --seed N --tier T [--count k]
  [--rovers n] [--max-candidates n] [--out dir] [--force]`: puzzle JSON
  on stdout (report on stderr) or files on disk; distinct exit codes;
  pure `parseGenerateArgs`/`formatGenerateReport` exported for tests.
- `solver/solver.ts` — `boardFromCode` exported for state-space
  inspection; its stale comment about 6-rover state spaces corrected
  (below).

**Calibration — the §4.5 bands were unreachable and got recalibrated.**
Measured par distributions (3,000–4,000 samples per configuration):

| placement | par range seen | notes |
|---|---|---|
| uniform, 3–6 rovers | 1–6 | par ≥ 6 ≈ 0–1% |
| clustered (random 3x3 window), 4–6 rovers | 1–6 | par ≥ 6 ≈ 0.2–3%; ~3.4–3.8% unsolvable |
| uniform or clustered, **2 rovers** | 1–**9** | par ≥ 7 ≈ 0.6–0.8% |

Random layouts top out around par 6 once 3+ rovers are on the board —
the exit-catch rule keeps solutions shallow, and clutter gives the BFS
redundant short routes. Depth lives in **sparse dependency chains**:
2-rover layouts reach par 7–9. The §4.5 numbers (intermediate 7–12,
advanced 13–20, expert > 20) are therefore unreachable, and the plan's
own anchor — tycho-04, par 3, one rover engaged, labelled *intermediate* —
already contradicted them. Recalibrated defaults (all knobs tunable):

- beginner: par 1–2 · intermediate: par 3–4 (tycho-04 fits) ·
  advanced: par 5–6 · expert: par > 6, or the §4.5 coordination disjunct
  (≥ 4 rovers engaged with ≥ 2 repeat moves — rare but real).
- `TIER_ROVER_DEFAULTS` inverted from intuition: beginner 3,
  intermediate 4, advanced 3, **expert 2** — fewer rovers means deeper
  puzzles in this rule set.

**Branching is a reported metric, not a tier gate.** The whole-state-space
maximum branching factor is computationally out of reach for 5–6 rovers:
the reachable space tops out near P(25,6) ≈ 127.5M states, and a full
enumeration overflowed a V8 `Set` during calibration (this also corrects
the solver's old "6-rover space is far smaller than the node limit"
comment — fixed in `solver.ts`). `measureStateSpace` therefore carries a
500k-state cap with a `complete` flag, and classification uses par +
engagement only; on-path branching is reported for curators but does not
discriminate within the recalibrated bands.

**Unsolvable rejection is live code** (see the corrected M3 note): dense
clustered layouts reject ~3.4–3.8% of candidates as unsolvable.

**Test anchors** (deterministic PRNG, pinned): tier conformance at seed
2026 for all four tiers (schema-valid, fresh solver run matches the
recorded par, scorer agrees with the tier); failure path = seed 1,
expert, `maxCandidates: 1` → off-tier rejection, `complete: false`;
tycho-04 classifies **intermediate** under `DEFAULT_THRESHOLDS` (par 3,
engaged 1, repeats 2). Throughput: seed 2026 completes all four tiers in
< 20 ms per 3 puzzles (expert ≈ 170 candidates/puzzle).

**CLI verified live:** stdout-JSON mode, `--out` with overwrite refusal
and `--force`, budget-exhaustion exit 1 + warning, `--help` exit 0,
missing flags exit 1. Expert output shows the intended shape: par 7–8
dependency chains with 5–6 repeat moves.

### Design change note (2026-12-20): rover cast & colours

The user clarified the game's robot model: every puzzle has a **red robot**
whose goal is the airlock, and the other robots have fixed colours —
**orange, green, purple, yellow, blue**. Not all robots appear in every
puzzle; some field all six. The previous build rendered non-flagship
rovers as anonymous teal tokens, which flattened the cast.

Implemented as **id-keyed identity**:

- `rg-rover` exports `ROVER_CAST` — indexed by rover id: 0 red (the goal
  rover / flagship, hexagonal sprite), 1 orange, 2 green, 3 purple, 4
  yellow, 5 blue — plus `ROVER_FALLBACK` (teal) for ids outside the cast
  (a non-flagship with id 0 is schema-legal but never produced).
- `roverPalette(roverId, flagship)` resolves colours; the component
  applies them as inline `--rg-rover-body/--rg-rover-edge` (and
  `--rg-flagship-*`) custom properties, mirroring the `--rg-x/--rg-y`
  positioning pattern. Colours are identity (data), not theme — the
  former colour tokens in `<rg-app>` were removed for that reason.
- The flagship is red **by flag, not by id** (the schema does not require
  the flagship to be id 0); support colours key off id, so a puzzle's
  roster JSON fully determines its visible cast.
- Engine, schema, solver, and generator are untouched — they never cared
  about colour. The generator's id scheme (0 = flagship, 1..n support)
  already matches the cast ordering, so generated puzzles field red plus
  a contiguous slice of the support colours.
- Help text updated ("Guide the red goal rover onto the amber
  airlock"); tests cover the palette (`rg-rover.test.ts`) and board-level
  cast application (`rg-board.test.ts`).

**Latent bug found and fixed while verifying in the browser:** wrec
installs property accessors (and their attribute reflection) on
*connection*, but `rg-board` creates and configures each `<rg-rover>`
*before* appending it — so `flagship = true` kept its value but never
produced the `flagship` attribute, and `:host([flagship])` never matched.
The hexagonal goal-rover art had therefore never rendered in the real app
(the M4 browser pass verified gameplay, not art variants; the unit suite
only set properties after connection). `<rg-rover>` now toggles its
`flagship`/`selected`/`hinted` attributes itself in `ready()` and
`propertyChangedCallback`, making visual state correct regardless of
assignment order; a regression test covers the pre-connection pattern.
Browser-verified after the fix: red hexagonal flagship + orange/green/
purple/yellow standard sprites on tycho-04, selection ring and markers
intact.

### Design change note (2026-12-20): movement rules correction

The user supplied the authoritative rule statement (CodinGame's *Lunar
Lockout* training problem, describing the Binary Arts 1999 original):
**a rover may only move when another rover blocks its slide** — it rests on
the cell just before the blocker — and an unblocked slide *jets off the
landing grid into space*, which makes the move illegal. The board edge is
not a wall, and the entry port stops nobody. The pre-correction rules
(edges stop slides; per-puzzle data-driven exit; flagship slide stops at
the exit) were a misreading of the physical game.

What changed:

- **Engine:** `Board`/`Puzzle` lose `exit`; `types.ts` exports the fixed
  `ENTRY_PORT = {x: 2, y: 2}`. `slidePath` stops only on another rover and
  returns `null` when the slide would leave the grid unblocked; `isWin` is
  flagship-at-rest-on-the-port. A stalemate (a rover with no blocker in any
  direction) is now a common dead end, not a curiosity.
- **Schema:** `exit` is rejected as a stale field; the flagship may not
  start on the center port; support rovers may occupy it (plain cell).
  *(Superseded the same day — see the airlock-starts-empty note: no rover
  may start on the port.)*
- **tycho-04 redesigned:** the old layout is provably unsolvable under the
  corrected rules (every branch ends in stalemate). New par-3 chain,
  solver-verified: green (rover 2) slides north to (0,2) to become the
  blocker that stops orange (rover 1) as it leaves the port and parks at
  (1,2); the red flagship then slides west from (4,2), jets over the port,
  and rests on it at (2,2). Optimal `[r2:N, r1:W, r0:W]`, classified
  intermediate. *(Superseded the same day — this layout started a rover on
  the port; see the airlock-starts-empty note.)*
- **M5 recalibrated (re-measured, 1500 layouts per rover count, seed
  777):** solvability scales with density — 1.1% (2 rovers), 2.9% (3),
  6.8% (4), 17.7% (5), 39.1% (6); par tails: 3 rovers cap at 2, 5 rovers
  median 3 / p90 5 / max 12, 6 rovers median 4 / p90 7 / max 13. The old
  "expert = sparse 2 rovers" defaults inverted the real structure; tier
  defaults are now beginner 3, intermediate 5, advanced 6, expert 6, and
  the par bands are 1–2 / 3–4 / 5–6 / >6 (plus the coordination disjunct).
  Generation stays fast: frozen rovers keep state spaces small (< 25
  attempts per accepted puzzle on the pinned seeds).
- **UI:** the airlock renders as a **red landing pad** at the center
  (dim red cell, red core, light center dot) to match the ThinkFun board;
  destination markers and rover beacons moved to their own amber tokens
  (`--rg-marker`, `--rg-beacon`) so the red pad stays the only red square.
  Help text describes the jet-off rules.
- **Tests:** every pinned solution re-derived under the new rules (all 179
  green); the solver's node-limit anchor moved from `maxNodes: 2` to
  `maxNodes: 1` (the two-move fixture now finds its goal inside the old
  cap), and the generator's budget-exhaustion anchor changed from an
  off-tier rejection to an unsolvable one (seed 1, expert).
- **Dev server:** `vite.config.ts` pins `server.host: '127.0.0.1'` — the
  IPv6-only bind (`::1`) made the app unreachable for browsers resolving
  `localhost` to IPv4 first; loopback-only avoids LAN exposure.

### Design change note (2026-12-20): airlock starts empty + tap-through fix

Two user-reported issues, both fixed the same day:

- **The airlock starts empty.** The user's rule: *puzzles cannot begin with
  any rover on the airlock square* — this supersedes the earlier
  "support rovers may start on the port" reading. Implemented as:
  - **Schema:** any rover starting on the entry port (2,2) is rejected
    (was: flagship only). Rovers may still *come to rest* on the port
    mid-game — that is how wins are set up; only the start position is
    banned.
  - **Generator:** `randomCandidate` excludes the port cell from the
    candidate pool entirely, so no layout can violate the rule. (This
    changes PRNG consumption — the seed-1 expert failure-path anchor
    re-pinned from an `unsolvable` to an `offTier` rejection.)
  - **tycho-04 redesigned again** (the rules-correction layout started
    orange on the port). New par-3 chain, solver-verified, each rover
    moved becomes the next rover's blocker: orange (rover 1) north from
    (3,2) rests at (3,1) against yellow; green (rover 2) east from (0,1)
    rests at (2,1) against orange; the red flagship north from (2,3) jets
    over the port and rests on it, blocked by green. Optimal
    `[r1:N, r2:E, r0:N]`, three rovers engaged, zero repeats, classified
    intermediate. Found by a seeded hunt (no rover on the port, par 3,
    intermediate) — 10 candidates in the first 214 seeds.
- **Rovers were not hit-testable — real taps fell through them.** The
  board's rover layer is `.layer { pointer-events: none; }` (so empty
  layer areas stay transparent), and while markers opted back in with
  `pointer-events: auto`, nothing re-enabled the rovers. `pointer-events`
  is inherited, so real taps/clicks passed through the rovers onto the grid
  and never selected — confirmed live via `elementFromPoint`. All tests
  missed it because happy-dom applies no CSS and synthetic `.click()`
  dispatches bypass hit-testing. Fixed in `rg-board`'s stylesheet:
  `.rovers rg-rover { pointer-events: auto; touch-action: none; }` (the
  `touch-action` keeps mobile drags from being hijacked into a page
  scroll). Regression guard: `rg-board.test.ts` pins the injected
  stylesheet text (layers transparent, rovers opted back in) — the only
  way to catch this class of bug without a real-browser hit-test pass.

### Design change note (2026-12-20): selection ring rendered one cell below the rover

User report (twice, with precise detail): tapping the orange rover
highlighted two squares — the legal one above with a *smaller orange
outline and gray fill*, and the square below with a *large yellow
outline that completely fills the square*, reading as an illegal-move
highlight. The two distinct styles were the clue: they were two
different elements.

Root cause: `<rg-rover>`'s selection ring is a block-level `<svg>`
inside `.art`, a sibling that follows the full-size art variant. In
normal flow the art fills `.art`, so the ring was pushed down by exactly
one cell. The ring is invisible (`opacity: 0`) until the rover is
selected or hinted — so every selection painted a large yellow rounded
square (`#ffd166`, rect 58/64 of the cell) on the *empty square below*
the rover, and every hint painted the pulsing green dashed ring there
too. Confirmed live: the ring's bounding rect sat 108px (= one cell)
below the rover host, at (3,3) for the orange rover at (3,2).

Why tests missed it: happy-dom applies no CSS and performs no layout,
so no visual offset is observable in tests; the component suites assert
DOM structure and reflected attributes only.

Fix: `.art { position: relative; }` and `.ring { position: absolute;
inset: 0; }` — the ring overlays the rover's own cell exactly,
whichever art variant is visible. Regression guard in
`rg-rover.test.ts` pins the stylesheet text (`.art` relative, `.ring`
absolute with `inset: 0`), the same approach as the pointer-events
guard. Verified live after the fix: selecting orange puts the ring on
(3,2) — the rover's own cell — the marker on (3,1), and nothing on
(3,3); the hint ring and the flagship's ring land on their own rovers
too.

### Design change note (2026-12-20): new puzzle from the win overlay

User request: after completing a puzzle there should be a way to start a
new, randomly selected puzzle. The committed collection holds exactly one
puzzle, so "randomly selected" from the collection would always return the
same board — the feature generates at runtime instead, using the existing
seeded generator (`generatePuzzles`).

Design:

- `<rg-win>` gains a second button, "New puzzle", beside "Play Again"
  (which still restarts the same puzzle). It dispatches
  `new-puzzle-request`; the two buttons sit in a flex `.actions` row.
- `<rg-app>` handles the event: uniform-random tier from `PUZZLE_TIERS`,
  uniform-random 32-bit seed, one `generatePuzzles` run per attempt, up to
  `NEW_PUZZLE_MAX_ATTEMPTS` (8). The generator's own verified `par` feeds
  the HUD — no re-solve. If every attempt exhausts its candidate budget
  (astronomically unlikely), the app falls back to the default committed
  puzzle so the button always has an effect.
- Generation is synchronous on click; measured worst case ≈16 ms (expert
  tier, 12 random seeds × 4 tiers), so the click feels immediate.
- Game init was split: `initPuzzle(id)` (load committed puzzle + solver
  par + picker highlight) now delegates board/game wiring to a shared
  `startGame(puzzle, par)` used by both paths.
- The picker lists committed puzzles only: starting a generated puzzle
  clears `puzzleId` and the active highlight, so the picker never claims a
  generated board is a committed one. (`initPuzzle` no-ops on the empty
  id, so the property write is harmless.)

Tests: `rg-win.test.ts` pins both buttons and their events.
`rg-app.test.ts` mocks the generator barrel (wrapping the real
implementation, imported separately from `generator/generate.ts` for
restoration) to pin: a deterministic generated puzzle replaces tycho-04
(stubbed `Math.random` pins tier + seed; the board, par, cleared picker,
and hidden overlay are asserted), a retry after an empty run uses the real
generator, and exhausted attempts fall back to tycho-04 with the picker
highlight restored. Verified live: solved tycho-04 with trusted clicks,
clicked "New puzzle" — a 6-rover generated board (par 6, port empty, one
flagship) started immediately.

### Design change note (2026-12-20): drags felt broken

User report: the instructions say a rover can be dragged toward its
destination, but dragging "doesn't work".

Investigation (real-browser probes, same blind-spot class as the tap
bug — happy-dom synthetic events bypass hit-testing and real pointer
behaviour): the drag *mechanism* was sound — synthetic and trusted
drag gestures both fired `move-request` and moved the rover. The
breakage was experiential, with three concrete gaps:

1. **Releases outside the board lost the drag.** `pointerup` was only
   listened for on the board's host element; a release over the HUD or
   off the board never reached the listener, so the gesture was
   silently discarded. Fixed by moving finalisation to `document`-level
   `pointerup`/`pointercancel` listeners (real pointer events are
   composed, so releases inside the board's shadow tree reach
   `document` too); `disconnectedCallback` removes them.
2. **Zero feedback during the gesture.** Between press and release
   nothing appeared, and an illegal-direction drag (e.g. the flagship
   straight north over the airlock — the port stops nobody) was
   silently rejected, then left the app with a confusing selection.
   Fixed by **selecting on press**: the pointerdown dispatches
   `rover-select` immediately, so the ring and legal-move pads appear
   while the drag is in progress. `Game.select` is idempotent, so the
   click that ends a plain tap re-selects harmlessly.
3. **Right-button drags fired moves.** Pointerdown didn't check
   `button`; now non-primary buttons are ignored (no drag, no
   selection — context menus etc. left alone).

Tests: the two existing drag tests were updated to dispatch
pointerup inside the shadow tree (composed), and four new tests pin:
completion of a drag released outside the board, select-on-press,
right-button ignoring, and `pointercancel` clearing the drag (touch
scroll hijack). Suite 188/188. Verified live: trusted drag orange →
yellow (legal north) moved (3,2)→(3,1); press feedback shows the ring
and pads instantly.

### Design change note (2026-12-20): dragged rovers follow the cursor

User follow-up after the drag-feel fix: the move committed correctly,
but the rover sprite stayed frozen while the gesture happened — it
should move with the mouse cursor.

First attempt (same day, corrected below): the drag handler set the
rover's inline `style.transform` to the pointer delta. That **clobbered
the rover's positioning transform** — `<rg-rover>` positions the host
with `transform: translate(calc(var(--rg-x) * 100%), …)` — so the
sprite flew to the layer origin plus the raw offset ("jumps all over
the screen", user-reported). The inline-style-only live probe had
missed it: the values were right, the rendered position was not.

Corrected implementation:

- **Composed offset:** the drag delta rides in `--rg-drag-x`/
  `--rg-drag-y` (px), composed into the *same* `calc()` as the cell
  position in `<rg-rover>`'s stylesheet:
  `translate(calc(var(--rg-x) * 100% + var(--rg-drag-x, 0px)), …)`.
  The board's pointermove only sets the custom properties — never the
  inline transform.
- **Transition off during the gesture:** the 180ms slide transition
  would lag the sprite behind the cursor; pointerdown sets
  `transition: none`, `clearDrag()` restores it. Because transitions
  evaluate against the *after-change* style, restoring before the
  move-request dispatch makes the sprite slide smoothly from the
  release point to its resting cell (or back home on an illegal
  release).
- `DragState` carries `pointerId` and the dragged element; moves from
  a second pointer are ignored. The follow is free-form — the legal
  direction is decided at release by `directionFromDelta`.

Tests: four board tests (offset set during drag + transition disabled;
offset cleared on release with the move still dispatched; cleared on
pointercancel; secondary pointer ignored) and a stylesheet regression
guard in `rg-rover.test.ts` pinning the composed transform (happy-dom
applies no CSS — the only way to catch the clobbering class of bug).
Suite 193/193. Verified live with **rendered positions**
(getBoundingClientRect, not inline styles): mid-drag the sprite moved
by exactly the pointer delta (-50, -60); a trusted CDP drag on an
illegal direction snapped home with props cleared and the transition
restored.

### Design change note (2026-12-21): ordered puzzle journey

User request: provide the puzzles in order from least to most
difficult so users can progress through them. Refined in Q&A: the
journey is **generated, not a committed file collection** — one puzzle
at a time, **5 puzzles from each tier before moving on to the next**
(4 tiers × 5 = 20 puzzles total).

Design:

- **`src/generator/journey.ts`** — a fixed 20-slot journey. Slot `i`
  maps to a tier (`floor(i / 5)`, beginner → intermediate → advanced →
  expert) and to a deterministic seed derived by FNV-1a over
  `'moon-drift-journey:<slot>'`, so the whole journey is reproducible
  without committing 20 puzzle files. `generateJourneyPuzzle(slot)`
  runs the existing seeded generator for exactly **one** puzzle
  (`count: 1`) and restamps it with a stable `journey-<NN>` id /
  `Journey <NN> — <tier>` name (the generator's raw stamp embeds the
  seed, an implementation detail).
- **Win overlay** gains a middle **Next Puzzle** button
  (`next-puzzle-request`) between Play Again and New puzzle.
  `<rg-app>` keeps a session-scoped `journeySlot` cursor, deals one
  puzzle per click, and advances only on a successful deal. Outside
  the journey (all 20 dealt) or when a slot's generator run exhausts
  its budget, Next falls through to the existing random New-puzzle
  path so the button always has an effect. Journey boards clear the
  picker highlight, like all generated puzzles.
- Progress is **session-scoped** (no localStorage), consistent with
  the app's otherwise stateless design — a refresh restarts the
  journey at slot 0.

Tests: `journey.test.ts` (slot→tier mapping, seed determinism and
distinctness, one-at-a-time generation with par-band assertions,
out-of-range undefined); rg-app tests cover the deal, failed-deal
fallback, and exhausted-journey fallback paths (the barrel mock now
wraps `generateJourneyPuzzle` alongside `generatePuzzles`). Suite
202/202, lint/typecheck clean. Verified live: win tycho-04 → Next
deals a par-1 beginner board (picker cleared); solve it → Next deals a
different beginner board.

### Design change note (2026-12-21): New puzzle removed; completion state + no one-move puzzles

Two user requests, implemented together:

1. **"Do not generate any puzzles that can be solved in one move."**
2. **"Remove the 'New puzzle' button and any code that is only used by
   it."** — with the follow-up decision that, once the journey is
   finished, the overlay should show a **completion state** (chosen over
   wrapping back to slot 0 or keeping random generation).

**No one-move puzzles** — `generate.ts` gained `MIN_PAR = 2` and a
`tooEasy` rejection category: after a candidate solves on-tier, any
optimal solution shorter than `MIN_PAR` is discarded. The check runs
*after* tier classification, so a par-1 candidate on a higher-tier run
counts as off-tier (par 1 always classifies as beginner), keeping the
pinned seed-1 expert failure anchor intact. Every generation path
inherits the rule: `pnpm generate`, the journey, and (formerly) New
puzzle. Effect on the journey: beginner slots are now all par 2 —
slot 0's former par-1 triviality is rejected (13 too-easy candidates
discarded before it lands on par 2).

**New puzzle removed** — deleted from `<rg-win>` (button +
`new-puzzle-request`) and `<rg-app>` (`handleNewPuzzleRequest`,
`startNewPuzzle`, `NEW_PUZZLE_MAX_ATTEMPTS`, the random tier/seed
draw, and the now-unused `generatePuzzles`/`PUZZLE_TIERS` imports).
The journey note's "falls through to random" behaviour is **superseded**:

- `handleNextPuzzleRequest` now walks slots from the cursor; a slot
  whose generator run fails (budget exhausted — astronomically
  unlikely) is **skipped** so the journey keeps moving.
- When no slots remain, `journeyComplete` flips; the app binds it to
  `<rg-win journey-complete>`, which hides "Next Puzzle" and shows a
  "Journey complete" note. "Play Again" still replays the last puzzle.
  Dealing puzzle 20 sets the flag immediately, so winning it reveals
  the completion state directly.

Tests: rg-win covers both overlay states (Next visible/hidden, note
hidden/shown); rg-app covers first-deal, skip-a-failed-slot, and
all-slots-fail → completion (20 slot attempts, overlay swap);
`generate.test.ts` pins the journey-slot-0 seed as the too-easy
anchor (par 1 rejected, par 2 accepted) plus a par ≥ MIN_PAR sweep.
Suite 203/203, lint/typecheck clean.

### Design change note (2026-12-21): random beginner opening

User request: *"It looks like the puzzle still begins with the tycho-04
puzzle instead of a random beginner level puzzle. Please change it so it
begins with a random beginner level puzzle. Later I will want to
implement the ability to select a predefined puzzle, so don't delete
data/puzzles/tycho-04.json."*

**Startup rewire** — `ready()` now calls `startBeginnerPuzzle()` instead
of `initPuzzle(this.puzzleId)`, and the `puzzleId` property default
becomes `''` (a generated board is not a committed puzzle, so the
picker marks nothing until a committed puzzle is selected). The
fallback chain, in order:

1. **Random beginner** — up to `STARTUP_MAX_ATTEMPTS` (8) attempts at
   `generatePuzzles({ seed: random 32-bit, tier: 'beginner' })`; the
   first solver-verified result is dealt. MIN_PAR applies, so the
   opening is always par 2.
2. **Journey slot 0** — if every random seed exhausts its candidate
   budget (astronomically unlikely), deal the deterministic first
   journey puzzle and consume slot 0, so "Next Puzzle" continues with
   slot 1 instead of repeating the board.
3. **tycho-04** — last resort (impossible in practice): the default
   committed puzzle, picker highlight restored.

**tycho-04 kept** — `src/data/puzzles/tycho-04.json`, the collection
loader, and the picker all stay; the picker is the groundwork for the
planned predefined-puzzle selector. `DEFAULT_PUZZLE_ID` remains as the
final fallback anchor.

Tests: rg-app suite reworked around the new startup — three startup
tests (random beginner with pinned seed, journey fallback when
generation fails, tycho-04 last resort when both fail), and every
tycho-04-dependent test (pointer solve, keyboard, hint, undo/restart)
now loads tycho-04 through the picker first via a `loadTycho04`
helper. Suite 205/205, lint/typecheck clean.

### Design change note (2026-12-21): photo-to-puzzle import (`pnpm puzzle:import`)

User request: *"Add the ability to upload a photo of a puzzle and store its
description in `src/data/puzzles` in the same format as tycho-04.json."*
The agent's vision path was unblocked first: the local oMLX server already
served `mlx-qwen4-4bit` as a VLM (verified with a probe image), but OpenCode
assumed custom-provider models were text-only — fixed by declaring
`capabilities.input: ["text", "image"]` for the oMLX models in the user's
global OpenCode config, after which the `read` tool ingested the card photo
directly.

- **The card** is "Lunar Lockout" #23 (ADVANCED). Its five tiles map 1:1 onto
  the rover cast — red flagship at (1,4), orange (1,0), green (0,1), purple
  (3,1), yellow **(4,3)** — and the card's radial center tile is the fixed
  airlock at (2,2), confirming the transcription. (The first manual read
  placed yellow at (3,3); the in-app vision import plus a crop-and-view pixel
  check later proved (4,3) correct — see the correction below.)
- **`tools/import.ts`** — CLI: `--id --name --tier --rovers <json> [--min-par
  n] [--out dir] [--force]`. Validates with `validatePuzzle`, proves
  solvability with `solve()`, enforces par ≥ `--min-par` (default
  `MIN_PAR` = 2, matching the generator's no-one-move policy), writes
  normalised JSON (rovers sorted by id, `flagship` only when true), and
  edits `src/data/collection.ts` through a pure `registerInCollection`
  transform (import line + RAW_PUZZLES entry) that refuses to run when the
  file doesn't match the expected shape. Pure pieces exported for tests.
- **First import:** `lunar-23` "Lunar Lockout 23", tier advanced,
  solver-verified on its committed layout (par corrected below).
- Suite 220/220 (15 new import tests), lint/typecheck clean.
- **Correction (2026-12-21, during the photo-import work):** the committed
  layout had yellow at (3,3), read by eye. The in-app vision transcription
  and a crop-and-view pixel check both place yellow at **(4,3)**. The JSON
  was fixed; the puzzle now solves at **par 6**, optimal
  `[r1:S, r1:E, r1:N, r3:W, r0:N, r0:E]`.

### Design change note (2026-12-21): puzzle picker dropdown

User request: the button-per-puzzle picker "doesn't scale" once there are
many puzzles — replace it with a dropdown. `buildPicker()` in `rg-app.ts`
now builds one `<select>` (imperative DOM, matching the wrec pattern): a
disabled placeholder option with value `''` shown while the active board is
generated, then one option per `PUZZLES` entry labelled `name — tier`.
Selecting an option sets `puzzleId` (which re-inits the game);
`updatePickerActive()` syncs `select.value` with the active id, falling back
to the placeholder for generated boards and journey deals. `handleKey`
ignores keydowns whose target is the select so arrow keys navigate options
instead of driving the game. Tests drive the dropdown through
`select.value` + a `change` event (the `pickerSelect` / `loadTycho04`
helpers). Suite 220/220 at the time, lint/typecheck clean.

### Design change note (2026-12-21): in-game photo import

User request: *"add a button that can be clicked to upload an image of a
puzzle to be loaded."*

- **`src/import/photo.ts`** — the transcription pipeline: a system prompt
  pins the 5×5 contract (center tile is the airlock, 0-based coords, JSON
  only), `extractJson` tolerates fences/prose, `puzzleFromTokens` maps
  colour names onto the rover cast (red = flagship id 0) and re-validates
  through `validatePuzzle`, then `solve()` proves solvability and yields
  par. `importPhotoFromDataUrl` takes an injectable `fetch` for tests.
- **Vite dev-server proxy** (`vite.config.ts`, `omlxProxy`): the page
  POSTs same-origin to `/api/omlx/*`; the middleware forwards to
  `http://127.0.0.1:8000` injecting the Bearer key server-side (from
  `OMLX_API_KEY`, else `~/.omlx/settings.json`), so the key never reaches
  the browser. Missing key → 503, unreachable server → 502.
- **UI** (`rg-app.ts`): an "Import Photo…" button + hidden `accept="image/*"`
  file input + a status line. The import disables the button while running,
  loads the transcribed board through `startGame`, and clears `puzzleId`
  (imports are not committed puzzles — the dropdown drops to its
  placeholder). Failures surface as readable status messages.
- **wrec gotcha:** `ref` properties must be declared with type `HTMLElement`
  — declaring the file input as `HTMLInputElement` made wrec throw during
  the initial attribute scan and the whole body failed to render. Cast at
  the point of use instead.
- **End-to-end proof:** `tools/verify-photo-import.ts` runs the app's real
  `importPhotoFromDataUrl` against the card photo through the live proxy;
  the model's transcription matched the corrected layout (yellow (4,3),
  par 6), which is what caught the committed-JSON bug.
- Suite 230/230 (10 new tests), lint/typecheck clean.
- **HEIC fix (same day):** a real upload failed with
  "vision server responded with HTTP 400"; the oMLX log showed
  `Splash: "Could not process image"`, and a probe confirmed HEIC bytes
  400 while the same image as JPEG returns 200. `normalizePhoto()` now
  re-encodes every pick before upload: browser `<img>` decode (Safari reads
  HEIC), canvas re-encode to JPEG on a white base, longest side capped at
  `MAX_UPLOAD_SIDE` (2048, matching the server's `max_image_side_length`).
  Browsers that cannot decode the file (Chrome + HEIC) get a readable
  status message instead of a 400. Decode/encode steps are injectable for
  tests (happy-dom has no canvas 2d); suite 232/232.
- **Token-cap fix (same day):** the next failure was "vision server
  returned no transcription" — the oMLX log showed `finish_reason=length`
  at `max_tokens=1024`: the model reasons before answering, and on real
  photos the reasoning ate the whole budget, leaving `content` empty.
  `MAX_TRANSCRIPTION_TOKENS` is now 8192, and an empty reply with
  `finish_reason=length` reports "ran out of tokens" instead of a generic
  miss. End-to-end re-verified against the card photo.

### Design change note (2026-12-21): rover sprite centering

User report: "The rovers aren't vertically centered in their squares."
Measured in a real browser (in-app browser, `getBBox` + rects): the rover
host boxes align with the SVG cells exactly — the offset was in the sprite
geometry: the support art's bbox spanned 2..56 of the 64-unit viewBox
(center 29 vs 32) while the flagship's was already centered at 32. Shifted
every support-art y-coordinate down by 3 (beacon cy 8, antenna 9..17, body
y 17, treads y 48, eye/pupil cy 32) so its bbox is 5..59, center 32.
Re-measured: every rover's art center within ~0.02px of the cell center.

### Design change note (2026-12-21): GitHub Pages deploy

`pnpm deploy` (`tools/deploy-pages.ts`): derives owner/repo from the
origin remote and builds with base path `/<repo>/` (`PAGES_BASE`
overrides), then clones the repo into a temp dir and stages an orphan
`gh-pages` branch there — `read-tree --empty` + `clean -fd` empty the
index/worktree first (`git rm` refuses on an unborn branch), `dist/` plus
`.nojekyll` are copied in and committed under a synthetic identity — and
force-pushes it. If the `gh` CLI is available it also best-effort points
Pages at the branch (409 when already enabled is ignored). `DRY_RUN=1`
builds and stages without pushing. Note: the oMLX vision proxy is
dev-server-only, so the deployed site's photo import degrades to its
readable error instead of transcribing.

### Design change note (2026-12-21): win dialog Return-key default

User request: the "Next Puzzle" button in the "Airlock reached" dialog
should be the default activated by the Return key. Implemented as native
focused-button behavior: `RgWin.focusDefaultAction()` focuses "Next Puzzle"
(or "Play Again" when the journey is complete and the button is hidden), and
`rg-app` calls it from `propertyChangedCallback` when `isWon` turns true —
deferred one microtask because the overlay's `hidden` binding flushes after
the callback when the change arrives inside a `batchSet`. Verified in a real
browser: dialog open → shadow-root activeElement is the Next Puzzle button;
pressing Enter deals the next puzzle.

### Design change note (2026-12-21): airlock stamped-tile graphic

User supplied a photo of a physical Lunar Lockout board and asked for the
airlock to match its center tile. `rg-board` now draws the port cell as a
red square tile (`.exit-tile`) stamped with a ridge comb (`.exit-ridge`,
one SVG path): four diagonal ridges from center to corners plus, in each
triangular quadrant, seven parallel ridges clipped by the diagonals
(verticals top/bottom, horizontals left/right). A pale socket (`.exit-socket`)
with a dark hole (`.exit-hole`) replaces the old center dot, keeping the pad
readable as a target when empty. Verified in-browser against the photo.

### Design change note (2026-12-21): light & dark themes

The UI was dark-only. It now follows the device's `prefers-color-scheme`
with no manual toggle: dark remains the base theme, and a
`@media (prefers-color-scheme: light)` block on `rg-app :host` swaps the
surface and text tokens (white panels, light-blue cells, dark slate text)
while the red airlock, amber markers, and rover cast colours stay put.
Selection and hint colours deepen in light mode so state highlights stay
visible on light cells.

Supporting changes:

- The last hardcoded colors became tokens: `--rg-button-bg` (HUD + win
  buttons), `--rg-overlay` (win scrim), `--rg-exit-mark` (airlock ridge
  comb + hole — dark grooves on the red tile in both themes, split from
  `--rg-exit-dim`, which now tints only the airlock cell), and `--rg-eye`
  (rover eye socket, formerly `--rg-bg` — a dark visor in both themes so
  the sensor pupil stays legible on light surfaces).
- `styles.css` switches `color-scheme` and the page gradient per scheme;
  `index.html` splits `theme-color` into dark/light metas (dark first, so
  it doubles as the fallback for browsers that ignore `media`).
- Verified in-browser: light mode renders end-to-end with tokens resolving
  through the nested shadow trees, dark base values unchanged; 236/236
  tests, `lint`, and `typecheck` clean.

### Deviations from the original plan

- **wrec deferred to M4.** Its exact API could not be verified (registry
  access blocked), and `package.json` intentionally omits the dependency
  until it can be installed and inspected. `src/main.ts` is a plain-TS
  placeholder instead of a wrec stub.
- **M2 scope delivered as planned:** engine (`types`, `state`, `rules`,
  `game`), puzzle schema + validator, one hand-authored sample puzzle
  (`tycho-04`), collection loader, and colocated Vitest suites
  (`state.test.ts`, `rules.test.ts`, `game.test.ts`, `schema.test.ts`,
  `collection.test.ts`) covering normal gameplay, invalid moves, edge
  cases, winning states, and undo/redo semantics.
- **Rule clarification (superseded):** the exit square was originally
  treated as a plain cell for non-flagship rovers while the flagship's
  slide stopped at it. Invalid under the corrected rules — the entry port
  is a plain cell for *every* rover, wins only by the flagship coming to
  rest on it, and slides stop only on other rovers (see the rules-
  correction note).

### What exists now

```
lunar-lockout/
├── AGENTS.md, PLAN.md, prompts.md
├── package.json          # pnpm scripts: dev/build/test/lint/format/typecheck/solve/generate/puzzle:import
├── pnpm-workspace.yaml   # allowBuilds: esbuild (pnpm 12 build approval)
├── tsconfig.json         # strict TS, resolveJsonModule, noEmit, wrec paths alias
├── vite.config.ts        # Vite + Vitest (happy-dom, src + tools globs) + oMLX vision proxy
├── eslint.config.js      # ESLint 9 flat config + typescript-eslint
├── .prettierrc.json, .gitignore, index.html
├── src/
    ├── main.ts           # mounts <rg-app> (tabindex for keyboard focus)
    ├── styles.css        # page chrome: dark default, light via prefers-color-scheme
    ├── types/
    │   └── wrec.d.ts     # hand-written wrec typings (package ships none)
    ├── engine/
    │   ├── types.ts      # Board, Rover, Puzzle, Move, MoveResult, errors
    │   ├── state.ts      # packed 32-bit state encoding (5-bit slots, ABSENT=31)
    │   ├── rules.ts      # createBoard, slidePath, legalMovesFor, applyMove, isWin
    │   ├── game.ts       # Game: select/move/undo/redo/restart/subscribe
    │   ├── index.ts      # barrel
    │   └── *.test.ts     # engine unit suites
    ├── solver/
    │   ├── search.ts     # generic BFS: visited set, path reconstruction, limits
    │   ├── solver.ts     # solve()/solveFromBoard(), SolveResult, search defaults
    │   ├── index.ts      # barrel
    │   └── *.test.ts     # BFS + solver suites (pinned optimal solutions)
    ├── generator/        # seeded puzzle generation (M5)
    │   ├── rng.ts        # mulberry32 PRNG, shuffle, FNV-1a seed derivation
    │   ├── difficulty.ts # metrics, bounded state-space walk, tier classifier
    │   ├── generate.ts   # candidate loop + solver validation + rejection stats
    │   ├── journey.ts    # fixed 20-slot ordered progression (5 per tier)
    │   ├── index.ts      # barrel
    │   └── *.test.ts     # rng / difficulty / generator / journey suites
    ├── components/       # wrec Web Components (M4)
    │   ├── rg-rover.ts   # inline-SVG rover sprite, selection/hint states
    │   ├── rg-board.ts   # SVG grid + rover/marker layers; snapshotBoard helper
    │   ├── rg-hud.ts     # move counter, par, undo/redo/hint/restart
    │   ├── rg-win.ts     # victory overlay (count vs par; Play Again/Next; completion)
    │   ├── rg-app.ts     # composition root: Game, picker dropdown, photo
    │   │                 #   import, keyboard, hints, theme tokens
    │   ├── test-utils.ts # shared `until` polling helper for async renders
    │   └── *.test.ts     # component suites + smoke test
    ├── import/
    │   ├── photo.ts      # photo→puzzle: vision transcription, cast mapping,
    │   │                 #   schema validation, solver par
    │   └── photo.test.ts
    ├── dev/
    │   ├── solver-cli.ts # `pnpm solve <puzzleId>`: solve + Game replay
    │   └── solver-cli.test.ts
    └── data/
        ├── schema.ts     # validatePuzzle (collects all errors)
        ├── collection.ts # validated loader over committed puzzles
        ├── puzzles/tycho-04.json, lunar-23.json
        └── *.test.ts     # schema + collection suites
└── tools/
    ├── generate.ts       # `pnpm generate` CLI: flags, JSON/files output, report
    ├── generate.test.ts  # arg parsing + report formatting suites
    ├── import.ts         # `pnpm puzzle:import` CLI: validate + solve + write + register
    ├── import.test.ts    # arg parsing + collection registration suites
    ├── verify-photo-import.ts # live check: app import path vs dev proxy + oMLX
    └── deploy-pages.ts     # `pnpm deploy`: build + orphan gh-pages push
```

*Maintainers: update this table and the relevant milestone section as
work completes; PLAN.md is the persistent project state across
sessions.*