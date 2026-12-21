/**
 * Smoke test for the wrec + happy-dom stack (M4 groundwork).
 *
 * Verifies the pipeline the game components rely on: static html rendering
 * into the shadow root, `this.prop` expression bindings, property-driven
 * reactivity (both JS-side and click-driven), and `dispatch()` events.
 * If this passes, the component architecture is sound.
 */

import { describe, expect, it } from 'vitest';
import { html, Wrec } from 'wrec';
import { until } from './test-utils';

class SmokeCounter extends Wrec {
  declare count: number;

  static properties = {
    count: { type: Number },
  };

  static html = html`
    <div>
      <button onClick="this.count++" type="button">+</button>
      <span>this.count</span>
      <button onClick="this.dispatch('ping', { value: this.count })" type="button">
        ping
      </button>
    </div>
  `;
}

SmokeCounter.define('smoke-counter');

async function mountedCounter(): Promise<{
  el: SmokeCounter;
  span: HTMLSpanElement;
  buttons: HTMLButtonElement[];
}> {
  const el = document.createElement('smoke-counter') as SmokeCounter;
  document.body.append(el);
  const shadow = el.shadowRoot;
  if (shadow === null) {
    throw new Error('shadow root missing');
  }
  await until(() => shadow.querySelector('span')?.textContent === '0');
  const span = shadow.querySelector('span') as HTMLSpanElement;
  const buttons = Array.from(shadow.querySelectorAll('button')) as HTMLButtonElement[];
  return { el, span, buttons };
}

describe('wrec component smoke test', () => {
  it('renders the template and evaluates the initial expression', async () => {
    const { span } = await mountedCounter();
    expect(span.textContent).toBe('0');
  });

  it('increments via an onClick expression and updates reactively', async () => {
    const { span, buttons } = await mountedCounter();
    buttons[0].click();
    await until(() => span.textContent === '1');
    expect(span.textContent).toBe('1');
    buttons[0].click();
    await until(() => span.textContent === '2');
    expect(span.textContent).toBe('2');
  });

  it('reacts to JS-side property assignment', async () => {
    const { el, span } = await mountedCounter();
    (el as SmokeCounter & { count: number }).count = 7;
    await until(() => span.textContent === '7');
    expect(span.textContent).toBe('7');
  });

  it('dispatches bubbling custom events from handlers', async () => {
    const { el, buttons } = await mountedCounter();
    const details: unknown[] = [];
    el.addEventListener('ping', (event) => {
      details.push((event as CustomEvent).detail);
    });
    buttons[1].click();
    expect(details).toEqual([{ value: 0 }]);
  });
});
