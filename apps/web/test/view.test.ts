import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY, DEMO_TODAY, demoGoals, demoGoalProgress, demoTimeline } from '@tickwise/core';
import { groupByHour, appAddress, axisTop, change, hourOfDay, bandLabel, pointLabel, goalStatus, placeOnDay, previewPrivacy, safeReturn, tickHeights } from '../lib/view';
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
    expect(labels).toEqual(['8:00', '10:00', '12:00', '14:00', '16:00', '18:00']);
  });
});

describe('days given in UTC', () => {
  // As the contract asks: midnight in Paris is 23:00 the day before, in New York 05:00 the same day.
  const point = (start: string) => ({ start, end: start, human_seconds: 60, agent_seconds: 0 });
  it('keep the name they have where the person is', () => {
    expect(pointLabel(point('2027-02-09T23:00:00Z'), 'day', 'Europe/Paris')).toBe('Wednesday 10 February');
    expect(pointLabel(point('2027-02-10T05:00:00Z'), 'day', 'America/New_York')).toBe('Wednesday 10 February');
    expect(pointLabel(point('2027-02-07T23:00:00Z'), 'week', 'Europe/Paris')).toContain('8 February');
    expect(bandLabel(point('2027-02-09T23:00:00Z'), 0, 7, 'day', 'Europe/Paris')).toContain('10');
  });
});

describe('sessions', () => {
  it('places and limits a session', () => {
    expect(placeOnDay('2026-12-29T01:00:00Z', '2026-12-29T02:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 25, width: 25 });
    expect(placeOnDay('2026-12-28T20:00:00Z', '2026-12-29T01:00:00Z', Date.parse('2026-12-29T00:00:00Z'), Date.parse('2026-12-29T04:00:00Z'))).toEqual({ left: 0, width: 25 });
  });
});

describe('goals', () => {
  it('says what is left or what goes over', () => {
    const [daily] = demoGoals;
    const progress = demoGoalProgress(daily!);
    expect(goalStatus(daily!, progress)).toBe('Goal reached');
    expect(goalStatus(daily!, { ...progress, value: 3600, target: 7200 })).toBe('1h\u00a000m to go');
    expect(goalStatus({ metric: 'human_time', direction: 'at_most' }, { ...progress, value: 7200, target: 3600 })).toBe('Over by 1h\u00a000m');
    expect(goalStatus(daily!, null)).toContain('Nothing measured');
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
  it('keeps a path of the website', () => expect(safeReturn('/device?code=AB-12')).toBe('/device?code=AB-12'));
  it.each(['//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', '', null, '/\t/evil.test'])('refuses %s', (value) => expect(safeReturn(value)).toBe('/app'));
});

describe('the address an app gives', () => {
  it.each(['https://example.org/callback?a=1', 'http://localhost:4000/callback', 'http://127.0.0.1/callback'])('opens %s', (value) => expect(appAddress(value)?.href).toBe(value));
  it.each(['javascript:alert(1)', 'data:text/html,x', 'http://example.org/callback', 'http://localhost.evil.test/', 'file:///etc/hosts', '/app', ''])('refuses %s', (value) => expect(appAddress(value)).toBeNull());
});

describe('the assistant’s stream', () => {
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

describe('dashboard', () => {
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
    expect(change(150, 100)?.text).toBe('+50%');
    expect(change(50, 100)?.text).toBe('−50%');
    expect(change(100, 100)?.text).toBe('stable');
    expect(change(10, 0)).toBeNull();
  });
});
