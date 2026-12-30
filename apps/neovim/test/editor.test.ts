import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Heartbeat } from '@tickwise/core';
// @ts-expect-error The test server is written in JavaScript.
import { createMockApi } from '../../../tools/mock-api.mjs';

/** A real Neovim, driven with real keys. Without Neovim these tests are skipped, except in the automatic checks. */
const installed = spawnSync('nvim', ['--version']).status === 0;
const plugin = join(import.meta.dirname, '../dist/tickwise.nvim').replaceAll('\\', '/');
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const closing: (() => unknown)[] = [];
afterEach(async () => { for (const close of closing.splice(0).reverse()) await close(); });

async function open(options = '{ headless = true }') {
  const api = createMockApi({ empty: true }), server: string = await api.listen();
  closing.push(() => api.close());
  const root = mkdtempSync(join(tmpdir(), 'tickwise-nvim-')), project = join(root, 'shop'), state = join(root, 'state/nvim/tickwise');
  mkdirSync(state, { recursive: true });
  mkdirSync(project);
  execFileSync('git', ['init', '-q', '-b', 'main', project]);
  writeFileSync(join(state, 'account.json'), JSON.stringify({ server, key: 'tw_test_demo' }));
  writeFileSync(join(project, 'cart.ts'), 'one\ntwo\nthree\n');
  writeFileSync(join(project, 'other.ts'), 'other\n');
  const socket = process.platform === 'win32' ? `\\\\.\\pipe\\tickwise-${process.pid}-${Date.now()}` : join(root, 'nvim.sock');
  const nvim = spawn('nvim', ['--headless', '--clean', '--listen', socket, '--cmd', `set rtp^=${plugin}`, '--cmd', `lua require('tickwise').setup(${options})`, 'cart.ts'], {
    cwd: project, stdio: 'ignore', env: { ...process.env, XDG_STATE_HOME: join(root, 'state'), XDG_CONFIG_HOME: join(root, 'config'), LC_ALL: 'en_US.UTF-8' },
  });
  const ended = new Promise((resolve) => nvim.once('exit', resolve));
  closing.push(() => { nvim.kill(); return ended; });
  const ask = (code: string) => execFileSync('nvim', ['--server', socket, '--remote-expr', `luaeval(${JSON.stringify(code)})`], { encoding: 'utf8' }).trim();
  const keys = async (text: string) => { execFileSync('nvim', ['--server', socket, '--remote-send', text], { stdio: 'ignore' }); await wait(80); };
  const until = async (code: string, value: string) => { let found = ''; for (let turn = 0; turn < 60; turn++) { try { found = ask(code); } catch { found = ''; } if (found === value) return; await wait(50); } expect(found).toBe(value); };
  const beats = (): Heartbeat[] => [...api.state.heartbeats.values()];
  const sent = async (count: number) => { for (let turn = 0; turn < 100 && beats().length < count; turn++) await wait(50); expect(beats().length).toBeGreaterThanOrEqual(count); return beats(); };
  return { api, root, state, project, ask, keys, until, beats, sent, ended };
}

if (process.env.CI) it('has Neovim in the automatic checks', () => expect(installed).toBe(true));

describe.skipIf(!installed)('inside Neovim', () => {
  it('sends what you do, and never the text you type', async () => {
    const { api, keys, until, sent, root, ended } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    await keys('omypassword<Esc>');
    await keys(':w<CR>');
    await keys(':edit other.ts<CR>');
    await keys(':Tickwise refresh<CR>');
    const beats = await sent(3);
    expect(beats.map((beat) => [beat.entity, beat.is_write])).toEqual([['cart.ts', false], ['cart.ts', true], ['other.ts', false]]);
    expect(beats[1]).toMatchObject({ project: 'shop', branch: 'main', editor: 'Neovim', language: 'TypeScript', lines: 4, human_lines_changed: 1, unknown_lines_changed: 0 });
    await keys(':qa!<CR>').catch(() => undefined); // Neovim may close before it answers.
    await ended;
    expect(JSON.stringify(api.state.requests)).not.toContain('mypassword');
    const written = (readdirSync(root, { recursive: true, withFileTypes: true })).filter((file) => file.isFile() && file.parentPath.includes('tickwise') && !file.parentPath.includes('.git') && file.name !== 'cart.ts');
    for (const file of written) expect(readFileSync(join(file.parentPath, file.name), 'utf8')).not.toContain('mypassword');
  });

  it('tells your typing from a paste, a tool and an undo', async () => {
    const { ask, keys, until, sent } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    const count = async (index: number) => { await keys(':w<CR>'); await keys(':Tickwise refresh<CR>'); const beat = (await sent(index + 1))[index]!; return [beat.human_lines_changed, beat.unknown_lines_changed]; };
    await keys('ggiab<CR>cd<Esc>');
    expect(await count(1)).toEqual([2, 0]);
    await keys('u');
    await keys('<C-r>');
    expect(await count(2)).toEqual([0, 0]);
    ask(`vim.api.nvim_paste('const total = 1;\\nconst price = 2;\\nconst tax = 3;', true, -1)`);
    expect(await count(3)).toEqual([0, 3]);
    await wait(1100); // No key pressed lately: a tool changes one short line.
    ask(`vim.api.nvim_buf_set_lines(0, 0, 1, false, { 'x' })`);
    await wait(50);
    expect(await count(4)).toEqual([0, 1]);
    await keys('yyp');
    expect(await count(5)).toEqual([0, 1]);
    await keys(':%s/const/let/<CR>');
    expect(await count(6)).toEqual([0, 3]);
  });

  it('counts a new line with its indentation as your typing', async () => {
    const { keys, until, sent } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    await keys(':set autoindent<CR>');
    await keys('ggI    <Esc>');
    await keys('oprice<Esc>');
    await keys(':w<CR>');
    await keys(':Tickwise refresh<CR>');
    expect((await sent(2))[1]).toMatchObject({ human_lines_changed: 2, unknown_lines_changed: 0 });
  });

  it('leaves terminals, help and unnamed files alone', async () => {
    const { keys, until, sent, beats } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    await keys(':enew<CR>');
    await keys('ihello<Esc>');
    await keys(':help<CR>');
    await keys(':Tickwise refresh<CR>');
    await sent(1);
    await wait(200);
    expect(beats().map((beat) => beat.entity)).toEqual(['cart.ts']);
  });

  it('keeps the last lines when you quit right away', async () => {
    const { api, keys, until, state, ended } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    api.state.failure = { status: 503 };
    await keys('ggdd');
    await keys(':qa!<CR>').catch(() => undefined); // Neovim may close before it answers.
    await ended;
    const queue = readdirSync(join(state, 'queue')).map((name) => readFileSync(join(state, 'queue', name), 'utf8')).join('');
    expect(queue).toContain('"human_lines_changed":1');
  });

  it('shows the day, the time for a status line, and its commands', async () => {
    const { ask, keys, until } = await open();
    await until(`require('tickwise').state().status`, 'ok');
    expect(ask(`require('tickwise').status()`)).toMatch(/\d/);
    await keys(':Tickwise<CR>');
    await until(`vim.api.nvim_win_get_config(0).relative`, 'editor');
    expect(ask(`vim.api.nvim_buf_get_lines(0, 0, 1, false)[1]`)).toContain('Your coding time');
    await keys('q');
    await until(`vim.api.nvim_win_get_config(0).relative`, '');
    expect(ask(`table.concat(vim.fn.getcompletion('Tickwise con', 'cmdline'), ' ')`)).toBe('connect');
  });

  it('stays still in a script', async () => {
    const { ask, until } = await open('{}');
    await until(`vim.v.vim_did_enter`, '1');
    expect(ask(`require('tickwise').state().status`)).toBe('loading');
    expect(ask(`require('tickwise').start()`)).toBe('false');
  });
});

it('says the same things in both languages', () => {
  const source = readFileSync(join(import.meta.dirname, '../lua/tickwise/text.lua'), 'utf8');
  const keys = (language: string) => [...source.split(`  ${language} = {`)[1]!.split('\n  },')[0]!.matchAll(/^ {4}(\w+) =/gm)].map((match) => match[1]);
  expect(keys('fr')).toEqual(keys('en'));
  expect(keys('en').length).toBeGreaterThan(5);
});
