'use client';

import { Banknote, Bot, CalendarCheck2, Timer } from 'lucide-react';
import { addDays, DEMO_NOW, formatClock, formatDay, formatDuration, formatUsd } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { change } from '@/lib/view';
import { ActivityChart, DayDial, Donut, Legend, MonthHeat, Spark, TimeTable } from '../charts';
import { GoalLine } from '../goal';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { Empty, LinkButton, Loaded, MoreLink, PageHeader, Panel, PeriodTabs, Stat, TOOL_NAMES } from '../ui';

const AGAINST = { jour: 'par rapport à hier', semaine: 'par rapport aux 7 jours d’avant', mois: '' } as const;

export function Home() {
  const { demo } = useSource();
  const zone = useTimeZone();
  const { key, period, interval, setKey } = usePeriod();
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
      <PageHeader title={key === 'jour' ? <span className="inline-block first-letter:uppercase">{formatDay(period.to)}</span> : `${formatDay(period.from, long)} au ${formatDay(period.to, long)}`} action={<PeriodTabs value={key} onChange={setKey} />} />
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
          return (
            <div key={shown.key} className="grid gap-4 lg:gap-5">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-5 xl:grid-cols-4">
                <Stat index={0} label="Ton temps de code" icon={<Timer size={18} aria-hidden="true" />} value={formatDuration(totals.human_seconds)} delta={change(totals.human_seconds, previous?.human_seconds)} note={against ?? 'sur 30 jours'} chart={<Spark tone="human" values={recent.map((day) => day.human_seconds)} />} />
                <Stat index={1} label="Temps des agents" icon={<Bot size={18} aria-hidden="true" />} value={formatDuration(totals.agent_seconds)} delta={change(totals.agent_seconds, previous?.agent_seconds)} note={against ?? `${formatDuration(totals.agent_wall_seconds)} au calendrier`} chart={<Spark tone="agent" values={recent.map((day) => day.agent_seconds)} />} />
                <Stat index={2} label="Coût IA estimé" icon={<Banknote size={18} aria-hidden="true" />} value={formatUsd(totals.ai_cost_usd)} delta={change(totals.ai_cost_usd, previous?.ai_cost_usd)} note="calculé avec les tokens, pas une facture" chart={<Spark tone="agent" values={spent.slice(-14).map((item) => item.cost_usd)} />} />
                {shown.key === 'jour'
                  ? <Stat index={3} label="Ta moyenne sur 7 jours" icon={<CalendarCheck2 size={18} aria-hidden="true" />} value={formatDuration(today.average_human_seconds)} note={`${formatDuration(Math.abs(totals.human_seconds - today.average_human_seconds))} de ${totals.human_seconds >= today.average_human_seconds ? 'plus' : 'moins'} aujourd’hui`} chart={<Spark tone="human" values={days.slice(-7).map((day) => day.human_seconds)} />} />
                  : <Stat index={3} label="Moyenne par jour actif" icon={<CalendarCheck2 size={18} aria-hidden="true" />} value={formatDuration(summary.daily_average_seconds)} note={`${summary.active_days} jours actifs${summary.best_day ? `, record le ${formatDay(summary.best_day, long)}` : ''}`} chart={<Spark tone="human" values={timeline.points.map((day) => day.human_seconds)} />} />}
              </div>

              <div className="grid gap-4 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={4} title="Activité" hint={shown.key === 'jour' ? 'Minutes de travail par quart d’heure' : 'Heures de travail par jour'} action={<Legend />}>
                  <ActivityChart points={timeline.points} interval={shown.interval} timeZone={zone} now={shown.key === 'jour' ? now : undefined} />
                </Panel>
                {shown.key === 'jour'
                  ? <Panel index={5} title="Ta journée sur 24 h"><DayDial points={timeline.points} timeZone={zone} now={now} value={formatDuration(totals.human_seconds)} /><p className="mt-4 text-center text-sm text-muted">L’aiguille marque {formatClock(now, zone)}. Minuit est en haut.</p></Panel>
                  : <Panel index={5} title="30 derniers jours"><MonthHeat points={days} /></Panel>}
              </div>

              <div className="grid gap-4 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={6} title="Projets" action={<MoreLink href="/app/projets">Tous les projets</MoreLink>}><TimeTable first="Projet" rows={projects.slice(0, 5)} href={(id) => `/app/projets/${id}`} /></Panel>
                <Panel index={7} title="Langages"><Donut rows={languages} unit="de code" /></Panel>
              </div>

              <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
                <Panel index={8} title="Objectifs" action={<MoreLink href="/app/objectifs">Gérer</MoreLink>}>
                  {goals.length ? <div className="divide-y divide-border">{goals.slice(0, 3).map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div> : <Empty title="Aucun objectif." action={<LinkButton href="/app/objectifs" variant="outline">Fixer le premier</LinkButton>}>Vise un temps de code ou un coût à ne pas dépasser.</Empty>}
                </Panel>
                <Panel index={9} title="Agents aujourd’hui" action={<MoreLink href="/app/agents">Coûts et sessions</MoreLink>}>
                  {sessions.length ? (
                    <ul className="divide-y divide-border">
                      {sessions.slice(0, 4).map((session) => (
                        <li key={session.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-glacier"><Bot size={19} aria-hidden="true" /></span>
                          <div className="min-w-0 flex-1"><p className="flex items-center gap-2 font-semibold">{TOOL_NAMES[session.tool]}{session.status === 'active' && <span className="flex items-center gap-1.5 text-sm font-medium text-muted"><span aria-hidden="true" className="pulse size-2 rounded-full bg-agent" />en cours</span>}</p><p className="truncate text-sm text-muted">{session.project ?? 'Projet masqué'}, {formatClock(session.started_at, zone)}{session.ended_at && ` à ${formatClock(session.ended_at, zone)}`}</p></div>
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
