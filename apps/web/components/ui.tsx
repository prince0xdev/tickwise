'use client';

import Link from 'next/link';
import { Button, buttonVariants, Card, Meter, Skeleton, Switch, Tabs, toast } from '@heroui/react';
import { formatPercent, type AiTool, type GoalMetric } from '@tickwise/core';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { PERIODS, type PeriodKey } from '@/lib/use-period';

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

export function PeriodTabs({ value, onChange }: { value: PeriodKey; onChange: (key: PeriodKey) => void }) {
  return (
    <Tabs selectedKey={value} onSelectionChange={(key) => onChange(key as PeriodKey)} className="w-full sm:w-auto">
      <Tabs.ListContainer>
        <Tabs.List aria-label="Période">
          {Object.entries(PERIODS).map(([key, { label }]) => (
            <Tabs.Tab key={key} id={key} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}

/** Titre d'un écran, avec ses réglages à droite. */
export function PageHeader({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:mb-8">
      <div className="min-w-0"><h1 className="text-[1.75rem] [overflow-wrap:anywhere] first-letter:uppercase sm:text-[2rem]">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>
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
export function Stat({ label, value, note, delta, icon, chart, index = 0 }: { label: string; value: string; note?: ReactNode; delta?: { ratio: number; text: string } | null; icon?: ReactNode; chart?: ReactNode; index?: number }) {
  return (
    <Panel index={index} className="flex flex-col">
      <p className="flex items-center gap-2 text-[0.9375rem] font-medium">{icon}{label}</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1"><strong className="whitespace-nowrap text-[1.625rem] font-extrabold leading-none tracking-[-0.035em] sm:text-[2rem]">{value}</strong>{delta && <span className="rounded-full bg-default px-2 py-0.5 text-sm font-semibold">{delta.text}</span>}</p>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
      {chart && <div className="mt-auto pt-4">{chart}</div>}
    </Panel>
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
