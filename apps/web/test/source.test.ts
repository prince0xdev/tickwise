import { describe, expect, it } from 'vitest';
import type { ApiKey, Export, Invoice, Machine, TimeSpan } from '@tickwise/core';
import { countWakatime, isSafeDownload } from '../lib/import';
import { DemoSource } from '../lib/source';
import { intervalFor, readDates } from '../lib/use-period';
import { isWebUrl, zonedTime } from '../lib/view';

const TODAY = '2026-12-29';

describe('dates libres', () => {
  it('garde une période valable et remet les dates dans l’ordre', () => {
    expect(readDates('2026-12-01', '2026-12-10', TODAY)).toEqual({ from: '2026-12-01', to: '2026-12-10' });
    expect(readDates('2026-12-10', '2026-12-01', TODAY)).toEqual({ from: '2026-12-01', to: '2026-12-10' });
  });
  it('ne va ni dans le futur, ni au-delà d’un an', () => {
    expect(readDates('2026-12-20', '2027-03-01', TODAY)).toEqual({ from: '2026-12-20', to: TODAY });
    expect(readDates('2027-01-01', '2027-03-01', TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(readDates('2020-01-01', TODAY, TODAY)!.from).toBe('2025-12-29');
  });
  it('ignore ce qui n’est pas une date', () => {
    for (const [from, to] of [[null, TODAY], ['hier', TODAY], ['2026-13-45', TODAY]] as const) expect(readDates(from, to, TODAY)).toBeNull();
  });
  it('choisit un pas lisible', () => {
    expect(intervalFor({ from: TODAY, to: TODAY })).toBe('15m');
    expect(intervalFor({ from: '2026-12-01', to: TODAY })).toBe('day');
    expect(intervalFor({ from: '2026-01-01', to: TODAY })).toBe('week');
  });
});

describe('heure locale', () => {
  it('suit le fuseau et le changement d’heure', () => {
    expect(zonedTime('2026-12-29', '10:00', 'Africa/Porto-Novo')).toBe('2026-12-29T09:00:00.000Z');
    expect(zonedTime('2026-07-01', '10:00', 'Europe/Paris')).toBe('2026-07-01T08:00:00.000Z');
    expect(zonedTime('2026-10-25', '10:00', 'Europe/Paris')).toBe('2026-10-25T09:00:00.000Z');
  });
});

describe('fichier WakaTime', () => {
  it('compte ce que contient l’export, sans rien envoyer', () => {
    const file = JSON.stringify({ days: [{ date: '2026-01-02', heartbeats: [{}, {}] }, { date: '2026-01-01', heartbeats: [{}] }, { date: '2026-01-03', heartbeats: [] }] });
    expect(countWakatime(file)).toEqual({ days: 2, heartbeats: 3, first: '2026-01-01', last: '2026-01-02' });
  });
  it('explique pourquoi un fichier est refusé', () => {
    expect(() => countWakatime('non')).toThrow('JSON');
    expect(() => countWakatime('{}')).toThrow('WakaTime');
    expect(() => countWakatime('{"days":[{"date":"2026-01-01"}]}')).toThrow('heartbeats');
  });
});

it('n’ouvre que des adresses sûres', () => {
  expect(isWebUrl('https://github.com/login')).toBe(true);
  expect(isWebUrl('javascript:alert(1)')).toBe(false);
  expect(isSafeDownload('data:text/csv;charset=utf-8,a')).toBe(true);
  expect(isSafeDownload('data:text/html,<script>')).toBe(false);
  expect(isSafeDownload('javascript:alert(1)')).toBe(false);
});

describe('démonstration', () => {
  it('répond aux écrans avec un compte en mémoire', async () => {
    const source = new DemoSource();
    expect((await source.list<Machine>('/machines')).length).toBeGreaterThan(0);
    const created = await source.request<{ api_key: ApiKey; secret: string }>('POST', '/api-keys', { body: { name: 'Essai', scopes: ['stats:read'] } });
    expect(created.secret).toMatch(/^tw_/);
    expect((await source.list<ApiKey>('/api-keys')).some((key) => key.name === 'Essai')).toBe(true);
    expect((await source.list<Export>('/exports')).length).toBeGreaterThanOrEqual(0);
    await expect(source.request('GET', '/inconnue')).rejects.toMatchObject({ status: 501 });
  });
  it('range un projet archivé hors de la liste, partout', async () => {
    const source = new DemoSource(), [first] = await source.projects();
    await source.request('PATCH', `/projects/${first!.id}`, { body: { archived: true } });
    expect((await source.projects()).some((project) => project.id === first!.id)).toBe(false);
    expect((await source.projects(true)).map((project) => project.id)).toEqual([first!.id]);
  });
  it('donne le même temps dans le journal et sur l’accueil', async () => {
    const source = new DemoSource(), today = await source.today();
    const spans = await source.list<TimeSpan>('/stats/durations', { from: TODAY, to: TODAY });
    const sum = (who: string) => spans.filter((span) => span.source === who).reduce((total, span) => total + span.seconds, 0);
    expect(sum('human')).toBe(today.totals.human_seconds);
    expect(sum('agent')).toBe(today.totals.agent_seconds);
  });
  it('prépare une facture et lui donne un PDF', async () => {
    const source = new DemoSource(), [project] = await source.projects();
    const invoice = await source.request<Invoice>('POST', '/invoices', { body: { client_name: 'Essai', currency: 'EUR', from: '2026-12-01', to: TODAY, project_ids: [project!.id], hourly_rate: '45.50', tax_rate: 20 } });
    expect(invoice.status).toBe('draft');
    expect(Number(invoice.subtotal) + Number(invoice.tax)).toBeCloseTo(Number(invoice.total), 2);
    expect(await source.fileUrl(`/invoices/${invoice.id}/pdf`)).toMatch(/^blob:/);
  });
  it('un tableau d’équipe suit ses projets et peut cacher les noms', async () => {
    const source = new DemoSource(), period = { from: '2026-12-23', to: TODAY }, base = (await source.team(period))!;
    const board = await source.request<{ id: string }>('POST', `/teams/${base.team.id}/dashboards`, { body: { name: 'Un seul', project_names: ['tickwise'], member_ids: [], anonymous: true } });
    const view = (await source.team(period, base.team.id, board.id))!;
    expect(view.stats!.projects.map((item) => item.label)).toEqual(['tickwise']);
    expect(view.stats!.members.every((item) => /^Membre \d$/.test(item.label))).toBe(true);
    expect(view.stats!.totals.human_seconds).toBeLessThan(base.stats!.totals.human_seconds);
  });
});
