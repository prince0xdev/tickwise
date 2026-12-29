import Link from 'next/link';
import type { CSSProperties } from 'react';
import { formatDuration, type BreakdownItem } from '@tickwise/core';

type Row = Pick<BreakdownItem, 'key' | 'label' | 'human_seconds' | 'agent_seconds'> & { note?: string };

/** Des rubans dont la longueur suit le temps. L'orange porte le nom, le bleu double la ligne. */
export function Ribbons({ rows, href, size = 'large', human = 'toi' }: { rows: Row[]; href?: (key: string) => string; size?: 'large' | 'small'; human?: string }) {
  const top = Math.max(1, ...rows.flatMap((row) => [row.human_seconds, row.agent_seconds]));
  const large = size === 'large';
  return (
    <ul className={large ? 'grid gap-7' : 'grid gap-5'}>
      {rows.map((row, index) => {
        const body = (
          <>
            <span className={`relative flex items-center ${large ? 'h-16 sm:h-20' : 'h-11'}`}>
              <span aria-hidden="true" className="tape absolute inset-y-0 left-0 bg-human" style={{ width: `${(row.human_seconds / top) * 100}%`, '--i': index } as CSSProperties} />
              <span className={`relative truncate px-3 font-extrabold tracking-tight ${large ? 'text-[clamp(1.5rem,4vw,2.75rem)] sm:px-5' : 'text-lg'} ${href ? 'group-hover:underline underline-offset-4 decoration-2' : ''}`}>{row.label}</span>
            </span>
            <span aria-hidden="true" className={`tape block bg-agent ${large ? 'h-2.5' : 'h-1.5'}`} style={{ width: `${(row.agent_seconds / top) * 100}%`, '--i': index + 1 } as CSSProperties} />
            <span className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base">
              <span><span className="mono font-bold">{formatDuration(row.human_seconds)}</span> {human}</span>
              <span><span className="mono font-bold">{formatDuration(row.agent_seconds)}</span> agents</span>
              {row.note && <span className="text-muted">{row.note}</span>}
            </span>
          </>
        );
        return <li key={row.key} className="min-w-0">{href ? <Link href={href(row.key)} className="group block">{body}</Link> : body}</li>;
      })}
    </ul>
  );
}

const TINTS = ['#ff5a1f', '#ff8a5c', '#ffb497', '#ffd6c6', '#ebe8dd'];

/** Une seule bande découpée, pour une répartition du temps humain. */
export function Strip({ rows }: { rows: BreakdownItem[] }) {
  const shown = rows.filter((row) => row.human_seconds > 0);
  return (
    <div>
      <div aria-hidden="true" className="flex h-24 w-full sm:h-32">
        {shown.map((row, index) => (
          <span key={row.key} className="tape grid min-w-0 items-end overflow-hidden px-3 pb-2 font-extrabold tracking-tight" style={{ flexGrow: row.human_seconds, flexBasis: 0, background: TINTS[Math.min(index, 4)], '--i': index } as CSSProperties}>
            {row.share >= 0.13 && <span className="truncate text-lg max-sm:hidden sm:text-2xl">{row.label}</span>}
          </span>
        ))}
      </div>
      <dl className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((row, index) => (
          <div key={row.key} className="flex items-center gap-3">
            <span aria-hidden="true" className="h-4 w-4 shrink-0" style={{ background: TINTS[Math.min(index, 4)] }} />
            <dt className="truncate font-semibold">{row.label}</dt><dd className="mono ml-auto whitespace-nowrap sm:ml-0">{formatDuration(row.human_seconds)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
