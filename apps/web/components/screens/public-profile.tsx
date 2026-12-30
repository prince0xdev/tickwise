'use client';

import Link from 'next/link';
import { Avatar } from '@heroui/react';
import { ApiError, formatDuration, type PublicProfile, t } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Donut, TimeTable } from '../charts';
import { useSource } from '../providers';
import { Empty, LinkButton, Loaded, Logo, Mark, Panel } from '../ui';

/** Only what the person chose to show arrives here: the rest is `null`. */
export function PublicProfileScreen({ username }: { username: string }) {
  const { demo } = useSource();
  const state = useData(`public-${username}`, async (source) => ({
    profile: await source.request<PublicProfile>('GET', `/public/users/${encodeURIComponent(username)}`).catch((cause: unknown) => { if (cause instanceof ApiError && cause.status === 404) return null; throw cause; }),
  }));
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6 sm:px-8"><Link href="/" aria-label={t('Tickwise, introduction')}><Logo /></Link>{demo && <span className="text-sm text-muted">{t('Example')}</span>}</header>
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-6 sm:px-8">
        <Loaded state={state}>
          {({ profile }) => !profile ? (
            <Panel><h1 className="sr-only">{t('Profile not found')}</h1><Empty title={t('This profile isn’t public.')} action={<LinkButton href="/" variant="outline">{t('Discover Tickwise')}</LinkButton>}>{demo ? t('Turn it on in Settings, Profile and badges, without reloading the page.') : t('It doesn’t exist, or its owner keeps it private.')}</Empty></Panel>
          ) : (
            <div className="grid gap-5">
              <div className="mb-5 flex flex-wrap items-center gap-6">
                <Avatar className="size-20"><Avatar.Fallback className="bg-human text-3xl font-extrabold text-foreground">{(profile.name ?? profile.username)[0]!.toUpperCase()}</Avatar.Fallback></Avatar>
                <div className="min-w-0 flex-1 basis-60"><h1 className="text-[2.25rem] [overflow-wrap:anywhere] sm:text-5xl">{profile.name ?? profile.username}</h1><p className="mt-1.5 text-muted">{t('{0}, over the last 30 days', profile.username)}</p></div>
              </div>
              {profile.bio && <p className="mb-4 max-w-2xl text-lg leading-relaxed [overflow-wrap:anywhere]">{profile.bio}</p>}
              {(profile.total_seconds !== null || profile.ai) && (
                <div className="grid gap-5 sm:grid-cols-2">
                  {profile.total_seconds !== null && <Panel className="bg-peach"><p className="flex items-center gap-2"><Mark who="human" />{t('Coding time')}</p><p className="mt-4 text-[3rem] font-extrabold leading-none tracking-[-0.045em]">{formatDuration(profile.total_seconds)}</p></Panel>}
                  {profile.ai && <Panel index={1} className="bg-glacier"><p className="flex items-center gap-2"><Mark who="agent" />{t('Agent time')}</p><p className="mt-4 text-[3rem] font-extrabold leading-none tracking-[-0.045em]">{formatDuration(profile.ai.agent_seconds)}</p></Panel>}
                </div>
              )}
              <div className="grid items-start gap-5 lg:grid-cols-2">
                {profile.languages && <Panel index={2} title={t('Languages')}><Donut rows={profile.languages} unit={t('of coding')} /></Panel>}
                {profile.projects && <Panel index={3} title={t('Projects')}><TimeTable first={t('Project')} human={t('Time')} rows={profile.projects} /></Panel>}
              </div>
              {profile.total_seconds === null && !profile.ai && !profile.languages && !profile.projects && <Panel><p className="text-muted">{t('This person doesn’t show their numbers.')}</p></Panel>}
            </div>
          )}
        </Loaded>
      </main>
    </div>
  );
}
