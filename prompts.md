# OpenCode prompts for this project

I'd approach this as a **multi-stage agentic development project**.
Give OpenCode an overarching objective, then use successive prompts
to build, test, and refine the game.

I'd create an original sliding-robot puzzle inspired by Lunar Lockout,
with its own name, visual identity, and puzzle layouts.

## 1. Project planning and architecture

Start OpenCode in Plan mode (see dropdown under chat input)
and issue this prompt.

```text
I want to build a browser-based sliding-robot logic puzzle
inspired by Lunar Lockout.

The player moves robots around a grid, using other robots
as stopping points, with the objective of getting a designated
robot onto a target square.

Create an original game with original artwork and puzzle layouts.

Inspect the existing repository and AGENTS.md. Propose a
technical architecture and an incremental implementation plan.

I suggest TypeScript, web components (using the wrec npm library),
and Vite for the frontend.

The architecture should support:
- A deterministic game engine
- Data-driven puzzle definitions
- Move validation
- Undo and redo
- An automated puzzle solver
- Difficulty estimation
- Automated puzzle generation
- Responsive game controls
- Comprehensive automated testing

Identify dependencies between features and
break the work into independently testable milestones.

Save the implementation plan as PLAN.md.
```

This provided a plan summary, including numbered milestones.

## 2. Implement the game engine

Switch to Build mode.

```text
Read AGENTS.md and PLAN.md and implement the core game engine.

Keep the game logic independent of the UI. Define precise
movement rules, board state, legal moves, win conditions,
and move history.

Create unit tests covering normal gameplay, invalid moves,
edge cases, and winning states.

Work autonomously. Run the tests, investigate failures,
and fix them before proceeding.

Update PLAN.md to reflect completed work.
```

## 3. Build the puzzle solver

A solver is particularly valuable because
it lets you verify puzzles automatically.

```text
Implement an automated puzzle solver using breadth-first
search to find the minimum number of moves needed to solve
a puzzle.

Include:
- Efficient board-state representation
- Duplicate-state detection
- Detection of unsolvable puzzles
- Optimal solution reconstruction
- Search limits for computationally expensive puzzles

Expose the solver through a reusable TypeScript API.

Write tests verifying solution correctness and optimality.
Run the tests and resolve any failures.
```

## 4. Build the playable interface

```text
Implement the complete interactive game UI using the
existing game engine.

Use an original lunar exploration aesthetic with polished
robot designs, a clear grid, and smooth movement animations.

Include:
- Mouse, touch, and keyboard controls
- Selected robot highlighting
- Valid move indicators
- Move counter
- Undo, redo, and restart
- Puzzle selection
- Victory screen
- Solver-powered hints
- Responsive desktop and mobile layouts

Follow AGENTS.md and place reusable UI components in
src/components/.

Launch the application and verify that a player can
complete a puzzle from start to finish.
```

## 5. Generate puzzles automatically

```text
Implement a procedural puzzle generator that creates
original, solvable puzzle layouts.

Use the solver to validate every generated puzzle and
determine its minimum solution length.

Develop a difficulty classification system using factors
such as solution length, branching factor, and required
robot interactions.

Generate a curated collection of 40 puzzles spanning
beginner, intermediate, advanced, and expert difficulty.

Provide reproducible generation through random seeds.
Add a pnpm command for generating additional puzzles.
```

## 6. Perform autonomous quality assurance

```text
Act as a senior QA engineer and independently review the
entire application against PLAN.md.

Test gameplay, puzzle solvability, animations, accessibility,
responsive layouts, keyboard controls, and edge cases.

Where possible, use browser automation to play through
puzzles and verify actual user interactions.

Fix every reproducible defect you discover. Continue
testing until the application satisfies the requirements.

Run pnpm test, pnpm lint, and pnpm build.
Update PLAN.md and report any outstanding issues.
```

## 7. Use an autonomous continuation prompt

You can reuse this prompt whenever OpenCode completes a milestone or starts a fresh session.

```text
Read AGENTS.md, PLAN.md, and the current implementation.

Identify the highest-priority unfinished milestone and
complete it autonomously.

Inspect existing code before making changes. Implement,
test, and verify your work. Fix failures as they arise
and update PLAN.md.

Continue through subsequent milestones until the project
is complete or you encounter a decision that genuinely
requires my input.

Do not stop merely to describe what you intend to do.
```

## Recommended development sequence

| Milestone | Deliverable                          |
|-----------|--------------------------------------|
| 1         | Architecture and implementation plan |
| 2         | Tested game engine                   |
| 3         | Optimal puzzle solver                |
| 4         | Playable browser game                |
| 5         | Procedural puzzle generator          |
| 6         | Curated puzzle collection            |
| 7         | QA and visual polish                 |

The most important part of making this agentic is having OpenCode maintain `PLAN.md` as persistent project state. Each new session can inspect the repository, determine what remains, and resume work without you having to reconstruct the context.
