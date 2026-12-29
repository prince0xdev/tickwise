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
const METRICS = words({ human_time: 'Temps de code', agent_time: 'Temps des agents' } as const);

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
  const options = Object.fromEntries([[ANY, t('Tous les langages')], ...[...new Set([...languages, ...(language === ANY ? [] : [language])])].map((item) => [item, item])]) as Record<string, string>;
  const join = () => attempt(async () => { const joined = await source.request<Leaderboard>('POST', '/leaderboards/join', { body: { token } }); router.replace(pathname); state.reload(); setTab(joined.id); }, t('Classement rejoint'));

  return (
    <>
      <PageHeader title={t('Classements')} action={<Button onPress={() => { setName(''); setMetric('human_time'); setCreating(true); }}><Plus size={17} aria-hidden="true" />{t('Classement privé')}</Button>}>{t('Pour jouer, si tu en as envie. Personne n’y entre sans l’avoir choisi.')}</PageHeader>
      {token && <Panel className="mb-5 bg-glacier"><div className="flex flex-wrap items-center justify-between gap-4"><p><strong>{t('On t’invite dans un classement privé.')}</strong>{t(' Ses membres verront ton nom d’utilisateur et ton temps de la semaine.')}</p><div className="flex gap-2"><Button onPress={join}>{t('Rejoindre')}</Button><Button variant="ghost" onPress={() => router.replace(pathname)}>{t('Non merci')}</Button></div></div></Panel>}
      <Loaded state={state}>
        {({ boards, enabled, me }) => (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <Panel title={board?.name ?? t('Classement public')} hint={t('{0}, sur les 7 derniers jours', METRICS[board?.metric ?? 'human_time'])} action={<Choice label="" name={t('Langage')} value={language} options={options} onChange={setLanguage} className="w-44" />}>
              {demo && !board && <p className="mb-5 rounded-xl bg-surface-secondary px-4 py-3 text-sm text-muted">{t('Des personnes inventées, pour l’exemple.')}</p>}
              <Loaded state={ranking}>
                {(entries) => entries.length ? (
                  <ol className="divide-y divide-border">
                    {entries.map((entry) => {
                      const mine = entry.username === me.username;
                      return (
                        <li key={entry.username} className={`grid grid-cols-[2rem_2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 first:pt-0 last:pb-0 sm:gap-x-4 ${mine ? 'font-bold' : ''}`}>
                          <span className="text-xl font-extrabold tracking-tight">{entry.rank}</span>
                          <Avatar className="size-10"><Avatar.Fallback className={`font-bold text-foreground ${mine ? 'bg-peach' : 'bg-default'}`}>{entry.username[0]!.toUpperCase()}</Avatar.Fallback></Avatar>
                          <div className="min-w-0"><p className="truncate font-semibold">{mine ? t('Toi') : entry.username}</p><p className="truncate text-sm font-normal text-muted">{entry.languages.join(', ')}</p></div>
                          <strong className="whitespace-nowrap">{formatDuration(entry.seconds)}</strong>
                          <span aria-hidden="true" className="col-span-2 col-start-3 h-1.5 rounded-full bg-default"><span className={`tape block h-full rounded-full ${tone === 'agent' ? 'bg-agent' : 'bg-human'}`} style={{ width: `${(entry.seconds / Math.max(1, entries[0]!.seconds)) * 100}%` }} /></span>
                        </li>
                      );
                    })}
                  </ol>
                ) : <Empty title={t('Personne ici pour l’instant.')}>{board ? t('Invite quelqu’un pour commencer.') : t('Ce classement se remplit avec ceux qui choisissent d’y être.')}</Empty>}
              </Loaded>
            </Panel>
            <div className="grid gap-5">
              <Panel index={1} title={t('Tes classements')}>
                <ToggleButtonGroup aria-label={t('Classement à voir')} orientation="vertical" selectionMode="single" disallowEmptySelection selectedKeys={[board?.id ?? PUBLIC]} onSelectionChange={(keys) => { setTab(String([...keys][0])); setLanguage(ANY); }} className="w-full gap-1.5">
                  <ToggleButton id={PUBLIC} className="w-full justify-between">{t('Public')}</ToggleButton>
                  {boards.map((item) => <ToggleButton key={item.id} id={item.id} className="w-full justify-between gap-3"><span className="truncate">{item.name}</span><span className="text-sm font-normal opacity-70">{item.members}</span></ToggleButton>)}
                </ToggleButtonGroup>
                {board && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
                    <Button variant="outline" size="sm" onPress={() => { setEmail(''); setInviting(board); }}>{t('Inviter')}</Button>
                    {board.owner_id === me.id
                      ? <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Supprimer « {0} » ?', board.name), text: t('Le classement disparaît pour tous ses membres. Leur temps ne change pas.'), action: t('Supprimer'), done: t('Classement supprimé'), run: async () => { await source.request('DELETE', `/leaderboards/${board.id}`); setTab(PUBLIC); state.reload(); } })}>{t('Supprimer')}</Button>
                      : <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Quitter « {0} » ?', board.name), text: t('Les autres membres ne verront plus ton temps.'), action: t('Quitter'), done: t('Classement quitté'), run: async () => { await source.request('DELETE', `/leaderboards/${board.id}/members/me`); setTab(PUBLIC); state.reload(); } })}>{t('Quitter')}</Button>}
                  </div>
                )}
              </Panel>
              <Panel index={2} title={t('Ma participation')}>
                <Toggle isSelected={enabled} onChange={async (value) => { if (await attempt(() => source.request('PUT', '/leaderboards/public/participation', { body: { enabled: value } }))) state.reload(); }} hint={t('Ton nom d’utilisateur, ton temps de code de la semaine et tes langages. Jamais tes projets.')}>{t('Apparaître dans le classement public')}</Toggle>
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('Nouveau classement privé')} submit={t('Créer')} done={t('Classement créé')} ready={name.trim() !== ''} onSubmit={async () => { const created = await source.request<Leaderboard>('POST', '/leaderboards', { body: { name: name.trim(), metric } }); state.reload(); setTab(created.id); }}>
        <Field label={t('Nom')} value={name} onChange={setName} required autoFocus placeholder={t('Les copains du vendredi')} /><Choice label={t('On compare')} value={metric} options={METRICS} onChange={setMetric} />
      </FormDialog>
      <FormDialog open={inviting !== null} onClose={() => setInviting(null)} title={t('Inviter quelqu’un')} submit={t('Envoyer l’invitation')} done={demo ? t('En démonstration, aucun email ne part') : t('Invitation envoyée')} ready={email.trim() !== ''} onSubmit={() => source.request('POST', `/leaderboards/${inviting!.id}/invitations`, { body: { email: email.trim() } })}>
        <Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoFocus hint={t('La personne choisit ensuite de venir, ou non.')} />
      </FormDialog>
    </>
  );
}
