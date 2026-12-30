import { expect, it } from 'vitest';
import { readCodexUsage } from '../src/index.ts';
import exports from './fixtures/codex-0.180-metrics.json';

// A real export from Codex 0.180: two calls of 1,000 tokens read (400 of them cached) and 50 written, with a fake model.

it('counts Codex’s tokens only once', () => {
  const usage = exports.flatMap(readCodexUsage);
  expect(usage).toHaveLength(1);
  expect(usage[0]).toMatchObject({ model: 'gpt-5.5', tokens: { input: 1200, output: 100, cache_read: 800, cache_write: 0 } });
  expect(usage[0]!.agent_seconds).toBeGreaterThan(0);
  expect(Date.parse(usage[0]!.ended_at) - Date.parse(usage[0]!.started_at)).toBeCloseTo(usage[0]!.agent_seconds * 1000, -1);
});
it('ignores the rest', () => {
  for (const body of [null, {}, { resourceMetrics: [] }, { resourceMetrics: [{ scopeMetrics: [{ metrics: [{ name: 'claude_code.token.usage' }] }] }] }]) expect(readCodexUsage(body)).toEqual([]);
  const cumulative = JSON.parse(JSON.stringify(exports[0]).replaceAll('"aggregationTemporality":1', '"aggregationTemporality":2'));
  expect(readCodexUsage(cumulative)).toEqual([]);
});
