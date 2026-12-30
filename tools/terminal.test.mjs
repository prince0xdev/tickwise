import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { banner, colorDepth, painter } from './terminal.mjs';

const plain = (text) => text.replace(/\x1b\[[\d;]*m/g, '');
const width = (lines) => Math.max(...lines.map((line) => plain(line).length));

test('the banner fits the terminal', () => {
  for (const columns of [200, 80, 60, 52, 30, 10]) assert.ok(width(banner({ columns })) <= columns, `${columns} columns`);
  assert.deepEqual(banner({ columns: 30 }), ['tickwise']);
});

test('the bars grow without moving the page', () => {
  const heights = [0, 4, 12].map((height) => banner({ height }));
  assert.deepEqual(heights.map((lines) => lines.length), [7, 7, 7]);
  assert.equal(heights[0].at(-1), heights[2].at(-1));
  assert.notEqual(heights[0][3], heights[2][3]);
});

test('colors change nothing else, and the name keeps the color of the terminal', () => {
  for (const depth of [4, 8, 24]) assert.deepEqual(banner({ depth }).map(plain), banner());
  assert.ok(banner({ depth: 24 }).join('').includes('\x1b[38;2;255;90;31m'));
  assert.ok(!banner().join('').includes('\x1b'));
  assert.equal(painter(1).orange('pnpm demo'), 'pnpm demo');
});

test('no color in a file, with NO_COLOR, or unless it is forced', () => {
  assert.equal(colorDepth({ isTTY: false }, {}), 1);
  assert.equal(colorDepth({ isTTY: true }, { NO_COLOR: '1', COLORTERM: 'truecolor' }), 1);
  assert.equal(colorDepth({ isTTY: false }, { FORCE_COLOR: '3' }), 24);
});

test('the terminal tools speak English, even on a French computer', () => {
  const folder = new URL('.', import.meta.url);
  const tools = readdirSync(folder).filter((name) => /^(demo|demo-guide|build-.*|install-.*|terminal|third-party)\.mjs$/.test(name));
  assert.ok(tools.length >= 8);
  for (const name of tools) assert.ok(!/[àâçéèêëîïôùûœ«»]/i.test(readFileSync(new URL(name, folder), 'utf8')), name);
  const { stderr, status } = spawnSync(process.execPath, [fileURLToPath(new URL('mock-api.mjs', folder)), '--data', 'no-such-folder'], { encoding: 'utf8', env: { ...process.env, LANG: 'fr_FR.UTF-8', LC_ALL: 'fr_FR.UTF-8' } });
  assert.equal(status, 1);
  assert.match(stderr, /--data needs an existing folder/);
});

test('the API contract is written in English', () => {
  const contract = readFileSync(new URL('../packages/contract/openapi.yaml', import.meta.url), 'utf8');
  assert.deepEqual(contract.split('\n').filter((line) => /[àâçéèêëîïôùûœ«»]/i.test(line)), []);
});
