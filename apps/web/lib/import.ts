import { t } from '@tickwise/core';

export interface WakatimeCount { days: number; heartbeats: number; first: string | null; last: string | null }

/** Lit un export WakaTime sur le poste, pour dire ce qu'il contient avant de l'envoyer. */
export function countWakatime(text: string): WakatimeCount {
  let file: { days?: { date?: string; heartbeats?: unknown[] }[] };
  try { file = JSON.parse(text) as typeof file; } catch { throw new Error(t('Ce fichier n’est pas du JSON.')); }
  if (!Array.isArray(file?.days)) throw new Error(t('Ce fichier n’est pas un export WakaTime.'));
  const days = file.days.filter((day) => Array.isArray(day.heartbeats) && day.heartbeats.length > 0);
  if (!days.length) throw new Error(file.days.length ? t('Cet export ne contient que des totaux. Demande l’export « heartbeats ».') : t('Cet export est vide.'));
  const dates = days.map((day) => String(day.date ?? '').slice(0, 10)).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
  return { days: days.length, heartbeats: days.reduce((sum, day) => sum + day.heartbeats!.length, 0), first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

/** Un lien d'export vient du serveur : seuls un fichier ou une adresse web sont acceptés, jamais du code. */
export function isSafeDownload(url: string): boolean {
  return /^https?:\/\//i.test(url) || /^data:(text\/csv|application\/json)[;,]/i.test(url);
}
