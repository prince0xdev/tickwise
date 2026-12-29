import { expect, it } from 'vitest';
import { readCodexUsage } from '../src/index.ts';
import exports from './fixtures/codex-0.180-metrics.json';

// Export réel de Codex 0.180 : deux appels de 1 000 tokens lus (dont 400 en cache) et 50 écrits, avec un faux modèle.

it('compte une seule fois les tokens de Codex', () => {
  const usage = exports.flatMap(readCodexUsage);
  expect(usage).toHaveLength(1);
  expect(usage[0]).toMatchObject({ model: 'gpt-5.5', tokens: { input: 1200, output: 100, cache_read: 800, cache_write: 0 } });
  expect(usage[0]!.agent_seconds).toBeGreaterThan(0);
  expect(Date.parse(usage[0]!.ended_at) - Date.parse(usage[0]!.started_at)).toBeCloseTo(usage[0]!.agent_seconds * 1000, -1);
});
it('ignore le reste', () => {
  for (const body of [null, {}, { resourceMetrics: [] }, { resourceMetrics: [{ scopeMetrics: [{ metrics: [{ name: 'claude_code.token.usage' }] }] }] }]) expect(readCodexUsage(body)).toEqual([]);
  const cumulative = JSON.parse(JSON.stringify(exports[0]).replaceAll('"aggregationTemporality":1', '"aggregationTemporality":2'));
  expect(readCodexUsage(cumulative)).toEqual([]);
});
