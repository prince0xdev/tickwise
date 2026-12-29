'use client';

import { useState } from 'react';
import { Button, Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { AppWindow, KeyRound, Laptop, Plus } from 'lucide-react';
import { type ApiKey, EDITOR_SCOPES, formatDay, type Grant, type Machine, READ_SCOPES, SCOPES, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, FormDialog, RowItem, Rows, SecretDialog, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { Empty, LinkButton, Loaded, Panel } from '../../ui';

const DOMAINS: Record<string, string> = words({
  heartbeats: 'Activité', stats: 'Statistiques', projects: 'Projets', ai: 'Agents IA', goals: 'Objectifs', rules: 'Corrections', sharing: 'Partage public', teams: 'Équipes', invoices: 'Factures',
  integrations: 'Intégrations', exports: 'Exports', webhooks: 'Webhooks', account: 'Compte',
});
/** « stats:read » devient « Statistiques, lire ». */
export const scopeName = (scope: string) => { const [domain = '', right] = scope.split(':'); return `${DOMAINS[domain] ?? domain}, ${right === 'read' ? 'lire' : t('écrire')}`; };
const PROFILES = words({ editeur: 'Un éditeur ou un terminal', lecture: 'Lecture seule, pour un agent', choix: 'Je choisis les droits' } as const);
type Profile = keyof typeof PROFILES;
const LIFETIMES = words({ jamais: 'Jamais', '30': 'Dans 30 jours', '90': 'Dans 90 jours', '365': 'Dans un an' } as const);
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
  const [renaming, setRenaming] = useState<Machine | null>(null);
  const [name, setName] = useState('');
  return (
    <>
      <Loaded state={state}>
        {({ keys, machines, grants }) => (
          <div className="grid gap-5">
            <Panel title={t('Clés API')} hint={t('Une clé par outil : tu peux en révoquer une sans toucher aux autres.')} action={<Button size="sm" onPress={() => setCreating(true)}><Plus size={16} aria-hidden="true" />{t('Nouvelle clé')}</Button>}>
              {keys.length ? <Rows>{keys.map((key) => (
                <RowItem key={key.id} icon={<KeyRound size={18} aria-hidden="true" />} title={<>{key.name} <span className="mono ml-1 text-sm font-normal text-muted">{key.prefix}…</span></>}
                  detail={<>{key.last_used_at ? t('Utilisée le {0}', short(key.last_used_at)) : t('Jamais utilisée')}{key.expires_at && t(', expire le {0}', short(key.expires_at))}<span className="mt-1 block">{key.scopes.length > 12 ? t('Tous les droits') : key.scopes.map(scopeName).join(' ; ')}</span></>}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: t('Révoquer « {0} » ?', key.name), text: t('L’outil qui utilise cette clé ne pourra plus rien envoyer ni lire. Cela ne se défait pas.'), action: t('Révoquer'), done: t('Clé révoquée'), run: async () => { await source.request('DELETE', `/api-keys/${key.id}`); state.reload(); } })}>{t('Révoquer')}</Button>
                </RowItem>
              ))}</Rows> : <Empty title={t('Aucune clé.')} action={<LinkButton href="/appareil" variant="outline">{t('Connecter VS Code')}</LinkButton>}>{t('Le plus simple : connecte VS Code par le navigateur, sa clé se crée toute seule.')}</Empty>}
            </Panel>
            <Panel index={1} title={t('Machines')} hint={t('Vues sur les 30 derniers jours.')}>
              {machines.length ? <Rows>{machines.map((machine) => (
                <RowItem key={machine.id} icon={<Laptop size={18} aria-hidden="true" />} title={machine.name} detail={t('{0}, vue le {1}', [machine.os, machine.editor].filter(Boolean).join(', '), short(machine.last_seen_at))}>
                  <Button variant="outline" size="sm" onPress={() => { setName(machine.name); setRenaming(machine); }}>{t('Renommer')}</Button>
                  <Button variant="ghost" size="sm" onPress={() => ask({ title: t('Oublier « {0} » ?', machine.name), text: t('Elle sort de la liste. Son temps déjà mesuré reste. Elle revient si elle envoie de nouveau de l’activité.'), action: t('Oublier'), done: t('Machine oubliée'), run: async () => { await source.request('DELETE', `/machines/${machine.id}`); state.reload(); } })}>{t('Oublier')}</Button>
                </RowItem>
              ))}</Rows> : <p className="text-muted">{t('Aucune machine pour l’instant. Elle apparaît au premier envoi de l’extension.')}</p>}
            </Panel>
            {grants.length > 0 && <Panel index={2} title={t('Applications autorisées')} hint={t('Elles accèdent à ton compte avec les droits que tu as acceptés.')}>
              <Rows>{grants.map((grant) => (
                <RowItem key={grant.id} icon={<AppWindow size={18} aria-hidden="true" />} title={grant.app_name} detail={`${grant.scopes.map(scopeName).join(' ; ')}${grant.last_used_at ? t(', utilisée le {0}', short(grant.last_used_at)) : ''}`}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: t('Retirer l’accès de « {0} » ?', grant.app_name), text: t('Elle ne pourra plus lire tes données.'), action: t('Retirer'), done: t('Accès retiré'), run: async () => { await source.request('DELETE', `/oauth/grants/${grant.id}`); state.reload(); } })}>{t('Retirer')}</Button>
                </RowItem>
              ))}</Rows>
            </Panel>}
          </div>
        )}
      </Loaded>
      {dialog}
      <NewKey open={creating} onClose={() => setCreating(false)} onCreated={(value) => { setSecret(value); state.reload(); }} />
      <SecretDialog secret={secret} title={t('Ta nouvelle clé')} onClose={() => setSecret(null)}><p>{t('Copie-la maintenant : elle ne sera plus jamais affichée.')}</p></SecretDialog>
      <FormDialog open={renaming !== null} onClose={() => setRenaming(null)} title={t('Renommer la machine')} submit={t('Renommer')} size="sm" ready={name.trim() !== ''} done={t('Machine renommée')} onSubmit={async () => { await source.request('PATCH', `/machines/${renaming!.id}`, { body: { name: name.trim() } }); state.reload(); }}>
        <Field label={t('Nom')} value={name} onChange={setName} required autoFocus />
      </FormDialog>
    </>
  );
}

function NewKey({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (secret: string) => void }) {
  const { source } = useSource();
  const [name, setName] = useState('');
  const [profile, setProfile] = useState<Profile>('editeur');
  const [scopes, setScopes] = useState<string[]>([]);
  const [life, setLife] = useState<keyof typeof LIFETIMES>('jamais');
  const wanted = profile === 'editeur' ? EDITOR_SCOPES : profile === 'lecture' ? READ_SCOPES : scopes;
  return (
    <FormDialog open={open} onClose={onClose} title={t('Nouvelle clé')} submit={t('Créer la clé')} ready={name.trim() !== '' && wanted.length > 0} onSubmit={async () => {
      const expires_at = life === 'jamais' ? null : new Date(Date.now() + Number(life) * 86_400_000).toISOString();
      const { secret } = await source.request<{ secret: string }>('POST', '/api-keys', { body: { name: name.trim(), scopes: wanted, expires_at } });
      setName('');
      onCreated(secret);
    }}>
      <Field label={t('Nom')} value={name} onChange={setName} required autoFocus placeholder={t('Serveur de compilation')} />
      <Choice label={t('Pour quoi faire')} value={profile} options={PROFILES} onChange={setProfile} />
      {profile === 'choix' ? (
        <CheckboxGroup value={scopes} onChange={setScopes}>
          <Label className="mb-1">{t('Droits')}</Label>
          <div className="grid max-h-64 gap-x-4 overflow-y-auto sm:grid-cols-2">{SCOPES.map((scope) => <Checkbox key={scope} value={scope} className="m-0 py-1.5"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{scopeName(scope)}</Checkbox.Content></Checkbox>)}</div>
        </CheckboxGroup>
      ) : <p className="flex flex-wrap gap-2">{wanted.map((scope) => <Tag key={scope}>{scopeName(scope)}</Tag>)}</p>}
      <Choice label={t('Expire')} value={life} options={LIFETIMES} onChange={setLife} />
    </FormDialog>
  );
}
