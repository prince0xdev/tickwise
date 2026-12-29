'use client';

import { useState } from 'react';
import { Avatar, Button, Checkbox, CheckboxGroup, Form, Label, Tabs } from '@heroui/react';
import { Plus } from 'lucide-react';
import { localeTag, type AiBudget, type Consent, formatDay, formatDuration, formatPercent, formatUsd, type Member, t, type Team, type TeamDashboard, type TeamInvite, type User, words } from '@tickwise/core';
import type { TeamView } from '@/lib/source';
import { useData } from '@/lib/use-data';
import { usePeriod } from '@/lib/use-period';
import { useSource } from '../providers';
import { Spark, TimeTable } from '../charts';
import { Choice, Field, FormDialog, RowItem, Rows, Tag, useConfirm } from '../forms';
import { attempt, Empty, Gauge, KeyFigures, LinkButton, Loaded, Mark, PageHeader, Panel, PeriodPicker, Toggle } from '../ui';

const VIEWS = words({ ensemble: 'Vue d’ensemble', partage: 'Mon partage', membres: 'Membres', tableaux: 'Tableaux' } as const);
type ViewKey = keyof typeof VIEWS;
const ROLES = words({ owner: 'Propriétaire', admin: 'Administrateur', member: 'Membre', viewer: 'Lecture seule' } as const);
const GIVEN = { admin: ROLES.admin, member: ROLES.member, viewer: ROLES.viewer };
const CONSENT = words({ pending: 'n’a pas encore choisi son partage', granted: 'partage une partie de son temps', revoked: 'ne partage rien' } as const);
const manages = (team: Team) => team.role === 'owner' || team.role === 'admin';

export function TeamScreen() {
  const { source } = useSource();
  const choice = usePeriod('semaine');
  const { period, params, set } = choice;
  const raw = params.get('vue');
  const tab: ViewKey = raw && raw in VIEWS ? (raw as ViewKey) : 'ensemble';
  const id = params.get('equipe') ?? undefined;
  const board = params.get('tableau') ?? undefined;
  const token = params.get('rejoindre');
  const state = useData(`team-${id}-${board}-${period.from}-${period.to}`, (api) => api.team(period, id, board));
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const start = () => { setName(''); setCreating(true); };
  const view = state.data;
  const join = () => attempt(async () => { const team = await source.request<Team>('POST', '/teams/join', { body: { token } }); set({ rejoindre: null, equipe: team.id, vue: 'partage' }); state.reload(); }, t('Équipe rejointe'));
  return (
    <>
      <PageHeader title={view?.team.name ?? t('Équipe')} action={view && tab === 'ensemble' ? <PeriodPicker choice={choice} /> : undefined}>{view ? t('{0} personne{1}. Chacun choisit ce qu’il partage.', view.team.members, view.team.members > 1 ? 's' : '') : undefined}</PageHeader>
      {token && <Panel className="mb-5 bg-glacier"><div className="flex flex-wrap items-center justify-between gap-4"><p><strong>{t('On t’invite dans une équipe.')}</strong>{t(' Rien n’est partagé en entrant : tu choisis après.')}</p><div className="flex gap-2"><Button onPress={join}>{t('Rejoindre')}</Button><Button variant="ghost" onPress={() => set({ rejoindre: null })}>{t('Non merci')}</Button></div></div></Panel>}
      {view && (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <Tabs selectedKey={tab} onSelectionChange={(key) => set({ vue: String(key) })} className="min-w-0 max-sm:w-full"><Tabs.ListContainer className="max-w-full overflow-x-auto"><Tabs.List aria-label={t('Vues de l’équipe')}>{Object.entries(VIEWS).map(([key, label]) => <Tabs.Tab key={key} id={key} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer></Tabs>
          <div className="flex items-end gap-3">{view.teams.length > 1 && <Choice label="" name={t('Équipe')} value={view.team.id} options={Object.fromEntries(view.teams.map((team) => [team.id, team.name]))} onChange={(value) => set({ equipe: value, tableau: null })} className="w-48" />}<Button variant="outline" onPress={start}><Plus size={16} aria-hidden="true" />{t('Équipe')}</Button></div>
        </div>
      )}
      <Loaded state={state}>{(shown) => !shown ? <Panel><Empty title={t('Tu n’as pas encore d’équipe.')} action={<Button onPress={start}>{t('Créer une équipe')}</Button>}>{t('Une équipe partage le temps de certains projets et un budget IA. Tu choisis toujours ce que tu partages.')}</Empty></Panel>
        : tab === 'partage' ? <Sharing key={shown.team.id} teamId={shown.team.id} initial={shown.consent} />
        : tab === 'membres' ? <Members key={shown.team.id} team={shown.team} onChanged={state.reload} />
        : tab === 'tableaux' ? <Dashboards key={shown.team.id} team={shown.team} list={shown.dashboards} onChanged={state.reload} />
        : <Overview view={shown} reload={state.reload} pick={(value) => set({ tableau: value })} />}</Loaded>
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('Nouvelle équipe')} submit={t('Créer')} done={t('Équipe créée')} ready={name.trim() !== ''} onSubmit={async () => { const team = await source.request<Team>('POST', '/teams', { body: { name: name.trim() } }); set({ equipe: team.id, tableau: null, vue: 'membres' }); state.reload(); }}>
        <Field label={t('Nom')} value={name} onChange={setName} required autoFocus />
      </FormDialog>
    </>
  );
}

function Overview({ view: { team, stats, budget, dashboards, dashboard }, pick, reload }: { view: TeamView; pick: (id: string) => void; reload: () => void }) {
  const admin = manages(team);
  const crossed = budget?.alert_thresholds.filter((threshold) => budget.ratio * 100 >= threshold).at(-1);
  return (
    <div className="grid gap-5">
      {dashboards.length > 1 && <Choice label={t('Tableau')} value={dashboard?.id ?? ''} options={Object.fromEntries(dashboards.map((item) => [item.id, item.name]))} onChange={pick} className="max-w-xs" />}
      {!stats && <Panel><Empty title={t('Pas encore de tableau.')} action={admin ? <LinkButton href="/app/equipe?vue=tableaux" variant="outline">{t('Créer un tableau')}</LinkButton> : undefined}>{t('Un tableau réunit les projets partagés par les membres.')}</Empty></Panel>}
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1.6fr]">
        {stats && <KeyFigures hero="human" items={[
          { label: t('Temps partagé'), icon: <Mark who="human" />, value: formatDuration(stats.totals.human_seconds), note: t('par toute l’équipe'), chart: <Spark tone="human" values={stats.timeline.points.map((point) => point.human_seconds)} /> },
          { label: t('Temps de vos agents'), icon: <Mark who="agent" />, value: formatDuration(stats.totals.agent_seconds), note: t('toutes sessions comprises'), chart: <Spark tone="agent" values={stats.timeline.points.map((point) => point.agent_seconds)} /> },
        ]} />}
        <Panel index={2} title={t('Budget IA du mois')} action={admin && <EditBudget teamId={team.id} budget={budget} onDone={reload} />}>
          {budget ? (<>
          <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4"><strong className="text-[2rem] font-extrabold leading-none tracking-[-0.035em]">{formatUsd(budget.spent_usd)}</strong><span className="text-muted">{t('sur {0}, soit {1}', formatUsd(budget.monthly_limit_usd), formatPercent(budget.ratio))}</span></p>
          <Gauge label={t('Budget IA du mois')} ratio={budget.ratio} tone="agent" marks={budget.alert_thresholds.filter((mark) => mark < 100)} />
          <p className="mt-4 text-sm text-muted">{crossed ? <strong className="text-danger">{t('Le seuil de {0} % est dépassé.', crossed)}</strong> : t('Une alerte part à {0}.', budget.alert_thresholds.map((level) => formatPercent(level / 100)).join(t(' et à ')))}{t(' Montants estimés à partir des tokens.')}</p>
          </>) : <p className="text-muted">{t('Aucun budget. Fixe un montant pour être prévenu avant de le dépasser.')}</p>}
        </Panel>
      </div>
      {stats && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Panel index={3} title={t('Projets partagés')}><TimeTable first={t('Projet')} human={t('Équipe')} rows={stats.projects} /></Panel>
          <Panel index={4} title={t('Ce que chacun partage')} hint={dashboard?.anonymous ? t('Les noms sont cachés sur ce tableau.') : t('Par ordre alphabétique, sans score ni classement.')}>
            <ul className="divide-y divide-border">
              {[...stats.members].sort((a, b) => a.label.localeCompare(b.label, localeTag())).map((member) => (
                <li key={member.key} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0"><Avatar className="size-10"><Avatar.Fallback className="bg-default font-bold text-foreground">{member.label[0]}</Avatar.Fallback></Avatar><span className="flex-1 font-semibold">{member.label}</span><span className="flex w-20 items-center justify-end gap-2 whitespace-nowrap"><Mark who="human" />{formatDuration(member.human_seconds)}</span><span className="flex w-20 items-center justify-end gap-2 whitespace-nowrap sm:w-24"><Mark who="agent" />{formatDuration(member.agent_seconds)}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}

function EditBudget({ teamId, budget, onDone }: { teamId: string; budget: AiBudget | null; onDone: () => void }) {
  const { source } = useSource();
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState('');
  const [marks, setMarks] = useState('');
  const thresholds = marks.split(/[\s,;]+/).filter(Boolean).map(Number);
  const good = Number(limit.replace(',', '.')) > 0 && thresholds.length > 0 && thresholds.every((value) => value > 0 && value <= 100);
  return (
    <>
      <Button variant="outline" size="sm" onPress={() => { setLimit(budget ? String(budget.monthly_limit_usd) : ''); setMarks((budget?.alert_thresholds ?? [80, 100]).join(', ')); setOpen(true); }}>{budget ? t('Modifier') : t('Fixer un budget')}</Button>
      <FormDialog open={open} onClose={() => setOpen(false)} title={t('Budget IA du mois')} submit={t('Enregistrer')} done={t('Budget enregistré')} size="sm" ready={good} onSubmit={async () => { await source.request('PUT', `/teams/${teamId}/ai/budget`, { body: { monthly_limit_usd: Number(limit.replace(',', '.')), alert_thresholds: thresholds } }); onDone(); }}>
        <Field label={t('Montant en dollars')} value={limit} onChange={setLimit} inputMode="decimal" required autoFocus /><Field label={t('Prévenir à, en %')} value={marks} onChange={setMarks} required hint={t('Plusieurs seuils possibles : 50, 80, 100.')} />
      </FormDialog>
    </>
  );
}

function Members({ team, onChanged }: { team: Team; onChanged: () => void }) {
  const { source, demo } = useSource();
  const admin = manages(team);
  const state = useData(`members-${team.id}`, async (api) => {
    const [members, invites, me] = await Promise.all([api.list<Member>(`/teams/${team.id}/members`), admin ? api.list<TeamInvite>(`/teams/${team.id}/invitations`) : [], api.request<User>('GET', '/me')]);
    return { members, invites, me };
  });
  const refresh = () => { state.reload(); onChanged(); };
  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<keyof typeof GIVEN>('member');
  const [name, setName] = useState(team.name);
  const { ask, dialog } = useConfirm();
  return (
    <>
      <Loaded state={state}>
        {({ members, invites, me }) => (
          <div className="grid gap-5">
            <Panel title={t('Membres')} action={admin && <Button size="sm" onPress={() => { setEmail(''); setInviting(true); }}><Plus size={16} aria-hidden="true" />{t('Inviter')}</Button>}>
              <Rows>{members.map((member) => (
                <RowItem key={member.user_id} icon={<span className="font-bold">{member.username[0]!.toUpperCase()}</span>} title={member.user_id === me.id ? t('{0}, toi', member.username) : member.username} detail={CONSENT[member.consent_status]}>
                  {admin && member.role !== 'owner' ? <Choice label="" name={t('Rôle de {0}', member.username)} value={member.role} options={GIVEN} onChange={async (value) => { if (await attempt(() => source.request('PATCH', `/teams/${team.id}/members/${member.user_id}`, { body: { role: value } }), t('Rôle changé'))) state.reload(); }} className="w-44" /> : <Tag>{ROLES[member.role]}</Tag>}
                  {member.role !== 'owner' && (admin || member.user_id === me.id) && <Button variant="ghost" size="sm" onPress={() => ask(member.user_id === me.id
                    ? { title: t('Quitter cette équipe ?'), text: t('Plus rien de ton temps n’y sera visible.'), action: t('Quitter'), done: t('Équipe quittée'), run: async () => { await source.request('DELETE', `/teams/${team.id}/members/${member.user_id}`); onChanged(); } }
                    : { title: t('Retirer {0} ?', member.username), text: t('Son temps ne sera plus visible dans l’équipe. Son compte ne change pas.'), action: t('Retirer'), done: t('Membre retiré'), run: async () => { await source.request('DELETE', `/teams/${team.id}/members/${member.user_id}`); refresh(); } })}>{member.user_id === me.id ? t('Quitter') : t('Retirer')}</Button>}
                </RowItem>
              ))}</Rows>
            </Panel>
            {invites.length > 0 && <Panel index={1} title={t('Invitations en attente')}><Rows>{invites.map((invite) => (
              <RowItem key={invite.id} title={invite.email} detail={t('{0}, valable jusqu’au {1}', ROLES[invite.role], formatDay(invite.expires_at, { day: 'numeric', month: 'long' }))}><Button variant="ghost" size="sm" onPress={async () => { if (await attempt(() => source.request('DELETE', `/teams/${team.id}/invitations/${invite.id}`), t('Invitation annulée'))) state.reload(); }}>{t('Annuler')}</Button></RowItem>
            ))}</Rows></Panel>}
            {admin && <Panel index={2} title={t('L’équipe')}>
              <Form className="flex items-end gap-3" onSubmit={async (event) => { event.preventDefault(); if (name.trim() && await attempt(() => source.request('PATCH', `/teams/${team.id}`, { body: { name: name.trim() } }), t('Nom enregistré'))) onChanged(); }}><div className="min-w-0 max-w-md flex-1"><Field label={t('Nom')} value={name} onChange={setName} required /></div><Button type="submit" variant="outline" isDisabled={!name.trim() || name.trim() === team.name}>{t('Enregistrer')}</Button></Form>
              {team.role === 'owner' && <Button variant="danger-soft" className="mt-6" onPress={() => ask({ title: t('Supprimer {0} ?', team.name), text: t('Les tableaux et le budget disparaissent. Le temps de chacun reste dans son compte.'), action: t('Supprimer'), done: t('Équipe supprimée'), run: async () => { await source.request('DELETE', `/teams/${team.id}`); onChanged(); } })}>{t('Supprimer l’équipe')}</Button>}
            </Panel>}
          </div>
        )}
      </Loaded>
      {dialog}
      <FormDialog open={inviting} onClose={() => setInviting(false)} title={t('Inviter dans l’équipe')} submit={t('Envoyer l’invitation')} done={demo ? t('Invitation ajoutée. En démonstration, aucun email ne part.') : t('Invitation envoyée')} ready={email.trim() !== ''} onSubmit={async () => { await source.request('POST', `/teams/${team.id}/invitations`, { body: { email: email.trim(), role } }); state.reload(); }}>
        <Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoFocus /><Choice label={t('Rôle')} value={role} options={GIVEN} onChange={setRole} />
      </FormDialog>
    </>
  );
}

function Dashboards({ team, list, onChanged }: { team: Team; list: TeamDashboard[]; onChanged: () => void }) {
  const { source } = useSource();
  const admin = manages(team);
  const members = useData(`dashboard-members-${team.id}`, (api) => api.list<Member>(`/teams/${team.id}/members`));
  const [editing, setEditing] = useState<TeamDashboard | 'nouveau' | null>(null);
  const [name, setName] = useState('');
  const [projects, setProjects] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [anonymous, setAnonymous] = useState(false);
  const { ask, dialog } = useConfirm();
  const open = (board: TeamDashboard | null) => { setName(board?.name ?? ''); setProjects(board?.project_names.join(', ') ?? ''); setChosen(board?.member_ids ?? []); setAnonymous(board?.anonymous ?? false); setEditing(board ?? 'nouveau'); };
  const save = async () => {
    const body = { name: name.trim(), project_names: projects.split(',').map((item) => item.trim()).filter(Boolean), member_ids: chosen, anonymous };
    await (editing === 'nouveau' ? source.request('POST', `/teams/${team.id}/dashboards`, { body }) : source.request('PUT', `/teams/${team.id}/dashboards/${(editing as TeamDashboard).id}`, { body }));
    onChanged();
  };
  return (
    <Panel title={t('Tableaux')} hint={t('Chaque tableau réunit certains projets et certaines personnes.')} action={admin && <Button size="sm" onPress={() => open(null)}><Plus size={16} aria-hidden="true" />{t('Nouveau tableau')}</Button>}>
      {list.length ? <Rows>{list.map((board) => (
        <RowItem key={board.id} title={<>{board.name} {board.anonymous && <Tag>{t('noms cachés')}</Tag>}</>} detail={`${board.project_names.join(', ') || t('Tous les projets partagés')} ; ${board.member_ids.length ? t('{0} personne{1}', board.member_ids.length, board.member_ids.length > 1 ? 's' : '') : t('toute l’équipe')}`}>
          <LinkButton href={`/app/equipe?equipe=${team.id}&tableau=${board.id}`} variant="outline" size="sm">{t('Voir')}</LinkButton>
          {admin && <><Button variant="ghost" size="sm" onPress={() => open(board)}>{t('Modifier')}</Button><Button variant="ghost" size="sm" onPress={() => ask({ title: t('Supprimer « {0} » ?', board.name), text: t('Seul le tableau disparaît. Le temps de chacun ne change pas.'), action: t('Supprimer'), done: t('Tableau supprimé'), run: async () => { await source.request('DELETE', `/teams/${team.id}/dashboards/${board.id}`); onChanged(); } })}>{t('Supprimer')}</Button></>}
        </RowItem>
      ))}</Rows> : <Empty title={t('Aucun tableau.')}>{admin ? t('Crée le premier pour voir les projets partagés.') : t('Un administrateur peut en créer un.')}</Empty>}
      {dialog}
      <FormDialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'nouveau' ? t('Nouveau tableau') : t('Modifier le tableau')} submit={t('Enregistrer')} done={t('Tableau enregistré')} ready={name.trim() !== ''} onSubmit={save}>
        <Field label={t('Nom')} value={name} onChange={setName} required autoFocus />
        <Field label={t('Projets, séparés par des virgules')} value={projects} onChange={setProjects} placeholder="boutique-api, tickwise" hint={t('Laisse vide pour tous les projets partagés.')} />
        <Loaded state={members}>{(people) => <CheckboxGroup value={chosen} onChange={setChosen}><Label className="mb-1">{t('Personnes. Aucune cochée : toute l’équipe.')}</Label><div className="flex flex-wrap gap-x-6">{people.map((member) => <Checkbox key={member.user_id} value={member.user_id} className="m-0 py-2"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{member.username}</Checkbox.Content></Checkbox>)}</div></CheckboxGroup>}</Loaded>
        <Toggle isSelected={anonymous} onChange={setAnonymous} hint={t('Les membres apparaissent sans leur nom.')}>{t('Cacher les noms')}</Toggle>
      </FormDialog>
    </Panel>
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
    <Panel index={5} title={t('Ce que je partage')} hint={t('Rien n’est visible sans ton accord. Tu peux changer d’avis à tout moment.')}>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div className="divide-y divide-border">
          <Toggle isSelected={consent.share_human_time} onChange={(value) => change({ share_human_time: value })}>{t('Mon temps de code')}</Toggle>
          <Toggle isSelected={consent.share_agent_time} onChange={(value) => change({ share_agent_time: value })}>{t('Le temps de mes agents')}</Toggle>
          <Toggle isSelected={consent.share_ai_cost} onChange={(value) => change({ share_ai_cost: value })}>{t('Le coût de mes agents')}</Toggle>
        </div>
        <Loaded state={projects}>
          {(list) => (
            <CheckboxGroup value={consent.project_ids} onChange={(ids) => change({ project_ids: ids })} className="grid gap-1">
              <Label className="mb-1 font-semibold">{t('Sur ces projets seulement')}</Label>
              {list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}
            </CheckboxGroup>
          )}
        </Loaded>
      </div>
    </Panel>
  );
}
