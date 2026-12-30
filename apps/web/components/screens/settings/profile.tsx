'use client';

import { useState } from 'react';
import { Button, Form, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { type Embed, EMBED_RANGES, type EmbedKind, type EmbedTheme, type ProfileSettings, t, type User, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, Snippet, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, Empty, LinkButton, Loaded, Panel, Toggle } from '../../ui';

const KINDS: Record<EmbedKind, string> = words({ badge: 'Time badge', languages: 'Languages', activity: 'Activity', projects: 'Projects' });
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
    <Panel title={t('Public profile')} action={profile.enabled && <LinkButton href={`/u/${encodeURIComponent(username)}`} variant="outline" size="sm"><ExternalLink size={16} aria-hidden="true" />{t('View my profile')}</LinkButton>}>
      <Toggle isSelected={profile.enabled} onChange={(enabled) => change({ enabled })} hint={profile.enabled ? t('Anyone can open /u/{0}.', username) : t('Nobody can see your page.')}>{t('Make my profile public')}</Toggle>
      {profile.enabled && (
        <div className="mt-5 grid items-start gap-x-12 gap-y-6 border-t border-border pt-5 lg:grid-cols-2">
          <div className="divide-y divide-border">
            <Toggle isSelected={profile.show_total_time} onChange={(show_total_time) => change({ show_total_time })}>{t('My total time')}</Toggle>
            <Toggle isSelected={profile.show_languages} onChange={(show_languages) => change({ show_languages })}>{t('My languages')}</Toggle>
            <Toggle isSelected={profile.show_projects} onChange={(show_projects) => change({ show_projects })} hint={t('The names of your projects will be visible.')}>{t('My projects')}</Toggle>
            <Toggle isSelected={profile.show_ai} onChange={(show_ai) => change({ show_ai })}>{t('My agents’ time')}</Toggle>
          </div>
          <Form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void change({ bio: bio.trim() || null }, t('Bio saved')); }}>
            <Field label={t('Bio')} value={bio} onChange={setBio} lines={4} maxLength={280} hint={t('{0} of 280 characters', bio.length)} />
            <Button type="submit" variant="outline" className="justify-self-start" isDisabled={bio.trim() === (profile.bio ?? '')}>{t('Save')}</Button>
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
  const names: Record<string, string> = { [ALL]: t('All'), ...Object.fromEntries((projects.data ?? []).map((item) => [item.id, item.name])) };
  const create = async () => { if (await attempt(() => source.request('POST', '/embeds', { body: { kind, range, project_id: project === ALL ? null : project } }), t('Image created'))) state.reload(); };
  return (
    <Panel index={1} title={t('Badges for your README')} hint={t('An image that stays up to date, with its own secret address. Delete it and it goes dark everywhere.')}>
      <Form className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <Choice label={t('Image')} value={kind} options={KINDS} onChange={setKind} /><Choice label={t('Period')} value={range} options={EMBED_RANGES} onChange={setRange} /><Choice label={t('Project')} value={project} options={names} onChange={setProject} /><Button type="submit">{t('Create')}</Button>
      </Form>
      <Loaded state={state}>
        {(list) => list.length ? (
          <div className="mt-7 border-t border-border pt-5">
            <div className="mb-5 flex justify-end"><ToggleButtonGroup aria-label={t('Image background')} size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[theme]} onSelectionChange={(keys) => setTheme([...keys][0] as EmbedTheme)}><ToggleButton id="light">{t('Light background')}</ToggleButton><ToggleButton id="dark">{t('Dark background')}</ToggleButton></ToggleButtonGroup></div>
            <ul className="grid gap-8">{list.map((embed) => (
              <li key={embed.id} className="grid gap-3">
                <div className="flex items-center justify-between gap-3"><p className="font-semibold">{KINDS[embed.kind]}, {EMBED_RANGES[embed.range]}{embed.project_id && `, ${names[embed.project_id] ?? t('one project')}`}</p><Button isIconOnly variant="ghost" size="sm" aria-label={t('Delete the image {0}', KINDS[embed.kind])} onPress={() => ask({ title: t('Delete this image?'), text: t('It will stop showing everywhere you put it.'), action: t('Delete'), done: t('Image deleted'), run: async () => { await source.request('DELETE', `/embeds/${embed.id}`); state.reload(); } })}><Trash2 size={17} aria-hidden="true" /></Button></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className={`grid min-h-24 place-items-center overflow-hidden rounded-2xl p-5 ${theme === 'dark' ? 'bg-foreground' : 'bg-surface-secondary'}`}><img src={source.embedImage(embed, theme)} alt={`${KINDS[embed.kind]}, ${EMBED_RANGES[embed.range]}`} className="max-w-full" /></div>
                <Snippet label={t('Copy for a README')} text={t('![Coding time]({0}{1})', embed.url, theme === 'dark' ? '?theme=dark' : '')} />
              </li>
            ))}</ul>
            {demo && <p className="mt-5 text-sm text-muted">{t('In the demo, these addresses are examples: they don’t answer.')}</p>}
          </div>
        ) : <div className="mt-6"><Empty title={t('No images.')}>{t('Choose an image and a period, then paste it into your README.')}</Empty></div>}
      </Loaded>
      {dialog}
    </Panel>
  );
}
