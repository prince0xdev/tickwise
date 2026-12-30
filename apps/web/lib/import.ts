import { t } from '@tickwise/core';

export interface WakatimeCount { days: number; heartbeats: number; first: string | null; last: string | null }

/** Reads a WakaTime export on the computer, to say what it contains before sending it. */
export function countWakatime(text: string): WakatimeCount {
  let file: { days?: { date?: string; heartbeats?: unknown[] }[] };
  try { file = JSON.parse(text) as typeof file; } catch { throw new Error(t('This file isn’t JSON.')); }
  if (!Array.isArray(file?.days)) throw new Error(t('This file isn’t a WakaTime export.'));
  const days = file.days.filter((day) => Array.isArray(day.heartbeats) && day.heartbeats.length > 0);
  if (!days.length) throw new Error(file.days.length ? t('This export only contains totals. Ask for the “heartbeats” export.') : t('This export is empty.'));
  const dates = days.map((day) => String(day.date ?? '').slice(0, 10)).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
  return { days: days.length, heartbeats: days.reduce((sum, day) => sum + day.heartbeats!.length, 0), first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

/** An export link comes from the server: only a file or a web address is accepted, never code. */
export function isSafeDownload(url: string): boolean {
  return /^https?:\/\//i.test(url) || /^data:(text\/csv|application\/json)[;,]/i.test(url);
}
