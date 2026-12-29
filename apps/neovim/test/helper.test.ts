import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Heartbeat } from '@tickwise/core';
// @ts-expect-error The test server is written in JavaScript.
import { createMockApi } from '../../../tools/mock-api.mjs';
import { type FromEditor, Helper, type HelperOptions, type ToEditor } from '../src/helper.ts';

const temporary = () => mkdtempSync(join(tmpdir(), 'tickwise-nvim-'));
const until = async (done: () => unknown) => { for (let turn = 0; turn < 200 && !done(); turn++) await new Promise((resolve) => setTimeout(resolve, 20)); expect(done()).toBeTruthy(); };

const closing: (() => unknown)[] = [];
afterEach(async () => { for (const close of closing.splice(0).reverse()) await close(); });

async function setup(options: Partial<HelperOptions> = {}, connected = true) {
  const api = createMockApi({ empty: true }), server: string = await api.listen();
  closing.push(() => api.close());
  const folder = options.folder ?? join(temporary(), 'state'), project = join(temporary(), 'shop'), said: ToEditor[] = [];
  mkdirSync(join(project, 'src'), { recursive: true });
  execFileSync('git', ['init', '-q', '-b', 'feat/cart', project]);
  const helper = new Helper({ folder, machine: 'laptop', exclude: [], emit: (message) => said.push(message), ...options });
  await helper.start();
  closing.push(() => helper.stop());
  if (connected) await helper.receive({ type: 'key', server, key: 'tw_test_demo' });
  const at = (name: string) => join(project, name).replaceAll('\\', '/');
  const activity = (name: string, more: Partial<Extract<FromEditor, { type: 'activity' }>> = {}) =>
    helper.receive({ type: 'activity', path: at(name), cwd: at('.').replace(/\/\.?$/, ''), filetype: 'typescript', lines: 40, line: 3, column: 7, write: false, debugging: false, ...more });
  const change = (name: string, text: string, more = {}) => helper.receive({ type: 'change', path: at(name), changes: [{ text, removedLines: 0, startLine: 3 }], external: false, undo: false, ...more });
  const beats = (): Heartbeat[] => [...api.state.heartbeats.values()];
  const queued = () => readdirSync(join(folder, 'queue')).flatMap((name) => readFileSync(join(folder, 'queue', name), 'utf8').trim().split('\n'));
  const last = <T extends ToEditor['type']>(type: T) => said.findLast((message) => message.type === type) as Extract<ToEditor, { type: T }> | undefined;
  return { api, server, folder, project, helper, said, at, activity, change, beats, queued, last };
}

describe('measuring', () => {
  it('sends the same file once every two minutes, and at once for a save or another file', async () => {
    const { helper, activity, beats } = await setup();
    await activity('src/cart.ts');
    await activity('src/cart.ts');
    await activity('src/cart.ts', { write: true });
    await activity('README.md', { filetype: 'markdown' });
    await helper.receive({ type: 'refresh' });
    expect(beats().map((beat) => [beat.entity, beat.is_write, beat.language, beat.category])).toEqual([
      ['src/cart.ts', false, 'TypeScript', 'coding'], ['src/cart.ts', true, 'TypeScript', 'coding'], ['README.md', false, 'Markdown', 'writing_docs'],
    ]);
    expect(beats()[0]).toMatchObject({ project: 'shop', branch: 'feat/cart', editor: 'Neovim', machine: 'laptop', lines: 40, line_number: 3, cursor_position: 7 });
  });

  it('counts typed lines as yours and the rest as unknown, never as AI', async () => {
    const { helper, activity, change, beats } = await setup();
    await activity('src/cart.ts');
    await change('src/cart.ts', 'x');
    await change('src/cart.ts', 'xxx xxxxx xxxxxxxxx\nxxxx xxxx\nxxxx');
    await change('src/cart.ts', 'x', { external: true });
    await change('src/cart.ts', 'x', { undo: true });
    await activity('src/other.ts');
    await helper.receive({ type: 'refresh' });
    const left = beats().filter((beat) => beat.entity === 'src/cart.ts').at(-1)!;
    expect([left.human_lines_changed, left.unknown_lines_changed]).toEqual([1, 4]);
    expect(Object.keys(left).some((key) => /^ai_/.test(key))).toBe(false);
  });

  it('counts nothing when paused, out of focus or signed out', async () => {
    const { helper, activity, beats, last } = await setup();
    await helper.receive({ type: 'pause' });
    await activity('src/a.ts');
    expect(last('state')?.status).toBe('paused');
    await helper.receive({ type: 'resume' });
    await helper.receive({ type: 'focus', focused: false });
    await activity('src/b.ts');
    await helper.receive({ type: 'focus', focused: true });
    await activity('src/c.ts');
    await helper.receive({ type: 'refresh' });
    expect(beats().map((beat) => beat.entity)).toEqual(['src/c.ts']);
    await helper.receive({ type: 'disconnect' });
    await activity('src/d.ts');
    expect([last('state')?.status, last('state')?.pending]).toEqual(['setup', 0]);
  });

  it('never names a project after your home folder', async () => {
    const { helper, beats } = await setup();
    const home = homedir().replaceAll('\\', '/');
    await helper.receive({ type: 'activity', path: `${home}/tickwise-test-notes.txt`, cwd: home, filetype: 'text', lines: 1, line: 1, column: 1, write: false, debugging: false });
    await helper.receive({ type: 'refresh' });
    expect(beats()[0]).toMatchObject({ entity: 'tickwise-test-notes.txt', project: null });
  });
});

describe('sending', () => {
  it('masks names on the computer before anything leaves', async () => {
    const { api, server, helper, activity, beats } = await setup();
    api.state.privacy = { ...api.state.privacy, hide_file_names: true, hide_branch_names: true, hide_project_names: true, exclude: ['secret'] };
    await helper.receive({ type: 'disconnect' });
    await helper.receive({ type: 'key', server, key: 'tw_test_demo' });
    await activity('src/cart.ts');
    await activity('src/secret.ts');
    await helper.receive({ type: 'refresh' });
    expect(beats()).toHaveLength(1);
    expect(beats()[0]).toMatchObject({ entity: 'masqué.ts', branch: null, project: 'Projet masqué' });
  });

  it('sends nothing while an exclusion of yours can’t be read', async () => {
    const { helper, activity, beats, last } = await setup({ exclude: ['(client'] });
    await activity('src/cart.ts');
    await helper.receive({ type: 'refresh' });
    expect(beats()).toEqual([]);
    expect(last('state')).toMatchObject({ pending: 1 });
    expect(last('state')?.message).toContain('(client');
  });

  it('keeps everything offline, even when Neovim closes', async () => {
    const { api, folder, helper, activity, queued, beats, last } = await setup();
    api.state.failure = { status: 503 };
    await activity('src/cart.ts');
    await helper.receive({ type: 'refresh' });
    expect(last('state')).toMatchObject({ status: 'error', pending: 1 });
    await helper.stop();
    expect(queued()).toHaveLength(1);
    api.state.failure = null;
    const next = new Helper({ folder, machine: 'laptop', exclude: [], emit: () => {} });
    closing.push(() => next.stop());
    await next.start();
    await next.receive({ type: 'refresh' });
    expect(beats().map((beat) => beat.entity)).toEqual(['src/cart.ts']);
  });
});

describe('account', () => {
  it('signs in with a code, and keeps the key in a private file', async () => {
    const { api, folder, server, helper, last } = await setup({}, false);
    expect(last('state')?.status).toBe('setup');
    await helper.receive({ type: 'connect', server });
    const asked = last('approve')!;
    expect(new URL(asked.url).searchParams.get('pour')).toBe('neovim');
    [...api.state.devices.values()][0].status = 'approved';
    await until(() => last('state')?.status === 'ok');
    const file = join(folder, 'account.json');
    expect(JSON.parse(readFileSync(file, 'utf8')).key).toMatch(/^tw_/);
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600);
    await helper.receive({ type: 'disconnect' });
    expect(readFileSync(file, 'utf8')).toBe('{}\n');
  });

  it('never saves a refused key, and asks before an address without encryption', async () => {
    const { folder, server, helper, last } = await setup({}, false);
    await helper.receive({ type: 'key', server, key: 'tw_wrong' });
    expect(last('say')?.error).toBe(true);
    expect(readdirSync(folder)).not.toContain('account.json');
    await helper.receive({ type: 'key', server: 'http://tickwise.example.com', key: 'tw_x' });
    expect(last('insecure')?.request).toMatchObject({ type: 'key', server: 'http://tickwise.example.com' });
  });

  it('follows another Neovim that signs in', async () => {
    const { folder, server, helper, last } = await setup({}, false);
    writeFileSync(join(folder, 'account.json'), JSON.stringify({ server, key: 'tw_test_demo' }));
    await helper.receive({ type: 'refresh' });
    expect(last('state')?.status).toBe('ok');
  });

  it('shows the day and exactly what was sent', async () => {
    const { helper, activity, last } = await setup();
    await activity('src/cart.ts');
    await helper.receive({ type: 'today' });
    const today = last('page')!;
    expect(today.colors).toHaveLength(today.lines.length);
    expect(today.colors.slice(0, 2)).toEqual(['TickwiseHuman', 'TickwiseAgent']);
    await helper.receive({ type: 'log' });
    expect(last('page')?.lines.join('\n')).toContain('"entity": "src/cart.ts"');
    expect(last('page')?.lines.join('\n')).not.toContain('tw_test_demo');
  });
});
