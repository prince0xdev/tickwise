'use client';

import { Tabs } from '@heroui/react';
import { type BreakdownItem, type Category, CATEGORY_NAMES, type Dimension, formatDay, formatDuration, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { change } from '@/lib/view';
import { ActivityChart, Donut, Legend, TimeTable } from '../charts';
import { Choice } from '../forms';
import { useTimeZone } from '../shell';
import { Empty, LinkButton, Loaded, Mark, PageHeader, Panel, PeriodPicker } from '../ui';

const DIMENSIONS: Record<Dimension, { label: string; one: string }> = words({
  project: { label: 'Projets', one: 'Projet' }, language: { label: 'Langages', one: 'Langage' }, category: { label: 'Activités', one: 'Activité' }, branch: { label: 'Branches', one: 'Branche' },
  file: { label: 'Fichiers', one: 'Fichier' }, editor: { label: 'Éditeurs', one: 'Éditeur' }, machine: { label: 'Machines', one: 'Machine' },
});
const ALL = 'tous';
/** An activity comes with its code from the contract: we show its name. */
const named = (by: Dimension, items: BreakdownItem[]) => (by === 'category' ? items.map((item) => ({ ...item, label: CATEGORY_NAMES[item.key as Category] ?? item.label })) : items);

export function Explore() {
  const zone = useTimeZone();
  const choice = usePeriod('semaine');
  const { period, interval, params, set } = choice;
  const raw = params.get('par');
  const by: Dimension = raw && raw in DIMENSIONS ? (raw as Dimension) : 'language';
  const projectId = params.get('projet') ?? undefined;
  const projects = useData('explore-projects', (source) => source.projects());
  const state = useData(`explore-${period.from}-${period.to}-${by}-${projectId ?? ''}`, async (source) => {
    const [summary, timeline, breakdown] = await Promise.all([source.summary(period, projectId), source.timeline(period, interval, projectId), source.breakdown(period, by, projectId)]);
    return { summary, timeline, interval, by, rows: named(by, breakdown.items).filter((item) => item.human_seconds > 0 || item.agent_seconds > 0) };
  });
  const long = { day: 'numeric', month: 'long' } as const;
  const names: Record<string, string> = { [ALL]: t('Tous les projets'), ...Object.fromEntries((projects.data ?? []).map((project) => [project.id, project.name])) };

  return (
    <>
      <PageHeader title={t('Analyse')} action={<PeriodPicker choice={choice} />}>{period.from === period.to ? formatDay(period.to) : t('Du {0} au {1}', formatDay(period.from, long), formatDay(period.to, long))}</PageHeader>
      <div className="mb-5 grid items-end gap-4 sm:grid-cols-[16rem_minmax(0,1fr)]">
        <Choice label={t('Projet')} value={projectId && names[projectId] ? projectId : ALL} options={names} onChange={(value) => set({ projet: value === ALL ? null : value })} />
        <Choice label={t('Répartir par')} className="xl:hidden" value={by} options={Object.fromEntries(Object.entries(DIMENSIONS).map(([id, { label }]) => [id, label])) as Record<Dimension, string>} onChange={(value) => set({ par: value })} />
        <Tabs selectedKey={by} onSelectionChange={(key) => set({ par: String(key) })} className="justify-self-end max-xl:hidden">
          <Tabs.ListContainer><Tabs.List aria-label={t('Répartir par')}>{Object.entries(DIMENSIONS).map(([id, { label }]) => <Tabs.Tab key={id} id={id} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer>
        </Tabs>
      </div>
      <Loaded state={state}>
        {({ summary: { totals, previous, active_days, daily_average_seconds, best_day }, timeline, rows, ...shown }) => {
          if (!totals.human_seconds && !totals.agent_seconds) return <Panel><Empty title={t('Rien sur cette période.')} action={<LinkButton href="/appareil" variant="outline">{t('Connecter VS Code')}</LinkButton>}>{t('Choisis d’autres dates, ou un autre projet.')}</Empty></Panel>;
          const delta = change(totals.human_seconds, previous?.human_seconds);
          const { one, label } = DIMENSIONS[shown.by];
          return (
            <div className="grid gap-5">
              <Panel title={t('Activité')} action={<Legend />}>
                <dl className="mb-7 flex flex-wrap gap-x-12 gap-y-5">
                  <div><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who="human" />{t('Ton temps')}</dt><dd className="mt-1.5 flex flex-wrap items-baseline gap-x-3"><strong className="text-[2.25rem] font-extrabold leading-none tracking-[-0.04em]">{formatDuration(totals.human_seconds)}</strong>{delta && <span className="text-sm text-muted">{t('{0} par rapport à avant', delta.text)}</span>}</dd></div>
                  <div><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who="agent" />{t('Agents')}</dt><dd className="mt-1.5 text-[2.25rem] font-extrabold leading-none tracking-[-0.04em]">{formatDuration(totals.agent_seconds)}</dd></div>
                  {active_days > 1 && <div className="self-end text-[0.9375rem] text-muted">{t('{0} jours actifs, {1} en moyenne{2}', active_days, formatDuration(daily_average_seconds), best_day && t(', record le {0}', formatDay(best_day, long)))}</div>}
                </dl>
                <ActivityChart points={timeline.points} interval={shown.interval} timeZone={zone} />
              </Panel>
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={1} title={label}>{rows.length ? <TimeTable first={one} rows={rows} href={shown.by === 'project' ? (id) => `/app/projets/${id}` : undefined} /> : <p className="text-muted">{t('Rien de mesuré ici. Vérifie que ces noms ne sont pas masqués dans les réglages.')}</p>}</Panel>
                {rows.length > 1 && <Panel index={2} title={t('Parts de ton temps')}><Donut rows={rows} unit={t('de code')} /></Panel>}
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
