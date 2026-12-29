'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Label, Radio, RadioGroup } from '@heroui/react';
import { ArrowLeft, ChartColumn, Pencil } from 'lucide-react';
import { formatDay, formatDuration, formatUsd, type Commit, type Integration, type Project, type PullRequest } from '@tickwise/core';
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
              <PageHeader back={<p className="mb-3"><Link href="/app/projets" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" />Projets</Link></p>} title={<>{project.color && <span aria-hidden="true" className="mr-3 inline-block size-4 rounded-[5px]" style={{ background: project.color }} />}{project.name}</>} action={<div className="flex flex-wrap gap-3"><LinkButton href={`/app/analyse?projet=${project.id}`} variant="outline"><ChartColumn size={16} aria-hidden="true" />Analyser</LinkButton><Edit project={project} onDone={state.reload} /></div>}>
                Suivi depuis le {formatDay(project.first_seen_at, { day: 'numeric', month: 'long', year: 'numeric' })}{project.repository && /^https:\/\//.test(project.repository.url) && <>, dépôt <a href={project.repository.url} target="_blank" rel="noreferrer" className="font-semibold text-foreground underline underline-offset-4">{project.repository.full_name}</a></>}
              </PageHeader>
              <div className="grid gap-5">
                <div className="grid gap-5 sm:grid-cols-3">
                  <KeyFigures hero="human" items={[
                    { label: 'Toi', icon: <Mark who="human" />, value: formatDuration(totals.human_seconds), note: 'sur 30 jours' },
                    { label: 'Agents', icon: <Mark who="agent" />, value: formatDuration(totals.agent_seconds), note: `${formatDuration(totals.agent_wall_seconds)} au calendrier` },
                    { label: 'Coût IA estimé', value: formatUsd(totals.ai_cost_usd), note: 'calculé avec les tokens' },
                  ]} />
                </div>
                <div className="grid items-start gap-5 xl:grid-cols-2">
                  <Panel index={3} title="Branches">{branches.length ? <TimeTable first="Branche" rows={branches.map((branch) => ({ ...branch, key: branch.name, label: branch.name }))} /> : <p className="text-muted">Aucune branche connue. Vérifie que leurs noms ne sont pas masqués dans les réglages.</p>}</Panel>
                  <Panel index={4} title="Fichiers">{files.length ? <TimeTable first="Fichier" rows={files.map((file) => ({ ...file, key: file.path, label: file.path }))} /> : <p className="text-muted">Aucun fichier sur les 30 derniers jours.</p>}</Panel>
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

/** Des couleurs à part : l'orange et le bleu disent déjà qui travaille. */
const COLORS = { '#1f9d6b': 'Vert', '#d99a00': 'Ocre', '#c2417c': 'Framboise', '#6a5acd': 'Violet', '#7a7c72': 'Gris' };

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
      <Button variant="outline" onPress={show}><Pencil size={16} aria-hidden="true" />Modifier</Button>
      <FormDialog open={open} onClose={() => setOpen(false)} title="Modifier le projet" submit="Enregistrer" done="Projet enregistré" ready={name.trim() !== '' && !wrong} onSubmit={async () => { await source.request('PATCH', `/projects/${project.id}`, { body: { name: name.trim(), color, hourly_rate: amount } }); onDone(); }}>
        <Field label="Nom" value={name} onChange={setName} required autoFocus />
        <RadioGroup value={color ?? ''} onChange={(value) => setColor(value || null)}>
          <Label className="mb-1">Couleur</Label>
          <div className="flex flex-wrap gap-x-5 gap-y-1">{Object.entries({ '': 'Aucune', ...COLORS }).map(([value, label]) => <Radio key={value} value={value} className="m-0 py-2"><Radio.Content><Radio.Control><Radio.Indicator /></Radio.Control>{value && <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: value }} />}{label}</Radio.Content></Radio>)}</div>
        </RadioGroup>
        <Field label="Taux horaire" value={rate} onChange={setRate} inputMode="decimal" error={wrong ? 'Écris un nombre, comme 45 ou 45,50.' : undefined} hint="Proposé quand tu prépares une facture. Laisse vide si tu ne factures pas." />
      </FormDialog>
    </>
  );
}

/** Archiver se défait. Fusionner, non : on le dit avant. */
function Tidy({ project, onDone }: { project: Project; onDone: () => void }) {
  const { source } = useSource();
  const router = useRouter();
  const projects = useData('merge-projects', (api) => api.projects());
  const [target, setTarget] = useState('');
  const { ask, dialog } = useConfirm();
  const others = (projects.data ?? []).filter((item) => item.id !== project.id);
  const into = others.find((item) => item.id === target);
  const archive = async () => { if (await attempt(() => source.request('PATCH', `/projects/${project.id}`, { body: { archived: !project.archived } }), project.archived ? 'Projet de nouveau en cours' : 'Projet archivé')) onDone(); };
  return (
    <Panel index={7} title="Ranger">
      <div className="grid items-start gap-x-12 gap-y-7 lg:grid-cols-2">
        <div><p className="font-semibold">{project.archived ? 'Ce projet est archivé' : 'Archiver'}</p><p className="mb-4 mt-1 text-muted">Il quitte la liste des projets. Son temps reste dans tes totaux.</p><Button variant="outline" onPress={archive}>{project.archived ? 'Le remettre en cours' : 'Archiver ce projet'}</Button></div>
        {others.length > 0 && <div><p className="font-semibold">Fusionner avec un autre projet</p><p className="mb-4 mt-1 text-muted">Pour un même projet compté sous deux noms.</p>
          <div className="flex items-end gap-3"><Choice label="Tout déplacer vers" value={target} options={Object.fromEntries(others.map((item) => [item.id, item.name]))} onChange={setTarget} className="min-w-0 flex-1" /><Button variant="outline" isDisabled={!into} onPress={() => ask({ title: `Fusionner dans ${into!.name} ?`, text: <>Tout le temps de <strong>{project.name}</strong> passe dans <strong>{into!.name}</strong>. Cela ne se défait pas.</>, action: 'Fusionner', done: 'Projets fusionnés', run: async () => { await source.request('POST', `/projects/${into!.id}/merge`, { body: { source_project_id: project.id } }); router.push(`/app/projets/${into!.id}`); } })}>Fusionner</Button></div></div>}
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
    <Panel index={5} title="Commits et fusions" hint={repository ? `Le temps passé entre deux commits de ${repository.full_name}.` : undefined} action={repository && <Button variant="ghost" size="sm" onPress={() => ask({ title: 'Délier ce dépôt ?', text: 'Les commits ne seront plus affichés ici. Ton temps ne change pas.', action: 'Délier', done: 'Dépôt délié', run: async () => { await source.request('DELETE', `/projects/${project.id}/repository`); onDone(); } })}>Délier</Button>}>
      {repository ? <History id={project.id} /> : <Empty title="Aucun dépôt relié." action={<Button variant="outline" onPress={() => setPicking(true)}>Relier un dépôt</Button>}>Relie GitHub ou GitLab pour voir le temps passé par commit.</Empty>}
      {dialog}
      {picking && <PickRepository projectId={project.id} onClose={() => setPicking(false)} onDone={onDone} />}
    </Panel>
  );
}

const Both = ({ human, agent }: { human: number; agent: number }) => <span className="flex items-center gap-4 whitespace-nowrap text-[0.9375rem]"><span className="flex items-center gap-2"><Mark who="human" /><strong>{formatDuration(human)}</strong></span><span className="flex items-center gap-2 text-muted"><Mark who="agent" />{formatDuration(agent)}</span></span>;
const STATES = { open: 'Ouverte', closed: 'Fermée', merged: 'Fusionnée' } as const;

function History({ id }: { id: string }) {
  const state = useData(`history-${id}`, async (source) => { const [commits, pulls] = await Promise.all([source.list<Commit>(`/projects/${id}/commits`), source.list<PullRequest>(`/projects/${id}/pull-requests`)]); return { commits, pulls }; });
  const [all, setAll] = useState(false);
  return (
    <Loaded state={state}>
      {({ commits, pulls }) => (
        <div className="grid items-start gap-x-12 gap-y-9 xl:grid-cols-2">
          <section><h3 className="mb-4 text-base">Commits</h3>{commits.length ? <><Rows>{commits.slice(0, all ? undefined : 6).map((commit) => <RowItem key={commit.sha} title={commit.message.split('\n')[0]} detail={<><span className="mono">{commit.sha.slice(0, 7)}</span>, {commit.author}, {formatDay(commit.committed_at, { day: 'numeric', month: 'long' })}{commit.branch && <>, <span className="mono">{commit.branch}</span></>}</>}><Both human={commit.human_seconds} agent={commit.agent_seconds} /></RowItem>)}</Rows>{commits.length > 6 && !all && <Button variant="ghost" size="sm" className="mt-4" onPress={() => setAll(true)}>Voir les {commits.length} commits</Button>}</> : <p className="text-muted">Aucun commit sur les 30 derniers jours.</p>}</section>
          <section><h3 className="mb-4 text-base">Demandes de fusion</h3>{pulls.length ? <Rows>{pulls.map((pull) => <RowItem key={pull.number} title={isWebUrl(pull.url) ? <a href={pull.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">{pull.title}</a> : pull.title} detail={<>n° {pull.number}, {pull.commits} commit{pull.commits > 1 ? 's' : ''} <Tag tone={pull.state === 'merged' ? 'good' : 'plain'}>{STATES[pull.state]}</Tag></>}><Both human={pull.human_seconds} agent={pull.agent_seconds} /></RowItem>)}</Rows> : <p className="text-muted">Aucune demande de fusion.</p>}</section>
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
    <FormDialog open onClose={onClose} title="Relier un dépôt" submit="Relier" done="Dépôt relié" ready={Boolean(pick)} onSubmit={async () => { await source.request('PUT', `/projects/${projectId}/repository`, { body: { integration_id: pick!.integration, full_name: pick!.full_name } }); onDone(); }}>
      <Loaded state={state}>
        {(accounts) => accounts.length ? (
          <div className="grid gap-4">
            <Field label="Chercher" value={search} onChange={setSearch} autoFocus />
            <RadioGroup aria-label="Dépôt" value={chosen} onChange={setChosen} className="max-h-72 overflow-y-auto">{shown.map((item) => <Radio key={item.key} value={item.key} className="m-0 py-2"><Radio.Content className="text-base"><Radio.Control><Radio.Indicator /></Radio.Control><span className="[overflow-wrap:anywhere]">{item.full_name}</span></Radio.Content></Radio>)}{!shown.length && <p className="text-muted">Aucun dépôt ne porte ce nom.</p>}</RadioGroup>
          </div>
        ) : <Empty title="Aucun compte relié." action={<LinkButton href="/app/reglages/integrations">Ouvrir les intégrations</LinkButton>}>Relie d’abord GitHub ou GitLab.</Empty>}
      </Loaded>
    </FormDialog>
  );
}
type Repo = { full_name: string };
