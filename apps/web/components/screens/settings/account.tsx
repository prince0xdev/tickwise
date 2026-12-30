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
  const close = async () => { const response = await fetch('/api/session', { method: 'DELETE' }); if (!response.ok) throw new Error(t('Couldn’t sign out.')); };
  const leave = async () => { if (await attempt(close)) router.push('/'); };
  return (
    <div className="grid gap-5">
      <Panel title={t('Your identity')}>
        <Form className="grid gap-5 sm:grid-cols-2" onSubmit={async (event) => { event.preventDefault(); if (changed && valid && await attempt(() => source.request('PATCH', '/me', { body: { name: name.trim() || null, username, email } }), t('Account saved'))) reload(); }}>
          <Field label={t('Display name')} value={name} onChange={setName} autoComplete="name" />
          <Field label={t('Username')} value={username} onChange={setUsername} required error={valid ? undefined : t('3 to 30 letters, digits or hyphens.')} hint={t('It’s used in your public profile’s address.')} autoComplete="username" />
          <div className="sm:col-span-2"><Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoComplete="email" hint={user.email_verified ? <Tag tone="good">{t('Address verified')}</Tag> : t('Address to verify: open the link we emailed you.')} /></div>
          <Button type="submit" className="justify-self-start" isDisabled={!changed || !valid}>{t('Save')}</Button>
        </Form>
      </Panel>
      <Panel index={1} title={t('Display language')} hint={t('For the website and emails. VS Code follows its own language.')}>
        <Choice label="" name={t('Display language')} value={locale()} options={LANGUAGES} onChange={(next) => void attempt(async () => { await source.updateSettings({ locale: next }); changeLocale(next); })} className="max-w-64" />
      </Panel>
      <Panel index={2} title="Session" hint={t('Connect an editor, or sign out on this device.')}>
        <div className="flex flex-wrap gap-3"><LinkButton href="/appareil" variant="outline">{t('Connect VS Code')}</LinkButton>{demo ? <LinkButton href="/" variant="ghost">{t('Leave the demo')}</LinkButton> : <><Button variant="outline" onPress={leave}>{t('Sign out')}</Button><LinkButton href="/mot-de-passe" variant="ghost">{t('Change password')}</LinkButton></>}</div>
      </Panel>
      <Panel index={3} title={t('Delete the account')} hint={t('Your activity, goals and shares are erased. Export what you want to keep first.')}>
        <div className="flex flex-wrap gap-3"><LinkButton href="/app/reglages/donnees" variant="outline">{t('Export my data')}</LinkButton><Button variant="danger-soft" onPress={() => { setProof(''); setRemoving(true); }}>{t('Delete my account')}</Button></div>
      </Panel>
      <FormDialog open={removing} onClose={() => setRemoving(false)} title={t('Delete your account?')} submit={t('Delete everything')} ready={proof === user.username} onSubmit={async () => { if (demo) throw new Error(t('The demo has no account to delete.')); await source.request('DELETE', '/me'); await close(); router.push('/'); }}>
        <p>{t('This can’t be undone. To confirm, type ')}<strong>{user.username}</strong>.</p>
        <Field label={t('Your username')} value={proof} onChange={setProof} autoFocus autoComplete="off" />
      </FormDialog>
    </div>
  );
}
