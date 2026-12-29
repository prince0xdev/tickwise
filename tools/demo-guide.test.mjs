import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { demoGuide } from './demo-guide.mjs';
import { ACCOUNT, DEFAULT_KEY } from './mock-api.mjs';

const guide = (apiUrl) => demoGuide({ siteUrl: 'http://localhost:3000', apiUrl, account: ACCOUNT, key: DEFAULT_KEY, data: null });

test('le guide donne le compte, la clé et les étapes de l’extension', () => {
  const text = guide('http://127.0.0.1:8000');
  for (const part of ['http://localhost:3000/connexion', ACCOUNT.email, ACCOUNT.password, DEFAULT_KEY, 'pnpm demo:vscode', 'pnpm demo:browser', 'Essayer la démo']) assert.ok(text.includes(part), part);
});

test('sur un autre port, le guide donne l’adresse à saisir', () => {
  const text = guide('http://127.0.0.1:8123');
  assert.ok(text.includes('adresse http://127.0.0.1:8123'));
  assert.ok(!text.includes('Tickwise : Essayer la démo'));
});

test('l’extension connaît la même adresse et la même clé', () => {
  const source = readFileSync(new URL('../apps/vscode/src/extension.ts', import.meta.url), 'utf8');
  assert.ok(source.includes(`{ server: 'http://127.0.0.1:8000', key: '${DEFAULT_KEY}' }`));
});

test('le guide existe aussi en anglais', () => {
  const text = demoGuide({ language: 'en', siteUrl: 'http://localhost:3000', apiUrl: 'http://127.0.0.1:8000', account: ACCOUNT, key: DEFAULT_KEY, data: null });
  for (const part of ['http://localhost:3000/connexion', ACCOUNT.email, ACCOUNT.password, DEFAULT_KEY, 'pnpm demo:vscode', 'pnpm demo:browser', 'Try the demo']) assert.ok(text.includes(part), part);
});
