'use client';

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { formatDuration, speakDuration, type Interval, type TimelinePoint } from '@tickwise/core';
import { bandLabel, pointLabel, tickHeights } from '@/lib/view';
import { Mark } from './ui';

/** La règle : une graduation par quart d'heure ou par jour, sur une épaisse bande orange. */
export function Ruler({ points, interval, timeZone, now }: { points: TimelinePoint[]; interval: Interval; timeZone: string; now?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  if (!points.length) return null;

  const count = points.length;
  const heights = tickHeights(points);
  const lastActive = Math.max(0, points.findLastIndex((point) => point.human_seconds + point.agent_seconds > 0));
  const index = Math.min(chosen ?? lastActive, count - 1);
  const point = points[index]!;
  const center = ((index + 0.5) / count) * 100;
  const clock = now ? (Date.parse(now) - Date.parse(points[0]!.start)) / (Date.parse(points[count - 1]!.end) - Date.parse(points[0]!.start)) : -1;

  const follow = (event: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    setChosen(Math.min(count - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * count))));
  };
  const move = (event: KeyboardEvent) => {
    const page = interval === 'day' ? 7 : 4;
    const steps: Record<string, number> = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, PageUp: index + page, PageDown: index - page, Home: 0, End: count - 1 };
    const next = steps[event.key];
    if (event.key === 'Escape') setChosen(null);
    if (next === undefined) return;
    event.preventDefault();
    setChosen(Math.min(count - 1, Math.max(0, next)));
  };

  return (
    <div className="w-full select-none">
      <div
        ref={stage} role="slider" tabIndex={0} aria-label="Règle de la période" aria-orientation="horizontal"
        aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={index}
        aria-valuetext={`${pointLabel(point, interval, timeZone)} : toi ${speakDuration(point.human_seconds)}, agents ${speakDuration(point.agent_seconds)}`}
        onPointerMove={follow} onPointerDown={follow} onPointerLeave={(event) => event.pointerType === 'mouse' && setChosen(null)}
        onKeyDown={move} onFocus={(event) => event.currentTarget.matches(':focus-visible') && setChosen(index)} onBlur={() => setChosen(null)}
        className="ruler relative w-full cursor-crosshair touch-pan-y pt-20"
      >
        <div className="relative flex h-[clamp(11rem,34vh,21rem)] items-end">
          {heights.map((height, position) => {
            const label = bandLabel(points[position]!, position, count, interval, timeZone);
            return (
              <div key={points[position]!.start} className="relative flex h-full min-w-0 flex-1 items-end justify-center gap-[6%]">
                {interval !== 'day' && <span aria-hidden="true" className={`absolute bottom-0 left-0 w-px bg-human ${label ? 'h-7' : 'h-3'}`} />}
                <span className="tick w-[34%] max-w-10 bg-human" style={{ height: `${height.human * 100}%`, '--i': position } as CSSProperties} />
                <span className="tick w-[34%] max-w-10 bg-agent" style={{ height: `${height.agent * 100}%`, '--i': position + 6 } as CSSProperties} />
              </div>
            );
          })}
          {clock > 0 && clock < 1 && (
            <div aria-hidden="true" className="absolute inset-y-0 border-l-2 border-dashed border-foreground/60" style={{ left: `${clock * 100}%` }}>
              <span className={`mono absolute -top-7 whitespace-nowrap ${clock > 0.6 ? 'right-0' : 'left-0'} text-sm`}>maintenant</span>
            </div>
          )}
        </div>

        <div aria-hidden="true" className="relative h-14 overflow-hidden bg-human sm:h-16">
          {points.map((item, position) => {
            const label = bandLabel(item, position, count, interval, timeZone);
            const small = interval === 'day' ? count > 10 && position % 10 !== 0 : Math.round(position / 8) % 2 === 1;
            return (
              <div key={item.start} className="absolute inset-y-0" style={{ left: `${(position / count) * 100}%`, width: `${100 / count}%` }}>
                {position > 0 && <span className={`absolute left-0 top-0 w-0.5 -translate-x-1/2 bg-foreground ${label ? 'h-full' : interval !== 'day' && position % 4 === 0 ? 'h-5' : 'h-2.5'}`} />}
                {label && <span className={`absolute bottom-1.5 left-2.5 whitespace-nowrap text-base font-bold sm:text-lg ${small ? 'max-sm:hidden' : ''} ${count < 10 ? 'max-sm:left-1.5 max-sm:text-xs' : ''}`}>{label}</span>}
              </div>
            );
          })}
        </div>

        {chosen !== null && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute bottom-0 top-20 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${center}%` }} />
            <div aria-hidden="true" className="pointer-events-none absolute top-0 grid w-60 gap-1 bg-foreground px-4 py-2.5 text-background" style={{ left: `clamp(0.5rem, calc(${center}% - 7.5rem), calc(100% - 15.5rem))` }}>
              <span className="text-sm">{pointLabel(point, interval, timeZone)}</span>
              <span className="mono flex justify-between gap-3">
                <span className="flex items-center gap-2"><Mark who="human" />{formatDuration(point.human_seconds)}</span>
                <span className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-3 bg-[#8fe3ff]" />{formatDuration(point.agent_seconds)}</span>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
