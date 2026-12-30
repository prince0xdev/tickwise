import type { Tokens } from './types.ts';

/** What Codex used with a model, between two exports of its measurements. */
export interface CodexUsage { model: string | null; started_at: string; ended_at: string; agent_seconds: number; tokens: Tokens }

interface Point { attributes?: { key: string; value?: { stringValue?: string } }[]; timeUnixNano?: string | number; sum?: number }
interface Metric { name?: string; histogram?: { aggregationTemporality?: number | string; dataPoints?: Point[] } }
const DELTA: unknown[] = [1, 'AGGREGATION_TEMPORALITY_DELTA'];

/**
 * Reads an OpenTelemetry export from Codex, checked with Codex 0.180.
 * - Codex also sends every measurement as "v2": reading it too would count everything twice.
 * - `input` already contains `cached_input`, and `output` contains `reasoning_output`.
 * - Nothing gives the project or the session. The duration comes from the turns, not from the gap between two exports.
 */
export function readCodexUsage(body: unknown): CodexUsage[] {
  const found = new Map<string, { at: number; milliseconds: number; counts: Record<string, number> }>();
  const metrics = ((body as { resourceMetrics?: { scopeMetrics?: { metrics?: Metric[] }[] }[] } | null)?.resourceMetrics ?? []).flatMap((resource) => (resource.scopeMetrics ?? []).flatMap((scope) => scope.metrics ?? []));
  for (const { name, histogram } of metrics) {
    if ((name !== 'codex.turn.token_usage' && name !== 'codex.turn.e2e_duration_ms') || !DELTA.includes(histogram?.aggregationTemporality)) continue;
    for (const point of histogram!.dataPoints ?? []) {
      const read = (key: string) => point.attributes?.find((item) => item.key === key)?.value?.stringValue;
      const model = read('model') ?? '';
      const usage = found.get(model) ?? { at: 0, milliseconds: 0, counts: {} };
      const sum = Number(point.sum) || 0;
      usage.at = Math.max(usage.at, Number(point.timeUnixNano) / 1e6 || 0);
      if (name === 'codex.turn.e2e_duration_ms') usage.milliseconds += sum;
      else { const type = read('token_type') ?? ''; usage.counts[type] = (usage.counts[type] ?? 0) + sum; }
      found.set(model, usage);
    }
  }
  return [...found].filter(([, { at }]) => at > 0).map(([model, { at, milliseconds, counts }]) => {
    const cached = counts.cached_input ?? 0;
    return {
      model: model || null, started_at: new Date(at - milliseconds).toISOString(), ended_at: new Date(at).toISOString(), agent_seconds: milliseconds / 1000,
      tokens: { input: Math.max(0, (counts.input ?? 0) - cached), output: counts.output ?? 0, cache_read: cached, cache_write: counts.cache_write_input ?? 0 },
    };
  });
}
