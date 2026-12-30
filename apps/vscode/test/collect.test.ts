import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findGit, relativeEntity } from '../src/git.ts';
import { LineCounter, looksTyped } from '../src/lines.ts';
import { categoryOf, Tracker, type Activity } from '../src/tracker.ts';

const typed = { external: false, undo: false };
const change = (text: string, startLine = 0, removedLines = 0) => ({ text, startLine, removedLines });
const activity: Activity = { path: '/w/app/src/a.ts', entity: 'src/a.ts', project: 'app', branch: 'main', language: 'TypeScript', category: 'coding', machine: 'poste', editor: 'VS Code', lines: 10, line: 3, column: 4, isWrite: false };

describe('crediting lines', () => {
  it('counts a line typed character by character only once', () => {
    const lines = new LineCounter();
    for (const letter of 'const') lines.add('a', [change(letter, 4)], typed);
    lines.add('a', [change('\n    ', 4)], typed);
    expect(lines.take('a')).toEqual({ human: 2, unknown: 0 });
    expect(lines.take('a')).toEqual({ human: 0, unknown: 0 });
  });
  it('files an insertion of several lines, a paste and an outside rewrite as unknown', () => {
    const lines = new LineCounter();
    lines.add('a', [change('if (a) {\n  b();\n}', 2)], typed);
    lines.add('b', [change('return total + taxes;', 2)], typed);
    lines.add('c', [change('x', 2)], { external: true, undo: false });
    expect([lines.take('a'), lines.take('b'), lines.take('c')]).toEqual([{ human: 0, unknown: 3 }, { human: 0, unknown: 1 }, { human: 0, unknown: 1 }]);
  });
  it('ignores undo and accepts multiple cursors', () => {
    const lines = new LineCounter();
    lines.add('a', [change('x', 1)], { external: false, undo: true });
    lines.add('b', [change('x', 1), change('x', 5)], typed);
    lines.add('c', [change('x', 1), change('  ', 5)], typed);
    expect([lines.take('a'), lines.take('b'), lines.take('c')]).toEqual([{ human: 0, unknown: 0 }, { human: 2, unknown: 0 }, { human: 0, unknown: 2 }]);
  });
  it('recognizes a keystroke', () => {
    expect(['a', '()', '\n  ', 'getElementById', ''].every(looksTyped)).toBe(true);
    expect(['const total = 12', 'a\nb\nc', 'x'.repeat(80)].some(looksTyped)).toBe(false);
  });
});

describe('heartbeats', () => {
  it('leaves when the file changes, on save, or after 2 minutes', () => {
    const tracker = new Tracker();
    expect(tracker.isDue('a', false, 0)).toBe(true);
    tracker.record({ ...activity, path: 'a' }, { human: 1, unknown: 0 }, 0);
    expect(tracker.isDue('a', false, 119)).toBe(false);
    expect(tracker.isDue('a', false, 120)).toBe(true);
    expect(tracker.isDue('b', false, 1)).toBe(true);
    expect(tracker.isDue('a', true, 1)).toBe(true);
    tracker.reset();
    expect(tracker.isDue('a', false, 1)).toBe(true);
  });
  it('never credits a line to AI and doesn’t send the full path', () => {
    const { beat } = new Tracker().record(activity, { human: 2, unknown: 5 }, 1000);
    expect(beat).toMatchObject({ entity: 'src/a.ts', human_lines_changed: 2, unknown_lines_changed: 5 });
    expect(beat).not.toHaveProperty('ai_lines_changed');
    expect(JSON.stringify(beat)).not.toContain('/w/app');
  });
  it('guesses the category', () => {
    expect(categoryOf('src/a.ts', 'typescript', true)).toBe('debugging');
    expect(categoryOf('tests/Feature/LoginTest.php', 'php', false)).toBe('writing_tests');
    expect(categoryOf('test_api.py', 'python', false)).toBe('writing_tests');
    expect(categoryOf('pkg/conftest.py', 'python', false)).toBe('writing_tests');
    expect(categoryOf('src/UserServiceTest.java', 'java', false)).toBe('writing_tests');
    expect(categoryOf('src/FooTest.kt', 'kotlin', false)).toBe('writing_tests');
    expect(categoryOf('src/UserTests.cs', 'csharp', false)).toBe('writing_tests');
    expect(categoryOf('cypress/login.cy.ts', 'typescript', false)).toBe('writing_tests');
    expect(categoryOf('src/latest.ts', 'typescript', false)).toBe('coding');
    expect(categoryOf('latest.php', 'php', false)).toBe('coding');
    expect(categoryOf('contest.py', 'python', false)).toBe('coding');
    expect(categoryOf('README.md', 'markdown', false)).toBe('writing_docs');
  });
});

describe('git and paths', () => {
  it('reads the branch of a repository and of a worktree', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tickwise-git-'));
    mkdirSync(join(root, 'app/.git/worktrees/w'), { recursive: true });
    mkdirSync(join(root, 'app/src/deep'), { recursive: true });
    mkdirSync(join(root, 'w'));
    writeFileSync(join(root, 'app/.git/HEAD'), 'ref: refs/heads/feat/file\n');
    writeFileSync(join(root, 'app/.git/worktrees/w/HEAD'), '3b18e512dba79e4c8300dd08aeb37f8e728b8dad\n');
    writeFileSync(join(root, 'w/.git'), `gitdir: ${join(root, 'app/.git/worktrees/w')}\n`);
    expect(await findGit(join(root, 'app/src/deep'))).toEqual({ root: join(root, 'app'), branch: 'feat/file' });
    expect(await findGit(join(root, 'w'))).toEqual({ root: join(root, 'w'), branch: null });
  });
  it('makes paths relative, Windows included', () => {
    expect(relativeEntity('/home/ada/app/src/a.ts', '/home/ada/app')).toBe('src/a.ts');
    expect(relativeEntity('C:\\Users\\ada\\app\\src\\a.ts', 'C:\\Users\\ada\\app')).toBe('src/a.ts');
    expect(relativeEntity('/home/ada/notes.md', '/home/ada/app')).toBe('notes.md');
    expect(relativeEntity('/home/ada/app2/x.ts', '/home/ada/app')).toBe('x.ts');
  });
});
