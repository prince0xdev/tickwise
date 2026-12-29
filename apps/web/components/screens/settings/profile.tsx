'use client';

import { useState } from 'react';
import { Button, Form, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { type Embed, EMBED_RANGES, type EmbedKind, type EmbedTheme, type ProfileSettings, t, type User, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, Snippet, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, Empty, LinkButton, Loaded, Panel, Toggle } from '../../ui';

const KINDS: Record<EmbedKind, string> = words({ badge: 'Badge de temps', languages: 'Langages', activity: 'Activité', projects: 'Projets' });
const ALL = 'tous';

export function ProfileSettingsScreen() {
  const state = useData('profile', async (source) => { const [profile, user] = await Promise.all([source.request<ProfileSettings>('GET', '/me/public-profile'), source.request<User>('GET', '/me')]); return { profile, user }; });
  return <div className="grid gap-5"><Loaded state={state}>{({ profile, user }) => <Profile initial={profile} username={user.username} />}</Loaded><Embeds /></div>;
}

function Profile({ initial, username }: { initial: ProfileSettings; username: string }) {
  const { source } = useSource();
  const [profile, setProfile] = useState(initial);
  const [bio, setBio] = useState(initial.bio ?? '');
  const change = async (patch: Partial<ProfileSettings>, done?: string) => {
    const before = profile;
    setProfile({ ...profile, ...patch });
    if (!await attempt(() => source.request('PATCH', '/me/public-profile', { body: patch }), done)) setProfile(before);
  };
  return (
    <Panel title={t('Profil public')} action={profile.enabled && <LinkButton href={`/u/${encodeURIComponent(username)}`} variant="outline" size="sm"><ExternalLink size={16} aria-hidden="true" />{t('Voir mon profil')}</LinkButton>}>
      <Toggle isSelected={profile.enabled} onChange={(enabled) => change({ enabled })} hint={profile.enabled ? t('Tout le monde peut ouvrir /u/{0}.', username) : t('Personne ne peut voir ta page.')}>{t('Rendre mon profil public')}</Toggle>
      {profile.enabled && (
        <div className="mt-5 grid items-start gap-x-12 gap-y-6 border-t border-border pt-5 lg:grid-cols-2">
          <div className="divide-y divide-border">
            <Toggle isSelected={profile.show_total_time} onChange={(show_total_time) => change({ show_total_time })}>{t('Mon temps total')}</Toggle>
            <Toggle isSelected={profile.show_languages} onChange={(show_languages) => change({ show_languages })}>{t('Mes langages')}</Toggle>
            <Toggle isSelected={profile.show_projects} onChange={(show_projects) => change({ show_projects })} hint={t('Les noms de tes projets seront visibles.')}>{t('Mes projets')}</Toggle>
            <Toggle isSelected={profile.show_ai} onChange={(show_ai) => change({ show_ai })}>{t('Le temps de mes agents')}</Toggle>
          </div>
          <Form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void change({ bio: bio.trim() || null }, t('Présentation enregistrée')); }}>
            <Field label={t('Présentation')} value={bio} onChange={setBio} lines={4} maxLength={280} hint={t('{0} sur 280 caractères', bio.length)} />
            <Button type="submit" variant="outline" className="justify-self-start" isDisabled={bio.trim() === (profile.bio ?? '')}>{t('Enregistrer')}</Button>
          </Form>
        </div>
      )}
    </Panel>
  );
}

function Embeds() {
  const { source, demo } = useSource();
  const state = useData('embeds', (api) => api.list<Embed>('/embeds'));
  const projects = useData('embed-projects', (api) => api.projects());
  const [kind, setKind] = useState<EmbedKind>('badge');
  const [range, setRange] = useState<Embed['range']>('last_7_days');
  const [project, setProject] = useState(ALL);
  const [theme, setTheme] = useState<EmbedTheme>('light');
  const { ask, dialog } = useConfirm();
  const names: Record<string, string> = { [ALL]: t('Tous'), ...Object.fromEntries((projects.data ?? []).map((item) => [item.id, item.name])) };
  const create = async () => { if (await attempt(() => source.request('POST', '/embeds', { body: { kind, range, project_id: project === ALL ? null : project } }), t('Image créée'))) state.reload(); };
  return (
    <Panel index={1} title={t('Badges pour ton README')} hint={t('Une image à jour, avec sa propre adresse secrète. Supprime-la et elle s’éteint partout.')}>
      <Form className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <Choice label={t('Image')} value={kind} options={KINDS} onChange={setKind} /><Choice label={t('Période')} value={range} options={EMBED_RANGES} onChange={setRange} /><Choice label={t('Projet')} value={project} options={names} onChange={setProject} /><Button type="submit">{t('Créer')}</Button>
      </Form>
      <Loaded state={state}>
        {(list) => list.length ? (
          <div className="mt-7 border-t border-border pt-5">
            <div className="mb-5 flex justify-end"><ToggleButtonGroup aria-label={t('Fond de l’image')} size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[theme]} onSelectionChange={(keys) => setTheme([...keys][0] as EmbedTheme)}><ToggleButton id="light">{t('Fond clair')}</ToggleButton><ToggleButton id="dark">{t('Fond sombre')}</ToggleButton></ToggleButtonGroup></div>
            <ul className="grid gap-8">{list.map((embed) => (
              <li key={embed.id} className="grid gap-3">
                <div className="flex items-center justify-between gap-3"><p className="font-semibold">{KINDS[embed.kind]}, {EMBED_RANGES[embed.range]}{embed.project_id && `, ${names[embed.project_id] ?? t('un projet')}`}</p><Button isIconOnly variant="ghost" size="sm" aria-label={t('Supprimer l’image {0}', KINDS[embed.kind])} onPress={() => ask({ title: t('Supprimer cette image ?'), text: t('Elle cessera de s’afficher partout où tu l’as mise.'), action: t('Supprimer'), done: t('Image supprimée'), run: async () => { await source.request('DELETE', `/embeds/${embed.id}`); state.reload(); } })}><Trash2 size={17} aria-hidden="true" /></Button></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className={`grid min-h-24 place-items-center overflow-hidden rounded-2xl p-5 ${theme === 'dark' ? 'bg-foreground' : 'bg-surface-secondary'}`}><img src={source.embedImage(embed, theme)} alt={`${KINDS[embed.kind]}, ${EMBED_RANGES[embed.range]}`} className="max-w-full" /></div>
                <Snippet label={t('Copier pour un README')} text={t('![Temps de code]({0}{1})', embed.url, theme === 'dark' ? '?theme=dark' : '')} />
              </li>
            ))}</ul>
            {demo && <p className="mt-5 text-sm text-muted">{t('En démonstration, ces adresses sont des exemples : elles ne répondent pas.')}</p>}
          </div>
        ) : <div className="mt-6"><Empty title={t('Aucune image.')}>{t('Choisis une image et une période, puis colle-la dans ton README.')}</Empty></div>}
      </Loaded>
      {dialog}
    </Panel>
  );
}
