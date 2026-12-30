'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Label, Radio, RadioGroup } from '@heroui/react';
import { ArrowLeft, ChartColumn, Pencil } from 'lucide-react';
import { type Commit, formatDay, formatDuration, formatUsd, type Integration, type Project, type PullRequest, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { useSource } from '../providers';
import { TimeTable } from '../charts';
import { Choice, Field, FormDialog, RowItem, Rows, Tag, useConfirm } from '../forms';
import { isWebUrl } from '@/lib/view';
import { attempt, Empty, KeyFigures, LinkButton, Loaded, Mark, PageHeader, Panel } from '../ui';

export function ProjectDetail({ id }: { id: string }) {
  const state = useData(`project-${id}`, (source) => source.project(id));
  return (
    <>
      <Loaded state={state}>
        {({ project, branches, files }) => {
          const { totals } = project;
          return (
            <>
              <PageHeader back={<p className="mb-3"><Link href="/app/projects" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" />{t('Projects')}</Link></p>} title={<>{project.color && <span aria-hidden="true" className="mr-3 inline-block size-4 rounded-[5px]" style={{ background: project.color }} />}{project.name}</>} action={<div className="flex flex-wrap gap-3"><LinkButton href={`/app/analysis?project=${project.id}`} variant="outline"><ChartColumn size={16} aria-hidden="true" />{t('Analyse')}</LinkButton><Edit project={project} onDone={state.reload} /></div>}>
                {t('Tracked since {0}', formatDay(project.first_seen_at, { day: 'numeric', month: 'long', year: 'numeric' }))}{project.repository && /^https:\/\//.test(project.repository.url) && <>{t(', repository ')}<a href={project.repository.url} target="_blank" rel="noreferrer" className="font-semibold text-foreground underline underline-offset-4">{project.repository.full_name}</a></>}
              </PageHeader>
              <div className="grid gap-5">
                <div className="grid gap-5 sm:grid-cols-3">
                  <KeyFigures hero="human" items={[
                    { label: t('You'), icon: <Mark who="human" />, value: formatDuration(totals.human_seconds), note: t('over 30 days') },
                    { label: t('Agents'), icon: <Mark who="agent" />, value: formatDuration(totals.agent_seconds), note: t('{0} on the clock', formatDuration(totals.agent_wall_seconds)) },
                    { label: t('Estimated AI cost'), value: formatUsd(totals.ai_cost_usd), note: t('based on tokens') },
                  ]} />
                </div>
                <div className="grid items-start gap-5 xl:grid-cols-2">
                  <Panel index={3} title={t('Branches')}>{branches.length ? <TimeTable first={t('Branch')} rows={branches.map((branch) => ({ ...branch, key: branch.name, label: branch.name }))} /> : <p className="text-muted">{t('No known branches. Check that their names aren’t hidden in your settings.')}</p>}</Panel>
                  <Panel index={4} title={t('Files')}>{files.length ? <TimeTable first={t('File')} rows={files.map((file) => ({ ...file, key: file.path, label: file.path }))} /> : <p className="text-muted">{t('No files in the last 30 days.')}</p>}</Panel>
                </div>
                <Repository project={project} onDone={state.reload} />
                <Tidy key={`${project.id}-${project.archived}`} project={project} onDone={state.reload} />
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

/** Separate colors: orange and blue already say who works. */
const COLORS = words({ '#1f9d6b': 'Green', '#d99a00': 'Ochre', '#c2417c': 'Raspberry', '#6a5acd': 'Purple', '#7a7c72': 'Grey' });

function Edit({ project, onDone }: { project: Project; onDone: () => void }) {
  const { source } = useSource();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const [color, setColor] = useState(project.color);
  const [rate, setRate] = useState('');
  const amount = rate.trim() === '' ? null : Number(rate.replace(',', '.'));
  const wrong = amount !== null && !(amount >= 0);
  const show = () => { setName(project.name); setColor(project.color); setRate(project.hourly_rate === null ? '' : String(project.hourly_rate)); setOpen(true); };
  return (
    <>
      <Button variant="outline" onPress={show}><Pencil size={16} aria-hidden="true" />{t('Edit')}</Button>
      <FormDialog open={open} onClose={() => setOpen(false)} title={t('Edit the project')} submit={t('Save')} done={t('Project saved')} ready={name.trim() !== '' && !wrong} onSubmit={async () => { await source.request('PATCH', `/projects/${project.id}`, { body: { name: name.trim(), color, hourly_rate: amount } }); onDone(); }}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus />
        <RadioGroup value={color ?? ''} onChange={(value) => setColor(value || null)}>
          <Label className="mb-1">{t('Colour')}</Label>
          <div className="flex flex-wrap gap-x-5 gap-y-1">{Object.entries({ '': t('None'), ...COLORS }).map(([value, label]) => <Radio key={value} value={value} className="m-0 py-2"><Radio.Content><Radio.Control><Radio.Indicator /></Radio.Control>{value && <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: value }} />}{label}</Radio.Content></Radio>)}</div>
        </RadioGroup>
        <Field label={t('Hourly rate')} value={rate} onChange={setRate} inputMode="decimal" error={wrong ? t('Enter a number, like 45 or 45.50.') : undefined} hint={t('Suggested when you prepare an invoice. Leave empty if you don’t bill.')} />
      </FormDialog>
    </>
  );
}

/** Archiving can be undone. Merging can't: we say so first. */
function Tidy({ project, onDone }: { project: Project; onDone: () => void }) {
  const { source } = useSource();
  const router = useRouter();
  const projects = useData('merge-projects', (api) => api.projects());
  const [target, setTarget] = useState('');
  const { ask, dialog } = useConfirm();
  const others = (projects.data ?? []).filter((item) => item.id !== project.id);
  const into = others.find((item) => item.id === target);
  const archive = async () => { if (await attempt(() => source.request('PATCH', `/projects/${project.id}`, { body: { archived: !project.archived } }), project.archived ? t('Project active again') : t('Project archived'))) onDone(); };
  return (
    <Panel index={7} title={t('Tidy up')}>
      <div className="grid items-start gap-x-12 gap-y-7 lg:grid-cols-2">
        <div><p className="font-semibold">{project.archived ? t('This project is archived') : t('Archive')}</p><p className="mb-4 mt-1 text-muted">{t('It leaves the project list. Its time stays in your totals.')}</p><Button variant="outline" onPress={archive}>{project.archived ? t('Make it active again') : t('Archive this project')}</Button></div>
        {others.length > 0 && <div><p className="font-semibold">{t('Merge with another project')}</p><p className="mb-4 mt-1 text-muted">{t('For one project counted under two names.')}</p>
          <div className="flex items-end gap-3"><Choice label={t('Move everything to')} value={target} options={Object.fromEntries(others.map((item) => [item.id, item.name]))} onChange={setTarget} className="min-w-0 flex-1" /><Button variant="outline" isDisabled={!into} onPress={() => ask({ title: t('Merge into {0}?', into!.name), text: <>{t('All the time from ')}<strong>{project.name}</strong>{t(' moves to ')}<strong>{into!.name}</strong>{t('. This can’t be undone.')}</>, action: t('Merge'), done: t('Projects merged'), run: async () => { await source.request('POST', `/projects/${into!.id}/merge`, { body: { source_project_id: project.id } }); router.push(`/app/projects/${into!.id}`); } })}>{t('Merge')}</Button></div></div>}
      </div>
      {dialog}
    </Panel>
  );
}

function Repository({ project, onDone }: { project: Project; onDone: () => void }) {
  const { source } = useSource();
  const [picking, setPicking] = useState(false);
  const { ask, dialog } = useConfirm();
  const { repository } = project;
  return (
    <Panel index={5} title={t('Commits and merges')} hint={repository ? t('Time spent between two commits of {0}.', repository.full_name) : undefined} action={repository && <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Unlink this repository?'), text: t('Commits won’t show here any more. Your time doesn’t change.'), action: t('Unlink'), done: t('Repository unlinked'), run: async () => { await source.request('DELETE', `/projects/${project.id}/repository`); onDone(); } })}>{t('Unlink')}</Button>}>
      {repository ? <History id={project.id} /> : <Empty title={t('No repository linked.')} action={<Button variant="outline" onPress={() => setPicking(true)}>{t('Link a repository')}</Button>}>{t('Connect GitHub or GitLab to see the time spent per commit.')}</Empty>}
      {dialog}
      {picking && <PickRepository projectId={project.id} onClose={() => setPicking(false)} onDone={onDone} />}
    </Panel>
  );
}

const Both = ({ human, agent }: { human: number; agent: number }) => <span className="flex items-center gap-4 whitespace-nowrap text-[0.9375rem]"><span className="flex items-center gap-2"><Mark who="human" /><strong>{formatDuration(human)}</strong></span><span className="flex items-center gap-2 text-muted"><Mark who="agent" />{formatDuration(agent)}</span></span>;
const STATES = words({ open: 'Open', closed: 'Closed', merged: 'Merged' } as const);

function History({ id }: { id: string }) {
  const state = useData(`history-${id}`, async (source) => { const [commits, pulls] = await Promise.all([source.list<Commit>(`/projects/${id}/commits`), source.list<PullRequest>(`/projects/${id}/pull-requests`)]); return { commits, pulls }; });
  const [all, setAll] = useState(false);
  return (
    <Loaded state={state}>
      {({ commits, pulls }) => (
        <div className="grid items-start gap-x-12 gap-y-9 xl:grid-cols-2">
          <section><h3 className="mb-4 text-base">{t('Commits')}</h3>{commits.length ? <><Rows>{commits.slice(0, all ? undefined : 6).map((commit) => <RowItem key={commit.sha} title={commit.message.split('\n')[0]} detail={<><span className="mono">{commit.sha.slice(0, 7)}</span>, {commit.author}, {formatDay(commit.committed_at, { day: 'numeric', month: 'long' })}{commit.branch && <>, <span className="mono">{commit.branch}</span></>}</>}><Both human={commit.human_seconds} agent={commit.agent_seconds} /></RowItem>)}</Rows>{commits.length > 6 && !all && <Button variant="ghost" size="sm" className="mt-4" onPress={() => setAll(true)}>{t('Show all {0} commits', commits.length)}</Button>}</> : <p className="text-muted">{t('No commits in the last 30 days.')}</p>}</section>
          <section><h3 className="mb-4 text-base">{t('Pull requests')}</h3>{pulls.length ? <Rows>{pulls.map((pull) => <RowItem key={pull.number} title={isWebUrl(pull.url) ? <a href={pull.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">{pull.title}</a> : pull.title} detail={<>{t('no. {0}, {1} commit{2} ', pull.number, pull.commits, pull.commits > 1 ? 's' : '')}<Tag tone={pull.state === 'merged' ? 'good' : 'plain'}>{STATES[pull.state]}</Tag></>}><Both human={pull.human_seconds} agent={pull.agent_seconds} /></RowItem>)}</Rows> : <p className="text-muted">{t('No pull requests.')}</p>}</section>
        </div>
      )}
    </Loaded>
  );
}

function PickRepository({ projectId, onClose, onDone }: { projectId: string; onClose: () => void; onDone: () => void }) {
  const { source } = useSource();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState('');
  const state = useData('repositories', async (api) => {
    const found = (await api.list<Integration>('/integrations')).filter((item) => item.status === 'connected' && (item.provider === 'github' || item.provider === 'gitlab'));
    return Promise.all(found.map(async (integration) => ({ integration, repositories: await api.list<Repo>(`/integrations/${integration.id}/repositories`) })));
  });
  const all = (state.data ?? []).flatMap(({ integration, repositories }) => repositories.map((item) => ({ ...item, key: `${integration.id} ${item.full_name}`, integration: integration.id })));
  const shown = all.filter((item) => item.full_name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 30);
  const pick = all.find((item) => item.key === chosen);
  return (
    <FormDialog open onClose={onClose} title={t('Link a repository')} submit={t('Connect')} done={t('Repository linked')} ready={Boolean(pick)} onSubmit={async () => { await source.request('PUT', `/projects/${projectId}/repository`, { body: { integration_id: pick!.integration, full_name: pick!.full_name } }); onDone(); }}>
      <Loaded state={state}>
        {(accounts) => accounts.length ? (
          <div className="grid gap-4">
            <Field label={t('Search')} value={search} onChange={setSearch} autoFocus />
            <RadioGroup aria-label={t('Repository')} value={chosen} onChange={setChosen} className="max-h-72 overflow-y-auto">{shown.map((item) => <Radio key={item.key} value={item.key} className="m-0 py-2"><Radio.Content className="text-base"><Radio.Control><Radio.Indicator /></Radio.Control><span className="[overflow-wrap:anywhere]">{item.full_name}</span></Radio.Content></Radio>)}{!shown.length && <p className="text-muted">{t('No repository has that name.')}</p>}</RadioGroup>
          </div>
        ) : <Empty title={t('No account connected.')} action={<LinkButton href="/app/settings/integrations">{t('Open integrations')}</LinkButton>}>{t('Connect GitHub or GitLab first.')}</Empty>}
      </Loaded>
    </FormDialog>
  );
}
type Repo = { full_name: string };
