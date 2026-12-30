import { t } from '@tickwise/core';

export interface WakatimeCount { days: number; heartbeats: number; first: string | null; last: string | null }

/** Reads a WakaTime export on the computer, to say what it contains before sending it. */
export function countWakatime(text: string): WakatimeCount {
  let file: { days?: { date?: string; heartbeats?: unknown[] }[] };
  try { file = JSON.parse(text) as typeof file; } catch { throw new Error(t('Ce fichier n’est pas du JSON.')); }
  if (!Array.isArray(file?.days)) throw new Error(t('Ce fichier n’est pas un export WakaTime.'));
  const days = file.days.filter((day) => Array.isArray(day.heartbeats) && day.heartbeats.length > 0);
  if (!days.length) throw new Error(file.days.length ? t('Cet export ne contient que des totaux. Demande l’export « heartbeats ».') : t('Cet export est vide.'));
  const dates = days.map((day) => String(day.date ?? '').slice(0, 10)).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
  return { days: days.length, heartbeats: days.reduce((sum, day) => sum + day.heartbeats!.length, 0), first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

/** An export link comes from the server: only a file or a web address is accepted, never code. */
export function isSafeDownload(url: string): boolean {
  return /^https?:\/\//i.test(url) || /^data:(text\/csv|application\/json)[;,]/i.test(url);
}
