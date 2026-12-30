'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Form, Input, Label, TextField } from '@heroui/react';
import { ApiError, type Meta, t, toApiError, words } from '@tickwise/core';
import { LanguageButton } from '../language';
import { useSource } from '../providers';
import { LinkButton, Logo } from '../ui';

/** The form on the light sheet, the brand image next to it. */
export function Split({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-white p-2 sm:p-3 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10"><div className="flex items-center justify-between"><Link href="/" aria-label={t('Tickwise, introduction')} ><Logo /></Link><LanguageButton /></div><div className="arrive mx-auto my-auto w-full max-w-md py-12">{children}</div></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="hidden overflow-hidden rounded-[1.75rem] bg-peach lg:block"><img src="/images/serveur.webp" alt="" width={1152} height={864} className="size-full object-cover" /></div>
    </main>
  );
}

/** The person hosting the server can close sign-ups. */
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
      setError(cause instanceof ApiError ? cause.message : t('The site can’t be reached. Check your connection.'));
      setBusy(false);
    }
  };
  return (
    <Split>
      <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{t('Sign in')}</h1>
      {demo ? (
        <div className="mt-6 grid gap-6 text-lg"><p>{t('This instance shows sample data. You don’t need an account.')}</p><LinkButton href="/app" size="lg" className="justify-self-start">{t('Enter the demo')}</LinkButton></div>
      ) : (
        <Form onSubmit={(event: FormEvent) => { event.preventDefault(); void open({ email, password }); }} className="mt-10 grid gap-5">
          {account && (
            <section aria-label={t('Demo account')} className="mb-3 grid gap-4 rounded-2xl bg-glacier p-5">
              <div><p className="font-bold">{t('You’re on the test server')}</p><p className="mt-1">{t('Only this account works here: ')}<span className="mono">{account.email}</span>{t(', password ')}<span className="mono">{account.password}</span>.</p></div>
              <Button size="lg" fullWidth isDisabled={busy} onPress={() => { setEmail(account.email); setPassword(account.password); void open(account); }}>{t('Enter with the demo account')}</Button>
            </section>
          )}
          <TextField type="email" name="email" value={email} onChange={setEmail} isRequired fullWidth autoComplete="email"><Label>{t('Email')}</Label><Input /></TextField>
          <TextField type="password" name="password" value={password} onChange={setPassword} isRequired fullWidth autoComplete="current-password"><Label>{t('Password')}</Label><Input /></TextField>
          {error && <p role="alert" className="rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{error}</p>}
          <Button type="submit" variant={account ? 'outline' : 'primary'} size="lg" fullWidth isDisabled={busy}>{busy ? t('Signing in…') : t('Sign in')}</Button>
          <p className="flex flex-wrap justify-between gap-x-6 gap-y-2"><Link href="/mot-de-passe" className="underline underline-offset-4">{t('Forgot password')}</Link>{registration && <Link href="/inscription" className="font-semibold underline underline-offset-4">{t('Create an account')}</Link>}</p>
        </Form>
      )}
    </Split>
  );
}

/** What the person is connecting. Its extension names itself with `pour` in the address. */
export type DeviceTool = 'vscode' | 'neovim' | 'navigateur';
const DEVICES: Record<DeviceTool, { done: string; after: string; title: string; check: string; label: string; expired: string }> = words({
  vscode: {
    done: 'VS Code is connected', after: 'You can close this page and go back to your code.', title: 'Connect VS Code',
    check: 'In VS Code, run “Tickwise: Sign in”. Check that the code shown there is the same as here.', label: 'Code shown in VS Code',
    expired: 'This code is unknown or has expired. Start again from VS Code.',
  },
  neovim: {
    done: 'Neovim is connected', after: 'You can close this page and go back to your code.', title: 'Connect Neovim',
    check: 'In Neovim, run “:Tickwise connect”. Check that the code shown there is the same as here.', label: 'Code shown in Neovim',
    expired: 'This code is unknown or has expired. Start again from Neovim.',
  },
  navigateur: {
    done: 'Your browser is connected', after: 'You can close this page. The extension measures the sites you chose.', title: 'Connect this browser',
    check: 'Click the Tickwise icon in your browser. Check that the code shown is the same here.', label: 'Code shown by the extension',
    expired: 'This code is unknown or has expired. Start again from the extension.',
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
      setError(cause instanceof ApiError && (cause.status === 422 || cause.status === 404) ? device.expired : cause instanceof Error ? cause.message : t('Try again in a moment.'));
    }
    setBusy(false);
  };
  return (
    <Split>
      {result ? (
        <div role="status"><h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{result === 'approved' ? device.done : t('Connection refused')}</h1><p className="mb-8 mt-6 text-lg">{result === 'approved' ? device.after : t('No key was created.')}{demo && t(' In the demo, nothing is really connected.')}</p><LinkButton href="/app" variant="outline">{t('Go to home')}</LinkButton></div>
      ) : (
        <Form onSubmit={(event) => { event.preventDefault(); void answer(true); }}>
          <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{device.title}</h1>
          <p className="mb-8 mt-6 text-lg">{device.check}</p>
          <TextField value={code} onChange={setCode} isRequired fullWidth autoComplete="off"><Label>{device.label}</Label><Input placeholder="ABCD-1234" spellCheck={false} className="mono h-16 text-center text-2xl font-bold uppercase tracking-widest sm:text-3xl" /></TextField>
          {error && <p role="alert" className="mt-4 rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{error}</p>}
          <p className="mt-4 text-muted">{t(browser ? 'This extension will be able to send your activity and read your statistics. Don’t approve a code you didn’t ask for.' : 'This editor will be able to send your activity and read your statistics. Don’t approve a code you didn’t ask for.')}</p>
          <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" size="lg" isDisabled={!code.trim() || busy}>{t('Approve')}</Button><Button variant="outline" size="lg" isDisabled={!code.trim() || busy} onPress={() => answer(false)}>{t('Refuse')}</Button></div>
        </Form>
      )}
    </Split>
  );
}
