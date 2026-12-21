/**
 * <rg-app> — root component: owns the Game and wires everything together.
 *
 * - Feeds board/HUD/win state to children via declarative property bindings.
 * - Handles `rover-select`, `move-request`, `hud-action`, `restart-request`,
 *   `next-puzzle-request`.
 * - Keyboard controls: arrows move the selected rover, Tab cycles rovers,
 *   Z/Y (and Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z) undo/redo, H hint, R restart,
 *   Escape deselects.
 * - Hints run the solver from the current board and highlight the first
 *   move of the optimal continuation (cleared on any state change).
 * - The app opens with a random beginner puzzle; the puzzle picker lists
 *   the committed collection (tycho-04 stays available for selection);
 *   the win overlay's "Next puzzle" button deals the fixed 20-puzzle
 *   journey (five per tier, easiest tier first) one puzzle at a time.
 *   When the journey is exhausted, the overlay switches to its
 *   completion state.
 */

import { type Direction, type Puzzle } from '../engine/types';
import { Game } from '../engine/game';
import { PUZZLES, loadPuzzle } from '../data/collection';
import {
  JOURNEY_SIZE,
  generateJourneyPuzzle,
  generatePuzzles,
} from '../generator';
import { solve, solveFromBoard } from '../solver';
import { css, html, Wrec } from 'wrec';
import { snapshotBoard } from './rg-board';
import type { RgBoard } from './rg-board';
import './rg-hud';
import './rg-win';

interface HudActionDetail {
  action: 'undo' | 'redo' | 'restart' | 'hint';
}

interface RoverSelectDetail {
  roverId: number;
}

interface MoveRequestDetail {
  roverId: number;
  direction: Direction;
}

const DEFAULT_PUZZLE_ID = 'tycho-04';

/** Startup generation attempts before the fallback chain kicks in. */
const STARTUP_MAX_ATTEMPTS = 8;

export class RgApp extends Wrec {
  declare puzzleId: string;
  declare moveCount: number;
  declare canUndo: boolean;
  declare canRedo: boolean;
  declare selectedRoverId: number;
  declare isWon: boolean;
  declare par: number;
  declare journeyComplete: boolean;
  declare hintRoverId: number;
  declare hintDirection: string;
  declare pickerHost: HTMLElement;

  static properties = {
    // Empty at startup: the opening board is a generated beginner puzzle,
    // not a committed one, so the picker marks nothing until a committed
    // puzzle is selected.
    puzzleId: { type: String, value: '' },
    moveCount: { type: Number },
    canUndo: { type: Boolean },
    canRedo: { type: Boolean },
    selectedRoverId: { type: Number, value: -1 },
    isWon: { type: Boolean },
    par: { type: Number, value: -1 },
    journeyComplete: { type: Boolean },
    hintRoverId: { type: Number, value: -1 },
    hintDirection: { type: String, value: '' },
    pickerHost: { type: HTMLElement },
  };

  private game: Game | null = null;
  private unsubscribe: (() => void) | null = null;
  private parCache = new Map<string, number>();
  private isReady = false;
  /**
   * Next journey slot to deal. Advances only when a journey puzzle is
   * successfully dealt; session-scoped, like all other game state.
   */
  private journeySlot = 0;

  static css = css`
    :host {
      display: block;
      max-width: 560px;
      margin: 0 auto;
      padding: 16px;

      /* Theme tokens — inherited by every component in this shadow tree. */
      --rg-bg: #0b0e14;
      --rg-panel: #121826;
      --rg-frame-line: #24334d;
      --rg-cell: #1b2434;
      --rg-cell-line: #2a3852;
      --rg-exit: #e5383b;
      --rg-exit-dim: #471a1e;
      /* Destination rings and rover beacons keep the amber accent so the
         red airlock stays the only red square on the board. */
      --rg-marker: #f5a524;
      --rg-beacon: #f5a524;
      /* Rover colours are cast identity, owned by <rg-rover> (see
         ROVER_CAST there) — not theme tokens. */
      --rg-sensor: #c9f0ff;
      --rg-select: #ffd166;
      --rg-hint: #9ef01a;
      --rg-text: #d9e2ec;
      --rg-dim: #8b9bb0;
    }

    .app {
      display: flex;
      flex-direction: column;
      gap: 14px;
      color: var(--rg-text);
    }

    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    h1 {
      margin: 0;
      font-size: 20px;
      letter-spacing: 0.35em;
      color: var(--rg-text);
    }

    .picker {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .picker button {
      background: var(--rg-panel);
      color: var(--rg-dim);
      border: 1px solid var(--rg-frame-line);
      border-radius: 8px;
      padding: 4px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }

    .picker button.active {
      color: var(--rg-text);
      border-color: var(--rg-exit);
    }

    .help {
      margin: 0;
      color: var(--rg-dim);
      font-size: 12px;
      line-height: 1.6;
    }
  `;

  static html = html`
    <div class="app">
      <header class="top">
        <h1>MOON DRIFT</h1>
        <div class="picker" ref="pickerHost"></div>
      </header>
      <rg-hud
        move-count="this.moveCount"
        par="this.par"
        can-undo="this.canUndo"
        can-redo="this.canRedo"
      ></rg-hud>
      <rg-board
        selected-rover-id="this.selectedRoverId"
        hint-rover-id="this.hintRoverId"
        hint-direction="this.hintDirection"
      ></rg-board>
      <rg-win
        moves="this.moveCount"
        par="this.par"
        journey-complete="this.journeyComplete"
        hidden="!this.isWon"
      ></rg-win>
      <p class="help">
        Tap a rover, then a highlighted pad, or drag a rover toward its
        destination. Rovers slide until another rover blocks them. An
        unblocked slide jets off the grid. Park the red goal rover on the
        red airlock at the center. Keys: arrows move · Tab cycles rovers ·
        Z undo · Y redo · H hint · R restart.
      </p>
    </div>
  `;

  ready(): void {
    this.buildPicker();
    this.addEventListener('keydown', this.handleKey);
    // Child components dispatch composed, bubbling events; wiring them here
    // keeps the handlers visible to the type checker (template `on*`
    // attributes are string expressions TS cannot see).
    this.addEventListener('hud-action', this.handleHudAction);
    this.addEventListener('rover-select', this.handleRoverSelect);
    this.addEventListener('move-request', this.handleMoveRequest);
    this.addEventListener('restart-request', this.handleRestartRequest);
    this.addEventListener('next-puzzle-request', this.handleNextPuzzleRequest);
    this.isReady = true;
    this.startBeginnerPuzzle();
  }

  propertyChangedCallback(name: string): void {
    if (name === 'puzzleId' && this.isReady) {
      this.initPuzzle(this.puzzleId);
    }
  }

  disconnectedCallback(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.removeEventListener('keydown', this.handleKey);
    this.removeEventListener('hud-action', this.handleHudAction);
    this.removeEventListener('rover-select', this.handleRoverSelect);
    this.removeEventListener('move-request', this.handleMoveRequest);
    this.removeEventListener('restart-request', this.handleRestartRequest);
    this.removeEventListener('next-puzzle-request', this.handleNextPuzzleRequest);
    super.disconnectedCallback();
  }

  private initPuzzle(puzzleId: string): void {
    const puzzle = loadPuzzle(puzzleId);
    if (puzzle === undefined) {
      return;
    }
    this.startGame(puzzle, this.parFor(puzzle.id));
    this.updatePickerActive();
  }

  /**
   * The opening puzzle: a random beginner board (random 32-bit seed,
   * solver-verified par). Committed puzzles stay available through the
   * picker; this is the default play experience. If every random seed
   * exhausts its candidate budget (astronomically unlikely), fall back to
   * the journey's first deterministic beginner puzzle — and, failing that
   * (impossible in practice), the default committed puzzle — so the app
   * always has a board.
   */
  private startBeginnerPuzzle(): void {
    for (let attempt = 0; attempt < STARTUP_MAX_ATTEMPTS; attempt++) {
      const seed = Math.floor(Math.random() * 2 ** 32);
      const generated = generatePuzzles({
        seed,
        tier: 'beginner',
        count: 1,
      }).puzzles[0];
      if (generated === undefined) {
        continue;
      }
      this.startGame(generated.puzzle, generated.par);
      // Generated boards are not committed puzzles — nothing is highlighted.
      this.puzzleId = '';
      this.updatePickerActive();
      return;
    }
    // Journey fallback: deal slot 0 and consume it, so "Next puzzle"
    // continues with slot 1 instead of repeating the same board.
    const journey = generateJourneyPuzzle(0);
    if (journey !== undefined) {
      this.journeySlot = 1;
      this.startGame(journey.puzzle, journey.par);
      this.puzzleId = '';
      this.updatePickerActive();
      return;
    }
    // Last resort: the default committed puzzle. Assigning puzzleId
    // re-syncs the picker highlight (the property callback re-inits);
    // the explicit call covers the case where it already reads the default.
    this.puzzleId = DEFAULT_PUZZLE_ID;
    this.initPuzzle(DEFAULT_PUZZLE_ID);
  }

  /**
   * Replace the active game with one built from `puzzle`. `par` is the
   * optimal solution length (solver-computed for committed puzzles, or the
   * generator's verified par) or -1 when unknown.
   */
  private startGame(puzzle: Puzzle, par: number): void {
    this.unsubscribe?.();
    this.game = new Game(puzzle);
    this.unsubscribe = this.game.subscribe(() => {
      this.syncFromGame();
    });
    this.par = par;
    this.clearHint();
    this.syncFromGame();
  }

  private parFor(puzzleId: string): number {
    const cached = this.parCache.get(puzzleId);
    if (cached !== undefined) {
      return cached;
    }
    const puzzle = loadPuzzle(puzzleId);
    if (puzzle === undefined) {
      return -1;
    }
    const result = solve(puzzle);
    const par = result.status === 'found' ? result.solution.length : -1;
    this.parCache.set(puzzleId, par);
    return par;
  }

  private syncFromGame(): void {
    const game = this.game;
    if (game === null) {
      return;
    }
    this.clearHint();
    // The board crosses into <rg-board> as a one-way imperative push, not a
    // declarative binding: `prop="this.prop"` bindings are two-way, and wrec
    // wraps Object properties in a Proxy whose fresh identity on every hop
    // defeats the sync equality guard — an infinite loop. Primitive properties
    // (selectedRoverId, hintRoverId, ...) are safe to bind declaratively.
    const boardElement = this.shadowRoot?.querySelector(
      'rg-board',
    ) as RgBoard | null;
    if (boardElement !== null) {
      boardElement.board = snapshotBoard(game.board);
    }
    this.batchSet({
      moveCount: game.moveCount,
      canUndo: game.canUndo,
      canRedo: game.canRedo,
      selectedRoverId: game.selectedRoverId ?? -1,
      isWon: game.isWon,
    });
  }

  private clearHint(): void {
    if (this.hintRoverId !== -1 || this.hintDirection !== '') {
      this.hintRoverId = -1;
      this.hintDirection = '';
    }
  }

  private showHint(): void {
    const game = this.game;
    if (game === null || game.isWon) {
      return;
    }
    const result = solveFromBoard(game.board);
    if (result.status === 'found' && result.solution.length > 0) {
      const [move] = result.solution;
      this.hintRoverId = move.roverId;
      this.hintDirection = move.direction;
    }
  }

  private handleRoverSelect = (event: Event): void => {
    const game = this.game;
    if (game === null) {
      return;
    }
    const detail = (event as CustomEvent<RoverSelectDetail>).detail;
    game.select(detail.roverId);
  };

  private handleMoveRequest = (event: Event): void => {
    const game = this.game;
    if (game === null) {
      return;
    }
    const detail = (event as CustomEvent<MoveRequestDetail>).detail;
    game.select(detail.roverId);
    game.move(detail.direction);
  };

  private handleHudAction = (event: Event): void => {
    const game = this.game;
    if (game === null) {
      return;
    }
    const detail = (event as CustomEvent<HudActionDetail>).detail;
    switch (detail.action) {
      case 'undo':
        game.undo();
        break;
      case 'redo':
        game.redo();
        break;
      case 'restart':
        game.restart();
        break;
      case 'hint':
        this.showHint();
        break;
    }
  };

  private handleRestartRequest = (): void => {
    this.game?.restart();
  };

  private handleNextPuzzleRequest = (): void => {
    // Deal the next journey puzzle — one at a time, five per tier, easiest
    // tier first. A slot whose generator run exhausts its candidate budget
    // (astronomically unlikely) is skipped so the journey keeps moving.
    // When no slots remain, the journey is complete: the win overlay
    // switches to its completion state.
    for (let slot = this.journeySlot; slot < JOURNEY_SIZE; slot++) {
      const generated = generateJourneyPuzzle(slot);
      if (generated === undefined) {
        continue;
      }
      this.journeySlot = slot + 1;
      this.startGame(generated.puzzle, generated.par);
      // Journey boards are not committed puzzles — drop the active picker
      // highlight so it never claims a generated board is a committed one.
      // Setting puzzleId re-enters initPuzzle, which no-ops on an unknown
      // id.
      this.puzzleId = '';
      this.updatePickerActive();
      this.journeyComplete = this.journeySlot >= JOURNEY_SIZE;
      return;
    }
    this.journeySlot = JOURNEY_SIZE;
    this.journeyComplete = true;
  };

  private handleKey = (event: KeyboardEvent): void => {
    const game = this.game;
    if (game === null) {
      return;
    }
    const key = event.key;
    if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        game.redo();
      } else {
        game.undo();
      }
      return;
    }
    switch (key) {
      case 'ArrowUp':
        this.moveSelected('north');
        event.preventDefault();
        break;
      case 'ArrowDown':
        this.moveSelected('south');
        event.preventDefault();
        break;
      case 'ArrowLeft':
        this.moveSelected('west');
        event.preventDefault();
        break;
      case 'ArrowRight':
        this.moveSelected('east');
        event.preventDefault();
        break;
      case 'Tab':
        this.cycleSelection(event.shiftKey ? -1 : 1);
        event.preventDefault();
        break;
      case 'z':
      case 'Z':
        game.undo();
        break;
      case 'y':
      case 'Y':
        game.redo();
        break;
      case 'r':
      case 'R':
        game.restart();
        break;
      case 'h':
      case 'H':
        this.showHint();
        break;
      case 'Escape':
        game.select(null);
        break;
      default:
        break;
    }
  };

  private moveSelected(direction: Direction): void {
    const game = this.game;
    if (game === null || game.selectedRoverId === null) {
      return;
    }
    game.move(direction);
  }

  private cycleSelection(delta: number): void {
    const game = this.game;
    if (game === null) {
      return;
    }
    const rovers = game.board.rovers;
    if (rovers.length === 0) {
      return;
    }
    const current = rovers.findIndex(
      (rover) => rover.id === game.selectedRoverId,
    );
    const next =
      current === -1
        ? delta > 0
          ? 0
          : rovers.length - 1
        : (current + delta + rovers.length) % rovers.length;
    game.select(rovers[next].id);
  }

  private buildPicker(): void {
    const host = this.pickerHost;
    if (host === undefined || host === null) {
      return;
    }
    host.replaceChildren();
    for (const puzzle of PUZZLES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = puzzle.name;
      button.dataset.puzzleId = puzzle.id;
      button.addEventListener('click', () => {
        this.puzzleId = puzzle.id;
      });
      host.appendChild(button);
    }
    this.updatePickerActive();
  }

  private updatePickerActive(): void {
    const host = this.pickerHost;
    if (host === undefined || host === null) {
      return;
    }
    for (const button of Array.from(host.querySelectorAll('button'))) {
      const active =
        (button as HTMLButtonElement).dataset.puzzleId === this.puzzleId;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }
}

RgApp.define('rg-app');
