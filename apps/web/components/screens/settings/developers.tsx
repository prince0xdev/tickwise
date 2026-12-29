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
  'goal.met': 'Un objectif est atteint', 'ai_budget.threshold_reached': 'Un seuil de budget IA est passé', 'report.ready': 'Un rapport est prêt', 'export.ready': 'Un export est prêt',
  'import.completed': 'Un import est fini', 'team.member_joined': 'Quelqu’un rejoint l’équipe', 'ai_session.ended': 'Une session d’agent se termine',
});
type Secret = { value: string; kind: 'hook' | 'app' } | null;

export function DeveloperSettings() {
  const [secret, setSecret] = useState<Secret>(null);
  return (
    <div className="grid gap-5">
      <Webhooks show={(value) => setSecret({ value, kind: 'hook' })} />
      <Apps show={(value) => setSecret({ value, kind: 'app' })} />
      <SecretDialog secret={secret?.value ?? null} title={secret?.kind === 'hook' ? t('Secret de signature') : t('Secret de l’application')} onClose={() => setSecret(null)}>
        <p>{t('{0} Copie-le maintenant : il ne sera plus affiché.', secret?.kind === 'hook' ? t('Il sert à vérifier que l’appel vient bien de ton serveur Tickwise.') : t('Garde-le côté serveur, jamais dans une page web.'))}</p>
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
  const test = async (hook: Webhook) => { if (await attempt(() => source.request('POST', `/webhooks/${hook.id}/test`), demo ? t('Essai simulé : aucun appel ne part en démonstration') : t('Essai envoyé'))) { setOpened(hook.id); setRound((value) => value + 1); } };
  return (
    <Panel title={t('Webhooks')} hint={t('Ton adresse est appelée quand quelque chose se passe. Chaque appel est signé.')} action={<Button size="sm" onPress={() => { setUrl(''); setEvents([]); setCreating(true); }}><Plus size={16} aria-hidden="true" />{t('Nouveau webhook')}</Button>}>
      <Loaded state={state}>
        {(list) => list.length ? <Rows>{list.map((hook) => (
          <RowItem key={hook.id} title={<span className="mono text-[0.9375rem]">{hook.url}</span>} detail={hook.events.map((event) => EVENTS[event]).join(' ; ')}>
            <Switch isSelected={hook.enabled} aria-label={t('Webhook {0} actif', hook.url)} onChange={async (enabled) => { if (await attempt(() => source.request('PATCH', `/webhooks/${hook.id}`, { body: { enabled } }))) state.reload(); }}><Switch.Control><Switch.Thumb /></Switch.Control></Switch>
            <Button variant="outline" size="sm" isDisabled={!hook.enabled} onPress={() => test(hook)}>{t('Essayer')}</Button>
            <Button variant="ghost" size="sm" aria-expanded={opened === hook.id} onPress={() => setOpened(opened === hook.id ? null : hook.id)}>{t('Envois')}</Button>
            <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Supprimer ce webhook ?'), text: t('Ton adresse ne recevra plus rien, et son historique d’envois est effacé.'), action: t('Supprimer'), done: t('Webhook supprimé'), run: async () => { await source.request('DELETE', `/webhooks/${hook.id}`); state.reload(); } })}>{t('Supprimer')}</Button>
            {opened === hook.id && <div className="w-full basis-full"><Deliveries key={round} hookId={hook.id} /></div>}
          </RowItem>
        ))}</Rows> : <Empty title={t('Aucun webhook.')}>{t('Utile pour allumer une lampe quand ton objectif est atteint, ou prévenir ton canal d’équipe.')}</Empty>}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('Nouveau webhook')} submit={t('Créer')} ready={/^https:\/\/.+/.test(url) && events.length > 0} onSubmit={async () => { const result = await source.request<{ signing_secret: string }>('POST', '/webhooks', { body: { url: url.trim(), events, team_id: null } }); state.reload(); show(result.signing_secret); }}>
        <Field label={t('Adresse')} type="url" value={url} onChange={setUrl} required autoFocus mono placeholder="https://exemple.org/tickwise" error={url && !/^https:\/\//.test(url) && url.length > 8 ? t('L’adresse doit commencer par https://') : undefined} />
        <CheckboxGroup value={events} onChange={setEvents}><Label className="mb-1">{t('Quand')}</Label>{WEBHOOK_EVENTS.map((event) => <Checkbox key={event} value={event} className="m-0 py-1.5"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{EVENTS[event]}</Checkbox.Content></Checkbox>)}</CheckboxGroup>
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
        <RowItem key={item.id} title={EVENTS[item.event]} detail={t('{0} à {1}, {2} essai{3}{4}', formatDay(item.created_at, { day: 'numeric', month: 'short' }), formatClock(item.created_at, zone), item.attempts, item.attempts > 1 ? 's' : '', item.response_code ? t(', réponse {0}', item.response_code) : '')}>
          <Tag tone={item.status === 'failed' ? 'bad' : item.status === 'delivered' ? 'good' : 'plain'}>{{ pending: t('En attente'), delivered: t('Reçu'), failed: t('Échoué') }[item.status]}</Tag>
          {item.status === 'failed' && <Button variant="outline" size="sm" onPress={async () => { if (await attempt(() => source.request('POST', `/webhooks/${hookId}/deliveries/${item.id}/retry`), t('Nouvel essai lancé'))) state.reload(); }}>{t('Renvoyer')}</Button>}
        </RowItem>
      ))}</Rows> : <p className="text-muted">{t('Aucun envoi pour l’instant. Lance un essai.')}</p>}</Loaded>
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
    <Panel index={1} title={t('Applications OAuth')} hint={t('Pour qu’une autre application lise un compte Tickwise, avec l’accord de son propriétaire.')} action={<Button size="sm" variant="outline" onPress={() => { setName(''); setUrls(''); setConfidential(true); setCreating(true); }}><Plus size={16} aria-hidden="true" />{t('Nouvelle application')}</Button>}>
      <Loaded state={state}>
        {(list) => list.length ? <Rows>{list.map((app) => (
          <RowItem key={app.id} title={<>{app.name} <Tag>{app.confidential ? t('avec secret') : 'publique, PKCE'}</Tag></>} detail={app.redirect_uris.join(' ; ')}>
            {app.confidential && <Button variant="outline" size="sm" onPress={() => ask({ title: t('Changer le secret ?'), text: t('L’ancien cesse de marcher tout de suite.'), action: t('Changer le secret'), run: async () => { const result = await source.request<{ client_secret: string }>('POST', `/oauth/apps/${app.id}/secret`); show(result.client_secret); } })}>{t('Nouveau secret')}</Button>}
            <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Supprimer « {0} » ?', app.name), text: t('Tous les accès donnés à cette application s’arrêtent.'), action: t('Supprimer'), done: t('Application supprimée'), run: async () => { await source.request('DELETE', `/oauth/apps/${app.id}`); state.reload(); } })}>{t('Supprimer')}</Button>
            <div className="w-full basis-full"><Snippet text={app.client_id} label={t('Copier l’identifiant')} /></div>
          </RowItem>
        ))}</Rows> : <Empty title={t('Aucune application.')}>{t('Crée-en une si tu construis un outil au-dessus de Tickwise.')}</Empty>}
      </Loaded>
      {dialog}
      <FormDialog open={creating} onClose={() => setCreating(false)} title={t('Nouvelle application')} submit={t('Créer')} ready={name.trim() !== '' && redirect_uris.length > 0} onSubmit={async () => { const result = await source.request<{ client_secret: string | null }>('POST', '/oauth/apps', { body: { name: name.trim(), redirect_uris, confidential } }); state.reload(); if (result.client_secret) show(result.client_secret); }}>
        <Field label={t('Nom')} value={name} onChange={setName} required autoFocus />
        <Field label={t('Adresses de retour, une par ligne')} value={urls} onChange={setUrls} lines={3} required mono placeholder="https://exemple.org/retour" />
        <Toggle isSelected={confidential} onChange={setConfidential} hint={t('Éteins-le pour une application mobile ou une page web.')}>{t('Elle peut garder un secret')}</Toggle>
      </FormDialog>
    </Panel>
  );
}
