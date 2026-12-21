/**
 * Photo import: transcribe a photo of a physical puzzle board into a
 * playable Moon Drift puzzle.
 *
 * The image is sent to the local oMLX vision server (same-origin
 * `/api/omlx/...`, proxied by the Vite dev server — see vite.config.ts — so
 * the API key never reaches the page). The model replies with the rover
 * tokens as JSON; this module maps colours onto the rover cast (red = the
 * goal rover, id 0; support colours key off id exactly like `ROVER_CAST`),
 * schema-validates the layout, and solves it for par. Anything the model
 * gets wrong surfaces as a readable error instead of a broken board.
 *
 * Pure pieces (`extractJson`, `puzzleFromTokens`, `fitWithin`) are exported
 * for tests; `importPhotoFromDataUrl` takes an injectable `fetch` and
 * `normalizePhoto` injectable decode/encode steps for the same reason.
 */

import { validatePuzzle } from '../data/schema';
import type { Puzzle, PuzzleRover } from '../engine/types';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../engine/types';
import { solve } from '../solver/solver';

/** Dev-server proxy path; forwarded to the oMLX OpenAI-compatible API. */
export const VLM_ENDPOINT = '/api/omlx/v1/chat/completions';

/** The vision model the local oMLX server serves. */
export const VLM_MODEL = 'mlx-qwen4-4bit';

/**
 * Token cap for the transcription. The model reasons before answering, and
 * a tight cap can spend the whole budget on reasoning, leaving an empty
 * reply (finish_reason=length) — 1024 produced that on real photos, 8192
 * leaves room for the JSON answer.
 */
export const MAX_TRANSCRIPTION_TOKENS = 8192;

/** Token colour → rover id, mirroring the `ROVER_CAST` identity scheme. */
export const COLOR_TO_ROVER_ID: Readonly<Record<string, number>> = {
  red: 0,
  orange: 1,
  green: 2,
  purple: 3,
  yellow: 4,
  blue: 5,
};

const SYSTEM_PROMPT = [
  'You transcribe photos of a 5x5 sliding-puzzle board into structured data.',
  '',
  'The board is a 5x5 grid. The center cell (x=2, y=2) is the airlock — the',
  'win target; rovers may start anywhere, including on the airlock. Every',
  'coloured token on the grid is a rover; its colour is one of red, orange,',
  'green, purple, yellow, blue. The red token is the goal rover (flagship).',
  '',
  'Coordinates are 0-based: x = column from the left (0-4), y = row from the',
  'top (0-4).',
  '',
  'Reply with ONLY a JSON object, no prose and no markdown fences:',
  '{"rovers":[{"color":"red","x":1,"y":4},{"color":"orange","x":1,"y":0}]}',
  'One entry per token visible on the board.',
].join('\n');

export interface PhotoImportDeps {
  /** Injectable for tests; defaults to `globalThis.fetch`. */
  fetchImpl?: typeof fetch;
  /** Override the served model name; defaults to VLM_MODEL. */
  model?: string;
}

export type PhotoImportOutcome =
  | { ok: true; puzzle: Puzzle; par: number }
  | { ok: false; message: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Pull the first JSON object out of a model reply — tolerates stray prose
 * and markdown fences. Returns null when nothing parses.
 */
export function extractJson(text: string): unknown | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Map a transcribed token list onto a validated puzzle. Colour names key
 * the rover cast; the red token becomes the flagship. Schema errors
 * (overlaps, no flagship) surface as readable messages.
 */
export function puzzleFromTokens(
  input: unknown,
): { ok: true; puzzle: Puzzle } | { ok: false; message: string } {
  if (!isPlainObject(input) || !Array.isArray(input.rovers)) {
    return { ok: false, message: 'transcription did not contain a rovers array' };
  }
  const rovers: PuzzleRover[] = [];
  for (const [index, token] of input.rovers.entries()) {
    if (!isPlainObject(token)) {
      return { ok: false, message: `rovers[${index}] was not an object` };
    }
    const { color, x, y } = token;
    const name = String(color).toLowerCase();
    const id = COLOR_TO_ROVER_ID[name];
    if (id === undefined) {
      return { ok: false, message: `rovers[${index}]: unknown colour "${String(color)}"` };
    }
    if (typeof x !== 'number' || typeof y !== 'number') {
      return { ok: false, message: `rovers[${index}]: missing x/y coordinates` };
    }
    rovers.push(name === 'red' ? { id, x, y, flagship: true } : { id, x, y });
  }

  const candidate = {
    id: 'photo-import',
    name: 'Photo import',
    tier: 'advanced',
    grid: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
    rovers,
  };
  const validated = validatePuzzle(candidate);
  if (!validated.ok) {
    return { ok: false, message: validated.errors.join('; ') };
  }
  return { ok: true, puzzle: validated.value };
}

interface ChatPayload {
  choices?: { message?: { content?: unknown }; finish_reason?: string }[];
}

/**
 * Send a photo (data URL) to the vision server, transcribe it, and return a
 * solvable puzzle with its optimal par — or a readable failure.
 */
export async function importPhotoFromDataUrl(
  dataUrl: string,
  deps: PhotoImportDeps = {},
): Promise<PhotoImportOutcome> {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;

  let payload: unknown;
  try {
    const response = await fetchImpl(VLM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: deps.model ?? VLM_MODEL,
        max_tokens: MAX_TRANSCRIPTION_TOKENS,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Transcribe this puzzle board.' },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      return {
        ok: false,
        message: `vision server responded with HTTP ${response.status}`,
      };
    }
    payload = await response.json();
  } catch (error) {
    return {
      ok: false,
      message: `vision server unreachable — is the dev server running with the oMLX proxy? (${String(error)})`,
    };
  }

  const choice = (payload as ChatPayload).choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== 'string') {
    return {
      ok: false,
      message:
        choice?.finish_reason === 'length'
          ? 'the vision model ran out of tokens before finishing the transcription — try again'
          : 'vision server returned no transcription',
    };
  }
  const parsed = extractJson(content);
  if (parsed === null) {
    return { ok: false, message: 'the vision model did not return JSON' };
  }

  const built = puzzleFromTokens(parsed);
  if (!built.ok) {
    return { ok: false, message: built.message };
  }

  const result = solve(built.puzzle);
  if (result.status !== 'found') {
    return {
      ok: false,
      message:
        result.status === 'already-won'
          ? 'the transcribed board is already solved — the flagship starts on the airlock'
          : `transcribed layout is not solvable (${result.status})`,
    };
  }
  return { ok: true, puzzle: built.puzzle, par: result.solution.length };
}

/**
 * The server caps image sides (`max_image_side_length`); match it so the
 * upload never carries more pixels than the model will use anyway.
 */
export const MAX_UPLOAD_SIDE = 2048;

/** Scale (width, height) so the longest side fits within maxSide. */
export function fitWithin(
  maxSide: number,
  width: number,
  height: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width, height };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface NormalizePhotoDeps {
  /** Injectable for tests; defaults to a browser `<img>` decode. */
  loadImage?: (file: File) => Promise<HTMLImageElement>;
  /** Injectable for tests; defaults to canvas JPEG re-encoding. */
  encode?: (
    image: HTMLImageElement,
    target: { width: number; height: number },
  ) => string;
}

/**
 * Re-encode a picked photo into a data URL the vision server can decode.
 * The browser decodes whatever it supports (Safari reads HEIC too), the
 * canvas re-encodes to a universally readable JPEG, and the longest side is
 * capped at MAX_UPLOAD_SIDE — sending the raw bytes of, say, an iPhone
 * HEIC photo makes the server answer 400 "Could not process image".
 * Browsers that cannot decode the file surface a readable error instead.
 */
export async function normalizePhoto(
  file: File,
  deps: NormalizePhotoDeps = {},
): Promise<string> {
  const loadImage = deps.loadImage ?? decodeWithImage;
  const encode = deps.encode ?? encodeToJpeg;
  const image = await loadImage(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  return encode(image, fitWithin(MAX_UPLOAD_SIDE, width, height));
}

function decodeWithImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          `this browser cannot decode that photo (${file.type || 'unknown type'}); try a PNG or JPEG`,
        ),
      );
    };
    image.src = url;
  });
}

function encodeToJpeg(
  image: HTMLImageElement,
  target: { width: number; height: number },
): string {
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    throw new Error('this browser cannot re-encode images (no canvas 2d)');
  }
  // JPEG has no alpha: start from white so transparency never turns black.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, target.width, target.height);
  return canvas.toDataURL('image/jpeg', 0.92);
}