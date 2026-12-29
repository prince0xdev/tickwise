'use client';

import { Banknote, Bot, CalendarCheck2, Timer } from 'lucide-react';
import { addDays, DEMO_NOW, formatClock, formatDay, formatDuration, formatUsd, type TimelinePoint } from '@tickwise/core';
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

const AGAINST = { jour: 'par rapport à hier', semaine: 'par rapport aux 7 jours d’avant', mois: '', dates: 'par rapport à la période d’avant' } as const;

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
      <PageHeader title={period.from === period.to ? <span className="inline-block first-letter:uppercase">{formatDay(period.to)}</span> : `${formatDay(period.from, long)} au ${formatDay(period.to, long)}`} action={<PeriodPicker choice={choice} />} />
      <Loaded state={state}>
        {({ summary, timeline, projects, languages, costs, goals, today, days, spent, sessions, ...shown }) => {
          const { totals, previous } = summary;
          if (!totals.human_seconds && !totals.agent_seconds) {
            return (
              <Panel>
                <Empty title={projects.length || today.projects.length ? 'Rien sur cette période.' : 'Ton tableau de bord est prêt.'} action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>
                  Installe l’extension VS Code, connecte-la, puis ouvre un fichier. Ton temps apparaît ici en moins d’une minute.
                </Empty>
              </Panel>
            );
          }
          const now = demo ? DEMO_NOW : new Date().toISOString();
          const recent = days.slice(-14);
          const against = previous ? AGAINST[shown.key] : undefined;
          const crowned = compact && shown.key === 'jour';
          const figures: Figure[] = [
            { label: 'Ton temps de code', icon: <Timer size={18} aria-hidden="true" />, value: formatDuration(totals.human_seconds), delta: change(totals.human_seconds, previous?.human_seconds), note: against || (shown.key === 'mois' ? 'sur 30 jours' : 'sur ces dates'), chart: <Spark tone="human" values={recent.map((day) => day.human_seconds)} /> },
            { label: 'Temps des agents', icon: <Bot size={18} aria-hidden="true" />, value: formatDuration(totals.agent_seconds), delta: change(totals.agent_seconds, previous?.agent_seconds), note: against || `${formatDuration(totals.agent_wall_seconds)} au calendrier`, chart: <Spark tone="agent" values={recent.map((day) => day.agent_seconds)} /> },
            { label: 'Coût IA estimé', icon: <Banknote size={18} aria-hidden="true" />, value: formatUsd(totals.ai_cost_usd), delta: change(totals.ai_cost_usd, previous?.ai_cost_usd), note: 'calculé avec les tokens, pas une facture', chart: <Spark tone="agent" values={spent.slice(-14).map((item) => item.cost_usd)} /> },
            shown.key === 'jour'
              ? { label: 'Ta moyenne sur 7 jours', icon: <CalendarCheck2 size={18} aria-hidden="true" />, value: formatDuration(today.average_human_seconds), note: `${formatDuration(Math.abs(totals.human_seconds - today.average_human_seconds))} de ${totals.human_seconds >= today.average_human_seconds ? 'plus' : 'moins'} aujourd’hui`, chart: <Spark tone="human" values={days.slice(-7).map((day) => day.human_seconds)} /> }
              : { label: 'Moyenne par jour actif', icon: <CalendarCheck2 size={18} aria-hidden="true" />, value: formatDuration(summary.daily_average_seconds), note: `${summary.active_days} jours actifs${summary.best_day ? `, record le ${formatDay(summary.best_day, long)}` : ''}`, chart: <Spark tone="human" values={timeline.points.map((day) => day.human_seconds)} /> },
          ];
          return (
            <div key={shown.key} className="grid gap-5">
              {crowned && <DayHero points={timeline.points} zone={zone} now={now} human={totals.human_seconds} agent={totals.agent_seconds} average={today.average_human_seconds} />}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <KeyFigures hero={crowned ? undefined : 'human'} items={crowned ? figures.slice(1) : figures} />
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={4} title="Activité" hint={shown.interval === '15m' ? `Minutes de travail par ${crowned ? 'heure' : 'quart d’heure'}` : `Heures de travail par ${shown.interval === 'week' ? 'semaine' : 'jour'}`} action={<Legend />}>
                  <ActivityChart points={crowned ? groupByHour(timeline.points, zone) : timeline.points} interval={crowned ? 'hour' : shown.interval} timeZone={zone} now={shown.key === 'jour' ? now : undefined} />
                </Panel>
                {crowned ? null : shown.interval === '15m'
                  ? <Panel index={5} title="Ta journée sur 24 h"><DayDial points={timeline.points} timeZone={zone} now={now} value={formatDuration(totals.human_seconds)} /><p className="mt-4 text-center text-sm text-muted">{shown.key === 'jour' ? `L’aiguille marque ${formatClock(now, zone)}. ` : ''}Minuit est en haut.</p></Panel>
                  : <Panel index={5} title="30 derniers jours"><MonthHeat points={days} /></Panel>}
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={6} title="Projets" action={<MoreLink href="/app/projets">Tous les projets</MoreLink>}><TimeTable first="Projet" rows={projects.slice(0, 5)} href={(id) => `/app/projets/${id}`} /></Panel>
                <Panel index={7} title="Langages"><Donut rows={languages} unit="de code" /></Panel>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Panel index={8} title="Objectifs" action={<MoreLink href="/app/objectifs">Gérer</MoreLink>}>
                  {goals.length ? <div className="divide-y divide-border">{goals.slice(0, 3).map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div> : <Empty title="Aucun objectif." action={<LinkButton href="/app/objectifs" variant="outline">Fixer le premier</LinkButton>}>Vise un temps de code ou un coût à ne pas dépasser.</Empty>}
                </Panel>
                <Panel index={9} title="Agents aujourd’hui" action={<MoreLink href="/app/agents">Coûts et sessions</MoreLink>}>
                  {sessions.length ? (
                    <ul className="divide-y divide-border">
                      {sessions.slice(0, 4).map((session) => (
                        <li key={session.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-glacier"><Bot size={19} aria-hidden="true" /></span>
                          <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-2 font-semibold">{TOOL_NAMES[session.tool]}{session.status === 'active' && <span className="flex items-center gap-1.5 text-sm font-medium text-muted"><span aria-hidden="true" className="pulse size-2 rounded-full bg-agent" />en cours</span>}</p><p className="truncate text-sm text-muted">{session.project ?? 'Projet masqué'}, {formatClock(session.started_at, zone)}{session.ended_at && ` à ${formatClock(session.ended_at, zone)}`}</p></div>
                          <p className="text-right"><strong className="font-semibold">{formatUsd(session.cost_usd)}</strong><span className="block text-sm text-muted">{session.lines_changed} lignes</span></p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-muted">Aucune session d’agent aujourd’hui.{costs.total_usd > 0 && ` ${formatUsd(costs.total_usd)} sur la période.`}</p>}
                </Panel>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

/** Ouverture de l'accueil sur mobile : ta vraie journée en couronne 3D, ton temps au centre. */
function DayHero({ points, zone, now, human, agent, average }: { points: TimelinePoint[]; zone: string; now: string; human: number; agent: number; average: number }) {
  const value = formatDuration(human);
  const gap = human - average;
  return (
    <section aria-label="Ta journée" className="relative -mx-5 -mt-14 overflow-hidden rounded-b-[2rem] bg-frame pb-9 text-center">
      <div className="relative h-[min(23rem,92vw)]">
        <Crown points={points} timeZone={zone} now={now} close fallback={<div className="absolute inset-x-0 top-6 [--default:#e3dfd3]"><DayDial points={points} timeZone={zone} now={now} value={value} /></div>}>
          <strong className="block whitespace-nowrap text-[clamp(2.5rem,12.5vw,3.25rem)] font-extrabold leading-none tracking-[-0.055em]">{value}</strong><span className="mt-1 block text-[0.9375rem]">de code</span>
        </Crown>
      </div>
      <p className="mt-1 flex justify-center gap-7 text-[0.9375rem] font-semibold"><span className="flex items-center gap-2"><Mark who="human" />Toi</span><span className="flex items-center gap-2"><Mark who="agent" />Agents, {formatDuration(agent)}</span></p>
      {average > 0 && <p className="mt-3 text-muted">{formatDuration(Math.abs(gap))} de {gap >= 0 ? 'plus' : 'moins'} que ta moyenne</p>}
    </section>
  );
}
