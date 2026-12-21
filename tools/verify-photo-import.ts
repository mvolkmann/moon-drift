/**
 * Live verification of the photo-import path: runs the app's real
 * `importPhotoFromDataUrl` against a card photo through the dev server's
 * oMLX proxy (relative URLs resolved to http://127.0.0.1:5173).
 * Usage: tsx tools/verify-photo-import.ts <image-path>
 */

import { readFileSync } from 'node:fs';
import { importPhotoFromDataUrl } from '../src/import/photo';

const BASE = 'http://127.0.0.1:5173';

async function main(): Promise<number> {
  const path = process.argv[2];
  if (path === undefined) {
    process.stderr.write(
      'usage: tsx tools/verify-photo-import.ts <image-path>\n',
    );
    return 1;
  }
  const bytes = readFileSync(path);
  const dataUrl = `data:image/png;base64,${bytes.toString('base64')}`;
  const fetchImpl = ((url: string, init?: RequestInit) =>
    fetch(url.startsWith('/') ? BASE + url : url, init)) as typeof fetch;

  const outcome = await importPhotoFromDataUrl(dataUrl, { fetchImpl });
  console.log(JSON.stringify(outcome, null, 2));
  return outcome.ok ? 0 : 1;
}

process.exitCode = await main();