'use client';

import { useState } from 'react';
import { Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { formatDuration, formatPercent, formatUsd, type Consent } from '@tickwise/core';
import type { TeamView } from '@/lib/source';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { useSource } from '../providers';
import { Ribbons } from '../ribbons';
import { attempt, Empty, Gauge, Loaded, Mark, PeriodTabs, Toggle } from '../ui';

export function TeamScreen() {
  const { key, period, setKey } = usePeriod('semaine');
  const state = useData(`team-${period.from}-${period.to}`, (source) => source.team(period));
  return (
    <>
      <div className="page flex flex-wrap items-end justify-between gap-6 pb-10 pt-12 lg:pt-16">
        <h1 className="text-[clamp(3.25rem,10vw,8rem)] tracking-[-0.05em]">{state.data?.team.name ?? 'Équipe'}</h1>
        <PeriodTabs value={key} onChange={setKey} />
      </div>
      <div className={state.data ? '' : 'page pb-20'}>
        <Loaded state={state}>{(view) => view ? <View view={view} /> : <Empty title="Tu n’as pas encore d’équipe.">Une équipe partage le temps de certains projets et un budget IA. Tu choisis toujours ce que tu partages.</Empty>}</Loaded>
      </div>
    </>
  );
}

function View({ view: { team, stats, budget, consent } }: { view: TeamView }) {
  const crossed = budget.alert_thresholds.filter((threshold) => budget.ratio * 100 >= threshold).at(-1);
  return (
    <>
      {stats && (
        <section aria-labelledby="temps" className="bg-white">
          <div className="page grid gap-14 py-14 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-20">
            <div>
              <h2 id="temps" className="title">Temps partagé</h2>
              <p className="figure mt-8 text-[clamp(4rem,9vw,8rem)]">{formatDuration(stats.totals.human_seconds)}</p>
              <p className="mt-5 text-lg"><Mark who="human" /> à {team.members} personnes</p>
              <p className="figure mt-8 text-5xl text-agent">{formatDuration(stats.totals.agent_seconds)}</p>
              <p className="mt-4 text-lg"><Mark who="agent" /> pour vos agents</p>
            </div>
            <div><h3 className="mb-6 text-xl">Projets partagés</h3><Ribbons rows={stats.projects} human="équipe" /></div>
          </div>
          <div className="rule-top" />
          <div className="page py-14 lg:py-20">
            <h3 className="text-xl">Ce que chacun partage</h3>
            <p className="mb-8 mt-2 max-w-[60ch] text-lg text-muted">Par ordre alphabétique. Tickwise ne donne aucun score ni classement individuel.</p>
            <dl className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-4">
              {[...stats.members].sort((a, b) => a.label.localeCompare(b.label, 'fr')).map((member) => (
                <div key={member.key} className="border-t-4 border-foreground py-4"><dt className="text-xl font-extrabold">{member.label}</dt><dd className="mono mt-2 grid gap-1"><span className="flex items-center gap-2"><Mark who="human" />{formatDuration(member.human_seconds)}</span><span className="flex items-center gap-2"><Mark who="agent" />{formatDuration(member.agent_seconds)}</span></dd></div>
              ))}
            </dl>
          </div>
        </section>
      )}
      <section aria-labelledby="budget" className="bg-glacier">
        <div className="page py-14 lg:py-20">
          <h2 id="budget" className="title">Budget IA du mois</h2>
          <div className="mb-8 mt-8 flex flex-wrap items-end justify-between gap-6"><p className="figure text-[clamp(4rem,12vw,10rem)]">{formatUsd(budget.spent_usd)}</p><p className="text-lg">sur <span className="mono font-bold">{formatUsd(budget.monthly_limit_usd)}</span>, soit {formatPercent(budget.ratio)}</p></div>
          <Gauge label="Budget IA du mois" ratio={budget.ratio} tone="agent" marks={budget.alert_thresholds.filter((mark) => mark < 100)} />
          <p className="mt-4">{crossed ? <strong>Le seuil de {crossed} % est dépassé.</strong> : `Une alerte part à ${budget.alert_thresholds.join(' % et à ')} %.`} Montants estimés à partir des tokens.</p>
        </div>
      </section>
      <Sharing teamId={team.id} initial={consent} />
    </>
  );
}

function Sharing({ teamId, initial }: { teamId: string; initial: Consent }) {
  const { source } = useSource();
  const projects = useData('team-projects', (api) => api.projects());
  const [consent, setConsent] = useState(initial);
  const change = async (patch: Partial<Consent>) => {
    const before = consent;
    const next = { ...consent, ...patch };
    setConsent(next);
    if (!await attempt(() => source.updateConsent(teamId, next))) setConsent(before);
  };
  return (
    <section aria-labelledby="partage" className="page grid gap-12 py-14 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-20">
      <div><h2 id="partage" className="title">Ce que je partage</h2><p className="mt-4 max-w-[44ch] text-lg text-muted">Rien n’est visible sans ton accord. Tu peux changer d’avis à tout moment.</p></div>
      <div className="grid gap-10">
        <div className="divide-y divide-border border-y border-border">
          <Toggle isSelected={consent.share_human_time} onChange={(value) => change({ share_human_time: value })}>Mon temps de code</Toggle>
          <Toggle isSelected={consent.share_agent_time} onChange={(value) => change({ share_agent_time: value })}>Le temps de mes agents</Toggle>
          <Toggle isSelected={consent.share_ai_cost} onChange={(value) => change({ share_ai_cost: value })}>Le coût de mes agents</Toggle>
        </div>
        <Loaded state={projects}>
          {(list) => (
            <CheckboxGroup value={consent.project_ids} onChange={(ids) => change({ project_ids: ids })} className="grid gap-1">
              <Label className="mb-2 text-lg font-bold">Sur ces projets seulement</Label>
              {list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}
            </CheckboxGroup>
          )}
        </Loaded>
      </div>
    </section>
  );
}
