import { applyPrivacy, formatClock, formatDay, formatDuration, formatHour, formatPercent, formatUsd, type Goal, type GoalMetric, type GoalProgress, type Heartbeat, type Interval, localDay, type Privacy, t, type TimelinePoint } from '@tickwise/core';

export const formatMetric = (metric: GoalMetric, value: number) => (metric === 'ai_cost' ? formatUsd(value) : formatDuration(value));

/** Short sentence under a goal: what is left, or what goes over. */
export function goalStatus(goal: Pick<Goal, 'metric' | 'direction'>, progress: GoalProgress | null): string {
  if (!progress) return t('Nothing measured in this period yet.');
  const gap = formatMetric(goal.metric, Math.abs(progress.target - progress.value));
  if (goal.direction === 'at_least') return progress.value >= progress.target ? t('Goal reached') : t('{0} to go', gap);
  return progress.value > progress.target ? t('Over by {0}', gap) : t('{0} left', gap);
}

/** Heights between 0 and 1, on a scale shared by you and the agents. */
export function tickHeights(points: readonly TimelinePoint[]): { human: number; agent: number }[] {
  const top = Math.max(1, ...points.flatMap((point) => [point.human_seconds, point.agent_seconds]));
  return points.map((point) => ({ human: point.human_seconds / top, agent: point.agent_seconds / top }));
}

export function pointLabel(point: TimelinePoint, interval: Interval, timeZone: string): string {
  if (interval === 'day') return formatDay(localDay(point.start, timeZone));
  if (interval === 'week') return t('Week of {0}', formatDay(localDay(point.start, timeZone), { day: 'numeric', month: 'long' }));
  return t('{0} to {1}', formatClock(point.start, timeZone), formatClock(point.end, timeZone));
}

/** Text on the strip: a round hour, or a day. Empty if the mark carries nothing. */
export function bandLabel(point: TimelinePoint, index: number, count: number, interval: Interval, timeZone: string): string {
  if (interval === 'day' || interval === 'week') {
    if (count > 10 && index % Math.ceil(count / 8) !== 0) return '';
    return formatDay(localDay(point.start, timeZone), count > 10 || interval === 'week' ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' });
  }
  const [hour, minute] = formatClock(point.start, timeZone).split(/\D+/);
  return minute === '00' && Number(hour) % 2 === 0 ? formatHour(Number(hour)) : '';
}

/** Places a session on the day, as a percentage of the visible window. */
export function placeOnDay(start: string, end: string, windowStart: number, windowEnd: number): { left: number; width: number } {
  const span = windowEnd - windowStart;
  const from = Math.min(Math.max(Date.parse(start), windowStart), windowEnd);
  const to = Math.min(Math.max(Date.parse(end), from), windowEnd);
  return { left: ((from - windowStart) / span) * 100, width: Math.max(0.8, ((to - from) / span) * 100) };
}

export const SAMPLE_HEARTBEAT: Heartbeat = {
  id: '0193f0a2-5c1e-7b34-9d20-6a1f4c8e2b10', entity: 'src/clients/acme/facture.ts', type: 'file', time: 1798537200, category: 'coding',
  project: 'boutique-api', branch: 'feat/acme', language: 'TypeScript', editor: 'VS Code', machine: 'portable-lin', is_write: true,
};

export interface PreviewLine { key: string; before: string; after: string | null }

/** What really leaves, line by line, with the same rules as the extension. `null`: nothing leaves. */
export function previewPrivacy(privacy: Privacy, heartbeat: Heartbeat = SAMPLE_HEARTBEAT): PreviewLine[] | null {
  const masked = applyPrivacy(heartbeat, privacy);
  if (!masked) return null;
  const keys = ['entity', 'project', 'branch', 'language', 'editor', 'machine'] as const;
  return keys.map((key) => ({ key, before: String(heartbeat[key] ?? ''), after: masked[key] == null ? null : String(masked[key]) }));
}

/** Only accepts a path of this site, so signing in never redirects elsewhere. */
export function safeReturn(value: string | null | undefined): string {
  if (!value || !value.startsWith('/')) return '/app';
  try {
    const url = new URL(value, 'https://tickwise.invalid');
    return url.origin === 'https://tickwise.invalid' ? url.pathname + url.search : '/app';
  } catch {
    return '/app';
  }
}

/** Why signing in with GitHub didn't work, given in the address of the sign-in page. */
export const GITHUB_PROBLEMS = ['denied', 'expired', 'closed', 'email', 'failed'] as const;
export type GithubProblem = (typeof GITHUB_PROBLEMS)[number];

/** Where an app may receive its answer: https, or this computer. Never an address that would run code in the page. */
export function appAddress(value: string): URL | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) ? url : null;
}

/** Top of the axis: a full quarter hour, or a round number of hours above the longest day. */
export function axisTop(points: readonly TimelinePoint[], interval: Interval): number {
  if (interval === '15m') return 900;
  const hours = Math.max(1, ...points.flatMap((point) => [point.human_seconds, point.agent_seconds])) / 3600;
  return ([1, 2, 4, 6, 8, 12, 16, 24].find((step) => step >= hours) ?? Math.ceil(hours / 12) * 12) * 3600;
}

/** Local time with decimals, from 0 to 24, to place an instant on a dial. */
export function hourOfDay(iso: string, timeZone: string): number {
  const [hour, minute] = formatClock(iso, timeZone).split(/\D+/);
  return Number(hour) + Number(minute) / 60;
}

/** Change from the previous period. `null` when there is nothing to compare. */
export function change(current: number, previous: number | null | undefined): { ratio: number; text: string } | null {
  if (!previous) return null;
  const ratio = current / previous - 1;
  const percent = Math.round(Math.abs(ratio) * 100);
  return { ratio, text: percent === 0 ? 'stable' : `${ratio > 0 ? '+' : '−'}${formatPercent(percent / 100)}` };
}

/** Groups quarter hours by local hour, to stay readable on a small screen. */
export function groupByHour(points: readonly TimelinePoint[], timeZone: string): TimelinePoint[] {
  const hours: TimelinePoint[] = [];
  let last = -1;
  for (const point of points) {
    const hour = Math.floor(hourOfDay(point.start, timeZone));
    const open = hours.at(-1);
    if (open && hour === last) { open.end = point.end; open.human_seconds += point.human_seconds; open.agent_seconds += point.agent_seconds; } else hours.push({ ...point });
    last = hour;
  }
  return hours;
}

/** Local time of a day to an ISO instant, clock changes included. */
export function zonedTime(day: string, clock: string, timeZone: string): string {
  const wanted = Date.parse(`${day}T${clock}:00Z`);
  const local = (time: number) => Date.parse(`${new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' }).format(new Date(time)).replace(' ', 'T')}Z`);
  let time = wanted;
  // Two passes are enough, even when the offset changes that day.
  for (let turn = 0; turn < 2; turn += 1) time += wanted - local(time);
  return new Date(time).toISOString();
}

/** An address received from the server only opens if it's the web: never `javascript:`. */
export function isWebUrl(value: string): boolean {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}
