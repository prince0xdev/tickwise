import { applyPrivacy, formatClock, formatDay, formatDuration, formatUsd, type Goal, type GoalMetric, type GoalProgress, type Heartbeat, type Interval, type Privacy, type TimelinePoint } from '@tickwise/core';

export const formatMetric = (metric: GoalMetric, value: number) => (metric === 'ai_cost' ? formatUsd(value) : formatDuration(value));

/** Phrase courte sous un objectif : ce qui reste, ou ce qui dépasse. */
export function goalStatus(goal: Pick<Goal, 'metric' | 'direction'>, progress: GoalProgress | null): string {
  if (!progress) return 'Pas encore de mesure sur cette période.';
  const gap = formatMetric(goal.metric, Math.abs(progress.target - progress.value));
  if (goal.direction === 'at_least') return progress.value >= progress.target ? 'Objectif atteint' : `Encore ${gap}`;
  return progress.value > progress.target ? `Dépassé de ${gap}` : `Il reste ${gap}`;
}

/** Hauteurs entre 0 et 1, sur une échelle commune à toi et aux agents. */
export function tickHeights(points: readonly TimelinePoint[]): { human: number; agent: number }[] {
  const top = Math.max(1, ...points.flatMap((point) => [point.human_seconds, point.agent_seconds]));
  return points.map((point) => ({ human: point.human_seconds / top, agent: point.agent_seconds / top }));
}

export function pointLabel(point: TimelinePoint, interval: Interval, timeZone: string): string {
  if (interval === 'day') return formatDay(point.start);
  return `${formatClock(point.start, timeZone)} à ${formatClock(point.end, timeZone)}`;
}

/** Texte posé sur la bande : une heure ronde, ou un jour. Vide si la graduation ne porte rien. */
export function bandLabel(point: TimelinePoint, index: number, count: number, interval: Interval, timeZone: string): string {
  if (interval === 'day') {
    if (count > 10 && index % 5 !== 0) return '';
    return formatDay(point.start, count > 10 ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' });
  }
  const [hour, minute] = formatClock(point.start, timeZone).split('\u00a0h\u00a0');
  return minute === '00' && Number(hour) % 2 === 0 ? `${hour}\u00a0h` : '';
}

/** Place une session sur la journée, en pourcentage de la fenêtre affichée. */
export function placeOnDay(start: string, end: string, windowStart: number, windowEnd: number): { left: number; width: number } {
  const span = windowEnd - windowStart;
  const from = Math.min(Math.max(Date.parse(start), windowStart), windowEnd);
  const to = Math.min(Math.max(Date.parse(end), from), windowEnd);
  return { left: ((from - windowStart) / span) * 100, width: Math.max(0.8, ((to - from) / span) * 100) };
}

export const SAMPLE_HEARTBEAT: Heartbeat = {
  id: '0193f0a2-5c1e-7b34-9d20-6a1f4c8e2b10', entity: 'src/clients/acme/facture.ts', type: 'file', time: 1798537200, category: 'coding',
  project: 'boutique-api', branch: 'feat/acme', language: 'TypeScript', editor: 'VS Code', is_write: true,
};

export interface PreviewLine { key: string; before: string; after: string | null }

/** Ce qui part vraiment, ligne par ligne, avec les mêmes règles que l'extension. `null` : rien ne part. */
export function previewPrivacy(privacy: Privacy, heartbeat: Heartbeat = SAMPLE_HEARTBEAT): PreviewLine[] | null {
  const masked = applyPrivacy(heartbeat, privacy);
  if (!masked) return null;
  const keys = ['entity', 'project', 'branch', 'language', 'editor'] as const;
  return keys.map((key) => ({ key, before: String(heartbeat[key] ?? ''), after: masked[key] == null ? null : String(masked[key]) }));
}

/** N'accepte qu'un chemin de ce site, pour ne jamais rediriger ailleurs après la connexion. */
export function safeReturn(value: string | null | undefined): string {
  if (!value || !value.startsWith('/')) return '/app';
  try {
    const url = new URL(value, 'https://tickwise.invalid');
    return url.origin === 'https://tickwise.invalid' ? url.pathname + url.search : '/app';
  } catch {
    return '/app';
  }
}
