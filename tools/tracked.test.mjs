import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('no build output is committed', (context) => {
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  let tracked;
  try { tracked = execFileSync('git', ['ls-files', '--cached', '--ignored', '--exclude-standard'], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return context.skip('not a git checkout'); }
  assert.deepEqual(tracked.split('\n').filter(Boolean).slice(0, 10), []);
});
