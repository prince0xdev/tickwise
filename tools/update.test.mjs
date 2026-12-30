import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { advice, gitIn, update } from './update.mjs';

/** A real repository, and a copy one commit behind it. */
function late(t, branch = 'demo') {
  const folder = mkdtempSync(join(tmpdir(), 'tickwise-update-')), source = join(folder, 'source'), copy = join(folder, 'copy');
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const run = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@tickwise.test', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, stdio: 'pipe' });
  const commit = (cwd, name, text) => { writeFileSync(join(cwd, name), text); run(cwd, 'add', '.'); run(cwd, 'commit', '-qm', name); };
  run(folder, 'init', '-q', '-b', branch, source);
  commit(source, 'a.txt', 'one');
  run(folder, 'clone', '-q', source, copy);
  commit(source, 'new.txt', 'latest');
  return { source, copy, run, commit, read: (name) => readFileSync(join(copy, name), 'utf8') };
}

test('brings the latest version, and keeps a file being changed', (t) => {
  const { copy, read } = late(t);
  writeFileSync(join(copy, 'a.txt'), 'mine');
  assert.deepEqual(update(gitIn(copy)), { state: 'updated', branch: 'demo', count: 1, install: false });
  assert.deepEqual([read('new.txt'), read('a.txt')], ['latest', 'mine']);
  assert.equal(update(gitIn(copy)).state, 'current');
});

test('installs again when the packages changed', (t) => {
  const { source, copy, commit } = late(t, 'main');
  commit(source, 'pnpm-lock.yaml', 'x');
  assert.equal(update(gitIn(copy)).install, true);
});

test('never overwrites a file in the way, and says what to do', (t) => {
  const { copy, read } = late(t);
  writeFileSync(join(copy, 'new.txt'), 'mine');
  const result = update(gitIn(copy));
  assert.equal(result.state, 'blocked');
  assert.equal(read('new.txt'), 'mine');
  assert.match(advice(result)[1], /git stash/);
});

test('leaves commits and branches of your own alone', (t) => {
  const { copy, run, commit } = late(t);
  commit(copy, 'b.txt', 'mine');
  assert.equal(update(gitIn(copy)).state, 'diverged');
  run(copy, 'switch', '-qc', 'feat/mine');
  assert.equal(update(gitIn(copy)).state, 'skipped');
});

test('starts without a network or without git', (t) => {
  const { copy, run } = late(t);
  run(copy, 'remote', 'set-url', 'origin', join(copy, 'nowhere'));
  assert.equal(update(gitIn(copy)).state, 'offline');
  assert.equal(update(() => null).state, 'skipped');
});
