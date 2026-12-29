'use client';

import { useState, type CSSProperties } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { DEMO_NOW, formatClock, formatCompact, formatDuration, formatPercent, formatUsd, type AiCosts, type AiSession, type AiTool, type Attribution } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { placeOnDay } from '@/lib/view';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { Empty, LinkButton, Loaded, Mark, PeriodTabs } from '../ui';

const TOOL: Record<AiTool, string> = { claude_code: 'Claude Code', codex: 'Codex', cursor: 'Cursor', copilot: 'Copilot', other: 'Autre agent' };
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
      <div className="page flex flex-wrap items-end justify-between gap-6 pb-10 pt-12 lg:pt-16">
        <h1 className="text-[clamp(3.25rem,10vw,8rem)] tracking-[-0.05em]">Agents</h1>
        <PeriodTabs value={key} onChange={setKey} />
      </div>
      <section aria-label="Total des agents" className="bg-glacier">
        <div className="page py-12 lg:py-16">
          <Loaded state={state}>
            {({ totals, sessions: count, tokens }) => (
              <div className="grid items-end gap-10 lg:grid-cols-[auto_1fr] lg:gap-20">
                <div><p className="figure text-[clamp(4.5rem,15vw,13rem)]">{formatUsd(totals.ai_cost_usd)}</p><p className="mt-9 text-lg">Estimation à partir des tokens et du tarif du jour. Ce n’est pas une facture.</p></div>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:justify-self-end">
                  <Fact label="Temps d’agent" value={formatDuration(totals.agent_seconds)} /><Fact label="Au calendrier" value={formatDuration(totals.agent_wall_seconds)} />
                  <Fact label="Sessions" value={String(count)} /><Fact label="Tokens" value={formatCompact(tokens.input + tokens.output + tokens.cache_read + tokens.cache_write)} />
                </dl>
              </div>
            )}
          </Loaded>
        </div>
      </section>

      <section aria-labelledby="couts" className="bg-white">
        <div className="page py-16 lg:py-24">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
            <h2 id="couts" className="title">Où part l’argent</h2>
            <ToggleButtonGroup aria-label="Répartir par" selectionMode="single" disallowEmptySelection selectedKeys={[by]} onSelectionChange={(keys) => setBy([...keys][0] as By)}>
              <ToggleButton id="model">Modèle</ToggleButton><ToggleButton id="project">Projet</ToggleButton><ToggleButton id="tool">Outil</ToggleButton>
            </ToggleButtonGroup>
          </div>
          <Loaded state={costs}>
            {({ items, total_usd }) => items.some((item) => item.cost_usd > 0) ? (
              <dl className="grid gap-8">
                {items.filter((item) => item.cost_usd > 0).map((item, index) => (
                  <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 gap-y-2">
                    <dt className="truncate text-2xl font-extrabold tracking-tight">{item.label}</dt><dd className="mono text-xl font-bold">{formatUsd(item.cost_usd)}</dd>
                    <span aria-hidden="true" className="tape col-span-2 h-10 bg-agent" style={{ width: `${(item.cost_usd / total_usd) * 100}%`, '--i': index } as CSSProperties} />
                    <dd className="col-span-2 text-muted"><span className="mono">{formatPercent(item.cost_usd / total_usd)}</span> du total, <span className="mono">{formatCompact(item.tokens.output)}</span> tokens écrits</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="text-lg text-muted">Aucun coût sur cette période.</p>}
          </Loaded>
        </div>
      </section>

      <section aria-labelledby="lignes" className="page py-16 lg:py-24">
        <h2 id="lignes" className="title">Qui a écrit les lignes</h2>
        <p className="mb-10 mt-4 max-w-[62ch] text-lg text-muted">Quand l’auteur n’est pas sûr, la ligne reste inconnue. Elle n’est jamais donnée à l’IA au hasard.</p>
        <Loaded state={state}>{({ attribution }) => <Lines attribution={attribution} />}</Loaded>
      </section>

      <section aria-labelledby="sessions" className="border-t border-border">
        <div className="page py-16 lg:py-24">
          <h2 id="sessions" className="title mb-10">Sessions d’aujourd’hui</h2>
          <Loaded state={sessions}>{(list) => list.length ? <Sessions list={list} /> : <Empty title="Aucune session aujourd’hui." action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>Dans VS Code, lance la commande « Tickwise : relier Claude Code ». Tes prochaines sessions apparaîtront ici.</Empty>}</Loaded>
        </div>
      </section>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd className="figure mt-3 text-3xl leading-none lg:text-4xl">{value}</dd></div>;
}

function Lines({ attribution }: { attribution: Attribution }) {
  const rows = [
    { who: 'human', label: 'Toi', lines: attribution.human_lines, look: 'bg-human' }, { who: 'agent', label: 'Agents', lines: attribution.ai_lines, look: 'bg-agent' }, { who: 'unknown', label: 'Inconnu', lines: attribution.unknown_lines, look: 'unknown' },
  ] as const;
  const total = rows.reduce((sum, row) => sum + row.lines, 0);
  if (!total) return <p className="text-lg text-muted">Aucune ligne modifiée sur cette période.</p>;
  return (
    <>
      <div aria-hidden="true" className="flex h-28 sm:h-36">{rows.map((row, index) => <span key={row.who} className={`tape ${row.look}`} style={{ flexGrow: row.lines, flexBasis: 0, '--i': index } as CSSProperties} />)}</div>
      <dl className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {rows.map((row) => <div key={row.who} className="flex items-baseline justify-between gap-4 sm:block"><dt className="flex items-center gap-2 text-lg font-semibold"><Mark who={row.who} />{row.label}</dt><dd className="sm:mt-1"><span className="mono text-xl font-bold">{formatPercent(row.lines / total)}</span> <span className="text-muted">{formatCompact(row.lines)} lignes</span></dd></div>)}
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
            <li key={session.id} className="grid gap-2 lg:grid-cols-[17rem_1fr] lg:items-center lg:gap-8">
              <div><h3 className="text-xl">{TOOL[session.tool]}{session.status === 'active' && <span className="ml-3 bg-glacier px-2 py-0.5 text-sm font-semibold tracking-normal">en cours</span>}</h3><p className="truncate text-muted">{session.project ?? 'Projet masqué'}{session.branch && <>, <span className="mono text-[0.9em]">{session.branch}</span></>}</p></div>
              <div>
                <div aria-hidden="true" className="relative h-10 bg-foreground/5"><span className="tape absolute inset-y-0 bg-agent" style={{ left: `${left}%`, width: `${width}%`, '--i': index } as CSSProperties} /></div>
                <p className="mt-1.5 flex flex-wrap gap-x-5"><span className="mono">{formatClock(session.started_at, zone)}{session.ended_at ? ` à ${formatClock(session.ended_at, zone)}` : ', toujours active'}</span><span><span className="mono">{formatUsd(session.cost_usd)}</span> estimés</span><span><span className="mono">{session.lines_changed}</span> lignes</span></p>
              </div>
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="mt-6 lg:pl-[19rem]">
        <div className="flex h-10 bg-agent">{hours.map((time, index) => <span key={time} className="relative min-w-0 flex-1"><span className={`absolute left-0 top-0 w-0.5 bg-foreground ${index ? 'h-3' : 'hidden'}`} /><span className={`absolute bottom-0.5 left-1.5 whitespace-nowrap font-bold ${index % 2 ? 'max-sm:hidden' : ''}`}>{formatClock(new Date(time).toISOString(), zone).split('\u00a0h')[0]} h</span></span>)}</div>
      </div>
    </div>
  );
}
