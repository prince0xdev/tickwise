'use client';

import { locale, t, type User } from '@tickwise/core';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Form } from '@heroui/react';
import { changeLocale, LANGUAGES } from '@/lib/locale';
import { useData } from '@/lib/use-data';
import { Choice, Field, FormDialog, Tag } from '../../forms';
import { useSource } from '../../providers';
import { attempt, LinkButton, Loaded, Panel } from '../../ui';

export function AccountSettings() {
  const state = useData('me', (source) => source.request<User>('GET', '/me'));
  return <Loaded state={state}>{(user) => <Identity key={user.id} user={user} reload={state.reload} />}</Loaded>;
}

function Identity({ user, reload }: { user: User; reload: () => void }) {
  const { source, demo } = useSource();
  const router = useRouter();
  const [name, setName] = useState(user.name ?? '');
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [removing, setRemoving] = useState(false);
  const [proof, setProof] = useState('');
  const changed = name !== (user.name ?? '') || username !== user.username || email !== user.email;
  const valid = /^[a-z0-9_-]{3,30}$/i.test(username);
  const close = async () => { const response = await fetch('/api/session', { method: 'DELETE' }); if (!response.ok) throw new Error(t('La déconnexion a échoué.')); };
  const leave = async () => { if (await attempt(close)) router.push('/'); };
  return (
    <div className="grid gap-5">
      <Panel title={t('Ton identité')}>
        <Form className="grid gap-5 sm:grid-cols-2" onSubmit={async (event) => { event.preventDefault(); if (changed && valid && await attempt(() => source.request('PATCH', '/me', { body: { name: name.trim() || null, username, email } }), t('Compte enregistré'))) reload(); }}>
          <Field label={t('Nom affiché')} value={name} onChange={setName} autoComplete="name" />
          <Field label={t('Nom d’utilisateur')} value={username} onChange={setUsername} required error={valid ? undefined : t('3 à 30 lettres, chiffres ou tirets.')} hint={t('Il sert à l’adresse de ton profil public.')} autoComplete="username" />
          <div className="sm:col-span-2"><Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoComplete="email" hint={user.email_verified ? <Tag tone="good">{t('Adresse vérifiée')}</Tag> : t('Adresse à vérifier : ouvre le lien reçu par email.')} /></div>
          <Button type="submit" className="justify-self-start" isDisabled={!changed || !valid}>{t('Enregistrer')}</Button>
        </Form>
      </Panel>
      <Panel index={1} title={t('Langue')} hint={t('Pour le site et les emails. VS Code suit sa propre langue.')}>
        <Choice label="" name={t('Langue')} value={locale()} options={LANGUAGES} onChange={(next) => void attempt(async () => { await source.updateSettings({ locale: next }); changeLocale(next); })} className="max-w-64" />
      </Panel>
      <Panel index={2} title="Session" hint={t('Relie un éditeur, ou ferme ta session sur cet appareil.')}>
        <div className="flex flex-wrap gap-3"><LinkButton href="/appareil" variant="outline">{t('Connecter VS Code')}</LinkButton>{demo ? <LinkButton href="/" variant="ghost">{t('Quitter la démonstration')}</LinkButton> : <><Button variant="outline" onPress={leave}>{t('Se déconnecter')}</Button><LinkButton href="/mot-de-passe" variant="ghost">{t('Changer de mot de passe')}</LinkButton></>}</div>
      </Panel>
      <Panel index={3} title={t('Supprimer le compte')} hint={t('Ton activité, tes objectifs et tes partages sont effacés. Exporte d’abord ce que tu veux garder.')}>
        <div className="flex flex-wrap gap-3"><LinkButton href="/app/reglages/donnees" variant="outline">{t('Exporter mes données')}</LinkButton><Button variant="danger-soft" onPress={() => { setProof(''); setRemoving(true); }}>{t('Supprimer mon compte')}</Button></div>
      </Panel>
      <FormDialog open={removing} onClose={() => setRemoving(false)} title={t('Supprimer ton compte ?')} submit={t('Tout supprimer')} ready={proof === user.username} onSubmit={async () => { if (demo) throw new Error(t('La démonstration n’a pas de compte à supprimer.')); await source.request('DELETE', '/me'); await close(); router.push('/'); }}>
        <p>{t('Cette action est définitive. Pour confirmer, écris ')}<strong>{user.username}</strong>.</p>
        <Field label={t('Ton nom d’utilisateur')} value={proof} onChange={setProof} autoFocus autoComplete="off" />
      </FormDialog>
    </div>
  );
}
