import { locale, t } from './locale.ts';
import type {
  AiCosts, AiSession, AiSessionUpsert, AiSummary, Breakdown, Dimension, DeviceCode, ApiKey, Goal, GoalProgress, Heartbeat, HeartbeatBatchResult,
  Interval, Page, Problem, Summary, Timeline, Today,
} from './types.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds: number | null;

  constructor(status: number, code: string, message: string, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ClientOptions {
  /** Root of the instance, for example https://tickwise.example.com. */
  baseUrl: string;
  apiKey?: () => Promise<string | undefined> | string | undefined;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface Period { from: string; to: string }
type Query = Record<string, string | number | boolean | undefined>;
export interface RequestOptions { query?: Query; body?: unknown; form?: FormData }

/** Tickwise API client, usable in Node, VS Code and the browser. */
export class TickwiseClient {
  readonly #options: ClientOptions;

  constructor(options: ClientOptions) {
    this.#options = options;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const { baseUrl, apiKey, timeoutMs = 10_000 } = this.#options;
    const url = new URL(`${baseUrl.replace(/\/+$/, '')}/api/v1${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) if (value !== undefined) url.searchParams.set(key, String(value));

    const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': locale() };
    const key = await apiKey?.();
    if (key) headers['X-API-Key'] = key;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await (this.#options.fetch ?? fetch)(url, {
      method,
      headers,
      // The browser writes the header of a form itself. A large file gets more time.
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: AbortSignal.timeout(options.form ? 180_000 : timeoutMs),
    });
    if (!response.ok) throw await toApiError(response);
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  today() { return this.request<Today>('GET', '/stats/today'); }
  summary(period: Period) { return this.request<Summary>('GET', '/stats/summary', { query: { ...period, compare: true } }); }
  timeline(period: Period, interval: Interval) { return this.request<Timeline>('GET', '/stats/timeline', { query: { ...period, interval } }); }
  breakdown(period: Period, by: Dimension) { return this.request<Breakdown>('GET', '/stats/breakdown', { query: { ...period, by } }); }
  goals() { return this.request<Page<Goal>>('GET', '/goals', { query: { active: true } }); }
  goalProgress(id: string, period: Period) { return this.request<Page<GoalProgress>>('GET', `/goals/${encodeURIComponent(id)}/progress`, { query: { ...period } }); }
  aiSummary(period: Period) { return this.request<AiSummary>('GET', '/ai/summary', { query: { ...period } }); }
  aiCosts(period: Period, by: AiCosts['by']) { return this.request<AiCosts>('GET', '/ai/costs', { query: { ...period, by } }); }
  aiSessions(period: Period) { return this.request<Page<AiSession>>('GET', '/ai/sessions', { query: { ...period } }); }
  saveAiSession(session: AiSessionUpsert) { return this.request<AiSession>('PUT', '/ai/sessions', { body: session }); }
  sendHeartbeats(heartbeats: Heartbeat[]) { return this.request<HeartbeatBatchResult>('POST', '/heartbeats/batch', { body: { heartbeats } }); }
  startDevice(clientName: string, machineName: string) {
    return this.request<DeviceCode>('POST', '/auth/device', { body: { client_name: clientName, machine_name: machineName } });
  }
  pollDevice(deviceCode: string) {
    return this.request<{ api_key: string; key: ApiKey }>('POST', '/auth/device/token', { body: { device_code: deviceCode } });
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  let problem: Partial<Problem> = {};
  try {
    problem = (await response.json()) as Partial<Problem>;
  } catch {
    // An answer without a JSON body: the status is enough.
  }
  const retryAfter = Number(response.headers.get('Retry-After'));
  return new ApiError(
    response.status,
    problem.code ?? `http_${response.status}`,
    problem.detail ?? problem.title ?? t('The API answered {0}.', response.status),
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  );
}
