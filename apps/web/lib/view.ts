import { applyPrivacy, formatClock, formatDay, formatDuration, formatHour, formatPercent, formatUsd, type Goal, type GoalMetric, type GoalProgress, type Heartbeat, type Interval, type Privacy, t, type TimelinePoint } from '@tickwise/core';

export const formatMetric = (metric: GoalMetric, value: number) => (metric === 'ai_cost' ? formatUsd(value) : formatDuration(value));

/** Phrase courte sous un objectif : ce qui reste, ou ce qui dépasse. */
export function goalStatus(goal: Pick<Goal, 'metric' | 'direction'>, progress: GoalProgress | null): string {
  if (!progress) return t('Pas encore de mesure sur cette période.');
  const gap = formatMetric(goal.metric, Math.abs(progress.target - progress.value));
  if (goal.direction === 'at_least') return progress.value >= progress.target ? t('Objectif atteint') : t('Encore {0}', gap);
  return progress.value > progress.target ? t('Dépassé de {0}', gap) : t('Il reste {0}', gap);
}

/** Hauteurs entre 0 et 1, sur une échelle commune à toi et aux agents. */
export function tickHeights(points: readonly TimelinePoint[]): { human: number; agent: number }[] {
  const top = Math.max(1, ...points.flatMap((point) => [point.human_seconds, point.agent_seconds]));
  return points.map((point) => ({ human: point.human_seconds / top, agent: point.agent_seconds / top }));
}

export function pointLabel(point: TimelinePoint, interval: Interval, timeZone: string): string {
  if (interval === 'day') return formatDay(point.start);
  if (interval === 'week') return t('Semaine du {0}', formatDay(point.start, { day: 'numeric', month: 'long' }));
  return t('{0} à {1}', formatClock(point.start, timeZone), formatClock(point.end, timeZone));
}

/** Texte posé sur la bande : une heure ronde, ou un jour. Vide si la graduation ne porte rien. */
export function bandLabel(point: TimelinePoint, index: number, count: number, interval: Interval, timeZone: string): string {
  if (interval === 'day' || interval === 'week') {
    if (count > 10 && index % Math.ceil(count / 8) !== 0) return '';
    return formatDay(point.start, count > 10 || interval === 'week' ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' });
  }
  const [hour, minute] = formatClock(point.start, timeZone).split(/\D+/);
  return minute === '00' && Number(hour) % 2 === 0 ? formatHour(Number(hour)) : '';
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
  project: 'boutique-api', branch: 'feat/acme', language: 'TypeScript', editor: 'VS Code', machine: 'portable-lin', is_write: true,
};

export interface PreviewLine { key: string; before: string; after: string | null }

/** Ce qui part vraiment, ligne par ligne, avec les mêmes règles que l'extension. `null` : rien ne part. */
export function previewPrivacy(privacy: Privacy, heartbeat: Heartbeat = SAMPLE_HEARTBEAT): PreviewLine[] | null {
  const masked = applyPrivacy(heartbeat, privacy);
  if (!masked) return null;
  const keys = ['entity', 'project', 'branch', 'language', 'editor', 'machine'] as const;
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

/** Haut de l'axe : un quart d'heure plein, ou un nombre d'heures rond au-dessus du plus grand jour. */
export function axisTop(points: readonly TimelinePoint[], interval: Interval): number {
  if (interval === '15m') return 900;
  const hours = Math.max(1, ...points.flatMap((point) => [point.human_seconds, point.agent_seconds])) / 3600;
  return ([1, 2, 4, 6, 8, 12, 16, 24].find((step) => step >= hours) ?? Math.ceil(hours / 12) * 12) * 3600;
}

/** Heure locale avec décimales, de 0 à 24, pour poser un instant sur un cadran. */
export function hourOfDay(iso: string, timeZone: string): number {
  const [hour, minute] = formatClock(iso, timeZone).split(/\D+/);
  return Number(hour) + Number(minute) / 60;
}

/** Variation par rapport à la période d'avant. `null` quand il n'y a rien à comparer. */
export function change(current: number, previous: number | null | undefined): { ratio: number; text: string } | null {
  if (!previous) return null;
  const ratio = current / previous - 1;
  const percent = Math.round(Math.abs(ratio) * 100);
  return { ratio, text: percent === 0 ? 'stable' : `${ratio > 0 ? '+' : '−'}${formatPercent(percent / 100)}` };
}

/** Regroupe les quarts d'heure par heure locale, pour rester lisible sur un petit écran. */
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

/** Heure locale d'un jour vers un instant ISO, changement d'heure compris. */
export function zonedTime(day: string, clock: string, timeZone: string): string {
  const wanted = Date.parse(`${day}T${clock}:00Z`);
  const local = (time: number) => Date.parse(`${new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' }).format(new Date(time)).replace(' ', 'T')}Z`);
  let time = wanted;
  // Deux passes suffisent, même quand le décalage change ce jour-là.
  for (let turn = 0; turn < 2; turn += 1) time += wanted - local(time);
  return new Date(time).toISOString();
}

/** Une adresse reçue du serveur n'est ouverte que si c'est du web : jamais `javascript:`. */
export function isWebUrl(value: string): boolean {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}
