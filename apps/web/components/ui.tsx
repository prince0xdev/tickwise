'use client';

import Link from 'next/link';
import { Button, buttonVariants, Card, Meter, Popover, Skeleton, Switch, Tabs, toast } from '@heroui/react';
import { CalendarRange } from 'lucide-react';
import { formatDay, formatPercent, type AiTool, type GoalMetric } from '@tickwise/core';
import { useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { useCompact } from '@/lib/use-compact';
import { PERIODS, type PeriodKey, type usePeriod } from '@/lib/use-period';

export function Logo({ className = 'h-7' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/tickwise-logo.svg" alt="tickwise" width={886} height={118} className={`w-auto ${className}`} />;
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: 'primary' | 'secondary' | 'tertiary' | 'outline' | 'ghost'; size?: 'sm' | 'md' | 'lg' };
export function LinkButton({ variant = 'primary', size = 'md', className = '', ...props }: LinkButtonProps) {
  return <Link {...props} className={`${buttonVariants({ variant, size })} ${className}`} />;
}

export const TOOL_NAMES: Record<AiTool, string> = { claude_code: 'Claude Code', codex: 'Codex', cursor: 'Cursor', copilot: 'Copilot', other: 'Autre agent' };

/** Repère de couleur : trait fin orange pour toi, curseur large bleu pour les agents, comme dans le logo. */
export function Mark({ who }: { who: 'human' | 'agent' | 'unknown' }) {
  const look = { human: 'w-1 bg-human', agent: 'w-2.5 bg-agent', unknown: 'unknown w-2.5' }[who];
  return <span aria-hidden="true" className={`inline-block h-3.5 shrink-0 rounded-[2px] ${look}`} />;
}

type PeriodPickerProps = Pick<ReturnType<typeof usePeriod>, 'key' | 'period' | 'today' | 'setKey' | 'setDates'>;
/** Trois périodes courantes, et des dates libres. */
export function PeriodPicker({ choice }: { choice: PeriodPickerProps }) {
  const { key, period, today, setKey, setDates } = choice;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(period);
  const short = (date: string) => formatDay(date, { day: 'numeric', month: 'short', ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) });
  const free = key === 'dates';
  const ready = draft.from !== '' && draft.to !== '' && draft.from <= draft.to && draft.to <= today;
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <Tabs selectedKey={free ? 'aucune' : key} onSelectionChange={(next) => next && setKey(next as PeriodKey)} className="min-w-0 flex-1 sm:flex-none">
        <Tabs.ListContainer>
          <Tabs.List aria-label="Période">
            {Object.entries(PERIODS).map(([id, { label }]) => (
              <Tabs.Tab key={id} id={id} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
      <Popover isOpen={open} onOpenChange={(value) => { setOpen(value); if (value) setDraft(period); }}>
        <Button variant={free ? 'primary' : 'outline'} aria-label={free ? `Dates : du ${short(period.from)} au ${short(period.to)}` : 'Choisir des dates'} className="shrink-0 whitespace-nowrap max-sm:px-3"><CalendarRange size={18} aria-hidden="true" /><span className="max-sm:sr-only">{free ? `${short(period.from)} au ${short(period.to)}` : 'Dates'}</span></Button>
        <Popover.Content placement="bottom end" className="w-72">
          <Popover.Dialog className="p-5">
            <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (ready) { setDates(draft); setOpen(false); } }}>
              <DateInput label="Du" value={draft.from} max={draft.to || today} onChange={(from) => setDraft({ ...draft, from })} />
              <DateInput label="Au" value={draft.to} min={draft.from} max={today} onChange={(to) => setDraft({ ...draft, to })} />
              <Button type="submit" fullWidth isDisabled={!ready}>Voir ces dates</Button>
              <p className="text-sm text-muted">Un an au plus à la fois.</p>
            </form>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    </div>
  );
}

/** Le calendrier du système : le plus simple au doigt, et déjà accessible. */
export function DateInput({ label, value, onChange, ...limits }: { label: string; value: string; onChange: (value: string) => void; min?: string; max?: string }) {
  return <label className="grid gap-1.5 text-[0.9375rem] font-medium text-foreground">{label}<input type="date" aria-label={label || 'Jour'} required value={value} onChange={(event) => onChange(event.target.value)} {...limits} className="input w-full" /></label>;
}

/** Titre d'un écran, avec ses réglages à droite. Sur mobile, il prolonge la barre du haut. */
export function PageHeader({ title, children, action, back }: { title: ReactNode; children?: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-6 max-lg:-mx-5 max-lg:-mt-8 max-lg:rounded-b-[2rem] max-lg:bg-frame max-lg:px-5 max-lg:pb-8 max-lg:pt-5 max-lg:sm:-mx-6 max-lg:sm:px-6 lg:mb-8">
      <div className="min-w-0">{back}<h1 className="text-[2.375rem] tracking-[-0.035em] [overflow-wrap:anywhere] lg:text-[2rem] lg:tracking-[-0.025em]">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>
      {action}
    </div>
  );
}

/** Carte du tableau de bord. */
export function Panel({ title, hint, action, children, className = '', index = 0 }: { title?: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; index?: number }) {
  return (
    <Card render={(props) => <section {...props} />} className={`panel arrive min-w-0 ${className}`} style={{ '--i': index } as CSSProperties}>
      {title && <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2"><div className="min-w-0"><h2 className="text-lg leading-snug tracking-[-0.015em]">{title}</h2>{hint && <p className="mt-0.5 max-w-[62ch] text-[0.9375rem] text-muted">{hint}</p>}</div>{action}</div>}
      {children}
    </Card>
  );
}
export const MoreLink = (props: ComponentProps<typeof Link>) => <Link {...props} className="shrink-0 rounded-md text-[0.9375rem] font-semibold underline decoration-border decoration-2 underline-offset-4 hover:decoration-human" />;

/** Un chiffre clé, sa variation et sa petite courbe. */
export interface Figure { label: string; value: string; note?: ReactNode; delta?: { ratio: number; text: string } | null; icon?: ReactNode; chart?: ReactNode }
export function Stat({ label, value, note, delta, icon, chart, index = 0 }: Figure & { index?: number }) {
  return (
    <Panel index={index} className="flex flex-col">
      <p className="flex items-center gap-2 text-[0.9375rem] font-medium">{icon}{label}</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1"><strong className="whitespace-nowrap text-[1.625rem] font-extrabold leading-none tracking-[-0.035em] sm:text-[2rem]">{value}</strong>{delta && <span className="rounded-full bg-default px-2 py-0.5 text-sm font-semibold">{delta.text}</span>}</p>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
      {chart && <div className="mt-auto pt-4">{chart}</div>}
    </Panel>
  );
}

/**
 * Les chiffres clés d'un écran. Une carte chacun sur ordinateur.
 * Sur mobile : le premier en très grand sur un aplat, les autres en lignes aérées.
 */
export function KeyFigures({ items, hero }: { items: Figure[]; hero?: 'human' | 'agent' }) {
  const compact = useCompact();
  if (!compact) return <>{items.map((item, index) => <Stat key={item.label} index={index} {...item} />)}</>;
  const first = hero ? items[0] : undefined;
  const rows = first ? items.slice(1) : items;
  return (
    <>
      {first && (
        <section className={`arrive relative overflow-hidden rounded-[1.75rem] px-6 pb-10 pt-6 ${hero === 'human' ? 'bg-human' : 'bg-glacier'}`}>
          <h2 className="text-base font-semibold tracking-normal">{first.label}</h2>
          <p className="mt-3 whitespace-nowrap text-[clamp(3.25rem,17vw,4.25rem)] font-extrabold leading-none tracking-[-0.055em]">{first.value}</p>
          <p className="mt-3 max-w-[30ch] text-[0.9375rem]">{first.delta && <strong>{first.delta.text} </strong>}{first.note}</p>
          {first.chart && <div className="-mx-6 mt-6 [--human:var(--foreground)]">{first.chart}</div>}
          <span aria-hidden="true" className="ruler-marks absolute inset-x-0 bottom-0 h-4" />
        </section>
      )}
      <Panel index={1} className="!py-2">
        <dl className="divide-y divide-border">
          {rows.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-5 py-5">
              <div className="min-w-0"><dt className="font-semibold">{item.label}</dt>{item.note && <dd className="mt-1 text-sm text-muted">{item.note}</dd>}</div>
              <dd className="shrink-0 text-right"><strong className="block text-[1.625rem] font-extrabold leading-none tracking-[-0.04em]">{item.value}</strong>{item.delta && <span className="mt-1.5 block text-sm text-muted">{item.delta.text}</span>}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  );
}

export function Loading({ label = 'Chargement' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-40 rounded-2xl" />)}<Skeleton className="h-80 rounded-2xl sm:col-span-2 xl:col-span-4" />
    </div>
  );
}

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-4 py-8">
      <p className="max-w-[60ch] text-lg"><strong>Les données n’ont pas pu être chargées.</strong> {error.message}</p>
      <Button variant="outline" onPress={retry}>Réessayer</Button>
    </div>
  );
}

/** Affiche le contenu dès qu'il existe, même pendant un rechargement. */
export function Loaded<T>({ state, children }: { state: { data?: T; error?: Error; reload: () => void }; children: (data: T) => ReactNode }) {
  if (state.error) return <LoadError error={state.error} retry={state.reload} />;
  if (state.data === undefined) return <Loading />;
  return <>{children(state.data)}</>;
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 px-4 py-12 text-center">
      <div aria-hidden="true" className="mb-2 flex h-12 items-end gap-2 rounded-b-md border-b-8 border-human px-3">
        {[18, 18, 34, 18, 18].map((height, index) => <span key={index} className="tick w-1 rounded-t bg-human" style={{ height, '--i': index * 6 } as CSSProperties} />)}
      </div>
      <h3 className="text-xl">{title}</h3>
      <div className="max-w-[48ch] text-muted">{children}</div>
      {action}
    </div>
  );
}

/** Jauge graduée tous les dixièmes. */
export function Gauge({ label, ratio, tone, marks = [] }: { label: string; ratio: number; tone: 'human' | 'agent'; marks?: number[] }) {
  return (
    <Meter aria-label={label} value={Math.min(100, ratio * 100)} valueLabel={formatPercent(ratio)} className="block">
      <Meter.Track className="gauge">
        <Meter.Fill className={`tape ${tone === 'human' ? 'bg-human' : 'bg-agent'}`} />
        {marks.map((mark) => <span key={mark} aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${mark}%` }} />)}
      </Meter.Track>
    </Meter>
  );
}
export const metricTone = (metric: GoalMetric) => (metric === 'human_time' ? 'human' : 'agent') as 'human' | 'agent';

export function Toggle({ children, hint, ...props }: Omit<ComponentProps<typeof Switch>, 'children'> & { children: ReactNode; hint?: string }) {
  return (
    <Switch {...props} className="toggle">
      <Switch.Content className="flex w-full items-center justify-between gap-6 py-3">
        <span className="grid gap-0.5"><span className="text-[0.9375rem] font-semibold">{children}</span>{hint && <span className="text-sm font-normal text-muted">{hint}</span>}</span>
        <Switch.Control><Switch.Thumb /></Switch.Control>
      </Switch.Content>
    </Switch>
  );
}

/** Lance une écriture et montre l'échec. Renvoie `true` si tout s'est bien passé. */
export async function attempt(action: () => Promise<unknown>, success?: string): Promise<boolean> {
  try {
    await action();
    if (success) toast.success(success);
    return true;
  } catch (cause) {
    toast.danger('Le changement n’a pas été enregistré', { description: cause instanceof Error ? cause.message : 'Réessaie dans un instant.' });
    return false;
  }
}
