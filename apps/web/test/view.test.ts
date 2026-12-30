import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY, DEMO_TODAY, demoGoals, demoGoalProgress, demoTimeline } from '@tickwise/core';
import { groupByHour, axisTop, change, hourOfDay, bandLabel, goalStatus, placeOnDay, previewPrivacy, safeReturn, tickHeights } from '../lib/view';
import { readEvents } from '../lib/source';

describe('ruler', () => {
  const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
  it('keeps a shared scale between 0 and 1', () => {
    const all = tickHeights(points).flatMap((height) => [height.human, height.agent]);
    expect(Math.max(...all)).toBe(1);
    expect(Math.min(...all)).toBe(0);
  });
  it('handles an empty day', () => expect(tickHeights([{ start: '', end: '', human_seconds: 0, agent_seconds: 0 }])).toEqual([{ human: 0, agent: 0 }]));
  it('writes every other hour', () => {
    const labels = points.map((point, index) => bandLabel(point, index, points.length, '15m', 'Africa/Porto-Novo')).filter(Boolean);
    expect(labels).toEqual(['8\u00a0h', '10\u00a0h', '12\u00a0h', '14\u00a0h', '16\u00a0h', '18\u00a0h']);
  });
});

describe('sessions', () => {
  it('places and limits a session', () => {
    expect(placeOnDay('2026-12-29T01:00:00Z', '2026-12-29T02:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 25, width: 25 });
    expect(placeOnDay('2026-12-28T20:00:00Z', '2026-12-29T01:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 0, width: 25 });
  });
});

describe('objectifs', () => {
  it('says what is left or what goes over', () => {
    const [daily] = demoGoals;
    const progress = demoGoalProgress(daily!);
    expect(goalStatus(daily!, progress)).toBe('Objectif atteint');
    expect(goalStatus(daily!, { ...progress, value: 3600, target: 7200 })).toBe('Encore 1\u00a0h\u00a000');
    expect(goalStatus({ metric: 'human_time', direction: 'at_most' }, { ...progress, value: 7200, target: 3600 })).toBe('Dépassé de 1\u00a0h\u00a000');
    expect(goalStatus(daily!, null)).toContain('Pas encore');
  });
});

describe('masking preview', () => {
  it('shows what leaves', () => {
    const lines = previewPrivacy({ ...DEFAULT_PRIVACY, hide_file_names: true, hide_branch_names: true })!;
    expect(lines.find((line) => line.key === 'entity')?.after).toBe('masqué.ts');
    expect(lines.find((line) => line.key === 'branch')?.after).toBeNull();
  });
  it('says when nothing leaves', () => expect(previewPrivacy({ ...DEFAULT_PRIVACY, exclude: ['acme'] })).toBeNull());
});

describe('activity by hour', () => {
  const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
  const sum = (list: { human_seconds: number; agent_seconds: number }[]) => list.reduce((all, point) => all + point.human_seconds + point.agent_seconds, 0);
  it('keeps the total and the limits', () => {
    const hours = groupByHour(points, 'Africa/Porto-Novo');
    expect(hours.length).toBe(points.length / 4);
    expect(sum(hours)).toBe(sum(points));
    expect(hours.at(-1)!.end).toBe(points.at(-1)!.end);
  });
  it('follows the local time of a zone offset by 30 minutes', () => {
    const hours = groupByHour(points, 'Asia/Kolkata');
    expect(hours.length).toBe(points.length / 4 + 1);
    expect(sum(hours)).toBe(sum(points));
  });
});

describe('return after signing in', () => {
  it('keeps a path of the website', () => expect(safeReturn('/appareil?code=AB-12')).toBe('/appareil?code=AB-12'));
  it.each(['//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', '', null, '/\t/evil.test'])('refuse %s', (value) => expect(safeReturn(value)).toBe('/app'));
});

describe('flux de l’assistant', () => {
  it('puts a cut event back together', async () => {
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

  it('chooses a round axis above the largest value', () => {
    expect(axisTop([point(300)], '15m')).toBe(900);
    expect(axisTop([point(5 * 3600), point(0, 7 * 3600)], 'day')).toBe(8 * 3600);
    expect(axisTop([point(0)], 'day')).toBe(3600);
  });
  it('places an instant on the dial, in the chosen time zone', () => {
    expect(hourOfDay('2026-12-29T08:30:00Z', 'Africa/Porto-Novo')).toBe(9.5);
  });
  it('compares with the previous period, without dividing by zero', () => {
    expect(change(150, 100)?.text).toBe('+50\u00a0%');
    expect(change(50, 100)?.text).toBe('−50\u00a0%');
    expect(change(100, 100)?.text).toBe('stable');
    expect(change(10, 0)).toBeNull();
  });
});
