import type { ReactNode } from 'react';
import { formatDay, formatPercent } from '@tickwise/core';
import type { GoalWithProgress } from '@/lib/source';
import { formatMetric, goalStatus } from '@/lib/view';
import { Gauge, metricTone } from './ui';

export function GoalRow({ goal, action, large = false }: { goal: GoalWithProgress; action?: ReactNode; large?: boolean }) {
  const ratio = goal.progress?.ratio ?? 0;
  return (
    <article className="grid gap-3">
      <div className="flex items-end justify-between gap-6">
        <h3 className={large ? 'text-[clamp(1.5rem,3vw,2.25rem)]' : 'text-xl'}>{goal.title}</h3>
        <span className={`figure leading-none ${large ? 'text-[clamp(2.5rem,6vw,5rem)]' : 'text-4xl'}`}>{formatPercent(ratio)}</span>
      </div>
      <Gauge label={goal.title} ratio={ratio} tone={metricTone(goal.metric)} />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p><strong>{goalStatus(goal, goal.progress)}</strong>{goal.progress && <span className="text-foreground/75"> <span className="mono">{formatMetric(goal.metric, goal.progress.value)}</span> sur <span className="mono">{formatMetric(goal.metric, goal.target)}</span>{large && `, jusqu’au ${formatDay(goal.progress.period_end, { day: 'numeric', month: 'long' })}`}</span>}</p>
        {action}
      </div>
    </article>
  );
}
