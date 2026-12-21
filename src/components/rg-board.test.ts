/**
 * <rg-board> tests: grid rendering, rover element lifecycle, destination
 * markers, hint display, drag handling, and the directionFromDelta helper.
 */

import type { Board, Puzzle } from '../engine/types';
import { applyMove, createBoard } from '../engine/rules';
import { describe, expect, it } from 'vitest';
// Value import keeps the module (and its custom-element registration) alive;
// `RgBoard` itself is only used as a type.
import { directionFromDelta, snapshotBoard } from './rg-board';
import type { RgBoard } from './rg-board';
import { ROVER_CAST } from './rg-rover';
import { until } from './test-utils';

interface RoverElement extends HTMLElement {
  roverId: number;
  x: number;
  y: number;
  flagship: boolean;
  selected: boolean;
  hinted: boolean;
}

/** Flagship one slide from the port (east rests on it, blocked at (3,2)). */
const dashPuzzle: Puzzle = {
  id: 'test-dash',
  name: 'Dash',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 3, y: 2 },
  ],
};

/**
 * Flagship plus a support rover on the entry port cell. Rovers may occupy
 * the port mid-game — that is legal, and it is how wins are set up; only
 * the *start* position is banned, which is a data rule the schema enforces,
 * not an engine one. So this board is legitimate render-test data.
 */
const duoPuzzle: Puzzle = {
  id: 'test-duo',
  name: 'Duo',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 2, flagship: true },
    { id: 1, x: 2, y: 2 },
  ],
};

/**
 * Four rovers arranged so the flagship (rover 0) has exactly two resting
 * slides: south stops at (0,3) before rover 3, east stops at (3,0) before
 * rover 1. Rovers 2 and 3 give the board its only other legal moves.
 */
const multiPuzzle: Puzzle = {
  id: 'test-multi',
  name: 'Multi',
  tier: 'beginner',
  grid: { width: 5, height: 5 },
  rovers: [
    { id: 0, x: 0, y: 0, flagship: true },
    { id: 1, x: 4, y: 0 },
    { id: 2, x: 2, y: 3 },
    { id: 3, x: 0, y: 4 },
  ],
};

async function mountedBoard(board: Board): Promise<RgBoard> {
  const el = document.createElement('rg-board') as RgBoard;
  el.board = snapshotBoard(board);
  document.body.append(el);
  await until(
    () =>
      (el.shadowRoot?.querySelectorAll('.cell').length ?? 0) ===
      board.width * board.height,
  );
  return el;
}

function roversOf(board: RgBoard): RoverElement[] {
  return Array.from(
    board.shadowRoot!.querySelectorAll('rg-rover'),
  ) as RoverElement[];
}

function markersOf(board: RgBoard): HTMLDivElement[] {
  return Array.from(
    board.shadowRoot!.querySelectorAll('.marker'),
  ) as HTMLDivElement[];
}

describe('directionFromDelta', () => {
  it('maps drag deltas to the dominant axis', () => {
    expect(directionFromDelta(30, 0)).toBe('east');
    expect(directionFromDelta(-30, 5)).toBe('west');
    expect(directionFromDelta(5, 30)).toBe('south');
    expect(directionFromDelta(0, -30)).toBe('north');
  });

  it('breaks ties toward the horizontal axis', () => {
    expect(directionFromDelta(20, 20)).toBe('east');
    expect(directionFromDelta(-20, -20)).toBe('west');
  });

  it('treats sub-threshold movement as a tap', () => {
    expect(directionFromDelta(10, 0)).toBeNull();
    expect(directionFromDelta(0, 15)).toBeNull();
    expect(directionFromDelta(0, 0)).toBeNull();
    expect(directionFromDelta(5, 5, 10)).toBeNull();
  });
});

describe('rg-board', () => {
  it('renders one cell rect per grid square and marks the entry port', async () => {
    const el = await mountedBoard(createBoard(dashPuzzle));
    const root = el.shadowRoot!;
    expect(root.querySelectorAll('.cell').length).toBe(25);
    // The port is fixed at the grid center (2,2): one stamped tile — cell,
    // red tile, ridge comb, pale socket, dark hole.
    expect(root.querySelectorAll('.exit-cell').length).toBe(1);
    expect(root.querySelectorAll('.exit-tile').length).toBe(1);
    expect(root.querySelectorAll('.exit-socket').length).toBe(1);
    expect(root.querySelectorAll('.exit-hole').length).toBe(1);
    const ridge = root.querySelector('.exit-ridge') as SVGPathElement;
    // 4 corner diagonals + 7 offsets × 4 comb ridges.
    expect(ridge.getAttribute('d')?.split('M').length).toBe(1 + 4 + 28);
  });

  it('creates one rover element per rover with the right state', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    const rovers = roversOf(el);
    expect(rovers.length).toBe(2);
    expect(rovers[0].roverId).toBe(0);
    expect(rovers[0].flagship).toBe(true);
    expect(rovers[0].x).toBe(0);
    expect(rovers[0].y).toBe(2);
    expect(rovers[1].flagship).toBe(false);
    expect(rovers[1].x).toBe(2);
    expect(rovers[1].y).toBe(2);
  });

  it('applies cast colours to the rover elements', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    // Id 0 is the red goal rover; id 1 is the orange support robot.
    await until(() =>
      roversOf(el)[1].style.getPropertyValue('--rg-rover-body') !== '',
    );
    const rovers = roversOf(el);
    expect(rovers[0].style.getPropertyValue('--rg-rover-body')).toBe(
      ROVER_CAST[0].body,
    );
    expect(rovers[1].style.getPropertyValue('--rg-rover-body')).toBe(
      ROVER_CAST[1].body,
    );
  });

  it('updates rover positions when the board changes', async () => {
    const start = createBoard(dashPuzzle);
    // West slides rover 1 from (3,2) to (1,2), stopped by the flagship.
    const result = applyMove(start, { roverId: 1, direction: 'west' });
    if (!result.ok) {
      throw new Error('dash move must be legal');
    }
    const el = await mountedBoard(start);
    el.board = snapshotBoard(result.board);
    await until(() => roversOf(el)[1].x === 1);
    expect(roversOf(el)[1].y).toBe(2);
  });

  it('rebuilds rover elements when the roster changes', async () => {
    const el = await mountedBoard(createBoard(dashPuzzle));
    const first = roversOf(el)[0];
    el.board = snapshotBoard(createBoard(multiPuzzle));
    await until(() => roversOf(el).length === 4);
    const rovers = roversOf(el);
    expect(rovers[0]).not.toBe(first);
    expect(rovers.map((rover) => rover.roverId)).toEqual([0, 1, 2, 3]);
  });

  it('shows one marker per legal direction of the selected rover', async () => {
    const el = await mountedBoard(createBoard(multiPuzzle));
    el.selectedRoverId = 0;
    // Only the two slides that can come to rest: south and east. Every
    // other direction would jet off the grid.
    await until(() => markersOf(el).length === 2);
    const directions = markersOf(el)
      .map((marker) => marker.dataset.direction)
      .sort();
    expect(directions).toEqual(['east', 'south']);
    // The south marker sits at the resting cell (0,3) of the 5x5 grid;
    // the east marker at (3,0).
    const south = markersOf(el).find(
      (marker) => marker.dataset.direction === 'south',
    );
    expect(parseFloat(south?.style.left ?? '0')).toBe(0);
    expect(parseFloat(south?.style.top ?? '0')).toBe(60);
    const east = markersOf(el).find(
      (marker) => marker.dataset.direction === 'east',
    );
    expect(parseFloat(east?.style.left ?? '0')).toBe(60);
    expect(parseFloat(east?.style.top ?? '0')).toBe(0);
  });

  it('dispatches move-request when a marker is clicked', async () => {
    const el = await mountedBoard(createBoard(multiPuzzle));
    el.selectedRoverId = 0;
    await until(() => markersOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const east = markersOf(el).find(
      (marker) => marker.dataset.direction === 'east',
    ) as HTMLDivElement;
    east.click();
    expect(requests).toEqual([{ roverId: 0, direction: 'east' }]);
  });

  it('re-dispatches rover taps as rover-select', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el)[0].shadowRoot !== null);
    const rover = roversOf(el)[0];
    await until(() => rover.shadowRoot!.querySelector('.art') !== null);
    const selects: unknown[] = [];
    el.addEventListener('rover-select', (event) => {
      selects.push((event as CustomEvent).detail);
    });
    (rover.shadowRoot!.querySelector('.art') as HTMLElement).click();
    expect(selects).toEqual([{ roverId: 0 }]);
  });

  it('hides markers once the board is won', async () => {
    const wonBoard: Board = {
      width: 5,
      height: 5,
      rovers: [
        { id: 0, x: 2, y: 2, flagship: true },
        { id: 1, x: 3, y: 2, flagship: false },
      ],
    };
    const el = await mountedBoard(wonBoard);
    await until(() => roversOf(el).length === 2);
    el.selectedRoverId = 0;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(markersOf(el).length).toBe(0);
  });

  it('highlights the hinted rover and renders the hint marker', async () => {
    const el = await mountedBoard(createBoard(dashPuzzle));
    el.hintRoverId = 0;
    el.hintDirection = 'east';
    await until(
      () => el.shadowRoot!.querySelectorAll('.hint-marker').length === 1,
    );
    const hintMarker = el.shadowRoot!.querySelector(
      '.hint-marker',
    ) as HTMLElement;
    expect(hintMarker.dataset.direction).toBe('east');
    expect(roversOf(el)[0].hinted).toBe(true);
  });

  it('opts the rovers back into pointer events (hit-testing regression guard)', async () => {
    // happy-dom never applies CSS and synthetic .click() dispatches bypass
    // hit-testing, so the "taps fall through the rovers onto the grid"
    // regression (pointer-events is inherited; the transparent .layer would
    // silence the rovers) is only catchable in tests by pinning the
    // stylesheet itself: the layers stay transparent, but <rg-rover> must
    // opt back in — and keep touch-action off so mobile drags work.
    const el = await mountedBoard(createBoard(dashPuzzle));
    const css = Array.from(el.shadowRoot!.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(css).toMatch(/\.layer\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/rg-rover\s*\{[^}]*pointer-events:\s*auto/);
    expect(css).toMatch(/rg-rover\s*\{[^}]*touch-action:\s*none/);
  });

  it('dispatches move-request for a drag beyond the threshold', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    // composed: true mirrors real pointer events, which cross shadow bounds.
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
      }),
    );
    // Release inside the board's shadow tree: real pointer events are
    // composed, so the document-level listener sees them.
    el.shadowRoot!
      .querySelector('svg.grid rect')!
      .dispatchEvent(
        new MouseEvent('pointerup', {
          clientX: 60,
          clientY: 14,
          bubbles: true,
          composed: true,
        }),
      );
    expect(requests).toEqual([{ roverId: 0, direction: 'east' }]);
  });

  it('ignores a drag below the threshold (a tap selects instead)', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
      }),
    );
    document.body.dispatchEvent(
      new MouseEvent('pointerup', { clientX: 12, clientY: 11, bubbles: true }),
    );
    expect(requests).toEqual([]);
  });

  it('completes a drag released outside the board', async () => {
    // The pointerup listener lives on document so a release anywhere — off
    // the board, over the HUD — still finalises the gesture from the press
    // origin (user-reported: drags "not working").
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
      }),
    );
    document.body.dispatchEvent(
      new MouseEvent('pointerup', {
        clientX: 10,
        clientY: -80,
        bubbles: true,
      }),
    );
    expect(requests).toEqual([{ roverId: 0, direction: 'north' }]);
  });

  it('selects the pressed rover immediately (drag feedback)', async () => {
    // Pressing a rover selects it right away, so the ring and legal pads
    // appear while the gesture is in progress — a drag with no visible
    // response reads as broken.
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const selections: unknown[] = [];
    el.addEventListener('rover-select', (event) => {
      selections.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 0,
      }),
    );
    expect(selections).toEqual([{ roverId: 0 }]);
  });

  it('ignores right-button presses (no drag, no selection)', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    const selections: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    el.addEventListener('rover-select', (event) => {
      selections.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 2,
      }),
    );
    document.body.dispatchEvent(
      new MouseEvent('pointerup', { clientX: 80, clientY: 14, bubbles: true }),
    );
    expect(requests).toEqual([]);
    expect(selections).toEqual([]);
  });

  it('clears the drag on pointercancel (touch scroll hijack)', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new MouseEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
      }),
    );
    document.body.dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
    document.body.dispatchEvent(
      new MouseEvent('pointerup', { clientX: 80, clientY: 14, bubbles: true }),
    );
    expect(requests).toEqual([]);
  });

  it('moves the dragged rover with the cursor', async () => {
    // User-reported twice: the move committed on release, but the sprite
    // stayed frozen — and when it did move it "jumped all over the
    // screen", because setting style.transform clobbered the rover's
    // positioning transform. The drag offset must ride in
    // --rg-drag-x/--rg-drag-y, composed into the positioning transform
    // by <rg-rover>'s stylesheet, and the slide transition must be off
    // so the sprite tracks the cursor without lag.
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 0,
        pointerId: 5,
      }),
    );
    expect(rover.style.getPropertyValue('--rg-drag-x')).toBe('');
    expect(rover.style.transition).toBe('none');
    document.body.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 40,
        clientY: -25,
        bubbles: true,
        pointerId: 5,
      }),
    );
    expect(rover.style.getPropertyValue('--rg-drag-x')).toBe('30px');
    expect(rover.style.getPropertyValue('--rg-drag-y')).toBe('-35px');
  });

  it('clears the drag offset when the drag is released', async () => {
    // clearDrag() resets the offset before the move-request dispatch, so
    // the sprite slides from the release point to its resting cell (or
    // back home on an illegal release) in one smooth animation.
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const requests: unknown[] = [];
    el.addEventListener('move-request', (event) => {
      requests.push((event as CustomEvent).detail);
    });
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 0,
        pointerId: 5,
      }),
    );
    document.body.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 10,
        clientY: -80,
        bubbles: true,
        pointerId: 5,
      }),
    );
    expect(rover.style.getPropertyValue('--rg-drag-y')).toBe('-90px');
    document.body.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: 10,
        clientY: -80,
        bubbles: true,
        pointerId: 5,
      }),
    );
    expect(requests).toEqual([{ roverId: 0, direction: 'north' }]);
    expect(rover.style.getPropertyValue('--rg-drag-x')).toBe('');
    expect(rover.style.getPropertyValue('--rg-drag-y')).toBe('');
    // The slide transition is restored for the commit animation.
    expect(rover.style.transition).toBe('');
  });

  it('clears the drag offset on pointercancel', async () => {
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 0,
        pointerId: 5,
      }),
    );
    document.body.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 80,
        clientY: 14,
        bubbles: true,
        pointerId: 5,
      }),
    );
    document.body.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, pointerId: 5 }),
    );
    expect(rover.style.getPropertyValue('--rg-drag-x')).toBe('');
    expect(rover.style.transition).toBe('');
  });

  it('ignores pointer moves from other pointers', async () => {
    // A second finger / pointer must not drive the dragged rover.
    const el = await mountedBoard(createBoard(duoPuzzle));
    await until(() => roversOf(el).length === 2);
    const rover = roversOf(el)[0];
    rover.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
        button: 0,
        pointerId: 5,
      }),
    );
    document.body.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 90,
        clientY: 90,
        bubbles: true,
        pointerId: 6,
      }),
    );
    expect(rover.style.getPropertyValue('--rg-drag-x')).toBe('');
  });
});