import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createMockApi } from './mock-api.mjs';
import { parse } from 'yaml';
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

/** Vérifie une valeur contre un schéma du contrat. Renvoie la liste des écarts. */
function gaps(contract, schema, value, at = '') {
  if (schema.$ref) return gaps(contract, schema.$ref.split('/').slice(1).reduce((node, key) => node[key], contract), value, at);
  const options = schema.oneOf ?? schema.anyOf;
  if (options) return options.some((option) => gaps(contract, option, value, at).length === 0) ? [] : [`${at} : aucune forme ne convient`];
  const types = [schema.type ?? []].flat();
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) && types.includes('integer') ? 'integer' : typeof value;
  if (types.length && !types.includes(type)) return [`${at} : ${type} au lieu de ${types.join(' ou ')}`];
  if (value === null) return [];
  if (schema.enum && !schema.enum.includes(value)) return [`${at} : ${value} est hors de la liste`];
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) return [`${at} : ${value} n’a pas la bonne forme`];
  if (schema.format === 'uuid' && !/^[0-9a-f-]{36}$/.test(value)) return [`${at} : ${value} n’est pas un UUID`];
  if (type === 'array') return value.flatMap((item, index) => gaps(contract, schema.items ?? {}, item, `${at}[${index}]`));
  if (type !== 'object' || !schema.properties) return [];
  return [
    ...(schema.required ?? []).filter((key) => value[key] === undefined).map((key) => `${at}.${key} manque`),
    ...Object.entries(value).filter(([key]) => !schema.properties[key]).map(([key]) => `${at}.${key} n’est pas dans le contrat`),
    ...Object.entries(value).flatMap(([key, item]) => (schema.properties[key] && item !== undefined ? gaps(contract, schema.properties[key], item, `${at}.${key}`) : [])),
  ];
}

const login = async (base) => (await (await fetch(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@tickwise.test', password: 'tickwise' }) })).json()).access_token;

test('chaque réponse a la forme du contrat', async () => {
  const contract = parse(readFileSync(new URL('../packages/contract/openapi.yaml', import.meta.url), 'utf8'));
  const full = createMockApi({ now: () => NOW });
  const base = await full.listen(), token = await login(base);
  const call = async (method, path, body, template = path) => {
    const response = await fetch(`${base}/api/v1${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const expected = contract.paths[`/api/v1${template}`.split('?')[0]]?.[method.toLowerCase()]?.responses?.[response.status];
    assert.ok(expected, `${method} ${path} : statut ${response.status} absent du contrat (${await response.clone().text()})`);
    const schema = expected.content?.['application/json']?.schema;
    if (!schema) return undefined;
    const value = await response.json();
    assert.deepEqual(gaps(contract, schema, value), [], `${method} ${path}`);
    return value;
  };
  const range = 'from=2027-02-04&to=2027-02-10';
  const project = (await call('GET', '/projects')).data[0].id, other = (await call('GET', '/projects')).data[3].id;
  const at = (path) => path.replace(project, '{project_id}');
  const team = (await call('GET', '/teams')).data[0].id;
  for (const path of ['/me', '/me/settings', '/me/privacy', '/me/public-profile', '/api-keys', '/machines', '/stats/today', `/stats/summary?${range}&compare=true`, `/stats/timeline?${range}&interval=week`, `/stats/breakdown?${range}&by=category`,
    `/stats/durations?${range}`, `/ai/costs?${range}&by=day`, `/ai/summary?${range}`, `/ai/sessions?${range}`, '/ai/model-prices', '/goals', '/exports', '/assistant/conversations', '/integrations', '/rules', '/external-durations', '/reports/settings', '/embeds',
    '/leaderboards', '/leaderboards/public', '/leaderboards/public/participation', '/invoices', '/webhooks', '/oauth/apps', '/oauth/grants', '/meta']) await call('GET', path);
  for (const path of [`/projects/${project}`, `/projects/${project}/branches`, `/projects/${project}/files`, `/projects/${project}/commits`, `/projects/${project}/pull-requests`]) await call('GET', path, undefined, at(path));
  for (const part of ['', '/members', '/invitations', '/dashboards', '/ai/budget', '/consent']) await call('GET', `/teams/${team}${part}`, undefined, `/teams/{team_id}${part}`);
  await call('POST', '/api-keys', { name: 'Test', scopes: ['stats:read'] });
  await call('POST', '/exports', { format: 'csv', scope: 'daily' });
  await call('POST', '/rules', { field: 'project', operator: 'equals', value: 'a', action: 'exclude' });
  await call('POST', '/rules/preview', { field: 'entity', operator: 'contains', value: 'src/', action: 'set', target_field: 'project', target_value: 'b' });
  await call('POST', '/rules/apply', {});
  await call('POST', '/external-durations/batch', { durations: [{ external_id: 'a', source: 'manual', category: 'meeting', start: '2027-02-10T09:00:00Z', end: '2027-02-10T09:30:00Z' }] });
  await call('POST', '/reports/preview', { frequency: 'weekly' });
  await call('POST', '/assistant/daily-summary', { date: '2027-02-10' });
  await call('PUT', '/assistant/provider', { provider: 'compatible', model: 'local', base_url: 'http://127.0.0.1:11434/v1' });
  await call('GET', '/assistant/provider');
  await call('POST', '/integrations/gitlab/connect', undefined, '/integrations/{provider}/connect');
  await call('PATCH', '/me/public-profile', { enabled: true, show_languages: true });
  await call('GET', '/public/users/demo', undefined, '/public/users/{username}');
  await call('POST', '/embeds', { kind: 'badge', range: 'last_7_days' });
  await call('POST', '/leaderboards', { name: 'Amis' });
  await call('POST', '/teams', { name: 'Atelier' });
  await call('POST', `/teams/${team}/invitations`, { email: 'a@exemple.test', role: 'member' }, '/teams/{team_id}/invitations');
  await call('PUT', `/teams/${team}/ai/budget`, { monthly_limit_usd: 90, alert_thresholds: [80, 100] }, '/teams/{team_id}/ai/budget');
  await call('POST', '/webhooks', { url: 'https://exemple.test/a', events: ['goal.met'] });
  await call('POST', '/oauth/apps', { name: 'Appli', redirect_uris: ['https://exemple.test/retour'], confidential: true });
  const invoice = await call('POST', '/invoices', { client_name: 'Client', currency: 'EUR', from: '2027-02-01', to: '2027-02-10', project_ids: [project], hourly_rate: '45.50', tax_rate: 20 });
  await call('POST', `/invoices/${invoice.id}/issue`, undefined, '/invoices/{invoice_id}/issue');
  await call('POST', `/projects/${project}/merge`, { source_project_id: other }, '/projects/{project_id}/merge');
  assert.ok(!(await call('GET', '/projects')).data.some((item) => item.id === other));
  await full.close();
});

test('une clé API n’ouvre pas les routes réservées au site', async () => {
  for (const path of ['/api-keys', '/integrations', '/assistant/conversations', '/oauth/apps']) await assert.rejects(client.request('GET', path), { status: 403 }, path);
});

test('un export WakaTime importé deux fois ne compte qu’une fois', async () => {
  const fresh = createMockApi({ empty: true, now: () => NOW });
  const base = await fresh.listen(), token = await login(base);
  const start = NOW / 1000 - 3600;
  const days = [{ date: '2027-02-10', heartbeats: [0, 300, 600].map((shift) => ({ entity: '/w/a.ts', type: 'file', time: start + shift, category: 'writing tests', project: 'ancien', language: 'TypeScript' })) }];
  const send = () => { const form = new FormData(); form.set('file', new Blob([JSON.stringify({ user: {}, days })], { type: 'application/json' }), 'wakatime.json'); return fetch(`${base}/api/v1/imports/wakatime`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form }); };
  assert.equal((await send()).status, 202);
  assert.equal((await send()).status, 202);
  assert.equal(fresh.state.heartbeats.size, 3);
  assert.equal((await new TickwiseClient({ baseUrl: base, apiKey: () => 'tw_test_demo' }).today()).totals.human_seconds, 600);
  await fresh.close();
});

test('filtre par projet et par langage', async () => {
  const fresh = createMockApi({ empty: true, now: () => NOW });
  const mine = new TickwiseClient({ baseUrl: await fresh.listen(), apiKey: () => 'tw_test_demo' });
  await mine.sendHeartbeats([beat(60), beat(50), beat(30, { project: 'autre', branch: 'essai', language: 'PHP' }), beat(20, { project: 'autre', branch: 'essai', language: 'PHP' })]);
  const other = (await mine.request('GET', '/projects')).data.find((project) => project.name === 'autre');
  const day = { from: '2027-02-10', to: '2027-02-10' };
  assert.equal((await mine.request('GET', '/stats/summary', { query: { ...day, project_id: other.id } })).totals.human_seconds, 600);
  assert.deepEqual((await mine.request('GET', '/stats/breakdown', { query: { ...day, by: 'branch', project_id: other.id } })).items.map((item) => item.label), ['essai']);
  await mine.request('POST', '/goals', { body: { title: 'PHP', metric: 'human_time', direction: 'at_least', target: 1200, period: 'day', languages: ['PHP'] } });
  assert.equal((await mine.today()).goals[0].value, 600);
  await fresh.close();
});
