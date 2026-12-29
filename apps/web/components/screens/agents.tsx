'use client';

import { useState, type CSSProperties } from 'react';
import { Skeleton, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Banknote, Binary, Bot, Layers } from 'lucide-react';
import { DEMO_NOW, formatClock, formatCompact, formatDuration, formatPercent, formatUsd, type AiCosts, type AiSession, type Attribution } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { placeOnDay } from '@/lib/view';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { Empty, LinkButton, Loaded, LoadError, Mark, PageHeader, Panel, PeriodTabs, Stat, TOOL_NAMES } from '../ui';

type By = Exclude<AiCosts['by'], 'day'>;

export function Agents() {
  const { source } = useSource();
  const { key, period, setKey } = usePeriod('semaine');
  const [by, setBy] = useState<By>('model');
  const state = useData(`ai-${period.from}-${period.to}`, (api) => api.aiSummary(period));
  const costs = useData(`ai-costs-${period.from}-${period.to}-${by}`, (api) => api.aiCosts(period, by));
  const day = source.currentDate();
  const sessions = useData(`ai-sessions-${day}`, (api) => api.sessions({ from: day, to: day }));

  return (
    <>
      <PageHeader title="Agents IA" action={<PeriodTabs value={key} onChange={setKey} />}>Coûts, sessions et lignes écrites par tes agents</PageHeader>
      <Loaded state={state}>
        {({ totals, sessions: count, tokens, attribution }) => (
          <div className="grid gap-4 lg:gap-5">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-5 xl:grid-cols-4">
              <Stat index={0} label="Coût estimé" icon={<Banknote size={18} aria-hidden="true" />} value={formatUsd(totals.ai_cost_usd)} note="avec les tokens et le tarif du jour, pas une facture" />
              <Stat index={1} label="Temps d’agent" icon={<Bot size={18} aria-hidden="true" />} value={formatDuration(totals.agent_seconds)} note={`${formatDuration(totals.agent_wall_seconds)} au calendrier`} />
              <Stat index={2} label="Sessions" icon={<Layers size={18} aria-hidden="true" />} value={String(count)} note={count ? `${formatDuration(totals.agent_seconds / count)} en moyenne` : undefined} />
              <Stat index={3} label="Tokens" icon={<Binary size={18} aria-hidden="true" />} value={formatCompact(tokens.input + tokens.output + tokens.cache_read + tokens.cache_write)} note={`dont ${formatCompact(tokens.cache_read)} relus du cache`} />
            </div>
            <div className="grid gap-4 lg:gap-5 xl:grid-cols-2">
              <Panel index={4} title="Où part l’argent" action={
                <ToggleButtonGroup aria-label="Répartir par" size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[by]} onSelectionChange={(keys) => setBy([...keys][0] as By)}>
                  <ToggleButton id="model">Modèle</ToggleButton><ToggleButton id="project">Projet</ToggleButton><ToggleButton id="tool">Outil</ToggleButton>
                </ToggleButtonGroup>}>
                {costs.error ? <LoadError error={costs.error} retry={costs.reload} /> : !costs.data ? <Skeleton className="h-40 rounded-xl" /> : costs.data.items.some((item) => item.cost_usd > 0) ? (
                  <dl className="grid gap-5">
                    {costs.data.items.filter((item) => item.cost_usd > 0).map((item, index) => (
                      <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2">
                        <dt className="truncate font-semibold">{item.label}</dt><dd className="font-semibold">{formatUsd(item.cost_usd)}</dd>
                        <span aria-hidden="true" className="col-span-2 h-2.5 rounded-full bg-default"><span className="tape block h-full rounded-full bg-agent" style={{ width: `${(item.cost_usd / costs.data!.total_usd) * 100}%`, '--i': index } as CSSProperties} /></span>
                        <dd className="col-span-2 text-sm text-muted">{formatPercent(item.cost_usd / costs.data!.total_usd)} du total, {formatCompact(item.tokens.output)} tokens écrits</dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="text-muted">Aucun coût sur cette période.</p>}
              </Panel>
              <Panel index={5} title="Qui a écrit les lignes" hint="Quand l’auteur n’est pas sûr, la ligne reste inconnue. Elle n’est jamais donnée à l’IA au hasard."><Lines attribution={attribution} /></Panel>
            </div>
            <Panel index={6} title="Sessions d’aujourd’hui">
              {sessions.error ? <LoadError error={sessions.error} retry={sessions.reload} /> : !sessions.data ? <Skeleton className="h-40 rounded-xl" /> : sessions.data.length ? <Sessions list={sessions.data} /> : <Empty title="Aucune session aujourd’hui." action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>Dans VS Code, lance la commande « Tickwise : Relier Claude Code ». Tes prochaines sessions apparaîtront ici.</Empty>}
            </Panel>
          </div>
        )}
      </Loaded>
    </>
  );
}

function Lines({ attribution }: { attribution: Attribution }) {
  const rows = [
    { who: 'human', label: 'Toi', lines: attribution.human_lines, look: 'bg-human' }, { who: 'agent', label: 'Agents', lines: attribution.ai_lines, look: 'bg-agent' }, { who: 'unknown', label: 'Inconnu', lines: attribution.unknown_lines, look: 'unknown' },
  ] as const;
  const total = rows.reduce((sum, row) => sum + row.lines, 0);
  if (!total) return <p className="text-muted">Aucune ligne modifiée sur cette période.</p>;
  return (
    <>
      <div aria-hidden="true" className="flex h-16 gap-0.5 overflow-hidden rounded-xl">{rows.map((row, index) => <span key={row.who} className={`tape ${row.look}`} style={{ flexGrow: row.lines, flexBasis: 0, '--i': index } as CSSProperties} />)}</div>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        {rows.map((row) => <div key={row.who}><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who={row.who} />{row.label}</dt><dd className="mt-1 text-2xl font-extrabold tracking-tight">{formatPercent(row.lines / total)}</dd><dd className="text-sm text-muted">{formatCompact(row.lines)} lignes</dd></div>)}
      </dl>
    </>
  );
}

/** Chaque session est posée sur la même journée, avec ses heures en dessous. */
function Sessions({ list }: { list: AiSession[] }) {
  const { demo } = useSource();
  const zone = useTimeZone();
  const now = demo ? DEMO_NOW : new Date().toISOString();
  const hour = 3_600_000;
  const sorted = [...list].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const start = Math.floor(Date.parse(sorted[0]!.started_at) / hour) * hour;
  const end = Math.max(start + 4 * hour, Math.ceil(Math.max(...sorted.map((session) => Date.parse(session.ended_at ?? now))) / hour) * hour);
  const hours = Array.from({ length: Math.round((end - start) / hour) }, (_, index) => start + index * hour);
  return (
    <div>
      <ol className="grid gap-6">
        {sorted.map((session, index) => {
          const { left, width } = placeOnDay(session.started_at, session.ended_at ?? now, start, end);
          return (
            <li key={session.id} className="grid gap-2 lg:grid-cols-[13rem_1fr] lg:items-center lg:gap-8">
              <div><h3 className="text-base">{TOOL_NAMES[session.tool]}{session.status === 'active' && <span className="ml-2 rounded-full bg-glacier px-2 py-0.5 text-sm font-semibold tracking-normal">en cours</span>}</h3><p className="truncate text-sm text-muted">{session.project ?? 'Projet masqué'}{session.branch && <>, <span className="mono text-[0.9em]">{session.branch}</span></>}</p></div>
              <div>
                <div aria-hidden="true" className="relative h-7 rounded-lg bg-default"><span className="tape absolute inset-y-0 rounded-lg bg-agent" style={{ left: `${left}%`, width: `${width}%`, '--i': index } as CSSProperties} /></div>
                <p className="mt-1.5 flex flex-wrap gap-x-5 text-sm text-muted"><span>{formatClock(session.started_at, zone)}{session.ended_at ? ` à ${formatClock(session.ended_at, zone)}` : ', toujours active'}</span><span><span>{formatUsd(session.cost_usd)}</span> estimés</span><span><span>{session.lines_changed}</span> lignes</span></p>
              </div>
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="mt-6 lg:pl-[15rem]">
        <div className="flex h-8 overflow-hidden rounded-lg bg-agent text-sm">{hours.map((time, index) => <span key={time} className="relative min-w-0 flex-1"><span className={`absolute left-0 top-0 w-px bg-foreground ${index ? 'h-3' : 'hidden'}`} /><span className={`absolute bottom-0.5 left-1.5 whitespace-nowrap font-bold ${index % 2 ? 'max-sm:hidden' : ''}`}>{formatClock(new Date(time).toISOString(), zone).split('\u00a0h')[0]} h</span></span>)}</div>
      </div>
    </div>
  );
}
