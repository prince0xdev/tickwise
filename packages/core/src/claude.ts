import type { Tokens } from './types.ts';

/** What a Claude Code session used between two exports of its measurements. `model` is null if only small side tasks ran. */
export interface ClaudeUsage { session: string; model: string | null; started_at: string; ended_at: string; agent_seconds: number; lines_changed: number; cost_usd: number; tokens: Tokens }

interface Point { attributes?: { key: string; value?: { stringValue?: string } }[]; startTimeUnixNano?: string | number; timeUnixNano?: string | number; asInt?: string | number; asDouble?: number }
interface Metric { name?: string; sum?: { aggregationTemporality?: number | string; dataPoints?: Point[] } }
const DELTA: unknown[] = [1, 'AGGREGATION_TEMPORALITY_DELTA'];
const TOKENS: Record<string, keyof Tokens> = { input: 'input', output: 'output', cacheRead: 'cache_read', cacheCreation: 'cache_write' };

/**
 * Reads an OpenTelemetry export from Claude Code, checked with version 2.1.358.
 * - `input` doesn't contain the cached tokens.
 * - `active_time` of type `cli` is the agent at work. The type `user` is the person in the terminal: never agent time.
 * - Nothing gives the project: the extension says it, with `PUT /ai/sessions`.
 */
export function readClaudeUsage(body: unknown): ClaudeUsage[] {
  const found = new Map<string, { from: number; to: number; seconds: number; lines: number; cost: number; tokens: Tokens; models: Map<string, number> }>();
  const metrics = ((body as { resourceMetrics?: { scopeMetrics?: { metrics?: Metric[] }[] }[] } | null)?.resourceMetrics ?? []).flatMap((resource) => (resource.scopeMetrics ?? []).flatMap((scope) => scope.metrics ?? []));
  for (const { name = '', sum } of metrics) {
    if (!name.startsWith('claude_code.') || !DELTA.includes(sum?.aggregationTemporality)) continue;
    for (const point of sum!.dataPoints ?? []) {
      const read = (key: string) => point.attributes?.find((item) => item.key === key)?.value?.stringValue;
      const session = read('session.id'), to = Number(point.timeUnixNano) / 1e6;
      if (!session || !to) continue;
      const usage = found.get(session) ?? { from: to, to, seconds: 0, lines: 0, cost: 0, tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, models: new Map() };
      const value = Number(point.asInt ?? point.asDouble) || 0, type = read('type') ?? '', model = read('model');
      usage.from = Math.min(usage.from, Number(point.startTimeUnixNano) / 1e6 || to);
      usage.to = Math.max(usage.to, to);
      if (name === 'claude_code.active_time.total' && type === 'cli') usage.seconds += value;
      else if (name === 'claude_code.lines_of_code.count') usage.lines += value;
      else if (name === 'claude_code.cost.usage') usage.cost += value;
      else if (name === 'claude_code.token.usage' && TOKENS[type]) {
        usage.tokens[TOKENS[type]] += value;
        // Side tasks, such as naming the session, may use another model: they count, but don't name the session's model.
        if (type === 'output' && model && read('query_source') !== 'auxiliary') usage.models.set(model, (usage.models.get(model) ?? 0) + value);
      }
      found.set(session, usage);
    }
  }
  return [...found].map(([session, { from, to, seconds, lines, cost, tokens, models }]) => ({
    session, model: [...models].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    started_at: new Date(from).toISOString(), ended_at: new Date(to).toISOString(), agent_seconds: seconds, lines_changed: lines, cost_usd: cost, tokens,
  }));
}
