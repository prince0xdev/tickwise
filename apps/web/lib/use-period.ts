'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { addDays, type Interval, type Period } from '@tickwise/core';
import { useSource } from '@/components/providers';

export const PERIODS = { jour: { label: 'Aujourd’hui', days: 1 }, semaine: { label: '7 jours', days: 7 }, mois: { label: '30 jours', days: 30 } } as const;
export type PeriodKey = keyof typeof PERIODS;

/** La période vit dans l'URL : une vue se partage et se retrouve par son lien. */
export function usePeriod(fallback: PeriodKey = 'jour') {
  const { source } = useSource();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get('periode');
  const key: PeriodKey = raw && raw in PERIODS ? (raw as PeriodKey) : fallback;
  const to = source.currentDate();
  const period: Period = { from: addDays(to, 1 - PERIODS[key].days), to };
  const interval: Interval = key === 'jour' ? '15m' : 'day';

  const setKey = (next: PeriodKey) => {
    const query = new URLSearchParams(params);
    query.set('periode', next);
    router.replace(`${pathname}?${query}`, { scroll: false });
  };
  return { key, period, interval, setKey };
}
