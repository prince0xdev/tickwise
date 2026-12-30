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
  project: { label: 'Projects', one: 'Project' }, language: { label: 'Languages', one: 'Language' }, category: { label: 'Activities', one: 'Activity' }, branch: { label: 'Branches', one: 'Branch' },
  file: { label: 'Files', one: 'File' }, editor: { label: 'Editors', one: 'Editor' }, machine: { label: 'Machines', one: 'Machine' },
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
  const names: Record<string, string> = { [ALL]: t('All projects'), ...Object.fromEntries((projects.data ?? []).map((project) => [project.id, project.name])) };

  return (
    <>
      <PageHeader title={t('Analysis')} action={<PeriodPicker choice={choice} />}>{period.from === period.to ? formatDay(period.to) : t('From {0} to {1}', formatDay(period.from, long), formatDay(period.to, long))}</PageHeader>
      <div className="mb-5 grid items-end gap-4 sm:grid-cols-[16rem_minmax(0,1fr)]">
        <Choice label={t('Project')} value={projectId && names[projectId] ? projectId : ALL} options={names} onChange={(value) => set({ projet: value === ALL ? null : value })} />
        <Choice label={t('Split by')} className="xl:hidden" value={by} options={Object.fromEntries(Object.entries(DIMENSIONS).map(([id, { label }]) => [id, label])) as Record<Dimension, string>} onChange={(value) => set({ par: value })} />
        <Tabs selectedKey={by} onSelectionChange={(key) => set({ par: String(key) })} className="justify-self-end max-xl:hidden">
          <Tabs.ListContainer><Tabs.List aria-label={t('Split by')}>{Object.entries(DIMENSIONS).map(([id, { label }]) => <Tabs.Tab key={id} id={id} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer>
        </Tabs>
      </div>
      <Loaded state={state}>
        {({ summary: { totals, previous, active_days, daily_average_seconds, best_day }, timeline, rows, ...shown }) => {
          if (!totals.human_seconds && !totals.agent_seconds) return <Panel><Empty title={t('Nothing in this period.')} action={<LinkButton href="/appareil" variant="outline">{t('Connect VS Code')}</LinkButton>}>{t('Choose other dates, or another project.')}</Empty></Panel>;
          const delta = change(totals.human_seconds, previous?.human_seconds);
          const { one, label } = DIMENSIONS[shown.by];
          return (
            <div className="grid gap-5">
              <Panel title={t('Activity')} action={<Legend />}>
                <dl className="mb-7 flex flex-wrap gap-x-12 gap-y-5">
                  <div><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who="human" />{t('Your time')}</dt><dd className="mt-1.5 flex flex-wrap items-baseline gap-x-3"><strong className="text-[2.25rem] font-extrabold leading-none tracking-[-0.04em]">{formatDuration(totals.human_seconds)}</strong>{delta && <span className="text-sm text-muted">{t('{0} compared with before', delta.text)}</span>}</dd></div>
                  <div><dt className="flex items-center gap-2 text-[0.9375rem]"><Mark who="agent" />{t('Agents')}</dt><dd className="mt-1.5 text-[2.25rem] font-extrabold leading-none tracking-[-0.04em]">{formatDuration(totals.agent_seconds)}</dd></div>
                  {active_days > 1 && <div className="self-end text-[0.9375rem] text-muted">{t('{0} active days, {1} on average{2}', active_days, formatDuration(daily_average_seconds), best_day && t(', best on {0}', formatDay(best_day, long)))}</div>}
                </dl>
                <ActivityChart points={timeline.points} interval={shown.interval} timeZone={zone} />
              </Panel>
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
                <Panel index={1} title={label}>{rows.length ? <TimeTable first={one} rows={rows} href={shown.by === 'project' ? (id) => `/app/projets/${id}` : undefined} /> : <p className="text-muted">{t('Nothing measured here. Check that these names aren’t hidden in your settings.')}</p>}</Panel>
                {rows.length > 1 && <Panel index={2} title={t('Shares of your time')}><Donut rows={rows} unit={t('of coding')} /></Panel>}
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
