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
  { id: 'github', name: 'GitHub', icon: FolderGit2, text: 'Le temps passé par commit et par demande de fusion.' },
  { id: 'gitlab', name: 'GitLab', icon: FolderGit2, text: 'Pareil, pour tes dépôts GitLab.' },
  { id: 'slack', name: 'Slack', icon: MessageSquare, text: 'Ton rapport dans un canal, seulement si tu actives les rapports.' },
  { id: 'google_calendar', name: 'Google Agenda', icon: CalendarDays, text: 'Tes réunions dans le journal, à part de ton temps de code.' },
  { id: 'microsoft_calendar', name: 'Outlook', icon: CalendarDays, text: 'Pareil, pour ton agenda Microsoft.' },
]);

export function IntegrationSettings() {
  const { source, demo } = useSource();
  const router = useRouter();
  const connected = useSearchParams().get('connecte');
  const back = PROVIDERS.find((item) => item.id === connected);
  const state = useData('integrations', (api) => api.list<Integration>('/integrations'));
  const [busy, setBusy] = useState<string | null>(null);
  const { ask, dialog } = useConfirm();
  const connect = async (provider: IntegrationProvider) => {
    setBusy(provider);
    await attempt(async () => {
      const { authorize_url } = await source.request<{ authorize_url: string }>('POST', `/integrations/${provider}/connect`, { body: {} });
      if (!isWebUrl(authorize_url)) throw new Error(t('L’adresse reçue n’est pas valable.'));
      const url = new URL(authorize_url);
      if (url.origin === window.location.origin) { router.replace(`${url.pathname}${url.search}`); state.reload(); } else window.location.assign(url);
    });
    setBusy(null);
  };
  return (
    <Panel>
      {back && <p role="status" className="mb-5 rounded-xl bg-glacier px-4 py-3 font-semibold">{t('{0} est relié.{1}', back.name, demo && t(' En démonstration, aucun vrai compte n’est contacté.'))}</p>}
      <Loaded state={state}>
        {(list) => (
          <Rows>{PROVIDERS.map(({ id, name, icon: Icon, text }) => {
            const item = list.find((candidate) => candidate.provider === id);
            return (
              <RowItem key={id} icon={<Icon size={19} aria-hidden="true" />} title={<>{name} {item && <Tag tone={item.status === 'connected' ? 'good' : 'bad'}>{{ connected: t('Relié'), expired: t('À reconnecter'), error: t('En panne') }[item.status]}</Tag>}</>} detail={item ? t('{0}, depuis le {1}', item.account, formatDay(item.connected_at, { day: 'numeric', month: 'long', year: 'numeric' })) : text}>
                {item?.status === 'connected' && (id === 'github' || id === 'gitlab') && <LinkButton href="/app/projets" variant="outline" size="sm">{t('Relier un projet')}</LinkButton>}
                {item && item.status !== 'connected' && <Button size="sm" isDisabled={busy !== null} onPress={() => connect(id)}>{t('Reconnecter')}</Button>}
                {item ? <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Débrancher {0} ?', name), text: t('Tickwise n’y lira plus rien. Ton temps déjà mesuré reste.'), action: t('Débrancher'), done: t('{0} débranché', name), run: async () => { await source.request('DELETE', `/integrations/${item.id}`); state.reload(); } })}>{t('Débrancher')}</Button>
                  : <Button variant="outline" size="sm" isDisabled={busy !== null} onPress={() => connect(id)}>{t('Relier')}</Button>}
              </RowItem>
            );
          })}</Rows>
        )}
      </Loaded>
      <p className="mt-5 border-t border-border pt-4 text-sm text-muted">{t('Tickwise lit les noms de dépôts, les commits et les horaires de réunion. Jamais ton code.')}</p>
      {dialog}
    </Panel>
  );
}
