import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY, DEMO_TODAY, demoGoals, demoGoalProgress, demoTimeline } from '@tickwise/core';
import { groupByHour, axisTop, change, hourOfDay, bandLabel, goalStatus, placeOnDay, previewPrivacy, safeReturn, tickHeights } from '../lib/view';
import { readEvents } from '../lib/source';

describe('règle', () => {
  const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
  it('garde une échelle commune entre 0 et 1', () => {
    const all = tickHeights(points).flatMap((height) => [height.human, height.agent]);
    expect(Math.max(...all)).toBe(1);
    expect(Math.min(...all)).toBe(0);
  });
  it('supporte une journée vide', () => expect(tickHeights([{ start: '', end: '', human_seconds: 0, agent_seconds: 0 }])).toEqual([{ human: 0, agent: 0 }]));
  it('écrit une heure sur deux', () => {
    const labels = points.map((point, index) => bandLabel(point, index, points.length, '15m', 'Africa/Porto-Novo')).filter(Boolean);
    expect(labels).toEqual(['8\u00a0h', '10\u00a0h', '12\u00a0h', '14\u00a0h', '16\u00a0h', '18\u00a0h']);
  });
});

describe('sessions', () => {
  it('place et borne une session', () => {
    expect(placeOnDay('2026-12-29T01:00:00Z', '2026-12-29T02:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 25, width: 25 });
    expect(placeOnDay('2026-12-28T20:00:00Z', '2026-12-29T01:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 0, width: 25 });
  });
});

describe('objectifs', () => {
  it('dit ce qui reste ou ce qui dépasse', () => {
    const [daily] = demoGoals;
    const progress = demoGoalProgress(daily!);
    expect(goalStatus(daily!, progress)).toBe('Objectif atteint');
    expect(goalStatus(daily!, { ...progress, value: 3600, target: 7200 })).toBe('Encore 1\u00a0h\u00a000');
    expect(goalStatus({ metric: 'human_time', direction: 'at_most' }, { ...progress, value: 7200, target: 3600 })).toBe('Dépassé de 1\u00a0h\u00a000');
    expect(goalStatus(daily!, null)).toContain('Pas encore');
  });
});

describe('aperçu du masquage', () => {
  it('montre ce qui part', () => {
    const lines = previewPrivacy({ ...DEFAULT_PRIVACY, hide_file_names: true, hide_branch_names: true })!;
    expect(lines.find((line) => line.key === 'entity')?.after).toBe('masqué.ts');
    expect(lines.find((line) => line.key === 'branch')?.after).toBeNull();
  });
  it('dit quand rien ne part', () => expect(previewPrivacy({ ...DEFAULT_PRIVACY, exclude: ['acme'] })).toBeNull());
});

describe('activité par heure', () => {
  const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
  const sum = (list: { human_seconds: number; agent_seconds: number }[]) => list.reduce((all, point) => all + point.human_seconds + point.agent_seconds, 0);
  it('garde le total et les bornes', () => {
    const hours = groupByHour(points, 'Africa/Porto-Novo');
    expect(hours.length).toBe(points.length / 4);
    expect(sum(hours)).toBe(sum(points));
    expect(hours.at(-1)!.end).toBe(points.at(-1)!.end);
  });
  it('suit l’heure locale d’un fuseau décalé de 30 minutes', () => {
    const hours = groupByHour(points, 'Asia/Kolkata');
    expect(hours.length).toBe(points.length / 4 + 1);
    expect(sum(hours)).toBe(sum(points));
  });
});

describe('retour après connexion', () => {
  it('garde un chemin du site', () => expect(safeReturn('/appareil?code=AB-12')).toBe('/appareil?code=AB-12'));
  it.each(['//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', '', null, '/\t/evil.test'])('refuse %s', (value) => expect(safeReturn(value)).toBe('/app'));
});

describe('flux de l’assistant', () => {
  it('recolle un événement coupé', async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({ start(controller) {
      for (const part of ['event: del', 'ta\r\ndata: {"text":"é"}\r', '\n\r\nevent: done\ndata: {}\n\n']) controller.enqueue(encoder.encode(part));
      controller.close();
    } });
    const events = [];
    for await (const event of readEvents(body)) events.push(event);
    expect(events).toEqual([{ event: 'delta', data: '{"text":"é"}' }, { event: 'done', data: '{}' }]);
  });
});

describe('tableau de bord', () => {
  const point = (human_seconds: number, agent_seconds = 0) => ({ start: '2026-12-29T08:00:00+01:00', end: '2026-12-29T08:15:00+01:00', human_seconds, agent_seconds });

  it('choisit un axe rond au-dessus de la plus grande valeur', () => {
    expect(axisTop([point(300)], '15m')).toBe(900);
    expect(axisTop([point(5 * 3600), point(0, 7 * 3600)], 'day')).toBe(8 * 3600);
    expect(axisTop([point(0)], 'day')).toBe(3600);
  });
  it('place un instant sur le cadran, dans le fuseau choisi', () => {
    expect(hourOfDay('2026-12-29T08:30:00Z', 'Africa/Porto-Novo')).toBe(9.5);
  });
  it('compare à la période d’avant, sans diviser par zéro', () => {
    expect(change(150, 100)?.text).toBe('+50\u00a0%');
    expect(change(50, 100)?.text).toBe('−50\u00a0%');
    expect(change(100, 100)?.text).toBe('stable');
    expect(change(10, 0)).toBeNull();
  });
});
