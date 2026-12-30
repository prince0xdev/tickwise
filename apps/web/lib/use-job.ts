'use client';

import { useEffect, useState } from 'react';
import type { Job } from '@tickwise/core';
import { useSource } from '@/components/providers';

const RUNNING = new Set<Job['status']>(['queued', 'running']);

/** Follows a long job to its end. A network cut doesn't stop it: we ask again. */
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
    // `job` changes with every answer: that is what triggers the next request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, busy, source]);
  return { job, busy, watch: setJob };
}
