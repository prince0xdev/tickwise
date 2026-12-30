import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { translate } from '../packages/core/src/index.ts';
import { createMockApi } from './mock-api.mjs';
import { TickwiseClient } from '../packages/core/src/index.ts';

const NOW = Date.parse('2027-02-10T15:00:00Z');
let api, url, client;
before(async () => { api = createMockApi({ empty: true, now: () => NOW }); url = await api.listen(); client = new TickwiseClient({ baseUrl: url, apiKey: () => 'tw_test_demo' }); });
after(() => api.close());

const beat = (minutesAgo, extra = {}) => ({ id: randomUUID(), entity: 'src/a.ts', type: 'file', time: NOW / 1000 - minutesAgo * 60, project: 'essai', language: 'TypeScript', ...extra });

test('the simulated routes exist in the contract', () => {
  const contract = readFileSync(new URL('../packages/contract/openapi.yaml', import.meta.url), 'utf8');
  const source = readFileSync(new URL('./mock-api.mjs', import.meta.url), 'utf8');
  const paths = [...api.account.routes.map(([, path]) => `/api/v1${path}`), ...[...source.matchAll(/\['(?:GET|POST|PUT|PATCH|DELETE)', '([^']+)'/g)].map((match) => match[1])];
  assert.ok(paths.length > 100);
  const known = new Set([...contract.matchAll(/^ {2}(\/[^:]+):/gm)].map((match) => match[1].replace(/\{[^}]+\}/g, ':x')));
  for (const path of paths) assert.ok(known.has(path.replace(/:\w+/g, ':x')), path);
});

test('refuses a request without a key', async () => {
  await assert.rejects(new TickwiseClient({ baseUrl: url }).today(), { status: 401 });
});

test('counts the heartbeats received and ignores duplicates', async () => {
  const beats = [beat(30), beat(20), beat(10)];
  assert.equal((await client.sendHeartbeats(beats)).accepted, 3);
  assert.equal((await client.sendHeartbeats(beats)).duplicates, 3);
  const today = await client.today();
  assert.equal(today.totals.human_seconds, 20 * 60);
  assert.equal(today.current_project.name, 'essai');
  assert.equal(today.languages[0].label, 'TypeScript');
});

test('rejects an unknown field, which could contain code', async () => {
  const result = await client.sendHeartbeats([beat(5, { content: 'secret' })]);
  assert.equal(result.rejected, 1);
});

test('connects a device after approval on the website', async () => {
  const device = await client.startDevice('VS Code', 'poste');
  await assert.rejects(client.pollDevice(device.device_code), { status: 428 });
  const login = await (await fetch(`${url}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@tickwise.test', password: 'tickwise' }) })).json();
  const approved = await fetch(`${url}/api/v1/auth/device/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.access_token}` }, body: JSON.stringify({ user_code: device.user_code, approve: true }) });
  assert.equal(approved.status, 204);
  assert.match((await client.pollDevice(device.device_code)).api_key, /^tw_/);
});

test('respects week_start (monday and sunday) for goals and the current project', async () => {
  // 2027-02-10 is a Wednesday: Monday = 2027-02-08, Sunday = 2027-02-07.
  const localApi = createMockApi({ empty: true, now: () => NOW });
  const localUrl = await localApi.listen();
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer tw_test_demo' };
  const sundayTime = Date.parse('2027-02-07T10:00:00Z') / 1000;
  try {
    await fetch(`${localUrl}/api/v1/heartbeats/batch`, {
      method: 'POST', headers,
      body: JSON.stringify({ heartbeats: [
        { id: randomUUID(), entity: 'src/a.ts', type: 'file', time: sundayTime, project: 'essai', language: 'TypeScript' },
        { id: randomUUID(), entity: 'src/a.ts', type: 'file', time: sundayTime + 600, project: 'essai', language: 'TypeScript' },
        { id: randomUUID(), entity: 'src/a.ts', type: 'file', time: NOW / 1000 - 600, project: 'essai', language: 'TypeScript' },
      ] }),
    });
    const goal = await (await fetch(`${localUrl}/api/v1/goals`, {
      method: 'POST', headers,
      body: JSON.stringify({ title: 'Hebdo', metric: 'human_time', direction: 'at_least', target: 3600, period: 'week' }),
    })).json();

    const mondayToday = await (await fetch(`${localUrl}/api/v1/stats/today`, { headers })).json();
    const mondayProg = (await (await fetch(`${localUrl}/api/v1/goals/${goal.id}/progress`, { headers })).json()).data[0];
    assert.equal(mondayProg.period_start, '2027-02-08');
    assert.equal(mondayProg.value, 0);
    assert.equal(mondayToday.current_project.week_seconds, 0);

    await fetch(`${localUrl}/api/v1/me/settings`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ week_start: 'sunday' }),
    });
    const sundayToday = await (await fetch(`${localUrl}/api/v1/stats/today`, { headers })).json();
    const sundayProg = (await (await fetch(`${localUrl}/api/v1/goals/${goal.id}/progress`, { headers })).json()).data[0];
    assert.equal(sundayProg.period_start, '2027-02-07');
    assert.equal(sundayProg.value, 600);
    assert.equal(sundayToday.current_project.week_seconds, 600);
  } finally {
    await localApi.close();
  }
});

test('filters the progress of human_time goals by languages and project_ids', async () => {
  const localApi = createMockApi({ empty: true, now: () => NOW });
  const localUrl = await localApi.listen();
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer tw_test_demo' };
  const base = NOW / 1000 - 7200;
  try {
    await fetch(`${localUrl}/api/v1/heartbeats/batch`, {
      method: 'POST', headers,
      body: JSON.stringify({ heartbeats: [
        { id: randomUUID(), entity: 'a.php', type: 'file', time: base, project: 'alpha', language: 'PHP' },
        { id: randomUUID(), entity: 'a.php', type: 'file', time: base + 600, project: 'alpha', language: 'PHP' },
        { id: randomUUID(), entity: 'b.ts', type: 'file', time: base + 2400, project: 'alpha', language: 'TypeScript' },
        { id: randomUUID(), entity: 'b.ts', type: 'file', time: base + 3000, project: 'alpha', language: 'TypeScript' },
        { id: randomUUID(), entity: 'c.php', type: 'file', time: base + 4800, project: 'beta', language: 'PHP' },
        { id: randomUUID(), entity: 'c.php', type: 'file', time: base + 5400, project: 'beta', language: 'PHP' },
      ] }),
    });
    const projects = (await (await fetch(`${localUrl}/api/v1/projects`, { headers })).json()).data;
    const alphaId = projects.find((project) => project.name === 'alpha').id;

    const phpGoal = await (await fetch(`${localUrl}/api/v1/goals`, {
      method: 'POST', headers,
      body: JSON.stringify({ title: 'PHP', metric: 'human_time', direction: 'at_least', target: 3600, period: 'day', languages: ['PHP'] }),
    })).json();
    const alphaPhpGoal = await (await fetch(`${localUrl}/api/v1/goals`, {
      method: 'POST', headers,
      body: JSON.stringify({ title: 'Alpha PHP', metric: 'human_time', direction: 'at_least', target: 3600, period: 'day', project_ids: [alphaId], languages: ['PHP'] }),
    })).json();

    const phpProg = (await (await fetch(`${localUrl}/api/v1/goals/${phpGoal.id}/progress`, { headers })).json()).data[0];
    const alphaPhpProg = (await (await fetch(`${localUrl}/api/v1/goals/${alphaPhpGoal.id}/progress`, { headers })).json()).data[0];
    assert.equal(phpProg.value, 1200);
    assert.equal(alphaPhpProg.value, 600);
  } finally {
    await localApi.close();
  }
});

test('the server answers in the request’s language', async () => {
  const localApi = createMockApi({ empty: true, now: () => NOW });
  try {
    const base = await localApi.listen();
    const detail = async (language) => (await (await fetch(`${base}/api/v1/me`, { headers: { 'Accept-Language': language } })).json()).detail;
    assert.deepEqual(await Promise.all(['fr-FR,fr;q=0.9', 'en-GB', '*'].map(detail)), ['Clé ou session absente.', 'Missing key or session.', 'Missing key or session.']);
  } finally { await localApi.close(); }
});

test('every error message of the server exists in French', () => {
  const source = readFileSync(new URL('./mock-api.mjs', import.meta.url), 'utf8');
  const messages = [...source.matchAll(/(?:invalid\(|HttpError\([^;\n]*?, )'([^'\n]* [^'\n]*)'/g)].map((match) => match[1]);
  assert.ok(messages.length > 20);
  assert.deepEqual(messages.filter((message) => translate('fr', message) === message), []);
});

test('sample goals follow the language, not the person’s own goals', async () => {
  const localApi = createMockApi({ now: () => NOW });
  try {
    const base = await localApi.listen();
    const call = async (language, options = {}) => (await fetch(`${base}/api/v1/goals`, { ...options, headers: { 'Accept-Language': language, 'X-API-Key': 'tw_test_demo', 'Content-Type': 'application/json' } })).json();
    const own = { title: 'Coder {0} le jour', metric: 'human_time', direction: 'at_least', target: 3600, period: 'day' };
    await call('en', { method: 'POST', body: JSON.stringify(own) });
    const titles = async (language) => (await call(language)).data.map((goal) => goal.title);
    const [french, english] = [await titles('fr'), await titles('en')];
    assert.equal(french[0], 'Coder 4 h par jour');
    assert.equal(english[0], 'Code 4 h a day');
    assert.deepEqual([french.at(-1), english.at(-1)], [own.title, own.title]);
  } finally { await localApi.close(); }
});

test('counts Copilot’s totals once, even when an export is repeated', async () => {
  const body = JSON.parse(readFileSync(new URL('../packages/core/test/fixtures/copilot-1.0.129-metrics.json', import.meta.url), 'utf8'));
  const text = JSON.stringify(body).replaceAll(/"timeUnixNano":"\d+"/g, `"timeUnixNano":"${Date.now()}000000"`);
  const local = createMockApi({ empty: true });
  const base = await local.listen();
  try {
    for (let turn = 0; turn < 3; turn++) assert.equal((await fetch(`${base}/api/v1/otlp/v1/metrics`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': 'tw_test_demo' }, body: text })).status, 200);
    const { data } = await (await fetch(`${base}/api/v1/ai/sessions`, { headers: { 'X-API-Key': 'tw_test_demo' } })).json();
    assert.deepEqual(data.map((session) => [session.tool, session.model, session.tokens.output, session.lines_changed]), [['copilot', 'gpt-4o', 100, 1]]);
  } finally { await local.close(); }
});

test('adds up the exports of a Claude Code session, then takes its project', async () => {
  const exported = readFileSync(new URL('../packages/core/test/fixtures/claude-code-2.1.358-metrics.json', import.meta.url), 'utf8');
  const shift = BigInt(Date.now() - 1798648822788 - 1000) * 1_000_000n;
  const bodies = JSON.parse(exported.replaceAll(/"((?:startT|t)imeUnixNano)":"(\d+)"/g, (_, name, time) => `"${name}":"${BigInt(time) + shift}"`));
  const local = createMockApi({ empty: true });
  const base = await local.listen();
  const call = async (method, path, body) => (await fetch(`${base}/api/v1${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-API-Key': 'tw_test_demo' }, body: body && JSON.stringify(body) })).json();
  try {
    for (const body of bodies) await call('POST', '/otlp/v1/metrics', body);
    const [session, ...others] = (await call('GET', '/ai/sessions')).data;
    assert.equal(others.length, 0);
    assert.deepEqual([session.tool, session.model, session.project, session.status, session.lines_changed, session.agent_seconds], ['claude_code', 'claude-sonnet-5-6', null, 'active', 4, 6]);
    assert.deepEqual(session.tokens, { input: 4200, output: 350, cache_read: 2800, cache_write: 210 });
    // The session was open for 24 seconds, but the agent only worked for 6.
    assert.equal(Math.round((await call('GET', '/stats/today')).totals.agent_seconds), 6);
    const named = await call('PUT', '/ai/sessions', { external_id: session.external_id, tool: 'claude_code', started_at: new Date().toISOString(), project: 'tickwise' });
    assert.deepEqual(named, { ...session, project: 'tickwise' });
  } finally { await local.close(); }
});

test('shows Codex’s work received through OpenTelemetry', async () => {
  const [body] = JSON.parse(readFileSync(new URL('../packages/core/test/fixtures/codex-0.180-metrics.json', import.meta.url), 'utf8'));
  const at = Date.now(), text = JSON.stringify(body).replaceAll(/"timeUnixNano":"\d+"/g, `"timeUnixNano":"${at}000000"`);
  const local = createMockApi({ empty: true });
  const base = await local.listen();
  const response = await fetch(`${base}/api/v1/otlp/v1/metrics`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': 'tw_test_demo' }, body: text });
  assert.equal(response.status, 200);
  const { data } = await (await fetch(`${base}/api/v1/ai/sessions`, { headers: { 'X-API-Key': 'tw_test_demo' } })).json();
  assert.deepEqual(data.map((session) => [session.tool, session.model, session.project, session.tokens.output]), [['codex', 'gpt-5.5', null, 100]]);
  await local.close();
});
