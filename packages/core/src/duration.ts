import type { Heartbeat } from './types.ts';

export const DEFAULT_IDLE_TIMEOUT_MINUTES = 15;

export interface Duration { start: number; end: number; seconds: number; project: string | null }

/**
 * Turns heartbeats into durations.
 * The gap between two heartbeats counts if it doesn't exceed the idle timeout.
 * It goes to the project of the first one.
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

// Creating a formatter is expensive: we keep one per time zone.
const dayFormats = new Map<string, Intl.DateTimeFormat>();

/** Local day (YYYY-MM-DD) of an instant, in a given time zone. */
export function dayKey(unixSeconds: number, timeZone: string): string {
  let format = dayFormats.get(timeZone);
  if (!format) dayFormats.set(timeZone, format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }));
  return format.format(unixSeconds * 1000);
}

/** The day of an instant of the API, where the person is. The API gives UTC: midnight in Paris is still the day before there. */
export const localDay = (instant: string, timeZone: string): string => dayKey(Date.parse(instant) / 1000, timeZone);
