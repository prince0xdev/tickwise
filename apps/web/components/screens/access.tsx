'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Form, Input, Label, TextField } from '@heroui/react';
import { ApiError, type Meta, t, toApiError, words } from '@tickwise/core';
import { LanguageButton } from '../language';
import { useSource } from '../providers';
import { LinkButton, Logo } from '../ui';

/** Le formulaire dans la feuille claire, l'image de la marque à côté. */
export function Split({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-white p-2 sm:p-3 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10"><div className="flex items-center justify-between"><Link href="/" aria-label={t('Tickwise, présentation')} ><Logo /></Link><LanguageButton /></div><div className="arrive mx-auto my-auto w-full max-w-md py-12">{children}</div></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="hidden overflow-hidden rounded-[1.75rem] bg-peach lg:block"><img src="/images/serveur.webp" alt="" width={1152} height={864} className="size-full object-cover" /></div>
    </main>
  );
}

/** L'inscription peut être fermée par la personne qui héberge le serveur. */
export function useRegistration() {
  const { source, demo } = useSource();
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    if (demo) return;
    let current = true;
    source.request<Meta>('GET', '/meta').then((meta) => current && setOpen(meta.registration_open), () => current && setOpen(false));
    return () => { current = false; };
  }, [source, demo]);
  return open;
}

interface Account { email: string; password: string }

export function Login({ next, account }: { next: string; account: Account | null }) {
  const { demo } = useSource();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const registration = useRegistration();
  const open = async (credentials: Account) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials) });
      if (!response.ok) throw await toApiError(response);
      window.location.assign(next);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : t('Le site est injoignable. Vérifie ta connexion.'));
      setBusy(false);
    }
  };
  return (
    <Split>
      <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{t('Connexion')}</h1>
      {demo ? (
        <div className="mt-6 grid gap-6 text-lg"><p>{t('Cette instance montre des données de démonstration. Aucun compte n’est nécessaire.')}</p><LinkButton href="/app" size="lg" className="justify-self-start">{t('Entrer dans la démonstration')}</LinkButton></div>
      ) : (
        <Form onSubmit={(event: FormEvent) => { event.preventDefault(); void open({ email, password }); }} className="mt-10 grid gap-5">
          {account && (
            <section aria-label={t('Compte de démonstration')} className="mb-3 grid gap-4 rounded-2xl bg-glacier p-5">
              <div><p className="font-bold">{t('Tu es sur le serveur de test')}</p><p className="mt-1">{t('Seul ce compte marche ici : ')}<span className="mono">{account.email}</span>{t(', mot de passe ')}<span className="mono">{account.password}</span>.</p></div>
              <Button size="lg" fullWidth isDisabled={busy} onPress={() => { setEmail(account.email); setPassword(account.password); void open(account); }}>{t('Entrer avec le compte de démo')}</Button>
            </section>
          )}
          <TextField type="email" name="email" value={email} onChange={setEmail} isRequired fullWidth autoComplete="email"><Label>{t('Email')}</Label><Input /></TextField>
          <TextField type="password" name="password" value={password} onChange={setPassword} isRequired fullWidth autoComplete="current-password"><Label>{t('Mot de passe')}</Label><Input /></TextField>
          {error && <p role="alert" className="rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{error}</p>}
          <Button type="submit" variant={account ? 'outline' : 'primary'} size="lg" fullWidth isDisabled={busy}>{busy ? t('Connexion…') : t('Se connecter')}</Button>
          <p className="flex flex-wrap justify-between gap-x-6 gap-y-2"><Link href="/mot-de-passe" className="underline underline-offset-4">{t('Mot de passe oublié')}</Link>{registration && <Link href="/inscription" className="font-semibold underline underline-offset-4">{t('Créer un compte')}</Link>}</p>
        </Form>
      )}
    </Split>
  );
}

/** What the person is connecting. Its extension names itself with `pour` in the address. */
export type DeviceTool = 'vscode' | 'neovim' | 'navigateur';
const DEVICES: Record<DeviceTool, { done: string; after: string; title: string; check: string; label: string; expired: string }> = words({
  vscode: {
    done: 'VS Code est connecté', after: 'Tu peux fermer cette page et revenir à ton code.', title: 'Connecter VS Code',
    check: 'Dans VS Code, lance « Tickwise : Se connecter ». Vérifie que le code affiché est bien le même ici.', label: 'Code affiché par VS Code',
    expired: 'Ce code est inconnu ou a expiré. Relance la connexion dans VS Code.',
  },
  neovim: {
    done: 'Neovim est connecté', after: 'Tu peux fermer cette page et revenir à ton code.', title: 'Connecter Neovim',
    check: 'Dans Neovim, lance « :Tickwise connect ». Vérifie que le code affiché est bien le même ici.', label: 'Code affiché par Neovim',
    expired: 'Ce code est inconnu ou a expiré. Relance la connexion dans Neovim.',
  },
  navigateur: {
    done: 'Ton navigateur est connecté', after: 'Tu peux fermer cette page. L’extension mesure les sites que tu as choisis.', title: 'Connecter ce navigateur',
    check: 'Clique sur l’icône Tickwise de ton navigateur. Vérifie que le code affiché est bien le même ici.', label: 'Code affiché par l’extension',
    expired: 'Ce code est inconnu ou a expiré. Relance la connexion depuis l’extension.',
  },
});

export function Device({ code: initial, tool }: { code: string; tool: DeviceTool }) {
  const device = DEVICES[tool], browser = tool === 'navigateur';
  const { source, demo } = useSource();
  const [code, setCode] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'approved' | 'denied' | null>(null);
  const answer = async (approve: boolean) => {
    if (!code.trim() || busy) return;
    setBusy(true); setError('');
    try {
      await source.approveDevice(code.trim().toUpperCase(), approve);
      setResult(approve ? 'approved' : 'denied');
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) return window.location.assign(`/connexion?retour=${encodeURIComponent(`/appareil?code=${encodeURIComponent(code.trim())}${tool === 'vscode' ? '' : `&pour=${tool}`}`)}`);
      setError(cause instanceof ApiError && (cause.status === 422 || cause.status === 404) ? device.expired : cause instanceof Error ? cause.message : t('Réessaie dans un instant.'));
    }
    setBusy(false);
  };
  return (
    <Split>
      {result ? (
        <div role="status"><h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{result === 'approved' ? device.done : t('Connexion refusée')}</h1><p className="mb-8 mt-6 text-lg">{result === 'approved' ? device.after : t('Aucune clé n’a été créée.')}{demo && t(' En démonstration, rien n’est vraiment connecté.')}</p><LinkButton href="/app" variant="outline">{t('Aller à l’accueil')}</LinkButton></div>
      ) : (
        <Form onSubmit={(event) => { event.preventDefault(); void answer(true); }}>
          <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{device.title}</h1>
          <p className="mb-8 mt-6 text-lg">{device.check}</p>
          <TextField value={code} onChange={setCode} isRequired fullWidth autoComplete="off"><Label>{device.label}</Label><Input placeholder="ABCD-1234" spellCheck={false} className="mono h-16 text-center text-2xl font-bold uppercase tracking-widest sm:text-3xl" /></TextField>
          {error && <p role="alert" className="mt-4 rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{error}</p>}
          <p className="mt-4 text-muted">{t(browser ? 'Cette extension pourra envoyer ton activité et lire tes statistiques. N’approuve pas un code que tu n’as pas demandé.' : 'Cet éditeur pourra envoyer ton activité et lire tes statistiques. N’approuve pas un code que tu n’as pas demandé.')}</p>
          <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" size="lg" isDisabled={!code.trim() || busy}>{t('Approuver')}</Button><Button variant="outline" size="lg" isDisabled={!code.trim() || busy} onPress={() => answer(false)}>{t('Refuser')}</Button></div>
        </Form>
      )}
    </Split>
  );
}
