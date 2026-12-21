/**
 * Photo-import module tests: JSON extraction, token→cast mapping, and the
 * vision round-trip against an injected fetch.
 */

import { describe, expect, it } from 'vitest';
import {
  extractJson,
  fitWithin,
  importPhotoFromDataUrl,
  normalizePhoto,
  puzzleFromTokens,
} from './photo';

/** A fake fetch replying with the given model content. */
function fakeFetch(
  content: unknown,
  init: { ok?: boolean; status?: number; finish?: string } = {},
): typeof fetch {
  const ok = init.ok ?? true;
  const status = init.status ?? 200;
  return (async () =>
    ({
      ok,
      status,
      json: async () => ({
        choices: [{ message: { content }, finish_reason: init.finish }],
      }),
    })) as unknown as typeof fetch;
}

/** The physical Lunar Lockout #23 card, as the vision model would report it. */
const CARD_TOKENS = {
  rovers: [
    { color: 'red', x: 1, y: 4 },
    { color: 'orange', x: 1, y: 0 },
    { color: 'green', x: 0, y: 1 },
    { color: 'purple', x: 3, y: 1 },
    { color: 'yellow', x: 4, y: 3 },
  ],
};

describe('extractJson', () => {
  it('parses a bare object and tolerates fences and prose', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure!\n{"a":1}\nHope that helps.')).toEqual({ a: 1 });
  });

  it('returns null when nothing parses', () => {
    expect(extractJson('no json here')).toBeNull();
    expect(extractJson('{broken')).toBeNull();
  });
});

describe('puzzleFromTokens', () => {
  it('maps card colours onto the cast and validates', () => {
    const result = puzzleFromTokens(CARD_TOKENS);
    if (!result.ok) {
      throw new Error(result.message);
    }
    expect(result.puzzle.rovers).toEqual([
      { id: 0, x: 1, y: 4, flagship: true },
      { id: 1, x: 1, y: 0 },
      { id: 2, x: 0, y: 1 },
      { id: 3, x: 3, y: 1 },
      { id: 4, x: 4, y: 3 },
    ]);
  });

  it('rejects unknown colours and missing arrays', () => {
    const bad = puzzleFromTokens({
      rovers: [{ color: 'magenta', x: 0, y: 0 }],
    });
    expect(bad.ok === false && bad.message).toContain('unknown colour');

    const missing = puzzleFromTokens({ nope: true });
    expect(missing.ok === false && missing.message).toContain('rovers array');
  });

  it('accepts a rover starting on the airlock (grid center)', () => {
    // The schema no longer bans starting positions on the entry port.
    const onPort = puzzleFromTokens({
      rovers: [
        { color: 'red', x: 1, y: 4 },
        { color: 'green', x: 2, y: 2 },
      ],
    });
    if (!onPort.ok) {
      throw new Error(onPort.message);
    }
    expect(onPort.puzzle.rovers).toContainEqual({ id: 2, x: 2, y: 2 });
  });
});

describe('importPhotoFromDataUrl', () => {
  it('round-trips the card photo into a solvable puzzle with par', async () => {
    const content = '```json\n' + JSON.stringify(CARD_TOKENS) + '\n```';
    const outcome = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch(content),
    });
    if (!outcome.ok) {
      throw new Error(outcome.message);
    }
    expect(outcome.puzzle.rovers.length).toBe(5);
    // The same layout as the committed lunar-23 puzzle.
    expect(outcome.par).toBe(6);
  });

  it('surfaces HTTP failures and non-JSON replies', async () => {
    const http = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch('', { ok: false, status: 503 }),
    });
    expect(http.ok === false && http.message).toContain('HTTP 503');

    const garbage = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch('I cannot see a board.'),
    });
    expect(garbage.ok === false && garbage.message).toContain('JSON');

    // A reasoning model that spends its whole budget before answering
    // returns no content; the message should say so.
    const exhausted = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch(null, { finish: 'length' }),
    });
    expect(
      exhausted.ok === false && exhausted.message,
    ).toContain('ran out of tokens');
  });

  it('explains an already-solved transcription', async () => {
    const outcome = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch(
        JSON.stringify({ rovers: [{ color: 'red', x: 2, y: 2 }] }),
      ),
    });
    expect(
      outcome.ok === false && outcome.message,
    ).toContain('already solved');
  });

  it('rejects an unsolvable transcription', async () => {
    // A lone flagship in a corner is provably unsolvable under the rules.
    const outcome = await importPhotoFromDataUrl('data:image/png;base64,x', {
      fetchImpl: fakeFetch(
        JSON.stringify({ rovers: [{ color: 'red', x: 0, y: 0 }] }),
      ),
    });
    expect(outcome.ok === false && outcome.message).toContain('not solvable');
  });
});

describe('fitWithin', () => {
  it('leaves small images alone and caps the longest side', () => {
    expect(fitWithin(2048, 1000, 500)).toEqual({ width: 1000, height: 500 });
    expect(fitWithin(2048, 4032, 3024)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(2048, 3024, 4032)).toEqual({ width: 1536, height: 2048 });
  });
});

describe('normalizePhoto', () => {
  const heic = new File([new Uint8Array([1, 2, 3])], 'x.heic', {
    type: 'image/heic',
  });

  it('re-encodes the decoded photo to a JPEG, downscaled', async () => {
    let target: { width: number; height: number } | null = null;
    const url = await normalizePhoto(heic, {
      loadImage: async () =>
        ({ naturalWidth: 4032, naturalHeight: 3024 }) as HTMLImageElement,
      encode: (_image, t) => {
        target = t;
        return 'data:image/jpeg;base64,abc';
      },
    });
    expect(url).toBe('data:image/jpeg;base64,abc');
    expect(target).toEqual({ width: 2048, height: 1536 });
  });

  it('surfaces a readable error when the browser cannot decode the file', async () => {
    await expect(
      normalizePhoto(heic, {
        loadImage: async () => {
          throw new Error(
            'this browser cannot decode that photo (image/heic); try a PNG or JPEG',
          );
        },
      }),
    ).rejects.toThrow('cannot decode');
  });
});