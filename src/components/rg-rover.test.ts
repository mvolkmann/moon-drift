/**
 * <rg-rover> tests: position custom properties, reflected state attributes,
 * the rover-pick click event, and the cast palette (red goal rover + the
 * id-keyed support colours).
 */

import { describe, expect, it } from 'vitest';
import './rg-rover';
import {
  ROVER_CAST,
  ROVER_FALLBACK,
  roverPalette,
} from './rg-rover';
import { until } from './test-utils';

interface RoverElement extends HTMLElement {
  roverId: number;
  x: number;
  y: number;
  flagship: boolean;
  selected: boolean;
  hinted: boolean;
}

async function mountedRover(): Promise<RoverElement> {
  const el = document.createElement('rg-rover') as RoverElement;
  el.roverId = 3;
  el.x = 1;
  el.y = 2;
  el.flagship = false;
  document.body.append(el);
  await until(
    () => el.shadowRoot !== null && el.shadowRoot.querySelector('.art') !== null,
  );
  return el;
}

describe('rg-rover', () => {
  it('exposes its position as --rg-x/--rg-y custom properties', async () => {
    const el = await mountedRover();
    expect(el.style.getPropertyValue('--rg-x')).toBe('1');
    expect(el.style.getPropertyValue('--rg-y')).toBe('2');

    el.x = 4;
    expect(el.style.getPropertyValue('--rg-x')).toBe('4');
    el.y = 0;
    expect(el.style.getPropertyValue('--rg-y')).toBe('0');
  });

  it('reflects visual state to attributes', async () => {
    const el = await mountedRover();
    expect(el.hasAttribute('flagship')).toBe(false);

    el.flagship = true;
    expect(el.hasAttribute('flagship')).toBe(true);

    el.selected = true;
    expect(el.hasAttribute('selected')).toBe(true);

    el.hinted = true;
    expect(el.hasAttribute('hinted')).toBe(true);
  });

  it('reflects state assigned before connection (the board\'s pattern)', async () => {
    // rg-board creates and configures rover elements before appending
    // them; wrec only installs property accessors on connection, so the
    // component must toggle its state attributes itself in ready().
    const el = document.createElement('rg-rover') as RoverElement;
    el.roverId = 2;
    el.x = 0;
    el.y = 0;
    el.flagship = true;
    el.selected = true;
    document.body.append(el);
    await until(
      () => el.shadowRoot !== null && el.shadowRoot.querySelector('.art') !== null,
    );

    expect(el.hasAttribute('flagship')).toBe(true);
    expect(el.hasAttribute('selected')).toBe(true);
    expect(el.hasAttribute('hinted')).toBe(false);
    // Position/palette survived the pre-connection assignment too.
    expect(el.style.getPropertyValue('--rg-x')).toBe('0');
    expect(el.style.getPropertyValue('--rg-rover-body')).toBe(
      ROVER_CAST[0].body, // flagship is red whatever the id
    );
  });

  it('dispatches rover-pick with its roverId when tapped', async () => {
    const el = await mountedRover();
    const picks: unknown[] = [];
    el.addEventListener('rover-pick', (event) => {
      picks.push((event as CustomEvent).detail);
    });

    const art = el.shadowRoot!.querySelector('.art') as HTMLElement;
    art.click();

    expect(picks).toEqual([{ roverId: 3 }]);
  });

  it('applies its cast colours as custom properties', async () => {
    // mountedRover is id 3, non-flagship → purple.
    const el = await mountedRover();
    const purple = ROVER_CAST[3];
    expect(purple.name).toBe('purple');
    expect(el.style.getPropertyValue('--rg-rover-body')).toBe(purple.body);
    expect(el.style.getPropertyValue('--rg-rover-edge')).toBe(purple.edge);
  });

  it('re-applies colours when roverId or flagship changes', async () => {
    const el = await mountedRover();

    el.roverId = 5; // → blue
    expect(el.style.getPropertyValue('--rg-rover-body')).toBe(
      ROVER_CAST[5].body,
    );

    el.flagship = true; // → red, whatever the id
    expect(el.style.getPropertyValue('--rg-rover-body')).toBe(
      ROVER_CAST[0].body,
    );
    expect(el.style.getPropertyValue('--rg-flagship-body')).toBe(
      ROVER_CAST[0].body,
    );
  });

  it('overlays the selection ring on its own cell (layout regression guard)', async () => {
    // The ring is a block-level SVG inside .art, alongside the art
    // variants. In normal flow it stacks below the full-size art — one
    // cell down — so a selected rover painted its yellow ring on the
    // empty square beneath it, reading as an illegal-move highlight
    // (user-reported). .art must therefore be a positioning context and
    // the ring absolutely positioned over it. happy-dom applies no CSS,
    // so the guard pins the stylesheet text (same approach as the
    // pointer-events guard in rg-board.test.ts).
    const el = await mountedRover();
    const css = Array.from(el.shadowRoot!.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(css).toMatch(/\.art\s*\{[^}]*position:\s*relative/);
    expect(css).toMatch(/\.ring\s*\{[^}]*position:\s*absolute/);
    expect(css).toMatch(/\.ring\s*\{[^}]*inset:\s*0/);
  });

  it('composes the drag offset into the positioning transform (regression guard)', async () => {
    // The host's cell position IS its CSS transform (--rg-x/--rg-y). A
    // drag handler that set style.transform directly clobbered the
    // positioning and flung the rover to the layer origin (user-
    // reported: "jumped all over the screen"). The drag offset must
    // ride in --rg-drag-x/--rg-drag-y, composed into the same calc().
    const el = await mountedRover();
    const css = Array.from(el.shadowRoot!.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(css).toMatch(
      /:host\s*\{[^}]*transform:\s*translate\(\s*calc\(var\(--rg-x,\s*0\)\s*\*\s*100%\s*\+\s*var\(--rg-drag-x,\s*0px\)\)/,
    );
    expect(css).toMatch(/calc\(var\(--rg-y,\s*0\)\s*\*\s*100%\s*\+\s*var\(--rg-drag-y,\s*0px\)\)/);
  });
});

describe('roverPalette', () => {
  it('describes the full cast in id order', () => {
    expect(ROVER_CAST.map((entry) => entry.name)).toEqual([
      'red',
      'orange',
      'green',
      'purple',
      'yellow',
      'blue',
    ]);
  });

  it('makes the flagship red regardless of id', () => {
    expect(roverPalette(0, true).name).toBe('red');
    expect(roverPalette(4, true).name).toBe('red');
  });

  it('maps support ids 1-5 to their colours', () => {
    expect(roverPalette(1, false).name).toBe('orange');
    expect(roverPalette(2, false).name).toBe('green');
    expect(roverPalette(3, false).name).toBe('purple');
    expect(roverPalette(4, false).name).toBe('yellow');
    expect(roverPalette(5, false).name).toBe('blue');
  });

  it('falls back for ids outside the cast', () => {
    // A non-flagship with id 0 is schema-legal but pathological.
    expect(roverPalette(0, false)).toEqual(ROVER_FALLBACK);
    expect(roverPalette(9, false)).toEqual(ROVER_FALLBACK);
  });
});
