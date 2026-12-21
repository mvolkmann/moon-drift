/**
 * <rg-board> — renders the puzzle grid, the rovers, and move markers.
 *
 * The grid is an SVG overlay sized by the board dimensions; rovers and
 * destination markers are absolutely positioned HTML layers on top. Rovers
 * are <rg-rover> elements created imperatively (their count depends on the
 * puzzle) and reused across moves — only their positions change.
 *
 * The entry port (airlock) is fixed at the grid center and drawn as the
 * physical board's stamped center tile: a red square with X diagonals to
 * the corners, comb ridges in each triangular quadrant, and a pale center
 * socket. It is a plain cell that never stops a slide.
 *
 * Events out: `rover-select` {roverId}, `move-request` {roverId, direction}.
 * Events in: none — the app owns the Game and feeds state via properties.
 */

import type { Board, Cell, Direction } from '../engine/types';
import { ENTRY_PORT } from '../engine/types';
import { isWin, legalMovesFor, slidePath } from '../engine/rules';
import { css, html, Wrec } from 'wrec';
import './rg-rover';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Shape of the <rg-rover> elements this component creates. */
interface RoverElement extends HTMLElement {
  roverId: number;
  x: number;
  y: number;
  flagship: boolean;
  selected: boolean;
  hinted: boolean;
}

interface DragState {
  roverId: number;
  pointerId: number;
  clientX: number;
  clientY: number;
  /** The rover element being dragged — translated with the cursor. */
  element: RoverElement;
}

/**
 * Mutable deep copy of a board for passing across the wrec property boundary.
 *
 * wrec wraps Object-typed property values in a reactive Proxy, and a Proxy
 * over a frozen target violates its invariants as soon as a read-only
 * property is read (the trap must return the exact value). The engine freezes
 * board state for purity, so the UI hands wrec an unfrozen copy instead —
 * the engine keeps its immutable boards, the UI gets what wrec needs.
 */
export function snapshotBoard(board: Board): Board {
  return {
    width: board.width,
    height: board.height,
    rovers: board.rovers.map((rover) => ({
      id: rover.id,
      x: rover.x,
      y: rover.y,
      flagship: rover.flagship,
    })),
  };
}

/**
 * Map a pointer drag delta to a direction, or `null` for a tap (both axes
 * below the threshold). The dominant axis wins; ties go to the horizontal.
 */
export function directionFromDelta(
  dx: number,
  dy: number,
  threshold = 20,
): Direction | null {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
    return null;
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'east' : 'west';
  }
  return dy > 0 ? 'south' : 'north';
}

/**
 * Ridge pattern for the airlock tile, in cell-local units (0..1), echoing
 * the stamped center tile of the physical board: four diagonal ridges from
 * the center to the corners, and in each triangular quadrant a comb of
 * parallel ridges clipped by the diagonals (verticals top/bottom,
 * horizontals left/right). One path element holds every segment.
 */
function airlockRidgePath(): string {
  const inner = 0.05;
  const outer = 1 - inner;
  const mid = 0.5;
  const parts: string[] = [];
  for (const [cx, cy] of [
    [inner, inner],
    [outer, inner],
    [inner, outer],
    [outer, outer],
  ]) {
    parts.push(`M${mid} ${mid}L${cx} ${cy}`);
  }
  for (const o of [0.15, 0.275, 0.4, 0.5, 0.6, 0.725, 0.85]) {
    // The diagonals bound each comb: a ridge at offset `o` runs from the
    // tile edge to the nearer diagonal, at distance min(o, 1 - o).
    const reach = Math.min(o, 1 - o);
    parts.push(`M${o} ${inner}L${o} ${reach}`);
    parts.push(`M${o} ${outer}L${o} ${1 - reach}`);
    parts.push(`M${inner} ${o}L${reach} ${o}`);
    parts.push(`M${outer} ${o}L${1 - reach} ${o}`);
  }
  return parts.join('');
}

export class RgBoard extends Wrec {
  declare board: Board;
  declare selectedRoverId: number;
  declare hintRoverId: number;
  declare hintDirection: string;

  static properties = {
    board: { type: Object },
    selectedRoverId: { type: Number, value: -1 },
    hintRoverId: { type: Number, value: -1 },
    hintDirection: { type: String, value: '' },
  };

  private roverElements = new Map<number, RoverElement>();
  private gridKey = '';
  private rosterKey = '';
  private drag: DragState | null = null;

  static css = css`
    :host {
      display: block;
    }

    .frame {
      padding: 10px;
      background: var(--rg-panel, #121826);
      border: 1px solid var(--rg-frame-line, #24334d);
      border-radius: 14px;
    }

    .board {
      position: relative;
      width: 100%;
      aspect-ratio: var(--rg-ar, 1);
    }

    .grid {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    .cell {
      fill: var(--rg-cell, #1b2434);
      stroke: var(--rg-cell-line, #2a3852);
      stroke-width: 0.045;
    }

    /* The entry port: the grid center cell is stamped like the physical
       board's center tile — a red square with radiating ridges and a pale
       center socket — so it reads as a target even before anything parks
       on it. */
    .exit-cell {
      fill: var(--rg-exit-dim, #471a1e);
    }

    .exit-tile {
      fill: var(--rg-exit, #e5383b);
    }

    .exit-ridge {
      fill: none;
      stroke: var(--rg-exit-mark, #471a1e);
      stroke-width: 0.045;
    }

    .exit-socket {
      fill: #ffd9d9;
      opacity: 0.9;
    }

    .exit-hole {
      fill: var(--rg-exit-mark, #471a1e);
    }

    .layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    /* The rovers layer is transparent to events, but the rovers themselves
       must be hit-testable: pointer-events is inherited, so without this
       opt-in real taps fall through the rovers onto the grid and nothing
       gets selected. (Synthetic .click() dispatches in tests bypass
       hit-testing entirely, so this can only regress in a real browser.)
       touch-action: none keeps touch drags from being hijacked into a page
       scroll, so dragging a rover on mobile reliably moves it. */
    .rovers rg-rover {
      pointer-events: auto;
      touch-action: none;
    }

    .marker {
      position: absolute;
      width: calc(100% / var(--rg-cols, 5));
      height: calc(100% / var(--rg-rows, 5));
      pointer-events: auto;
      cursor: pointer;
    }

    .marker::before {
      content: '';
      position: absolute;
      inset: 24%;
      border-radius: 20%;
      border: 2px solid var(--rg-marker, #f5a524);
      background: rgba(245, 165, 36, 0.16);
    }

    .hint-marker::before {
      border-style: dashed;
      border-color: var(--rg-hint, #9ef01a);
      background: rgba(158, 240, 26, 0.14);
    }
  `;

  static html = html`
    <div class="frame">
      <div class="board">
        <svg class="grid" preserveAspectRatio="xMidYMid meet"></svg>
        <div class="layer rovers"></div>
        <div class="layer markers"></div>
      </div>
    </div>
  `;

  ready(): void {
    // Drag finalisation listens on `document`, not on this element: the
    // pointer may be released anywhere — off the board, over the HUD —
    // and the gesture still completes from the press origin. Real pointer
    // events are composed, so releases inside this board's shadow tree
    // reach `document` as well.
    document.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('pointerup', this.handlePointerUp);
    document.addEventListener('pointercancel', this.handlePointerCancel);
    this.sync();
  }

  disconnectedCallback(): void {
    document.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('pointerup', this.handlePointerUp);
    document.removeEventListener('pointercancel', this.handlePointerCancel);
    super.disconnectedCallback();
  }

  propertyChangedCallback(): void {
    this.sync();
  }

  private get gridElement(): SVGSVGElement | null {
    return this.shadowRoot?.querySelector('svg.grid') ?? null;
  }

  private get roversLayer(): HTMLElement | null {
    return this.shadowRoot?.querySelector('.rovers') ?? null;
  }

  private get markersLayer(): HTMLElement | null {
    return this.shadowRoot?.querySelector('.markers') ?? null;
  }

  private sync(): void {
    const board = this.board;
    if (
      board === undefined ||
      typeof board.width !== 'number' ||
      !Array.isArray(board.rovers)
    ) {
      return;
    }
    // A property can arrive before this element's shadow template has
    // rendered: a parent's ready() runs before our own queued
    // connectedCallback. ready() syncs again once rendered, so skipping
    // here is safe.
    if (this.gridElement === null) {
      return;
    }
    this.style.setProperty('--rg-cols', String(board.width));
    this.style.setProperty('--rg-rows', String(board.height));
    this.style.setProperty('--rg-ar', board.width + ' / ' + board.height);
    this.syncGrid(board);
    this.syncRovers(board);
    this.syncMarkers(board);
  }

  private syncGrid(board: Board): void {
    const key = board.width + 'x' + board.height;
    if (key === this.gridKey) {
      return;
    }
    const svg = this.gridElement;
    if (svg === null) {
      return;
    }
    // Only mark the key as built once the grid actually exists; otherwise a
    // later sync with the same key would skip a rebuild that never happened.
    this.gridKey = key;
    svg.setAttribute('viewBox', '0 0 ' + board.width + ' ' + board.height);
    svg.replaceChildren();
    for (let y = 0; y < board.height; y++) {
      for (let x = 0; x < board.width; x++) {
        const isExit = x === ENTRY_PORT.x && y === ENTRY_PORT.y;
        const cell = document.createElementNS(SVG_NS, 'rect');
        cell.setAttribute('x', String(x));
        cell.setAttribute('y', String(y));
        cell.setAttribute('width', '1');
        cell.setAttribute('height', '1');
        cell.setAttribute('class', isExit ? 'cell exit-cell' : 'cell');
        svg.appendChild(cell);
        if (isExit) {
          // The stamped tile, drawn in cell-local coordinates inside a
          // translated group: red tile, ridge comb, pale socket, dark hole.
          const art = document.createElementNS(SVG_NS, 'g');
          art.setAttribute('transform', `translate(${x} ${y})`);
          const tile = document.createElementNS(SVG_NS, 'rect');
          tile.setAttribute('x', '0.05');
          tile.setAttribute('y', '0.05');
          tile.setAttribute('width', '0.9');
          tile.setAttribute('height', '0.9');
          tile.setAttribute('rx', '0.06');
          tile.setAttribute('class', 'exit-tile');
          art.appendChild(tile);
          const ridge = document.createElementNS(SVG_NS, 'path');
          ridge.setAttribute('d', airlockRidgePath());
          ridge.setAttribute('class', 'exit-ridge');
          art.appendChild(ridge);
          const socket = document.createElementNS(SVG_NS, 'rect');
          socket.setAttribute('x', '0.35');
          socket.setAttribute('y', '0.35');
          socket.setAttribute('width', '0.3');
          socket.setAttribute('height', '0.3');
          socket.setAttribute('rx', '0.05');
          socket.setAttribute('class', 'exit-socket');
          art.appendChild(socket);
          const hole = document.createElementNS(SVG_NS, 'circle');
          hole.setAttribute('cx', '0.5');
          hole.setAttribute('cy', '0.5');
          hole.setAttribute('r', '0.07');
          hole.setAttribute('class', 'exit-hole');
          art.appendChild(hole);
          svg.appendChild(art);
        }
      }
    }
  }

  private syncRovers(board: Board): void {
    const layer = this.roversLayer;
    if (layer === null) {
      return;
    }
    const rosterKey = board.rovers
      .map((rover) => rover.id + (rover.flagship ? 'f' : 's'))
      .join(',');
    if (rosterKey !== this.rosterKey) {
      this.rosterKey = rosterKey;
      this.roverElements.clear();
      layer.replaceChildren();
      for (const rover of board.rovers) {
        const element = document.createElement('rg-rover') as RoverElement;
        element.roverId = rover.id;
        element.x = rover.x;
        element.y = rover.y;
        element.flagship = rover.flagship;
        element.addEventListener('rover-pick', this.handleRoverPick);
        element.addEventListener('pointerdown', (event: Event) => {
          const pointer = event as PointerEvent;
          // Drags are primary-button gestures; right/middle presses are
          // left alone (context menus, paste, and friends).
          if (pointer.button !== 0) {
            return;
          }
          this.drag = {
            roverId: rover.id,
            pointerId: pointer.pointerId,
            clientX: pointer.clientX,
            clientY: pointer.clientY,
            element,
          };
          // The slide transition would make the sprite lag behind the
          // cursor; disable it for the duration of the gesture (restored
          // in clearDrag, so the commit/release still slides smoothly).
          element.style.transition = 'none';
          // Selecting on press gives the gesture immediate visual feedback:
          // the ring and the legal-move pads appear while the drag is in
          // progress, so the user can see which directions are available
          // before releasing. A drag with no visible response reads as
          // broken (user-reported). Game.select is idempotent, so the click
          // that ends a plain tap re-selects the same rover harmlessly.
          this.dispatch('rover-select', { roverId: rover.id });
        });
        this.roverElements.set(rover.id, element);
        layer.appendChild(element);
      }
    }
    for (const rover of board.rovers) {
      const element = this.roverElements.get(rover.id);
      if (element === undefined) {
        continue;
      }
      element.x = rover.x;
      element.y = rover.y;
      element.selected = rover.id === this.selectedRoverId;
      element.hinted = rover.id === this.hintRoverId;
    }
  }

  private syncMarkers(board: Board): void {
    const layer = this.markersLayer;
    if (layer === null) {
      return;
    }
    layer.replaceChildren();
    if (isWin(board)) {
      return;
    }
    if (this.selectedRoverId >= 0) {
      for (const direction of legalMovesFor(board, this.selectedRoverId)) {
        const path = slidePath(board, this.selectedRoverId, direction);
        if (path === null) {
          continue;
        }
        layer.appendChild(
          this.makeMarker(
            path[path.length - 1],
            'marker',
            direction,
            this.selectedRoverId,
          ),
        );
      }
    }
    if (this.hintRoverId >= 0 && this.hintDirection !== '') {
      const path = slidePath(
        board,
        this.hintRoverId,
        this.hintDirection as Direction,
      );
      if (path !== null) {
        layer.appendChild(
          this.makeMarker(
            path[path.length - 1],
            'marker hint-marker',
            this.hintDirection as Direction,
            this.hintRoverId,
          ),
        );
      }
    }
  }

  private makeMarker(
    cell: Cell,
    className: string,
    direction: Direction,
    roverId: number,
  ): HTMLElement {
    const board = this.board;
    const marker = document.createElement('div');
    marker.className = className;
    marker.dataset.direction = direction;
    marker.style.left = ((cell.x * 100) / board.width).toFixed(4) + '%';
    marker.style.top = ((cell.y * 100) / board.height).toFixed(4) + '%';
    marker.addEventListener('click', () => {
      this.dispatch('move-request', { roverId, direction });
    });
    return marker;
  }

  private handleRoverPick = (event: Event): void => {
    const detail = (event as CustomEvent<{ roverId: number }>).detail;
    this.dispatch('rover-select', { roverId: detail.roverId });
  };

  /**
   * The dragged rover follows the cursor: `--rg-drag-x/--rg-drag-y` carry
   * the raw pointer delta, composed into the rover's positioning
   * transform by <rg-rover>'s stylesheet. The handler must NOT set
   * `style.transform` directly — that would clobber the cell positioning
   * and fling the rover to the layer origin (user-reported: the dragged
   * rover "jumped all over the screen"). Tracking is per-pointer — a
   * second finger/pointer is ignored. Free-form, not axis-locked: the
   * legal direction is decided at release.
   */
  private handlePointerMove = (event: Event): void => {
    const drag = this.drag;
    if (drag === null) {
      return;
    }
    const pointer = event as PointerEvent;
    if (pointer.pointerId !== drag.pointerId) {
      return;
    }
    const dx = pointer.clientX - drag.clientX;
    const dy = pointer.clientY - drag.clientY;
    drag.element.style.setProperty('--rg-drag-x', dx + 'px');
    drag.element.style.setProperty('--rg-drag-y', dy + 'px');
  };

  /**
   * End the gesture: clear the drag offset and restore the slide
   * transition. Everything happens before the move-request dispatch, so
   * the after-change style carries the transition and the sprite slides
   * from where it was released to its resting cell — or back home on an
   * illegal release — in one smooth animation.
   */
  private clearDrag(): void {
    const drag = this.drag;
    this.drag = null;
    if (drag !== null) {
      drag.element.style.removeProperty('--rg-drag-x');
      drag.element.style.removeProperty('--rg-drag-y');
      drag.element.style.transition = '';
    }
  }

  private handlePointerUp = (event: Event): void => {
    const drag = this.drag;
    this.clearDrag();
    if (drag === null) {
      return;
    }
    const pointer = event as MouseEvent;
    const direction = directionFromDelta(
      pointer.clientX - drag.clientX,
      pointer.clientY - drag.clientY,
    );
    if (direction !== null) {
      this.dispatch('move-request', { roverId: drag.roverId, direction });
    }
  };

  private handlePointerCancel = (): void => {
    this.clearDrag();
  };
}

RgBoard.define('rg-board');
