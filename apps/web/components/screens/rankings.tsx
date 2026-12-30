'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Avatar, Button, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Plus } from 'lucide-react';
import { formatDuration, type Leaderboard, type RankEntry, t, type User, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, FormDialog, useConfirm } from '../forms';
import { useSource } from '../providers';
import { attempt, Empty, Loaded, PageHeader, Panel, Toggle } from '../ui';

const PUBLIC = 'public', ANY = 'tous';
const METRICS = words({ human_time: 'Coding time', agent_time: 'Agent time' } as const);

export function Rankings() {
  const { source, demo } = useSource();
  const router = useRouter();
  const pathname = usePathname();
  const token = useSearchParams().get('rejoindre');
  const [tab, setTab] = useState(PUBLIC);
  const [language, setLanguage] = useState(ANY);
  const [creating, setCreating] = useState(false);
  const [inviting, setInviting] = useState<Leaderboard | null>(null);
  const [name, setName] = useState('');
  const [metric, setMetric] = useState<Leaderboard['metric']>('human_time');
  const [email, setEmail] = useState('');
  const { ask, dialog } = useConfirm();
  const state = useData('boards', async (api) => {
    const [boards, part, me] = await Promise.all([api.list<Leaderboard>('/leaderboards'), api.request<{ enabled: boolean }>('GET', '/leaderboards/public/participation'), api.request<User>('GET', '/me')]);
    return { boards, enabled: part.enabled, me };
  });
  const board = state.data?.boards.find((item) => item.id === tab) ?? null;
  const tone = board?.metric === 'agent_time' ? 'agent' : 'human';
  const ranking = useData(`ranking-${board?.id ?? PUBLIC}-${language}-${state.data?.enabled ?? ''}`, (api) => api.list<RankEntry>(board ? `/leaderboards/${board.id}/ranking` : '/leaderboards/public', { language: language === ANY ? undefined : language }));
  const languages = [...new Set((ranking.data ?? []).flatMap((entry) => entry.languages))].sort();
  const options = Object.fromEntries([[ANY, t('All languages')], ...[...new Set([...languages, ...(language === ANY ? [] : [language])])].map((item) => [item, item])]) as Record<string, string>;
  const join = () => attempt(async () => { const joined = await source.request<Leaderboard>('POST', '/leaderboards/join', { body: { token } }); router.replace(pathname); state.reload(); setTab(joined.id); }, t('Joined leaderboard'));

  return (
    <>
      <PageHeader title={t('Leaderboards')} action={<Button onPress={() => { setName(''); setMetric('human_time'); setCreating(true); }}><Plus size={17} aria-hidden="true" />{t('Private leaderboard')}</Button>}>{t('For fun, if you feel like it. Nobody is in it without choosing to be.')}</PageHeader>
      {token && <Panel className="mb-5 bg-glacier"><div className="flex flex-wrap items-center justify-between gap-4"><p><strong>{t('You’re invited to a private leaderboard.')}</strong>{t(' Its members will see your username and your time for the week.')}</p><div className="flex gap-2"><Button onPress={join}>{t('Join')}</Button><Button variant="ghost" onPress={() => router.replace(pathname)}>{t('No thanks')}</Button></div></div></Panel>}
      <Loaded state={state}>
        {({ boards, enabled, me }) => (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <Panel title={board?.name ?? t('Public leaderboard')} hint={t('{0}, over the last 7 days', METRICS[board?.metric ?? 'human_time'])} action={<Choice label="" name={t('Language')} value={language} options={options} onChange={setLanguage} className="w-44" />}>
              {demo && !board && <p className="mb-5 rounded-xl bg-surface-secondary px-4 py-3 text-sm text-muted">{t('Made-up people, for the example.')}</p>}
              <Loaded state={ranking}>
                {(entries) => entries.length ? (
                  <ol className="divide-y divide-border">
                    {entries.map((entry) => {
                      const mine = entry.username === me.username;
                      return (
                        <li key={entry.username} className={`grid grid-cols-[2rem_2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 first:pt-0 last:pb-0 sm:gap-x-4 ${mine ? 'font-bold' : ''}`}>
                          <span className="text-xl font-extrabold tracking-tight">{entry.rank}</span>
                          <Avatar className="size-10"><Avatar.Fallback className={`font-bold text-foreground ${mine ? 'bg-peach' : 'bg-default'}`}>{entry.username[0]!.toUpperCase()}</Avatar.Fallback></Avatar>
                          <div className="min-w-0"><p className="truncate font-semibold">{mine ? t('You') : entry.username}</p><p className="truncate text-sm font-normal text-muted">{entry.languages.join(', ')}</p></div>
                          <strong className="whitespace-nowrap">{formatDuration(entry.seconds)}</strong>
                          <span aria-hidden="true" className="col-span-2 col-start-3 h-1.5 rounded-full bg-default"><span className={`tape block h-full rounded-full ${tone === 'agent' ? 'bg-agent' : 'bg-human'}`} style={{ width: `${(entry.seconds / Math.max(1, entries[0]!.seconds)) * 100}%` }} /></span>
                        </li>
                      );
                    })}
                  </ol>
                ) : <Empty title={t('Nobody here yet.')}>{board ? t('Invite someone to get started.') : t('This leaderboard fills up with people who choose to be in it.')}</Empty>}
              </Loaded>
            </Panel>
            <div className="grid gap-5">
              <Panel index={1} title={t('Your leaderboards')}>
                <ToggleButtonGroup aria-label={t('Leaderboard to show')} orientation="vertical" selectionMode="single" disallowEmptySelection selectedKeys={[board?.id ?? PUBLIC]} onSelectionChange={(keys) => { setTab(String([...keys][0])); setLanguage(ANY); }} className="w-full gap-1.5">
                  <ToggleButton id={PUBLIC} className="w-full justify-between">{t('Public')}</ToggleButton>
                  {boards.map((item) => <ToggleButton key={item.id} id={item.id} className="w-full justify-between gap-3"><span className="truncate">{item.name}</span><span className="text-sm font-normal opacity-70">{item.members}</span></ToggleButton>)}
                </ToggleButtonGroup>
                {board && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
                    <Button variant="outline" size="sm" onPress={() => { setEmail(''); setInviting(board); }}>{t('Invite')}</Button>
                    {board.owner_id === me.id
                      ? <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Delete “{0}”?', board.name), text: t('The leaderboard is deleted for all its members. Their time doesn’t change.'), action: t('Delete'), done: t('Leaderboard deleted'), run: async () => { await source.request('DELETE', `/leaderboards/${board.id}`); setTab(PUBLIC); state.reload(); } })}>{t('Delete')}</Button>
                      : <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Leave “{0}”?', board.name), text: t('The other members won’t see your time any more.'), action: t('Leave'), done: t('You left the leaderboard'), run: async () => { await source.request('DELETE', `/leaderboards/${board.id}/members/me`); setTab(PUBLIC); state.reload(); } })}>{t('Leave')}</Button>}
                  </div>
                )}
              </Panel>
              <Panel index={2} title={t('My participation')}>
                <Toggle isSelected={enabled} onChange={async (value) => { if (await attempt(() => source.request('PUT', '/leaderboards/public/participation', { body: { enabled: value } }))) state.reload(); }} hint={t('Your username, your coding time for the week and your languages. Never your projects.')}>{t('Appear in the public leaderboard')}</Toggle>
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('New private leaderboard')} submit={t('Create')} done={t('Leaderboard created')} ready={name.trim() !== ''} onSubmit={async () => { const created = await source.request<Leaderboard>('POST', '/leaderboards', { body: { name: name.trim(), metric } }); state.reload(); setTab(created.id); }}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus placeholder={t('Friday friends')} /><Choice label={t('What we compare')} value={metric} options={METRICS} onChange={setMetric} />
      </FormDialog>
      <FormDialog open={inviting !== null} onClose={() => setInviting(null)} title={t('Invite someone')} submit={t('Send the invitation')} done={demo ? t('In the demo, no email is sent') : t('Invitation sent')} ready={email.trim() !== ''} onSubmit={() => source.request('POST', `/leaderboards/${inviting!.id}/invitations`, { body: { email: email.trim() } })}>
        <Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoFocus hint={t('The person then chooses whether to join.')} />
      </FormDialog>
    </>
  );
}
