/**
 * <rg-win> — victory overlay shown when the flagship reaches the airlock.
 *
 * The app toggles the host's `hidden` attribute; `moves` and `par` feed the
 * result line. The buttons dispatch `restart-request` (same puzzle again)
 * and `next-puzzle-request` (advance the ordered puzzle journey). When
 * `journeyComplete` is set — every journey slot has been dealt — the "Next
 * puzzle" button hides and a completion note takes its place.
 *
 * Template note: wrec text bindings require the whole element text to be a
 * single `this.`-prefixed expression, and wrec's template matcher needs the
 * closing tag directly after the content (no line break before `>`).
 *
 * `focusDefaultAction` gives the dialog a keyboard default: the app calls it
 * when the overlay opens, so the Return key activates "Next puzzle" (native
 * focused-button behavior), falling back to "Play again" once the journey is
 * complete and the button is hidden.
 */

import { css, html, Wrec } from 'wrec';

export class RgWin extends Wrec {
  declare moves: number;
  declare par: number;
  declare journeyComplete: boolean;

  static properties = {
    moves: { type: Number },
    par: { type: Number, value: -1 },
    journeyComplete: { type: Boolean },
  };

  /**
   * Focus the dialog's default action button: "Next puzzle" while the
   * journey has boards left, "Play again" once it is complete (that button
   * is hidden then). The Return key then activates it natively.
   */
  focusDefaultAction(): void {
    const buttons = this.shadowRoot?.querySelectorAll('button');
    if (buttons === undefined || buttons.length === 0) {
      return;
    }
    const next = buttons[1] as HTMLButtonElement | undefined;
    const target =
      next !== undefined && !next.hasAttribute('hidden')
        ? next
        : (buttons[0] as HTMLButtonElement);
    target.focus();
  }

  static css = css`
    .overlay {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(4, 6, 10, 0.72);
      z-index: 10;
    }

    .card {
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-exit, #e5383b);
      border-radius: 14px;
      padding: 24px 28px;
      text-align: center;
      max-width: 320px;
    }

    h2 {
      margin: 0 0 10px;
      color: var(--rg-exit, #e5383b);
      letter-spacing: 0.12em;
      font-size: 18px;
    }

    .score {
      color: var(--rg-text, #d9e2ec);
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }

    .actions {
      display: flex;
      gap: 8px;
      justify-content: center;
      margin-top: 16px;
    }

    .actions button {
      background: #1c2739;
      color: var(--rg-text, #d9e2ec);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 8px;
      padding: 6px 16px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }

    .actions button:hover {
      border-color: var(--rg-exit, #e5383b);
    }

    .complete {
      margin: 16px 0 0;
      text-align: center;
      color: var(--rg-dim, #8b9bb0);
      font-size: 13px;
    }
  `;

  static html = html`
    <div class="overlay">
      <div class="card">
        <h2>Airlock reached</h2>
        <p class="score">
          Solved in
          <b>this.moves</b>
          moves —
          <b>this.par > 0 ? (this.par > this.moves ? 'under par!' : this.par === this.moves ? 'right on par.' : 'over par — see if a shorter route exists.') : 'par unknown.'</b>
        </p>
        <div class="actions">
          <button onClick="this.dispatch('restart-request')" type="button">
            Play again
          </button>
          <button
            onClick="this.dispatch('next-puzzle-request')"
            type="button"
            hidden="this.journeyComplete"
          >
            Next puzzle
          </button>
        </div>
        <p class="complete" hidden="!this.journeyComplete">
          Journey complete — you've solved every puzzle.
        </p>
      </div>
    </div>
  `;
}

RgWin.define('rg-win');
