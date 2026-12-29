import { describe, expect, it, vi } from 'vitest';
import {
  addDays, ApiError, applyPrivacy, computeDurations, dayKey, DEFAULT_PRIVACY, DEMO_TODAY, demoAiCosts, demoBreakdown, demoSummary, demoTimeline, demoToday,
  formatDuration, speakDuration, TickwiseClient, totalSeconds, type Heartbeat,
} from '../src/index.ts';

const at = (minute: number, project = 'tickwise') => ({ time: minute * 60, project });
const beat = (over: Partial<Heartbeat> = {}): Heartbeat => ({ id: '1', entity: '/home/moi/secret/src/plan.ts', type: 'file', time: 1, branch: 'feat/x', project: 'client', ...over });

describe('calcul du temps', () => {
  // Exemple du cahier des charges : 2 min de code, 13 de pause, 1 de code.
  const beats = [at(0), at(2), at(15), at(16)];
  it('compte la pause avec un délai de 15 minutes', () => expect(totalSeconds(computeDurations(beats, 15))).toBe(16 * 60));
  it('ignore la pause avec un délai de 10 minutes', () => expect(totalSeconds(computeDurations(beats, 10))).toBe(3 * 60));
  it('ne dépend pas de l’ordre d’arrivée', () => expect(totalSeconds(computeDurations([...beats].reverse(), 15))).toBe(16 * 60));
  it('sépare les projets sans perdre de temps', () => {
    const durations = computeDurations([at(0, 'a'), at(5, 'a'), at(8, 'b'), at(10, 'b')], 15);
    expect(durations.map((duration) => [duration.project, duration.seconds])).toEqual([['a', 480], ['b', 120]]);
  });
  it('accepte une liste vide ou un seul heartbeat', () => {
    expect(computeDurations([])).toEqual([]);
    expect(totalSeconds(computeDurations([at(3)]))).toBe(0);
  });
  it('coupe les jours dans le fuseau demandé', () => {
    const time = Date.parse('2026-12-29T23:30:00Z') / 1000;
    expect(dayKey(time, 'UTC')).toBe('2026-12-29');
    expect(dayKey(time, 'Africa/Porto-Novo')).toBe('2026-12-30');
  });
});

describe('confidentialité', () => {
  it('ne laisse fuir ni dossier ni nom de fichier', () => {
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, hide_file_names: true })?.entity).toBe('masqué.ts');
  });
  it('gère les chemins Windows', () => {
    expect(applyPrivacy(beat({ entity: 'C:\\clients\\acme\\plan.ts' }), { ...DEFAULT_PRIVACY, hide_folder_names: true })?.entity).toBe('plan.ts');
  });
  it('masque la branche et le projet', () => {
    const masked = applyPrivacy(beat(), { ...DEFAULT_PRIVACY, hide_branch_names: true, hide_project_names: true });
    expect([masked?.branch, masked?.project]).toEqual([null, 'Projet masqué']);
  });
  it('bloque un dossier exclu, sauf s’il est aussi inclus', () => {
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['secret'] })).toBeNull();
    expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['secret'], include: ['plan'] })).not.toBeNull();
  });
  it('survit à une expression invalide', () => expect(applyPrivacy(beat(), { ...DEFAULT_PRIVACY, exclude: ['('] })).not.toBeNull());
});

describe('formats', () => {
  it('écrit les durées', () => {
    expect(formatDuration(16_320)).toBe('4\u00a0h\u00a032');
    expect(formatDuration(3_599)).toBe('1\u00a0h\u00a000');
    expect(speakDuration(3_660)).toBe('1 heure 1 minute');
  });
});

describe('données de démonstration', () => {
  it.each([[0, '15m'], [6, 'day'], [29, 'day']] as const)('garde des totaux cohérents sur %i jours', (days, interval) => {
    const from = addDays(DEMO_TODAY, -days);
    const { totals } = demoSummary(from, DEMO_TODAY);
    const add = (list: { human_seconds: number; agent_seconds: number }[]) => list.reduce((sum, item) => [sum[0]! + item.human_seconds, sum[1]! + item.agent_seconds], [0, 0]);
    const expected = [totals.human_seconds, totals.agent_seconds];
    expect(add(demoTimeline(from, DEMO_TODAY, interval).points)).toEqual(expected);
    expect(add(demoBreakdown(from, DEMO_TODAY, 'project').items)).toEqual(expected);
    expect(demoAiCosts(from, DEMO_TODAY, 'tool').items.reduce((sum, item) => sum + item.cost_usd, 0)).toBeCloseTo(totals.ai_cost_usd, 2);
  });
  it('sépare les coûts par modèle des coûts par outil', () => {
    const labels = (by: 'model' | 'tool') => demoAiCosts(DEMO_TODAY, DEMO_TODAY, by).items.map((item) => item.label);
    expect(labels('model')).not.toEqual(labels('tool'));
  });
  it('donne 4 h 32 aujourd’hui', () => expect(formatDuration(demoToday().totals.human_seconds)).toBe('4\u00a0h\u00a032'));
});

describe('client', () => {
  it('envoie la clé et construit l’URL', async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo, _init?: RequestInit) => Response.json({ data: [], next_cursor: null }));
    await new TickwiseClient({ baseUrl: 'https://t.test/', apiKey: () => 'k', fetch: fetcher as typeof fetch }).goals();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(String(url)).toBe('https://t.test/api/v1/goals?active=true');
    expect((init?.headers as Record<string, string>)['X-API-Key']).toBe('k');
  });
  it('traduit une erreur Problem Details', async () => {
    const fetcher = async () => new Response(JSON.stringify({ code: 'slow_down', detail: 'Trop vite' }), { status: 429, headers: { 'Retry-After': '30' } });
    const error = await new TickwiseClient({ baseUrl: 'https://t.test', fetch: fetcher as typeof fetch }).today().catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'slow_down', retryAfterSeconds: 30, message: 'Trop vite' });
  });
});
