'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Form, Input, Label, Separator, TextField } from '@heroui/react';
import { ApiError, type Meta, t, toApiError, words } from '@tickwise/core';
import { LanguageButton } from '../language';
import type { GithubProblem } from '@/lib/view';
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

/** What this server offers: `undefined` while loading, `null` if it doesn't answer. The person hosting it can close sign-ups. */
export function useMeta() {
  const { source, demo } = useSource();
  const [meta, setMeta] = useState<Meta | null | undefined>(undefined);
  useEffect(() => {
    if (demo) return;
    let current = true;
    source.request<Meta>('GET', '/meta').then((value) => current && setMeta(value), () => current && setMeta(null));
    return () => { current = false; };
  }, [source, demo]);
  return meta;
}

const GITHUB_PROBLEMS: Record<GithubProblem, string> = words({
  denied: 'You refused on GitHub. Nothing was shared.', expired: 'This sign-in has expired. Start again.', closed: 'This server doesn’t accept new accounts. Ask the person who hosts it.',
  email: 'An account already uses this email address. Sign in with your password.', failed: 'Signing in with GitHub didn’t work. Try again in a moment.',
});

/** Only shown when the server has a GitHub app. */
export function GithubButton({ next, onError }: { next: string; onError: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true); onError('');
    try {
      const response = await fetch('/api/session/github', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ next, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      if (!response.ok) throw await toApiError(response);
      window.location.assign(((await response.json()) as { authorize_url: string }).authorize_url);
    } catch (cause) {
      onError(cause instanceof ApiError ? cause.message : t('The site can’t be reached. Check your connection.'));
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4 text-muted"><Separator className="flex-1" />{t('or')}<Separator className="flex-1" /></div>
      <Button variant="outline" size="lg" fullWidth isDisabled={busy} onPress={start}>
        <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
        {t('Continue with GitHub')}
      </Button>
    </div>
  );
}

interface Account { email: string; password: string }

export function Login({ next, account, problem }: { next: string; account: Account | null; problem: GithubProblem | null }) {
  const { demo } = useSource();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(problem ? GITHUB_PROBLEMS[problem] : '');
  const [busy, setBusy] = useState(false);
  const meta = useMeta();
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
          <p className="flex flex-wrap justify-between gap-x-6 gap-y-2"><Link href="/password" className="underline underline-offset-4">{t('Forgot password')}</Link>{meta?.registration_open && <Link href="/sign-up" className="font-semibold underline underline-offset-4">{t('Create an account')}</Link>}</p>
          {meta?.github_sign_in && <GithubButton next={next} onError={setError} />}
        </Form>
      )}
    </Split>
  );
}

/** What the person is connecting. Its extension names itself with `for` in the address. */
export type DeviceTool = 'vscode' | 'neovim' | 'browser';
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
  browser: {
    done: 'Your browser is connected', after: 'You can close this page. The extension measures the sites you chose.', title: 'Connect this browser',
    check: 'Click the Tickwise icon in your browser. Check that the code shown is the same here.', label: 'Code shown by the extension',
    expired: 'This code is unknown or has expired. Start again from the extension.',
  },
});

export function Device({ code: initial, tool }: { code: string; tool: DeviceTool }) {
  const device = DEVICES[tool], browser = tool === 'browser';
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
      if (cause instanceof ApiError && cause.status === 401) return window.location.assign(`/sign-in?next=${encodeURIComponent(`/device?code=${encodeURIComponent(code.trim())}${tool === 'vscode' ? '' : `&for=${tool}`}`)}`);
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
