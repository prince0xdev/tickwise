'use client';

import { useState } from 'react';
import { Avatar, Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { formatDuration, formatPercent, formatUsd, type Consent } from '@tickwise/core';
import type { TeamView } from '@/lib/source';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { useSource } from '../providers';
import { Spark, TimeTable } from '../charts';
import { attempt, Empty, Gauge, KeyFigures, Loaded, Mark, PageHeader, Panel, PeriodTabs, Toggle } from '../ui';

export function TeamScreen() {
  const { key, period, setKey } = usePeriod('semaine');
  const state = useData(`team-${period.from}-${period.to}`, (source) => source.team(period));
  return (
    <>
      <PageHeader title={state.data?.team.name ?? 'Équipe'} action={<PeriodTabs value={key} onChange={setKey} />}>{state.data ? `${state.data.team.members} personnes. Chacun choisit ce qu’il partage.` : undefined}</PageHeader>
      <Loaded state={state}>{(view) => view ? <View view={view} /> : <Panel><Empty title="Tu n’as pas encore d’équipe.">Une équipe partage le temps de certains projets et un budget IA. Tu choisis toujours ce que tu partages.</Empty></Panel>}</Loaded>
    </>
  );
}

function View({ view: { team, stats, budget, consent } }: { view: TeamView }) {
  const crossed = budget.alert_thresholds.filter((threshold) => budget.ratio * 100 >= threshold).at(-1);
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1.6fr]">
        {stats && <KeyFigures hero="human" items={[
          { label: 'Temps partagé', icon: <Mark who="human" />, value: formatDuration(stats.totals.human_seconds), note: 'par toute l’équipe', chart: <Spark tone="human" values={stats.timeline.points.map((point) => point.human_seconds)} /> },
          { label: 'Temps de vos agents', icon: <Mark who="agent" />, value: formatDuration(stats.totals.agent_seconds), note: 'toutes sessions comprises', chart: <Spark tone="agent" values={stats.timeline.points.map((point) => point.agent_seconds)} /> },
        ]} />}
        <Panel index={2} title="Budget IA du mois">
          <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4"><strong className="text-[2rem] font-extrabold leading-none tracking-[-0.035em]">{formatUsd(budget.spent_usd)}</strong><span className="text-muted">sur {formatUsd(budget.monthly_limit_usd)}, soit {formatPercent(budget.ratio)}</span></p>
          <Gauge label="Budget IA du mois" ratio={budget.ratio} tone="agent" marks={budget.alert_thresholds.filter((mark) => mark < 100)} />
          <p className="mt-4 text-sm text-muted">{crossed ? <strong className="text-danger">Le seuil de {crossed} % est dépassé.</strong> : `Une alerte part à ${budget.alert_thresholds.join(' % et à ')} %.`} Montants estimés à partir des tokens.</p>
        </Panel>
      </div>
      {stats && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Panel index={3} title="Projets partagés"><TimeTable first="Projet" human="Équipe" rows={stats.projects} /></Panel>
          <Panel index={4} title="Ce que chacun partage" hint="Par ordre alphabétique, sans score ni classement.">
            <ul className="divide-y divide-border">
              {[...stats.members].sort((a, b) => a.label.localeCompare(b.label, 'fr')).map((member) => (
                <li key={member.key} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0"><Avatar className="size-10"><Avatar.Fallback className="bg-default font-bold text-foreground">{member.label[0]}</Avatar.Fallback></Avatar><span className="flex-1 font-semibold">{member.label}</span><span className="flex w-20 items-center justify-end gap-2 whitespace-nowrap"><Mark who="human" />{formatDuration(member.human_seconds)}</span><span className="flex w-20 items-center justify-end gap-2 whitespace-nowrap sm:w-24"><Mark who="agent" />{formatDuration(member.agent_seconds)}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
      <Sharing teamId={team.id} initial={consent} />
    </div>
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
    <Panel index={5} title="Ce que je partage" hint="Rien n’est visible sans ton accord. Tu peux changer d’avis à tout moment.">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div className="divide-y divide-border">
          <Toggle isSelected={consent.share_human_time} onChange={(value) => change({ share_human_time: value })}>Mon temps de code</Toggle>
          <Toggle isSelected={consent.share_agent_time} onChange={(value) => change({ share_agent_time: value })}>Le temps de mes agents</Toggle>
          <Toggle isSelected={consent.share_ai_cost} onChange={(value) => change({ share_ai_cost: value })}>Le coût de mes agents</Toggle>
        </div>
        <Loaded state={projects}>
          {(list) => (
            <CheckboxGroup value={consent.project_ids} onChange={(ids) => change({ project_ids: ids })} className="grid gap-1">
              <Label className="mb-1 font-semibold">Sur ces projets seulement</Label>
              {list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}
            </CheckboxGroup>
          )}
        </Loaded>
      </div>
    </Panel>
  );
}
