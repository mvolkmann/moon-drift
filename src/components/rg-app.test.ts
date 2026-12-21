/**
 * <rg-app> integration tests: the whole UI stack (app → board/rovers/hud/win)
 * driven through pointer events, keyboard controls, hints, and the picker.
 *
 * tycho-04: flagship at (2,3), entry port at (2,2); the optimal line is a
 * three-move chain — [rover 1 north, rover 2 east, rover 0 north] (par 3).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUZZLES } from '../data/collection';
// The app imports the generator barrel; the mock below wraps the real
// implementation so tests can steer it (skip a slot, exhaust the journey,
// fail startup generation). The direct `generate.ts` / `journey.ts`
// imports are NOT mocked — they give the genuine functions for computing
// expected outcomes and restoring the wrappers.
import {
  JOURNEY_SIZE,
  generateJourneyPuzzle,
  generatePuzzles,
} from '../generator';
import { generatePuzzles as realGeneratePuzzles } from '../generator/generate';
import { generateJourneyPuzzle as realGenerateJourneyPuzzle } from '../generator/journey';
// Side-effect import keeps the module (and its custom-element registration)
// alive; `RgApp` itself is only used as a type.
import './rg-app';
import type { RgApp } from './rg-app';
import { until } from './test-utils';

vi.mock('../generator', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../generator')>();
  return {
    ...actual,
    generatePuzzles: vi.fn(actual.generatePuzzles),
    generateJourneyPuzzle: vi.fn(actual.generateJourneyPuzzle),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  // The wrappers must keep delegating to the real generator for later tests.
  vi.mocked(generatePuzzles).mockImplementation(realGeneratePuzzles);
  vi.mocked(generateJourneyPuzzle).mockImplementation(
    realGenerateJourneyPuzzle,
  );
});

/** A generator run that produced nothing (budget exhausted). */
const emptyResult = () => ({
  puzzles: [],
  complete: false,
  attempts: 1,
  rejections: {
    unsolvable: 1,
    truncated: 0,
    alreadyWon: 0,
    tooEasy: 0,
    offTier: 0,
  },
});

interface RoverElement extends HTMLElement {
  roverId: number;
  x: number;
  y: number;
  flagship: boolean;
  selected: boolean;
  hinted: boolean;
}

async function mountedApp(): Promise<RgApp> {
  const el = document.createElement('rg-app') as RgApp;
  document.body.append(el);
  await until(() => {
    const board = el.shadowRoot?.querySelector('rg-board');
    return (board?.shadowRoot?.querySelectorAll('.cell').length ?? 0) === 25;
  });
  return el;
}

function appBoardRoot(app: RgApp): ShadowRoot {
  const board = app.shadowRoot!.querySelector('rg-board');
  const root = board === null ? null : board.shadowRoot;
  if (root === null) {
    throw new Error('rg-board shadow root missing');
  }
  return root;
}



function marker(root: ShadowRoot, direction: string): HTMLElement {
  const found = Array.from(root.querySelectorAll('.marker')).find(
    (node) => (node as HTMLElement).dataset.direction === direction,
  );
  if (found === undefined) {
    throw new Error('no marker for direction ' + direction);
  }
  return found as HTMLElement;
}

function press(app: RgApp, key: string, init: KeyboardEventInit = {}): void {
  app.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
}

function nextPuzzleButton(app: RgApp): HTMLButtonElement {
  const win = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
  const buttons = Array.from(
    win.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  return buttons[1];
}

/** The picker dropdown inside the app's shadow root. */
function pickerSelect(app: RgApp): HTMLSelectElement {
  const picker = app.shadowRoot!.querySelector('.picker')!;
  return picker.querySelector('select') as HTMLSelectElement;
}

/** Loads the committed tycho-04 puzzle through the picker dropdown. */
async function loadTycho04(app: RgApp): Promise<void> {
  const select = pickerSelect(app);
  select.value = 'tycho-04';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => app.puzzleId === 'tycho-04');
  await until(
    () => appBoardRoot(app).querySelectorAll('rg-rover').length === 5,
  );
}

/** Plays tycho-04's three-move optimal line and waits for the win overlay. */
async function winTycho04(app: RgApp): Promise<void> {
  await loadTycho04(app);
  const boardRoot = appBoardRoot(app);
  await until(() => boardRoot.querySelectorAll('rg-rover').length === 5);

  // Move 1 — orange (rover 1) north, stopping against yellow at (3,0).
  await selectRover(app, 1);
  await until(() => boardRoot.querySelectorAll('.marker').length === 1);
  marker(boardRoot, 'north').click();
  await until(() => app.moveCount === 1);

  // Move 2 — green (rover 2) east, stopping against orange at (3,1).
  await selectRover(app, 2);
  await until(() => boardRoot.querySelectorAll('.marker').length === 1);
  marker(boardRoot, 'east').click();
  await until(() => app.moveCount === 2);

  // Move 3 — the red flagship north onto the airlock, blocked by green.
  await selectRover(app, 0);
  await until(() => boardRoot.querySelectorAll('.marker').length === 2);
  marker(boardRoot, 'north').click();
  await until(() => app.isWon);
}

async function selectRover(app: RgApp, roverId: number): Promise<void> {
  const boardRoot = appBoardRoot(app);
  const rover = boardRoot.querySelectorAll(
    'rg-rover',
  )[roverId] as RoverElement;
  await until(() => rover.shadowRoot?.querySelector('.art') !== null);
  (rover.shadowRoot!.querySelector('.art') as HTMLElement).click();
  await until(() => app.selectedRoverId === roverId);
}

describe('rg-app', () => {
  it('mounts with a random beginner puzzle', async () => {
    // Pin the startup seed so the generated board is deterministic.
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0.5);

    const expected = realGeneratePuzzles({
      seed: Math.floor(0.5 * 2 ** 32),
      tier: 'beginner',
      count: 1,
    });
    expect(expected.puzzles.length).toBe(1);
    const expectedRovers = expected.puzzles[0].puzzle.rovers;

    const app = await mountedApp();
    const boardRoot = appBoardRoot(app);
    expect(boardRoot.querySelectorAll('.cell').length).toBe(25);
    await until(() => {
      const rovers = Array.from(
        boardRoot.querySelectorAll('rg-rover'),
      ) as RoverElement[];
      return (
        rovers.length === expectedRovers.length &&
        rovers.every(
          (rover, index) =>
            rover.roverId === expectedRovers[index].id &&
            rover.x === expectedRovers[index].x &&
            rover.y === expectedRovers[index].y,
        )
      );
    });
    // MIN_PAR policy: beginner puzzles are par 2.
    expect(app.par).toBe(2);
    expect(app.moveCount).toBe(0);
    // Generated boards are not committed puzzles — the dropdown shows its
    // placeholder, nothing committed is selected.
    expect(app.puzzleId).toBe('');
    expect(pickerSelect(app).value).toBe('');
  });

  it('falls back to the journey first puzzle when startup generation fails', async () => {
    // Every random seed comes up empty: journey slot 0 takes over — and
    // is consumed, so "Next Puzzle" continues with slot 1.
    vi.mocked(generatePuzzles).mockImplementation(emptyResult);

    const app = await mountedApp();

    const expected = realGenerateJourneyPuzzle(0);
    expect(expected).toBeDefined();
    const expectedRovers = expected!.puzzle.rovers;
    await until(() => {
      const rovers = Array.from(
        appBoardRoot(app).querySelectorAll('rg-rover'),
      ) as RoverElement[];
      return (
        rovers.length === expectedRovers.length &&
        rovers.every(
          (rover, index) =>
            rover.roverId === expectedRovers[index].id &&
            rover.x === expectedRovers[index].x &&
            rover.y === expectedRovers[index].y,
        )
      );
    });
    expect(app.par).toBe(2);
    expect(app.puzzleId).toBe('');
  });

  it('falls back to the default committed puzzle when both startup paths fail', async () => {
    vi.mocked(generatePuzzles).mockImplementation(emptyResult);
    vi.mocked(generateJourneyPuzzle).mockReturnValue(undefined);

    const app = await mountedApp();

    await until(() => app.puzzleId === 'tycho-04' && app.par === 3);
    await until(
      () => appBoardRoot(app).querySelectorAll('rg-rover').length === 5,
    );
    expect(pickerSelect(app).value).toBe('tycho-04');
  });

  it('solves tycho-04 through pointer interactions', async () => {
    const app = await mountedApp();
    await loadTycho04(app);
    const boardRoot = appBoardRoot(app);
    await until(() => boardRoot.querySelectorAll('rg-rover').length === 5);

    // Move 1 — orange (rover 1) at (3,2) slides north and stops at (3,1),
    // against yellow at (3,0). Its only resting slide.
    await selectRover(app, 1);
    await until(() => boardRoot.querySelectorAll('.marker').length === 1);
    marker(boardRoot, 'north').click();
    await until(() => app.moveCount === 1);
    expect(app.isWon).toBe(false);

    // Move 2 — green (rover 2) at (0,1) slides east and stops at (2,1),
    // against orange at (3,1). Its only resting slide.
    await selectRover(app, 2);
    await until(() => boardRoot.querySelectorAll('.marker').length === 1);
    marker(boardRoot, 'east').click();
    await until(() => app.moveCount === 2);
    expect(app.isWon).toBe(false);

    // Move 3 — the red flagship now has two resting slides: east (a dead
    // end) and north, the winning one — it jets over the port and comes
    // to rest on it at (2,2), blocked by green at (2,1).
    await selectRover(app, 0);
    await until(() => boardRoot.querySelectorAll('.marker').length === 2);
    marker(boardRoot, 'north').click();
    await until(() => app.isWon);
    expect(app.moveCount).toBe(3);

    // Victory overlay: visible, correct count, right-on-par verdict.
    const win = app.shadowRoot!.querySelector('rg-win')!;
    await until(() => !win.hasAttribute('hidden'));
    const winRoot = win.shadowRoot!;
    await until(() => winRoot.querySelector('.card') !== null);
    const scores = winRoot.querySelectorAll('.score b');
    expect((scores[0] as HTMLElement).textContent).toBe('3');
    expect((scores[1] as HTMLElement).textContent).toBe('right on par.');

    // Play Again restarts and hides the overlay.
    const playAgain = winRoot.querySelector('button') as HTMLButtonElement;
    playAgain.click();
    await until(() => app.moveCount === 0);
    await until(() => win.hasAttribute('hidden'));
  });

  it('drives the game with keyboard controls', async () => {
    const app = await mountedApp();
    await loadTycho04(app);

    // Arrows do nothing without a selection.
    press(app, 'ArrowRight');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.moveCount).toBe(0);

    // Tab selects the topmost rover — yellow at (3,0) on tycho-04;
    // ArrowDown slides it south, stopping at (3,1) against orange at (3,2).
    // (East would jet off the grid: row 0 is empty beyond the rover.)
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 4);
    press(app, 'ArrowDown');
    await until(() => app.moveCount === 1);

    // Z undoes, Y redoes.
    press(app, 'z');
    await until(() => app.moveCount === 0);
    press(app, 'y');
    await until(() => app.moveCount === 1);

    // Cmd/Ctrl+Z undoes, Shift+Cmd/Ctrl+Z redoes.
    press(app, 'z', { metaKey: true });
    await until(() => app.moveCount === 0);
    press(app, 'z', { metaKey: true, shiftKey: true });
    await until(() => app.moveCount === 1);

    // R restarts and clears the selection.
    press(app, 'r');
    await until(() => app.moveCount === 0 && app.selectedRoverId === -1);

    // After a deselect Tab returns to the top of the board; the next Tab
    // cycles in roster order (rover 4 wraps to rover 0). Escape deselects.
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 4);
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 0);
    press(app, 'Escape');
    await until(() => app.selectedRoverId === -1);
  });

  it('keeps the selection clear on a new puzzle and Tabs to the topmost rover', async () => {
    const app = await mountedApp();
    await loadTycho04(app);
    const boardRoot = appBoardRoot(app);

    // Solve tycho-04's three-move chain to reach the win overlay.
    await selectRover(app, 1);
    await until(() => boardRoot.querySelectorAll('.marker').length === 1);
    marker(boardRoot, 'north').click();
    await until(() => app.moveCount === 1);
    await selectRover(app, 2);
    await until(() => boardRoot.querySelectorAll('.marker').length === 1);
    marker(boardRoot, 'east').click();
    await until(() => app.moveCount === 2);
    await selectRover(app, 0);
    await until(() => boardRoot.querySelectorAll('.marker').length === 2);
    marker(boardRoot, 'north').click();
    await until(() => app.isWon);

    // "Next Puzzle" deals a fresh board: nothing is selected on it.
    const winRoot = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
    const next = Array.from(
      winRoot.querySelectorAll('button'),
    )[1] as HTMLButtonElement;
    next.click();
    await until(() => app.moveCount === 0 && !app.isWon);
    await until(() => app.selectedRoverId === -1);

    // One Tab press focuses the topmost rover of the new board.
    const rovers = Array.from(
      boardRoot.querySelectorAll('rg-rover'),
    ) as RoverElement[];
    const topmost = [...rovers].sort(
      (a, b) => a.y - b.y || a.x - b.x,
    )[0].roverId;
    press(app, 'Tab');
    await until(() => app.selectedRoverId === topmost);
  });

  it('highlights the optimal first move as a hint', async () => {
    const app = await mountedApp();
    await loadTycho04(app);
    // The optimal line opens with orange (rover 1) sliding north.
    press(app, 'h');
    await until(() => app.hintRoverId === 1 && app.hintDirection === 'north');

    const boardRoot = appBoardRoot(app);
    await until(() => boardRoot.querySelectorAll('.hint-marker').length === 1);
    const hintMarker = boardRoot.querySelector(
      '.hint-marker',
    ) as HTMLElement;
    expect(hintMarker.dataset.direction).toBe('north');
    const orange = boardRoot.querySelectorAll(
      'rg-rover',
    )[1] as RoverElement;
    await until(() => orange.hinted === true);

    // Any state change (selection) clears the hint.
    press(app, 'Tab');
    await until(() => app.hintRoverId === -1 && app.hintDirection === '');
    expect(boardRoot.querySelectorAll('.hint-marker').length).toBe(0);
  });

  it('drives undo and restart through the HUD buttons', async () => {
    const app = await mountedApp();
    await loadTycho04(app);
    // Tab selects the topmost rover (yellow at (3,0) on tycho-04); south
    // stops it at (3,1) against orange at (3,2).
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 4);
    press(app, 'ArrowDown');
    await until(() => app.moveCount === 1);

    const hud = app.shadowRoot!.querySelector('rg-hud')!.shadowRoot!;
    const buttons = Array.from(
      hud.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    // Order: Undo, Redo, Hint, Restart.
    await until(() => buttons[0].hasAttribute('disabled') === false);
    buttons[3].click(); // Restart.
    await until(() => app.moveCount === 0);
    await until(() => buttons[0].hasAttribute('disabled') === true);
  });

  it('lists the collection in the picker dropdown and tracks the active puzzle', async () => {
    const app = await mountedApp();
    const select = pickerSelect(app);
    // One option per committed puzzle, plus the generated-board placeholder.
    expect(select.options.length).toBe(PUZZLES.length + 1);
    expect(select.options[0].value).toBe('');
    expect(select.options[0].disabled).toBe(true);
    expect(select.options[1].textContent).toContain(PUZZLES[0].name);
    // The opening board is generated — the placeholder shows.
    expect(select.value).toBe('');

    // Choosing a committed puzzle loads it; the dropdown tracks it.
    select.value = PUZZLES[0].id;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => app.puzzleId === PUZZLES[0].id);
    await until(() => select.value === PUZZLES[0].id);
    expect(app.moveCount).toBe(0);

    // Keyboard shortcuts stay out of the dropdown's way: a keydown aimed
    // at the select must not drive the game.
    const before = app.moveCount;
    select.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'r', bubbles: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.moveCount).toBe(before);
  });

  it('exposes the photo import control wired to a hidden file input', async () => {
    const app = await mountedApp();
    const root = app.shadowRoot!;
    const button = root.querySelector('button.import') as HTMLButtonElement;
    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    const status = root.querySelector('.status') as HTMLElement;
    expect(button).not.toBeNull();
    expect(input).not.toBeNull();
    expect(input.accept).toBe('image/*');
    // The status line only appears once an import runs.
    expect(status.hidden).toBe(true);

    // Clicking the button opens the OS file picker.
    const clickSpy = vi.spyOn(input, 'click');
    button.click();
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('deals the first journey puzzle from the win overlay', async () => {
    const app = await mountedApp();
    await winTycho04(app);

    // Slot 0 is the first beginner puzzle; the real generator (wrapped by
    // the barrel mock) makes it deterministic.
    const expected = realGenerateJourneyPuzzle(0);
    expect(expected).toBeDefined();
    const expectedRovers = expected!.puzzle.rovers;

    nextPuzzleButton(app).click();

    await until(() => {
      const rovers = Array.from(
        appBoardRoot(app).querySelectorAll('rg-rover'),
      ) as RoverElement[];
      return (
        rovers.length === expectedRovers.length &&
        rovers.every(
          (rover, index) =>
            rover.roverId === expectedRovers[index].id &&
            rover.x === expectedRovers[index].x &&
            rover.y === expectedRovers[index].y,
        )
      );
    });
    expect(app.par).toBe(expected!.par);
    // MIN_PAR policy: beginner puzzles are par 2 (the one-move end of the
    // band is rejected by the generator).
    expect(app.par).toBe(2);
    expect(app.isWon).toBe(false);
    expect(app.moveCount).toBe(0);
    expect(app.journeyComplete).toBe(false);
    // One puzzle per request: exactly slot 0 was dealt.
    expect(vi.mocked(generateJourneyPuzzle)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(generateJourneyPuzzle)).toHaveBeenCalledWith(0);
    // Journey boards are not committed puzzles — the dropdown drops back
    // to its placeholder.
    expect(app.puzzleId).toBe('');
    expect(pickerSelect(app).value).toBe('');
  });

  it('skips a journey slot whose generation fails and deals the next one', async () => {
    const app = await mountedApp();
    await winTycho04(app);

    // Slot 0's generator run comes up empty; the journey skips it and
    // deals slot 1 instead (the real generator makes slot 1 deterministic).
    vi.mocked(generateJourneyPuzzle).mockImplementation((slot) =>
      slot === 0 ? undefined : realGenerateJourneyPuzzle(slot),
    );

    const expected = realGenerateJourneyPuzzle(1);
    expect(expected).toBeDefined();
    const expectedRovers = expected!.puzzle.rovers;

    nextPuzzleButton(app).click();

    await until(() => {
      const rovers = Array.from(
        appBoardRoot(app).querySelectorAll('rg-rover'),
      ) as RoverElement[];
      return (
        rovers.length === expectedRovers.length &&
        rovers.every(
          (rover, index) =>
            rover.roverId === expectedRovers[index].id &&
            rover.x === expectedRovers[index].x &&
            rover.y === expectedRovers[index].y,
        )
      );
    });
    expect(app.par).toBe(expected!.par);
    expect(app.isWon).toBe(false);
    expect(app.moveCount).toBe(0);
    expect(app.journeyComplete).toBe(false);
    // Slots were tried in order: 0 failed, 1 dealt.
    expect(vi.mocked(generateJourneyPuzzle).mock.calls.flat()).toEqual([
      0, 1,
    ]);
    expect(app.puzzleId).toBe('');
    expect(pickerSelect(app).value).toBe('');
  });

  it('switches to the completion state when every remaining slot fails', async () => {
    const app = await mountedApp();
    await winTycho04(app);

    // Every remaining slot exhausts its candidate budget (astronomically
    // unlikely in practice): the journey runs out and the overlay
    // completes — no random boards, no dead button.
    vi.mocked(generateJourneyPuzzle).mockReturnValue(undefined);

    nextPuzzleButton(app).click();

    expect(app.journeyComplete).toBe(true);
    expect(vi.mocked(generateJourneyPuzzle)).toHaveBeenCalledTimes(
      JOURNEY_SIZE,
    );
    // The overlay's Next button hides; the completion note takes its place.
    await until(() => {
      const root = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
      const next = root.querySelectorAll('button')[1] as
        | HTMLElement
        | undefined;
      return next?.hasAttribute('hidden') === true;
    });
    const winRoot = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
    const note = winRoot.querySelector('.complete') as HTMLElement;
    expect(note.hasAttribute('hidden')).toBe(false);
    expect(note.textContent).toContain('Journey complete');
  });
});