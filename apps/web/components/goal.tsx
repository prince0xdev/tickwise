import type { ReactNode } from 'react';
import { formatDay, formatPercent, t } from '@tickwise/core';
import type { GoalWithProgress } from '@/lib/source';
import { formatMetric, goalStatus } from '@/lib/view';
import { Ring } from './charts';
import { Gauge, metricTone } from './ui';

const over = (goal: GoalWithProgress) => goal.direction === 'at_most' && (goal.progress?.ratio ?? 0) > 1;

/** Une ligne d'objectif dans une carte. */
export function GoalLine({ goal }: { goal: GoalWithProgress }) {
  const ratio = goal.progress?.ratio ?? 0;
  return (
    <article className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
      <Ring ratio={ratio} tone={metricTone(goal.metric)} label={t('{0} : {1}', goal.title, formatPercent(ratio))} />
      <div className="min-w-0"><h3 className="text-base leading-snug tracking-tight sm:truncate">{goal.title}</h3><p className={`text-[0.9375rem] ${over(goal) ? 'font-semibold text-danger' : 'text-muted'}`}>{goalStatus(goal, goal.progress)}</p></div>
    </article>
  );
}

/** Une carte d'objectif, avec sa jauge et son action. */
export function GoalCard({ goal, action }: { goal: GoalWithProgress; action?: ReactNode }) {
  const ratio = goal.progress?.ratio ?? 0;
  const { progress } = goal;
  return (
    <article className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4"><h2 className="text-lg leading-snug">{goal.title}</h2>{action}</div>
      <p className="mt-6 text-[2.75rem] font-extrabold leading-none tracking-[-0.04em]">{formatPercent(ratio)}</p>
      <div className="mt-5"><Gauge label={goal.title} ratio={ratio} tone={metricTone(goal.metric)} /></div>
      <p className={`mt-4 font-semibold ${over(goal) ? 'text-danger' : ''}`}>{goalStatus(goal, progress)}</p>
      {progress && <p className="text-[0.9375rem] text-muted">{t('{0} sur {1}, jusqu’au {2}', formatMetric(goal.metric, progress.value), formatMetric(goal.metric, goal.target), formatDay(progress.period_end, { day: 'numeric', month: 'long' }))}</p>}
    </article>
  );
}
