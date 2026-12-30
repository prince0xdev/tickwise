'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@heroui/react';
import { CalendarDays, FolderGit2, MessageSquare, type LucideIcon } from 'lucide-react';
import { formatDay, type Integration, type IntegrationProvider, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { isWebUrl } from '@/lib/view';
import { RowItem, Rows, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, LinkButton, Loaded, Panel } from '../../ui';

const PROVIDERS: { id: IntegrationProvider; name: string; icon: LucideIcon; text: string }[] = words([
  { id: 'github', name: 'GitHub', icon: FolderGit2, text: 'Time spent per commit and per pull request.' },
  { id: 'gitlab', name: 'GitLab', icon: FolderGit2, text: 'The same, for your GitLab repositories.' },
  { id: 'slack', name: 'Slack', icon: MessageSquare, text: 'Your report in a channel, only if you turn reports on.' },
  { id: 'google_calendar', name: 'Google Calendar', icon: CalendarDays, text: 'Your meetings in the journal, separate from your coding time.' },
  { id: 'microsoft_calendar', name: 'Outlook', icon: CalendarDays, text: 'The same, for your Microsoft calendar.' },
]);

export function IntegrationSettings() {
  const { source, demo } = useSource();
  const router = useRouter();
  const connected = useSearchParams().get('connected');
  const back = PROVIDERS.find((item) => item.id === connected);
  const state = useData('integrations', (api) => api.list<Integration>('/integrations'));
  const [busy, setBusy] = useState<string | null>(null);
  const { ask, dialog } = useConfirm();
  const connect = async (provider: IntegrationProvider) => {
    setBusy(provider);
    await attempt(async () => {
      const { authorize_url } = await source.request<{ authorize_url: string }>('POST', `/integrations/${provider}/connect`, { body: {} });
      if (!isWebUrl(authorize_url)) throw new Error(t('The address we received isn’t valid.'));
      const url = new URL(authorize_url);
      if (url.origin === window.location.origin) { router.replace(`${url.pathname}${url.search}`); state.reload(); } else window.location.assign(url);
    });
    setBusy(null);
  };
  return (
    <Panel>
      {back && <p role="status" className="mb-5 rounded-xl bg-glacier px-4 py-3 font-semibold">{t('{0} is connected.{1}', back.name, demo && t(' In the demo, no real account is contacted.'))}</p>}
      <Loaded state={state}>
        {(list) => (
          <Rows>{PROVIDERS.map(({ id, name, icon: Icon, text }) => {
            const item = list.find((candidate) => candidate.provider === id);
            return (
              <RowItem key={id} icon={<Icon size={19} aria-hidden="true" />} title={<>{name} {item && <Tag tone={item.status === 'connected' ? 'good' : 'bad'}>{{ connected: t('Connected'), expired: t('Needs reconnecting'), error: t('Not working') }[item.status]}</Tag>}</>} detail={item ? t('{0}, since {1}', item.account, formatDay(item.connected_at, { day: 'numeric', month: 'long', year: 'numeric' })) : text}>
                {item?.status === 'connected' && (id === 'github' || id === 'gitlab') && <LinkButton href="/app/projects" variant="outline" size="sm">{t('Link a project')}</LinkButton>}
                {item && item.status !== 'connected' && <Button size="sm" isDisabled={busy !== null} onPress={() => connect(id)}>{t('Reconnect')}</Button>}
                {item ? <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Disconnect {0}?', name), text: t('Tickwise won’t read anything there any more. The time already measured stays.'), action: t('Disconnect'), done: t('{0} disconnected', name), run: async () => { await source.request('DELETE', `/integrations/${item.id}`); state.reload(); } })}>{t('Disconnect')}</Button>
                  : <Button variant="outline" size="sm" isDisabled={busy !== null} onPress={() => connect(id)}>{t('Connect')}</Button>}
              </RowItem>
            );
          })}</Rows>
        )}
      </Loaded>
      <p className="mt-5 border-t border-border pt-4 text-sm text-muted">{t('Tickwise reads repository names, commits and meeting times. Never your code.')}</p>
      {dialog}
    </Panel>
  );
}
