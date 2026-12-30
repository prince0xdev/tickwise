'use client';

import { t } from '@tickwise/core';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TimelinePoint } from '@tickwise/core';
import { hourOfDay } from '@/lib/view';

type Props = {
  points: TimelinePoint[]; timeZone: string; now: string;
  /** A higher and closer view, to read `children` in the center. */
  close?: boolean; children?: ReactNode;
  /** What shows before the 3D, or in its place. It must show the same data. */
  fallback?: ReactNode;
};

/** A day as a graduated crown: 24 h make one turn, each block is a quarter hour. Turn it with a finger or the mouse. */
export function Crown({ points, timeZone, now, close = false, children, fallback }: Props) {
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
      stop = mountCrown(box, bars, hourOfDay(now, timeZone), () => setReady(true), close);
    }).catch(() => {}); // Without WebGL, the still image stays.
    return () => { gone = true; stop(); };
  }, [points, timeZone, now, close]);

  const fade = `transition-opacity ${fallback ? 'duration-150' : 'duration-500'} ${ready ? 'opacity-0' : ''}`;
  return (
    <div className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {fallback ? <div aria-hidden={ready} className={fade}>{fallback}</div> : <img src="/images/couronne.webp" alt="" className={`absolute inset-0 size-full object-contain ${fade}`} />}
      {/* The text sits under the scene: the blocks pass in front when the crown turns. */}
      {children && ready && <div className="arrive absolute inset-0 grid content-center justify-items-center" style={{ '--i': 4 } as CSSProperties}>{children}</div>}
      <div ref={host} role="img" aria-label={t('Une journée en 3D : une couronne orange graduée sur 24 heures, avec un plot orange par quart d’heure de code et un bloc bleu par quart d’heure d’agent.')} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing" />
    </div>
  );
}
