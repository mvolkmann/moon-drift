/**
 * <rg-win> tests: par verdicts, the action events, and the default-action
 * focus that makes the Return key activate "Next Puzzle".
 *
 * The component module must be imported for its side effect (registration);
 * `RgWin` itself is only used as a type here, so a type-only import would
 * let the bundler drop the registration entirely.
 */

import { describe, expect, it } from 'vitest';
import './rg-win';
import type { RgWin } from './rg-win';
import { until } from './test-utils';

async function mountedWin(
  moves: number,
  par: number,
  journeyComplete = false,
): Promise<RgWin> {
  const el = document.createElement('rg-win') as RgWin;
  el.moves = moves;
  el.par = par;
  el.journeyComplete = journeyComplete;
  document.body.append(el);
  await until(
    () =>
      el.shadowRoot !== null &&
      el.shadowRoot.querySelector('.card') !== null,
  );
  return el;
}

function verdictOf(el: RgWin): string {
  const verdicts = el.shadowRoot!.querySelectorAll('.score b');
  return (verdicts[1] as HTMLElement).textContent ?? '';
}

describe('rg-win', () => {
  it('reports under par', async () => {
    const el = await mountedWin(1, 2);
    expect(verdictOf(el)).toBe('under par!');
  });

  it('reports right on par', async () => {
    const el = await mountedWin(2, 2);
    expect(verdictOf(el)).toBe('right on par.');
  });

  it('reports over par', async () => {
    const el = await mountedWin(5, 2);
    expect(verdictOf(el)).toBe('over par — see if a shorter route exists.');
  });

  it('reports unknown par', async () => {
    const el = await mountedWin(3, -1);
    expect(verdictOf(el)).toBe('par unknown.');
  });

  it('shows the move count', async () => {
    const el = await mountedWin(4, 6);
    const moves = el.shadowRoot!.querySelectorAll(
      '.score b',
    )[0] as HTMLElement;
    expect(moves.textContent).toBe('4');
  });

  it('dispatches restart-request from the button', async () => {
    const el = await mountedWin(2, 2);
    const requests: unknown[] = [];
    el.addEventListener('restart-request', () => {
      requests.push({ requested: true });
    });
    const button = el.shadowRoot!.querySelector(
      'button',
    ) as HTMLButtonElement;
    button.click();
    expect(requests).toEqual([{ requested: true }]);
  });

  it('dispatches next-puzzle-request from the second button', async () => {
    const el = await mountedWin(2, 2);
    const requests: unknown[] = [];
    el.addEventListener('next-puzzle-request', () => {
      requests.push({ requested: true });
    });
    const buttons = Array.from(
      el.shadowRoot!.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    // Order: Play Again, Next Puzzle (journey).
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toContain('Play Again');
    expect(buttons[1].textContent).toContain('Next Puzzle');
    expect(buttons[1].hasAttribute('hidden')).toBe(false);
    buttons[1].click();
    expect(requests).toEqual([{ requested: true }]);
  });

  it('focuses the Next Puzzle button as the default action', async () => {
    const el = await mountedWin(2, 2);
    el.focusDefaultAction();
    const buttons = el.shadowRoot!.querySelectorAll('button');
    // The Return key activates whatever is focused: Next Puzzle by default.
    // (Focus lives in the shadow tree; document.activeElement retargets to
    // the host, so check the shadow root's own activeElement.)
    expect(el.shadowRoot!.activeElement).toBe(buttons[1]);
  });

  it('falls back to Play Again when the journey is complete', async () => {
    const el = await mountedWin(2, 2, true);
    el.focusDefaultAction();
    const buttons = el.shadowRoot!.querySelectorAll('button');
    expect(el.shadowRoot!.activeElement).toBe(buttons[0]);
  });

  it('hides the completion note while the journey is in progress', async () => {
    const el = await mountedWin(2, 2);
    const note = el.shadowRoot!.querySelector('.complete') as HTMLElement;
    expect(note.hasAttribute('hidden')).toBe(true);
  });

  it('shows the completion state when the journey is complete', async () => {
    const el = await mountedWin(2, 2, true);
    const buttons = Array.from(
      el.shadowRoot!.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    // Play Again stays; Next Puzzle hides — there is nothing left to deal.
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toContain('Play Again');
    expect(buttons[0].hasAttribute('hidden')).toBe(false);
    expect(buttons[1].textContent).toContain('Next Puzzle');
    expect(buttons[1].hasAttribute('hidden')).toBe(true);
    const note = el.shadowRoot!.querySelector('.complete') as HTMLElement;
    expect(note.hasAttribute('hidden')).toBe(false);
    expect(note.textContent).toContain('Journey complete');
  });
});
