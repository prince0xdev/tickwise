import { expect, it } from 'vitest';
import { copilotSince, readCodexUsage, readCopilotTotals } from '../src/index.ts';
import exported from './fixtures/copilot-1.0.129-metrics.json';
import codex from './fixtures/codex-0.180-metrics.json';

// A real export from Copilot CLI 1.0.129: two calls of 1,000 tokens read (400 of them cached) and 50 written, one line added, with a fake model.
const [totals] = readCopilotTotals(exported);

it('reads Copilot’s tokens, time and lines', () => {
  const [usage, ...others] = copilotSince(totals!);
  expect(others).toEqual([]);
  expect(usage).toMatchObject({ model: 'gpt-4o', lines_changed: 1, tokens: { input: 1200, output: 100, cache_read: 800, cache_write: 0 } });
  expect(usage!.agent_seconds).toBeCloseTo(8.09, 1);
  expect(Date.parse(usage!.ended_at) - Date.parse(usage!.started_at)).toBeCloseTo(usage!.agent_seconds * 1000, -1);
});
it('counts only what is new since the last export of the same process', () => {
  expect(copilotSince(totals!, totals)).toEqual([]);
  const later = { ...totals!, at: totals!.at + 60_000, seconds: totals!.seconds + 30, models: { 'gpt-4o': { input: 2500, output: 130, cached: 1000 }, small: { input: 100, output: 5, cached: 0 } } };
  const usage = copilotSince(later, totals);
  expect(usage.map((item) => [item.model, item.agent_seconds, item.tokens.input, item.tokens.output])).toEqual([['gpt-4o', 30, 300, 30], ['small', 0, 100, 5]]);
});
it('counts the time that arrives after the tokens', () => {
  expect(copilotSince({ ...totals!, seconds: totals!.seconds + 12 }, totals).map((item) => [item.model, Math.round(item.agent_seconds), item.tokens.output])).toEqual([['gpt-4o', 12, 0]]);
});
it('ignores the other agents, and they ignore Copilot', () => {
  for (const body of [null, {}, { resourceMetrics: [] }, ...codex]) expect(readCopilotTotals(body)).toEqual([]);
  expect(readCodexUsage(exported)).toEqual([]);
});
