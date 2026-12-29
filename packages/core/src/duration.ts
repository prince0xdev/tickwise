import type { Heartbeat } from './types.ts';

export const DEFAULT_IDLE_TIMEOUT_MINUTES = 15;

export interface Duration { start: number; end: number; seconds: number; project: string | null }

/**
 * Transforme des heartbeats en durées.
 * L'écart entre deux heartbeats compte s'il ne dépasse pas le délai d'inactivité.
 * Il est attribué au projet du premier des deux.
 */
export function computeDurations(
  heartbeats: readonly Pick<Heartbeat, 'time' | 'project'>[],
  idleTimeoutMinutes = DEFAULT_IDLE_TIMEOUT_MINUTES,
): Duration[] {
  const timeout = idleTimeoutMinutes * 60;
  const sorted = [...heartbeats].sort((a, b) => a.time - b.time);
  const durations: Duration[] = [];
  let current: Duration | null = null;

  for (const [index, beat] of sorted.entries()) {
    const project = beat.project ?? null;
    if (!current || current.project !== project) current = { start: beat.time, end: beat.time, seconds: 0, project };

    const next = sorted[index + 1];
    const continues = next !== undefined && next.time - beat.time <= timeout;
    if (continues) {
      current.end = next.time;
      current.seconds = current.end - current.start;
    }
    if (!continues || (next.project ?? null) !== project) {
      durations.push(current);
      current = null;
    }
  }
  return durations;
}

export function totalSeconds(durations: readonly Duration[]): number {
  return durations.reduce((sum, duration) => sum + duration.seconds, 0);
}

// Créer un formateur coûte cher : on en garde un par fuseau.
const dayFormats = new Map<string, Intl.DateTimeFormat>();

/** Jour local (AAAA-MM-JJ) d'un instant, dans un fuseau donné. */
export function dayKey(unixSeconds: number, timeZone: string): string {
  let format = dayFormats.get(timeZone);
  if (!format) dayFormats.set(timeZone, format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }));
  return format.format(unixSeconds * 1000);
}
