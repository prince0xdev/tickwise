'use client';

import { useState } from 'react';
import { Button } from '@heroui/react';
import { Eye, PencilLine } from 'lucide-react';
import { ApiError, type OauthRequest, t, type User } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { appAddress } from '@/lib/view';
import { useSource } from '../providers';
import { LinkButton } from '../ui';
import { Split } from './access';
import { domainName } from './settings/keys';

const Title = ({ children }: { children: string }) => <h1 className="text-[2.25rem] tracking-[-0.04em] break-words sm:text-5xl">{children}</h1>;
const Home = () => <LinkButton href="/app" variant="outline">{t('Go to home')}</LinkButton>;
const Gone = () => <div role="alert"><Title>{t('This request has expired')}</Title><p className="mb-8 mt-6 text-lg">{t('Go back to the app and start again. Nothing was shared.')}</p><Home /></div>;

/** Another app asks for access. The person sees who, what and where before they answer. */
export function Consent({ id }: { id: string | null }) {
  return <Split>{id ? <Request id={id} /> : <Gone />}</Split>;
}

function Request({ id }: { id: string }) {
  const { source, demo } = useSource();
  const state = useData(`oauth-${id}`, async (api) => {
    const [request, me] = await Promise.all([api.request<OauthRequest>('GET', `/oauth/requests/${id}`), api.request<User>('GET', '/me')]);
    return { request, me };
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'approved' | 'denied' | 'gone' | null>(null);

  const answer = async (approve: boolean) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const { redirect_url } = await source.request<{ redirect_url: string }>('POST', `/oauth/requests/${id}`, { body: { approve } });
      const address = appAddress(redirect_url);
      if (demo || !address) setResult(approve ? 'approved' : 'denied');
      else return window.location.assign(address.href);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) return window.location.assign(`/sign-in?next=${encodeURIComponent(`/authorize?request=${id}`)}`);
      if (cause instanceof ApiError && cause.status === 404) setResult('gone');
      else setError(cause instanceof Error ? cause.message : t('Try again in a moment.'));
    }
    setBusy(false);
  };

  if (result === 'gone' || (state.error instanceof ApiError && state.error.status === 404)) return <Gone />;
  if (result) return <div role="status"><Title>{result === 'approved' ? t('Access given') : t('Access refused')}</Title><p className="mb-8 mt-6 text-lg">{result === 'approved' ? t('You can go back to the app. Remove this access at any time in the settings.') : t('Nothing was shared.')}{demo && t(' In the demo, nothing is really connected.')}</p><Home /></div>;
  if (state.error) return <div role="alert"><Title>{t('Allow an app')}</Title><p className="mb-8 mt-6 text-lg">{state.error.message}</p><Button variant="outline" onPress={state.reload}>{t('Try again')}</Button></div>;
  if (!state.data) return <p role="status" className="text-lg text-muted">{t('Loading…')}</p>;

  const { request, me } = state.data, address = appAddress(request.redirect_uri);
  const reads = request.scopes.filter((scope) => scope.endsWith(':read')), writes = request.scopes.filter((scope) => !scope.endsWith(':read'));
  return (
    <section aria-label={t('Allow an app')}>
      <Title>{t('Allow “{0}”?', request.app_name)}</Title>
      <p className="mt-6 text-lg">{t('This app was made by {0}. It asks for access to your account, {1}.', request.owner, me.username)}</p>
      <dl className="mt-8 grid gap-3">
        {reads.length > 0 && <Access icon={<Eye size={20} aria-hidden="true" />} title={t('It will see')} scopes={reads} />}
        {writes.length > 0 && <Access strong icon={<PencilLine size={20} aria-hidden="true" />} title={t('It will be able to change')} scopes={writes} />}
      </dl>
      <p className="mt-6">{t('After your answer, you go to ')}<span className="mono font-bold break-all">{address?.host ?? t('an unknown address')}</span>. {t('Tickwise doesn’t check the apps: only accept if you know this one.')}</p>
      {error && <p role="alert" className="mt-4 rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{error}</p>}
      <div className="mt-8 flex flex-wrap gap-3"><Button size="lg" isDisabled={busy || !address} onPress={() => answer(true)}>{t('Allow')}</Button><Button variant="outline" size="lg" isDisabled={busy} onPress={() => answer(false)}>{t('Refuse')}</Button></div>
    </section>
  );
}

function Access({ icon, title, scopes, strong = false }: { icon: React.ReactNode; title: string; scopes: string[]; strong?: boolean }) {
  return (
    <div className={`flex gap-4 rounded-2xl p-5 ${strong ? 'bg-peach' : 'bg-surface-secondary'}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div><dt className="font-bold">{title}</dt><dd className="mt-1">{[...new Set(scopes.map(domainName))].join(', ')}</dd></div>
    </div>
  );
}
