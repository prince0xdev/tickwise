/**
 * Runs before `pnpm demo`: brings the latest version of `main` or `demo`.
 * It only moves forward, never touches your changes, and never stops the demo from starting.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { done, painter, working } from './terminal.mjs';

/** Your own branches are yours: nothing moves there. */
const FOLLOWED = ['main', 'demo'];

/** `git` answers its output, or `null` when it fails. Returns what happened. */
export function update(git) {
  const branch = git('symbolic-ref', '--short', 'HEAD');
  if (!FOLLOWED.includes(branch)) return { state: 'skipped' };
  if (git('fetch', '--quiet') === null) return { state: 'offline' };
  const count = Number(git('rev-list', '--count', 'HEAD..@{upstream}') ?? 0);
  if (!count) return { state: 'current' };
  if (git('merge-base', '--is-ancestor', 'HEAD', '@{upstream}') === null) return { state: 'diverged', branch, count };
  const before = git('rev-parse', 'HEAD');
  // Git refuses by itself, without changing anything, when a file of yours is in the way.
  if (git('merge', '--ff-only', '--quiet', '@{upstream}') === null) return { state: 'blocked', branch, count };
  return { state: 'updated', branch, count, install: git('diff', '--quiet', before, 'HEAD', '--', 'pnpm-lock.yaml') === null };
}

const root = fileURLToPath(new URL('..', import.meta.url));
export const gitIn = (cwd) => (...args) => {
  const { status, stdout } = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 10_000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  return status === 0 ? stdout.trim() : null;
};

/** What to say, and the command that solves it. */
export function advice({ state, branch }) {
  if (state === 'blocked') return ['An update is waiting, but some of your files are in the way. This is the old version.', 'git stash push --include-untracked', 'It sets your files aside without deleting them. Then run pnpm demo again.'];
  if (state === 'diverged') return [`Your ${branch} branch has commits of its own, so it was not updated. This is the old version.`, `git merge origin/${branch}`, 'It adds the latest version to yours.'];
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && !process.env.CI && process.env.TICKWISE_NO_UPDATE !== '1') {
  const result = update(gitIn(root)), help = advice(result), paint = painter();
  if (result.state === 'updated') {
    done(`Updated: ${result.count} new ${result.count === 1 ? 'commit' : 'commits'}.`);
    // One fixed command: Windows only finds pnpm through a shell.
    if (result.install) { working('Installing what changed…'); spawnSync('pnpm install --frozen-lockfile', { cwd: root, shell: true, stdio: 'inherit' }); }
  } else if (help) console.log(`\n${paint.section('Not up to date')}\n${paint.note(help[0])}\n     ${paint.orange(help[1])}\n${paint.note(help[2])}\n`);
}
