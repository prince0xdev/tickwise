'use client';

import { Banknote, Bot, CalendarCheck2, Timer } from 'lucide-react';
import { addDays, DEMO_NOW, formatClock, formatDay, formatDuration, formatUsd, t, type TimelinePoint, words } from '@tickwise/core';
import { useCompact } from '@/lib/use-compact';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { change, groupByHour } from '@/lib/view';
import { ActivityChart, DayDial, Donut, Legend, MonthHeat, Spark, TimeTable } from '../charts';
import { Crown } from '../crown';
import { GoalLine } from '../goal';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { Empty, KeyFigures, LinkButton, Loaded, Mark, MoreLink, PageHeader, Panel, PeriodPicker, TOOL_NAMES, type Figure } from '../ui';

const AGAINST = words({ day: 'compared with yesterday', week: 'compared with the 7 days before', month: '', dates: 'compared with the period before' } as const);

export function Home() {
  const { demo } = useSource();
  const compact = useCompact();
  const zone = useTimeZone();
  const choice = usePeriod();
  const { key, period, interval } = choice;
  const state = useData(`home-${period.from}-${period.to}`, async (source) => {
    const month = { from: addDays(period.to, -29), to: period.to };
    const [summary, timeline, projects, languages, costs, goals, today, days, spent, sessions] = await Promise.all([
      source.summary(period), source.timeline(period, interval), source.breakdown(period, 'project'), source.breakdown(period, 'language'),
      source.aiCosts(period, 'tool'), source.goals(), source.today(), source.timeline(month, 'day'), source.aiCosts(month, 'day'), source.sessions({ from: period.to, to: period.to }),
    ]);
    return { key, interval, summary, timeline, projects: projects.items, languages: languages.items, costs, goals, today, days: days.points, spent: spent.items, sessions };
  });
  const long = { day: 'numeric', month: 'long' } as const;

  return (
    <>
      <PageHeader title={period.from === period.to ? <span className="inline-block first-letter:uppercase">{formatDay(period.to)}</span> : t('{0} – {1}', formatDay(period.from, long), formatDay(period.to, long))} action={<PeriodPicker choice={choice} />} />
      <Loaded state={state}>
        {({ summary, timeline, projects, languages, costs, goals, today, days, spent, sessions, ...shown }) => {
          const { totals, previous } = summary;
          if (!totals.human_seconds && !totals.agent_seconds) {
            return (
              <Panel>
                <Empty title={projects.length || today.projects.length ? t('Nothing in this period.') : t('Your dashboard is ready.')} action={<LinkButton href="/device">{t('Connect VS Code')}</LinkButton>}>
                  {t('Install the VS Code extension, connect it, then open a file. Your time shows up here in under a minute.')}
                </Empty>
              </Panel>
            );
          }
          const now = demo ? DEMO_NOW : new Date().toISOString();
          const recent = days.slice(-14);
          const against = previous ? AGAINST[shown.key] : undefined;
          const crowned = compact && shown.key === 'day';
          const figures: Figure[] = [
            { label: t('Your coding time'), icon: <Timer size={18} aria-hidden="true" />, value: formatDuration(totals.human_seconds), delta: change(totals.human_seconds, previous?.human_seconds), note: against || (shown.key === 'month' ? t('over 30 days') : t('over these dates')), chart: <Spark tone="human" values={recent.map((day) => day.human_seconds)} /> },
            { label: t('Agent time'), icon: <Bot size={18} aria-hidden="true" />, value: formatDuration(totals.agent_seconds), delta: change(totals.agent_seconds, previous?.agent_seconds), note: against || t('{0} on the clock', formatDuration(totals.agent_wall_seconds)), chart: <Spark tone="agent" values={recent.map((day) => day.agent_seconds)} /> },
            { label: t('Estimated AI cost'), icon: <Banknote size={18} aria-hidden="true" />, value: formatUsd(totals.ai_cost_usd), delta: change(totals.ai_cost_usd, previous?.ai_cost_usd), note: t('based on tokens, not a bill'), chart: <Spark tone="agent" values={spent.slice(-14).map((item) => item.cost_usd)} /> },
            shown.key === 'day'
              ? { label: t('Your 7-day average'), icon: <CalendarCheck2 size={18} aria-hidden="true" />, value: formatDuration(today.average_human_seconds), note: t('{0} {1} today', formatDuration(Math.abs(totals.human_seconds - today.average_human_seconds)), totals.human_seconds >= today.average_human_seconds ? t('more') : t('less')), chart: <Spark tone="human" values={days.slice(-7).map((day) => day.human_seconds)} /> }
              : { label: t('Average per active day'), icon: <CalendarCheck2 size={18} aria-hidden="true" />, value: formatDuration(summary.daily_average_seconds), note: t('{0} active days{1}', summary.active_days, summary.best_day ? t(', best on {0}', formatDay(summary.best_day, long)) : ''), chart: <Spark tone="human" values={timeline.points.map((day) => day.human_seconds)} /> },
          ];
          return (
            <div key={shown.key} className="grid gap-5">
              {crowned && <DayHero points={timeline.points} zone={zone} now={now} human={totals.human_seconds} agent={totals.agent_seconds} average={today.average_human_seconds} />}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <KeyFigures hero={crowned ? undefined : 'human'} items={crowned ? figures.slice(1) : figures} />
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={4} title={t('Activity')} hint={shown.interval === '15m' ? t('Minutes of work per {0}', crowned ? t('hour') : t('quarter hour')) : t('Hours of work per {0}', shown.interval === 'week' ? t('week') : t('day'))} action={<Legend />}>
                  <ActivityChart points={crowned ? groupByHour(timeline.points, zone) : timeline.points} interval={crowned ? 'hour' : shown.interval} timeZone={zone} now={shown.key === 'day' ? now : undefined} />
                </Panel>
                {crowned ? null : shown.interval === '15m'
                  ? <Panel index={5} title={t('Your day over 24 h')}><DayDial points={timeline.points} timeZone={zone} now={now} value={formatDuration(totals.human_seconds)} /><p className="mt-4 text-center text-sm text-muted">{t('{0}Midnight is at the top.', shown.key === 'day' ? t('The hand points to {0}. ', formatClock(now, zone)) : '')}</p></Panel>
                  : <Panel index={5} title={t('last 30 days')}><MonthHeat points={days} timeZone={zone} /></Panel>}
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={6} title={t('Projects')} action={<MoreLink href="/app/projects">{t('All projects')}</MoreLink>}><TimeTable first={t('Project')} rows={projects.slice(0, 5)} href={(id) => `/app/projects/${id}`} /></Panel>
                <Panel index={7} title={t('Languages')}><Donut rows={languages} unit={t('of coding')} /></Panel>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Panel index={8} title={t('Goals')} action={<MoreLink href="/app/goals">{t('Manage')}</MoreLink>}>
                  {goals.length ? <div className="divide-y divide-border">{goals.slice(0, 3).map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div> : <Empty title={t('No goals.')} action={<LinkButton href="/app/goals" variant="outline">{t('Set your first one')}</LinkButton>}>{t('Aim for coding time, or a cost to stay under.')}</Empty>}
                </Panel>
                <Panel index={9} title={t('Agents today')} action={<MoreLink href="/app/agents">{t('Costs and sessions')}</MoreLink>}>
                  {sessions.length ? (
                    <ul className="divide-y divide-border">
                      {sessions.slice(0, 4).map((session) => (
                        <li key={session.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-glacier"><Bot size={19} aria-hidden="true" /></span>
                          <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-2 font-semibold">{TOOL_NAMES[session.tool]}{session.status === 'active' && <span className="flex items-center gap-1.5 text-sm font-medium text-muted"><span aria-hidden="true" className="pulse size-2 rounded-full bg-agent" />{t('running')}</span>}</p><p className="truncate text-sm text-muted">{session.project ?? t('No project')}, {formatClock(session.started_at, zone)}{session.ended_at && t(' to {0}', formatClock(session.ended_at, zone))}</p></div>
                          <p className="text-right"><strong className="font-semibold">{formatUsd(session.cost_usd)}</strong><span className="block text-sm text-muted">{t('{0} lines', session.lines_changed)}</span></p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-muted">{t('No agent sessions today.{0}', costs.total_usd > 0 && t(' {0} over the period.', formatUsd(costs.total_usd)))}</p>}
                </Panel>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

/** Opening of the home screen on a phone: your real day as a 3D crown, your time in the center. */
function DayHero({ points, zone, now, human, agent, average }: { points: TimelinePoint[]; zone: string; now: string; human: number; agent: number; average: number }) {
  const value = formatDuration(human);
  const gap = human - average;
  return (
    <section aria-label={t('Your day')} className="relative -mx-5 -mt-14 overflow-hidden rounded-b-[2rem] bg-frame pb-9 text-center">
      <div className="relative h-[min(23rem,92vw)]">
        <Crown points={points} timeZone={zone} now={now} close fallback={<div className="absolute inset-x-0 top-6 [--default:#e3dfd3]"><DayDial points={points} timeZone={zone} now={now} value={value} /></div>}>
          <strong className="block whitespace-nowrap text-[clamp(2.5rem,12.5vw,3.25rem)] font-extrabold leading-none tracking-[-0.055em]">{value}</strong><span className="mt-1 block text-[0.9375rem]">{t('of coding')}</span>
        </Crown>
      </div>
      <p className="mt-1 flex justify-center gap-7 text-[0.9375rem] font-semibold"><span className="flex items-center gap-2"><Mark who="human" />{t('You')}</span><span className="flex items-center gap-2"><Mark who="agent" />{t('Agents, {0}', formatDuration(agent))}</span></p>
      {average > 0 && <p className="mt-3 text-muted">{t('{0} {1} than your average', formatDuration(Math.abs(gap)), gap >= 0 ? t('more') : t('less'))}</p>}
    </section>
  );
}
