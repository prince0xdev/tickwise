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

const VIEWS = words({ ensemble: 'Overview', partage: 'My sharing', membres: 'Members', tableaux: 'Dashboards' } as const);
type ViewKey = keyof typeof VIEWS;
const ROLES = words({ owner: 'Owner', admin: 'Administrator', member: 'Member', viewer: 'Read only' } as const);
const GIVEN = { admin: ROLES.admin, member: ROLES.member, viewer: ROLES.viewer };
const CONSENT = words({ pending: 'hasn’t chosen what to share yet', granted: 'shares part of their time', revoked: 'shares nothing' } as const);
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
  const join = () => attempt(async () => { const team = await source.request<Team>('POST', '/teams/join', { body: { token } }); set({ rejoindre: null, equipe: team.id, vue: 'partage' }); state.reload(); }, t('Joined the team'));
  return (
    <>
      <PageHeader title={view?.team.name ?? t('Team')} action={view && tab === 'ensemble' ? <PeriodPicker choice={choice} /> : undefined}>{view ? t('{0} member{1}. Everyone chooses what they share.', view.team.members, view.team.members > 1 ? 's' : '') : undefined}</PageHeader>
      {token && <Panel className="mb-5 bg-glacier"><div className="flex flex-wrap items-center justify-between gap-4"><p><strong>{t('You’re invited to a team.')}</strong>{t(' Nothing is shared when you join: you choose afterwards.')}</p><div className="flex gap-2"><Button onPress={join}>{t('Join')}</Button><Button variant="ghost" onPress={() => set({ rejoindre: null })}>{t('No thanks')}</Button></div></div></Panel>}
      {view && (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <Tabs selectedKey={tab} onSelectionChange={(key) => set({ vue: String(key) })} className="min-w-0 max-sm:w-full"><Tabs.ListContainer className="max-w-full overflow-x-auto"><Tabs.List aria-label={t('Team views')}>{Object.entries(VIEWS).map(([key, label]) => <Tabs.Tab key={key} id={key} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer></Tabs>
          <div className="flex items-end gap-3">{view.teams.length > 1 && <Choice label="" name={t('Team')} value={view.team.id} options={Object.fromEntries(view.teams.map((team) => [team.id, team.name]))} onChange={(value) => set({ equipe: value, tableau: null })} className="w-48" />}<Button variant="outline" onPress={start}><Plus size={16} aria-hidden="true" />{t('Team')}</Button></div>
        </div>
      )}
      <Loaded state={state}>{(shown) => !shown ? <Panel><Empty title={t('You don’t have a team yet.')} action={<Button onPress={start}>{t('Create a team')}</Button>}>{t('A team shares the time spent on some projects, and an AI budget. You always choose what you share.')}</Empty></Panel>
        : tab === 'partage' ? <Sharing key={shown.team.id} teamId={shown.team.id} initial={shown.consent} />
        : tab === 'membres' ? <Members key={shown.team.id} team={shown.team} onChanged={state.reload} />
        : tab === 'tableaux' ? <Dashboards key={shown.team.id} team={shown.team} list={shown.dashboards} onChanged={state.reload} />
        : <Overview view={shown} reload={state.reload} pick={(value) => set({ tableau: value })} />}</Loaded>
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('New team')} submit={t('Create')} done={t('Team created')} ready={name.trim() !== ''} onSubmit={async () => { const team = await source.request<Team>('POST', '/teams', { body: { name: name.trim() } }); set({ equipe: team.id, tableau: null, vue: 'membres' }); state.reload(); }}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus />
      </FormDialog>
    </>
  );
}

function Overview({ view: { team, stats, budget, dashboards, dashboard }, pick, reload }: { view: TeamView; pick: (id: string) => void; reload: () => void }) {
  const admin = manages(team);
  const crossed = budget?.alert_thresholds.filter((threshold) => budget.ratio * 100 >= threshold).at(-1);
  return (
    <div className="grid gap-5">
      {dashboards.length > 1 && <Choice label={t('Board')} value={dashboard?.id ?? ''} options={Object.fromEntries(dashboards.map((item) => [item.id, item.name]))} onChange={pick} className="max-w-xs" />}
      {!stats && <Panel><Empty title={t('No dashboard yet.')} action={admin ? <LinkButton href="/app/equipe?vue=tableaux" variant="outline">{t('Create a dashboard')}</LinkButton> : undefined}>{t('A dashboard brings together the projects members share.')}</Empty></Panel>}
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1.6fr]">
        {stats && <KeyFigures hero="human" items={[
          { label: t('Shared time'), icon: <Mark who="human" />, value: formatDuration(stats.totals.human_seconds), note: t('by the whole team'), chart: <Spark tone="human" values={stats.timeline.points.map((point) => point.human_seconds)} /> },
          { label: t('Your agents’ time'), icon: <Mark who="agent" />, value: formatDuration(stats.totals.agent_seconds), note: t('all sessions included'), chart: <Spark tone="agent" values={stats.timeline.points.map((point) => point.agent_seconds)} /> },
        ]} />}
        <Panel index={2} title={t('AI budget this month')} action={admin && <EditBudget teamId={team.id} budget={budget} onDone={reload} />}>
          {budget ? (<>
          <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4"><strong className="text-[2rem] font-extrabold leading-none tracking-[-0.035em]">{formatUsd(budget.spent_usd)}</strong><span className="text-muted">{t('of {0}, or {1}', formatUsd(budget.monthly_limit_usd), formatPercent(budget.ratio))}</span></p>
          <Gauge label={t('AI budget this month')} ratio={budget.ratio} tone="agent" marks={budget.alert_thresholds.filter((mark) => mark < 100)} />
          <p className="mt-4 text-sm text-muted">{crossed ? <strong className="text-danger">{t('The {0}% threshold has been passed.', crossed)}</strong> : t('An alert goes out at {0}.', budget.alert_thresholds.map((level) => formatPercent(level / 100)).join(t(' and at ')))}{t(' Amounts estimated from tokens.')}</p>
          </>) : <p className="text-muted">{t('No budget. Set an amount to be warned before you go over it.')}</p>}
        </Panel>
      </div>
      {stats && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Panel index={3} title={t('Shared projects')}><TimeTable first={t('Project')} human={t('Team')} rows={stats.projects} /></Panel>
          <Panel index={4} title={t('What each person shares')} hint={dashboard?.anonymous ? t('Names are hidden on this dashboard.') : t('In alphabetical order, with no score or ranking.')}>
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
      <Button variant="outline" size="sm" onPress={() => { setLimit(budget ? String(budget.monthly_limit_usd) : ''); setMarks((budget?.alert_thresholds ?? [80, 100]).join(', ')); setOpen(true); }}>{budget ? t('Edit') : t('Set a budget')}</Button>
      <FormDialog open={open} onClose={() => setOpen(false)} title={t('AI budget this month')} submit={t('Save')} done={t('Budget saved')} size="sm" ready={good} onSubmit={async () => { await source.request('PUT', `/teams/${teamId}/ai/budget`, { body: { monthly_limit_usd: Number(limit.replace(',', '.')), alert_thresholds: thresholds } }); onDone(); }}>
        <Field label={t('Amount in dollars')} value={limit} onChange={setLimit} inputMode="decimal" required autoFocus /><Field label={t('Warn at, in %')} value={marks} onChange={setMarks} required hint={t('You can set several thresholds: 50, 80, 100.')} />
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
            <Panel title={t('Members')} action={admin && <Button size="sm" onPress={() => { setEmail(''); setInviting(true); }}><Plus size={16} aria-hidden="true" />{t('Invite')}</Button>}>
              <Rows>{members.map((member) => (
                <RowItem key={member.user_id} icon={<span className="font-bold">{member.username[0]!.toUpperCase()}</span>} title={member.user_id === me.id ? t('{0}, you', member.username) : member.username} detail={CONSENT[member.consent_status]}>
                  {admin && member.role !== 'owner' ? <Choice label="" name={t('Role of {0}', member.username)} value={member.role} options={GIVEN} onChange={async (value) => { if (await attempt(() => source.request('PATCH', `/teams/${team.id}/members/${member.user_id}`, { body: { role: value } }), t('Role changed'))) state.reload(); }} className="w-44" /> : <Tag>{ROLES[member.role]}</Tag>}
                  {member.role !== 'owner' && (admin || member.user_id === me.id) && <Button variant="ghost" size="sm" onPress={() => ask(member.user_id === me.id
                    ? { title: t('Leave this team?'), text: t('None of your time will be visible there any more.'), action: t('Leave'), done: t('You left the team'), run: async () => { await source.request('DELETE', `/teams/${team.id}/members/${member.user_id}`); onChanged(); } }
                    : { title: t('Remove {0}?', member.username), text: t('Their time will no longer be visible in the team. Their account doesn’t change.'), action: t('Remove'), done: t('Member removed'), run: async () => { await source.request('DELETE', `/teams/${team.id}/members/${member.user_id}`); refresh(); } })}>{member.user_id === me.id ? t('Leave') : t('Remove')}</Button>}
                </RowItem>
              ))}</Rows>
            </Panel>
            {invites.length > 0 && <Panel index={1} title={t('Pending invitations')}><Rows>{invites.map((invite) => (
              <RowItem key={invite.id} title={invite.email} detail={t('{0}, valid until {1}', ROLES[invite.role], formatDay(invite.expires_at, { day: 'numeric', month: 'long' }))}><Button variant="ghost" size="sm" onPress={async () => { if (await attempt(() => source.request('DELETE', `/teams/${team.id}/invitations/${invite.id}`), t('Invitation cancelled'))) state.reload(); }}>{t('Cancel')}</Button></RowItem>
            ))}</Rows></Panel>}
            {admin && <Panel index={2} title={t('The team')}>
              <Form className="flex items-end gap-3" onSubmit={async (event) => { event.preventDefault(); if (name.trim() && await attempt(() => source.request('PATCH', `/teams/${team.id}`, { body: { name: name.trim() } }), t('Name saved'))) onChanged(); }}><div className="min-w-0 max-w-md flex-1"><Field label={t('Name')} value={name} onChange={setName} required /></div><Button type="submit" variant="outline" isDisabled={!name.trim() || name.trim() === team.name}>{t('Save')}</Button></Form>
              {team.role === 'owner' && <Button variant="danger-soft" className="mt-6" onPress={() => ask({ title: t('Delete {0}?', team.name), text: t('Dashboards and the budget are deleted. Everyone’s time stays in their own account.'), action: t('Delete'), done: t('Team deleted'), run: async () => { await source.request('DELETE', `/teams/${team.id}`); onChanged(); } })}>{t('Delete the team')}</Button>}
            </Panel>}
          </div>
        )}
      </Loaded>
      {dialog}
      <FormDialog open={inviting} onClose={() => setInviting(false)} title={t('Invite to the team')} submit={t('Send the invitation')} done={demo ? t('Invitation added. In the demo, no email is sent.') : t('Invitation sent')} ready={email.trim() !== ''} onSubmit={async () => { await source.request('POST', `/teams/${team.id}/invitations`, { body: { email: email.trim(), role } }); state.reload(); }}>
        <Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoFocus /><Choice label={t('Role')} value={role} options={GIVEN} onChange={setRole} />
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
    <Panel title={t('Dashboards')} hint={t('Each dashboard brings together some projects and some people.')} action={admin && <Button size="sm" onPress={() => open(null)}><Plus size={16} aria-hidden="true" />{t('New dashboard')}</Button>}>
      {list.length ? <Rows>{list.map((board) => (
        <RowItem key={board.id} title={<>{board.name} {board.anonymous && <Tag>{t('names hidden')}</Tag>}</>} detail={`${board.project_names.join(', ') || t('All shared projects')} ; ${board.member_ids.length ? t('{0} member{1}', board.member_ids.length, board.member_ids.length > 1 ? 's' : '') : t('the whole team')}`}>
          <LinkButton href={`/app/equipe?equipe=${team.id}&tableau=${board.id}`} variant="outline" size="sm">{t('View')}</LinkButton>
          {admin && <><Button variant="ghost" size="sm" onPress={() => open(board)}>{t('Edit')}</Button><Button variant="ghost" size="sm" onPress={() => ask({ title: t('Delete “{0}”?', board.name), text: t('Only the dashboard is deleted. Nobody’s time changes.'), action: t('Delete'), done: t('Dashboard deleted'), run: async () => { await source.request('DELETE', `/teams/${team.id}/dashboards/${board.id}`); onChanged(); } })}>{t('Delete')}</Button></>}
        </RowItem>
      ))}</Rows> : <Empty title={t('No dashboards.')}>{admin ? t('Create the first one to see the shared projects.') : t('An administrator can create one.')}</Empty>}
      {dialog}
      <FormDialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'nouveau' ? t('New dashboard') : t('Edit the dashboard')} submit={t('Save')} done={t('Dashboard saved')} ready={name.trim() !== ''} onSubmit={save}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus />
        <Field label={t('Projects, separated by commas')} value={projects} onChange={setProjects} placeholder="boutique-api, tickwise" hint={t('Leave empty for all shared projects.')} />
        <Loaded state={members}>{(people) => <CheckboxGroup value={chosen} onChange={setChosen}><Label className="mb-1">{t('People. None ticked: the whole team.')}</Label><div className="flex flex-wrap gap-x-6">{people.map((member) => <Checkbox key={member.user_id} value={member.user_id} className="m-0 py-2"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{member.username}</Checkbox.Content></Checkbox>)}</div></CheckboxGroup>}</Loaded>
        <Toggle isSelected={anonymous} onChange={setAnonymous} hint={t('Members appear without their names.')}>{t('Hide names')}</Toggle>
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
    <Panel index={5} title={t('What I share')} hint={t('Nothing is visible without your consent. You can change your mind at any time.')}>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div className="divide-y divide-border">
          <Toggle isSelected={consent.share_human_time} onChange={(value) => change({ share_human_time: value })}>{t('My coding time')}</Toggle>
          <Toggle isSelected={consent.share_agent_time} onChange={(value) => change({ share_agent_time: value })}>{t('My agents’ time')}</Toggle>
          <Toggle isSelected={consent.share_ai_cost} onChange={(value) => change({ share_ai_cost: value })}>{t('My agents’ cost')}</Toggle>
        </div>
        <Loaded state={projects}>
          {(list) => (
            <CheckboxGroup value={consent.project_ids} onChange={(ids) => change({ project_ids: ids })} className="grid gap-1">
              <Label className="mb-1 font-semibold">{t('Only on these projects')}</Label>
              {list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}
            </CheckboxGroup>
          )}
        </Loaded>
      </div>
    </Panel>
  );
}
