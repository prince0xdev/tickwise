'use client';

import { useState } from 'react';
import { Button, Checkbox, CheckboxGroup, Label, Switch } from '@heroui/react';
import { Plus } from 'lucide-react';
import { type Delivery, formatClock, formatDay, type OauthApp, t, type Webhook, WEBHOOK_EVENTS, type WebhookEvent, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Field, FormDialog, RowItem, Rows, SecretDialog, Snippet, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { useTimeZone } from '../../shell';
import { attempt, Empty, Loaded, Panel, Toggle } from '../../ui';

const EVENTS: Record<WebhookEvent, string> = words({
  'goal.met': 'A goal is reached', 'ai_budget.threshold_reached': 'An AI budget threshold is passed', 'report.ready': 'A report is ready', 'export.ready': 'An export is ready',
  'import.completed': 'An import has finished', 'team.member_joined': 'Someone joins the team', 'ai_session.ended': 'An agent session ends',
});
type Secret = { value: string; kind: 'hook' | 'app' } | null;

export function DeveloperSettings() {
  const [secret, setSecret] = useState<Secret>(null);
  return (
    <div className="grid gap-5">
      <Webhooks show={(value) => setSecret({ value, kind: 'hook' })} />
      <Apps show={(value) => setSecret({ value, kind: 'app' })} />
      <SecretDialog secret={secret?.value ?? null} title={secret?.kind === 'hook' ? t('Signing secret') : t('App secret')} onClose={() => setSecret(null)}>
        <p>{t('{0} Copy it now: it won’t be shown again.', secret?.kind === 'hook' ? t('Use it to check that a call really comes from your Tickwise server.') : t('Keep it on the server, never in a web page.'))}</p>
      </SecretDialog>
    </div>
  );
}

function Webhooks({ show }: { show: (secret: string) => void }) {
  const { source, demo } = useSource();
  const state = useData('webhooks', (api) => api.list<Webhook>('/webhooks'));
  const [creating, setCreating] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<string[]>([]);
  const { ask, dialog } = useConfirm();
  const test = async (hook: Webhook) => { if (await attempt(() => source.request('POST', `/webhooks/${hook.id}/test`), demo ? t('Simulated test: no call is made in the demo') : t('Test sent'))) { setOpened(hook.id); setRound((value) => value + 1); } };
  return (
    <Panel title={t('Webhooks')} hint={t('Your address is called when something happens. Every call is signed.')} action={<Button size="sm" onPress={() => { setUrl(''); setEvents([]); setCreating(true); }}><Plus size={16} aria-hidden="true" />{t('New webhook')}</Button>}>
      <Loaded state={state}>
        {(list) => list.length ? <Rows>{list.map((hook) => (
          <RowItem key={hook.id} title={<span className="mono text-[0.9375rem]">{hook.url}</span>} detail={hook.events.map((event) => EVENTS[event]).join(' ; ')}>
            <Switch isSelected={hook.enabled} aria-label={t('Webhook {0} active', hook.url)} onChange={async (enabled) => { if (await attempt(() => source.request('PATCH', `/webhooks/${hook.id}`, { body: { enabled } }))) state.reload(); }}><Switch.Control><Switch.Thumb /></Switch.Control></Switch>
            <Button variant="outline" size="sm" isDisabled={!hook.enabled} onPress={() => test(hook)}>{t('Test')}</Button>
            <Button variant="ghost" size="sm" aria-expanded={opened === hook.id} onPress={() => setOpened(opened === hook.id ? null : hook.id)}>{t('Deliveries')}</Button>
            <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Delete this webhook?'), text: t('Your address won’t receive anything more, and its delivery history is erased.'), action: t('Delete'), done: t('Webhook deleted'), run: async () => { await source.request('DELETE', `/webhooks/${hook.id}`); state.reload(); } })}>{t('Delete')}</Button>
            {opened === hook.id && <div className="w-full basis-full"><Deliveries key={round} hookId={hook.id} /></div>}
          </RowItem>
        ))}</Rows> : <Empty title={t('No webhooks.')}>{t('Handy for turning on a lamp when you reach your goal, or for telling your team channel.')}</Empty>}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('New webhook')} submit={t('Create')} ready={/^https:\/\/.+/.test(url) && events.length > 0} onSubmit={async () => { const result = await source.request<{ signing_secret: string }>('POST', '/webhooks', { body: { url: url.trim(), events, team_id: null } }); state.reload(); show(result.signing_secret); }}>
        <Field label={t('Address')} type="url" value={url} onChange={setUrl} required autoFocus mono placeholder="https://example.org/tickwise" error={url && !/^https:\/\//.test(url) && url.length > 8 ? t('The address must start with https://') : undefined} />
        <CheckboxGroup value={events} onChange={setEvents}><Label className="mb-1">{t('When')}</Label>{WEBHOOK_EVENTS.map((event) => <Checkbox key={event} value={event} className="m-0 py-1.5"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{EVENTS[event]}</Checkbox.Content></Checkbox>)}</CheckboxGroup>
      </FormDialog>
    </Panel>
  );
}

function Deliveries({ hookId }: { hookId: string }) {
  const { source } = useSource();
  const zone = useTimeZone();
  const state = useData(`deliveries-${hookId}`, (api) => api.list<Delivery>(`/webhooks/${hookId}/deliveries`));
  return (
    <div className="rounded-2xl bg-surface-secondary p-5">
      <Loaded state={state}>{(list) => list.length ? <Rows>{list.map((item) => (
        <RowItem key={item.id} title={EVENTS[item.event]} detail={t('{0} at {1}, {2} attempt{3}{4}', formatDay(item.created_at, { day: 'numeric', month: 'short' }), formatClock(item.created_at, zone), item.attempts, item.attempts > 1 ? 's' : '', item.response_code ? t(', response {0}', item.response_code) : '')}>
          <Tag tone={item.status === 'failed' ? 'bad' : item.status === 'delivered' ? 'good' : 'plain'}>{{ pending: t('Pending'), delivered: t('Received'), failed: t('Failed') }[item.status]}</Tag>
          {item.status === 'failed' && <Button variant="outline" size="sm" onPress={async () => { if (await attempt(() => source.request('POST', `/webhooks/${hookId}/deliveries/${item.id}/retry`), t('New attempt started'))) state.reload(); }}>{t('Send again')}</Button>}
        </RowItem>
      ))}</Rows> : <p className="text-muted">{t('No deliveries yet. Run a test.')}</p>}</Loaded>
    </div>
  );
}

function Apps({ show }: { show: (secret: string) => void }) {
  const { source } = useSource();
  const state = useData('oauth-apps', (api) => api.list<OauthApp>('/oauth/apps'));
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [urls, setUrls] = useState('');
  const [confidential, setConfidential] = useState(true);
  const { ask, dialog } = useConfirm();
  const redirect_uris = urls.split('\n').map((line) => line.trim()).filter(Boolean);
  return (
    <Panel index={1} title={t('OAuth apps')} hint={t('So another app can read a Tickwise account, with its owner’s consent.')} action={<Button size="sm" variant="outline" onPress={() => { setName(''); setUrls(''); setConfidential(true); setCreating(true); }}><Plus size={16} aria-hidden="true" />{t('New app')}</Button>}>
      <Loaded state={state}>
        {(list) => list.length ? <Rows>{list.map((app) => (
          <RowItem key={app.id} title={<>{app.name} <Tag>{app.confidential ? t('with secret') : t('public, PKCE')}</Tag></>} detail={app.redirect_uris.join(' ; ')}>
            {app.confidential && <Button variant="outline" size="sm" onPress={() => ask({ title: t('Change the secret?'), text: t('The old one stops working right away.'), action: t('Change the secret'), run: async () => { const result = await source.request<{ client_secret: string }>('POST', `/oauth/apps/${app.id}/secret`); show(result.client_secret); } })}>{t('New secret')}</Button>}
            <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Delete “{0}”?', app.name), text: t('All access given to this app stops.'), action: t('Delete'), done: t('App deleted'), run: async () => { await source.request('DELETE', `/oauth/apps/${app.id}`); state.reload(); } })}>{t('Delete')}</Button>
            <div className="w-full basis-full"><Snippet text={app.client_id} label={t('Copy the client ID')} /></div>
          </RowItem>
        ))}</Rows> : <Empty title={t('No apps.')}>{t('Create one if you’re building a tool on top of Tickwise.')}</Empty>}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('New app')} submit={t('Create')} ready={name.trim() !== '' && redirect_uris.length > 0} onSubmit={async () => { const result = await source.request<{ client_secret: string | null }>('POST', '/oauth/apps', { body: { name: name.trim(), redirect_uris, confidential } }); state.reload(); if (result.client_secret) show(result.client_secret); }}>
        <Field label={t('Name')} value={name} onChange={setName} required autoFocus />
        <Field label={t('Redirect addresses, one per line')} value={urls} onChange={setUrls} lines={3} required mono placeholder="https://example.org/callback" />
        <Toggle isSelected={confidential} onChange={setConfidential} hint={t('Turn it off for a mobile app or a web page.')}>{t('It can keep a secret')}</Toggle>
      </FormDialog>
    </Panel>
  );
}
