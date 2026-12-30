import { localeTag, locale, t, words } from './locale.ts';
import type { Category } from './types.ts';

const NBSP = '\u00a0';

export const CATEGORY_NAMES: Record<Category, string> = words({
  coding: 'Code', ai_coding: 'Code des agents', debugging: 'Débogage', building: 'Compilation', running_tests: 'Tests lancés', writing_tests: 'Écriture de tests',
  code_reviewing: 'Relecture', writing_docs: 'Documentation', browsing: 'Navigation', meeting: 'Réunion', other: 'Autre',
});

/** 16,320 s becomes "4h 32m", 2,280 s becomes "38m". */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  if (minutes < 60) return `${minutes}${NBSP}min`;
  if (locale() === 'en') return `${Math.floor(minutes / 60)}h${NBSP}${String(minutes % 60).padStart(2, '0')}m`;
  return `${Math.floor(minutes / 60)}${NBSP}h${NBSP}${String(minutes % 60).padStart(2, '0')}`;
}

/** The form read aloud by screen readers. */
export function speakDuration(seconds: number): string {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [hours && t('{0} heure{1}', hours, hours > 1 ? 's' : ''), (rest || !hours) && t('{0} minute{1}', rest, rest === 1 || (rest === 0 && locale() === 'fr') ? '' : 's')];
  return parts.filter(Boolean).join(' ');
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat(localeTag(), { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }).format(value);
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}${locale() === 'en' ? '' : NBSP}%`;
}

export function formatCompact(value: number): string {
  // In English, the American way: "8.9M" reads better than "8.9m".
  return new Intl.NumberFormat(locale() === 'en' ? 'en-US' : 'fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatClock(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat(localeTag(), { timeZone, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return locale() === 'en' ? `${get('hour').padStart(2, '0')}:${get('minute')}` : `${Number(get('hour'))}${NBSP}h${NBSP}${get('minute')}`;
}

/** An exact hour, for an axis: "8 h" in French or "8:00". */
export function formatHour(hour: number): string { return locale() === 'en' ? `${hour}:00` : `${hour}${NBSP}h`; }

export function formatDay(date: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
  return new Intl.DateTimeFormat(localeTag(), { timeZone: 'UTC', ...options }).format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
