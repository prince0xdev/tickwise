'use client';

import { useEffect, useState } from 'react';
import type { Job } from '@tickwise/core';
import { useSource } from '@/components/providers';

const RUNNING = new Set<Job['status']>(['queued', 'running']);

/** Suit une tâche longue jusqu'à sa fin. Une coupure réseau ne l'arrête pas : on redemande. */
export function useJob(onDone?: () => void) {
  const { source } = useSource();
  const [job, setJob] = useState<Job | null>(null);
  const busy = job !== null && RUNNING.has(job.status);
  useEffect(() => {
    if (!job || !busy) return;
    const timer = setTimeout(async () => {
      const next = await source.request<Job>('GET', `/jobs/${job.id}`).catch(() => ({ ...job }));
      setJob(next);
      if (next.status === 'succeeded') onDone?.();
    }, 700);
    return () => clearTimeout(timer);
    // `job` change à chaque réponse : c'est lui qui relance la demande suivante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, busy, source]);
  return { job, busy, watch: setJob };
}
