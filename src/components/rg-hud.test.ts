/**
 * <rg-hud> tests: stats rendering, disabled states, and hud-action events.
 */

import { describe, expect, it } from 'vitest';
import './rg-hud';
import type { RgHud } from './rg-hud';
import { until } from './test-utils';

async function mountedHud(): Promise<RgHud> {
  const el = document.createElement('rg-hud') as RgHud;
  el.moveCount = 3;
  el.par = 2;
  el.canUndo = false;
  el.canRedo = true;
  document.body.append(el);
  await until(
    () => el.shadowRoot !== null && el.shadowRoot.querySelector('.hud') !== null,
  );
  return el;
}

function statValues(el: RgHud): string[] {
  return Array.from(el.shadowRoot!.querySelectorAll('.stat b')).map(
    (node) => node.textContent ?? '',
  );
}

function buttonsOf(el: RgHud): HTMLButtonElement[] {
  return Array.from(
    el.shadowRoot!.querySelectorAll('button'),
  ) as HTMLButtonElement[];
}

describe('rg-hud', () => {
  it('shows the move count and par', async () => {
    const el = await mountedHud();
    expect(statValues(el)).toEqual(['3', '2']);
  });

  it('shows an em dash when par is unknown', async () => {
    const el = await mountedHud();
    el.par = -1;
    await until(() => statValues(el)[1] === '—');
    expect(statValues(el)).toEqual(['3', '—']);
  });

  it('updates the move count reactively', async () => {
    const el = await mountedHud();
    el.moveCount = 12;
    await until(() => statValues(el)[0] === '12');
  });

  it('disables Undo/Redo according to the flags', async () => {
    const el = await mountedHud();
    const [undo, redo] = buttonsOf(el);
    expect(undo.hasAttribute('disabled')).toBe(true);
    expect(redo.hasAttribute('disabled')).toBe(false);

    el.canUndo = true;
    el.canRedo = false;
    await until(() => undo.hasAttribute('disabled') === false);
    expect(redo.hasAttribute('disabled')).toBe(true);
  });

  it('dispatches hud-action per button', async () => {
    const el = await mountedHud();
    const actions: unknown[] = [];
    el.addEventListener('hud-action', (event) => {
      actions.push((event as CustomEvent).detail);
    });
    const buttons = buttonsOf(el);
    // Order: Undo (disabled), Redo, Hint, Restart.
    buttons[1].click();
    buttons[2].click();
    buttons[3].click();
    expect(actions).toEqual([
      { action: 'redo' },
      { action: 'hint' },
      { action: 'restart' },
    ]);
  });
});
