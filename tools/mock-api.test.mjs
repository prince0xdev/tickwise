import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createMockApi } from './mock-api.mjs';
import { TickwiseClient } from '../packages/core/src/index.ts';

const NOW = Date.parse('2027-02-10T15:00:00Z');
let api, url, client;
before(async () => { api = createMockApi({ empty: true, now: () => NOW }); url = await api.listen(); client = new TickwiseClient({ baseUrl: url, apiKey: () => 'tw_test_demo' }); });
after(() => api.close());

const beat = (minutesAgo, extra = {}) => ({ id: randomUUID(), entity: 'src/a.ts', type: 'file', time: NOW / 1000 - minutesAgo * 60, project: 'essai', language: 'TypeScript', ...extra });

test('les routes simulées existent dans le contrat', () => {
  const contract = readFileSync(new URL('../packages/contract/openapi.yaml', import.meta.url), 'utf8');
  const source = readFileSync(new URL('./mock-api.mjs', import.meta.url), 'utf8');
  const paths = [...api.account.routes.map(([, path]) => `/api/v1${path}`), ...[...source.matchAll(/\['(?:GET|POST|PUT|PATCH|DELETE)', '([^']+)'/g)].map((match) => match[1])];
  assert.ok(paths.length > 100);
  const known = new Set([...contract.matchAll(/^ {2}(\/[^:]+):/gm)].map((match) => match[1].replace(/\{[^}]+\}/g, ':x')));
  for (const path of paths) assert.ok(known.has(path.replace(/:\w+/g, ':x')), path);
});

test('refuse une requête sans clé', async () => {
  await assert.rejects(new TickwiseClient({ baseUrl: url }).today(), { status: 401 });
});

test('compte les heartbeats reçus et ignore les doublons', async () => {
  const beats = [beat(30), beat(20), beat(10)];
  assert.equal((await client.sendHeartbeats(beats)).accepted, 3);
  assert.equal((await client.sendHeartbeats(beats)).duplicates, 3);
  const today = await client.today();
  assert.equal(today.totals.human_seconds, 20 * 60);
  assert.equal(today.current_project.name, 'essai');
  assert.equal(today.languages[0].label, 'TypeScript');
});

test('rejette un champ inconnu, qui pourrait contenir du code', async () => {
  const result = await client.sendHeartbeats([beat(5, { content: 'secret' })]);
  assert.equal(result.rejected, 1);
});

test('connecte un appareil après approbation sur le site', async () => {
  const device = await client.startDevice('VS Code', 'poste');
  await assert.rejects(client.pollDevice(device.device_code), { status: 428 });
  const login = await (await fetch(`${url}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@tickwise.test', password: 'tickwise' }) })).json();
  const approved = await fetch(`${url}/api/v1/auth/device/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.access_token}` }, body: JSON.stringify({ user_code: device.user_code, approve: true }) });
  assert.equal(approved.status, 204);
  assert.match((await client.pollDevice(device.device_code)).api_key, /^tw_/);
});
