'use client';

import Link from 'next/link';
import { Button, buttonVariants, Meter, Skeleton, Switch, Tabs, toast } from '@heroui/react';
import { formatPercent, type GoalMetric } from '@tickwise/core';
import type { ComponentProps, ReactNode } from 'react';
import { PERIODS, type PeriodKey } from '@/lib/use-period';

export function Logo({ className = 'h-7' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/tickwise-logo.svg" alt="tickwise" width={886} height={118} className={`w-auto ${className}`} />;
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: 'primary' | 'secondary' | 'tertiary' | 'outline' | 'ghost'; size?: 'sm' | 'md' | 'lg' };
export function LinkButton({ variant = 'primary', size = 'md', className = '', ...props }: LinkButtonProps) {
  return <Link {...props} className={`${buttonVariants({ variant, size })} ${className}`} />;
}

/** Repère de couleur : trait fin orange pour toi, curseur large bleu pour les agents, comme dans le logo. */
export function Mark({ who }: { who: 'human' | 'agent' | 'unknown' }) {
  const look = { human: 'w-1.5 bg-human', agent: 'w-3 bg-agent', unknown: 'unknown w-3' }[who];
  return <span aria-hidden="true" className={`inline-block h-4 shrink-0 ${look}`} />;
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

export function Loading({ label = 'Chargement' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-4 py-6">
      <Skeleton className="h-14 w-2/3" /><Skeleton className="h-14 w-1/2" /><Skeleton className="h-14 w-1/4" />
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
    <div className="grid justify-items-start gap-4 py-10">
      <div aria-hidden="true" className="flex h-10 items-end gap-2 border-b-4 border-human px-2">
        {[18, 18, 36, 18, 18].map((height, index) => <span key={index} className="tick w-1 bg-human" style={{ height, '--i': index * 6 } as React.CSSProperties} />)}
      </div>
      <h3 className="text-2xl">{title}</h3>
      <div className="max-w-[56ch] text-lg text-muted">{children}</div>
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
        {marks.map((mark) => <span key={mark} aria-hidden="true" className="absolute inset-y-0 w-1 -translate-x-1/2 bg-foreground" style={{ left: `${mark}%` }} />)}
      </Meter.Track>
    </Meter>
  );
}
export const metricTone = (metric: GoalMetric) => (metric === 'human_time' ? 'human' : 'agent') as 'human' | 'agent';

export function Toggle({ children, hint, ...props }: Omit<ComponentProps<typeof Switch>, 'children'> & { children: ReactNode; hint?: string }) {
  return (
    <Switch {...props} className="toggle">
      <Switch.Content className="flex w-full items-center justify-between gap-6 py-3">
        <span className="grid gap-0.5"><span className="text-base font-semibold">{children}</span>{hint && <span className="text-sm font-normal text-muted">{hint}</span>}</span>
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
