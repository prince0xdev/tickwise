import { describe, expect, it, vi } from 'vitest';
import {
  addDays, ApiError, applyPrivacy, maskProject, computeDurations, dayKey, DEFAULT_PRIVACY, DEMO_TODAY, demoAiCosts, demoBreakdown, demoSummary, demoTimeline, demoToday,
  formatDuration, readLocaleFrom, speakDuration, TickwiseClient, totalSeconds, type Heartbeat,
} from '../src/index.ts';

const at = (minute: number, project = 'tickwise') => ({ time: minute * 60, project });
const beat = (over: Partial<Heartbeat> = {}): Heartbeat => ({ id: '1', entity: '/home/moi/secret/src/plan.ts', type: 'file', time: 1, branch: 'feat/x', project: 'client', ...over });

describe('computing time', () => {
  // The specification's example: 2 min of code, 13 of pause, 1 of code.
  const beats = [at(0), at(2), at(15), at(16)];
  it('masks the name of a project, and keeps an excluded one', () => {
    expect(maskProject('/w/app', 'app', DEFAULT_PRIVACY)).toBe('app');
    expect(maskProject('/w/app', 'app', { ...DEFAULT_PRIVACY, hide_project_names: true })).toBe('Projet masqué');
    expect(maskProject('C:\\acme\\app', 'app', { ...DEFAULT_PRIVACY, exclude: ['/acme/'] })).toBeNull();
  });
  it('counts the pause with a 15-minute timeout', () => expect(totalSeconds(computeDurations(beats, 15))).toBe(16 * 60));
  it('ignores the pause with a 10-minute timeout', () => expect(totalSeconds(computeDurations(beats, 10))).toBe(3 * 60));
  it('doesn’t depend on the order of arrival', () => expect(totalSeconds(computeDurations([...beats].reverse(), 15))).toBe(16 * 60));
  it('separates projects without losing time', () => {
    const durations = computeDurations([at(0, 'a'), at(5, 'a'), at(8, 'b'), at(10, 'b')], 15);
    expect(durations.map((duration) => [duration.project, duration.seconds])).toEqual([['a', 480], ['b', 120]]);
  });
  it('accepts an empty list or a single heartbeat', () => {
    expect(computeDurations([])).toEqual([]);
    expect(totalSeconds(computeDurations([at(3)]))).toBe(0);
  });
  it('cuts days in the requested time zone', () => {
    const time = Date.parse('2026-12-29T23:30:00Z') / 1000;
    expect(dayKey(time, 'UTC')).toBe('2026-12-29');
    expect(dayKey(time, 'Africa/Porto-Novo')).toBe('2026-12-30');
  });
});

describe('privacy', () => {
  it('leaks neither a folder nor a file name', () => {
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, hide_file_names: true })?.entity).toBe('masqué.ts');
  });
  it('handles Windows paths', () => {
    expect(applyPrivacy(beat({ entity: 'C:\\clients\\acme\\plan.ts' }), { ...DEFAULT_PRIVACY, hide_folder_names: true })?.entity).toBe('plan.ts');
  });
  it('masks the branch and the project', () => {
    const masked = applyPrivacy(beat(), { ...DEFAULT_PRIVACY, hide_branch_names: true, hide_project_names: true });
    expect([masked?.branch, masked?.project]).toEqual([null, 'Projet masqué']);
  });
  it('blocks an excluded folder, unless it is also included', () => {
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['secret'] })).toBeNull();
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['secret'], include: ['plan'] })).not.toBeNull();
  });
  it('survives an invalid expression', () => expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['('] })).not.toBeNull());
});

describe('formats', () => {
  it.each([['en', '4h\u00a032m', '1h\u00a000m', '1 hour 1 minute'], ['fr', '4\u00a0h\u00a032', '1\u00a0h\u00a000', '1 heure 1 minute']] as const)('writes durations (%s)', (language, long, round, spoken) => {
    readLocaleFrom(() => language);
    try { expect([formatDuration(16_320), formatDuration(3_599), speakDuration(3_660)]).toEqual([long, round, spoken]); } finally { readLocaleFrom(() => 'en'); }
  });
});

describe('sample data', () => {
  it.each([[0, '15m'], [6, 'day'], [29, 'day']] as const)('keeps consistent totals over %i days', (days, interval) => {
    const from = addDays(DEMO_TODAY, -days);
    const { totals } = demoSummary(from, DEMO_TODAY);
    const add = (list: { human_seconds: number; agent_seconds: number }[]) => list.reduce((sum, item) => [sum[0]! + item.human_seconds, sum[1]! + item.agent_seconds], [0, 0]);
    const expected = [totals.human_seconds, totals.agent_seconds];
    expect(add(demoTimeline(from, DEMO_TODAY, interval).points)).toEqual(expected);
    expect(add(demoBreakdown(from, DEMO_TODAY, 'project').items)).toEqual(expected);
    expect(demoAiCosts(from, DEMO_TODAY, 'tool').items.reduce((sum, item) => sum + item.cost_usd, 0)).toBeCloseTo(totals.ai_cost_usd, 2);
  });
  it('separates costs by model from costs by tool', () => {
    const labels = (by: 'model' | 'tool') => demoAiCosts(DEMO_TODAY, DEMO_TODAY, by).items.map((item) => item.label);
    expect(labels('model')).not.toEqual(labels('tool'));
  });
  it('gives 4h 32m today', () => expect(formatDuration(demoToday().totals.human_seconds)).toBe('4h\u00a032m'));
});

describe('client', () => {
  it('sends the key and builds the URL', async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo, _init?: RequestInit) => Response.json({ data: [], next_cursor: null }));
    await new TickwiseClient({ baseUrl: 'https://t.test/', apiKey: () => 'k', fetch: fetcher as typeof fetch }).goals();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(String(url)).toBe('https://t.test/api/v1/goals?active=true');
    expect((init?.headers as Record<string, string>)['X-API-Key']).toBe('k');
  });
  it('translates a Problem Details error', async () => {
    const fetcher = async () => new Response(JSON.stringify({ code: 'slow_down', detail: 'Trop vite' }), { status: 429, headers: { 'Retry-After': '30' } });
    const error = await new TickwiseClient({ baseUrl: 'https://t.test', fetch: fetcher as typeof fetch }).today().catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'slow_down', retryAfterSeconds: 30, message: 'Trop vite' });
  });
});
