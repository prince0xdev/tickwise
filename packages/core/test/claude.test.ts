import { expect, it } from 'vitest';
import { readClaudeUsage, readCodexUsage, readCopilotTotals } from '../src/index.ts';
import exported from './fixtures/claude-code-2.1.358-metrics.json';
import codex from './fixtures/codex-0.180-metrics.json';
import copilot from './fixtures/copilot-1.0.129-metrics.json';

// Three real exports of one Claude Code 2.1.358 session, with a fake model: each call reads 600 tokens and 400 cached ones, and writes 50.
const [opened, worked, after] = exported.map((body) => readClaudeUsage(body));

it('reads the tokens, cost, lines and time of a session', () => {
  expect(worked).toHaveLength(1);
  expect(worked![0]).toMatchObject({ session: 'c7bbd8dd-d53a-4bef-88cd-70a3d51b30c1', model: 'claude-sonnet-5-6', lines_changed: 4, tokens: { input: 3000, output: 250, cache_read: 2000, cache_write: 150 } });
  expect(worked![0]!.cost_usd).toBeCloseTo(0.009075, 6);
});
it('never counts the person’s time as the agent’s', () => {
  // The first export only holds the person typing. The second holds 2.4 s of the person and 6.2 s of the agent.
  expect(opened![0]).toMatchObject({ agent_seconds: 0, model: null });
  expect(worked![0]!.agent_seconds).toBeCloseTo(6.173, 3);
});
it('counts side tasks without letting them name the model', () => {
  expect(after![0]).toMatchObject({ model: null, agent_seconds: 0, tokens: { output: 100 } });
});
it('ignores the other agents, totals since the start and broken exports', () => {
  const totals = JSON.parse(JSON.stringify(exported).replaceAll('"aggregationTemporality":1', '"aggregationTemporality":2')) as unknown[];
  for (const body of [null, {}, { resourceMetrics: [] }, copilot, ...codex, ...totals]) expect(readClaudeUsage(body)).toEqual([]);
  for (const body of exported) { expect(readCodexUsage(body)).toEqual([]); expect(readCopilotTotals(body)).toEqual([]); }
});
