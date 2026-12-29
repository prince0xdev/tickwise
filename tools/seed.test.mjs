import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TickwiseClient } from '../packages/core/src/index.ts';
import { createMockApi } from './mock-api.mjs';
import { loadSeed, localTime } from './seed.mjs';

const NOW = Date.parse('2027-02-10T15:00:00Z');
const folder = mkdtempSync(join(tmpdir(), 'tickwise-'));
const write = (name, value) => writeFileSync(join(folder, name), JSON.stringify(value));
after(() => rmSync(folder, { recursive: true }));

write('projects.json', [{ name: 'essai', color: '#123456', repository: 'studio/essai' }]);
write('activity.json', [
  { minutes_ago: 60, minutes: 40, project: 'essai', file: 'src/a.ts', language: 'TypeScript', human_lines: 12, ai_lines: 5, unknown_lines: 3 },
  { days_ago: 1, start: '09:00', minutes: 30, project: 'essai', branch: 'feat/x', file: 'src/b.php', language: 'PHP' },
]);
write('ai-sessions.json', [
  { minutes_ago: 60, minutes: 30, tool: 'codex', model: 'Modèle A', project: 'essai', cost_usd: 0.5, tokens: { input: 100 } },
  { minutes_ago: 45, minutes: 30, tool: 'cursor', model: 'Modèle B', project: 'essai', cost_usd: 1.5, tokens: { input: 200 } },
]);
write('goals.json', [{ title: 'Essai', metric: 'human_time', direction: 'at_least', target: 1200, period: 'day', projects: ['essai'] }]);
write('team.json', { name: 'Test', shared_projects: ['essai'], members: [{ name: 'Ana', project: 'essai', human_minutes: 60, agent_minutes: 10 }], budget: { monthly_limit_usd: 10, spent_usd: 5 } });

test('convertit une heure locale, heure d’été comprise', () => {
  assert.equal(localTime('2027-07-01', '09:00', 'Europe/Paris'), Date.parse('2027-07-01T07:00:00Z') / 1000);
  assert.equal(localTime('2027-01-15', '09:00', 'Europe/Paris'), Date.parse('2027-01-15T08:00:00Z') / 1000);
});

test('les chiffres viennent des données de base', async () => {
  const api = createMockApi({ data: folder, now: () => NOW });
  const client = new TickwiseClient({ baseUrl: await api.listen(), apiKey: () => 'tw_test_demo' });
  const get = async (path) => (await fetch(`http://127.0.0.1:${api.server.address().port}${path}`, { headers: { 'X-Api-Key': 'tw_test_demo' } })).json();
  try {
    const today = await client.today();
    assert.equal(today.totals.human_seconds, 40 * 60);
    assert.equal(today.totals.agent_seconds, 60 * 60);
    assert.equal(today.totals.agent_wall_seconds, 45 * 60, 'deux agents en même temps ne comptent qu’une fois au calendrier');
    assert.equal(today.projects[0].agent_seconds, 60 * 60);
    assert.equal(today.goals[0].met, true);
    const span = 'from=2027-02-09&to=2027-02-10';
    const costs = await get(`/api/v1/ai/costs?${span}&by=tool`);
    assert.equal(costs.total_usd, 2);
    assert.deepEqual((await get(`/api/v1/ai/costs?${span}&by=day`)).items.map((item) => [item.key, item.cost_usd]), [['2027-02-09', 0], ['2027-02-10', 2]]);
    assert.deepEqual(costs.items.map((item) => item.label), ['Cursor', 'Codex']);
    const summary = await get(`/api/v1/ai/summary?${span}`);
    assert.deepEqual(summary.attribution, { human_lines: 12, ai_lines: 5, unknown_lines: 3 });
    assert.equal(summary.tokens.input, 300);
    const project = (await get('/api/v1/projects')).data[0];
    assert.equal(project.color, '#123456');
    assert.equal(project.totals.ai_cost_usd, 2);
    assert.equal(project.totals.agent_wall_seconds, 45 * 60);
    assert.deepEqual((await get(`/api/v1/projects/${project.id}/branches`)).data.map((branch) => branch.name), ['main', 'feat/x']);
    assert.equal((await get(`/api/v1/projects/${project.id}/files`)).data.length, 2);
    const team = (await get('/api/v1/teams')).data[0];
    const stats = await get(`/api/v1/teams/${team.id}/dashboards/x/stats?${span}`);
    assert.equal(stats.totals.human_seconds, (70 + 120) * 60);
    assert.equal(stats.timeline.points.reduce((sum, point) => sum + point.human_seconds, 0), stats.totals.human_seconds);
  } finally { await api.close(); }
});

test('la journée s’élargit pour montrer le travail de nuit', async () => {
  const api = createMockApi({ data: folder, now: () => Date.parse('2027-02-10T04:30:00Z') });
  const client = new TickwiseClient({ baseUrl: await api.listen(), apiKey: () => 'tw_test_demo' });
  try {
    const { hours, totals } = await client.today();
    assert.equal(hours[0].start, '2027-02-10T03:00:00.000Z');
    assert.equal(hours.reduce((sum, point) => sum + point.human_seconds, 0), totals.human_seconds);
  } finally { await api.close(); }
});

test('une ligne incomplète est expliquée', () => {
  const broken = mkdtempSync(join(tmpdir(), 'tickwise-'));
  try {
    writeFileSync(join(broken, 'activity.json'), '[{ "project": "x", "file": "a.ts", "minutes": 5 }]');
    assert.throws(() => loadSeed(broken, NOW), /activity\.json, ligne 1/);
  } finally { rmSync(broken, { recursive: true }); }
});

const shipped = fileURLToPath(new URL('../data', import.meta.url));
test('le dossier data/ se charge en entier', { skip: !existsSync(shipped) && 'présent seulement sur la branche demo' }, () => {
  const api = createMockApi({ data: shipped });
  assert.ok(api.state.heartbeats.size > 100);
  assert.ok(api.state.aiSessions.size > 5);
});
