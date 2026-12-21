/**
 * Deploy the built app to GitHub Pages (the `gh-pages` branch).
 *
 * Steps: typecheck, build with the project-page base path (derived from the
 * repo name; override with `PAGES_BASE`), clone the repo into a temp dir,
 * create an orphan `gh-pages` branch there holding only `dist/` plus
 * `.nojekyll`, and force-push it. The main working tree is never touched.
 * If the `gh` CLI is available it also best-effort points Pages at the
 * branch (already-enabled repos are skipped).
 *
 * Usage:
 *   pnpm deploy:pages
 *   PAGES_BASE=/custom/ pnpm deploy:pages
 *   DRY_RUN=1 pnpm deploy:pages   # build + stage only, no push
 */

import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function git(args: string[], cwd?: string): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

function run(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

async function main(): Promise<number> {
  const originUrl = git(['remote', 'get-url', 'origin']);
  const match = originUrl.match(
    /(?:github\.com[:/])([^/]+)\/([^/]+?)(?:\.git)?$/,
  );
  if (match === null) {
    console.error(`deploy:pages: cannot parse owner/repo from "${originUrl}"`);
    return 1;
  }
  const owner = match[1];
  const repo = match[2];
  const base = process.env.PAGES_BASE ?? `/${repo}/`;
  const dryRun = process.env.DRY_RUN === '1';
  console.log(
    `deploy:pages: ${owner}/${repo}, base "${base}"${dryRun ? ' (dry run)' : ''}`,
  );

  run('pnpm', ['typecheck']);
  run('pnpm', ['exec', 'vite', 'build', `--base=${base}`]);

  const tmp = mkdtempSync(join(tmpdir(), 'moon-drift-pages-'));
  try {
    // Clone the local repo, then swap in an orphan branch holding only the
    // build output — the working tree and other branches stay untouched.
    // `read-tree --empty` + `clean` empty index and worktree first (git rm
    // refuses on an unborn branch, where everything counts as staged).
    git(['clone', '--quiet', '.', tmp]);
    git(['checkout', '--quiet', '--orphan', 'gh-pages'], tmp);
    git(['read-tree', '--empty'], tmp);
    git(['clean', '-fdq'], tmp);
    cpSync('dist', tmp, { recursive: true });
    // No Jekyll processing of the build output.
    writeFileSync(join(tmp, '.nojekyll'), '');
    git(['add', '-A'], tmp);
    git(
      [
        '-c',
        'user.name=Moon Drift deploy',
        '-c',
        'user.email=deploy@localhost',
        'commit',
        '-q',
        '-m',
        `Deploy ${new Date().toISOString()}`,
      ],
      tmp,
    );

    const staged = git(['ls-tree', '--name-only', 'HEAD'], tmp);
    console.log(
      `deploy:pages: gh-pages tree has ${staged.split('\n').length} entries: ${staged.split('\n').slice(0, 3).join(', ')}…`,
    );

    if (dryRun) {
      console.log(
        `deploy:pages: dry run — gh-pages branch staged in ${tmp} (not pushed)`,
      );
      return 0;
    }

    git(['remote', 'set-url', 'origin', originUrl], tmp);
    git(['push', '--force', '--quiet', 'origin', 'gh-pages'], tmp);
    console.log('deploy:pages: pushed gh-pages');

    // Best effort: point GitHub Pages at the branch. A 409 (already
    // configured) or a missing `gh` is fine — the push is what matters.
    try {
      run('gh', [
        'api',
        '-X',
        'POST',
        `repos/${owner}/${repo}/pages`,
        '-f',
        'source[branch]=gh-pages',
        '-f',
        'build_type=legacy',
      ]);
    } catch {
      // Pages already enabled, or gh unavailable — ignore.
    }
    console.log(
      `deploy:pages: site at https://${owner}.github.io/${repo}/`,
    );
    return 0;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();