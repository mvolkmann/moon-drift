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
// implementation so tests can steer it (force a budget exhaustion). The
// direct `generate.ts` / `journey.ts` imports are NOT mocked — they give
// the genuine functions for computing expected outcomes and restoring the
// wrapper.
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

function statValues(app: RgApp): string[] {
  const hud = app.shadowRoot!.querySelector('rg-hud');
  const root = hud === null ? null : hud.shadowRoot;
  if (root === null) {
    return [];
  }
  return Array.from(root.querySelectorAll('.stat b')).map(
    (node) => node.textContent ?? '',
  );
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

function newPuzzleButton(app: RgApp): HTMLButtonElement {
  const win = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
  const buttons = Array.from(
    win.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  // Order: Play again, Next puzzle (journey), New puzzle (random).
  return buttons[2];
}

function nextPuzzleButton(app: RgApp): HTMLButtonElement {
  const win = app.shadowRoot!.querySelector('rg-win')!.shadowRoot!;
  const buttons = Array.from(
    win.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  return buttons[1];
}

/** Plays tycho-04's three-move optimal line and waits for the win overlay. */
async function winTycho04(app: RgApp): Promise<void> {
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
  it('mounts with the default puzzle rendered', async () => {
    const app = await mountedApp();
    const boardRoot = appBoardRoot(app);
    expect(boardRoot.querySelectorAll('.cell').length).toBe(25);
    expect(boardRoot.querySelectorAll('rg-rover').length).toBe(5);
    await until(() => statValues(app).join('|') === '0|3');
    expect(statValues(app)).toEqual(['0', '3']);
  });

  it('solves tycho-04 through pointer interactions', async () => {
    const app = await mountedApp();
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

    // Play again restarts and hides the overlay.
    const playAgain = winRoot.querySelector('button') as HTMLButtonElement;
    playAgain.click();
    await until(() => app.moveCount === 0);
    await until(() => win.hasAttribute('hidden'));
  });

  it('drives the game with keyboard controls', async () => {
    const app = await mountedApp();

    // Arrows do nothing without a selection.
    press(app, 'ArrowRight');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.moveCount).toBe(0);

    // Tab selects the first rover; ArrowRight moves it east, stopping at
    // (3,3) against purple at (4,3).
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 0);
    press(app, 'ArrowRight');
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

    // Tab cycles through rovers in id order; Escape deselects.
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 0);
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 1);
    press(app, 'Escape');
    await until(() => app.selectedRoverId === -1);
  });

  it('highlights the optimal first move as a hint', async () => {
    const app = await mountedApp();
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
    press(app, 'Tab');
    await until(() => app.selectedRoverId === 0);
    press(app, 'ArrowRight');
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

  it('lists the collection in the picker with the active puzzle marked', async () => {
    const app = await mountedApp();
    const picker = app.shadowRoot!.querySelector('.picker')!;
    const buttons = Array.from(
      picker.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    expect(buttons.length).toBe(PUZZLES.length);
    expect(buttons[0].textContent).toBe(PUZZLES[0].name);
    expect(buttons[0].classList.contains('active')).toBe(true);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');

    // Clicking the active puzzle is a no-op.
    buttons[0].click();
    await until(() => app.puzzleId === PUZZLES[0].id);
    expect(app.moveCount).toBe(0);
  });

  it('starts a freshly generated puzzle from the win overlay', async () => {
    const app = await mountedApp();
    // Pin the random tier (index 0 → beginner) and seed (0.5 → 2147483648)
    // so the generated outcome is deterministic.
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0);
    random.mockReturnValueOnce(0.5);

    const expected = realGeneratePuzzles({
      seed: Math.floor(0.5 * 2 ** 32),
      tier: 'beginner',
      count: 1,
    });
    expect(expected.puzzles.length).toBe(1);
    const expectedRovers = expected.puzzles[0].puzzle.rovers;

    newPuzzleButton(app).click();

    // The generated board replaces tycho-04, down to rover count.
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
    expect(app.par).toBe(expected.puzzles[0].par);
    expect(app.isWon).toBe(false);
    expect(app.moveCount).toBe(0);
    // The picker only lists committed puzzles — nothing stays highlighted.
    expect(app.puzzleId).toBe('');
    const picker = app.shadowRoot!.querySelector('.picker')!;
    expect(picker.querySelectorAll('button.active').length).toBe(0);
  });

  it('retries generation and falls back to the default puzzle when attempts run out', async () => {
    const app = await mountedApp();
    const mocked = vi.mocked(generatePuzzles);
    const emptyResult = () => ({
      puzzles: [],
      complete: false,
      attempts: 1,
      rejections: { unsolvable: 1, truncated: 0, alreadyWon: 0, offTier: 0 },
    });

    // Pin tier (index 0 → beginner) and seed (0) for every attempt.
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValue(0);

    // First attempt comes up empty; the retry uses the real generator, so
    // the accepted puzzle is deterministic.
    mocked.mockImplementationOnce(emptyResult);
    const expected = realGeneratePuzzles({
      seed: 0,
      tier: 'beginner',
      count: 1,
    });
    expect(expected.puzzles.length).toBe(1);
    const expectedRovers = expected.puzzles[0].puzzle.rovers;

    newPuzzleButton(app).click();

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
    expect(app.par).toBe(expected.puzzles[0].par);

    // From here on every attempt exhausts its budget: the app falls back to
    // the default committed puzzle so the button always has an effect.
    mocked.mockImplementation(emptyResult);
    newPuzzleButton(app).click();
    await until(() => app.puzzleId === 'tycho-04' && app.par === 3);
    await until(
      () => appBoardRoot(app).querySelectorAll('rg-rover').length === 5,
    );
    const picker = app.shadowRoot!.querySelector('.picker')!;
    expect(picker.querySelectorAll('button.active').length).toBe(1);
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
    // Beginner band: par 1–2.
    expect(app.par).toBeGreaterThanOrEqual(1);
    expect(app.par).toBeLessThanOrEqual(2);
    expect(app.isWon).toBe(false);
    expect(app.moveCount).toBe(0);
    // One puzzle per request: exactly slot 0 was dealt.
    expect(vi.mocked(generateJourneyPuzzle)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(generateJourneyPuzzle)).toHaveBeenCalledWith(0);
    // Journey boards are not committed puzzles — nothing stays highlighted.
    expect(app.puzzleId).toBe('');
    const picker = app.shadowRoot!.querySelector('.picker')!;
    expect(picker.querySelectorAll('button.active').length).toBe(0);
  });

  it('falls back to a random puzzle when journey generation fails', async () => {
    const app = await mountedApp();
    await winTycho04(app);

    vi.mocked(generateJourneyPuzzle).mockReturnValue(undefined);
    // Pin the random tier (index 0 → beginner) and seed (0.5 → 2147483648)
    // so the fallback outcome is deterministic.
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0);
    random.mockReturnValueOnce(0.5);

    const expected = realGeneratePuzzles({
      seed: Math.floor(0.5 * 2 ** 32),
      tier: 'beginner',
      count: 1,
    });
    expect(expected.puzzles.length).toBe(1);
    const expectedRovers = expected.puzzles[0].puzzle.rovers;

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
    expect(app.par).toBe(expected.puzzles[0].par);
    expect(app.puzzleId).toBe('');
  });

  it('falls back to a random puzzle once the journey is exhausted', async () => {
    const app = await mountedApp();
    await winTycho04(app);

    // Fast-forward the journey cursor past the last slot.
    (app as unknown as { journeySlot: number }).journeySlot = JOURNEY_SIZE;

    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0);
    random.mockReturnValueOnce(0.5);
    const expected = realGeneratePuzzles({
      seed: Math.floor(0.5 * 2 ** 32),
      tier: 'beginner',
      count: 1,
    });
    expect(expected.puzzles.length).toBe(1);
    const expectedRovers = expected.puzzles[0].puzzle.rovers;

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
    expect(app.par).toBe(expected.puzzles[0].par);
    // No journey slot was consulted outside the journey.
    expect(vi.mocked(generateJourneyPuzzle)).not.toHaveBeenCalled();
    expect(app.puzzleId).toBe('');
  });
});