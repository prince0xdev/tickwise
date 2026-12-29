'use client';

import { useState, type CSSProperties } from 'react';
import { Skeleton, Table, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Banknote, Binary, Bot, Layers } from 'lucide-react';
import { type AiCosts, type AiSession, type Attribution, DEMO_NOW, formatClock, formatCompact, formatDay, formatDuration, formatHour, formatPercent, formatUsd, type ModelPrice, type Period, t } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { placeOnDay } from '@/lib/view';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { Empty, KeyFigures, LinkButton, Loaded, LoadError, Mark, PageHeader, Panel, PeriodPicker, TOOL_NAMES } from '../ui';

type By = Exclude<AiCosts['by'], 'day'>;

export function Agents() {
  const { source } = useSource();
  const choice = usePeriod('semaine');
  const { period } = choice;
  const [by, setBy] = useState<By>('model');
  const state = useData(`ai-${period.from}-${period.to}`, (api) => api.aiSummary(period));
  const costs = useData(`ai-costs-${period.from}-${period.to}-${by}`, (api) => api.aiCosts(period, by));
  const day = source.currentDate();
  const sessions = useData(`ai-sessions-${day}`, (api) => api.sessions({ from: day, to: day }));

  return (
    <>
      <PageHeader title={t('Agents IA')} action={<PeriodPicker choice={choice} />}>{t('Coûts, sessions et lignes écrites par tes agents')}</PageHeader>
      <Loaded state={state}>
        {({ totals, sessions: count, tokens, attribution }) => (
          <div className="grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <KeyFigures hero="agent" items={[
                { label: t('Coût estimé'), icon: <Banknote size={18} aria-hidden="true" />, value: formatUsd(totals.ai_cost_usd), note: t('avec les tokens et le tarif du jour, pas une facture') },
                { label: t('Temps d’agent'), icon: <Bot size={18} aria-hidden="true" />, value: formatDuration(totals.agent_seconds), note: t('{0} au calendrier', formatDuration(totals.agent_wall_seconds)) },
                { label: t('Sessions'), icon: <Layers size={18} aria-hidden="true" />, value: String(count), note: count ? t('{0} en moyenne', formatDuration(totals.agent_seconds / count)) : undefined },
                { label: t('Tokens'), icon: <Binary size={18} aria-hidden="true" />, value: formatCompact(tokens.input + tokens.output + tokens.cache_read + tokens.cache_write), note: t('dont {0} relus du cache', formatCompact(tokens.cache_read)) },
              ]} />
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <Panel index={4} title={t('Où part l’argent')} action={
                <ToggleButtonGroup aria-label={t('Répartir par')} size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[by]} onSelectionChange={(keys) => setBy([...keys][0] as By)}>
                  <ToggleButton id="model">{t('Modèle')}</ToggleButton><ToggleButton id="project">{t('Projet')}</ToggleButton><ToggleButton id="tool">{t('Outil')}</ToggleButton>
                </ToggleButtonGroup>}>
                {costs.error ? <LoadError error={costs.error} retry={costs.reload} /> : !costs.data ? <Skeleton className="h-40 rounded-xl" /> : costs.data.items.some((item) => item.cost_usd > 0) ? (
                  <dl className="grid gap-5">
                    {costs.data.items.filter((item) => item.cost_usd > 0).map((item, index) => (
                      <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2">
                        <dt className="truncate font-semibold">{item.label}</dt><dd className="font-semibold">{formatUsd(item.cost_usd)}</dd>
                        <span aria-hidden="true" className="col-span-2 h-2.5 rounded-full bg-default"><span className="tape block h-full rounded-full bg-agent" style={{ width: `${(item.cost_usd / costs.data!.total_usd) * 100}%`, '--i': index } as CSSProperties} /></span>
                        <dd className="col-span-2 text-sm text-muted">{t('{0} du total, {1} tokens écrits', formatPercent(item.cost_usd / costs.data!.total_usd), formatCompact(item.tokens.output))}</dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="text-muted">{t('Aucun coût sur cette période.')}</p>}
              </Panel>
              <Panel index={5} title={t('Qui a écrit les lignes')} hint={t('Quand l’auteur n’est pas sûr, la ligne reste inconnue. Elle n’est jamais donnée à l’IA au hasard.')}><Lines attribution={attribution} /></Panel>
            </div>
            {period.from !== period.to && <Panel index={6} title={t('Coût par jour')} hint={t('Estimé avec les tokens et le tarif de chaque jour.')}><DailyCost period={period} /></Panel>}
            <Panel index={6} title={t('Sessions d’aujourd’hui')}>
              {sessions.error ? <LoadError error={sessions.error} retry={sessions.reload} /> : !sessions.data ? <Skeleton className="h-40 rounded-xl" /> : sessions.data.length ? <Sessions list={sessions.data} /> : <Empty title={t('Aucune session aujourd’hui.')} action={<LinkButton href="/appareil">{t('Connecter VS Code')}</LinkButton>}>{t('Dans VS Code, lance la commande « Tickwise : Relier Claude Code ». Tes prochaines sessions apparaîtront ici.')}</Empty>}
            </Panel>
            <Prices />
          </div>
        )}
      </Loaded>
    </>
  );
}

function DailyCost({ period }: { period: Period }) {
  const state = useData(`ai-days-${period.from}-${period.to}`, (api) => api.aiCosts(period, 'day'));
  return (
    <Loaded state={state}>{({ items }) => {
      const top = Math.max(...items.map((item) => item.cost_usd), 0);
      if (!top) return <p className="text-muted">{t('Aucun coût sur cette période.')}</p>;
      const best = items.reduce((max, item) => (item.cost_usd > max.cost_usd ? item : max));
      const short = (key: string) => formatDay(key, { day: 'numeric', month: 'short' });
      return (
        <div>
          <p className="mb-5"><strong>{formatUsd(best.cost_usd)}</strong> <span className="text-muted">{t('le {0}, le jour le plus cher', formatDay(best.key, { day: 'numeric', month: 'long' }))}</span></p>
          <ol className="flex h-36 items-end gap-0.5 sm:gap-1">{items.map((item, index) => <li key={item.key} title={t('{0} : {1}', short(item.key), formatUsd(item.cost_usd))} className="flex h-full min-w-0 flex-1 items-end justify-center"><span className="sr-only">{t('{0} : {1}', short(item.key), formatUsd(item.cost_usd))}</span><span aria-hidden="true" className="tick w-full max-w-14 rounded-t bg-agent" style={{ height: `${Math.max(item.cost_usd ? 2 : 0, (item.cost_usd / top) * 100)}%`, '--i': index } as CSSProperties} /></li>)}</ol>
          <p aria-hidden="true" className="mt-2 flex justify-between border-t border-border pt-2 text-sm text-muted"><span>{short(items[0]!.key)}</span>{items.length > 1 && <span>{short(items.at(-1)!.key)}</span>}</p>
        </div>
      );
    }}</Loaded>
  );
}

/** Les tarifs utilisés pour l'estimation : on montre le calcul, pas seulement le résultat. */
function Prices() {
  const state = useData('model-prices', (api) => api.list<ModelPrice>('/ai/model-prices'));
  const price = (value: number | null) => (value === null ? t('non compté') : formatUsd(value));
  return (
    <Panel index={7} title={t('Tarifs utilisés')} hint={t('En dollars pour un million de tokens. Ton fournisseur peut facturer autrement.')}>
      <Loaded state={state}>{(list) => list.length ? (
        <Table variant="secondary" className="plain-table stack-md">
          <Table.Content aria-label={t('Tarifs par modèle')} className="max-md:block">
            <Table.Header className="max-md:sr-only"><Table.Column isRowHeader>{t('Modèle')}</Table.Column>{[t('Lu'), t('Écrit'), t('Relu du cache'), t('Mis en cache'), t('Depuis')].map((name) => <Table.Column key={name} className="text-right">{name}</Table.Column>)}</Table.Header>
            <Table.Body className="max-md:block">{list.map((item) => (
              <Table.Row id={item.id} key={item.id} textValue={item.model} className="max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2 max-md:py-5 max-md:first:pt-0 max-md:last:pb-0">
                <Table.Cell className="mono font-semibold max-md:col-span-2 max-md:[overflow-wrap:anywhere]">{item.model}</Table.Cell>
                {([[t('Lu'), price(item.input_per_million_usd)], [t('Écrit'), price(item.output_per_million_usd)], [t('Relu du cache'), price(item.cache_read_per_million_usd)], [t('Mis en cache'), price(item.cache_write_per_million_usd)], [t('Depuis'), formatDay(item.effective_from, { day: 'numeric', month: 'short', year: 'numeric' })]] as const).map(([label, value]) => <Table.Cell key={label} className="md:text-right"><span aria-hidden="true" className="block text-sm text-muted md:hidden">{label}</span>{value}</Table.Cell>)}
              </Table.Row>
            ))}</Table.Body>
          </Table.Content>
        </Table>
      ) : <p className="text-muted">{t('Aucun tarif connu. Les coûts resteront à zéro.')}</p>}</Loaded>
    </Panel>
  );
}

function Lines({ attribution }: { attribution: Attribution }) {
  const rows = [
    { who: 'human', label: t('Toi'), lines: attribution.human_lines, look: 'bg-human' }, { who: 'agent', label: t('Agents'), lines: attribution.ai_lines, look: 'bg-agent' }, { who: 'unknown', label: t('Inconnu'), lines: attribution.unknown_lines, look: 'unknown' },
  ] as const;
  const total = rows.reduce((sum, row) => sum + row.lines, 0);
  if (!total) return <p className="text-muted">{t('Aucune ligne modifiée sur cette période.')}</p>;
  return (
    <>
      <div aria-hidden="true" className="flex h-16 gap-0.5 overflow-hidden rounded-xl">{rows.map((row, index) => <span key={row.who} className={`tape ${row.look}`} style={{ flexGrow: row.lines, flexBasis: 0, '--i': index } as CSSProperties} />)}</div>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        {rows.map((row) => <div key={row.who}><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who={row.who} />{row.label}</dt><dd className="mt-1 text-2xl font-extrabold tracking-tight">{formatPercent(row.lines / total)}</dd><dd className="text-sm text-muted">{t('{0} lignes', formatCompact(row.lines))}</dd></div>)}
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
              <div><h3 className="text-base">{TOOL_NAMES[session.tool]}{session.status === 'active' && <span className="ml-2 rounded-full bg-glacier px-2 py-0.5 text-sm font-semibold tracking-normal">{t('en cours')}</span>}</h3><p className="truncate text-sm text-muted">{session.project ?? t('Projet masqué')}{session.branch && <>, <span className="mono text-[0.9em]">{session.branch}</span></>}</p></div>
              <div>
                <div aria-hidden="true" className="relative h-7 rounded-lg bg-default"><span className="tape absolute inset-y-0 rounded-lg bg-agent" style={{ left: `${left}%`, width: `${width}%`, '--i': index } as CSSProperties} /></div>
                <p className="mt-1.5 flex flex-wrap gap-x-5 text-sm text-muted"><span>{formatClock(session.started_at, zone)}{session.ended_at ? t(' à {0}', formatClock(session.ended_at, zone)) : t(', toujours active')}</span><span><span>{formatUsd(session.cost_usd)}</span>{t(' estimés')}</span><span><span>{session.lines_changed}</span>{t(' lignes')}</span></p>
              </div>
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="mt-6 lg:pl-[15rem]">
        <div className="flex h-8 overflow-hidden rounded-lg bg-agent text-sm">{hours.map((time, index) => <span key={time} className="relative min-w-0 flex-1"><span className={`absolute left-0 top-0 w-px bg-foreground ${index ? 'h-3' : 'hidden'}`} /><span className={`absolute bottom-0.5 left-1.5 whitespace-nowrap font-bold ${index % 2 ? 'max-sm:hidden' : ''}`}>{formatHour(Number(formatClock(new Date(time).toISOString(), zone).split(/\D+/)[0]))}</span></span>)}</div>
      </div>
    </div>
  );
}
