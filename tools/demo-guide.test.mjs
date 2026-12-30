import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { demoGuide } from './demo-guide.mjs';
import { ACCOUNT, DEFAULT_KEY } from './mock-api.mjs';

const guide = (apiUrl) => demoGuide({ siteUrl: 'http://localhost:3000', apiUrl, account: ACCOUNT, key: DEFAULT_KEY, data: null });

test('the guide gives the account, the key and the steps for every extension', () => {
  const text = guide('http://127.0.0.1:8000');
  for (const part of ['http://localhost:3000/sign-in', 'http://localhost:3000/docs', 'http://localhost:3000/docs/roadmap', ACCOUNT.email, ACCOUNT.password, DEFAULT_KEY, 'pnpm demo:vscode', 'pnpm demo:browser', 'pnpm demo:jetbrains', 'pnpm demo:neovim', 'Try the demo']) assert.ok(text.includes(part), part);
});

test('on another port, the guide gives the address to type', () => {
  const text = guide('http://127.0.0.1:8123');
  assert.ok(text.includes('address http://127.0.0.1:8123'));
  assert.ok(!text.includes('Tickwise: Try the demo'));
});

test('the extension knows the same address and the same key', () => {
  const source = readFileSync(new URL('../apps/vscode/src/extension.ts', import.meta.url), 'utf8');
  assert.ok(source.includes(`{ server: 'http://127.0.0.1:8000', key: '${DEFAULT_KEY}' }`));
});
