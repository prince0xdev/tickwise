import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { createMockApi } from './mock-api.mjs';
import { TickwiseClient } from '../packages/core/src/index.ts';

const NOW = Date.parse('2027-02-10T15:00:00Z');
let api, client;
before(async () => { api = createMockApi({ empty: true, now: () => NOW }); client = new TickwiseClient({ baseUrl: await api.listen(), apiKey: () => 'tw_test_demo' }); });
after(() => api.close());

const beat = (minutesAgo, extra = {}) => ({ id: randomUUID(), entity: 'src/a.ts', type: 'file', time: NOW / 1000 - minutesAgo * 60, project: 'essai', language: 'TypeScript', ...extra });

/** Checks a value against a schema of the contract. Returns the list of differences. */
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

test('every answer has the shape of the contract', async () => {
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
  await call('POST', `/teams/${team}/invitations`, { email: 'a@example.test', role: 'member' }, '/teams/{team_id}/invitations');
  await call('PUT', `/teams/${team}/ai/budget`, { monthly_limit_usd: 90, alert_thresholds: [80, 100] }, '/teams/{team_id}/ai/budget');
  await call('POST', '/webhooks', { url: 'https://example.test/a', events: ['goal.met'] });
  const request = '0193f0a2-0000-7000-8000-001900000001';
  await call('GET', `/oauth/requests/${request}`, undefined, '/oauth/requests/{request_id}');
  await call('POST', `/oauth/requests/${request}`, { approve: true }, '/oauth/requests/{request_id}');
  await call('POST', '/oauth/apps', { name: 'Appli', redirect_uris: ['https://example.test/retour'], confidential: true });
  const invoice = await call('POST', '/invoices', { client_name: 'Client', currency: 'EUR', from: '2027-02-01', to: '2027-02-10', project_ids: [project], hourly_rate: '45.50', tax_rate: 20 });
  await call('POST', `/invoices/${invoice.id}/issue`, undefined, '/invoices/{invoice_id}/issue');
  await call('POST', `/projects/${project}/merge`, { source_project_id: other }, '/projects/{project_id}/merge');
  assert.ok(!(await call('GET', '/projects')).data.some((item) => item.id === other));
  await full.close();
});

test('an API key doesn’t open the routes kept for the website', async () => {
  for (const path of ['/api-keys', '/integrations', '/assistant/conversations', '/oauth/apps']) await assert.rejects(client.request('GET', path), { status: 403 }, path);
});

/** An app, someone signed in, and the calls between them. */
async function oauth(run) {
  let time = NOW;
  const server = createMockApi({ empty: true, now: () => time, siteUrl: 'https://site.test' });
  const base = `${await server.listen()}/api/v1`, session = await login(base.replace('/api/v1', ''));
  const me = async (method, path, body) => { const response = await fetch(base + path, { method, headers: { Authorization: `Bearer ${session}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); return response.status === 200 || response.status === 201 ? response.json() : response.status; };
  const { app, client_secret } = await me('POST', '/oauth/apps', { name: 'Lamp', redirect_uris: ['https://lamp.test/back'], confidential: true });
  const code_verifier = 'v'.repeat(43), code_challenge = createHash('sha256').update(code_verifier).digest('base64url');
  const asked = { response_type: 'code', client_id: app.client_id, redirect_uri: 'https://lamp.test/back', scope: 'stats:read', state: 'abc', code_challenge, code_challenge_method: 'S256' };
  const authorize = (extra) => fetch(`${base}/oauth/authorize?${new URLSearchParams({ ...asked, ...extra })}`, { redirect: 'manual' });
  const ask = async () => new URL((await authorize()).headers.get('location')).searchParams.get('request');
  const post = (path, form) => fetch(base + path, { method: 'POST', body: new URLSearchParams({ client_id: app.client_id, client_secret, ...form }) });
  const exchange = (code, extra) => post('/oauth/token', { grant_type: 'authorization_code', code, code_verifier, redirect_uri: asked.redirect_uri, ...extra });
  const accept = async () => new URL((await me('POST', `/oauth/requests/${await ask()}`, { approve: true })).redirect_url).searchParams.get('code');
  const today = async (token) => (await fetch(`${base}/stats/today`, { headers: { Authorization: `Bearer ${token}` } })).status;
  try { await run({ me, app, authorize, ask, accept, exchange, post, today, wait: (seconds) => { time += seconds * 1000; } }); } finally { await server.close(); }
}

test('an app gets an access after a yes, until it is removed', () => oauth(async ({ me, accept, exchange, post, today }) => {
  const code = await accept();
  const tokens = await (await exchange(code)).json();
  assert.equal(tokens.scope, 'stats:read');
  assert.equal(await today(tokens.access_token), 200);
  assert.equal((await exchange(code)).status, 422, 'a code works once');
  const next = await (await post('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token })).json();
  assert.deepEqual([await today(tokens.access_token), await today(next.access_token)], [401, 200]);
  const [grant] = (await me('GET', '/oauth/grants')).data;
  assert.equal(grant.app_name, 'Lamp');
  await me('DELETE', `/oauth/grants/${grant.id}`);
  assert.equal(await today(next.access_token), 401);
  assert.equal((await post('/oauth/token', { grant_type: 'refresh_token', refresh_token: next.refresh_token })).status, 422);
}));

test('an app gets nothing without its proof, its secret or in time', () => oauth(async ({ accept, exchange, wait }) => {
  assert.equal((await exchange(await accept(), { code_verifier: 'w'.repeat(43) })).status, 422);
  assert.equal((await exchange(await accept(), { client_secret: 'wrong' })).status, 422);
  const late = await accept();
  wait(61);
  assert.equal((await exchange(late)).status, 422);
}));

test('a refused or old request gives no access', () => oauth(async ({ me, ask, wait }) => {
  const id = await ask();
  assert.equal(await me('POST', `/oauth/requests/${id}`, {}), 422);
  assert.equal((await me('POST', `/oauth/requests/${id}`, { approve: false })).redirect_url, 'https://lamp.test/back?error=access_denied&state=abc');
  assert.equal(await me('POST', `/oauth/requests/${id}`, { approve: true }), 404, 'a request is answered once');
  const old = await ask();
  wait(601);
  assert.equal(await me('GET', `/oauth/requests/${old}`), 404);
  assert.deepEqual((await me('GET', '/oauth/grants')).data, []);
}));

test('never redirects to an address the app didn’t register', () => oauth(async ({ me, app, authorize, accept, exchange, today }) => {
  for (const extra of [{ redirect_uri: 'https://evil.test/' }, { redirect_uri: 'https://lamp.test/back/more' }, { client_id: 'unknown' }]) assert.equal((await authorize(extra)).status, 422);
  for (const [extra, error] of [[{ scope: 'everything' }, 'invalid_scope'], [{ code_challenge_method: 'plain' }, 'invalid_request'], [{ response_type: 'token' }, 'unsupported_response_type']]) assert.equal((await authorize(extra)).headers.get('location'), `https://lamp.test/back?error=${error}&state=abc`);
  const { access_token } = await (await exchange(await accept())).json();
  await me('DELETE', `/oauth/apps/${app.id}`);
  assert.equal(await today(access_token), 401, 'deleting the app stops its access');
}));

test('GitHub sign-in works once, with its own state', async () => {
  const start = async () => new URL((await fetch(`http://127.0.0.1:${api.server.address().port}/api/v1/auth/github/redirect`, { redirect: 'manual' })).headers.get('location'));
  const finish = (query) => fetch(`http://127.0.0.1:${api.server.address().port}/api/v1/auth/github/callback?${query}`);
  const back = await start();
  assert.equal(back.pathname, '/api/session/github/callback');
  assert.match((await (await finish(back.searchParams)).json()).access_token, /^twsess_/);
  assert.equal((await finish(back.searchParams)).status, 422);
  const other = await start();
  other.searchParams.set('state', 'x');
  assert.equal((await finish(other.searchParams)).status, 422);
});

test('a WakaTime export imported twice counts only once', async () => {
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

test('filters by project and by language', async () => {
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

test('a tool made for WakaTime sends its time and reads its totals', async () => {
  const fresh = createMockApi({ empty: true, now: () => NOW });
  const base = await fresh.listen(), token = await login(base), json = { 'Content-Type': 'application/json' };
  const make = async (body) => (await fetch(`${base}/api/v1/api-keys`, { method: 'POST', headers: { ...json, Authorization: `Bearer ${token}` }, body: JSON.stringify({ name: 'Vim', scopes: ['heartbeats:write', 'stats:read'], ...body }) })).json();
  const { secret, wakatime_url } = await make({ format: 'wakatime' });
  assert.match(secret, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(wakatime_url, `${base}/api/wakatime/v1`);
  assert.equal((await make({})).wakatime_url, null);

  const headers = { ...json, Authorization: `Basic ${Buffer.from(secret).toString('base64')}`, 'X-Machine-Name': 'laptop' };
  const get = async (path) => { const answer = await fetch(`${wakatime_url}/users/current/${path}`, { headers }); return [answer.status, await answer.json()]; };
  const send = (list) => fetch(`${wakatime_url}/users/current/heartbeats.bulk`, { method: 'POST', headers, body: JSON.stringify(list) });
  const sent = [0, 300, 600].map((shift) => ({ entity: 'src/a.ts', type: 'file', time: NOW / 1000 - 3600 + shift, category: 'coding', project: 'shop', language: 'TypeScript', dependencies: ['x'] }));
  const answer = await send([...sent, { entity: 'no time' }]);
  assert.equal(answer.status, 202);
  assert.deepEqual((await answer.json()).responses.map(([, status]) => status), [201, 201, 201, 400]);
  await send(sent);
  assert.equal(fresh.state.heartbeats.size, 3);
  assert.ok([...fresh.state.heartbeats.values()].every((beat) => beat.machine === 'laptop' && !('dependencies' in beat)));

  for (const path of ['statusbar/today', 'status_bar/today']) assert.equal((await get(path))[1].data.grand_total.text, '10 mins');
  const [, { data: days }] = await get('summaries?start=2027-02-09&end=2027-02-10');
  assert.deepEqual(days.map((day) => day.grand_total.total_seconds), [0, 600]);
  assert.deepEqual(days[1].projects.map(({ name, text, percent }) => [name, text, percent]), [['shop', '10 mins', 100]]);
  assert.equal((await get('stats/last_7_days'))[1].data.human_readable_total, '10 mins');
  assert.equal((await get('all_time_since_today'))[1].data.total_seconds, 600);
  assert.deepEqual((await get('projects'))[1].data.map((project) => project.name), ['shop']);
  assert.deepEqual([(await get('stats/last_century'))[0], (await get('summaries?start=x'))[0]], [404, 422]);
  headers.Authorization = 'Basic bm8=';
  assert.deepEqual([(await get('projects'))[0], (await send(sent)).status], [401, 401]);
  await fresh.close();
});
