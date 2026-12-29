'use client';

import { useEffect, useRef, useState } from 'react';
import type { TimelinePoint } from '@tickwise/core';
import { hourOfDay } from '@/lib/view';

type Props = { points: TimelinePoint[]; timeZone: string; now: string };

/** La journée d'exemple en couronne graduée : 24 h font un tour, chaque plot est un quart d'heure. */
export function Crown({ points, timeZone, now }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const box = host.current;
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stop = () => {};
    let gone = false;
    void import('./crown-scene').then(({ mountCrown }) => {
      if (gone) return;
      const bars = points.map((point) => ({ hour: hourOfDay(point.start, timeZone), human: point.human_seconds / 900, agent: point.agent_seconds / 900 }));
      stop = mountCrown(box, bars, hourOfDay(now, timeZone), () => setReady(true));
    }).catch(() => {}); // Sans WebGL, l'image fixe reste.
    return () => { gone = true; stop(); };
  }, [points, timeZone, now]);

  return (
    <div className="absolute inset-0" role="img" aria-label="Une journée en 3D : une couronne orange graduée sur 24 heures, avec un plot orange par quart d’heure de code et un bloc bleu par quart d’heure d’agent.">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/couronne.webp" alt="" className={`absolute inset-0 size-full object-contain transition-opacity duration-500 ${ready ? 'opacity-0' : ''}`} />
      <div ref={host} aria-hidden="true" className="absolute inset-0" />
    </div>
  );
}
