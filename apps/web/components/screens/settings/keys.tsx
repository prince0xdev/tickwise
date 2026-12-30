'use client';

import { useState } from 'react';
import { Button, Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { AppWindow, KeyRound, Laptop, Plus } from 'lucide-react';
import { type ApiKey, EDITOR_SCOPES, formatDay, type Grant, type Machine, READ_SCOPES, SCOPES, t, WAKATIME_SCOPES, wakatimeConfig, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, FormDialog, RowItem, Rows, SecretDialog, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { Empty, LinkButton, Loaded, Panel } from '../../ui';

const DOMAINS: Record<string, string> = words({
  heartbeats: 'Activity', stats: 'Statistics', projects: 'Projects', ai: 'AI agents', goals: 'Goals', rules: 'Corrections', sharing: 'Public sharing', teams: 'Teams', invoices: 'Invoices',
  integrations: 'Integrations', exports: 'Exports', webhooks: 'Webhooks', account: 'Account',
});
export const domainName = (scope: string) => { const domain = scope.split(':')[0]!; return DOMAINS[domain] ?? domain; };
/** "stats:read" becomes "Statistics, read". */
export const scopeName = (scope: string) => `${domainName(scope)}, ${scope.endsWith(':read') ? t('read') : t('write')}`;
const PROFILES = words({ editeur: 'An editor or a terminal', lecture: 'Read only, for an agent', wakatime: 'A tool made for WakaTime', choix: 'I’ll choose the permissions' } as const);
type Profile = keyof typeof PROFILES;
interface Created { secret: string; wakatime_url: string | null }
const LIFETIMES = words({ jamais: 'Never', '30': 'In 30 days', '90': 'In 90 days', '365': 'In one year' } as const);
const short = (date: string) => formatDay(date, { day: 'numeric', month: 'short', year: 'numeric' });

export function KeySettings() {
  const { source } = useSource();
  const state = useData('keys', async (api) => {
    const [keys, machines, grants] = await Promise.all([api.list<ApiKey>('/api-keys'), api.list<Machine>('/machines'), api.list<Grant>('/oauth/grants')]);
    return { keys, machines, grants };
  });
  const { ask, dialog } = useConfirm();
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [config, setConfig] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<Machine | null>(null);
  const [name, setName] = useState('');
  return (
    <>
      <Loaded state={state}>
        {({ keys, machines, grants }) => (
          <div className="grid gap-5">
            <Panel title={t('API keys')} hint={t('One key per tool: you can revoke one without touching the others.')} action={<Button size="sm" onPress={() => setCreating(true)}><Plus size={16} aria-hidden="true" />{t('New key')}</Button>}>
              {keys.length ? <Rows>{keys.map((key) => (
                <RowItem key={key.id} icon={<KeyRound size={18} aria-hidden="true" />} title={<>{key.name} <span className="mono ml-1 text-sm font-normal text-muted">{key.prefix}…</span></>}
                  detail={<>{key.last_used_at ? t('Used on {0}', short(key.last_used_at)) : t('Never used')}{key.expires_at && t(', expires on {0}', short(key.expires_at))}<span className="mt-1 block">{key.scopes.length > 12 ? t('All permissions') : key.scopes.map(scopeName).join(' ; ')}</span></>}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: t('Revoke “{0}”?', key.name), text: t('The tool using this key won’t be able to send or read anything. This can’t be undone.'), action: t('Revoke'), done: t('Key revoked'), run: async () => { await source.request('DELETE', `/api-keys/${key.id}`); state.reload(); } })}>{t('Revoke')}</Button>
                </RowItem>
              ))}</Rows> : <Empty title={t('No keys.')} action={<LinkButton href="/device" variant="outline">{t('Connect VS Code')}</LinkButton>}>{t('The easy way: connect VS Code from the browser and its key is created for you.')}</Empty>}
            </Panel>
            <Panel index={1} title={t('Machines')} hint={t('Seen in the last 30 days.')}>
              {machines.length ? <Rows>{machines.map((machine) => (
                <RowItem key={machine.id} icon={<Laptop size={18} aria-hidden="true" />} title={machine.name} detail={t('{0}, seen on {1}', [machine.os, machine.editor].filter(Boolean).join(', '), short(machine.last_seen_at))}>
                  <Button variant="outline" size="sm" onPress={() => { setName(machine.name); setRenaming(machine); }}>{t('Rename')}</Button>
                  <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Forget “{0}”?', machine.name), text: t('It leaves the list. The time already measured stays. It comes back if it sends activity again.'), action: t('Forget'), done: t('Machine forgotten'), run: async () => { await source.request('DELETE', `/machines/${machine.id}`); state.reload(); } })}>{t('Forget')}</Button>
                </RowItem>
              ))}</Rows> : <p className="text-muted">{t('No machines yet. One appears the first time the extension sends something.')}</p>}
            </Panel>
            {grants.length > 0 && <Panel index={2} title={t('Authorised apps')} hint={t('They access your account with the permissions you accepted.')}>
              <Rows>{grants.map((grant) => (
                <RowItem key={grant.id} icon={<AppWindow size={18} aria-hidden="true" />} title={grant.app_name} detail={`${grant.scopes.map(scopeName).join(' ; ')}${grant.last_used_at ? t(', used on {0}', short(grant.last_used_at)) : ''}`}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: t('Remove access for “{0}”?', grant.app_name), text: t('It won’t be able to read your data any more.'), action: t('Remove'), done: t('Access removed'), run: async () => { await source.request('DELETE', `/oauth/grants/${grant.id}`); state.reload(); } })}>{t('Remove')}</Button>
                </RowItem>
              ))}</Rows>
            </Panel>}
          </div>
        )}
      </Loaded>
      {dialog}
      <NewKey open={creating} onClose={() => setCreating(false)} onCreated={async ({ secret: value, wakatime_url: address }) => {
        // The masking chosen here goes into their file: their tools don't read ours.
        if (address) setConfig(wakatimeConfig(address, value, await source.privacy())); else setSecret(value);
        state.reload();
      }} />
      <SecretDialog secret={secret} title={t('Your new key')} onClose={() => setSecret(null)}><p>{t('Copy it now: it will never be shown again.')}</p></SecretDialog>
      <SecretDialog secret={config} title={t('Your WakaTime settings')} onClose={() => setConfig(null)}>
        <p>{t('Put this in the .wakatime.cfg file of your home folder, in place of the same lines, then restart your editor. The key will never be shown again.')}</p>
        <p className="text-muted">{t('Your masking choices are included. If you change them later, change this file too.')}</p>
      </SecretDialog>
      <FormDialog open={renaming !== null} onClose={() => setRenaming(null)} title={t('Rename the machine')} submit={t('Rename')} size="sm" ready={name.trim() !== ''} done={t('Machine renamed')} onSubmit={async () => { await source.request('PATCH', `/machines/${renaming!.id}`, { body: { name: name.trim() } }); state.reload(); }}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus />
      </FormDialog>
    </>
  );
}

function NewKey({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (created: Created) => Promise<void> }) {
  const { source } = useSource();
  const [name, setName] = useState('');
  const [profile, setProfile] = useState<Profile>('editeur');
  const [scopes, setScopes] = useState<string[]>([]);
  const [life, setLife] = useState<keyof typeof LIFETIMES>('jamais');
  const wanted = profile === 'editeur' ? EDITOR_SCOPES : profile === 'lecture' ? READ_SCOPES : profile === 'wakatime' ? WAKATIME_SCOPES : scopes;
  return (
    <FormDialog open={open} onClose={onClose} title={t('New key')} submit={t('Create the key')} ready={name.trim() !== '' && wanted.length > 0} onSubmit={async () => {
      const expires_at = life === 'jamais' ? null : new Date(Date.now() + Number(life) * 86_400_000).toISOString();
      const created = await source.request<Created>('POST', '/api-keys', { body: { name: name.trim(), scopes: wanted, expires_at, ...(profile === 'wakatime' && { format: 'wakatime' }) } });
      setName('');
      await onCreated(created);
    }}>
      <Field label={t('Name')} value={name} onChange={setName} required autoFocus placeholder={t('Build server')} />
      <Choice label={t('What it’s for')} value={profile} options={PROFILES} onChange={setProfile} />
      {profile === 'choix' ? (
        <CheckboxGroup value={scopes} onChange={setScopes}>
          <Label className="mb-1">{t('Permissions')}</Label>
          <div className="grid max-h-64 gap-x-4 overflow-y-auto sm:grid-cols-2">{SCOPES.map((scope) => <Checkbox key={scope} value={scope} className="m-0 py-1.5"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{scopeName(scope)}</Checkbox.Content></Checkbox>)}</div>
        </CheckboxGroup>
      ) : <p className="flex flex-wrap gap-2">{wanted.map((scope) => <Tag key={scope}>{scopeName(scope)}</Tag>)}</p>}
      <Choice label={t('Expires')} value={life} options={LIFETIMES} onChange={setLife} />
    </FormDialog>
  );
}
