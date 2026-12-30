'use client';

import Link from 'next/link';
import { Table } from '@heroui/react';
import { Fragment, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { type BreakdownItem, formatDay, formatDuration, formatPercent, type Interval, localDay, localeTag, speakDuration, t, type TimelinePoint } from '@tickwise/core';
import { axisTop, bandLabel, hourOfDay, pointLabel } from '@/lib/view';
import { Mark } from './ui';

const step = (index: number) => ({ '--i': index }) as CSSProperties;

export function Legend({ human = t('You'), className = '' }: { human?: string; className?: string }) {
  return <p className={`flex items-center gap-4 text-sm text-muted ${className}`}><span className="flex items-center gap-1.5"><Mark who="human" />{human}</span><span className="flex items-center gap-1.5"><Mark who="agent" />{t('Agents')}</span></p>;
}

/** Bars per quarter hour or per day, standing on the orange ruler. Works with a mouse, a finger and the keyboard. */
export function ActivityChart({ points, interval, timeZone, now }: { points: TimelinePoint[]; interval: Interval; timeZone: string; now?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  if (!points.length) return null;

  const count = points.length;
  const top = axisTop(points, interval);
  const lastActive = Math.max(0, points.findLastIndex((point) => point.human_seconds + point.agent_seconds > 0));
  const index = Math.min(chosen ?? lastActive, count - 1);
  const point = points[index]!;
  const center = ((index + 0.5) / count) * 100;
  const start = Date.parse(points[0]!.start);
  const clock = now ? (Date.parse(now) - start) / (Date.parse(points[count - 1]!.end) - start) : -1;

  const follow = (event: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    setChosen(Math.min(count - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * count))));
  };
  const move = (event: KeyboardEvent) => {
    const page = interval === 'day' ? 7 : 4;
    const steps: Record<string, number> = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, PageUp: index + page, PageDown: index - page, Home: 0, End: count - 1 };
    if (event.key === 'Escape') setChosen(null);
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(Math.min(count - 1, Math.max(0, next)));
  };

  return (
    <div className="grid select-none grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2">
      <div aria-hidden="true" className="relative h-60 text-right text-xs text-muted sm:h-72">
        {[1, 2 / 3, 1 / 3].map((level) => <span key={level} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - level) * 100}%` }}>{interval === '15m' || (interval === 'hour' && top <= 3600) ? `${Math.round((top / 60) * level)} min` : `${(Math.round((top / 3600) * level * 10) / 10).toLocaleString(localeTag())} h`}</span>)}
      </div>
      <div
        ref={stage} role="slider" tabIndex={0} aria-label={t('Activity over the period')} aria-orientation="horizontal"
        aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={index}
        aria-valuetext={t('{0}: you {1}, agents {2}', pointLabel(point, interval, timeZone), speakDuration(point.human_seconds), speakDuration(point.agent_seconds))}
        onPointerMove={follow} onPointerDown={follow} onPointerLeave={(event) => event.pointerType === 'mouse' && setChosen(null)}
        onKeyDown={move} onFocus={(event) => event.currentTarget.matches(':focus-visible') && setChosen(index)} onBlur={() => setChosen(null)}
        className="ruler relative cursor-crosshair touch-pan-y"
      >
        <div className="relative flex h-60 items-end sm:h-72">
          {[0, 1 / 3, 2 / 3].map((level) => <span key={level} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: `${level * 100}%` }} />)}
          {chosen !== null && <span aria-hidden="true" className="absolute inset-y-0 rounded-md bg-foreground/5" style={{ left: `${(index / count) * 100}%`, width: `${100 / count}%` }} />}
          {points.map((item, position) => (
            <div key={item.start} className="relative flex h-full min-w-0 flex-1 items-end justify-center gap-px sm:gap-0.5">
              <span className="tick w-[36%] max-w-7 rounded-t-[4px] bg-human" style={{ height: `${Math.min(1, item.human_seconds / top) * 100}%`, ...step(position) }} />
              <span className="tick w-[36%] max-w-7 rounded-t-[4px] bg-agent" style={{ height: `${Math.min(1, item.agent_seconds / top) * 100}%`, ...step(position + 6) }} />
            </div>
          ))}
          {clock > 0 && clock < 1 && <span aria-hidden="true" className="absolute inset-y-0 border-l-2 border-dashed border-foreground/40" style={{ left: `${clock * 100}%` }}><span className={`absolute top-0 whitespace-nowrap rounded-md bg-white px-1.5 text-xs text-muted ${clock > 0.8 ? 'right-1' : 'left-1'}`}>{t('now')}</span></span>}
          {chosen !== null && (
            <div className="pointer-events-none absolute -top-3 z-10 w-max -translate-x-1/2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm shadow-lg" style={{ left: `clamp(5.5rem, ${center}%, calc(100% - 5.5rem))` }}>
              <p className="font-semibold first-letter:uppercase">{pointLabel(point, interval, timeZone)}</p>
              <p className="mt-1 flex items-center gap-2"><Mark who="human" />{t('You')}<span className="ml-auto pl-5 font-bold">{formatDuration(point.human_seconds)}</span></p>
              <p className="flex items-center gap-2"><Mark who="agent" />{t('Agents')}<span className="ml-auto pl-5 font-bold">{formatDuration(point.agent_seconds)}</span></p>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="relative h-9 overflow-hidden rounded-b-lg bg-human">
          {points.map((item, position) => {
            const label = bandLabel(item, position, count, interval, timeZone);
            const crowded = interval === 'day' || interval === 'week' ? count > 10 && position % (2 * Math.ceil(count / 8)) !== 0 : interval === '15m' && Math.round(position / 8) % 2 === 1;
            return (
              <div key={item.start} className="absolute inset-y-0" style={{ left: `${(position / count) * 100}%`, width: `${100 / count}%` }}>
                {position > 0 && <span className={`absolute left-0 top-0 w-px bg-foreground ${label ? 'h-4' : 'h-2'}`} />}
                {label && <span className={`absolute bottom-1 left-1.5 whitespace-nowrap text-[0.8125rem] font-bold ${crowded ? 'max-sm:hidden' : ''} ${count < 10 ? '' : ''}`}>{count < 10 ? <>{label.split(' ')[0]}<span className="max-sm:hidden"> {label.split(' ').slice(1).join(' ')}</span></> : label}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const polar = (radius: number, hour: number) => { const angle = (hour / 24) * 2 * Math.PI - Math.PI / 2; return [100 + radius * Math.cos(angle), 100 + radius * Math.sin(angle)] as const; };
const arc = (radius: number, from: number, to: number) => { const [x1, y1] = polar(radius, from); const [x2, y2] = polar(radius, to); return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${radius} ${radius} 0 ${to - from > 12 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`; };

/** The day on a 24 h dial: your time outside, the agents' inside. */
export function DayDial({ points, timeZone, now, value }: { points: TimelinePoint[]; timeZone: string; now: string; value: string }) {
  const current = hourOfDay(now, timeZone);
  const [hx, hy] = polar(90, current);
  const [ix, iy] = polar(50, current);
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={t('The day as a dial. {0} of coding.', value)} className="mx-auto block w-full max-w-[17rem]">
      <circle cx="100" cy="100" r="78" fill="none" stroke="var(--default)" strokeWidth="15" /><circle cx="100" cy="100" r="60" fill="none" stroke="var(--default)" strokeWidth="9" />
      {points.map((point) => {
        const from = hourOfDay(point.start, timeZone);
        const shape = (seconds: number, radius: number, color: string, width: number) => seconds > 0 && <path d={arc(radius, from, from + 0.25)} fill="none" stroke={color} strokeWidth={width} opacity={0.35 + 0.65 * Math.min(1, seconds / 900)} />;
        return <g key={point.start}>{shape(point.human_seconds, 78, 'var(--human)', 15)}{shape(point.agent_seconds, 60, 'var(--agent)', 9)}</g>;
      })}
      {Array.from({ length: 24 }, (_, hour) => { const [x1, y1] = polar(88, hour); const [x2, y2] = polar(hour % 6 ? 91 : 94, hour); return <line key={hour} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--foreground)" strokeWidth={hour % 6 ? 0.7 : 1.6} opacity={hour % 6 ? 0.4 : 1} />; })}
      <line x1={ix} y1={iy} x2={hx} y2={hy} stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round" />
      <text x="100" y="103" textAnchor="middle" fontSize="23" fontWeight="800" letterSpacing="-0.8" fill="var(--foreground)">{value}</text>
      <text x="100" y="118" textAnchor="middle" fontSize="9.5" fill="var(--muted)">{t('of coding')}</text>
    </svg>
  );
}

const HEAT = ['var(--default)', '#ffd9c9', '#ffb193', '#ff8656', '#ff5a1f'];

/** Thirty days as squares: the fuller the orange, the longer the day. */
export function MonthHeat({ points, timeZone }: { points: TimelinePoint[]; timeZone: string }) {
  const dayOf = (point: TimelinePoint) => localDay(point.start, timeZone);
  const [hover, setHover] = useState<TimelinePoint | null>(null);
  const top = Math.max(1, ...points.map((point) => point.human_seconds));
  const lead = points[0] ? (new Date(`${dayOf(points[0])}T12:00Z`).getUTCDay() + 6) % 7 : 0;
  const shown = hover ?? points.reduce((best, point) => (point.human_seconds > best.human_seconds ? point : best), points[0]!);
  return (
    <div>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted">{Array.from({ length: 7 }, (_, index) => <span key={index}>{formatDay(`2024-01-0${index + 1}`, { weekday: 'narrow' })}</span>)}</div>
      <ul className="mt-1.5 grid grid-cols-7 gap-1.5" onPointerLeave={() => setHover(null)}>
        {Array.from({ length: lead }, (_, index) => <li key={`vide-${index}`} aria-hidden="true" />)}
        {points.map((point, index) => {
          const level = point.human_seconds ? Math.min(4, 1 + Math.floor((point.human_seconds / top) * 3.99)) : 0;
          return <li key={point.start} onPointerEnter={() => setHover(point)} className="arrive h-8 rounded-md transition-transform hover:scale-110" style={{ background: HEAT[level], ...step(index / 3) }}><span className="sr-only">{t('{0}: {1}', formatDay(dayOf(point)), speakDuration(point.human_seconds))}</span></li>;
        })}
      </ul>
      <p className="mt-4 flex items-baseline justify-between gap-3 text-sm"><span className="text-muted">{hover ? formatDay(dayOf(shown)) : t('The longest, {0}', formatDay(dayOf(shown), { weekday: 'short', day: 'numeric', month: 'short' }))}</span><strong className="">{formatDuration(shown.human_seconds)}</strong></p>
    </div>
  );
}

/** Small curve of a figure card. The detail is in the main chart. */
export function Spark({ values, tone }: { values: number[]; tone: 'human' | 'agent' }) {
  const id = useId();
  if (values.length < 2) return null;
  const top = Math.max(1e-9, ...values);
  const spots = values.map((value, index) => [(index / (values.length - 1)) * 100, 29 - (value / top) * 26] as const);
  const line = spots.map(([x, y], index) => {
    if (!index) return `M${x} ${y.toFixed(1)}`;
    const [px, py] = spots[index - 1]!;
    const middle = (px + x) / 2;
    return `C${middle.toFixed(1)} ${py.toFixed(1)} ${middle.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');
  const color = tone === 'human' ? 'var(--human)' : 'var(--agent)';
  return (
    <svg aria-hidden="true" viewBox="0 0 100 30" preserveAspectRatio="none" className="reveal block h-11 w-full overflow-visible">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line}L100 30L0 30Z`} fill={`url(#${id})`} /><path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

// Order checked for color blindness. Neither orange nor blue: these two say who works.
const SLICES = ['#1f9d6b', '#d99a00', '#c2417c', '#6a5acd', '#b9b6aa'];

/** A ring with its total in the center. Beyond four parts, the rest is grouped. */
export function Donut({ rows, unit }: { rows: BreakdownItem[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const sorted = rows.filter((row) => row.human_seconds > 0).sort((a, b) => b.human_seconds - a.human_seconds);
  const rest = sorted.slice(4).reduce((sum, row) => sum + row.human_seconds, 0);
  const slices = [...sorted.slice(0, 4).map((row) => ({ label: row.label, seconds: row.human_seconds })), ...(rest ? [{ label: t('Others'), seconds: rest }] : [])];
  const total = slices.reduce((sum, slice) => sum + slice.seconds, 0);
  if (!total) return <p className="text-muted">{t('Nothing in this period.')}</p>;
  const focus = hover === null ? null : slices[hover]!;
  let turn = 0;
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[10rem_1fr] xl:grid-cols-1" onPointerLeave={() => setHover(null)}>
      <svg viewBox="0 0 120 120" aria-hidden="true" className="mx-auto w-40 -rotate-90">
        {slices.map((slice, index) => {
          const share = slice.seconds / total;
          const offset = turn;
          turn += share;
          return <circle key={slice.label} cx="60" cy="60" r="47" fill="none" stroke={SLICES[index === 4 ? 4 : index]} strokeWidth={hover === index ? 18 : 14} strokeDasharray={`${Math.max(0.004, share - (slices.length > 1 ? 0.012 : 0))} 1`} strokeDashoffset={-offset} pathLength={1} className="transition-[stroke-width] duration-200" onPointerEnter={() => setHover(index)} />;
        })}
        <g transform="rotate(90 60 60)"><text x="60" y="61" textAnchor="middle" fontSize="15" fontWeight="800" letterSpacing="-0.4" fill="var(--foreground)">{focus ? formatPercent(focus.seconds / total) : formatDuration(total)}</text><text x="60" y="74" textAnchor="middle" fontSize="8.5" fill="var(--muted)">{focus ? focus.label : unit}</text></g>
      </svg>
      <dl className="grid gap-2.5 text-[0.9375rem]">
        {slices.map((slice, index) => <div key={slice.label} onPointerEnter={() => setHover(index)} className="flex items-center gap-2.5"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: SLICES[index] }} /><dt className="truncate">{slice.label}</dt><dd className="ml-auto whitespace-nowrap"><strong className="font-semibold">{formatDuration(slice.seconds)}</strong><span className="ml-2 inline-block w-10 text-right text-muted">{formatPercent(slice.seconds / total)}</span></dd></div>)}
      </dl>
    </div>
  );
}

/** A long path breaks after a slash, not in the middle of a word. */
const Name = ({ children }: { children: string }) => children.split('/').map((part, index) => <Fragment key={index}>{index > 0 && <>/<wbr /></>}{part}</Fragment>);

type Row = Pick<BreakdownItem, 'key' | 'label' | 'human_seconds' | 'agent_seconds'> & { note?: string; color?: string | null };

/** Time table: a double bar per row, then the figures. */
export function TimeTable({ rows, first, href, human = t('You'), note }: { rows: Row[]; first: string; href?: (key: string) => string; human?: string; note?: string }) {
  const top = Math.max(1, ...rows.flatMap((row) => [row.human_seconds, row.agent_seconds]));
  // On a phone, each row becomes a small block.
  return (
    <Table variant="secondary" className="plain-table">
      <Table.Content aria-label={t('Time by {0}', first.toLowerCase())} className="table-fixed max-sm:block">
        <Table.Header className="max-sm:sr-only">
          <Table.Column isRowHeader className="sm:w-[30%]">{first}</Table.Column><Table.Column><span className="sr-only">{t('Share')}</span></Table.Column>
          {note ? <Table.Column className="w-32 max-md:hidden">{note}</Table.Column> : null}
          <Table.Column className="text-right sm:w-24">{human}</Table.Column><Table.Column className="text-right sm:w-24">{t('Agents')}</Table.Column>
        </Table.Header>
        <Table.Body className="max-sm:block">
          {rows.map((row, index) => (
            <Table.Row id={row.key} key={row.key} textValue={row.label} className="group relative max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-baseline max-sm:gap-x-4 max-sm:gap-y-2.5 max-sm:py-5 max-sm:first:pt-0 max-sm:last:pb-0">
              <Table.Cell className="font-semibold max-sm:text-[1.0625rem] max-sm:[overflow-wrap:anywhere] sm:truncate sm:pr-3">{row.color && <span aria-hidden="true" className="mr-2.5 inline-block size-2.5 rounded-[3px]" style={{ background: row.color }} />}{href ? <Link href={href(row.key)} title={row.label} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline"><Name>{row.label}</Name></Link> : <span title={row.label}><Name>{row.label}</Name></span>}</Table.Cell>
              <Table.Cell className="max-sm:order-2 max-sm:col-span-2 sm:pr-8"><span aria-hidden="true" className="tape block h-2.5 rounded-full bg-human" style={{ width: `${(row.human_seconds / top) * 100}%`, ...step(index) }} /><span aria-hidden="true" className="tape mt-1 block h-1.5 rounded-full bg-agent" style={{ width: `${(row.agent_seconds / top) * 100}%`, ...step(index + 1) }} /></Table.Cell>
              {note ? <Table.Cell className="truncate text-muted max-md:hidden">{row.note}</Table.Cell> : null}
              <Table.Cell className="whitespace-nowrap text-right font-semibold max-sm:order-1 max-sm:text-xl max-sm:font-extrabold max-sm:tracking-[-0.03em]">{formatDuration(row.human_seconds)}</Table.Cell>
              <Table.Cell className="whitespace-nowrap text-muted max-sm:order-3 max-sm:col-span-2 max-sm:text-sm sm:text-right">{formatDuration(row.agent_seconds)}<span aria-hidden="true" className="sm:hidden">{t(' of agents')}</span></Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Content>
    </Table>
  );
}

/** Progress ring of a goal. */
export function Ring({ ratio, tone, label }: { ratio: number; tone: 'human' | 'agent'; label: string }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={label} className="size-16 shrink-0">
      <circle cx="32" cy="32" r="27" fill="none" stroke="var(--default)" strokeWidth="7" />
      {ratio > 0 && <circle cx="32" cy="32" r="27" fill="none" stroke={tone === 'human' ? 'var(--human)' : 'var(--agent)'} strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray={`${Math.min(1, ratio)} 1`} transform="rotate(-90 32 32)" />}
      <text x="32" y="36.5" textAnchor="middle" fontSize="13" fontWeight="800" letterSpacing="-0.3" fill="var(--foreground)">{Math.round(ratio * 100)}%</text>
    </svg>
  );
}
