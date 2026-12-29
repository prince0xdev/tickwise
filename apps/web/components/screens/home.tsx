'use client';

import Link from 'next/link';
import { DEMO_NOW, formatDay, formatDuration, formatUsd } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { GoalRow } from '../goal';
import { useSource } from '../providers';
import { Ribbons, Strip } from '../ribbons';
import { Ruler } from '../ruler';
import { useTimeZone } from '../shell';
import { Empty, LinkButton, Loaded, Mark, PeriodTabs } from '../ui';

export function Home() {
  const { demo } = useSource();
  const zone = useTimeZone();
  const { key, period, interval, setKey } = usePeriod();
  const state = useData(`home-${period.from}-${period.to}`, async (source) => {
    const [summary, timeline, projects, languages, costs, goals, today] = await Promise.all([
      source.summary(period), source.timeline(period, interval), source.breakdown(period, 'project'), source.breakdown(period, 'language'),
      source.aiCosts(period, 'tool'), source.goals(), source.today(),
    ]);
    return { key, interval, summary, timeline, projects: projects.items, languages: languages.items, costs, goals, today };
  });

  return (
    <>
      <div className="page flex flex-wrap items-center justify-between gap-4 pt-10">
        <h1 className="text-xl font-bold tracking-normal first-letter:uppercase sm:text-2xl">
          {key === 'jour' ? formatDay(period.to) : `Du ${formatDay(period.from, { day: 'numeric', month: 'long' })} au ${formatDay(period.to, { day: 'numeric', month: 'long' })}`}
        </h1>
        <PeriodTabs value={key} onChange={setKey} />
      </div>
      <Loaded state={state}>
        {({ summary, timeline, projects, languages, costs, goals, today, ...shown }) => {
          const { totals } = summary;
          if (!totals.human_seconds && !totals.agent_seconds) {
            return (
              <div className="page pb-24">
                <Empty title={projects.length || today.projects.length ? 'Rien sur cette période.' : 'Ta règle est encore vide.'} action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>
                  Installe l’extension VS Code, connecte-la, puis ouvre un fichier. Ton temps apparaît ici en moins d’une minute.
                </Empty>
              </div>
            );
          }
          const gap = totals.human_seconds - today.average_human_seconds;
          return (
            <div key={shown.key}>
              <section aria-label="Temps de la période" className="page grid items-end gap-x-12 gap-y-6 pt-8 lg:grid-cols-[auto_1fr]">
                <div>
                  <p className={`figure ${formatDuration(totals.human_seconds).length > 6 ? 'text-[clamp(4.25rem,15vw,14rem)]' : 'text-[clamp(5rem,19vw,17rem)]'}`}>{formatDuration(totals.human_seconds)}</p>
                  <p className="mt-5 max-w-[44ch] text-lg sm:text-xl">
                    <Mark who="human" /> de code.{' '}
                    {shown.key === 'jour'
                      ? <>{formatDuration(Math.abs(gap))} {gap >= 0 ? 'de plus' : 'de moins'} que ta moyenne des 7 derniers jours.</>
                      : <>En moyenne {formatDuration(summary.daily_average_seconds)} par jour actif{summary.best_day && <>, avec un pic le {formatDay(summary.best_day, { weekday: 'long', day: 'numeric', month: 'long' })}</>}.</>}
                  </p>
                </div>
                <div className="lg:justify-self-end lg:text-right">
                  <p className="figure text-[clamp(2.75rem,6.5vw,6rem)] text-agent">{formatDuration(totals.agent_seconds)}</p>
                  <p className="mt-4 text-lg"><Mark who="agent" /> d’agents, pour environ <span className="mono font-bold">{formatUsd(totals.ai_cost_usd)}</span></p>
                </div>
              </section>

              <div className="pt-2"><Ruler points={timeline.points} interval={shown.interval} timeZone={zone} now={shown.key === 'jour' ? (demo ? DEMO_NOW : new Date().toISOString()) : undefined} /></div>

              <section aria-labelledby="projets" className="bg-white">
                <div className="page py-16 lg:py-24">
                  <div className="mb-10 flex items-baseline justify-between gap-6"><h2 id="projets" className="title">Projets</h2><Link href="/app/projets" className="font-semibold underline underline-offset-4">Tous les projets</Link></div>
                  <Ribbons rows={projects.slice(0, 4)} href={(id) => `/app/projets/${id}`} />
                </div>
              </section>

              <div className="grid lg:grid-cols-[1.25fr_1fr]">
                <section aria-labelledby="objectifs" className="half-start bg-peach py-16 lg:py-20">
                  <div className="mb-10 flex items-baseline justify-between gap-6"><h2 id="objectifs" className="title">Objectifs</h2><Link href="/app/objectifs" className="font-semibold underline underline-offset-4">Gérer</Link></div>
                  {goals.length ? <div className="grid gap-10">{goals.slice(0, 3).map((goal) => <GoalRow key={goal.id} goal={goal} />)}</div> : <p className="text-lg">Aucun objectif. <Link href="/app/objectifs" className="font-semibold underline underline-offset-4">Fixe le premier</Link>.</p>}
                </section>
                <section aria-labelledby="agents" className="half-end bg-glacier py-16 lg:py-20">
                  <div className="mb-10 flex items-baseline justify-between gap-6"><h2 id="agents" className="title">Agents</h2><Link href="/app/agents" className="font-semibold underline underline-offset-4">Détail</Link></div>
                  <p className="figure text-[clamp(3.5rem,8vw,6.5rem)]">{formatUsd(costs.total_usd)}</p>
                  <p className="mt-7">Estimation à partir des tokens, pas une facture.{today.active_ai_sessions > 0 && <strong> {today.active_ai_sessions} session{today.active_ai_sessions > 1 ? 's' : ''} en cours.</strong>}</p>
                  <dl className="mt-10 grid gap-4">
                    {costs.items.map((item, index) => (
                      <div key={item.key} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
                        <dt className="font-semibold">{item.label}</dt><dd className="mono">{formatUsd(item.cost_usd)}</dd>
                        <span aria-hidden="true" className="tape col-span-2 h-3 bg-agent" style={{ width: `${costs.total_usd ? (item.cost_usd / costs.total_usd) * 100 : 0}%`, '--i': index } as React.CSSProperties} />
                      </div>
                    ))}
                  </dl>
                </section>
              </div>

              <section aria-labelledby="langages" className="page py-16 lg:py-24">
                <h2 id="langages" className="title mb-10">Langages</h2>
                <Strip rows={languages} />
              </section>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
