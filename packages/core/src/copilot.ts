import type { Tokens } from './types.ts';

interface ModelTotals { input: number; output: number; cached: number }
/** The totals of one Copilot process since it started. The server keeps the last ones, to know what is new. */
export interface CopilotTotals { process: string; at: number; seconds: number; lines: number; models: Record<string, ModelTotals> }
/** What Copilot used with a model since the previous export. */
export interface CopilotUsage { model: string | null; started_at: string; ended_at: string; agent_seconds: number; lines_changed: number; tokens: Tokens }

interface Value { stringValue?: string; boolValue?: boolean }
interface Point { attributes?: { key: string; value?: Value }[]; timeUnixNano?: string | number; sum?: number; asInt?: string | number; asDouble?: number }
interface Points { aggregationTemporality?: number | string; dataPoints?: Point[] }
interface Resource { resource?: { attributes?: { key: string; value?: Value }[] }; scopeMetrics?: { metrics?: { name?: string; sum?: Points; histogram?: Points }[] }[] }
const CUMULATIVE: unknown[] = [2, 'AGGREGATION_TEMPORALITY_CUMULATIVE'];
const TOKENS: Record<string, keyof ModelTotals> = {
  'gen_ai.client.inference.usage.input_tokens': 'input', 'gen_ai.client.inference.usage.output_tokens': 'output', 'gen_ai.client.inference.usage.cache_read.input_tokens': 'cached',
};
const LINES = ['github.copilot.code.lines_added', 'github.copilot.code.lines_removed'];

/** Reads an OpenTelemetry export from Copilot CLI, checked with version 1.0.129. Nothing in it gives the project or the cost. */
export function readCopilotTotals(body: unknown): CopilotTotals[] {
  return ((body as { resourceMetrics?: Resource[] } | null)?.resourceMetrics ?? []).flatMap(({ resource, scopeMetrics }) => {
    const about = (key: string) => resource?.attributes?.find((item) => item.key === key)?.value?.stringValue;
    const process = about('service.instance.id');
    if (about('service.name') !== 'github-copilot' || !process) return [];
    const totals: CopilotTotals = { process, at: 0, seconds: 0, lines: 0, models: {} };
    for (const { name = '', sum, histogram } of (scopeMetrics ?? []).flatMap((scope) => scope.metrics ?? [])) {
      const field = TOKENS[name], points = sum ?? histogram;
      if ((!field && !LINES.includes(name) && name !== 'gen_ai.invoke_agent.duration') || !CUMULATIVE.includes(points?.aggregationTemporality)) continue;
      for (const point of points!.dataPoints ?? []) {
        const read = (key: string) => point.attributes?.find((item) => item.key === key)?.value;
        const value = Number(point.asInt ?? point.asDouble ?? point.sum) || 0;
        if (field) {
          const model = read('gen_ai.response.model')?.stringValue ?? read('gen_ai.request.model')?.stringValue ?? '';
          (totals.models[model] ??= { input: 0, output: 0, cached: 0 })[field] += value;
        } else if (LINES.includes(name)) totals.lines += value;
        // A sub-agent works inside the duration of the agent that called it.
        else if (read('gen_ai.agent.invocation.root')?.boolValue) totals.seconds += value;
        else continue;
        totals.at = Math.max(totals.at, Number(point.timeUnixNano) / 1e6 || 0);
      }
    }
    return totals.at ? [totals] : [];
  });
}

/**
 * What is new since the previous export of the same process: Copilot repeats its totals each time.
 * Copilot gives no duration per model. The time and the lines go to the model that wrote the most, so they count only once.
 */
export function copilotSince(now: CopilotTotals, before?: CopilotTotals): CopilotUsage[] {
  const since = (value: number, old = 0) => Math.max(0, value - old);
  const models = Object.entries(now.models).map(([model, total]) => {
    const old = before?.models[model];
    return { model, input: since(total.input, old?.input), output: since(total.output, old?.output), cached: since(total.cached, old?.cached), all: total.output };
  }).sort((a, b) => b.output - a.output || b.all - a.all);
  const seconds = since(now.seconds, before?.seconds), lines = since(now.lines, before?.lines);
  return models.map(({ model, input, output, cached }, index) => {
    const agent_seconds = index ? 0 : seconds;
    return {
      model: model || null, started_at: new Date(now.at - agent_seconds * 1000).toISOString(), ended_at: new Date(now.at).toISOString(), agent_seconds, lines_changed: index ? 0 : lines,
      tokens: { input: Math.max(0, input - cached), output, cache_read: cached, cache_write: 0 },
    };
  }).filter((usage) => usage.agent_seconds || usage.lines_changed || Object.values(usage.tokens).some(Boolean));
}
