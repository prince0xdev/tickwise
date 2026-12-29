'use client';

import { useState } from 'react';
import { Button, Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { AppWindow, KeyRound, Laptop, Plus } from 'lucide-react';
import { EDITOR_SCOPES, formatDay, READ_SCOPES, SCOPES, type ApiKey, type Grant, type Machine } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, FormDialog, RowItem, Rows, SecretDialog, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { Empty, LinkButton, Loaded, Panel } from '../../ui';

const DOMAINS: Record<string, string> = {
  heartbeats: 'Activité', stats: 'Statistiques', projects: 'Projets', ai: 'Agents IA', goals: 'Objectifs', rules: 'Corrections', sharing: 'Partage public', teams: 'Équipes', invoices: 'Factures',
  integrations: 'Intégrations', exports: 'Exports', webhooks: 'Webhooks', account: 'Compte',
};
/** « stats:read » devient « Statistiques, lire ». */
export const scopeName = (scope: string) => { const [domain = '', right] = scope.split(':'); return `${DOMAINS[domain] ?? domain}, ${right === 'read' ? 'lire' : 'écrire'}`; };
const PROFILES = { editeur: 'Un éditeur ou un terminal', lecture: 'Lecture seule, pour un agent', choix: 'Je choisis les droits' } as const;
type Profile = keyof typeof PROFILES;
const LIFETIMES = { jamais: 'Jamais', '30': 'Dans 30 jours', '90': 'Dans 90 jours', '365': 'Dans un an' } as const;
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
            <Panel title="Clés API" hint="Une clé par outil : tu peux en révoquer une sans toucher aux autres." action={<Button size="sm" onPress={() => setCreating(true)}><Plus size={16} aria-hidden="true" />Nouvelle clé</Button>}>
              {keys.length ? <Rows>{keys.map((key) => (
                <RowItem key={key.id} icon={<KeyRound size={18} aria-hidden="true" />} title={<>{key.name} <span className="mono ml-1 text-sm font-normal text-muted">{key.prefix}…</span></>}
                  detail={<>{key.last_used_at ? `Utilisée le ${short(key.last_used_at)}` : 'Jamais utilisée'}{key.expires_at && `, expire le ${short(key.expires_at)}`}<span className="mt-1 block">{key.scopes.length > 12 ? 'Tous les droits' : key.scopes.map(scopeName).join(' ; ')}</span></>}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: `Révoquer « ${key.name} » ?`, text: 'L’outil qui utilise cette clé ne pourra plus rien envoyer ni lire. Cela ne se défait pas.', action: 'Révoquer', done: 'Clé révoquée', run: async () => { await source.request('DELETE', `/api-keys/${key.id}`); state.reload(); } })}>Révoquer</Button>
                </RowItem>
              ))}</Rows> : <Empty title="Aucune clé." action={<LinkButton href="/appareil" variant="outline">Connecter VS Code</LinkButton>}>Le plus simple : connecte VS Code par le navigateur, sa clé se crée toute seule.</Empty>}
            </Panel>
            <Panel index={1} title="Machines" hint="Vues sur les 30 derniers jours.">
              {machines.length ? <Rows>{machines.map((machine) => (
                <RowItem key={machine.id} icon={<Laptop size={18} aria-hidden="true" />} title={machine.name} detail={`${[machine.os, machine.editor].filter(Boolean).join(', ')}, vue le ${short(machine.last_seen_at)}`}>
                  <Button variant="outline" size="sm" onPress={() => { setName(machine.name); setRenaming(machine); }}>Renommer</Button>
                  <Button variant="ghost" size="sm" onPress={() => ask({ title: `Oublier « ${machine.name} » ?`, text: 'Elle sort de la liste. Son temps déjà mesuré reste. Elle revient si elle envoie de nouveau de l’activité.', action: 'Oublier', done: 'Machine oubliée', run: async () => { await source.request('DELETE', `/machines/${machine.id}`); state.reload(); } })}>Oublier</Button>
                </RowItem>
              ))}</Rows> : <p className="text-muted">Aucune machine pour l’instant. Elle apparaît au premier envoi de l’extension.</p>}
            </Panel>
            {grants.length > 0 && <Panel index={2} title="Applications autorisées" hint="Elles accèdent à ton compte avec les droits que tu as acceptés.">
              <Rows>{grants.map((grant) => (
                <RowItem key={grant.id} icon={<AppWindow size={18} aria-hidden="true" />} title={grant.app_name} detail={`${grant.scopes.map(scopeName).join(' ; ')}${grant.last_used_at ? `, utilisée le ${short(grant.last_used_at)}` : ''}`}>
                  <Button variant="outline" size="sm" onPress={() => ask({ title: `Retirer l’accès de « ${grant.app_name} » ?`, text: 'Elle ne pourra plus lire tes données.', action: 'Retirer', done: 'Accès retiré', run: async () => { await source.request('DELETE', `/oauth/grants/${grant.id}`); state.reload(); } })}>Retirer</Button>
                </RowItem>
              ))}</Rows>
            </Panel>}
          </div>
        )}
      </Loaded>
      {dialog}
      <NewKey open={creating} onClose={() => setCreating(false)} onCreated={(value) => { setSecret(value); state.reload(); }} />
      <SecretDialog secret={secret} title="Ta nouvelle clé" onClose={() => setSecret(null)}><p>Copie-la maintenant : elle ne sera plus jamais affichée.</p></SecretDialog>
      <FormDialog open={renaming !== null} onClose={() => setRenaming(null)} title="Renommer la machine" submit="Renommer" size="sm" ready={name.trim() !== ''} done="Machine renommée" onSubmit={async () => { await source.request('PATCH', `/machines/${renaming!.id}`, { body: { name: name.trim() } }); state.reload(); }}>
        <Field label="Nom" value={name} onChange={setName} required autoFocus />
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
    <FormDialog open={open} onClose={onClose} title="Nouvelle clé" submit="Créer la clé" ready={name.trim() !== '' && wanted.length > 0} onSubmit={async () => {
      const expires_at = life === 'jamais' ? null : new Date(Date.now() + Number(life) * 86_400_000).toISOString();
      const { secret } = await source.request<{ secret: string }>('POST', '/api-keys', { body: { name: name.trim(), scopes: wanted, expires_at } });
      setName('');
      onCreated(secret);
    }}>
      <Field label="Nom" value={name} onChange={setName} required autoFocus placeholder="Serveur de compilation" />
      <Choice label="Pour quoi faire" value={profile} options={PROFILES} onChange={setProfile} />
      {profile === 'choix' ? (
        <CheckboxGroup value={scopes} onChange={setScopes}>
          <Label className="mb-1">Droits</Label>
          <div className="grid max-h-64 gap-x-4 overflow-y-auto sm:grid-cols-2">{SCOPES.map((scope) => <Checkbox key={scope} value={scope} className="m-0 py-1.5"><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{scopeName(scope)}</Checkbox.Content></Checkbox>)}</div>
        </CheckboxGroup>
      ) : <p className="flex flex-wrap gap-2">{wanted.map((scope) => <Tag key={scope}>{scopeName(scope)}</Tag>)}</p>}
      <Choice label="Expire" value={life} options={LIFETIMES} onChange={setLife} />
    </FormDialog>
  );
}
