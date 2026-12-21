/**
 * <rg-hud> — heads-up display: move counter, par, and the action buttons.
 *
 * Pure presentation: the app feeds `moveCount`/`par`/`canUndo`/`canRedo`
 * and receives `hud-action` events ({action: undo|redo|restart|hint}).
 */

import { css, html, Wrec } from 'wrec';

export class RgHud extends Wrec {
  declare moveCount: number;
  declare par: number;
  declare canUndo: boolean;
  declare canRedo: boolean;

  static properties = {
    moveCount: { type: Number },
    par: { type: Number, value: -1 },
    canUndo: { type: Boolean },
    canRedo: { type: Boolean },
  };

  static css = css`
    .hud {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 10px;
      padding: 8px 12px;
    }

    .stats {
      display: flex;
      gap: 16px;
      color: var(--rg-dim, #8b9bb0);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }

    .stats b {
      color: var(--rg-text, #d9e2ec);
    }

    .buttons {
      display: flex;
      gap: 6px;
    }

    button {
      background: #1c2739;
      color: var(--rg-text, #d9e2ec);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 8px;
      padding: 5px 12px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.4;
      cursor: default;
    }

    button:not(:disabled):hover {
      border-color: var(--rg-exit, #e5383b);
    }
  `;

  static html = html`
    <div class="hud">
      <div class="stats">
        <span class="stat">moves <b>this.moveCount</b></span>
        <span class="stat">par <b>this.par > 0 ? this.par : '—'</b></span>
      </div>
      <div class="buttons">
        <button
          onClick="this.dispatch('hud-action', { action: 'undo' })"
          disabled="!this.canUndo"
          type="button"
        >
          Undo
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'redo' })"
          disabled="!this.canRedo"
          type="button"
        >
          Redo
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'hint' })"
          type="button"
        >
          Hint
        </button>
        <button
          onClick="this.dispatch('hud-action', { action: 'restart' })"
          type="button"
        >
          Restart
        </button>
      </div>
    </div>
  `;
}

RgHud.define('rg-hud');
