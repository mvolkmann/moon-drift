/**
 * <rg-rover> — one rover, drawn as original inline SVG.
 *
 * The board positions the rover by setting `x`/`y`; the host element is
 * absolutely positioned inside the board's overlay layer (one cell wide)
 * and slides via a CSS transform transition driven by `--rg-x`/`--rg-y`.
 * Tapping the rover dispatches `rover-pick` with its `roverId`.
 *
 * Visual states are driven by reflected attributes (`flagship`, `selected`,
 * `hinted`), so the template stays fully static.
 *
 * The cast: every puzzle contains exactly one **red goal rover** (the
 * flagship, hexagonal art) that must reach the airlock. Support robots have
 * fixed identities keyed by rover id — 1 orange, 2 green, 3 purple, 4
 * yellow, 5 blue — and puzzles feature whichever subset of them they need.
 * Colours are identity (data), not theme: the component derives them from
 * `(roverId, flagship)` and applies them as inline `--rg-*` custom
 * properties, mirroring the `--rg-x/--rg-y` positioning pattern.
 *
 * Both art variants keep their geometry bbox centered on the viewBox
 * center (32): the support sprite's bbox is 5..59, the flagship's 5..59,
 * so each rover sits vertically centered in its cell (user-reported:
 * the support art used to sit high, bbox 2..56).
 */

import { css, html, Wrec } from 'wrec';

export interface RoverCastEntry {
  /** Human-readable colour name (for legends/tests). */
  name: string;
  body: string;
  edge: string;
}

/**
 * The full cast, indexed by rover id. Id 0 is the red goal rover; ids
 * 1–5 are the support robots. A puzzle may use any subset (the flagship is
 * always present, by schema).
 */
export const ROVER_CAST: readonly RoverCastEntry[] = [
  { name: 'red', body: '#e0392e', edge: '#8c1f16' },
  { name: 'orange', body: '#f28c28', edge: '#96520f' },
  { name: 'green', body: '#43a047', edge: '#1e5e26' },
  { name: 'purple', body: '#9b5de5', edge: '#5e2ea6' },
  { name: 'yellow', body: '#f7d038', edge: '#9c7d14' },
  { name: 'blue', body: '#3d7ff2', edge: '#1c4a9e' },
];

/**
 * Defensive fallback for ids the cast does not cover (e.g. a non-flagship
 * rover with id 0 — legal per the schema, never produced by the generator
 * or any committed puzzle).
 */
export const ROVER_FALLBACK: RoverCastEntry = {
  name: 'teal',
  body: '#38839c',
  edge: '#1d4a5c',
};

/** Resolve a rover's cast colours: flagship is always red, others by id. */
export function roverPalette(
  roverId: number,
  flagship: boolean,
): RoverCastEntry {
  if (flagship) {
    return ROVER_CAST[0];
  }
  if (roverId >= 1 && roverId <= ROVER_CAST.length - 1) {
    return ROVER_CAST[roverId];
  }
  return ROVER_FALLBACK;
}

export class RgRover extends Wrec {
  declare roverId: number;
  declare x: number;
  declare y: number;
  declare flagship: boolean;
  declare selected: boolean;
  declare hinted: boolean;

  static properties = {
    roverId: { type: Number },
    x: { type: Number },
    y: { type: Number },
    flagship: { type: Boolean },
    selected: { type: Boolean },
    hinted: { type: Boolean },
  };

  static css = css`
    :host {
      display: block;
      position: absolute;
      width: calc(100% / var(--rg-cols, 5));
      height: calc(100% / var(--rg-rows, 5));
      /* Cell position comes from --rg-x/--rg-y (unitless grid coords). The
         drag offset (--rg-drag-x/--rg-drag-y, in px) is *composed into*
         the same transform: the board's drag handler must never set the
         inline transform directly — that would clobber the cell
         positioning and fling the rover to the layer origin (user-
         reported: the dragged rover "jumped all over the screen"). */
      transform: translate(
        calc(var(--rg-x, 0) * 100% + var(--rg-drag-x, 0px)),
        calc(var(--rg-y, 0) * 100% + var(--rg-drag-y, 0px))
      );
      transition: transform 180ms ease-out;
      cursor: pointer;
    }

    /* Positioning context for the ring (see .ring below). */
    .art {
      position: relative;
      width: 100%;
      height: 100%;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    /* Exactly one art variant is visible at a time. */
    :host([flagship]) .std-art,
    :host(:not([flagship])) .flag-art {
      display: none;
    }

    /* Body/edge colours come from the cast (set inline per rover); the
       literals are fallbacks for unstyled hosts. */
    .body {
      fill: var(--rg-rover-body, #38839c);
      stroke: var(--rg-rover-edge, #1d4a5c);
      stroke-width: 2;
    }
    .flagship-body {
      fill: var(--rg-flagship-body, #e0392e);
      stroke: var(--rg-flagship-edge, #8c1f16);
      stroke-width: 2;
    }
    .tread {
      fill: var(--rg-rover-edge, #1d4a5c);
    }
    .fin {
      fill: var(--rg-flagship-edge, #8c1f16);
    }
    .eye {
      fill: var(--rg-eye, #0b0e14);
    }
    .pupil {
      fill: var(--rg-sensor, #c9f0ff);
    }
    .beacon {
      fill: var(--rg-beacon, #f5a524);
    }
    .antenna {
      stroke: var(--rg-rover-edge, #1d4a5c);
      stroke-width: 2.5;
      stroke-linecap: round;
    }

    /* The ring is a block-level SVG like the art variants, so in normal
       flow it would stack *below* the full-size art — one cell down — and
       a selected rover would paint its yellow ring on the empty square
       beneath it, reading as an illegal-move highlight (user-reported).
       Absolute positioning inside .art keeps the ring exactly over the
       rover's own cell, whichever art variant is visible. */
    .ring {
      position: absolute;
      inset: 0;
      opacity: 0;
      pointer-events: none;
    }
    .ring rect {
      fill: none;
      stroke: var(--rg-select, #ffd166);
      stroke-width: 3;
    }
    :host([selected]) .ring {
      opacity: 1;
    }
    :host([hinted]) .ring {
      opacity: 1;
      animation: rg-pulse 1.2s ease-in-out infinite;
    }
    :host([hinted]) .ring rect {
      stroke: var(--rg-hint, #9ef01a);
      stroke-dasharray: 7 5;
    }

    @keyframes rg-pulse {
      50% {
        opacity: 0.35;
      }
    }
  `;

  static html = html`
    <div
      class="art"
      onClick="this.dispatch('rover-pick', { roverId: this.roverId })"
    >
      <svg class="std-art" viewBox="0 0 64 64" aria-hidden="true">
        <line class="antenna" x1="32" y1="17" x2="32" y2="9"></line>
        <circle class="beacon" cx="32" cy="8" r="3"></circle>
        <rect class="tread" x="13" y="48" width="15" height="11" rx="4"></rect>
        <rect class="tread" x="36" y="48" width="15" height="11" rx="4"></rect>
        <rect class="body" x="11" y="17" width="42" height="33" rx="9"></rect>
        <circle class="eye" cx="32" cy="32" r="8"></circle>
        <circle class="pupil" cx="32" cy="32" r="3.5"></circle>
      </svg>
      <svg class="flag-art" viewBox="0 0 64 64" aria-hidden="true">
        <rect class="fin" x="3" y="25" width="8" height="14" rx="4"></rect>
        <rect class="fin" x="53" y="25" width="8" height="14" rx="4"></rect>
        <path
          class="flagship-body"
          d="M32 5 L53 18 L53 46 L32 59 L11 46 L11 18 Z"
        ></path>
        <circle class="eye" cx="32" cy="31" r="9.5"></circle>
        <circle class="beacon" cx="32" cy="31" r="4"></circle>
      </svg>
      <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="3" y="3" width="58" height="58" rx="12"></rect>
      </svg>
    </div>
  `;

  ready(): void {
    this.applyPosition();
    this.applyPalette();
    this.applyStateAttributes();
  }

  propertyChangedCallback(name: string): void {
    if (name === 'x' || name === 'y') {
      this.applyPosition();
    }
    if (name === 'roverId' || name === 'flagship') {
      this.applyPalette();
    }
    if (name === 'flagship' || name === 'selected' || name === 'hinted') {
      this.applyStateAttributes();
    }
  }

  /**
   * wrec installs property accessors (and their attribute reflection) on
   * connection, so state assigned before the element is appended — the
   * board creates and configures rover elements before attaching them —
   * keeps its value but never reaches the attribute. The CSS selectors
   * for the art variant and the ring keys off those attributes, so toggle
   * them explicitly here: visual state is then correct regardless of
   * assignment order. (wrec's own reflection stays consistent — same
   * values, idempotent.)
   */
  private applyStateAttributes(): void {
    this.toggleAttribute('flagship', Boolean(this.flagship));
    this.toggleAttribute('selected', Boolean(this.selected));
    this.toggleAttribute('hinted', Boolean(this.hinted));
  }

  private applyPosition(): void {
    this.style.setProperty('--rg-x', String(this.x));
    this.style.setProperty('--rg-y', String(this.y));
  }

  private applyPalette(): void {
    const palette = roverPalette(this.roverId, this.flagship);
    this.style.setProperty('--rg-rover-body', palette.body);
    this.style.setProperty('--rg-rover-edge', palette.edge);
    this.style.setProperty('--rg-flagship-body', palette.body);
    this.style.setProperty('--rg-flagship-edge', palette.edge);
  }
}

RgRover.define('rg-rover');
