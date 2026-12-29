'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { addDays, type Interval, type Period, words } from '@tickwise/core';
import { useSource } from '@/components/providers';

export const PERIODS = words({ jour: { label: 'Aujourd’hui', days: 1 }, semaine: { label: '7 jours', days: 7 }, mois: { label: '30 jours', days: 30 } } as const);
export type PeriodKey = keyof typeof PERIODS;

export type PeriodChoice = PeriodKey | 'dates';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366;

/** Dates libres lues dans l'URL. Tout ce qui est impossible est ramené dans les limites, ou ignoré. */
export function readDates(from: string | null, to: string | null, today: string): Period | null {
  if (!from || !to || !DATE.test(from) || !DATE.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) return null;
  let [start, end] = from <= to ? [from, to] : [to, from];
  if (end > today) end = today;
  if (start > end) start = end;
  if (start < addDays(end, 1 - MAX_DAYS)) start = addDays(end, 1 - MAX_DAYS);
  return { from: start, to: end };
}

/** Un graphique garde au plus une centaine de barres : quarts d'heure, jours, puis semaines. */
export function intervalFor({ from, to }: Period): Interval {
  if (from === to) return '15m';
  return (Date.parse(to) - Date.parse(from)) / 86_400_000 > 92 ? 'week' : 'day';
}

/** La période vit dans l'URL : une vue se partage et se retrouve par son lien. */
export function usePeriod(fallback: PeriodKey = 'jour') {
  const { source } = useSource();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get('periode');
  const today = source.currentDate();
  const dates = readDates(params.get('du'), params.get('au'), today);
  const known: PeriodKey = raw && raw in PERIODS ? (raw as PeriodKey) : fallback;
  const key: PeriodChoice = dates ? 'dates' : known;
  const period: Period = dates ?? { from: addDays(today, 1 - PERIODS[known].days), to: today };
  const set = (change: Record<string, string | null>) => {
    const query = new URLSearchParams(params);
    for (const [name, value] of Object.entries(change)) if (value === null) query.delete(name); else query.set(name, value);
    router.replace(`${pathname}?${query}`, { scroll: false });
  };
  return {
    key, period, today, interval: intervalFor(period), params, set,
    setKey: (next: PeriodKey) => set({ periode: next, du: null, au: null }),
    setDates: ({ from, to }: Period) => set({ periode: null, du: from, au: to }),
  };
}
